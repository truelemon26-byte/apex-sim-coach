// Career track pools: every series draws its rounds from tracks tagged by type (street, club, kart, GP,
// rally stage, hillclimb, rallycross). Stock entries are taken from the verified Legends/AMS2 data in the
// app; scanned mod tracks are tagged from their name/tags and Liam can override any tag.
import type { SimId } from '../types'
import type { TrackEntry } from '../tracklib/library'
import { trackKey } from '../tracklib/library'
import { EU, TRAVEL, type Series, type TrackType } from './catalog'
import { restrictedForSeries, streetCircuitOf, suitableForSeries } from './suitability'

export interface PoolTrack {
  key: string
  sim: SimId
  name: string
  type: TrackType
  country?: string
  lengthM?: number
  /** stock = ships with the sim (AC Kunos / AMS2 Reiza); mod = scanned mod/third-party track. */
  origin: 'stock' | 'mod'
  /** Folder / layout ids used to match the live session. */
  folder: string
  layout?: string
  note?: string
  /** Pit boxes from the track's ui_track.json (limits the AI field). */
  pitboxes?: number
  /** True when the user overrode the type tag. */
  overridden?: boolean
  /** v1.4.4: ui_track.json tags / description, used by the circuit-only rules (suitability.ts) */
  tags?: string[]
  description?: string
}

const ac = (folder: string, layout: string | undefined, name: string, type: TrackType, country: string | undefined, lengthM?: number, note?: string): PoolTrack =>
  ({ key: trackKey('ac', folder, layout), sim: 'ac', name, type, country, lengthM, origin: 'stock', folder, layout, note })
const ams2 = (file: string, name: string, type: TrackType, country: string | undefined, note?: string): PoolTrack =>
  ({ key: trackKey('ams2', file), sim: 'ams2', name, type, country, origin: 'stock', folder: file, note })

