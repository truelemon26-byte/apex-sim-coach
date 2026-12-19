// v1.5.43 Engine & Car Upgrade System (request t570u: "build them all"). Four pillars, all pure rules:
//
//  1. Performance Index (PI) & Class BoP cap. Every owned car gets a deterministic PI (0..1000) from its BUILD spec: base car
//     ratings + upgrade stage + engine-bay parts (calibration-weighted) + paddle conversion + engine map. Damage and wear are
//     condition, not spec, so they never move PI. Each class (series + car tier [+ S-class grade]) has a PI cap = the strongest
//     stock car in the class + the stage gain the whole field shares + a fixed upgrade allowance. Inside the cap upgrades are a
//     trade-off; a build over the cap gets transparent BoP on the player's CAR_0 in race.ini (BALLAST + RESTRICTOR). One-make
//     cups stay 0/0.
//  2. Build philosophies: Straight-Line / Power, Corner-Speed / Grip, Endurance / Tyre-Kind (or Balanced), read from the
//     installed upgrade mix. Each has a track-type synergy. AI field cars get complementary philosophies inside the player's
//     PI band. AI_LEVEL is never touched.
//  3. Power vs reliability: thermal load from power parts, stage and engine map; cooling packages lower it. Thermal load sets the
//     wear rate per lap; wear lowers the reliability rating and, from 40%, costs a little power in AC (player RESTRICTOR) until a
//     service or rebuild. Rebuild cost rises with output. Legacy saves = 0% wear, standard map, no cooling package.
//  4. Mid-season R&D + practice calibration. At ~40% and ~70% of a season the AI field brings an R&D package (Paddock Feed +
//     Inbox) that opens their RESTRICTOR by up to 1% each, sized from the player's PI gain over stock (car only, never AI_LEVEL).
//     Newly fitted parts start at 0% calibration (half of the new level's gain); clean practice laps calibrate fastest, race and
//     qualifying laps also count, and a paid dyno session calibrates everything at once. Legacy parts count as fully calibrated.
import type { CareerCar, Stage, TrackType } from './catalog'
import { STAGE_LABEL, TRACK_TYPE_LABEL, fmtCr } from './catalog'
import { CareerError, news, tx, type CareerLap, type CareerState, type OwnedCar, type Season, type SessionKind } from './engine'
import { ENGINE_PARTS, PADDLE_ACCEL_GAIN, baseStats, effectiveLevel, partCalibration, partLevel, type CarStats, type EnginePartId } from './engineParts'
import { allCareerCars } from './mapping'
import { parcFermeBlock } from './parcFerme'
import { engineOf, engineRatings, STOCK_ENGINE_RELIABILITY } from './engineSwap'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const fail = (m: string): never => { throw new CareerError(m) }
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

// ───────────────────────── engine map & cooling package (Pillar 3 inputs)

export type EngineMap = 'eco' | 'standard' | 'aggressive'
export const ENGINE_MAPS: EngineMap[] = ['eco', 'standard', 'aggressive']
export const ENGINE_MAP_LABEL: Record<EngineMap, string> = { eco: 'Eco / save engine', standard: 'Standard', aggressive: 'Aggressive (qualy map)' }
/** Career rating change per map (Acceleration / Top speed). */
export const ENGINE_MAP_STATS: Record<EngineMap, CarStats> = { eco: { acceleration: -1, topSpeed: -2, handling: 0 }, standard: { acceleration: 0, topSpeed: 0, handling: 0 }, aggressive: { acceleration: 2, topSpeed: 2, handling: 0 } }
/** In AC: aggressive takes 1% more RESTRICTOR off (while the stage leaves some), eco adds 1% RESTRICTOR. Player car only. */
export const ENGINE_MAP_RESTRICTOR: Record<EngineMap, number> = { eco: 1, standard: 0, aggressive: -1 }
export const engineMapOf = (own: Pick<OwnedCar, 'engineMap'> | null | undefined): EngineMap => (own?.engineMap && ENGINE_MAPS.includes(own.engineMap) ? own.engineMap : 'standard')

export const COOLING_MAX_LEVEL = 3
export const COOLING_TIERS: [string, string, string, string] = ['Stock cooling', 'Uprated radiator + oil cooler', 'Twin-pass radiator + ducted oil cooler', 'Race cooling pack + heat-shielded turbos']
const COOLING_PRICE = [0, 0.03, 0.05, 0.07]
export const coolingLevel = (own: Pick<OwnedCar, 'cooling'> | null | undefined) => clamp(Math.round(Number(own?.cooling) || 0), 0, COOLING_MAX_LEVEL)
export function coolingCost(def: Pick<CareerCar, 'price'>, level: number): number { return Math.max(200, Math.round((def.price * (COOLING_PRICE[clamp(level, 1, 3)] ?? 0.07)) / 10) * 10) }

