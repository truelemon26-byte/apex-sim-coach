// Track library scanner. Finds sim installs (Steam libraryfolders.vdf + registry + common paths +
// folders you add yourself) and reads the tracks on disk, including mods.
//
//  Assetto Corsa  content/tracks/<id>/ui[/<layout>]/ui_track.json (+ ai/fast_lane.ai, outline.png)
//  rFactor 2/LMU  Installed/Locations/<location>
//  AMS2 / PC2     Pakfiles/TRACKS/<layout>.bff (+ <layout>_Physics.bff) — built-in layout list, marked on disk
//  BeamNG.drive   content/levels/*.zip + user levels folders
//  iRacing        <install>/tracks/<track>
//  F1/Forza/GT7/ACC: built-in lists (archived/encrypted content or console games)

import { execFile } from 'child_process'
import { promises as fs, existsSync } from 'fs'
import { join, basename } from 'path'
import os from 'os'
import type { SimId } from '../../shared/types'
import { parseTrackLength } from '../../shared/tracklib/length'
import { builtinEntries, builtinFor, matchCircuit, parseLibraryFolders, prettyName, ScanReport, TrackEntry, trackKey, type RouteMarkers } from '../../shared/tracklib/library'
import { BUILTIN_LISTS } from '../../shared/tracklib/circuits'
import { ams2Library, ams2TracksDir } from './ams2'
import { AMS2_LAYOUTS } from '../../shared/tracklib/ams2'
import { worthMarkerScan } from '../../shared/career/freeRoam'
import { iracingTrackLooksReal, isEngineFolder, rf2LocationLooksReal } from '../../shared/tracklib/validate'
import { isRetiredTrack } from '../../shared/tracklib/retired'

export const STEAM_APPS: Partial<Record<SimId, { folder: string; label: string }>> = {
  ac: { folder: 'assettocorsa', label: 'Assetto Corsa' },
  rf2: { folder: 'rFactor 2', label: 'rFactor 2' },
  lmu: { folder: 'Le Mans Ultimate', label: 'Le Mans Ultimate' },
  ams2: { folder: 'Automobilista 2', label: 'Automobilista 2' },
  beamng: { folder: 'BeamNG.drive', label: 'BeamNG.drive' },
  iracing: { folder: 'iRacing', label: 'iRacing' }
}

export const KUNOS_AC = new Set(['imola', 'magione', 'monza', 'mugello', 'spa', 'trento-bondone', 'drift', 'ks_barcelona', 'ks_black_cat_county', 'ks_brands_hatch', 'ks_drag', 'ks_highlands', 'ks_laguna_seca', 'ks_monza66', 'ks_nordschleife', 'ks_nurburgring', 'ks_red_bull_ring', 'ks_silverstone', 'ks_silverstone1967', 'ks_vallelunga', 'ks_zandvoort'])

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

