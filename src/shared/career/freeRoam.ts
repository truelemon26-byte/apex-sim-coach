// v1.5.3 Free Roam: drive a car you own on a large open map, with no race, no AI and no clock.
//
// WHAT COUNTS AS A FREE-ROAM MAP (Liam: "if any sprint or circuits are routed on the maps add them to the series,
// if not add them as free roam options"). A layout is a *race route* when AC could race or time it:
//   • it has an AI line (ai/fast_lane.ai), or
//   • its kn5 models carry a start grid (AC_START_n), a timing line (AC_TIME_n_L/R), or point-to-point gates (AC_AB_*).
// A layout with none of those is an open map. Layouts with no AI line that were never scanned for markers fall back to
// words the author wrote ("free roam", "open world", "cruising"…) plus a traffic route or a very long nominal length.
// The driver can overrule any layout in Settings → Career → Free Roam (mark as free roam / mark as race route).
//
// Only the career's own rules decide where a layout goes: race routes stay in the normal track pool (class, length and
// region rules unchanged); free-roam layouts are removed from every series pool and listed here instead.
import { prettyName, trackKey, type TrackEntry } from '../tracklib/library'
import { isRetiredTrack } from '../tracklib/retired'
import type { CareerState, Trophy } from './engine'
import { areaOf, countryCode } from './regions'

export type FreeRoamMark = 'free-roam' | 'race'
export interface FreeRoamVerdict { freeRoam: boolean; reason: string; basis: 'user' | 'ai-line' | 'markers' | 'words' | 'none' }

/** Words authors use for open maps. Deliberately narrow: "road", "street" and "traffic" alone are NOT open-world cues. */
export const OPEN_WORLD_WORDS = /\b(free ?roam|freeroam|open[- ]world|open map|cruis(e|es|ing)|sandbox|explor(e|ation)|roam(ing)?)\b/i
/** A nominal length this long is not a lap. */
export const OPEN_MAP_MIN_NOMINAL_M = 10000

export const looksOpenWorld = (e: Pick<TrackEntry, 'name' | 'tags' | 'description' | 'lengthM' | 'trafficRoute'>): boolean => {
  const text = [e.name, ...(e.tags ?? []), e.description ?? ''].join(' ')
  return OPEN_WORLD_WORDS.test(text) && (!!e.trafficRoute || (e.lengthM ?? 0) >= OPEN_MAP_MIN_NOMINAL_M)
}

/** Should the scanner read this layout's kn5 models for route markers? (Only open-map candidates: models are huge.) */
/** A traffic route on a layout whose length is at least this (or is not a believable lap length at all) makes it worth reading the models. */
export const TRAFFIC_SCAN_MIN_M = 5000
export const worthMarkerScan = (e: Pick<TrackEntry, 'name' | 'tags' | 'description' | 'lengthM' | 'lengthSuspect' | 'trafficRoute' | 'hrlLods' | 'aiLine'>) =>
  !e.aiLine && (!!e.hrlLods || looksOpenWorld(e) || (!!e.trafficRoute && (!e.lengthM || !!e.lengthSuspect || e.lengthM >= TRAFFIC_SCAN_MIN_M)))