// ───────────────────────── Pillar 4b: practice calibration

export const CALIB_PER_LAP: Record<SessionKind, number> = { practice: 12.5, qualifying: 5, race: 5, stage: 5 }
export const uncalibratedParts = (own: Pick<OwnedCar, 'parts' | 'calibration'> | null | undefined): EnginePartId[] => ENGINE_PARTS.filter((p) => partLevel(own, p.id) > 0 && partCalibration(own, p.id) < 100).map((p) => p.id)
/** Overall calibration of the fitted parts (100 when nothing is waiting). */
export function overallCalibration(own: Pick<OwnedCar, 'parts' | 'calibration'> | null | undefined): number {
  const ids = uncalibratedParts(own)
  if (!ids.length) return 100
  return Math.round(ids.reduce((a, id) => a + partCalibration(own, id), 0) / ids.length)
}
/** Clean practice laps still needed to bring every fitted part to 100%. */
export function practiceLapsToCalibrate(own: Pick<OwnedCar, 'parts' | 'calibration'> | null | undefined): number {
  const ids = uncalibratedParts(own)
  if (!ids.length) return 0
  const lowest = Math.min(...ids.map((id) => partCalibration(own, id)))
  return Math.ceil((100 - lowest) / CALIB_PER_LAP.practice)
}
/** Dyno calibration: a workshop session that calibrates every fitted part to 100% at once. */
export function dynoCalibrationCost(own: Pick<OwnedCar, 'parts' | 'calibration'>, def: Pick<CareerCar, 'price'>): number {
  const n = uncalibratedParts(own).length
  if (!n) return 0
  return Math.max(150, Math.round((def.price * 0.012 * n) / 10) * 10)
}
export function dynoCalibrate(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, at = new Date().toISOString()): CareerState {
  const locked = parcFermeBlock(st, 'dyno')
  if (locked) fail(locked)
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  const ids = uncalibratedParts(own)
  if (!ids.length) fail('Every fitted part is already calibrated.')
  const cost = dynoCalibrationCost(own, def)
  if (st.credits < cost) fail('A dyno calibration costs ' + fmtCr(cost) + ' and you have ' + fmtCr(st.credits) + '.')
  let s = tx(st, -cost, 'maintenance', def.name + ': dyno calibration (' + ids.length + ' part' + (ids.length > 1 ? 's' : '') + ')', 'dyno:' + uid, at)
  s = { ...s, cars: s.cars.map((c) => (c.uid === uid ? { ...c, calibration: { ...(c.calibration ?? {}), ...Object.fromEntries(ids.map((id) => [id, 100])) }, spent: c.spent + cost } : c)) }
  return news(s, 'purchase', def.name + ': dyno calibration done, every fitted part is at 100%.', undefined, at)
}

// ───────────────────────── Pillar 1: Performance Index & class cap

/** PI weights: Acceleration / Top speed / Handling on the 0..100 ratings → PI 0..1000. */
export const PI_WEIGHTS: CarStats = { acceleration: 3.4, topSpeed: 3.3, handling: 3.3 }
export const PI_FORMULA = 'PI = 3.4 × Acceleration + 3.3 × Top speed + 3.3 × Handling (build ratings 0–100: base car + stage + calibrated parts + paddles + engine map; damage and wear are condition, not spec)'
/** PI points a class allows above its strongest stock car (at the same stage). About half of the full parts tree. */
export const PI_UPGRADE_ALLOWANCE = 120
const STAGE_GAIN: Record<Stage, CarStats> = { street: { acceleration: 0, topSpeed: 0, handling: 0 }, stage1: { acceleration: 3, topSpeed: 2, handling: 1 }, stage2: { acceleration: 6, topSpeed: 4, handling: 2 }, race: { acceleration: 9, topSpeed: 6, handling: 4 } }
const piOf = (s: CarStats) => Math.round(s.acceleration * PI_WEIGHTS.acceleration + s.topSpeed * PI_WEIGHTS.topSpeed + s.handling * PI_WEIGHTS.handling)

