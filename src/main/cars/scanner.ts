// Car scanner. Mirrors the track scanner's rules: only real car content counts, never engine/system
// folders.
//   Assetto Corsa   content/cars/<id>/ui/ui_car.json (+ data.acd or data/, .kn5)
//   rFactor 2 / LMU Installed/Vehicles/<car> (.mas/.mft) — LMU falls back to its built-in roster
//   iRacing         <install>/cars/<car> (.dat/.skn/...) — falls back to the built-in list
//   ACC / AMS2      built-in rosters (cars are packed in archives)
import { promises as fs, existsSync } from 'fs'
import { join, basename } from 'path'
import type { SimId } from '../../shared/types'
import { acCarLooksReal, builtinCars, carKey, classifyCar, drivetrainOf, iracingCarLooksReal, rf2VehicleLooksReal, type CarEntry, type CarScanReport, type CarLibrary } from '../../shared/cars'
import { parseCarData, parseUiSpecs, type AcCarSpecs } from '../../shared/cars/acData'
import { prettyName } from '../../shared/tracklib/library'
import { STEAM_APPS, dirs, files, lenientJson, steamLibraries } from '../tracks/scanner'

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.replace(/<[^>]+>/g, '').trim() : undefined)
const num = (v: unknown) => { const m = String(v ?? '').replace(',', '.').match(/[\d.]+/); const n = m ? parseFloat(m[0]) : NaN; return Number.isFinite(n) && n > 0 ? n : undefined }

/** Real numbers for the performance index: ui_car.json plus the data folder when the car isn't packed in data.acd. Exported for tests. */
export async function readAcCarSpecs(root: string, meta: Record<string, unknown>): Promise<AcCarSpecs | undefined> {
  const specs: AcCarSpecs = {}
  const ui = parseUiSpecs(meta.specs)
  if (ui) specs.ui = ui
  const dataDir = join(root, 'data')
  if (existsSync(dataDir)) {
    const rd = async (n: string) => { try { return await fs.readFile(join(dataDir, n), 'utf8') } catch { return undefined } }
    const d = parseCarData({ powerLut: await rd('power.lut'), carIni: await rd('car.ini'), drivetrainIni: await rd('drivetrain.ini'), tyresIni: await rd('tyres.ini'), engineIni: await rd('engine.ini') })
    if (d) specs.data = d
  } else if (existsSync(join(root, 'data.acd'))) specs.packed = true
  return specs.ui || specs.data || specs.packed ? specs : undefined
}

