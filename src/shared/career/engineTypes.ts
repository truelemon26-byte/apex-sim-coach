// Engine types the player can buy for an owned car.
//
// None of these is a free upgrade. Each is a sidegrade around the car's original engine (id `stock`,
// missing on older saves): a gain in one rating is paid for in another, and the three ratings sum to
// zero so the Performance Index barely moves. Part upgrades then level out the weak side.
//
// The numbers follow the real character of the layout, not a tier list:
//   Crimson V8     big-capacity powerhouse, broad torque, heavier crank and taller block
//   4.2 V8         4.2 litre naturally aspirated, high-revving, light, less low-rpm torque
//   Supercharged   positive-displacement blower, torque from low rpm, charge heat, mass over the nose
//   Red Block V8   compact race block, peak power at the top, narrow band, harsh
//   V12            twelve cylinders, more peak power and top speed, longer and heavier, worse polar moment
//
// Assetto Corsa physics files are never edited. Power and mass reach the sim as a small player-only
// restrictor change and ballast (careerLaunch.ts). Handling stays a career rating.
import type { CareerCar } from './catalog'
import { fmtCr } from './catalog'
import { CareerError, news, tx, type CareerState, type OwnedCar } from './engine'
import type { CarStats } from './engineParts'

export type EngineTypeId = 'stock' | 'crimson-v8' | 'v8-42' | 'supercharged-v8' | 'red-block-v8' | 'v12'
export const ENGINE_TYPE_IDS: EngineTypeId[] = ['stock', 'crimson-v8', 'v8-42', 'supercharged-v8', 'red-block-v8', 'v12']
/** The five the player can buy. Stock is what the car left the factory with. */
export const BUYABLE_ENGINES: EngineTypeId[] = ['crimson-v8', 'v8-42', 'supercharged-v8', 'red-block-v8', 'v12']

export interface EngineType {
  id: EngineTypeId
  name: string
  source: string
  /** 0..100 rating change. The three numbers sum to 0 so no engine is strictly better. */
  stats: CarStats
  /** Extra mass the player car carries in AC (ballast, kg). Lighter engines carry none. */
  ballastKg: number
  /**
   * Player-only restrictor change in AC, in percent. Negative is more power (relief, never below the
   * stage floor of 0). Positive is less power. Kept small so the layout, not the engine, decides the race.
   */
  restrictorPct: number
  /** Wear per lap multiplier. A blower and a high-strung race block run hotter. */
  wearMul: number
  /** Share of the car's price. Stock is free. */
  costFactor: number
  accent: string
  style: string
  blurb: string
}

export const ENGINE_TYPES: EngineType[] = [
  { id: 'stock', name: 'Original engine', source: 'The engine the car was built with',
    stats: { acceleration: 0, topSpeed: 0, handling: 0 }, ballastKg: 0, restrictorPct: 0, wearMul: 1, costFactor: 0, accent: '#9aa0a6',
    style: 'As the car left the factory',
    blurb: 'The engine this car was built around. No extra mass, no extra power, no extra heat.' },
  { id: 'crimson-v8', name: 'Crimson V8', source: 'Crimson V8 Powerhouse',
    stats: { acceleration: 3, topSpeed: 2, handling: -5 }, ballastKg: 18, restrictorPct: -1, wearMul: 1.05, costFactor: 0.14, accent: '#c8102e',
    style: 'Broad torque, a bit heavy',
    blurb: 'A big-capacity V8 with a wide torque band. It pulls from low revs and keeps pulling, but the crank and the tall block add mass and raise the centre of gravity.' },
  { id: 'v8-42', name: '4.2 V8', source: 'High performance car engine, cover reads V8 and 4.2',
    stats: { acceleration: -4, topSpeed: 1, handling: 3 }, ballastKg: 0, restrictorPct: 1, wearMul: 0.95, costFactor: 0.12, accent: '#d4a017',
    style: 'High-revving, light, less torque',
    blurb: 'A 4.2 litre naturally aspirated V8. It wants revs, not low-rpm shove. Lighter rotating mass and a lower block help the car change direction; it gives up drive out of slow corners.' },
  { id: 'supercharged-v8', name: 'Supercharged V8', source: 'Quantum Supercharged V8 Engine',
    stats: { acceleration: 6, topSpeed: -1, handling: -5 }, ballastKg: 28, restrictorPct: -1, wearMul: 1.25, costFactor: 0.16, accent: '#3d7eff',
    style: 'Instant torque, heavy nose, runs hot',
    blurb: 'A Quantum positive-displacement supercharger. Boost is there as soon as the throttle opens, so it drives out of slow corners. The blower sits on the nose, adds mass, makes heat, and the power falls away at the very top.' },
  { id: 'red-block-v8', name: 'Red Block V8', source: 'Red Block V8 Race Engine',
    stats: { acceleration: -2, topSpeed: 4, handling: -2 }, ballastKg: 0, restrictorPct: -1, wearMul: 1.15, costFactor: 0.15, accent: '#e23b3b',
    style: 'Peak power, narrow band',
    blurb: 'A compact race V8 built for the top of the rev range. Strong on a long straight, light enough not to add ballast, but the powerband is narrow and it is harsher out of a hairpin.' },
  { id: 'v12', name: 'V12', source: 'V12 Engine Model',
    stats: { acceleration: 1, topSpeed: 6, handling: -7 }, ballastKg: 42, restrictorPct: -2, wearMul: 1.1, costFactor: 0.18, accent: '#b388ff',
    style: 'More power, worse handling',
    blurb: 'Twelve cylinders: more peak power and a higher top speed than a V8, and a longer, heavier engine. The extra mass and the longer crank raise the polar moment, so the car is lazier in a chicane.' },
]

