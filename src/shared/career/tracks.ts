// Career track pools: every series draws its rounds from tracks tagged by type (street, club, kart, GP,
// rally stage, hillclimb, rallycross). Stock entries are taken from the verified Legends/AMS2 data in the
// app; scanned mod tracks are tagged from their name/tags and Liam can override any tag.
import type { SimId } from '../types'
import type { TrackEntry } from '../tracklib/library'
import { trackKey } from '../tracklib/library'
import { EU, TRAVEL, type Series, type TrackType } from './catalog'
import { restrictedForSeries, streetCircuitOf, suitableForSeries, trackKind } from './suitability'
import { areaOf, countryCode, inRegion, type RegionId } from './regions'
import { classifyLayout, type FreeRoamMark } from './freeRoam'
import { isNorthTynesideTrack, isParisRaceRoute, isRetiredTrack } from '../tracklib/retired'

export interface PoolTrack {
  key: string
  sim: SimId
  name: string
  /** Official full circuit name (e.g. Autodromo Nazionale Monza); `name` keeps the spoken voiceover short name. */
  officialName?: string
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
  /** v1.5.44 ui_track.json "run" (point-to-point layouts are timed stages only, completeCircuit.ts). */
  run?: string
  /** v1.5: false when the scan found no AI line (fast_lane.ai) — rally stages / time trials only. Stock = true. */
  ai?: boolean
  /** v1.5: the length as the author wrote it, and why it was not believed (the driver can set the real length). */
  lengthRaw?: string
  lengthSuspect?: string
  /** v1.5: true when the driver set this length by hand. */
  lengthOverridden?: boolean
  /** v1.5: author credited in ui_track.json (mods). */
  author?: string
}

const ac = (folder: string, layout: string | undefined, name: string, type: TrackType, country: string | undefined, lengthM?: number, note?: string, officialName?: string): PoolTrack =>
  ({ key: trackKey('ac', folder, layout), sim: 'ac', name, officialName, type, country, lengthM, origin: 'stock', folder, layout, note })
export const officialTrackName = (t: Pick<PoolTrack, 'name' | 'officialName'>): string => t.officialName ?? t.name
const ams2 = (file: string, name: string, type: TrackType, country: string | undefined, note?: string): PoolTrack =>
  ({ key: trackKey('ams2', file), sim: 'ams2', name, type, country, origin: 'stock', folder: file, note })