/** Build ratings (no damage, no wear): what the car is specified to do. */
export function buildStats(own: Pick<OwnedCar, 'stage' | 'parts' | 'calibration' | 'paddleShiftConverted' | 'engineMap' | 'engineId'>, def: Pick<CareerCar, 'tier' | 'specs' | 'drivetrain'>): CarStats {
  const base = baseStats(def)
  const stage = STAGE_GAIN[own.stage] ?? STAGE_GAIN.street
  const map = ENGINE_MAP_STATS[engineMapOf(own)]
  const out: CarStats = { acceleration: 0, topSpeed: 0, handling: 0 }
  const parts: CarStats = { acceleration: 0, topSpeed: 0, handling: 0 }
  for (const p of ENGINE_PARTS) parts[p.stat] += effectiveLevel(own, p.id) * p.gainPerLevel
  const paddle: CarStats = own.paddleShiftConverted ? { acceleration: PADDLE_ACCEL_GAIN, topSpeed: 0, handling: 1 } : { acceleration: 0, topSpeed: 0, handling: 0 }
  const engine = engineRatings(own)
  for (const k of ['acceleration', 'topSpeed', 'handling'] as const) out[k] = clamp(base[k] + stage[k] + parts[k] + paddle[k] + map[k] + engine[k], 0, 100)
  return out
}
export function carPi(own: Pick<OwnedCar, 'stage' | 'parts' | 'calibration' | 'paddleShiftConverted' | 'engineMap' | 'engineId'>, def: Pick<CareerCar, 'tier' | 'specs' | 'drivetrain'>): number { return piOf(buildStats(own, def)) }
/** PI of the same car with nothing fitted, at the same stage (the starting point of the player's PI progression). */
export function stockPi(own: Pick<OwnedCar, 'stage'>, def: Pick<CareerCar, 'tier' | 'specs' | 'drivetrain'>): number { return carPi({ stage: own.stage }, def) }

export const PI_CLASS_LETTER = (pi: number) => (pi >= 900 ? 'X' : pi >= 800 ? 'S2' : pi >= 700 ? 'S1' : pi >= 600 ? 'A' : pi >= 500 ? 'B' : pi >= 400 ? 'C' : 'D')

/** The class a car races in for the cap: series + car tier (+ S-class grade). */
export const classKey = (def: Pick<CareerCar, 'series' | 'tier' | 'grade'>) => def.series + ':' + def.tier + (def.grade ? ':' + def.grade : '')
/** Class PI cap at a stage: the strongest stock car of the class (catalogue + mod list + this car) + the stage gain + the upgrade allowance. */
export function classPiCap(def: Pick<CareerCar, 'series' | 'tier' | 'grade' | 'specs' | 'drivetrain'>, stage: Stage, catalog: Pick<CareerCar, 'series' | 'tier' | 'grade' | 'specs' | 'drivetrain'>[] = []): number {
  const key = classKey(def)
  const peers = [def, ...catalog.filter((c) => classKey(c) === key)]
  const top = Math.max(...peers.map((c) => stockPi({ stage }, c)))
  return top + PI_UPGRADE_ALLOWANCE
}

/** BoP for a build over its class cap: 5 kg BALLAST per started 10 PI over (≤ 60 kg) and 1% RESTRICTOR per started 15 PI over (≤ 6%). */
export const BOP_CAPS = { ballastKg: 60, restrictorPct: 6, piPerBallastStep: 10, ballastStep: 5, piPerRestrictor: 15 } as const
export interface Bop { overPi: number; ballastKg: number; restrictorPct: number }
export function bopForPi(pi: number, cap: number, o: { oneMake?: boolean } = {}): Bop {
  const over = Math.max(0, Math.round(pi - cap))
  if (!over || o.oneMake) return { overPi: o.oneMake ? 0 : over, ballastKg: 0, restrictorPct: 0 }
  return { overPi: over, ballastKg: Math.min(BOP_CAPS.ballastKg, Math.ceil(over / BOP_CAPS.piPerBallastStep) * BOP_CAPS.ballastStep), restrictorPct: Math.min(BOP_CAPS.restrictorPct, Math.ceil(over / BOP_CAPS.piPerRestrictor)) }
}