/** Stock tracks (AC folder ids from the Legends catalogue; AMS2 layout files from shared/tracklib/ams2.ts). */
export const STOCK_TRACKS: PoolTrack[] = [
  // Assetto Corsa
  ac('ks_brands_hatch', 'indy', 'Brands Hatch Indy', 'club', 'GB', 1929),
  ac('magione', undefined, 'Magione', 'club', 'IT', 2507),
  ac('ks_vallelunga', 'club_circuit', 'Vallelunga Club', 'club', 'IT', 1747),
  ac('ks_silverstone', 'national', 'Silverstone National', 'club', 'GB', 2639),
  ac('ks_red_bull_ring', 'layout_national', 'Red Bull Ring National', 'club', 'AT', 2336),
  ac('ks_monza66', 'junior', 'Monza Junior (1966)', 'club', 'IT', 2405),
  ac('ks_black_cat_county', 'layout_short', 'Black Cat County Short', 'club', undefined, undefined, 'Fictional Kunos circuit; travel cost is nominal.'),
  ac('ks_highlands', 'layout_short', 'Highlands Short', 'club', undefined, undefined, 'Fictional Kunos circuit; travel cost is nominal.'),
  ac('ks_nurburgring', 'layout_sprint_a', 'Nürburgring Sprint', 'club', 'DE', 3629),
  ac('ks_brands_hatch', 'gp', 'Brands Hatch GP', 'gp', 'GB', 3908),
  ac('ks_silverstone', 'gp', 'Silverstone GP', 'gp', 'GB', 5891),
  ac('monza', undefined, 'Monza', 'gp', 'IT', 5793),
  ac('imola', undefined, 'Imola', 'gp', 'IT', 4909),
  ac('mugello', undefined, 'Mugello', 'gp', 'IT', 5245),
  ac('spa', undefined, 'Spa-Francorchamps', 'gp', 'BE', 7004),
  ac('ks_red_bull_ring', 'layout_gp', 'Red Bull Ring GP', 'gp', 'AT', 4318),
  ac('ks_laguna_seca', undefined, 'Laguna Seca', 'gp', 'US', 3602),
  ac('ks_zandvoort', undefined, 'Zandvoort', 'gp', 'NL', 4307),
  ac('ks_vallelunga', 'extended_circuit', 'Vallelunga', 'gp', 'IT', 4085),
  ac('trento-bondone', undefined, 'Trento–Bondone hillclimb', 'hillclimb', 'IT', undefined, 'Point-to-point tarmac climb; the only stock AC stage-style road.'),
  // Automobilista 2
  ams2('adelaide_modern', 'Adelaide Street Circuit', 'street', 'AU'),
  ams2('adelaide_historic', 'Adelaide Street Circuit (historic)', 'street', 'AU'),
  ams2('salvador', 'Salvador Street Circuit', 'street', 'BR'),
  ams2('long_beach', 'Long Beach', 'street', 'US', 'May be paid DLC in AMS2. The track scanner shows whether you have it.'),
  ams2('brandshatch_indy', 'Brands Hatch Indy', 'club', 'GB'),
  ams2('donington_nat', 'Donington National', 'club', 'GB'),
  ams2('cadwellpark', 'Cadwell Park', 'club', 'GB'),
  ams2('monza_2020_junior', 'Monza Junior', 'club', 'IT'),
  ams2('hockenheim_shorta', 'Hockenheim Short A', 'club', 'DE'),
  ams2('speedland1', 'Speedland 1', 'kart', undefined, 'Fictional kart track; travel cost is nominal.'),
  ams2('speedland2', 'Speedland 2', 'kart', undefined, 'Fictional kart track; travel cost is nominal.'),
  ams2('buskerud_short', 'Buskerud Short', 'kart', 'NO'),
  ams2('buskerud_long', 'Buskerud Long', 'kart', 'NO'),
  ams2('granja_viana_kgv101', 'Granja Viana KGV 101', 'kart', 'BR'),
  ams2('interlagoskart1', 'Interlagos Kart 1', 'kart', 'BR'),
  ams2('londrinakart1', 'Londrina Kart 1', 'kart', 'BR'),
  ams2('brandshatch_gp', 'Brands Hatch GP', 'gp', 'GB'),
  ams2('donington_gp', 'Donington GP', 'gp', 'GB'),
  ams2('imola', 'Imola', 'gp', 'IT'),
  ams2('ascurra_rx', 'Ascurra rallycross', 'rallycross', 'BR'),
  ams2('tykki_rx', 'Tykki rallycross', 'rallycross', 'FI'),
  ams2('foz_rx', 'Foz do Iguaçu rallycross', 'rallycross', 'BR'),
  ams2('barcelona_rx', 'Barcelona rallycross', 'rallycross', 'ES'),
  ams2('hockenheim_rx', 'Hockenheim rallycross', 'rallycross', 'DE')
]

/** Type tag for a scanned mod/unknown track from its name, folder, tags and length. */
export function guessTrackType(e: Pick<TrackEntry, 'name' | 'folder' | 'layout' | 'layoutName' | 'tags' | 'lengthM' | 'description'>): TrackType {
  const t = ` ${[e.name, e.folder, e.layout, e.layoutName, ...(e.tags ?? []), e.description ?? ''].join(' ').toLowerCase().replace(/[_-]+/g, ' ')} `
  if (/\b(kart|karting|kartodromo|kartbahn)\b/.test(t)) return 'kart'
  if (/\b(rallycross|rx)\b/.test(t)) return 'rallycross'
  if (/\b(hill ?climb|bergrennen|berg|pikes|bondone|climb)\b/.test(t)) return 'hillclimb'
  if (/\b(rally|ss ?\d+|special stage|gravel|stage \d+|forest|wrc|tarmac stage|p2p|point to point)\b/.test(t)) return 'rally'
  // v1.4.4: touge / mountain passes are hillclimb-style roads; public-road, highway, freeroam and drift maps are street/road courses
  if (/\b(touge|mountain pass|pass road)\b/.test(t)) return 'hillclimb'
  if (/\b(street|city|town|urban|downtown|stadt|harbour|harbor|docks|seafront|promenade|village|streets|road|roads|highway|motorway|freeroam|free roam|drift|shutoko|wangan|traffic)\b/.test(t) && !/\broad (atlanta|america)\b/.test(t) && !/\broad course\b/.test(t)) return 'street'
  if (e.lengthM && e.lengthM > 0 && e.lengthM < 3200) return 'club'
  if (e.lengthM && e.lengthM >= 3200) return 'gp'
  return 'club'
}

