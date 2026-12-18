// Track library model + matching of names reported by live telemetry to library entries.
import type { SimId } from '../types'
import { BUILTIN_LISTS, CIRCUITS, Circuit, circuitById } from './circuits'
import { TRACKS } from '../tracks'
import { parseTrackLength } from './length'

/** Node names found in a layout's kn5 files (AC reads these to place the car and time it). */
export interface RouteMarkers { start: boolean; timing: boolean; ab: boolean; hotlap: boolean; pits: number; /** false when the scan hit its size budget before reading every model */ complete: boolean }

export type TrackSource = 'scanned' | 'mod' | 'list' | 'auto' | 'manual'

export interface TrackEntry {
  key: string
  sim: SimId
  name: string
  layout?: string
  layoutName?: string
  folder?: string
  path?: string
  source: TrackSource
  isMod?: boolean
  author?: string
  lengthM?: number
  lengthSource?: 'measured' | 'published' | 'ui_track.json' | 'ai-line'
  /** The length exactly as the track's author wrote it (ui_track.json). */
  lengthRaw?: string
  /** Set when the written length is not believable; the career asks the driver for the real length. */
  lengthSuspect?: string
  country?: string
  city?: string
  description?: string
  tags?: string[]
  /** v1.5.44 ui_track.json "run" as written (clockwise / counter-clockwise / point-to-point...). */
  run?: string
  pitboxes?: number
  /** Absolute path to an AC fast_lane.ai, when present. */
  aiLine?: string
  /** Absolute path to an outline/map image (AC ui/outline.png), when present. */
  outline?: string
  /** v1.5.3 true when the layout has data/traffic.json (a traffic route, used by 2REAL). */
  trafficRoute?: boolean
  /** v1.5.3 what the layout's kn5 models contain: start grid, timing line, point-to-point gates. Only read for layouts with no AI line. */
  routeMarkers?: RouteMarkers
  /** v1.5.3 true when extension/hrl_lods.lua exists (a Horizon Life map that uses the HRL_Lods_Protect app). */
  hrlLods?: boolean
  /** AMS2/PC2: absolute path of the layout's .bff pak in Pakfiles/TRACKS, when found on disk. */
  pakFile?: string
  circuit?: string     // matching Circuit id
  builtinId?: string   // id in shared/tracks.ts (has a full geometry model)
  aliases: string[]
  createdAt?: string
}

export interface ScanReport {
  sim: SimId
  label: string
  roots: string[]
  found: number
  mods: number
  method: 'scanned' | 'list' | 'not-found'
  note?: string
  error?: string
}

export interface TrackLibrary { entries: TrackEntry[]; reports: ScanReport[]; scannedAt: string | null }

const STOP = new Set(['circuit', 'raceway', 'speedway', 'international', 'racing', 'course', 'motorsport', 'park', 'track', 'the', 'de', 'del', 'di', 'gp', 'grand', 'prix', 'ks', 'rt', 'rss', 'autodromo', 'nazionale', 'internazionale', 'and', 'at', 'of'])

/** Normalises a track name or folder id for comparisons. */
export function normTrack(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/^(ks|rt|rss|acu|vrc|lilski|pk|ddm|gpl)_/, '')
    .replace(/[_\-./\\]+/g, ' ').replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim()
}
export const tokens = (s: string) => normTrack(s).split(' ').filter((t) => t && !STOP.has(t) && !/^(19|20)\d\d$/.test(t))

function similarity(a: string, b: string): number {
  const A = new Set(tokens(a)), B = new Set(tokens(b))
  if (!A.size || !B.size) return 0
  let inter = 0
  for (const t of A) if (B.has(t)) inter++
  const jac = inter / (A.size + B.size - inter)
  const contain = inter / Math.min(A.size, B.size)
  return Math.max(jac, contain * 0.9)
}