const BY_ID = new Map(ENGINE_TYPES.map((e) => [e.id, e]))
export const engineTypeOf = (id: string | null | undefined): EngineType => BY_ID.get(id as EngineTypeId) ?? BY_ID.get('stock')!
/** What this car is running. Older saves have no field and stay on the original engine. */
export const fittedEngine = (own: Pick<OwnedCar, 'engineType'> | null | undefined): EngineType => engineTypeOf(own?.engineType)
export const engineStatsOf = (own: Pick<OwnedCar, 'engineType'> | null | undefined): CarStats => fittedEngine(own).stats

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const fail = (m: string): never => { throw new CareerError(m) }

/** Price of fitting this engine in this car. Stock is free (a return to the original). */
export function engineSwapCost(def: Pick<CareerCar, 'price'>, id: EngineTypeId): number {
  const e = engineTypeOf(id)
  if (!e.costFactor) return 0
  return Math.max(800, Math.round((def.price * e.costFactor) / 10) * 10)
}

/**
 * Fit a different engine. Clears the upgrades bought for the old engine (part levels and their
 * calibration) and the tune that was mapped to it. Wear starts again on the new engine. The
 * paddle-shift conversion and the cooling package stay: they are not the engine.
 */
export function swapEngine(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, id: EngineTypeId, at = new Date().toISOString()): CareerState {
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  const next = engineTypeOf(id)
  const current = fittedEngine(own)
  if (next.id === current.id) fail(`${def.name} already has the ${current.name}.`)
  const cost = engineSwapCost(def, next.id)
  if (st.credits < cost) fail(`The ${next.name} costs ${fmtCr(cost)} and you have ${fmtCr(st.credits)}.`)
  let s = cost ? tx(st, -cost, 'upgrade', `${def.name}: ${next.name} (old engine upgrades cleared)`, `engine:${uid}:${next.id}`, at) : st
  s = {
    ...s,
    cars: s.cars.map((c) => (c.uid === uid ? {
      ...c,
      engineType: next.id === 'stock' ? undefined : next.id,
      parts: {},
      calibration: {},
      wear: 0,
      engineMap: 'standard',
      spent: c.spent + cost,
    } : c)),
  }
  const cleared = 'Upgrades bought for the old engine are cleared. Wear and the engine map start again; paddles and cooling stay.'
  return news(s, 'purchase', `${def.name}: ${next.name} fitted. ${next.style}. ${cleared}`, undefined, at)
}

/** Player-only ballast from the fitted engine. Zero on a fixture or a one-make cup. */
export function engineBallastKg(own: Pick<OwnedCar, 'engineType'> | null | undefined, o: { fixture?: boolean; oneMake?: boolean } = {}): number {
  if (!own || o.fixture || o.oneMake) return 0
  return Math.max(0, Math.round(fittedEngine(own).ballastKg))
}
/**
 * Player-only restrictor change from the fitted engine. Negative is relief (more power), capped so it
 * cannot take the stage restrictor below 0. Positive is added restrictor (less power).
 */
export function engineRestrictor(own: Pick<OwnedCar, 'engineType'> | null | undefined, stageRestrictorPct: number, o: { fixture?: boolean; oneMake?: boolean } = {}): { add: number; relief: number } {
  if (!own || o.fixture || o.oneMake) return { add: 0, relief: 0 }
  const d = fittedEngine(own).restrictorPct
  if (d >= 0) return { add: d, relief: 0 }
  return { add: 0, relief: clamp(-d, 0, Math.max(0, Math.round(stageRestrictorPct))) }
}
export const engineWearMul = (own: Pick<OwnedCar, 'engineType'> | null | undefined) => fittedEngine(own).wearMul