export interface PiReport { pi: number; stockPi: number; cap: number; headroom: number; over: boolean; bop: Bop; letter: string; classLabel: string; formula: string }
export function piReport(own: OwnedCar, def: CareerCar, catalog: CareerCar[] = [], o: { oneMake?: boolean } = {}): PiReport {
  const pi = carPi(own, def)
  const cap = classPiCap(def, own.stage, catalog)
  const bop = bopForPi(pi, cap, o)
  return { pi, stockPi: stockPi(own, def), cap, headroom: cap - pi, over: pi > cap, bop, letter: PI_CLASS_LETTER(pi), classLabel: def.series + ' tier ' + def.tier + ' · ' + STAGE_LABEL[own.stage], formula: PI_FORMULA }
}

// ───────────────────────── Pillar 2: build philosophies

export type BuildPhilosophy = 'power' | 'grip' | 'endurance' | 'balanced'
export const PHILOSOPHIES: BuildPhilosophy[] = ['power', 'grip', 'endurance', 'balanced']
export const PHILOSOPHY_LABEL: Record<BuildPhilosophy, string> = { power: 'Straight-Line / Power', grip: 'Corner-Speed / Grip', endurance: 'Endurance / Tyre-Kind', balanced: 'Balanced' }
export const PHILOSOPHY_SHORT: Record<BuildPhilosophy, string> = { power: 'Power', grip: 'Grip', endurance: 'Endurance', balanced: 'Balanced' }
export const PHILOSOPHY_BLURB: Record<BuildPhilosophy, string> = {
  power: 'Turbo, heads and headers first: top speed and drive out of slow corners. Runs hot, wears faster.',
  grip: 'Bottom end, mounts and gearbox: a lower, stiffer engine for corner speed and quick changes of direction.',
  endurance: 'Cooling and a gentle map: keeps the engine fresh and the pace there to the flag.',
  balanced: 'No clear lean yet: an even spread of upgrades.'
}
export interface PhilosophyScores { power: number; grip: number; endurance: number }
export function philosophyScores(own: Pick<OwnedCar, 'parts' | 'engineMap' | 'cooling'> | null | undefined): PhilosophyScores {
  const l = (id: EnginePartId) => partLevel(own, id)
  const map = engineMapOf(own)
  return {
    power: l('turbo') + l('head') + l('exhaust') + l('gearbox') * 0.5 + (map === 'aggressive' ? 2 : 0),
    grip: l('block') + l('ancillary') + l('gearbox') * 0.5,
    endurance: coolingLevel(own) * 2 + (map === 'eco' ? 2 : 0)
  }
}
/** The build's philosophy: the leading score when it is at least 2 and leads the next by at least 1.5, else Balanced. */
export function buildPhilosophy(own: Pick<OwnedCar, 'parts' | 'engineMap' | 'cooling'> | null | undefined): BuildPhilosophy {
  const s = philosophyScores(own)
  const ranked = (['power', 'grip', 'endurance'] as const).map((k) => ({ k, v: s[k] })).sort((a, b) => b.v - a.v)
  if (ranked[0].v < 2 || ranked[0].v - ranked[1].v < 1.5) return 'balanced'
  return ranked[0].k
}
export type Synergy = 'strong' | 'neutral' | 'weak'
const SYN: Record<Exclude<BuildPhilosophy, 'balanced'>, Record<TrackType, Synergy>> = {
  power: { gp: 'strong', club: 'neutral', street: 'weak', kart: 'weak', rally: 'neutral', hillclimb: 'neutral', rallycross: 'weak' },
  grip: { gp: 'neutral', club: 'strong', street: 'strong', kart: 'strong', rally: 'neutral', hillclimb: 'strong', rallycross: 'strong' },
  endurance: { gp: 'strong', club: 'neutral', street: 'neutral', kart: 'neutral', rally: 'strong', hillclimb: 'weak', rallycross: 'neutral' }
}
export function philosophySynergy(p: BuildPhilosophy, track: TrackType | null | undefined): Synergy {
  if (p === 'balanced' || !track) return 'neutral'
  return SYN[p][track] ?? 'neutral'
}
export function synergyNote(p: BuildPhilosophy, track: TrackType | null | undefined): string {
  const s = philosophySynergy(p, track)
  const where = track ? TRACK_TYPE_LABEL[track] : 'this track'
  if (p === 'balanced') return 'Balanced build: no strong or weak track types, an even car everywhere.'
  if (s === 'strong') return PHILOSOPHY_LABEL[p] + ' suits ' + where + (p === 'power' ? ': long straights reward the power.' : p === 'grip' ? ': corner speed and traction decide the lap.' : ': long distance rewards a fresh, cool engine.')
  if (s === 'weak') return PHILOSOPHY_LABEL[p] + ' is weaker on ' + where + (p === 'power' ? ': short straights, the power is hard to use.' : p === 'grip' ? '.' : ': short, hard runs never use the stamina.')
  return PHILOSOPHY_LABEL[p] + ' is neutral on ' + where + '.'
}
/** Philosophies that complement the player's: the other two specialists first, then the player's own, then Balanced. */
export function complementaryOrder(player: BuildPhilosophy): BuildPhilosophy[] {
  const spec: BuildPhilosophy[] = ['power', 'grip', 'endurance']
  if (player === 'balanced') return [...spec, 'balanced']
  return [...spec.filter((p) => p !== player), player, 'balanced']
}
/** AI field philosophy per grid slot: style-matched cars keep their car's lean; otherwise a complementary rotation. */
export function aiPhilosophyFor(i: number, carBias: 'topSpeed' | 'acceleration' | 'handling' | 'balanced' | undefined, player: BuildPhilosophy, styleCars: boolean): BuildPhilosophy {
  if (styleCars && carBias) return carBias === 'topSpeed' || carBias === 'acceleration' ? 'power' : carBias === 'handling' ? 'grip' : 'endurance'
  const order = complementaryOrder(player).filter((p) => p !== 'balanced')
  return order[i % order.length]
}
/** The AI car's PI inside the player's band: the player's PI (held to the class cap), −25 … +10, deterministic per driver. */
export const AI_PI_BAND = { below: 25, above: 10 } as const
export function aiPiInBand(playerPi: number, cap: number, seed: string): number {
  const centre = Math.min(playerPi, cap)
  const span = AI_PI_BAND.below + AI_PI_BAND.above
  return centre - AI_PI_BAND.below + (hash(seed) % (span + 1))
}

