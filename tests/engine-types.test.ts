import { describe, expect, it } from 'vitest'
import {
  BUYABLE_ENGINES, ENGINE_TYPES, buyCar, buyGarage, careerCarById, carPi, carStats, emptyCareer, engineBallastKg, engineRestrictor,
  engineSwapCost, fittedEngine, startCareer, swapEngine, tx, upgradeEnginePart, type CareerState,
} from '../src/shared/career'
import { recordEngineRun } from '../src/shared/career/upgradeSystem'

const abarth = careerCarById('hh-abarth500')!
function owned(credits = 500000): CareerState {
  const st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  return buyCar(tx(st, credits, 'bonus', 'test funds'), abarth)
}

describe('engine types', () => {
  it('has the five buyable engines and none of them is a free upgrade', () => {
    expect(BUYABLE_ENGINES).toEqual(['crimson-v8', 'v8-42', 'supercharged-v8', 'red-block-v8', 'v12'])
    expect(ENGINE_TYPES.map((e) => e.name)).toEqual(['Original engine', 'Crimson V8', '4.2 V8', 'Supercharged V8', 'Red Block V8', 'V12'])
    for (const e of ENGINE_TYPES) {
      if (e.id === 'stock') continue
      const sum = e.stats.acceleration + e.stats.topSpeed + e.stats.handling
      expect(sum).toBe(0)
      expect(e.stats.acceleration !== 0 || e.stats.topSpeed !== 0 || e.stats.handling !== 0).toBe(true)
    }
    const v12 = ENGINE_TYPES.find((e) => e.id === 'v12')!
    const v8 = ENGINE_TYPES.find((e) => e.id === 'crimson-v8')!
    expect(v12.stats.topSpeed).toBeGreaterThan(v8.stats.topSpeed)
    expect(v12.stats.handling).toBeLessThan(v8.stats.handling)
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
    expect(carStats(car, abarth).engine).toEqual({ acceleration: 1, topSpeed: 6, handling: -7 })
    expect(carPi(car, abarth)).not.toBe(beforePi)
    expect(engineBallastKg(car)).toBe(42)
    expect(engineRestrictor(car, 8).relief).toBe(2)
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
})
