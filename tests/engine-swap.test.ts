import { describe, expect, it } from 'vitest'
import {
  ENGINES, STOCK_TRACKS, buyCar, buyEngine, buyGarage, carPi, carStats, careerCarById, emptyCareer, engineDominates, engineOf,
  enginePrice, engineSwapWarning, enterRound, eventCosts, migrateCareer, newSeason, parcFermeMessage, reliabilityRating, specForRound, startCareer,
  thermalLoad, tx, upgradeEnginePart, upgradeCooling, type CareerState
} from '../src/shared/career'

const abarth = careerCarById('hh-abarth500')!

function owned(credits = 400000): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  return buyCar(tx(st, credits, 'bonus', 'test funds'), abarth)
}

function season(): CareerState {
  const st = owned()
  return newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as Parameters<typeof newSeason>[1])
}

describe('engine swap', () => {
  it('buys and fits an engine, charges the price, and remembers it', () => {
    let st = owned()
    const uid = st.cars[0].uid
    const engine = ENGINES.find((e) => e.id === 'crimson-v8')!
    const price = enginePrice(abarth, engine, false)
    const before = st.credits
    st = buyEngine(st, uid, abarth, 'crimson-v8')
    expect(st.cars[0].engineId).toBe('crimson-v8')
    expect(st.cars[0].enginesOwned).toContain('crimson-v8')
    expect(before - st.credits).toBe(price)
    expect(() => buyEngine(st, uid, abarth, 'crimson-v8')).toThrow(/already fitted/)
  })

  it('clears engine-bay upgrades and cooling, and warns before the purchase', () => {
    let st = owned()
    const uid = st.cars[0].uid
    st = upgradeEnginePart(st, uid, abarth, 'turbo')
    st = upgradeCooling(st, uid, abarth)
    st = { ...st, cars: st.cars.map((c) => ({ ...c, wear: 30, stage: 'stage1' as const, paddleShiftConverted: true, engineMap: 'eco' as const })) }
    expect(st.cars[0].parts?.turbo).toBe(1)
    expect(st.cars[0].cooling).toBe(1)
    const warning = engineSwapWarning(st.cars[0], ENGINES.find((e) => e.id === 'red-block-v8')!)
    expect(warning).toMatch(/clears/)
    expect(warning).toMatch(/do not carry over/)
    st = buyEngine(st, uid, abarth, 'red-block-v8')
    expect(st.cars[0].parts).toEqual({})
    expect(st.cars[0].cooling).toBe(0)
    expect(st.cars[0].wear).toBe(0)
    expect(st.cars[0].stage).toBe('stage1')
    expect(st.cars[0].paddleShiftConverted).toBe(true)
    expect(st.cars[0].engineMap).toBe('eco')
  })

  it('gives every engine a trade-off: none dominates another on every stat', () => {
    expect(ENGINES).toHaveLength(6)
    for (const a of ENGINES) for (const b of ENGINES) {
      if (a.id === b.id) continue
      expect(engineDominates(a, b), `${a.name} should not beat ${b.name} on every stat`).toBe(false)
    }
    const v8 = ENGINES.find((e) => e.id === 'crimson-v8')!
    const v12 = ENGINES.find((e) => e.id === 'crimson-v12')!
    expect(v12.powerBhp).toBeGreaterThan(v8.powerBhp)
    expect(v12.weightKg).toBeGreaterThan(v8.weightKg)
    expect(v12.ratings.handling).toBeLessThan(v8.ratings.handling)
    const stock = carStats({ ...owned().cars[0], engineId: 'stock' }, abarth).total
    const swapped = carStats({ ...owned().cars[0], engineId: 'crimson-v12' }, abarth).total
    expect(swapped.topSpeed).toBeGreaterThan(stock.topSpeed)
    expect(swapped.handling).toBeLessThan(stock.handling)
    expect(carPi({ stage: 'street', engineId: 'crimson-v12' }, abarth)).not.toBe(carPi({ stage: 'street', engineId: 'stock' }, abarth))
    expect(thermalLoad({ stage: 'street', engineId: 'quantum-v8' })).toBeGreaterThan(thermalLoad({ stage: 'street', engineId: 'stock' }))
    expect(reliabilityRating({ stage: 'street', engineId: 'red-block-v8' })).toBeGreaterThan(reliabilityRating({ stage: 'street', engineId: 'crimson-v12' }))
  })

  it('locks engine purchase and swap during parc fermé', () => {
    let st = season()
    st = enterRound(st, st.seasons[0].rounds[0].id, abarth, 'semipro', new Date('2027-01-08T10:00:00Z'))
    expect(parcFermeMessage(st, 'swap')).toMatch(/engine purchase or swap/)
    expect(() => buyEngine(st, st.cars[0].uid, abarth, 'crimson-v12')).toThrow(/parc fermé/)
    expect(st.cars[0].engineId ?? 'stock').toBe('stock')
  })

  it('migrates an old save onto the stock engine and keeps its upgrades', () => {
    const st = owned()
    const legacy = JSON.parse(JSON.stringify(st)) as CareerState
    legacy.cars = legacy.cars.map((c) => {
      const { engineId: _e, enginesOwned: _o, ...rest } = c
      return { ...rest, parts: { turbo: 2, head: 1 }, cooling: 2, calibration: { turbo: 40 } }
    })
    const loaded = migrateCareer(legacy)
    expect(loaded.cars[0].engineId).toBe('stock')
    expect(loaded.cars[0].enginesOwned).toContain('stock')
    expect(loaded.cars[0].parts).toEqual({ turbo: 2, head: 1 })
    expect(loaded.cars[0].cooling).toBe(2)
    expect(loaded.cars[0].calibration).toEqual({ turbo: 40 })
    expect(engineOf(loaded.cars[0]).id).toBe('stock')
    expect(carStats(loaded.cars[0], abarth).engine).toEqual({ acceleration: 0, topSpeed: 0, handling: 0 })
  })

  it('feeds engine fuel, ballast and restrictor into event costs and the launch spec', () => {
    let st = season()
    const round = st.seasons[0].rounds[0]
    const stockFuel = eventCosts(st, st.seasons[0], round, abarth).find((l) => l.kind === 'fuel')!.amount
    st = buyEngine(st, st.cars[0].uid, abarth, 'crimson-v12')
    const v12Fuel = eventCosts(st, st.seasons[0], round, abarth).find((l) => l.kind === 'fuel')!.amount
    expect(v12Fuel).toBeGreaterThan(stockFuel)
    const { spec } = specForRound(st, st.seasons[0], round, 'practice', { driverName: 'Liam', installed: [{ id: 'abarth500', skins: ['01_white'] }], weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: '01_white' } as never)
    expect(spec.player?.ballastKg).toBeGreaterThanOrEqual(45)
    expect(spec.playerPartsReliefPct ?? 0).toBeGreaterThan(0)
    expect(spec.aiLevel).toBeGreaterThan(0)
  })
})