// ───────────────────────── Pillar 3: thermal load, wear, reliability, rebuilds

const STAGE_HEAT: Record<Stage, number> = { street: 0, stage1: 3, stage2: 6, race: 10 }
const MAP_HEAT: Record<EngineMap, number> = { eco: -12, standard: 0, aggressive: 18 }
export const COOLING_HEAT_PER_LEVEL = 9
const powerLevels = (own: Pick<OwnedCar, 'parts'> | null | undefined) => partLevel(own, 'turbo') + partLevel(own, 'head') + partLevel(own, 'exhaust')
/** Thermal load 5..100: 30 + 4 per power-part level + stage + map − 9 per cooling level. */
export function thermalLoad(own: Pick<OwnedCar, 'parts' | 'stage' | 'engineMap' | 'cooling' | 'engineId'>): number {
  return clamp(Math.round(30 + powerLevels(own) * 4 + (STAGE_HEAT[own.stage] ?? 0) + MAP_HEAT[engineMapOf(own)] - coolingLevel(own) * COOLING_HEAT_PER_LEVEL + engineOf(own).heat), 5, 100)
}
export const thermalBand = (t: number): 'cool' | 'warm' | 'hot' => (t < 45 ? 'cool' : t < 70 ? 'warm' : 'hot')
/** Engine wear % per lap driven at this thermal load. */
export const wearPerLap = (thermal: number) => Math.round((0.1 + clamp(thermal, 0, 100) * 0.004) * 1000) / 1000
export const engineWear = (own: Pick<OwnedCar, 'wear'> | null | undefined) => clamp(Math.round((Number(own?.wear) || 0) * 10) / 10, 0, 100)
/** Reliability rating 0..100 from wear and heat. */
export function reliabilityRating(own: Pick<OwnedCar, 'parts' | 'stage' | 'engineMap' | 'cooling' | 'wear' | 'engineId'>): number {
  const engineRel = (engineOf(own).reliability - STOCK_ENGINE_RELIABILITY) * 0.35
  return clamp(Math.round(100 - engineWear(own) * 0.55 - Math.max(0, thermalLoad(own) - 40) * 0.45 + engineRel), 0, 100)
}
/** AC power loss from a worn engine (player RESTRICTOR %): 0 below 40% wear, then 1 / 2 / 3%. */
export function wearRestrictorPct(own: Pick<OwnedCar, 'wear'> | null | undefined): number {
  const w = engineWear(own)
  return w < 40 ? 0 : w < 60 ? 1 : w < 80 ? 2 : 3
}
export function rebuildCost(own: Pick<OwnedCar, 'parts' | 'engineMap' | 'cooling' | 'wear'>, def: Pick<CareerCar, 'price'>): number {
  const w = engineWear(own)
  if (w <= 0) return 0
  const factor = 1 + 0.06 * powerLevels(own) + (engineMapOf(own) === 'aggressive' ? 0.15 : 0) - coolingLevel(own) * 0.05
  return Math.max(250, Math.round((def.price * 0.06 * factor * (0.25 + 0.75 * w / 100)) / 10) * 10)
}
/** A service takes up to 25 points of wear off for about a third of the rebuild price. */
export const SERVICE_WEAR = 25
export function serviceCost(own: Pick<OwnedCar, 'parts' | 'engineMap' | 'cooling' | 'wear'>, def: Pick<CareerCar, 'price'>): number {
  if (engineWear(own) <= 0) return 0
  return Math.max(100, Math.round((rebuildCost({ ...own, wear: 100 }, def) * 0.3) / 10) * 10)
}
export function rebuildEngine(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, at = new Date().toISOString()): CareerState {
  const locked = parcFermeBlock(st, 'rebuild')
  if (locked) fail(locked)
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  if (engineWear(own) <= 0) fail('The engine is fresh: nothing to rebuild.')
  const cost = rebuildCost(own, def)
  if (st.credits < cost) fail('An engine rebuild costs ' + fmtCr(cost) + ' and you have ' + fmtCr(st.credits) + '.')
  let s = tx(st, -cost, 'maintenance', def.name + ': engine rebuild (' + Math.round(engineWear(own)) + '% wear)', 'rebuild:' + uid, at)
  s = { ...s, cars: s.cars.map((c) => (c.uid === uid ? { ...c, wear: 0, rebuilds: (c.rebuilds ?? 0) + 1, spent: c.spent + cost } : c)) }
  return news(s, 'purchase', def.name + ': engine rebuilt, wear back to 0%.', undefined, at)
}
export function serviceEngine(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, at = new Date().toISOString()): CareerState {
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  const w = engineWear(own)
  if (w <= 0) fail('The engine is fresh: nothing to service.')
  const cost = serviceCost(own, def)
  if (st.credits < cost) fail('A service costs ' + fmtCr(cost) + ' and you have ' + fmtCr(st.credits) + '.')
  const after = Math.max(0, Math.round((w - SERVICE_WEAR) * 10) / 10)
  let s = tx(st, -cost, 'maintenance', def.name + ': engine service (' + Math.round(w) + '% → ' + Math.round(after) + '% wear)', 'service:' + uid, at)
  s = { ...s, cars: s.cars.map((c) => (c.uid === uid ? { ...c, wear: after, spent: c.spent + cost } : c)) }
  return news(s, 'purchase', def.name + ': engine serviced, wear down to ' + Math.round(after) + '%.', undefined, at)
}
export function upgradeCooling(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, at = new Date().toISOString()): CareerState {
  const locked = parcFermeBlock(st, 'upgrade')
  if (locked) fail(locked)
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  const lvl = coolingLevel(own)
  if (lvl >= COOLING_MAX_LEVEL) fail('The cooling package is already at the top level.')
  const next = lvl + 1
  const cost = coolingCost(def, next)
  if (st.credits < cost) fail(COOLING_TIERS[next] + ' costs ' + fmtCr(cost) + ' and you have ' + fmtCr(st.credits) + '.')
  let s = tx(st, -cost, 'upgrade', def.name + ': cooling L' + next + ' (' + COOLING_TIERS[next] + ')', 'cooling:' + uid + ':' + next, at)
  s = { ...s, cars: s.cars.map((c) => (c.uid === uid ? { ...c, cooling: next, spent: c.spent + cost } : c)) }
  return news(s, 'purchase', def.name + ': ' + COOLING_TIERS[next] + ' fitted (thermal load −' + COOLING_HEAT_PER_LEVEL + ').', undefined, at)
}
export function setEngineMap(st: CareerState, uid: string, map: EngineMap): CareerState {
  if (!ENGINE_MAPS.includes(map)) fail('Unknown engine map.')
  if (!st.cars.some((c) => c.uid === uid)) fail('Car not found.')
  return { ...st, cars: st.cars.map((c) => (c.uid === uid ? { ...c, engineMap: map } : c)) }
}

