// Track library scanner. Finds sim installs (Steam libraryfolders.vdf + registry + common paths +
// folders you add yourself) and reads the tracks on disk, including mods.
//
//  Assetto Corsa  content/tracks/<id>/ui[/<layout>]/ui_track.json (+ ai/fast_lane.ai, outline.png)
//  rFactor 2/LMU  Installed/Locations/<location>
//  AMS2           Tracks/<track>
//  BeamNG.drive   content/levels/*.zip + user levels folders
//  iRacing        <install>/tracks/<track>
//  F1/Forza/GT7/ACC: built-in lists (archived/encrypted content or console games)

import { execFile } from 'child_process'
import { promises as fs, existsSync } from 'fs'
import { join, basename } from 'path'
import os from 'os'
import type { SimId } from '../../shared/types'
import { builtinEntries, builtinFor, matchCircuit, parseLengthString, parseLibraryFolders, prettyName, ScanReport, TrackEntry, trackKey } from '../../shared/tracklib/library'
import { BUILTIN_LISTS } from '../../shared/tracklib/circuits'

const STEAM_APPS: Partial<Record<SimId, { folder: string; label: string }>> = {
  ac: { folder: 'assettocorsa', label: 'Assetto Corsa' },
  rf2: { folder: 'rFactor 2', label: 'rFactor 2' },
  lmu: { folder: 'Le Mans Ultimate', label: 'Le Mans Ultimate' },
  ams2: { folder: 'Automobilista 2', label: 'Automobilista 2' },
  beamng: { folder: 'BeamNG.drive', label: 'BeamNG.drive' },
  iracing: { folder: 'iRacing', label: 'iRacing' }
}

const KUNOS_AC = new Set(['imola', 'magione', 'monza', 'mugello', 'spa', 'trento-bondone', 'drift', 'ks_barcelona', 'ks_black_cat_county', 'ks_brands_hatch', 'ks_drag', 'ks_highlands', 'ks_laguna_seca', 'ks_monza66', 'ks_nordschleife', 'ks_nurburgring', 'ks_red_bull_ring', 'ks_silverstone', 'ks_silverstone1967', 'ks_vallelunga', 'ks_zandvoort'])

function regQuery(key: string, value: string): Promise<string | null> {
  if (process.platform !== 'win32') return Promise.resolve(null)
  return new Promise((res) => execFile('reg', ['query', key, '/v', value], { windowsHide: true }, (e, out) => {
    if (e) return res(null)
    const m = out.match(new RegExp(`${value}\\s+REG_\\w+\\s+(.+)`))
    res(m ? m[1].trim() : null)
  }))
}