/** Stock tracks (AC folder ids from the Legends catalogue; AMS2 layout files from shared/tracklib/ams2.ts). */
export const STOCK_TRACKS: PoolTrack[] = [
  // Assetto Corsa
  ac('ks_brands_hatch', 'indy', 'Brands Hatch Indy', 'club', 'GB', 1929, undefined, 'Brands Hatch Circuit (Indy)'),
  ac('magione', undefined, 'Magione', 'club', 'IT', 2507, undefined, "Autodromo dell'Umbria (Magione)"),
  ac('ks_vallelunga', 'club_circuit', 'Vallelunga Club', 'club', 'IT', 1747, undefined, 'Autodromo Vallelunga (Club)'),
  ac('ks_silverstone', 'national', 'Silverstone National', 'club', 'GB', 2639, undefined, 'Silverstone Circuit (National)'),
  ac('ks_red_bull_ring', 'layout_national', 'Red Bull Ring National', 'club', 'AT', 2336),
  ac('ks_monza66', 'junior', 'Monza Junior (1966)', 'club', 'IT', 2405),
  ac('ks_black_cat_county', 'layout_short', 'Black Cat County Short', 'club', 'US', 6542, 'Fictional Kunos circuit set in the U.S.A.'),
  ac('ks_highlands', 'layout_short', 'Highlands Short', 'club', 'GB', 1714, 'Fictional Kunos circuit set in Scotland.'),
  ac('ks_nurburgring', 'layout_sprint_a', 'Nürburgring Sprint', 'club', 'DE', 3629),
  ac('ks_brands_hatch', 'gp', 'Brands Hatch GP', 'gp', 'GB', 3908, undefined, 'Brands Hatch Circuit (GP)'),
  ac('ks_silverstone', 'gp', 'Silverstone GP', 'gp', 'GB', 5891, undefined, 'Silverstone Circuit (GP)'),
  ac('monza', undefined, 'Monza', 'gp', 'IT', 5793, undefined, 'Autodromo Nazionale Monza'),
  ac('imola', undefined, 'Imola', 'gp', 'IT', 4909, undefined, 'Autodromo Enzo e Dino Ferrari (Imola)'),
  ac('mugello', undefined, 'Mugello', 'gp', 'IT', 5245, undefined, 'Autodromo Internazionale del Mugello'),
  ac('spa', undefined, 'Spa-Francorchamps', 'gp', 'BE', 7004, undefined, 'Circuit de Spa-Francorchamps'),
  ac('ks_red_bull_ring', 'layout_gp', 'Red Bull Ring GP', 'gp', 'AT', 4318),
  ac('ks_laguna_seca', undefined, 'Laguna Seca', 'gp', 'US', 3602, undefined, 'WeatherTech Raceway Laguna Seca'),
  ac('ks_zandvoort', undefined, 'Zandvoort', 'gp', 'NL', 4307, undefined, 'Circuit Zandvoort'),
  ac('ks_vallelunga', 'extended_circuit', 'Vallelunga', 'gp', 'IT', 4085, undefined, 'Autodromo Vallelunga Piero Taruffi'),
  // v1.5: the rest of the stock Kunos / DLC layouts (lengths from their ui_track.json on Liam's install)
  ac('ks_silverstone', 'international', 'Silverstone International', 'gp', 'GB', 3619),
  ac('ks_silverstone1967', undefined, 'Silverstone 1967', 'gp', 'GB', 4710),
  ac('ks_nurburgring', 'layout_sprint_b', 'Nürburgring Sprint (B)', 'club', 'DE', 3618),
  ac('ks_nurburgring', 'layout_gp_a', 'Nürburgring GP', 'gp', 'DE', 5148),
  ac('ks_nurburgring', 'layout_gp_b', 'Nürburgring GP (B)', 'gp', 'DE', 5137),
  ac('ks_nordschleife', 'nordschleife', 'Nordschleife', 'gp', 'DE', 20832),
  ac('ks_nordschleife', 'endurance', 'Nordschleife Endurance', 'gp', 'DE', 25378),
  ac('ks_nordschleife', 'endurance_cup', 'Nordschleife Endurance Cup', 'gp', 'DE', 24433),
  ac('ks_nordschleife', 'touristenfahrten', 'Nordschleife Touristenfahrten', 'street', 'DE', 19100, 'Public-road tourist layout (point to point).'),
  ac('ks_barcelona', 'layout_gp', 'Barcelona-Catalunya GP', 'gp', 'ES', 4655, 'DLC (Ready to Race pack).'),
  ac('ks_barcelona', 'layout_moto', 'Barcelona-Catalunya Moto', 'gp', 'ES', 4727, 'DLC (Ready to Race pack).'),
  ac('ks_monza66', 'road', 'Monza 1966 Road', 'gp', 'IT', 5793),
  ac('ks_monza66', 'full', 'Monza 1966 Full (with banking)', 'gp', 'IT', 10000),
  ac('ks_vallelunga', 'classic_circuit', 'Vallelunga Classic', 'club', 'IT', 3222),
  ac('ks_highlands', 'layout_int', 'Highlands Intermediate', 'gp', 'GB', 8152, 'Fictional Kunos circuit set in Scotland.'),
  ac('ks_highlands', 'layout_long', 'Highlands Long', 'gp', 'GB', 12191, 'Fictional Kunos circuit set in Scotland.'),
  ac('ks_highlands', 'layout_drift', 'Highlands Drift', 'street', 'GB', 5167, 'Fictional Kunos drift layout set in Scotland.'),
  ac('ks_black_cat_county', 'layout_int', 'Black Cat County Intermediate', 'gp', 'US', 6478, 'Fictional Kunos circuit set in the U.S.A.'),
  ac('ks_black_cat_county', 'layout_long', 'Black Cat County Long', 'gp', 'US', 11244, 'Fictional Kunos circuit set in the U.S.A.'),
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
  // v1.5: famous closed-public-road courses are roads, whatever their tags say
  if (/\b(isle of man|snaefell|mountain course|tt course|ulster grand prix|dundrod|north west 200)\b/.test(t)) return 'street'
  if (/\b(street|city|town|urban|downtown|stadt|harbour|harbor|docks|seafront|promenade|village|streets|road|roads|highway|motorway|freeroam|free roam|drift|shutoko|wangan|traffic)\b/.test(t) && !/\broad (atlanta|america)\b/.test(t) && !/\broad course\b/.test(t)) return 'street'
  // v1.5: touge / mountain passes without a street or road tag stay hillclimb-style roads (Street2Sim and Drift Maps
  // roads are tagged both "touge" and "street": they are street roads, so Clubman can race them too)
  if (/\b(touge|mountain pass|pass road)\b/.test(t)) return 'hillclimb'
  if (e.lengthM && e.lengthM > 0 && e.lengthM < 3200) return 'club'
  if (e.lengthM && e.lengthM >= 3200) return 'gp'
  return 'club'
}

/** AC folders that are not race venues at all (drag strips, the drift test pad). */
export const NON_RACE_FOLDERS = new Set(['ks_drag', 'drift'])
const KUNOS_FOLDER = (folder?: string) => !!folder && (/^ks_/.test(folder) || STOCK_TRACKS.some((s) => s.sim === 'ac' && s.folder === folder))