export function classifyLayout(e: TrackEntry, marks: Record<string, FreeRoamMark> = {}): FreeRoamVerdict {
  const m = marks[e.key]
  if (m === 'free-roam') return { freeRoam: true, reason: 'You marked this layout as a free-roam map.', basis: 'user' }
  if (m === 'race') return { freeRoam: false, reason: 'You marked this layout as a race route.', basis: 'user' }
  if (e.sim !== 'ac') return { freeRoam: false, reason: 'Free roam is Assetto Corsa only.', basis: 'none' }
  if (e.aiLine) return { freeRoam: false, reason: 'Has an AI line (fast_lane.ai), so AC can race it.', basis: 'ai-line' }
  const mk = e.routeMarkers
  if (mk) {
    const found = [mk.start && 'a start grid', mk.timing && 'a timing line', mk.ab && 'point-to-point gates', mk.hotlap && 'a hotlap start'].filter(Boolean) as string[]
    if (found.length) return { freeRoam: false, reason: `Its models carry ${found.join(' and ')}, so it is a routed sprint or circuit.`, basis: 'markers' }
    if (mk.complete) return { freeRoam: true, reason: `No AI line, no start grid, no timing line and no point-to-point gates in its models${mk.pits ? ` (just ${mk.pits} pit boxes to spawn in)` : ''}: an open map, nothing to race.`, basis: 'markers' }
  }
  if (looksOpenWorld(e)) return { freeRoam: true, reason: 'Described as an open map with no AI line, and its models were not checked for a route.', basis: 'words' }
  return { freeRoam: false, reason: 'Not described as an open map.', basis: 'none' }
}

// ───────────────────────────── maps

/** Authors and add-ons we know by folder id. Anything else is credited from its own ui_track.json. */
type RegistryEntry = { title: string; credit: string; site?: string; addon?: string; licence: string }
const HL_LICENCE = 'Third-party Patreon map, used from your own AC install. Apex Sim Coach does not bundle, edit or redistribute it.'
const HL = { credit: 'Horizon Life', site: 'https://patreon.com/Horizon_Life', licence: HL_LICENCE } as const
export const FREE_ROAM_REGISTRY: Record<string, RegistryEntry> = {
  horizon_life_nevada_roads: { ...HL, title: 'Nevada Roads', addon: 'HRL_Lods_Protect_V2' },
  horizon_hautes_alpes: { ...HL, title: 'Hautes-Alpes' },
  horizon_life_guadalupe: { ...HL, title: 'Guadalupe' },
  horizon_life_les_adret: { ...HL, title: 'Les Adrets de l’Estérel' },
  horizon_life_mexico_roads: { ...HL, title: 'Mexico Roads' },
  'horizon_life_paris_idf_1.0': { ...HL, title: 'Paris Île-de-France' },
  horizon_life_singapore_project_extension: { ...HL, title: 'Singapore Project' },
  'horizon_life_florida_1.0': { ...HL, title: 'Florida' }
}
/** A map whose author link or tags say Horizon Life is credited to them even when its folder is not listed above (new releases). */
export const isHorizonLife = (e: Pick<TrackEntry, 'author' | 'tags' | 'folder'>) => /patreon\.com\/Horizon_Life/i.test(e.author ?? '') || (e.tags ?? []).some((t) => /^horizon life$/i.test(t)) || /^horizon_/i.test(e.folder ?? '')
const registryFor = (e: Pick<TrackEntry, 'author' | 'tags' | 'folder'>): RegistryEntry | undefined =>
  FREE_ROAM_REGISTRY[(e.folder ?? '').toLowerCase()] ?? (isHorizonLife(e) ? { ...HL, title: mapTitleFor(e.folder ?? '') } : undefined)
/** A readable name for a map folder ("horizon_life_nevada_roads" → "Nevada Roads"). */
/** The id a library key carries for a folder (what trackKey makes of it): "horizon_life_paris_idf_1.0" → "horizon_life_paris_idf_1_0". Idempotent. */
export const mapId = (folder: string): string => trackKey('ac', folder).slice(3)
const REGISTRY_BY_ID = new Map(Object.entries(FREE_ROAM_REGISTRY).map(([f, r]) => [mapId(f), r] as const))
export const mapTitleFor = (folderOrId: string): string => REGISTRY_BY_ID.get(mapId(folderOrId))?.title ?? prettyName(mapId(folderOrId).replace(/^horizon_life_|^horizon_/, ''))
export const HRL_ADDON = { id: 'HRL_Lods_Protect_V2', name: 'HRL LOD & Patreon activation app', lua: 'apps\\lua\\HRL_Lods_Protect_V2', author: 'Horizon Life (HRL)' } as const

