// Engine swap: buy and fit a different engine type on an owned car. The stock twin-turbo V8
// (race_engine.glb) is the baseline every existing save keeps. Other engines trade power, torque,
// weight, reliability, fuel, heat and price. None wins every column. Fitting a new engine clears
// the upgrades bought for the old one. Stage kit, paddle shift, engine map and body damage stay.
import type { CareerCar } from './catalog'
import { fmtCr } from './catalog'
import type { CarStats } from './engineParts'
import type { CareerState, OwnedCar } from './engine'

export type EngineId = 'stock' | 'crimson-v8' | 'crimson-v12' | 'quantum-v8' | 'red-block-v8' | 'high-performance'

export interface EngineDef {
  id: EngineId
  name: string
  layout: string
  /** File under src/renderer/src/assets/engine3d/. */
  file: string
  blurb: string
  pros: string
  cons: string
  powerBhp: number
  torqueNm: number
  weightKg: number
  /** Inherent reliability, 0..100. Stock is the baseline at 76. */
  reliability: number
  /** Fuel use relative to the stock engine. 1 = stock. */
  fuelUse: number
  /** Thermal-load offset versus the stock engine. */
  heat: number
  /** Purchase price as a fraction of the car price. Stock is already fitted. */
  priceFactor: number
  priceFloor: number
  /** Career rating change versus the stock engine. */
  ratings: CarStats
  /**
   * Player-car RESTRICTOR change versus stock, in percent. Positive cuts power, negative adds it.
   * AI cars keep the stage spec. AI_LEVEL is unchanged.
   */
  restrictorPct: number
  /** Extra BALLAST on the player car from engine weight above the stock engine, kg. */
  ballastKg: number
}

export const STOCK_ENGINE_ID: EngineId = 'stock'
export const STOCK_ENGINE_WEIGHT_KG = 186
export const STOCK_ENGINE_RELIABILITY = 76

export const ENGINES: EngineDef[] = [
  {
    id: 'stock', name: 'Stock race engine', layout: 'Twin-turbo V8', file: 'race_engine.glb',
    blurb: 'The twin-turbo V8 already in the car. Balanced power and torque, and the reference every other engine is measured against.',
    pros: 'Already fitted. Strong torque, no purchase cost, upgrades already on the car stay.',
    cons: 'Heavier than the lighter V engines, and thirstier than the Red Block or the Crimson V8.',
    powerBhp: 620, torqueNm: 700, weightKg: 186, reliability: 76, fuelUse: 1, heat: 0, priceFactor: 0, priceFloor: 0,
    ratings: { acceleration: 0, topSpeed: 0, handling: 0 }, restrictorPct: 0, ballastKg: 0
  },
  {
    id: 'crimson-v8', name: 'Crimson V8', layout: 'Naturally aspirated V8', file: 'engine_crimson-v8.glb',
    blurb: 'A high-revving 4.5-litre V8. Less peak power than the turbo engines, but lighter, cooler and cheaper to run.',
    pros: 'Light, reliable, modest fuel use and heat. Handling upgrades have less weight to fight.',
    cons: 'Least torque of the set, and less power than the stock turbo V8.',
    powerBhp: 545, torqueNm: 510, weightKg: 142, reliability: 84, fuelUse: 0.92, heat: -6, priceFactor: 0.18, priceFloor: 1800,
    ratings: { acceleration: -3, topSpeed: -2, handling: 4 }, restrictorPct: 2, ballastKg: 0
  },
  {
    id: 'crimson-v12', name: 'Crimson V12', layout: 'Naturally aspirated V12', file: 'engine_crimson-v12.glb',
    blurb: 'A 6.0-litre V12. The most power here, paid for with mass, heat, fuel and a harder life.',
    pros: 'Highest power and a strong top end. Power-part upgrades still add on top.',
    cons: 'Heaviest engine, so handling suffers. High fuel use, heat and price. Torque trails the turbo V8s.',
    powerBhp: 750, torqueNm: 680, weightKg: 232, reliability: 68, fuelUse: 1.28, heat: 10, priceFactor: 0.42, priceFloor: 4500,
    ratings: { acceleration: 3, topSpeed: 5, handling: -6 }, restrictorPct: -3, ballastKg: 45
  },
  {
    id: 'quantum-v8', name: 'Quantum Supercharged V8', layout: 'Supercharged V8', file: 'engine_quantum-supercharged-v8.glb',
    blurb: 'A 5.0-litre V8 with a positive-displacement supercharger. The torque comes in early, and so does the heat.',
    pros: 'Best torque and strong acceleration out of slow corners.',
    cons: 'Runs hottest, drinks fuel, and the blower adds weight over a plain V8.',
    powerBhp: 680, torqueNm: 820, weightKg: 198, reliability: 72, fuelUse: 1.18, heat: 14, priceFactor: 0.34, priceFloor: 3600,
    ratings: { acceleration: 5, topSpeed: 1, handling: -2 }, restrictorPct: -2, ballastKg: 10
  },
  {
    id: 'red-block-v8', name: 'Red Block V8 Race Engine', layout: 'Endurance V8', file: 'engine_red-block-v8.glb',
    blurb: 'A detuned endurance V8 built to finish races. Modest power, the coolest running, and the best reliability.',
    pros: 'Most reliable, lowest heat, low fuel use, lowest swap price. Suits long races and a careful map.',
    cons: 'Lowest power of the six, so straight-line pace needs the upgrade tree.',
    powerBhp: 520, torqueNm: 640, weightKg: 168, reliability: 92, fuelUse: 0.96, heat: -10, priceFactor: 0.14, priceFloor: 1400,
    ratings: { acceleration: -4, topSpeed: -3, handling: 2 }, restrictorPct: 3, ballastKg: 0
  },
  {
    id: 'high-performance', name: 'High-Performance V6', layout: 'Twin-turbo V6', file: 'engine_high-performance.glb',
    blurb: 'A compact twin-turbo V6. The model is a V layout; the spec is a light, high-revving six with strong top-end power.',
    pros: 'Lightest engine, strong top speed and handling. Easier to place low in the car.',
    cons: 'Less torque than the V8s, and a highly strung engine is less reliable than the Red Block or the Crimson V8.',
    powerBhp: 640, torqueNm: 620, weightKg: 128, reliability: 74, fuelUse: 0.98, heat: 4, priceFactor: 0.28, priceFloor: 2800,
    ratings: { acceleration: 1, topSpeed: 4, handling: 5 }, restrictorPct: -1, ballastKg: 0
  }
]