/** Full pool: stock tracks plus every other scanned track (stock layouts the list doesn't name, add-on layouts and mods),
 *  tagged, with the driver's type and length overrides applied. v1.5: vanilla layouts are no longer dropped. */
/** Track name plus layout, unless the layout only repeats words already in the name ("Layout Drift Large Grid" on "Highlands Drift Large Grid"). */
export function poolName(name: string | undefined, layout: string | undefined): string {
  const n = (name ?? '').trim(); const l = (layout ?? '').trim()
  if (!l) return n
  if (!n) return l
  const words = (x: string) => x.toLowerCase().replace(/[_-]+/g, ' ').split(/[^a-z0-9]+/).filter((w) => w && w !== 'layout')
  const have = new Set(words(n))
  const lw = words(l)
  return lw.length && lw.every((w) => have.has(w)) ? n : `${n} — ${l}`
}

export function buildPool(entries: TrackEntry[], overrides: Record<string, string> = {}, lengthOverrides: Record<string, number> = {}, freeRoamMarks: Record<string, FreeRoamMark> = {}): PoolTrack[] {
  const stockKeys = new Set(STOCK_TRACKS.map((t) => t.key))
  const extra: PoolTrack[] = entries
    .filter((e) => (e.source === 'scanned' || e.source === 'mod') && (e.sim === 'ac' || e.sim === 'ams2' || e.sim === 'acc' || e.sim === 'rf2' || e.sim === 'lmu') && !stockKeys.has(e.key))
    .filter((e) => (e.sim === 'ac' ? !NON_RACE_FOLDERS.has(e.folder ?? '') && !(e.tags ?? []).some((t) => /^drag$/i.test(t)) : e.isMod))
    .filter((e) => !isRetiredTrack(e) && !isNorthTynesideTrack(e))
    // v1.5.3: open maps are Free Roam, never series rounds — except the six Paris layouts, which replace the roads taken off the calendar
    .filter((e) => !classifyLayout(e, freeRoamMarks).freeRoam || isParisRaceRoute(e))
    .map((e) => {
      const stock = e.sim === 'ac' && !e.isMod && KUNOS_FOLDER(e.folder)
      return {
        key: e.key, sim: e.sim, name: poolName(e.name, e.layoutName),
        type: guessTrackType(e), country: e.country, lengthM: e.lengthM, origin: stock ? 'stock' as const : 'mod' as const, folder: e.folder ?? e.key, layout: e.layout,
        tags: stock ? undefined : e.tags, description: stock ? undefined : e.description, author: stock ? undefined : e.author,
        lengthRaw: e.lengthRaw, lengthSuspect: e.lengthSuspect, run: e.run, ai: e.sim === 'ac' ? !!e.aiLine : undefined,
        note: stock ? 'Stock Kunos layout' : e.author ? `Mod by ${e.author}` : 'Mod track'
      }
    })
  const byKey = new Map(entries.map((e) => [e.key, e]))
  return [...STOCK_TRACKS, ...extra]
    .map((t) => {
      const e = byKey.get(t.key)
      // stock entries: take pit boxes and the AI-line check from the scan when the sim was scanned
      return t.origin === 'stock' && e ? { ...t, pitboxes: e.pitboxes ?? t.pitboxes, ai: e.sim === 'ac' ? !!e.aiLine || t.ai : t.ai, run: e.run ?? t.run } : e?.pitboxes ? { ...t, pitboxes: e.pitboxes } : t
    })
    .map((t) => (overrides[t.key] ? { ...t, type: overrides[t.key] as TrackType, overridden: true } : t))
    .map((t) => (lengthOverrides[t.key] > 0 ? { ...t, lengthM: Math.round(lengthOverrides[t.key]), lengthSuspect: undefined, lengthOverridden: true } : t))
}

/** Installed = present in the scanned library (AC/AMS2 scans). Unknown when the sim wasn't scanned. */
export function installedState(t: PoolTrack, entries: TrackEntry[]): 'installed' | 'not-found' | 'unknown' {
  if (entries.some((e) => e.key === t.key)) return 'installed'
  const scanned = entries.some((e) => e.sim === t.sim && (e.source === 'scanned' || e.source === 'mod'))
  return scanned ? 'not-found' : 'unknown'
}

export interface SeriesPool { tracks: PoolTrack[]; usingFallback: boolean; preferredMissing: TrackType[] }