export interface FreeRoamMap {
  key: string
  folder: string
  layout?: string
  name: string
  /** from ui_track.json: an open map's "length" is nominal, not a lap */
  nominalLengthM?: number
  /** the author's own text when it is not a believable lap length ("1700km") */
  lengthText?: string
  /** the map (folder) this layout belongs to, e.g. "Paris Île-de-France" */
  title: string
  country?: string
  city?: string
  pitboxes?: number
  author?: string
  description?: string
  tags: string[]
  trafficRoute: boolean
  /** needs the Horizon Life app to adjust LODs / activate (extension/hrl_lods.lua present) */
  needsHrlApp: boolean
  /** the HRL app is a known optional companion for this folder, even when this layout has no hrl_lods.lua */
  hrlApp: boolean
  region: string
  credit: string
  licence: string
  verdict: FreeRoamVerdict
}

/** Region label from the existing country mapping (US / unknown → International). */
export function regionLabelFor(country?: string): string {
  const code = countryCode(country)
  const area = areaOf({ country: code ?? country })
  return area === 'british' ? 'British' : area === 'european' ? 'European' : 'International'
}

export function freeRoamMaps(entries: TrackEntry[], marks: Record<string, FreeRoamMark> = {}): FreeRoamMap[] {
  const out: FreeRoamMap[] = []
  for (const e of entries) {
    if (e.sim !== 'ac' || !e.folder) continue
    if (isRetiredTrack(e)) continue
    const v = classifyLayout(e, marks)
    if (!v.freeRoam) continue
    const reg = registryFor(e)
    const author = e.author?.replace(/\?.*$/, '')
    out.push({
      key: e.key, folder: e.folder, layout: e.layout, name: e.name, title: reg?.title ?? e.name, nominalLengthM: e.lengthM, lengthText: e.lengthM ? undefined : e.lengthRaw, country: e.country, city: e.city, pitboxes: e.pitboxes,
      author: reg?.credit ?? author, description: e.description, tags: e.tags ?? [], trafficRoute: !!e.trafficRoute, needsHrlApp: !!e.hrlLods, hrlApp: !!e.hrlLods || !!reg?.addon,
      region: regionLabelFor(e.country),
      credit: reg ? `${reg.credit}${reg.site ? ` · ${reg.site}` : ''}` : author ? `Map by ${author}` : 'Author not stated in the map’s files',
      licence: reg?.licence ?? 'Third-party map, used from your own AC install.',
      verdict: v
    })
  }
  return out.sort((a, b) => a.title.localeCompare(b.title) || a.name.localeCompare(b.name) || (a.layout ?? '').localeCompare(b.layout ?? ''))
}

/** One map (folder) with its drivable layouts, for the picker: 8 maps instead of 31 rows. */
export interface FreeRoamGroup {
  folder: string
  title: string
  region: string
  country?: string
  credit: string
  licence: string
  layouts: FreeRoamMap[]
  trafficRoute: boolean
  needsHrlApp: boolean
}
export function groupFreeRoamMaps(maps: FreeRoamMap[]): FreeRoamGroup[] {
  const by = new Map<string, FreeRoamGroup>()
  for (const m of maps) {
    const g = by.get(m.folder.toLowerCase())
    if (g) { g.layouts.push(m); g.trafficRoute ||= m.trafficRoute; g.needsHrlApp ||= m.needsHrlApp }
    else by.set(m.folder.toLowerCase(), { folder: m.folder, title: m.title, region: m.region, country: m.country, credit: m.credit, licence: m.licence, layouts: [m], trafficRoute: m.trafficRoute, needsHrlApp: m.needsHrlApp })
  }
  return [...by.values()].sort((a, b) => a.title.localeCompare(b.title))
}

/** Keys of the layouts that must never reach a series calendar. */
export const freeRoamKeys = (entries: TrackEntry[], marks: Record<string, FreeRoamMark> = {}) => new Set(freeRoamMaps(entries, marks).map((m) => m.key))

// ───────────────────────────── options & state