export interface EngineHealth { wear: number; thermal: number; thermalBand: 'cool' | 'warm' | 'hot'; wearPerLap: number; reliability: number; wearRestrictorPct: number; map: EngineMap; cooling: number }
export function engineHealth(own: OwnedCar): EngineHealth {
  const t = thermalLoad(own)
  return { wear: engineWear(own), thermal: t, thermalBand: thermalBand(t), wearPerLap: wearPerLap(t), reliability: reliabilityRating(own), wearRestrictorPct: wearRestrictorPct(own), map: engineMapOf(own), cooling: coolingLevel(own) }
}

/**
 * After a completed session: engine wear from the laps driven at the car's thermal load, and calibration from valid laps
 * (practice 12.5% a lap; qualifying / race / stage 5% a lap). FIXTURE sessions change nothing.
 */
export function recordEngineRun(st: CareerState, carUid: string | null | undefined, kind: SessionKind, laps: Pick<CareerLap, 'valid'>[], o: { fixture?: boolean; at?: string } = {}): CareerState {
  if (o.fixture || !carUid) return st
  const own = st.cars.find((c) => c.uid === carUid)
  if (!own || !laps.length) return st
  const at = o.at ?? new Date().toISOString()
  const t = thermalLoad(own)
  const before = engineWear(own)
  const wear = Math.min(100, Math.round((before + laps.length * wearPerLap(t)) * 10) / 10)
  const valid = laps.filter((l) => l.valid).length
  const pending = uncalibratedParts(own)
  const calib = { ...(own.calibration ?? {}) }
  for (const id of pending) calib[id] = Math.min(100, partCalibration(own, id) + valid * CALIB_PER_LAP[kind])
  let s: CareerState = { ...st, cars: st.cars.map((c) => (c.uid === carUid ? { ...c, wear, ...(pending.length ? { calibration: calib } : {}) } : c)) }
  const done = pending.filter((id) => (calib[id] ?? 100) >= 100)
  if (done.length) s = news(s, 'info', 'Calibration complete: ' + done.map((id) => ENGINE_PARTS.find((p) => p.id === id)!.short).join(', ') + ' now give their full gain.', undefined, at)
  for (const mark of [40, 60, 80]) if (before < mark && wear >= mark) s = news(s, 'info', 'Engine wear ' + Math.round(wear) + '%: ' + (mark === 40 ? 'the engine is starting to lose power in Assetto Corsa (−1%). A service or rebuild restores it.' : mark === 60 ? 'power loss is now −2%. Book a rebuild in the Engine bay.' : 'power loss −3% and reliability is low. Rebuild before the next race.'), undefined, at)
  return s
}