/** Finds the real-world circuit a name most likely refers to. */
export function matchCircuit(name: string, length?: number): Circuit | undefined {
  let best: { c: Circuit; s: number } | undefined
  for (const c of CIRCUITS) {
    let s = Math.max(similarity(name, c.name), ...c.aliases.map((a) => (normTrack(a) === normTrack(name) ? 1.2 : similarity(name, a))))
    if (length && c.length) { const r = Math.abs(length - c.length) / c.length; s += r < 0.02 ? 0.15 : r > 0.25 ? -0.2 : 0 }
    if (!best || s > best.s) best = { c, s }
  }
  return best && best.s >= 0.6 ? best.c : undefined
}

export const builtinFor = (name: string, circuit?: string) => {
  if (circuit === 'brands-indy' || circuit === 'monza') return circuit
  return TRACKS.find((t) => normTrack(t.name) === normTrack(name))?.id
}

export const trackKey = (sim: SimId, id: string, layout?: string) => `${sim}:${normTrack(id).replace(/ /g, '_')}${layout ? '/' + normTrack(layout).replace(/ /g, '_') : ''}`

/** Entries for sims we can't scan (or as a fallback when an install isn't found). */
export function builtinEntries(sim: SimId): TrackEntry[] {
  const list = BUILTIN_LISTS[sim]
  if (!list) return []
  return list.tracks.map((t) => {
    const c = t.circuit ? circuitById(t.circuit) : undefined
    return {
      key: trackKey(sim, t.name), sim, name: c && sim !== 'iracing' ? c.name : t.name, folder: t.aliases?.[0], source: 'list' as const,
      lengthM: c?.length, lengthSource: c?.length ? ('published' as const) : undefined, country: c?.country, circuit: c?.id,
      builtinId: builtinFor(t.name, c?.id), aliases: [t.name, ...(t.aliases ?? []), ...(c ? [c.name, ...c.aliases] : [])]
    }
  })
}

export interface LiveTrackInfo { sim: SimId; track: string; trackId?: string; length?: number; layout?: string }

/**
 * Matches what a sim reports (folder id, display name, "Track - Config", ...) to a library entry.
 * Returns the entry and how confident the match is. Never fails: callers create an "auto" entry
 * from `autoEntry()` when nothing matches.
 */
export function matchLive(lib: TrackEntry[], info: LiveTrackInfo): { entry: TrackEntry; score: number } | null {
  const raw = info.track || ''
  if (!raw) return null
  const [base, cfg] = raw.split(/\s+[-–]\s+|\s*\|\s*/) as [string, string | undefined]
  const layout = info.layout ?? cfg
  // Exact folder match (AC mod folders such as "s2s_howdon_road_north_3d406fd3"), compared raw and
  // lower-cased so prefix stripping in normTrack can't change the result.
  const rawLc = base.trim().toLowerCase()
  const n = normTrack(raw)
  let best: { entry: TrackEntry; score: number } | null = null
  for (const e of lib) {
    let s = 0
    const sameSim = e.sim === info.sim || (info.sim === 'lmu' && e.sim === 'rf2') || (info.sim === 'simhub')
    // exact folder / key hits (AC & ACC report the folder name)
    if (e.folder && normTrack(e.folder) === normTrack(base)) s = 1.3
    if (e.folder && normTrack(e.folder) === n) s = 1.4
    if (e.folder && e.folder.trim().toLowerCase() === rawLc) s = Math.max(s, 1.5)
    // AC multi-layout mods: folder "<track>/<layout>" reported as track + trackConfiguration
    if (layout && e.folder && e.layout && `${e.folder}/${e.layout}`.toLowerCase() === `${rawLc}/${layout.trim().toLowerCase()}`) s = Math.max(s, 1.6)
    if (s === 0) {
      const names = [e.name, e.layoutName ? `${e.name} ${e.layoutName}` : '', ...e.aliases].filter(Boolean)
      s = Math.max(...names.map((x) => (normTrack(x) === n ? 1.2 : similarity(raw, x))))
    }
    if (s === 0) continue
    if (layout) {
      const l = normTrack(layout)
      if (e.layout && (normTrack(e.layout) === l || (e.layoutName && normTrack(e.layoutName) === l))) s += 0.25
      else if (e.layout || e.layoutName) s -= 0.1
    } else if (e.layout && !info.length) s -= 0.02 // prefer the base layout when nothing else is known
    if (info.length && e.lengthM) { const r = Math.abs(info.length - e.lengthM) / e.lengthM; s += r < 0.015 ? 0.2 : r < 0.05 ? 0.05 : r > 0.2 ? -0.3 : -0.05 }
    if (sameSim) s += 0.15
    else s -= 0.25
    if (!best || s > best.score) best = { entry: e, score: s }
  }
  return best && best.score >= 0.75 ? best : null
}

