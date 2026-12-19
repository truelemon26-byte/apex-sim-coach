// Engine types the player can buy for an owned car.
//
// Each is a real character, not a free upgrade: one specialty is significant (acceleration, top speed,
// handling, or overall), the weak side is a smaller cost, and the buy comes with an incentive that
// is not just the ratings — a discount on the engine-bay part upgrades that level the car out.
//
//   Crimson V8     big-capacity powerhouse, broad torque, heavier crank
//   4.2 V8         4.2 litre naturally aspirated, high-revving, light, handling
//   Supercharged   positive-displacement blower, torque from low rpm
//   Red Block V8   compact race block, peak power at the top of the straight
//   V12            twelve cylinders, more peak power and top speed, longer and heavier
//
// Assetto Corsa physics files are never edited. Power and mass reach the sim as a player-only
// restrictor change and ballast (careerLaunch.ts). Handling stays a career rating.
import type { CareerCar } from './catalog'
import { fmtCr } from './catalog'
import { CareerError, news, tx, type CareerState, type OwnedCar } from './engine'
import { assertParcFermeOpen } from './parcFerme'
import type { CarStats, PerfStat } from './engineParts'

export type EngineTypeId = 'stock' | 'crimson-v8' | 'v8-42' | 'supercharged-v8' | 'red-block-v8' | 'v12'
export const ENGINE_TYPE_IDS: EngineTypeId[] = ['stock', 'crimson-v8', 'v8-42', 'supercharged-v8', 'red-block-v8', 'v12']
/** The five the player can buy. Stock is what the car left the factory with. */
export const BUYABLE_ENGINES: EngineTypeId[] = ['crimson-v8', 'v8-42', 'supercharged-v8', 'red-block-v8', 'v12']

export interface EngineType {
  id: EngineTypeId
  name: string
  source: string
  /** Rating change vs the original engine. One specialty is large; the weak side is smaller. */
  stats: CarStats
  /** Extra mass the player car carries in AC (ballast, kg). Lighter engines carry none. */
  ballastKg: number
  /**
   * Player-only restrictor change in AC, in percent. Negative is more power (relief, never below the
   * stage floor of 0). Positive is less power.
   */
  restrictorPct: number
  /** Wear per lap multiplier. A blower and a high-strung race block run hotter. */
  wearMul: number
  /** Share of the car's price. Stock is free. */
  costFactor: number
  /** Discount on engine-bay part upgrades while this engine is fitted. 0.15 = 15% off. */
  partDiscount: number
  /** If set, the discount only applies to parts that raise these ratings. Missing = all parts. */
  discountStats?: PerfStat[]
  incentive: string
  accent: string
  style: string
  blurb: string
}

export const ENGINE_TYPES: EngineType[] = [
  { id: 'stock', name: 'Original engine', source: 'The engine the car was built with',
    stats: { acceleration: 0, topSpeed: 0, handling: 0 }, ballastKg: 0, restrictorPct: 0, wearMul: 1, costFactor: 0, partDiscount: 0, incentive: 'No workshop discount', accent: '#9aa0a6',
    style: 'As the car left the factory',
    blurb: 'The engine this car was built around. No extra mass, no extra power, no extra heat.' },
  { id: 'crimson-v8', name: 'Crimson V8', source: 'Crimson V8 Powerhouse',
    stats: { acceleration: 10, topSpeed: 6, handling: -2 }, ballastKg: 16, restrictorPct: -2, wearMul: 1.05, costFactor: 0.14, partDiscount: 0.15, incentive: '15% off all engine part upgrades', accent: '#c8102e',
    style: 'Overall: broad torque',
    blurb: 'A big-capacity V8 with a wide torque band. It pulls from low revs and keeps pulling. The tall block costs a little agility; the workshop prices the parts that level it out at 15% off.' },
  { id: 'v8-42', name: '4.2 V8', source: 'High performance car engine, cover reads V8 and 4.2',
    stats: { acceleration: 2, topSpeed: 4, handling: 10 }, ballastKg: 0, restrictorPct: 0, wearMul: 0.85, costFactor: 0.12, partDiscount: 0.2, discountStats: ['handling'], incentive: '20% off handling upgrades · wears slower', accent: '#d4a017',
    style: 'Handling: light, high-revving',
    blurb: 'A 4.2 litre naturally aspirated V8. Lighter rotating mass and a lower block make the car change direction. It gives a little drive out of slow corners for a large handling gain, and handling parts are 20% off.' },
  { id: 'supercharged-v8', name: 'Supercharged V8', source: 'Quantum Supercharged V8 Engine',
    stats: { acceleration: 14, topSpeed: 3, handling: -3 }, ballastKg: 24, restrictorPct: -3, wearMul: 1.2, costFactor: 0.16, partDiscount: 0.1, incentive: 'Biggest acceleration · 10% off parts', accent: '#3d7eff',
    style: 'Acceleration: instant torque',
    blurb: 'A Quantum positive-displacement supercharger. Boost is there as soon as the throttle opens, so it drives out of slow corners harder than anything else in the bay. The blower adds mass and heat; parts are 10% off while it is fitted.' },
  { id: 'red-block-v8', name: 'Red Block V8', source: 'Red Block V8 Race Engine',
    stats: { acceleration: 4, topSpeed: 12, handling: 1 }, ballastKg: 0, restrictorPct: -2, wearMul: 1.1, costFactor: 0.15, partDiscount: 0.2, discountStats: ['topSpeed'], incentive: 'Top-speed specialist · 20% off top-speed parts', accent: '#e23b3b',
    style: 'Top speed: peak power',
    blurb: 'A compact race V8 built for the top of the rev range. The largest top-speed gain in the bay, light enough to add no ballast, and top-speed parts are 20% off. The powerband is still narrow out of a hairpin.' },
  { id: 'v12', name: 'V12', source: 'V12 Engine Model',
    stats: { acceleration: 8, topSpeed: 12, handling: -2 }, ballastKg: 36, restrictorPct: -3, wearMul: 1.08, costFactor: 0.18, partDiscount: 0.25, incentive: 'Overall power · 25% off all parts', accent: '#b388ff',
    style: 'Overall: more power, a bit heavier',
    blurb: 'Twelve cylinders: a large gain in both acceleration and top speed. The longer, heavier engine costs a little in a chicane. The workshop incentive is the deepest in the bay: 25% off every engine part upgrade.' },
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

/** Discount (0..1) this engine gives on a part that raises `stat`. */
export function enginePartDiscount(own: Pick<OwnedCar, 'engineType'> | null | undefined, stat?: PerfStat): number {
  const e = fittedEngine(own)
  if (!e.partDiscount) return 0
  if (e.discountStats && stat && !e.discountStats.includes(stat)) return 0
  return e.partDiscount
}

/** Weighted overall of an engine's rating change. Positive means the car is faster on the spec sheet. */
export function engineOverall(stats: CarStats): number {
  return Math.round(stats.acceleration * 0.34 + stats.topSpeed * 0.33 + stats.handling * 0.33)
}

/**
 * Fit a different engine. Clears the upgrades bought for the old engine (part levels and their
 * calibration) and the tune that was mapped to it. Wear starts again on the new engine. The
 * paddle-shift conversion and the cooling package stay: they are not the engine.
 */
export function swapEngine(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, id: EngineTypeId, at = new Date().toISOString()): CareerState {
  assertParcFermeOpen(st, 'Engine purchase')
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
  return news(s, 'purchase', `${def.name}: ${next.name} fitted. ${next.style}. ${next.incentive}. ${cleared}`, undefined, at)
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