export const ENGINE_IDS: EngineId[] = ENGINES.map((e) => e.id)
export const engineById = (id: string | null | undefined): EngineDef => ENGINES.find((e) => e.id === id) ?? ENGINES[0]
export const engineOf = (own: Pick<OwnedCar, 'engineId'> | null | undefined): EngineDef => engineById(own?.engineId)
export const enginesOwned = (own: Pick<OwnedCar, 'engineId' | 'enginesOwned'> | null | undefined): EngineId[] => {
  const fitted = engineOf(own).id
  const raw = Array.isArray(own?.enginesOwned) ? own!.enginesOwned.filter((id): id is EngineId => ENGINE_IDS.includes(id as EngineId)) : []
  return [...new Set<EngineId>([STOCK_ENGINE_ID, fitted, ...raw])]
}

/** Rating deltas the fitted engine adds on top of the car, stage and parts. Stock is zero, so old saves do not move. */
export const engineRatings = (own: Pick<OwnedCar, 'engineId'> | null | undefined): CarStats => ({ ...engineOf(own).ratings })

export function enginePrice(def: Pick<CareerCar, 'price'>, engine: EngineDef, owned: boolean): number {
  if (engine.id === STOCK_ENGINE_ID && !owned) return 0
  if (owned || engine.id === STOCK_ENGINE_ID) return Math.max(400, Math.round((def.price * 0.04) / 10) * 10)
  return Math.max(engine.priceFloor, Math.round((def.price * engine.priceFactor) / 10) * 10)
}

export function engineSwapWarning(own: OwnedCar, engine: EngineDef): string {
  const fitted = engineOf(own)
  const parts = own.parts && Object.values(own.parts).some((n) => (n ?? 0) > 0)
  const cooling = (own.cooling ?? 0) > 0
  const lost = [parts ? 'engine-bay part upgrades' : null, cooling ? 'the cooling package' : null].filter(Boolean)
  const clear = lost.length ? `Fitting it clears ${lost.join(' and ')} bought for the ${fitted.name}. Those upgrades do not carry over.` : `The ${fitted.name} has no engine upgrades to clear.`
  return `${clear} The car's stage kit, paddle-shift conversion, engine map and body damage stay. Wear resets because the engine is new. ${engine.name}: ${engine.powerBhp} bhp, ${engine.torqueNm} Nm, ${engine.weightKg} kg. ${engine.cons}`
}

/** Columns used to prove no engine is strictly better. Higher is better after the sign flips. */
export function engineTradeVector(engine: EngineDef): number[] {
  return [engine.powerBhp, engine.torqueNm, -engine.weightKg, engine.reliability, -engine.fuelUse, -engine.heat, -engine.priceFactor]
}

export function engineDominates(a: EngineDef, b: EngineDef): boolean {
  const av = engineTradeVector(a), bv = engineTradeVector(b)
  return av.every((v, i) => v >= bv[i]) && av.some((v, i) => v > bv[i])
}

const knownEngine = (id: unknown): id is EngineId => typeof id === 'string' && ENGINE_IDS.includes(id as EngineId)

/** Existing saves keep their upgrades and start on the stock engine. Unknown engine ids fall back to stock. */
export function migrateEngines(st: CareerState): CareerState {
  let changed = false
  const cars = st.cars.map((car) => {
    const engineId = knownEngine(car.engineId) ? car.engineId : STOCK_ENGINE_ID
    const owned = enginesOwned({ ...car, engineId })
    const sameOwned = Array.isArray(car.enginesOwned) && car.enginesOwned.length === owned.length && owned.every((id) => car.enginesOwned!.includes(id))
    if (car.engineId === engineId && sameOwned) return car
    changed = true
    return { ...car, engineId, enginesOwned: owned }
  })
  return changed ? { ...st, cars } : st
}

export function engineFuelFactor(own: Pick<OwnedCar, 'engineId'> | null | undefined): number {
  return engineOf(own).fuelUse
}

export function engineLaunchNote(own: Pick<OwnedCar, 'engineId'> | null | undefined): string {
  const e = engineOf(own)
  const power = e.restrictorPct === 0 ? 'stock power' : e.restrictorPct < 0 ? `${-e.restrictorPct}% less RESTRICTOR on your car` : `+${e.restrictorPct}% RESTRICTOR on your car`
  const ballast = e.ballastKg ? `, +${e.ballastKg} kg BALLAST` : ''
  return `${e.name} (${e.layout}): ${e.powerBhp} bhp, ${e.torqueNm} Nm, ${e.weightKg} kg, fuel ×${e.fuelUse.toFixed(2)}. ${power}${ballast}. AI cars keep the stage spec; AI skill is unchanged.`
}

export function enginePriceLabel(def: Pick<CareerCar, 'price'>, engine: EngineDef, owned: boolean): string {
  const price = enginePrice(def, engine, owned)
  return price ? fmtCr(price) : 'Fitted'
}