/** Reads one AC cars folder (content/cars). Exported for tests. */
export async function scanAcCars(carsDir: string): Promise<CarEntry[]> {
  const out: CarEntry[] = []
  for (const id of await dirs(carsDir)) {
    const root = join(carsDir, id)
    const ui = join(root, 'ui', 'ui_car.json')
    const hasUi = existsSync(ui)
    if (!acCarLooksReal(id, await files(root), await dirs(root), hasUi)) continue
    let meta: Record<string, unknown> = {}
    try { meta = lenientJson(await fs.readFile(ui, 'utf8')) ?? {} } catch { meta = {} }
    const name = str(meta.name) ?? prettyName(id)
    const tags = Array.isArray(meta.tags) ? (meta.tags as unknown[]).filter((t): t is string => typeof t === 'string').map((t) => t.replace(/^#/, '')) : []
    const specs = (meta.specs ?? {}) as Record<string, unknown>
    const author = str(meta.author)
    out.push({
      key: carKey('ac', id), sim: 'ac', id, name, brand: str(meta.brand), class: classifyCar(name, tags, str(meta.class)),
      drivetrain: drivetrainOf(name, tags), source: 'scanned', isMod: !/kunos/i.test(author ?? '') && !/^ks_/i.test(id),
      bhp: num(specs.bhp), weightKg: num(specs.weight), year: typeof meta.year === 'number' ? meta.year : num(meta.year), tags: tags.slice(0, 10), path: root, specs: await readAcCarSpecs(root, meta)
    })
  }
  return out
}

/** rF2 / LMU Installed/Vehicles. Exported for tests. */
export async function scanRf2Vehicles(sim: SimId, vehiclesDir: string): Promise<CarEntry[]> {
  const out: CarEntry[] = []
  for (const id of await dirs(vehiclesDir)) {
    const p = join(vehiclesDir, id)
    const subs = await Promise.all((await dirs(p)).map((d) => files(join(p, d))))
    if (!rf2VehicleLooksReal(id, await files(p), subs)) continue
    const name = prettyName(id)
    out.push({ key: carKey(sim, id), sim, id, name, class: classifyCar(name), source: 'scanned', path: p })
  }
  return out
}

/** iRacing <install>/cars. Exported for tests. */
export async function scanIracingCars(carsDir: string): Promise<CarEntry[]> {
  const out: CarEntry[] = []
  for (const id of await dirs(carsDir)) {
    const p = join(carsDir, id)
    if (!iracingCarLooksReal(id, await files(p))) continue
    const name = prettyName(id)
    out.push({ key: carKey('iracing', id), sim: 'iracing', id, name, class: classifyCar(name), source: 'scanned', path: p })
  }
  return out
}

const dedupe = (list: CarEntry[]) => { const m = new Map<string, CarEntry>(); for (const c of list) if (!m.has(c.key)) m.set(c.key, c); return [...m.values()] }

export async function scanCars(extra: { sim: SimId; path: string }[] = []): Promise<CarLibrary> {
  const libs = await steamLibraries()
  const cars: CarEntry[] = []
  const reports: CarScanReport[] = []
  const installs = (sim: SimId, more: string[] = []) => [...libs.map((l) => join(l, 'steamapps', 'common', STEAM_APPS[sim]!.folder)), ...more, ...extra.filter((e) => e.sim === sim).map((e) => e.path)].filter((p) => existsSync(p))
  const safe = async <T,>(fn: () => Promise<T>, fb: T) => { try { return await fn() } catch { return fb } }

  // Assetto Corsa
  {
    const roots = installs('ac').map((p) => (existsSync(join(p, 'content', 'cars')) ? join(p, 'content', 'cars') : basename(p).toLowerCase() === 'cars' ? p : '')).filter(Boolean)
    const list = dedupe((await Promise.all(roots.map((r) => safe(() => scanAcCars(r), [])))).flat())
    reports.push({ sim: 'ac', label: 'Assetto Corsa', roots, found: list.length, mods: list.filter((c) => c.isMod).length, method: roots.length ? 'scanned' : 'not-found', note: 'Read from content/cars/*/ui/ui_car.json.' })
    cars.push(...list)
  }
  // rFactor 2 / LMU
  for (const sim of ['rf2', 'lmu'] as SimId[]) {
    const roots = installs(sim).map((p) => join(p, 'Installed', 'Vehicles')).filter((p) => existsSync(p))
    let list = dedupe((await Promise.all(roots.map((r) => safe(() => scanRf2Vehicles(sim, r), [])))).flat())
    const scanned = list.length > 0
    if (!scanned) list = builtinCars(sim)
    reports.push({ sim, label: STEAM_APPS[sim]!.label, roots, found: list.length, mods: 0, method: scanned ? 'scanned' : list.length ? 'list' : 'not-found', note: scanned ? 'One entry per vehicle folder in Installed/Vehicles.' : list.length ? 'Built-in roster (install not found).' : undefined })
    cars.push(...list)
  }
  // iRacing
  {
    const roots = installs('iracing', ['C:\\Program Files (x86)\\iRacing', 'C:\\Program Files\\iRacing']).map((p) => join(p, 'cars')).filter((p) => existsSync(p))
    let list = dedupe((await Promise.all(roots.map((r) => safe(() => scanIracingCars(r), [])))).flat())
    const scanned = list.length > 0
    if (!scanned) list = builtinCars('iracing')
    reports.push({ sim: 'iracing', label: 'iRacing', roots, found: list.length, mods: 0, method: scanned ? 'scanned' : 'list', note: scanned ? undefined : 'Popular base/paid cars (cars folder not found).' })
    cars.push(...list)
  }
  // Built-in rosters
  for (const [sim, label] of [['acc', 'Assetto Corsa Competizione'], ['ams2', 'Automobilista 2']] as [SimId, string][]) {
    const list = builtinCars(sim)
    reports.push({ sim, label, roots: [], found: list.length, mods: 0, method: 'list', note: 'Cars are packed in the game archives, so the official roster is built in.' })
    cars.push(...list)
  }
  return { cars, reports, scannedAt: new Date().toISOString() }
}