/** Full pool: stock tracks plus scanned non-stock tracks (tagged), with user overrides applied. */
export function buildPool(entries: TrackEntry[], overrides: Record<string, string> = {}): PoolTrack[] {
  const stockKeys = new Set(STOCK_TRACKS.map((t) => t.key))
  const mods: PoolTrack[] = entries
    .filter((e) => (e.source === 'scanned' || e.source === 'mod') && (e.sim === 'ac' || e.sim === 'ams2' || e.sim === 'acc' || e.sim === 'rf2' || e.sim === 'lmu') && !stockKeys.has(e.key))
    .filter((e) => e.isMod || (e.sim === 'ac' && !/^ks_/.test(e.folder ?? '') && !STOCK_TRACKS.some((s) => s.folder === e.folder)))
    .map((e) => ({ key: e.key, sim: e.sim, name: [e.name, e.layoutName].filter(Boolean).join(' — '), type: guessTrackType(e), country: e.country, lengthM: e.lengthM, origin: 'mod' as const, folder: e.folder ?? e.key, layout: e.layout, tags: e.tags, description: e.description, note: e.author ? `Mod by ${e.author}` : 'Mod track' }))
  const pits = new Map(entries.filter((e) => e.pitboxes).map((e) => [e.key, e.pitboxes!]))
  return [...STOCK_TRACKS, ...mods].map((t) => (pits.has(t.key) ? { ...t, pitboxes: pits.get(t.key) } : t)).map((t) => (overrides[t.key] ? { ...t, type: overrides[t.key] as TrackType, overridden: true } : t))
}

/** Installed = present in the scanned library (AC/AMS2 scans). Unknown when the sim wasn't scanned. */
export function installedState(t: PoolTrack, entries: TrackEntry[]): 'installed' | 'not-found' | 'unknown' {
  if (entries.some((e) => e.key === t.key)) return 'installed'
  const scanned = entries.some((e) => e.sim === t.sim && (e.source === 'scanned' || e.source === 'mod'))
  return scanned ? 'not-found' : 'unknown'
}

export interface SeriesPool { tracks: PoolTrack[]; usingFallback: boolean; preferredMissing: TrackType[] }

/** Tracks a series can race, restricted to the sims its car can be driven in. Falls back (labelled) when the preferred type has none. */
export function poolForSeries(series: Series, pool: PoolTrack[], sims: SimId[]): SeriesPool {
  // v1.4.4: circuit-only classes (GT, F1–F3, juniors, karts, Le Mans) never get roads, streets, stages or drift maps
  const inSims = pool.filter((t) => sims.includes(t.sim) || (t.sim === 'lmu' && sims.includes('rf2'))).filter((t) => suitableForSeries(t, series.id).ok)
  // v1.4.5: a recognised street circuit (Monaco, Baku…) is typed "street" by the scan but is a GP venue for circuit-only classes
  const preferred = inSims.filter((t) => series.trackTypes.includes(t.type) || (restrictedForSeries(series.id) && series.trackTypes.includes('gp') && !!streetCircuitOf(t)))
  if (preferred.length >= 2) return { tracks: preferred, usingFallback: false, preferredMissing: [] }
  const fb = inSims.filter((t) => series.fallbackTypes.includes(t.type))
  return { tracks: [...preferred, ...fb], usingFallback: fb.length > 0, preferredMissing: series.trackTypes.filter((ty) => !preferred.some((t) => t.type === ty)) }
}

export function travelBand(country?: string): { band: keyof typeof TRAVEL; nominal: boolean } {
  if (!country) return { band: 'domestic', nominal: true }
  if (country === 'GB') return { band: 'domestic', nominal: false }
  if (EU.has(country)) return { band: 'europe', nominal: false }
  return { band: 'far', nominal: false }
}

export function trackMatches(t: Pick<PoolTrack, 'key' | 'sim' | 'folder' | 'layout'>, sim: SimId, liveTrack: string, liveKey?: string): boolean {
  if (sim !== t.sim && !(t.sim === 'rf2' && sim === 'lmu')) return false
  if (liveKey && liveKey === t.key) return true
  const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
  const lk = n(liveKey ?? '') + '|' + n(liveTrack)
  if (!lk.includes(n(t.folder))) return false
  return t.layout ? lk.includes(n(t.layout)) || (!!liveKey && liveKey.endsWith('/' + t.layout)) : true
}