// ───────────────────────── Pillar 4a: mid-season R&D packages for the AI field

export interface RdPackage { n: number; afterRound: number; reliefPct: number; playerPi: number; at: string }
/** Rounds after which the field brings a package: ~40% and ~70% of the season (one package for seasons under 4 rounds). */
export function rdRounds(rounds: number): number[] {
  if (rounds < 2) return []
  if (rounds < 4) return [Math.ceil(rounds / 2)]
  return [...new Set([Math.ceil(rounds * 0.4), Math.ceil(rounds * 0.7)])]
}
/** PI gain over stock that one percent of AI RESTRICTOR relief keeps in band with. */
export const RD_PI_PER_PCT = 40
export const RD_MAX_PER_PACKAGE = 1
export const RD_MAX_TOTAL = 2
/** Relief the next package brings: enough to follow the player's PI gain over stock (1% per 40 PI), at most 1% a package and 2% a season. */
export function rdPackageRelief(playerPiGain: number, already: number): number {
  const want = clamp(Math.round(Math.max(0, playerPiGain) / RD_PI_PER_PCT), 0, RD_MAX_TOTAL)
  return clamp(want - already, 0, RD_MAX_PER_PACKAGE)
}
export const rdReliefPct = (season: Pick<Season, 'rdPackages'> | null | undefined) => clamp((season?.rdPackages ?? []).reduce((a, p) => a + (p.reliefPct || 0), 0), 0, RD_MAX_TOTAL)

