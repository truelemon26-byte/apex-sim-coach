// v1.4.4 track-suitability rules (Liam: "GT3 GT2 and GT1, F1 2 and 3, juniors and karting are all restricted to
// actual race circuits, no F1 cars going down Howdon Road" + "Le Mans also").
//
// Circuit-only classes may only race at permanent or recognised race circuits (karts: kart circuits). They
// never get street/road courses, point-to-point roads, touge/mountain passes, drift or freeroam maps, rally
// stages or public-road mods such as s2s_howdon_road_north. Ambiguous tracks count as NOT a circuit.
// Hot hatches and club cars keep using street circuits such as Howdon Road as before.
import type { PoolTrack } from './tracks'
import { withClubs } from './makerClubs'
import type { SeriesId } from './catalog'
import { isNorthTynesideTrack, isParisRaceRoute, isRetiredTrack } from '../tracklib/retired'
import { isCompleteCircuit } from './completeCircuit'

export type RestrictedClass = 'gt' | 'formula' | 'junior-formula' | 'kart' | 'lemans'
export const RESTRICTED_LABEL: Record<RestrictedClass, string> = {
  gt: 'GT1 / GT2 / GT3', formula: 'F1 / F2 / F3', 'junior-formula': 'Junior single-seater (F4, Formula Ford…)', kart: 'Karting',
  lemans: 'Le Mans (LMP1/2/3, Hypercar/LMH/LMDh, Group C, GTE/GTLM)'
}
export const CIRCUIT_ONLY_LABEL = 'Circuit-only class'

/** Career series whose cars are all circuit-only. GT4, touring, hot hatch, VW club and rally are not restricted. */
export const CIRCUIT_ONLY_SERIES: Partial<Record<SeriesId, RestrictedClass>> = { gt3: 'gt', supercar: 'gt', hypercar: 'lemans', formula: 'formula', f3: 'formula', f2: 'formula', f1: 'formula', kart: 'kart', lmp3: 'lemans', lmp2: 'lemans', endurance: 'lemans' }

const norm = (s: string) => ` ${s.toLowerCase().replace(/[_\-./]+/g, ' ').replace(/\s+/g, ' ').replace(/\broad course\b/g, 'circuit')} `

/** Restricted class of a car from its name / class tag / folder (AC ui_car.json class + tags, or a career car). */
export function restrictedClassOf(car: { name?: string; id?: string; class?: string; tags?: string[]; series?: SeriesId }): RestrictedClass | null {
  if (car.series && CIRCUIT_ONLY_SERIES[car.series]) return CIRCUIT_ONLY_SERIES[car.series]!
  const t = norm([car.name, car.id, car.class, ...(car.tags ?? [])].filter(Boolean).join(' '))
  if (/\b(kart|karting|superkart|shifter kart)\b/.test(t)) return 'kart'
  if (/\b(lmp ?[123]|lmp|hypercar|lmh|lmdh|group ?c|gr ?c|gte|gtlm|gte ?pro|gte ?am|le mans prototype)\b/.test(t)) return 'lemans'
  if (/\b(f4|formula 4|formula ford|ff1600|formula renault|formula abarth|formula vee|formula junior|tatuus|formula mazda|formula 3000)\b/.test(t)) return 'junior-formula'
  if (/\b(f1|f2|f3|formula ?(one|1|2|3)|formula hybrid|open ?wheel(er)?|single ?seater|indycar|super ?formula)\b/.test(t)) return 'formula'
  if (/\b(gt1|gt2|gt3|gt 3|gt3 r|gt3 rs|gt300|gt500)\b/.test(t) && !/\bgt3 ?rs\b.*\broad\b/.test(t)) return 'gt'
  return null
}
export const restrictedForSeries = (series: SeriesId): RestrictedClass | null => CIRCUIT_ONLY_SERIES[series] ?? null