export const TRAFFIC_LEVELS = [
  { id: 'off', label: 'No traffic', density: 0 },
  { id: 'light', label: 'Light', density: 20 },
  { id: 'medium', label: 'Medium', density: 50 },
  { id: 'busy', label: 'Busy', density: 100 }
] as const
export type TrafficLevel = (typeof TRAFFIC_LEVELS)[number]['id']

export interface FreeRoamOptions {
  carUid: string
  mapKey: string
  /** minutes since midnight */
  timeMin: number
  weather: string | null
  traffic: TrafficLevel
  /** 1 = real time; AC's TIME_MULT */
  timeMult: 1 | 5 | 10
}
export const DEFAULT_FREE_ROAM: Omit<FreeRoamOptions, 'carUid' | 'mapKey'> = { timeMin: 11 * 60, weather: null, traffic: 'light', timeMult: 1 }

export interface FreeRoamStats {
  /** metres driven in real AC sessions launched from Free Roam */
  metres: number
  sessions: number
  perMap: Record<string, { metres: number; sessions: number; lastAt: string }>
  perCar: Record<string, number>
  /** milestone ids already awarded */
  awarded: string[]
}
export interface FreeRoamState {
  /** the driver's overrides: this layout is a free-roam map / a race route */
  marks: Record<string, FreeRoamMark>
  stats: FreeRoamStats
  /** last choices, so the screen opens as it was left */
  last?: Partial<FreeRoamOptions>
  /** Free Roam career progression (daily cap, jobs, rentals, exploration, zones, rivals, drive-to-track) */
  career?: import('./freeRoamCareer').FreeRoamCareerData
}
export const emptyFreeRoam = (): FreeRoamState => ({ marks: {}, stats: { metres: 0, sessions: 0, perMap: {}, perCar: {}, awarded: [] } })
export const freeRoamOf = (st: Pick<CareerState, 'freeRoam'>): FreeRoamState => st.freeRoam ?? emptyFreeRoam()

export const KM_PER_MILE = 1.609344
export const fmtMiles = (m: number) => `${(m / 1000 / KM_PER_MILE).toFixed(m / 1000 / KM_PER_MILE < 10 ? 1 : 0)} mi`
export const fmtKm = (m: number) => `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`

// ───────────────────────────── miles driven (real telemetry only)

/** Fastest speed we believe (m/s, ≈ 540 km/h). Faster frames are glitches. */
export const MAX_BELIEVABLE_SPEED = 150
/** A gap between frames longer than this (s) is a pause, a replay jump or a lost connection: nothing is counted for it. */
export const MAX_FRAME_GAP_S = 1.5

export interface OdoState { lastTime: number | null; lastSpeed: number; metres: number }
export const newOdo = (): OdoState => ({ lastTime: null, lastSpeed: 0, metres: 0 })
/** Trapezoid integration of AC's own speed over its own clock. Never adds from a glitch, a pause or a jump backwards. */
export function stepOdo(o: OdoState, f: { time: number; speed: number }): OdoState {
  if (!Number.isFinite(f.time) || !Number.isFinite(f.speed)) return o
  const v = Math.max(0, Math.min(MAX_BELIEVABLE_SPEED, f.speed))
  if (o.lastTime == null) return { lastTime: f.time, lastSpeed: v, metres: o.metres }
  const dt = f.time - o.lastTime
  if (dt <= 0 || dt > MAX_FRAME_GAP_S) return { lastTime: f.time, lastSpeed: v, metres: o.metres }
  return { lastTime: f.time, lastSpeed: v, metres: o.metres + ((o.lastSpeed + v) / 2) * dt }
}