/** Called when a round is settled: deliver every package now due (persisted on the season, announced in the feed and inbox). */
export function deliverRdPackages(st: CareerState, seasonId: string, at = new Date().toISOString()): CareerState {
  const season = st.seasons.find((s) => s.id === seasonId)
  if (!season) return st
  const done = season.rounds.filter((r) => r.status === 'done').length
  const due = rdRounds(season.rounds.length).filter((r) => done >= r)
  const have = season.rdPackages ?? []
  if (due.length <= have.length) return st
  const own = st.cars.find((c) => c.uid === season.carUid)
  const def = own ? allCareerCars(st.modList).find((c) => c.id === own.carId) : undefined
  const pi = own && def ? carPi(own, def) : 0
  const gain = own && def ? pi - stockPi(own, def) : 0
  const pk = [...have]
  for (const r of due.slice(have.length)) {
    const relief = rdPackageRelief(gain, pk.reduce((a, p) => a + p.reliefPct, 0))
    pk.push({ n: pk.length + 1, afterRound: r, reliefPct: relief, playerPi: pi, at })
  }
  let s: CareerState = { ...st, seasons: st.seasons.map((x) => (x.id === seasonId ? { ...x, rdPackages: pk } : x)) }
  for (const p of pk.slice(have.length)) s = news(s, 'season', rdPackageText(p), undefined, at)
  return s
}
export function rdPackageText(p: RdPackage): string {
  return 'Mid-season R&D package ' + p.n + ' (after round ' + p.afterRound + '): ' + (p.reliefPct ? 'the AI field opens its RESTRICTOR by ' + p.reliefPct + '% to stay in band with your PI ' + p.playerPi + '.' : 'the AI field is already in band with your PI ' + p.playerPi + ', so no power change.') + ' Car performance only: AI skill (AI_LEVEL) is unchanged.'
}

// ───────────────────────── launch & briefing summary

export interface UpgradeLaunch { pi: PiReport | null; philosophy: BuildPhilosophy; health: EngineHealth | null; mapRestrictorPct: number; rdReliefPct: number; notes: string[] }
/** What the upgrade system adds to a career launch (careerLaunch.ts). FIXTURE launches run clean (0 BoP / wear / map). */
export function upgradeLaunchFor(st: CareerState, season: Pick<Season, 'carUid'> & Partial<Pick<Season, 'rdPackages'>>, o: { oneMake?: boolean; fixture?: boolean; trackType?: TrackType | null } = {}): UpgradeLaunch {
  const own = st.cars.find((c) => c.uid === season.carUid) ?? null
  const cat = allCareerCars(st.modList)
  const def = own ? cat.find((c) => c.id === own.carId) ?? null : null
  if (!own || !def) return { pi: null, philosophy: 'balanced', health: null, mapRestrictorPct: 0, rdReliefPct: o.oneMake ? 0 : rdReliefPct(season), notes: [] }
  const pi = piReport(own, def, cat, { oneMake: o.oneMake })
  const philosophy = buildPhilosophy(own)
  const health = engineHealth(own)
  const clean = o.fixture || o.oneMake
  const map = clean ? 0 : ENGINE_MAP_RESTRICTOR[health.map]
  const rd = o.oneMake ? 0 : rdReliefPct(season)
  const notes: string[] = []
  notes.push('PI ' + pi.pi + ' / class cap ' + pi.cap + (pi.over ? ' (' + pi.bop.overPi + ' over)' : ' (' + pi.headroom + ' headroom)') + '. ' + (o.oneMake ? 'One-make cup: BALLAST 0 and RESTRICTOR 0 for everybody.' : pi.over && !o.fixture ? 'BoP on your car: +' + pi.bop.ballastKg + ' kg BALLAST and +' + pi.bop.restrictorPct + '% RESTRICTOR.' : 'Inside the cap: no BoP.'))
  notes.push('Build philosophy: ' + PHILOSOPHY_LABEL[philosophy] + '. ' + synergyNote(philosophy, o.trackType))
  if (!clean && (health.wearRestrictorPct || map)) notes.push('Engine: ' + Math.round(health.wear) + '% wear' + (health.wearRestrictorPct ? ' (−' + health.wearRestrictorPct + '% power)' : '') + ', ' + ENGINE_MAP_LABEL[health.map] + ' map' + (map ? ' (' + (map > 0 ? '+' : '−') + Math.abs(map) + '% RESTRICTOR)' : '') + '.')
  const unc = uncalibratedParts(own)
  if (unc.length) notes.push('Calibration ' + overallCalibration(own) + '%: ' + unc.length + ' new part' + (unc.length > 1 ? 's give' : ' gives') + ' part of the gain until calibrated (' + practiceLapsToCalibrate(own) + ' clean practice laps, or race laps, or a dyno session).')
  if (rd) notes.push('Mid-season R&D: the AI field runs ' + rd + '% less RESTRICTOR (car only; AI skill unchanged).')
  return { pi: clean ? { ...pi, bop: { overPi: pi.bop.overPi, ballastKg: 0, restrictorPct: 0 } } : pi, philosophy, health, mapRestrictorPct: map, rdReliefPct: rd, notes }
}