/** Words that mean "not a race circuit" (Liam's list plus obvious relatives). Checked on the folder, name, layout, tags and description. */
export const NOT_CIRCUIT_WORDS = ['road', 'roads', 'street', 'streets', 'touge', 'freeroam', 'free roam', 'drift', 'drifting', 'rally', 'rallye', 'highway', 'motorway', 'pass', 'mountain', 'hillclimb', 'hill climb', 'stage', 'special stage', 'p2p', 'point to point', 'city', 'town', 'village', 'traffic', 'shutoko', 'wangan', 'nordschleife tourist', 'tourist', 'public']
const NOT_CIRCUIT = new RegExp(`\\b(${NOT_CIRCUIT_WORDS.map((w) => w.replace(/ /g, '\\s')).join('|')})\\b`)

/** Curated allow-list of recognised race circuits (folder/name fragments). Stock Kunos/Reiza circuits are allowed by type. */
export const KNOWN_CIRCUITS = ['spa', 'monza', 'silverstone', 'nurburgring', 'nürburgring', 'brands hatch', 'brands', 'imola', 'mugello', 'red bull ring', 'redbullring', 'laguna seca', 'laguna', 'zandvoort', 'vallelunga', 'magione', 'barcelona', 'catalunya', 'suzuka', 'hungaroring', 'bathurst', 'mount panorama', 'kyalami', 'zolder', 'donington', 'oulton', 'snetterton', 'thruxton', 'knockhill', 'croft', 'cadwell', 'castle combe', 'goodwood', 'watkins glen', 'watkins', 'cota', 'circuit of the americas', 'misano', 'le mans', 'sarthe', 'daytona', 'sebring', 'road atlanta', 'road america', 'interlagos', 'paul ricard', 'portimao', 'portimão', 'estoril', 'jerez', 'valencia', 'aragon', 'motorland', 'hockenheim', 'sachsenring', 'lausitz', 'oschersleben', 'assen', 'fuji', 'sepang', 'shanghai', 'bahrain', 'yas marina', 'losail', 'abu dhabi', 'mosport', 'canadian tire motorsport park', 'gilles villeneuve', 'montreal', 'indianapolis', 'phillip island', 'sandown', 'zhuhai', 'okayama', 'tsukuba', 'autopolis', 'motegi', 'brno', 'slovakiaring', 'autodrom most', 'anderstorp', 'mantorp', 'kinnekulle', 'rudskogen', 'ahvenisto', 'keimola', 'imatra circuit', 'nogaro', 'magny cours', 'magny-cours', 'dijon', 'ledenon', 'pau arnos', 'charade', 'monteblanco', 'navarra', 'algarve', 'vir', 'virginia international', 'lime rock', 'mid ohio', 'mid-ohio', 'sonoma', 'thunderhill', 'buttonwillow', 'willow springs', 'barber', 'spielberg', 'salzburgring', 'zeltweg', 'pukekohe', 'hampton downs', 'highlands', 'black cat county']

export type CircuitVerdict = { circuit: boolean; kart: boolean; street?: string; reason: string }
export type TrackLike = Pick<PoolTrack, 'key' | 'name' | 'type' | 'origin' | 'folder'> & { layout?: string; tags?: string[]; description?: string; pitboxes?: number; lengthM?: number; lengthSuspect?: string; ai?: boolean; run?: string }

/**
 * Is this a proper race circuit? Order: deny-words (road/street/touge/drift/rally/…) → kart → stock circuit
 * (Kunos/Reiza gp/club) → curated known circuit → ui_track.json tags say circuit and it has a real pit lane
 * (≥ 10 pit boxes) → otherwise ambiguous = not a circuit.
 */