/** Milestones. Rewards are trophies and a title only: no credits, so there is nothing to farm. */
export const MILESTONES = [
  { id: 'fr-25', miles: 25, title: 'Open road: 25 miles', detail: 'First 25 miles driven in Free Roam.' },
  { id: 'fr-100', miles: 100, title: 'Open road: 100 miles', detail: '100 miles driven in Free Roam.' },
  { id: 'fr-250', miles: 250, title: 'Open road: 250 miles', detail: '250 miles driven in Free Roam.' },
  { id: 'fr-500', miles: 500, title: 'Open road: 500 miles', detail: '500 miles driven in Free Roam.' },
  { id: 'fr-1000', miles: 1000, title: 'Open road: 1,000 miles', detail: '1,000 miles driven in Free Roam.' }
] as const
export const nextMilestone = (metres: number) => MILESTONES.find((m) => m.miles * KM_PER_MILE * 1000 > metres) ?? null

/** Per-map trophies: miles driven on one map, across all of its layouts. Trophies only, like the totals above. */
export const MAP_MILESTONE_MILES = [10, 50, 150] as const
export interface MapMilestone { id: string; miles: number; title: string; detail: string; folder: string }
export const mapMilestones = (folderOrId: string): MapMilestone[] => {
  const t = mapTitleFor(folderOrId)
  const f = mapId(folderOrId)
  return MAP_MILESTONE_MILES.map((miles) => ({ id: `frm:${f}:${miles}`, miles, folder: f, title: `${t}: ${miles} miles`, detail: `${miles} miles driven on ${t} in Free Roam.` }))
}
/** "ac:horizon_life_paris_idf_1_0/la_plaine" → "horizon_life_paris_idf_1_0" (the map a layout key belongs to) */
export const folderOfKey = (key: string) => key.replace(/^[a-z0-9]+:/, '').split('/')[0]
/** Metres driven on one map (folder), summed over its layouts. */
export const mapMetres = (stats: Pick<FreeRoamStats, 'perMap'>, folder: string) =>
  Object.entries(stats.perMap).filter(([k]) => folderOfKey(k) === mapId(folder)).reduce((a, [, v]) => a + v.metres, 0)
export const nextMapMilestone = (metres: number, folder: string) => mapMilestones(folder).find((m) => m.miles * KM_PER_MILE * 1000 > metres) ?? null

/** Add one finished session to the career. Under 100 m is ignored (a launch that never moved). */
export function recordFreeRoam(st: CareerState, o: { metres: number; mapKey: string; carUid: string; at?: string }): { state: CareerState; awarded: { id: string; title: string; detail: string }[] } {
  const at = o.at ?? new Date().toISOString()
  const fr = freeRoamOf(st)
  const metres = Math.max(0, Math.min(2_000_000, Math.round(o.metres)))
  if (metres < 100) return { state: st, awarded: [] }
  const prev = fr.stats.perMap[o.mapKey] ?? { metres: 0, sessions: 0, lastAt: at }
  const total = fr.stats.metres + metres
  const stats: FreeRoamStats = {
    metres: total, sessions: fr.stats.sessions + 1,
    perMap: { ...fr.stats.perMap, [o.mapKey]: { metres: prev.metres + metres, sessions: prev.sessions + 1, lastAt: at } },
    perCar: { ...fr.stats.perCar, [o.carUid]: (fr.stats.perCar[o.carUid] ?? 0) + metres },
    awarded: [...fr.stats.awarded]
  }
  const folder = folderOfKey(o.mapKey)
  const onMap = mapMetres(stats, folder)
  const awarded: { id: string; title: string; detail: string }[] = [
    ...MILESTONES.filter((m) => !stats.awarded.includes(m.id) && total >= m.miles * KM_PER_MILE * 1000),
    ...mapMilestones(folder).filter((m) => !stats.awarded.includes(m.id) && onMap >= m.miles * KM_PER_MILE * 1000)
  ]
  let seq = st.seq
  const trophies: Trophy[] = [...st.trophies]
  for (const m of awarded) {
    stats.awarded.push(m.id); seq += 1
    trophies.push({ id: `tr${seq}`, at, title: m.title, detail: m.detail, tier: 'special' })
  }
  return { state: { ...st, seq, trophies, freeRoam: { ...fr, stats } }, awarded }
}