/** Creates a library entry for a track we've never seen (e.g. a mod we couldn't scan). */
export function autoEntry(info: LiveTrackInfo, now = new Date()): TrackEntry {
  const c = matchCircuit(info.track, info.length)
  const display = prettyName(info.track)
  return {
    key: trackKey(info.sim, info.track, info.layout), sim: info.sim, name: display, layout: info.layout, folder: info.track, source: 'auto',
    lengthM: info.length ? Math.round(info.length) : c?.length, lengthSource: info.length ? 'measured' : c?.length ? 'published' : undefined,
    country: c?.country, circuit: c?.id, builtinId: builtinFor(display, c?.id), aliases: [info.track], createdAt: now.toISOString(),
    isMod: !c
  }
}

/** "ks_brands_hatch" -> "Brands Hatch" */
export function prettyName(s: string): string {
  if (/[A-Z]/.test(s) && /\s/.test(s)) return s.trim()
  return normTrack(s).split(' ').map((w) => (w.length <= 3 && /\d/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
}

/** Resolve-or-create: always returns an entry; `created` is true when a new auto entry was made. */
export function resolveTrack(lib: TrackEntry[], info: LiveTrackInfo): { entry: TrackEntry; created: boolean } {
  const m = matchLive(lib, info)
  if (m) return { entry: m.entry, created: false }
  const existing = lib.find((e) => e.key === trackKey(info.sim, info.track, info.layout))
  if (existing) return { entry: existing, created: false }
  return { entry: autoEntry(info), created: true }
}

/** Parses AC's ui_track.json "length" strings: "5793m", "5.793 km", "3.6 mi", "5793", "5.880 m", "1/4 mile".
 *  Returns undefined for values that cannot be a real venue (see parseTrackLength for the reason). */
export function parseLengthString(v: unknown): number | undefined {
  return parseTrackLength(v).m
}

/** Minimal Valve KeyValues reader for steamapps/libraryfolders.vdf — returns library paths. */
export function parseLibraryFolders(vdf: string): { path: string; apps: string[] }[] {
  const out: { path: string; apps: string[] }[] = []
  const re = /"path"\s+"((?:[^"\\]|\\.)*)"/g
  let m: RegExpExecArray | null
  const positions: { path: string; at: number }[] = []
  while ((m = re.exec(vdf))) positions.push({ path: m[1].replace(/\\\\/g, '\\'), at: m.index })
  positions.forEach((p, i) => {
    const chunk = vdf.slice(p.at, positions[i + 1]?.at ?? vdf.length)
    const apps = /"apps"\s*\{([^}]*)\}/.exec(chunk)?.[1].match(/"(\d+)"\s+"\d+"/g)?.map((x) => x.match(/"(\d+)"/)![1]) ?? []
    out.push({ path: p.path, apps })
  })
  // very old format: "1" "D:\\SteamLibrary"
  if (!out.length) for (const mm of vdf.matchAll(/"\d+"\s+"([A-Za-z]:\\\\[^"]+)"/g)) out.push({ path: mm[1].replace(/\\\\/g, '\\'), apps: [] })
  return out
}