/** Tracks a series can race, restricted to the sims its car can be driven in. Falls back (labelled) when the preferred type has none. */
export function poolForSeries(series: Series, pool: PoolTrack[], sims: SimId[], region?: RegionId): SeriesPool {
  // v1.4.4: circuit-only classes (GT, F1–F3, juniors, karts, Le Mans) never get roads, streets, stages or drift maps
  // v1.5: plus the class / length / AI-line rules (suitability.ts) and the season's region (regions.ts)
  const inSims = pool.filter((t) => sims.includes(t.sim) || (t.sim === 'lmu' && sims.includes('rf2'))).filter((t) => inRegion(t, region)).filter((t) => suitableForSeries(t, series.id).ok)
  // v1.4.5: a recognised street circuit (Monaco, Baku…) is typed "street" by the scan but is a GP venue for circuit-only classes
  const preferred = inSims.filter((t) => series.trackTypes.includes(t.type) || (restrictedForSeries(series.id) && series.trackTypes.includes('gp') && !!streetCircuitOf(t)))
  const base = preferred.length >= 2 ? preferred : [...preferred, ...inSims.filter((t) => series.fallbackTypes.includes(t.type))]
  // Paris is in France. British calendars used to race the removed UK roads; those rounds are filled with the Paris layouts.
  const paris = region === 'british'
    ? pool.filter((t) => (sims.includes(t.sim) || (t.sim === 'lmu' && sims.includes('rf2'))) && isParisRaceRoute(t) && suitableForSeries(t, series.id).ok && (series.trackTypes.includes(t.type) || series.fallbackTypes.includes(t.type)) && !base.some((b) => b.key === t.key))
    : []
  const tracks = [...base, ...paris]
  if (preferred.length >= 2) return { tracks, usingFallback: false, preferredMissing: [] }
  return { tracks, usingFallback: base.length > preferred.length, preferredMissing: series.trackTypes.filter((ty) => !preferred.some((t) => t.type === ty)) }
}

/** Travel band from the UK base. v1.5: the country is normalised first ("United Kingdom", "England", "Scotland",
 *  "Wales", "UK", "Isle of Man" → domestic), so scanned British mods no longer pay long-haul travel. */
export function travelBand(country?: string): { band: keyof typeof TRAVEL; nominal: boolean } {
  const code = countryCode(country)
  if (!code) return { band: 'domestic', nominal: true }
  if (code === 'GB' || code === 'IM' || code === 'JE' || code === 'GG') return { band: 'domestic', nominal: false }
  if (EU.has(code) || areaOf({ country: code }) === 'european') return { band: 'europe', nominal: false }
  return { band: 'far', nominal: false }
}

/**
 * v1.5 calendar mix (Liam: "ensure vanilla and modded tracks are used"). Tracks are bucketed by origin (stock / mod)
 * and kind (road / circuit / kart) — and by area for the International tier — and rounds are dealt round-robin across
 * the buckets in a seeded random order, so neither stock nor mod tracks crowd the other out. Every track is used once
 * before any repeats.
 */
export function mixCalendar<T extends PoolTrack>(tracks: T[], rounds: number, r: () => number, opts: { byArea?: boolean } = {}): T[] {
  if (!tracks.length || rounds <= 0) return []
  const shuffle = <X,>(a: X[]): X[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
  const keyOf = (t: T) => `${t.origin}|${trackKind(t)}${opts.byArea ? `|${areaOf(t) ?? 'other'}` : ''}`
  const sorted = [...tracks].sort((a, b) => a.key.localeCompare(b.key))
  const groups = new Map<string, T[]>()
  for (const t of sorted) { const k = keyOf(t); groups.set(k, [...(groups.get(k) ?? []), t]) }
  const order = shuffle([...groups.keys()].sort())
  const out: T[] = []
  while (out.length < rounds) {
    const queues = order.map((k) => {
      const q = shuffle(groups.get(k)!)
      // Paris layouts fill rounds left by the roads taken off the calendar, ahead of the other tracks in the same bucket.
      return [...q.filter((t) => isParisRaceRoute(t)), ...q.filter((t) => !isParisRaceRoute(t))]
    })
    let took = true
    while (took && out.length < rounds) {
      took = false
      for (const q of queues) {
        if (out.length >= rounds) break
        // avoid two layouts of the same venue back to back when there is a choice
        const i = q.findIndex((t) => t.folder !== out[out.length - 1]?.folder)
        const pick = i >= 0 ? q.splice(i, 1)[0] : q.shift()
        if (pick) { out.push(pick); took = true }
      }
    }
  }
  return out
}

export function trackMatches(t: Pick<PoolTrack, 'key' | 'sim' | 'folder' | 'layout'>, sim: SimId, liveTrack: string, liveKey?: string): boolean {
  if (sim !== t.sim && !(t.sim === 'rf2' && sim === 'lmu')) return false
  if (liveKey && liveKey === t.key) return true
  const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
  const lk = n(liveKey ?? '') + '|' + n(liveTrack)
  if (!lk.includes(n(t.folder))) return false
  return t.layout ? lk.includes(n(t.layout)) || (!!liveKey && liveKey.endsWith('/' + t.layout)) : true
}