export async function dirs(p: string): Promise<string[]> {
  try { return (await fs.readdir(p, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return [] }
}
export async function files(p: string): Promise<string[]> {
  try { return (await fs.readdir(p, { withFileTypes: true })).filter((d) => d.isFile()).map((d) => d.name) } catch { return [] }
}

/** AC's ui_track.json files are often hand-written: strip BOM, control chars and trailing commas. */
export function lenientJson(text: string): Record<string, unknown> | null {
  const clean = text.replace(/^\uFEFF/, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ').replace(/,\s*([}\]])/g, '$1')
  try { return JSON.parse(clean) } catch {
    try { return JSON.parse(clean.replace(/[\r\n\t]/g, ' ')) } catch { return null }
  }
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.replace(/<[^>]+>/g, '').trim() : undefined)

/** A layout is an add-on when it sits outside a Kunos folder, or inside one but credits someone else
 *  (e.g. the "Kunos+" Highlands large-grid layouts merged into ks_highlands). */
export function isModLayout(kunosFolder: boolean, author?: string): boolean {
  if (!kunosFolder) return !/kunos/i.test(author ?? '')
  return !!author && (!/kunos/i.test(author) || /\+/.test(author))
}

/** kn5 model files of an AC layout: models_<layout>.ini / models.ini FILE= entries, else the folder's *.kn5. */
async function layoutKn5s(root: string, layout?: string): Promise<string[]> {
  for (const ini of [layout ? join(root, `models_${layout}.ini`) : '', join(root, 'models.ini')]) {
    if (!ini || !existsSync(ini)) continue
    try {
      const list = [...(await fs.readFile(ini, 'utf8')).matchAll(/^\s*FILE\s*=\s*([^;\r\n]+?)\s*$/gim)].map((m) => join(root, m[1].trim())).filter((f) => existsSync(f))
      if (list.length) return list
    } catch { /* fall through */ }
  }
  return (await files(root)).filter((f) => f.toLowerCase().endsWith('.kn5')).map((f) => join(root, f))
}
/**
 * v1.5.1 pit boxes when ui_track.json has none: the number of distinct AC_PIT_n nodes in the layout's kn5
 * models (node names are stored as plain text in kn5). Streams the files (max 1.5 GB in total). Exported for tests.
 */
export async function countAcPits(root: string, layout?: string): Promise<number | undefined> {
  const seen = new Set<string>()
  let budget = 1.5 * 1024 ** 3
  for (const f of await layoutKn5s(root, layout)) {
    let size = 0
    try { size = (await fs.stat(f)).size } catch { continue }
    if (size > budget) break
    budget -= size
    const fh = await fs.open(f, 'r').catch(() => null)
    if (!fh) continue
    try {
      const buf = Buffer.alloc(4 * 1024 * 1024)
      let carry = ''
      for (let pos = 0; pos < size; pos += buf.length) {
        const { bytesRead } = await fh.read(buf, 0, buf.length, pos)
        if (!bytesRead) break
        const text = carry + buf.subarray(0, bytesRead).toString('latin1')
        for (const m of text.matchAll(/AC_PIT_(\d{1,3})(?!\d)/g)) { if (m.index! + m[0].length >= text.length && pos + bytesRead < size) continue; seen.add(m[1]) }
        carry = text.slice(-12)
      }
    } finally { await fh.close() }
  }
  return seen.size || undefined
}

/**
 * v1.5.3 route markers: does the layout have a start grid (AC_START_n), a timing line (AC_TIME_n_L/R), point-to-point
 * gates (AC_AB_START_L / AC_AB_FINISH_L) or a hotlap start? Node names are plain text inside kn5, so the models are
 * streamed (up to `budget` bytes). A layout with none of these has nothing to race or time: it is an open map for free roam.
 */
/** What one kn5 model contains, remembered by path + size + modified time so a model shared by many layouts (Singapore: 17 layouts, 32 models each) is read once. */
interface Kn5Markers { start: boolean; timing: boolean; ab: boolean; hotlap: boolean; pits: string[] }
const markerMemo = new Map<string, Kn5Markers>()
/** Saved between runs by the track library service so a rescan does not re-read tens of gigabytes. */
export const exportMarkerMemo = (): Record<string, Kn5Markers> => Object.fromEntries(markerMemo)
export const importMarkerMemo = (saved: unknown) => {
  if (!saved || typeof saved !== 'object') return
  for (const [k, v] of Object.entries(saved as Record<string, Kn5Markers>)) if (v && typeof v.start === 'boolean' && Array.isArray(v.pits)) markerMemo.set(k, v)
}
export const clearMarkerMemo = () => markerMemo.clear()

async function scanKn5Markers(f: string, size: number): Promise<Kn5Markers> {
  const found = { start: false, timing: false, ab: false, hotlap: false }
  const pits = new Set<string>()
  const fh = await fs.open(f, 'r')
  try {
    const buf = Buffer.alloc(8 * 1024 * 1024)
    let carry = ''
    for (let pos = 0; pos < size; pos += buf.length) {
      const { bytesRead } = await fh.read(buf, 0, buf.length, pos)
      if (!bytesRead) break
      const text = carry + buf.subarray(0, bytesRead).toString('latin1')
      if (!found.start && /AC_START_\d/.test(text)) found.start = true
      if (!found.timing && /AC_TIME_\d+_[LR]/.test(text)) found.timing = true
      if (!found.ab && /AC_AB_(START|FINISH)_[LR]/.test(text)) found.ab = true
      if (!found.hotlap && /AC_HOTLAP_START_\d/.test(text)) found.hotlap = true
      for (const m of text.matchAll(/AC_PIT_(\d{1,3})(?!\d)/g)) pits.add(m[1])
      carry = text.slice(-24)
    }
  } finally { await fh.close() }
  return { ...found, pits: [...pits] }
}

/**
 * v1.5.3 route markers: does the layout have a start grid (AC_START_n), a timing line (AC_TIME_n_L/R), point-to-point
 * gates (AC_AB_START_L / AC_AB_FINISH_L) or a hotlap start? Node names are plain text inside kn5, so the models are
 * streamed (up to `budget` bytes of models not already remembered). A layout with none of these has nothing to race or time:
 * it is an open map for free roam. The default budget (24 GiB) covers the largest Horizon Life maps (Singapore ≈ 9.5 GB).
 */
export async function scanRouteMarkers(root: string, layout?: string, budget = 24 * 1024 ** 3): Promise<RouteMarkers> {
  const found = { start: false, timing: false, ab: false, hotlap: false }
  const pits = new Set<string>()
  let complete = true
  for (const f of await layoutKn5s(root, layout)) {
    let st: { size: number; mtimeMs: number }
    try { st = await fs.stat(f) } catch { continue }
    const key = `${f}|${st.size}|${Math.round(st.mtimeMs)}`
    let r = markerMemo.get(key)
    if (!r) {
      if (st.size > budget) { complete = false; continue }
      budget -= st.size
      try { r = await scanKn5Markers(f, st.size) } catch { complete = false; continue }
      markerMemo.set(key, r)
    }
    for (const k of ['start', 'timing', 'ab', 'hotlap'] as const) if (r[k]) found[k] = true
    for (const p of r.pits) pits.add(p)
  }
  return { ...found, pits: pits.size, complete }
}

/** Reads one AC tracks folder (content/tracks). Exported for tests. */
export async function scanAcTracks(tracksDir: string): Promise<TrackEntry[]> {
  const out: TrackEntry[] = []
  for (const id of await dirs(tracksDir)) {
    if (isEngineFolder(id)) continue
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
      const len = parseTrackLength(meta.length)
      const lengthM = len.m
      const ai = [L.layout ? join(root, L.layout, 'ai', 'fast_lane.ai') : '', join(root, 'ai', 'fast_lane.ai')].find((p) => p && existsSync(p))
      const outline = [L.layout ? join(uiRoot, L.layout, 'outline.png') : '', join(uiRoot, 'outline.png')].find((p) => p && existsSync(p))
      const c = matchCircuit(name, lengthM)
      const author = str(meta.author)
      // v1.5.3: traffic route, Horizon Life LOD file, and (only for add-on layouts with no AI line) the route markers
      const trafficRoute = [L.layout ? join(root, L.layout, 'data', 'traffic.json') : '', join(root, 'data', 'traffic.json')].some((p) => p && existsSync(p))
      const hrlLods = [L.layout ? join(root, L.layout, 'extension', 'hrl_lods.lua') : '', join(root, 'extension', 'hrl_lods.lua')].some((p) => p && existsSync(p))
      const tags = Array.isArray(meta.tags) ? (meta.tags as unknown[]).filter((t): t is string => typeof t === 'string').slice(0, 8) : undefined
      const routeMarkers = !kunos && worthMarkerScan({ name, tags, description: str(meta.description), lengthM, lengthSuspect: len.suspect ? len.note ?? 'suspect' : undefined, trafficRoute, hrlLods, aiLine: ai }) ? await scanRouteMarkers(root, L.layout).catch(() => undefined) : undefined
      if (isRetiredTrack({ folder: id, layout: L.layout, name })) continue // Redhall, Beehive Blast, Flookburgh stay on disk; Apex does not list them
      out.push({
        key: trackKey('ac', id, L.layout), sim: 'ac', name, layout: L.layout, layoutName: L.layout ? str(meta.configuration) ?? prettyName(L.layout) : undefined,
        folder: id, path: root, source: kunos ? 'scanned' : 'mod', isMod: isModLayout(kunos, author), author,
        lengthM: lengthM ? Math.round(lengthM) : undefined, lengthSource: lengthM ? 'ui_track.json' : undefined,
        lengthRaw: len.raw, lengthSuspect: len.suspect ? len.note : undefined,
        country: str(meta.country), city: str(meta.city), description: str(meta.description)?.slice(0, 600),
        tags: Array.isArray(meta.tags) ? (meta.tags as unknown[]).filter((t): t is string => typeof t === 'string').slice(0, 8) : undefined,
        run: str(meta.run), // v1.5.44: point-to-point layouts are timed stages only (completeCircuit.ts)
        pitboxes: (typeof meta.pitboxes === 'number' ? meta.pitboxes : parseInt(String(meta.pitboxes ?? ''), 10) || undefined) ?? (await countAcPits(root, L.layout).catch(() => undefined)),
        aiLine: ai, outline, trafficRoute, hrlLods, routeMarkers, circuit: c?.id, builtinId: builtinFor(name, c?.id),
        aliases: [id, name, ...(L.layout ? [`${id} ${L.layout}`, `${name} ${L.layout}`] : [])]
      })
    }
  }
  return out
}

/**
 * One entry per sub-folder of a genuine content folder (rF2/LMU Installed/Locations). A folder only
 * counts when it isn't an engine/system name AND contains track data (see `looksReal`).
 */
/** Installed/Locations (or ModDev/Locations) for an rF2/LMU install; the folder itself if it is a Locations folder. Never the install root. */
function rf2LocationsDir(p: string): string[] {
  const out = [join(p, 'Installed', 'Locations'), join(p, 'ModDev', 'Locations')].filter((x) => existsSync(x))
  if (!out.length && /locations[\\/]?$/i.test(p) && existsSync(p)) out.push(p)
  return out
}

async function scanFolderList(sim: SimId, dir: string, looksReal: (files: string[], dirs: string[]) => boolean, source: 'scanned' | 'mod' = 'scanned'): Promise<TrackEntry[]> {
  const out: TrackEntry[] = []
  for (const id of await dirs(dir)) {
    if (/^(_|\.)/.test(id) || isEngineFolder(id)) continue
    const p = join(dir, id)
    if (!looksReal(await files(p), await dirs(p))) continue
    const name = prettyName(id)
    const c = matchCircuit(name)
    out.push({ key: trackKey(sim, id), sim, name, folder: id, path: p, source, circuit: c?.id, country: c?.country, lengthM: c?.length, lengthSource: c?.length ? 'published' : undefined, builtinId: builtinFor(name, c?.id), aliases: [id, name, ...(c ? [c.name, ...c.aliases] : [])], isMod: source === 'mod' ? true : undefined })
  }
  return out
}

/** Lists the entries of a zip archive from its central directory (no decompression). */
export async function zipEntries(zipPath: string): Promise<string[]> {
  try {
    const fh = await fs.open(zipPath, 'r')
    try {
      const { size } = await fh.stat()
      const tailLen = Math.min(size, 65557)
      const tail = Buffer.alloc(tailLen)
      await fh.read(tail, 0, tailLen, size - tailLen)
      let eocd = -1
      for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
      if (eocd < 0) return []
      const count = tail.readUInt16LE(eocd + 10)
      const cdSize = tail.readUInt32LE(eocd + 12)
      const cdOff = tail.readUInt32LE(eocd + 16)
      const cd = Buffer.alloc(cdSize)
      await fh.read(cd, 0, cdSize, cdOff)
      const out: string[] = []
      let o = 0
      for (let i = 0; i < count && o + 46 <= cd.length; i++) {
        if (cd.readUInt32LE(o) !== 0x02014b50) break
        const nLen = cd.readUInt16LE(o + 28), xLen = cd.readUInt16LE(o + 30), cLen = cd.readUInt16LE(o + 32)
        out.push(cd.subarray(o + 46, o + 46 + nLen).toString('utf8'))
        o += 46 + nLen + xLen + cLen
      }
      return out
    } finally { await fh.close() }
  } catch { return [] }
}

/** A BeamNG level zip contains levels/<name>/… */
export const zipHasLevel = (names: string[]) => names.some((n) => /^levels[\\/][^\\/]+[\\/]/i.test(n.replace(/\\/g, '/')))

async function scanBeamNG(installs: string[], manual: string[] = []): Promise<TrackEntry[]> {
  const out: TrackEntry[] = []
  const add = (id: string, path: string, mod: boolean) => {
    const clean = id.replace(/\.zip$/i, '')
    if (isEngineFolder(clean) || /^(_|\.)/.test(clean)) return
    const name = prettyName(clean)
    if (out.some((e) => e.folder === clean)) return
    out.push({ key: trackKey('beamng', clean), sim: 'beamng', name, folder: clean, path, source: mod ? 'mod' : 'scanned', isMod: mod, aliases: [id, name], tags: ['map'] })
  }
  const addZips = async (dir: string, mod: boolean) => {
    for (const f of await files(dir)) if (f.toLowerCase().endsWith('.zip') && zipHasLevel(await zipEntries(join(dir, f)))) add(f, join(dir, f), mod)
  }
  const addLevelDirs = async (dir: string, mod: boolean) => {
    for (const l of await dirs(dir)) {
      const p = join(dir, l)
      if (existsSync(join(p, 'info.json')) || (await dirs(p)).some((d) => d.toLowerCase() === 'main')) add(l, p, mod)
    }
  }
  for (const install of installs) await addZips(join(install, 'content', 'levels'), false)
  // user folders: old %LOCALAPPDATA%\BeamNG.drive\<ver>, new %LOCALAPPDATA%\BeamNG\BeamNG.drive\current
  const la = process.env.LOCALAPPDATA
  const userRoots = la ? [join(la, 'BeamNG.drive'), join(la, 'BeamNG', 'BeamNG.drive')].filter((p) => existsSync(p)) : []
  for (const ur of userRoots) for (const v of await dirs(ur)) {
    await addLevelDirs(join(ur, v, 'levels'), true)
    await addZips(join(ur, v, 'mods'), true)
    await addZips(join(ur, v, 'mods', 'repo'), true)
    await addZips(join(ur, v, 'mods', 'levels'), true)
  }
  for (const m of manual) {
    // a manually added folder may be the install, the user folder, or a levels folder itself
    await addZips(join(m, 'content', 'levels'), false)
    await addZips(m, true)
    await addLevelDirs(m, true)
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
    const roots = [...installs('ac').map((p) => join(p, 'content', 'tracks')), ...manual('ac').flatMap((p) => acTracksDir(p))].filter((p) => existsSync(p))
    const list = (await Promise.all(roots.map((r) => safe(() => scanAcTracks(r), [])))).flat()
    report('ac', 'Assetto Corsa', roots, dedupe(list), list.some((e) => e.aiLine) ? `${list.filter((e) => e.aiLine).length} layouts have an AI line (fast_lane.ai)` : undefined)
  }
  // rFactor 2 and Le Mans Ultimate
  for (const sim of ['rf2', 'lmu'] as SimId[]) {
    const roots = [...installs(sim), ...manual(sim)].flatMap((p) => rf2LocationsDir(p)).filter((p, i, a) => a.indexOf(p) === i)
    const list = (await Promise.all(roots.map((r) => safe(() => scanFolderList(sim, r, rf2LocationLooksReal), [])))).flat()
    report(sim, STEAM_APPS[sim]!.label, roots, dedupe(list), 'One entry per location — layouts live inside encrypted .mas files and are matched when you drive them.')
  }
  // AMS2: built-in layout catalogue (base game + DLC), marked "on disk" from Pakfiles/TRACKS/*.bff
  {
    const dirsFound: string[] = []
    for (const p of [...installs('ams2'), ...manual('ams2')]) { const d = await ams2TracksDir(p); if (d && !dirsFound.includes(d)) dirsFound.push(d) }
    const res = await ams2Library('ams2', dirsFound)
    reports.push({ sim: 'ams2', label: 'Automobilista 2', roots: dirsFound, found: res.entries.length, mods: res.extra, method: dirsFound.length ? 'scanned' : 'list',
      note: dirsFound.length ? `Built-in layout list (${AMS2_LAYOUTS.length} layouts); ${res.onDisk} found on disk in Pakfiles/TRACKS${res.extra ? `, ${res.extra} not in the list (mods/new DLC)` : ''}.` : 'Built-in layout list (base game + DLC). Install not found — add the AMS2 folder to check which tracks are on disk.' })
    entries.push(...res.entries)
  }
  // BeamNG
  {
    const roots = [...installs('beamng'), ...manual('beamng')]
    const list = await safe(() => scanBeamNG(installs('beamng'), manual('beamng')), [])
    report('beamng', 'BeamNG.drive', roots, dedupe(list), 'BeamNG maps are listed; dedicated circuits work best for the coach.')
  }
  // iRacing (owned content lives in the tracks folder)
  {
    const roots = [...installs('iracing', ['C:\\Program Files (x86)\\iRacing', 'C:\\Program Files\\iRacing']), ...manual('iracing')].flatMap((p) => subDir(p, 'tracks', 'tracks')).filter((p, i, a) => a.indexOf(p) === i)
    let list = (await Promise.all(roots.map((r) => safe(() => scanIracingTracks(r), [])))).flat()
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

/** Returns <p>/<name> if it exists; if p itself is named <name>, returns p. Never falls back to an arbitrary root. */
function subDir(p: string, name: string, selfName: string): string[] {
  const c = join(p, name)
  if (existsSync(c)) return [c]
  if (basename(p.replace(/[\\/]+$/, '')).toLowerCase() === selfName && existsSync(p)) return [p]
  return []
}
const acTracksDir = (p: string) => {
  const c = join(p, 'content', 'tracks')
  if (existsSync(c)) return [c]
  return basename(p.replace(/[\\/]+$/, '')).toLowerCase() === 'tracks' && existsSync(p) ? [p] : []
}

/** iRacing tracks folder: one entry per track; each must contain .dat/.trk content (directly or in a layout sub-folder). */
export async function scanIracingTracks(tracksDir: string): Promise<TrackEntry[]> {
  const out: TrackEntry[] = []
  for (const id of await dirs(tracksDir)) {
    if (/^(_|\.)/.test(id) || isEngineFolder(id)) continue
    const p = join(tracksDir, id)
    const subs = await Promise.all((await dirs(p)).map((d) => files(join(p, d))))
    if (!iracingTrackLooksReal(await files(p), subs)) continue
    const name = prettyName(id)
    const c = matchCircuit(name)
    out.push({ key: trackKey('iracing', id), sim: 'iracing', name: c?.name ?? name, folder: id, path: p, source: 'scanned', circuit: c?.id, country: c?.country, lengthM: c?.length, lengthSource: c?.length ? 'published' : undefined, builtinId: builtinFor(name, c?.id), aliases: [id, name, ...(c ? [c.name, ...c.aliases] : [])] })
  }
  return out
}
