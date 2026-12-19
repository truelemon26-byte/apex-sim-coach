import { describe, expect, it } from 'vitest'
import {
  BUYABLE_ENGINES, ENGINE_TYPES, buyCar, buyGarage, careerCarById, carPi, carStats, discountedPartCost, emptyCareer, engineBallastKg, engineOverall, engineRestrictor,
  engineSwapCost, fittedEngine, startCareer, swapEngine, tx, upgradeEnginePart, type CareerState,
} from '../src/shared/career'
import { recordEngineRun } from '../src/shared/career/upgradeSystem'

const abarth = careerCarById('hh-abarth500')!
function owned(credits = 500000): CareerState {
  const st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  return buyCar(tx(st, credits, 'bonus', 'test funds'), abarth)
}

describe('engine types', () => {
  it('has the five buyable engines, each with a significant specialty and a workshop incentive', () => {
    expect(BUYABLE_ENGINES).toEqual(['crimson-v8', 'v8-42', 'supercharged-v8', 'red-block-v8', 'v12'])
    expect(ENGINE_TYPES.map((e) => e.name)).toEqual(['Original engine', 'Crimson V8', '4.2 V8', 'Supercharged V8', 'Red Block V8', 'V12'])
    for (const e of ENGINE_TYPES) {
      if (e.id === 'stock') continue
      const peak = Math.max(e.stats.acceleration, e.stats.topSpeed, e.stats.handling)
      expect(peak).toBeGreaterThanOrEqual(10)
      expect(engineOverall(e.stats)).toBeGreaterThan(0)
      expect(e.partDiscount).toBeGreaterThan(0)
      expect(e.incentive.length).toBeGreaterThan(8)
    }
    const v12 = ENGINE_TYPES.find((e) => e.id === 'v12')!
    const handling = ENGINE_TYPES.find((e) => e.id === 'v8-42')!
    const accel = ENGINE_TYPES.find((e) => e.id === 'supercharged-v8')!
    const top = ENGINE_TYPES.find((e) => e.id === 'red-block-v8')!
    expect(v12.stats.topSpeed).toBeGreaterThanOrEqual(12)
    expect(handling.stats.handling).toBeGreaterThanOrEqual(10)
    expect(accel.stats.acceleration).toBeGreaterThan(v12.stats.acceleration)
    expect(top.stats.topSpeed).toBeGreaterThanOrEqual(12)
    expect(v12.partDiscount).toBe(0.25)
  })

  it('swapping clears old engine upgrades and keeps paddles and cooling', () => {
    let st = owned()
    const uid = st.cars[0].uid
    st = upgradeEnginePart(st, uid, abarth, 'turbo')
    st = { ...st, cars: st.cars.map((c) => ({ ...c, paddleShiftConverted: true, cooling: 2, wear: 40, engineMap: 'aggressive' as const, calibration: { turbo: 20 } })) }
    const beforePi = carPi(st.cars[0], abarth)
    const cost = engineSwapCost(abarth, 'v12')
    const credits = st.credits
    st = swapEngine(st, uid, abarth, 'v12')
    const car = st.cars[0]
    expect(fittedEngine(car).id).toBe('v12')
    expect(car.parts).toEqual({})
    expect(car.calibration).toEqual({})
    expect(car.wear).toBe(0)
    expect(car.engineMap).toBe('standard')
    expect(car.paddleShiftConverted).toBe(true)
    expect(car.cooling).toBe(2)
    expect(credits - st.credits).toBe(cost)
    expect(carStats(car, abarth).engine).toEqual({ acceleration: 8, topSpeed: 12, handling: -2 })
    expect(carPi(car, abarth)).not.toBe(beforePi)
    expect(engineBallastKg(car)).toBe(36)
    expect(engineRestrictor(car, 8).relief).toBe(3)
    expect(() => swapEngine(st, uid, abarth, 'v12')).toThrow(/already/)
  })

  it('a hotter engine wears faster and a return to stock is free', () => {
    let st = owned()
    const uid = st.cars[0].uid
    st = swapEngine(st, uid, abarth, 'supercharged-v8')
    const hot = recordEngineRun(st, uid, 'race', Array.from({ length: 10 }, () => ({ valid: true })))
    let stock = swapEngine(st, uid, abarth, 'stock')
    expect(st.credits - stock.credits).toBe(0)
    expect(fittedEngine(stock.cars[0]).id).toBe('stock')
    stock = recordEngineRun(stock, uid, 'race', Array.from({ length: 10 }, () => ({ valid: true })))
    expect(hot.cars[0].wear ?? 0).toBeGreaterThan(stock.cars[0].wear ?? 0)
  })

  it('the fitted engine discounts the part upgrades it covers', () => {
    let st = owned()
    const uid = st.cars[0].uid
    const list = discountedPartCost(abarth, st.cars[0], 'turbo', 1)
    st = swapEngine(st, uid, abarth, 'v12')
    const deal = discountedPartCost(abarth, st.cars[0], 'turbo', 1)
    expect(deal).toBeLessThan(list)
    expect(deal).toBe(Math.max(100, Math.round(list * 0.75 / 10) * 10))
    const before = st.credits
    st = upgradeEnginePart(st, uid, abarth, 'turbo')
    expect(before - st.credits).toBe(deal)
  })
})