/** Steam library roots: registry SteamPath, default install, and every library in libraryfolders.vdf. */
export async function steamLibraries(): Promise<string[]> {
  const roots = new Set<string>()
  const reg = (await regQuery('HKCU\\Software\\Valve\\Steam', 'SteamPath')) ?? (await regQuery('HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath'))
  const candidates = [reg?.replace(/\//g, '\\'), 'C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam', join(os.homedir(), '.steam', 'steam'), join(os.homedir(), '.local', 'share', 'Steam')].filter(Boolean) as string[]
  for (const c of candidates) {
    if (!existsSync(c)) continue
    roots.add(c)
    for (const f of [join(c, 'steamapps', 'libraryfolders.vdf'), join(c, 'config', 'libraryfolders.vdf')]) {
      try { for (const lib of parseLibraryFolders(await fs.readFile(f, 'utf8'))) if (existsSync(lib.path)) roots.add(lib.path) } catch { /* missing */ }
    }
  }
  // common extra library locations on other drives
  for (const d of 'DEFGH') for (const p of [`${d}:\\SteamLibrary`, `${d}:\\Steam`, `${d}:\\Games\\Steam`]) if (process.platform === 'win32' && existsSync(p)) roots.add(p)
  return [...roots]
}

async function dirs(p: string): Promise<string[]> {
  try { return (await fs.readdir(p, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return [] }
}
async function files(p: string): Promise<string[]> {
  try { return (await fs.readdir(p, { withFileTypes: true })).filter((d) => d.isFile()).map((d) => d.name) } catch { return [] }
}

/** AC's ui_track.json files are often hand-written: strip BOM, control chars and trailing commas. */
export function lenientJson(text: string): Record<string, unknown> | null {
  const clean = text.replace(/^\uFEFF/, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ').replace(/,\s*([}\]])/g, '$1')
  try { return JSON.parse(clean) } catch {
    try { return JSON.parse(clean.replace(/\r?\n/g, ' ')) } catch { return null }
  }
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.replace(/<[^>]+>/g, '').trim() : undefined)

/** Reads one AC tracks folder (content/tracks). Exported for tests. */
export async function scanAcTracks(tracksDir: string): Promise<TrackEntry[]> {
  const out: TrackEntry[] = []
  for (const id of await dirs(tracksDir)) {
    const root = join(tracksDir, id)
    const uiRoot = join(root, 'ui')
    const layouts: { layout?: string; ui: string }[] = []
    if (existsSync(join(uiRoot, 'ui_track.json'))) layouts.push({ ui: join(uiRoot, 'ui_track.json') })
    for (const l of await dirs(uiRoot)) if (existsSync(join(uiRoot, l, 'ui_track.json'))) layouts.push({ layout: l, ui: join(uiRoot, l, 'ui_track.json') })
    if (!layouts.length) {
      // a track folder without UI metadata still counts — use the folder name
      if (existsSync(join(root, 'models.ini')) || (await files(root)).some((f) => f.endsWith('.kn5'))) layouts.push({ ui: '' })
      else continue
    }
    const kunos = KUNOS_AC.has(id)
    for (const L of layouts) {
      let meta: Record<string, unknown> = {}
      if (L.ui) { try { meta = lenientJson(await fs.readFile(L.ui, 'utf8')) ?? {} } catch { meta = {} } }
      const name = str(meta.name) ?? prettyName(id)
      const lengthM = parseLengthString(meta.length)
      const ai = [L.layout ? join(root, L.layout, 'ai', 'fast_lane.ai') : '', join(root, 'ai', 'fast_lane.ai')].find((p) => p && existsSync(p))
      const outline = [L.layout ? join(uiRoot, L.layout, 'outline.png') : '', join(uiRoot, 'outline.png')].find((p) => p && existsSync(p))
      const c = matchCircuit(name, lengthM)
      const author = str(meta.author)
      out.push({
        key: trackKey('ac', id, L.layout), sim: 'ac', name, layout: L.layout, layoutName: L.layout ? str(meta.configuration) ?? prettyName(L.layout) : undefined,
        folder: id, path: root, source: kunos ? 'scanned' : 'mod', isMod: !kunos && !/kunos/i.test(author ?? ''), author,
        lengthM: lengthM ? Math.round(lengthM) : undefined, lengthSource: lengthM ? 'ui_track.json' : undefined,
        country: str(meta.country), city: str(meta.city), description: str(meta.description)?.slice(0, 600),
        tags: Array.isArray(meta.tags) ? (meta.tags as unknown[]).filter((t): t is string => typeof t === 'string').slice(0, 8) : undefined,
        pitboxes: typeof meta.pitboxes === 'number' ? meta.pitboxes : parseInt(String(meta.pitboxes ?? ''), 10) || undefined,
        aiLine: ai, outline, circuit: c?.id, builtinId: builtinFor(name, c?.id),
        aliases: [id, name, ...(L.layout ? [`${id} ${L.layout}`, `${name} ${L.layout}`] : [])]
      })
    }
  }
  return out
}

async function scanFolderList(sim: SimId, dir: string, source: 'scanned' | 'mod' = 'scanned'): Promise<TrackEntry[]> {
  const out: TrackEntry[] = []
  for (const id of await dirs(dir)) {
    if (/^(_|\.)/.test(id)) continue
    const name = prettyName(id)
    const c = matchCircuit(name)
    out.push({ key: trackKey(sim, id), sim, name, folder: id, path: join(dir, id), source, circuit: c?.id, country: c?.country, lengthM: c?.length, lengthSource: c?.length ? 'published' : undefined, builtinId: builtinFor(name, c?.id), aliases: [id, name, ...(c ? [c.name, ...c.aliases] : [])], isMod: source === 'mod' ? true : undefined })
  }
  return out
}

async function scanBeamNG(install: string | null): Promise<TrackEntry[]> {
  const out: TrackEntry[] = []
  const add = (id: string, path: string, mod: boolean) => {
    const name = prettyName(id.replace(/\.zip$/i, ''))
    out.push({ key: trackKey('beamng', id.replace(/\.zip$/i, '')), sim: 'beamng', name, folder: id.replace(/\.zip$/i, ''), path, source: mod ? 'mod' : 'scanned', isMod: mod, aliases: [id, name], tags: ['map'] })
  }
  if (install) for (const f of await files(join(install, 'content', 'levels'))) if (f.toLowerCase().endsWith('.zip')) add(f, join(install, 'content', 'levels', f), false)
  const local = process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'BeamNG.drive') : null
  if (local) for (const v of await dirs(local)) {
    for (const l of await dirs(join(local, v, 'levels'))) add(l, join(local, v, 'levels', l), true)
    for (const z of await files(join(local, v, 'mods', 'levels'))) if (z.endsWith('.zip')) add(z, join(local, v, 'mods', 'levels', z), true)
  }
  return out
}

export interface ScanResult { entries: TrackEntry[]; reports: ScanReport[] }

export async function scanTracks(extra: { sim: SimId; path: string }[] = []): Promise<ScanResult> {
  const libs = await steamLibraries()
  const entries: TrackEntry[] = []
  const reports: ScanReport[] = []
  const installs = (sim: SimId, more: string[] = []) => {
    const app = STEAM_APPS[sim]!
    return [...libs.map((l) => join(l, 'steamapps', 'common', app.folder)), ...more].filter((p) => existsSync(p))
  }
  const manual = (sim: SimId) => extra.filter((e) => e.sim === sim).map((e) => e.path)
  const report = (sim: SimId, label: string, roots: string[], list: TrackEntry[], note?: string) => {
    reports.push({ sim, label, roots, found: list.length, mods: list.filter((e) => e.isMod).length, method: roots.length ? 'scanned' : 'not-found', note })
    entries.push(...list)
  }
  const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => { try { return await fn() } catch { return fallback } }

  // Assetto Corsa
  {
    const roots = [...installs('ac').map((p) => join(p, 'content', 'tracks')), ...manual('ac').map((p) => (existsSync(join(p, 'content', 'tracks')) ? join(p, 'content', 'tracks') : p))].filter((p) => existsSync(p))
    const list = (await Promise.all(roots.map((r) => safe(() => scanAcTracks(r), [])))).flat()
    report('ac', 'Assetto Corsa', roots, dedupe(list), list.some((e) => e.aiLine) ? `${list.filter((e) => e.aiLine).length} layouts have an AI line (fast_lane.ai)` : undefined)
  }
  // rFactor 2 and Le Mans Ultimate
  for (const sim of ['rf2', 'lmu'] as SimId[]) {
    const roots = [...installs(sim), ...manual(sim)].map((p) => (existsSync(join(p, 'Installed', 'Locations')) ? join(p, 'Installed', 'Locations') : p)).filter((p) => existsSync(p))
    const list = (await Promise.all(roots.map((r) => safe(() => scanFolderList(sim, r), [])))).flat()
    report(sim, STEAM_APPS[sim]!.label, roots, dedupe(list), 'One entry per location — layouts live inside encrypted .mas files and are matched when you drive them.')
  }
  // AMS2
  {
    const roots = [...installs('ams2'), ...manual('ams2')].map((p) => (existsSync(join(p, 'Tracks')) ? join(p, 'Tracks') : p)).filter((p) => existsSync(p))
    const list = (await Promise.all(roots.map((r) => safe(() => scanFolderList('ams2', r), [])))).flat()
    report('ams2', 'Automobilista 2', roots, dedupe(list), 'Track folders are read by name; layouts are matched when you drive them.')
  }
  // BeamNG
  {
    const roots = [...installs('beamng'), ...manual('beamng')]
    const list = await safe(() => scanBeamNG(roots[0] ?? null), [])
    report('beamng', 'BeamNG.drive', roots, dedupe(list), 'BeamNG maps are listed; dedicated circuits work best for the coach.')
  }
  // iRacing (owned content lives in the tracks folder)
  {
    const roots = [...installs('iracing', ['C:\\Program Files (x86)\\iRacing', 'C:\\Program Files\\iRacing']), ...manual('iracing')].map((p) => (existsSync(join(p, 'tracks')) ? join(p, 'tracks') : p)).filter((p) => existsSync(p))
    let list = (await Promise.all(roots.map((r) => safe(() => scanFolderList('iracing', r), [])))).flat()
    if (!list.length) list = builtinEntries('iracing')
    reports.push({ sim: 'iracing', label: 'iRacing', roots, found: list.length, mods: 0, method: roots.length && list.some((e) => e.source === 'scanned') ? 'scanned' : 'list', note: BUILTIN_LISTS.iracing!.note })
    entries.push(...list)
  }
  // Built-in lists
  for (const sim of ['acc', 'f1', 'forza', 'gt7'] as SimId[]) {
    const list = builtinEntries(sim)
    reports.push({ sim, label: { acc: 'Assetto Corsa Competizione', f1: 'EA SPORTS F1', forza: 'Forza Motorsport', gt7: 'Gran Turismo 7' }[sim as 'acc'], roots: [], found: list.length, mods: 0, method: 'list', note: BUILTIN_LISTS[sim]!.note })
    entries.push(...list)
  }
  // Built-in circuit models (always available, used by demo mode)
  entries.push(...demoEntries())
  return { entries: dedupe(entries), reports }
}

export function demoEntries(): TrackEntry[] {
  return [
    { key: 'demo:brands-indy', sim: 'demo', name: 'Brands Hatch Indy', source: 'list', builtinId: 'brands-indy', circuit: 'brands-indy', country: 'GB', lengthM: 1929, lengthSource: 'published', aliases: ['Brands Hatch Indy', 'brands-indy'] },
    { key: 'demo:monza', sim: 'demo', name: 'Monza', source: 'list', builtinId: 'monza', circuit: 'monza', country: 'IT', lengthM: 5793, lengthSource: 'published', aliases: ['Monza', 'monza'] }
  ]
}

function dedupe(list: TrackEntry[]): TrackEntry[] {
  const m = new Map<string, TrackEntry>()
  for (const e of list) if (!m.has(e.key)) m.set(e.key, e)
  return [...m.values()]
}

export const _test = { basename }