// Circuit verdicts depend only on these fields; reuse them across series and regions.
const verdictCache = new Map<string, CircuitVerdict>()
export function circuitVerdict(t: TrackLike): CircuitVerdict {
  const k = JSON.stringify([t.folder, t.name, t.layout, t.key, t.tags, t.description, t.type, t.origin, !!t.pitboxes && t.pitboxes >= 10])
  const hit = verdictCache.get(k)
  if (hit) return hit
  const v = computeCircuitVerdict(t)
  if (verdictCache.size >= 2000) verdictCache.clear()
  verdictCache.set(k, v)
  return v
}
function computeCircuitVerdict(t: TrackLike): CircuitVerdict {
  // identity text (folder, name, layout, key, ui_track.json tags) decides; the free-text description only adds strong "not a circuit" signals
  const text = norm([t.folder, t.name, t.layout, t.key, ...(t.tags ?? [])].filter(Boolean).join(' '))
  const desc = norm(t.description ?? '')
  const kartish = t.type === 'kart' || /\b(kart|karting|kartodromo|kartbahn)\b/.test(text)
  // v1.4.5: recognised championship street circuits count as circuits (checked before the street/road type verdict)
  const street = kartish ? null : streetCircuitOf(t)
  if (street) return { circuit: true, kart: false, street: street.name, reason: `${t.name} is a recognised street circuit (${street.name}: ${street.hosts}).` }
  if (t.type === 'street' || t.type === 'rally' || t.type === 'hillclimb' || t.type === 'rallycross') return { circuit: false, kart: false, reason: `${t.name} is a ${t.type === 'street' ? 'street / road course' : t.type === 'rallycross' ? 'rallycross track' : t.type === 'hillclimb' ? 'hillclimb road' : 'rally stage'}.` }
  // v1.5: stock Kunos circuits first — "Monza 1966 Road" is a circuit layout, not a public road
  if (t.origin === 'stock' && (t.type === 'gp' || t.type === 'club') && !kartish) return { circuit: true, kart: false, reason: `${t.name} is a stock race circuit.` }
  const deny = text.match(NOT_CIRCUIT)
  // "Road Atlanta" / "Road America" are circuits: the allow-list wins over the word "road" for those only
  const knownRoadCircuit = /\broad (atlanta|america)\b/.test(text)
  if (deny && !knownRoadCircuit) return { circuit: false, kart: false, reason: `${t.name} looks like a public road / non-circuit map (“${deny[1].trim()}”).` }
  if (kartish) return { circuit: false, kart: true, reason: `${t.name} is a kart circuit.` }
  if (t.origin === 'stock' && (t.type === 'gp' || t.type === 'club')) return { circuit: true, kart: false, reason: `${t.name} is a stock race circuit.` }
  if (KNOWN_CIRCUITS.some((k) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s')}\\b`).test(text))) return { circuit: true, kart: false, reason: `${t.name} is a recognised race circuit.` }
  const strong = desc.match(/\b(touge|freeroam|free roam|drift(ing)?|point to point|p2p|rally stage|special stage|mountain pass|highway|motorway|public roads? (open|traffic)|traffic)\b/)
  if (strong) return { circuit: false, kart: false, reason: `${t.name}: its description says “${strong[1]}”, so it isn’t treated as a circuit.` }
  const tags = norm((t.tags ?? []).join(' '))
  if (/\b(circuit|race ?track|racetrack|raceway|motor ?racing circuit|original circuit|grand prix)\b/.test(tags) && (t.pitboxes ?? 0) >= 10) return { circuit: true, kart: false, reason: `${t.name} is tagged as a circuit and has ${t.pitboxes} pit boxes.` }
  return { circuit: false, kart: false, reason: `${t.name} can’t be confirmed as a race circuit, so it’s treated as not one.` }
}

/** Can a car of this series / restricted class race at this track? */
export function trackSuitable(t: TrackLike, cls: RestrictedClass | null): { ok: boolean; reason: string } {
  if (!cls) return { ok: true, reason: '' }
  const v = circuitVerdict(t)
  if (cls === 'kart') {
    if (v.kart) return { ok: true, reason: v.reason }
    // v1.5: karts also race short circuits (≤ 2,700 m), e.g. Brands Hatch Indy, Highlands Short
    if (v.circuit && !v.street && t.lengthM && t.lengthM <= SHORT_CIRCUIT_MAX_M) return { ok: true, reason: `${t.name} is a short circuit (${fmtLen(t.lengthM)}).` }
    return { ok: false, reason: `${CIRCUIT_ONLY_LABEL}: karts race on kart tracks and short circuits up to ${fmtLen(SHORT_CIRCUIT_MAX_M)} only. ${v.reason}` }
  }
  return v.circuit ? { ok: true, reason: v.reason } : { ok: false, reason: `${CIRCUIT_ONLY_LABEL} (${RESTRICTED_LABEL[cls]}): race circuits only (recognised street circuits such as Monaco included). ${v.reason}` }
}
/** Series restriction (circuit-only classes) plus the v1.5 class / length / AI-line rules. */
/** v1.5.44: timed = a solo run against the clock (hotlap duel, stage time-off): those may use point-to-point roads. */
export interface EventKind { timed?: boolean }
export function suitableForSeries(t: TrackLike, series: SeriesId, opts: EventKind = {}): { ok: boolean; reason: string } {
  const r = trackSuitable(t, restrictedForSeries(series))
  if (!r.ok) return r
  const c = classRule(t, SERIES_GROUP[series], opts)
  return c.ok ? { ok: true, reason: r.reason || c.reason } : c
}
/** Series restriction first; otherwise the car's own class (a GT3/LMP/F3 car entered in an unrestricted series is still circuit-only). */
export const restrictionFor = (series: SeriesId, car?: Parameters<typeof restrictedClassOf>[0] | null): RestrictedClass | null => restrictedForSeries(series) ?? (car ? restrictedClassOf({ ...car, series: undefined }) : null)
export const suitableFor = (t: TrackLike, series: SeriesId, car?: Parameters<typeof restrictedClassOf>[0] | null) => trackSuitable(t, restrictionFor(series, car))

// ───────────────────────── v1.4.5 recognised championship street circuits (Liam: "yes f1 at monaco")
/**
 * Street circuits that host real FIA / championship races. They are eligible circuits for every circuit-only class
 * except karts (the per-class split — e.g. Macau for F3/GT, Long Beach for prototypes — would need F1/F2/F3 told
 * apart, which the career series don't). Matched on the AC folder, track name, layout, key or tags, e.g.
 * "monaco", "rt_monaco", "Monaco – Monte Carlo", "macau_guia". `except` stops a different venue with a similar name.
 */
export const STREET_CIRCUITS: { id: string; name: string; aliases: string[]; except?: string[]; hosts: string }[] = [
  { id: 'monaco', name: 'Monaco', aliases: ['monaco', 'monte carlo', 'montecarlo'], hosts: 'Formula 1, Formula 2' },
  { id: 'macau', name: 'Macau (Guia Circuit)', aliases: ['macau', 'macao', 'guia'], hosts: 'Macau Grand Prix (F3, GT)' },
  { id: 'baku', name: 'Baku City Circuit', aliases: ['baku'], hosts: 'Formula 1, Formula 2' },
  { id: 'singapore', name: 'Marina Bay, Singapore', aliases: ['singapore', 'marina bay'], hosts: 'Formula 1' },
  { id: 'jeddah', name: 'Jeddah Corniche Circuit', aliases: ['jeddah', 'jiddah'], hosts: 'Formula 1, Formula 2' },
  { id: 'longbeach', name: 'Long Beach', aliases: ['long beach', 'longbeach'], hosts: 'IndyCar, IMSA (GT, prototypes)' },
  { id: 'adelaide', name: 'Adelaide Street Circuit', aliases: ['adelaide'], hosts: 'Formula 1 1985–1995, Supercars' },
  { id: 'pau', name: 'Pau (Circuit de Pau-Ville)', aliases: ['pau'], except: ['pau arnos'], hosts: 'Pau Grand Prix (F2/F3)' },
  { id: 'lasvegas', name: 'Las Vegas Strip Circuit', aliases: ['las vegas', 'lasvegas', 'vegas strip'], hosts: 'Formula 1' },
  { id: 'miami', name: 'Miami International Autodrome', aliases: ['miami'], hosts: 'Formula 1' },
  { id: 'valenciastreet', name: 'Valencia Street Circuit', aliases: ['valencia street', 'valencia urbano', 'valencia gp street'], hosts: 'Formula 1 2008–2012' }
]
/** Public-road / non-circuit signals that beat a street-circuit name: s2s_* folders, point-to-point, touge, freeroam, drift, rally, Howdon Road. */
const PUBLIC_ROAD = /\b(s2s|p2p|point to point|touge|freeroam|free roam|drift|drifting|rally|rallye|highway|motorway|traffic|shutoko|wangan|mountain pass|howdon)\b/
const aliasRe = (a: string) => new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]/g, '\\s*')}\\b`)

export function streetCircuitOf(t: TrackLike): { id: string; name: string; hosts: string } | null {
  const text = norm([t.folder, t.name, t.layout, t.key, ...(t.tags ?? [])].filter(Boolean).join(' '))
  if (PUBLIC_ROAD.test(text) || t.type === 'rally' || t.type === 'hillclimb' || t.type === 'rallycross' || t.type === 'kart') return null
  for (const sc of STREET_CIRCUITS) {
    if (!sc.aliases.some((a) => aliasRe(a).test(text))) continue
    if (sc.except?.some((x) => aliasRe(x).test(text))) continue
    return { id: sc.id, name: sc.name, hosts: sc.hosts }
  }
  return null
}

/** v1.4.5: does this track's type put it in the series' pool? A recognised street circuit typed "street" counts as a GP venue for circuit-only series (never karts). */
export function seriesTypeFits(t: TrackLike, series: { id: SeriesId; trackTypes: string[]; fallbackTypes?: string[] }): boolean {
  const types = [...series.trackTypes, ...(series.fallbackTypes ?? [])]
  if (types.includes(t.type)) return true
  const cls = restrictedForSeries(series.id)
  return !!cls && cls !== 'kart' && types.includes('gp') && !!streetCircuitOf(t)
}

// ───────────────────────── v1.5 class / length / AI-line rules (Liam, Dec 2026)
// Rally: street and rally roads only. Clubman (hot hatch, VW Club, touring): a mix of street / rally / hillclimb roads
// (v1.5.3: full-length sprints) and circuits of any length. Karts: short circuits ≤ 2,700 m. High power (GT4, GT3, formula, Le Mans): long open circuits ≥ 3,800 m.
// Mid-length circuits (2,700–3,800 m) are Clubman only. Tracks with no AI line: rally stages / time trials only.
export type ClassGroup = 'rally' | 'clubman' | 'kart' | 'highpower'
export const SERIES_GROUP: Record<SeriesId, ClassGroup> = withClubs<ClassGroup>({ rally: 'rally', offroad: 'rally', pickup: 'rally', suv: 'rally', hothatch: 'clubman', transit: 'clubman', vwclub: 'clubman', touring: 'clubman', kart: 'kart', gt4: 'highpower', gt3: 'highpower', lmp3: 'highpower', lmp2: 'highpower', supercar: 'highpower', hypercar: 'highpower', endurance: 'highpower', formula: 'highpower', f3: 'highpower', f2: 'highpower', f1: 'highpower' })
export const CLASS_GROUP_LABEL: Record<ClassGroup, string> = { rally: 'Rally', clubman: 'Clubman', kart: 'Karting', highpower: 'High power' }
export const CLASS_GROUP_RULE: Record<ClassGroup, string> = {
  rally: 'Street and rally roads only — no circuits.',
  clubman: 'A mix of closed street circuits and road loops (run as full-length sprints) and circuits of any length (mid-length circuits are Clubman only). Point-to-point roads and hillclimbs are timed stages only.',
  kart: 'Kart tracks and short circuits up to 2,700 m.',
  highpower: 'Long circuits of 3,800 m or more (plus recognised street circuits such as Monaco).'
}
export const SHORT_CIRCUIT_MAX_M = 2700
export const LONG_CIRCUIT_MIN_M = 3800
export const fmtLen = (m: number) => (m >= 10_000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m).toLocaleString('en-GB')} m`)
export const NO_AI_REASON = 'has no AI line (fast_lane.ai), so it is used for rally stages and time trials only'

export type LengthBand = 'short' | 'mid' | 'long' | 'unknown'
export function lengthBand(m?: number): LengthBand {
  if (!m) return 'unknown'
  return m <= SHORT_CIRCUIT_MAX_M ? 'short' : m >= LONG_CIRCUIT_MIN_M ? 'long' : 'mid'
}

/** Road-like (street, stage, hillclimb, rallycross) vs circuit — used for the rally rule and for calendar mixing. */
export function trackKind(t: TrackLike): 'road' | 'circuit' | 'kart' {
  if (t.type === 'kart') return 'kart'
  if (t.type === 'rally' || t.type === 'hillclimb' || t.type === 'rallycross') return 'road'
  if (t.type === 'street') return streetCircuitOf(t) ? 'circuit' : 'road'
  return 'circuit'
}

/** Does the track fit the class group's rules? Applied to stock and modded tracks alike. */
export function classRule(t: TrackLike, group: ClassGroup, opts: EventKind = {}): { ok: boolean; reason: string } {
  if (isRetiredTrack(t)) return { ok: false, reason: `${t.name} is not used in Apex.` }
  if (isNorthTynesideTrack(t)) return { ok: false, reason: `${t.name} is a North Tyneside route, which is too bugged for racing.` }
  // v1.5.44 (Smokey): unless it is a timed event or a rally stage, a race only ever runs on a complete circuit
  if (group !== 'rally' && !opts.timed) { const cc = isCompleteCircuit(t); if (!cc.complete) return { ok: false, reason: cc.reason } }
  if (group !== 'rally' && t.ai === false && !isParisRaceRoute(t)) return { ok: false, reason: `${t.name} ${NO_AI_REASON}.` }
  const kind = trackKind(t)
  if (group === 'rally') {
    return kind === 'road' ? { ok: true, reason: '' } : { ok: false, reason: `Rally: ${CLASS_GROUP_RULE.rally} ${t.name} is a ${kind === 'kart' ? 'kart track' : 'circuit'}.` }
  }
  if (group === 'clubman') {
    // v1.5.3: street, rally and hillclimb roads are Clubman sprint venues (eventFormat.ts); karts and rallycross stay out
    return kind === 'kart' || t.type === 'rallycross'
      ? { ok: false, reason: `Clubman: ${CLASS_GROUP_RULE.clubman} ${t.name} is a ${kind === 'kart' ? 'kart track' : 'rallycross track'}.` }
      : { ok: true, reason: '' }
  }
  if (group === 'kart') {
    if (kind === 'kart') return { ok: true, reason: '' }
    if (kind !== 'circuit') return { ok: false, reason: `Karting: ${CLASS_GROUP_RULE.kart} ${t.name} is a road course.` }
    if (t.lengthSuspect) return { ok: false, reason: `Karting needs the length of ${t.name}: ${t.lengthSuspect}. Set it in Season setup → Track lengths.` }
    if (!t.lengthM) return { ok: false, reason: `Karting: ${t.name} has no known length, so it isn't counted as a short circuit.` }
    return t.lengthM <= SHORT_CIRCUIT_MAX_M ? { ok: true, reason: '' } : { ok: false, reason: `Karting: ${t.name} is ${fmtLen(t.lengthM)} — karts race circuits up to ${fmtLen(SHORT_CIRCUIT_MAX_M)}.` }
  }
  // high power
  const v = circuitVerdict(t)
  if (!v.circuit) return { ok: false, reason: `High power: ${CLASS_GROUP_RULE.highpower} ${v.reason}` }
  if (v.street) return { ok: true, reason: v.reason }
  if (t.lengthSuspect) return { ok: false, reason: `High power needs the length of ${t.name}: ${t.lengthSuspect}. Set it in Season setup → Track lengths.` }
  if (!t.lengthM) return t.type === 'gp' ? { ok: true, reason: `${t.name} is tagged as a GP circuit (length unknown).` } : { ok: false, reason: `High power: ${t.name} has no known length, so it isn't counted as a long circuit.` }
  return t.lengthM >= LONG_CIRCUIT_MIN_M ? { ok: true, reason: '' } : { ok: false, reason: `High power: ${t.name} is ${fmtLen(t.lengthM)} — ${lengthBand(t.lengthM) === 'mid' ? 'mid-length circuits are Clubman only' : 'short circuits are for karts and Clubman'} (needs ${fmtLen(LONG_CIRCUIT_MIN_M)}+).` }
}
