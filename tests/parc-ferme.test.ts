import { describe, expect, it } from 'vitest'
import {
  STOCK_TRACKS, buyCar, buyGarage, careerCarById, dynoCalibrate, emptyCareer, enterRound, newSeason, parcFermeLock, parcFermeMessage,
  rebuildEngine, repairCar, serviceEngine, setEngineMap, startCareer, tx, upgradeCar, upgradeEnginePart,
  type CareerState
} from '../src/shared/career'

const abarth = careerCarById('hh-abarth500')!

function season(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = buyCar(tx(st, 200000, 'bonus', 'test funds'), abarth)
  return newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as Parameters<typeof newSeason>[1])
}

function entered(): CareerState {
  const st = season()
  return enterRound(st, st.seasons[0].rounds[0].id, abarth, 'semipro', new Date('2027-01-08T10:00:00Z'))
}

describe('parc fermé', () => {
  it('stays open before the weekend is entered', () => {
    const st = season()
    expect(parcFermeLock(st).locked).toBe(false)
    expect(() => upgradeCar(st, st.cars[0].uid, abarth)).not.toThrow()
  })

  it('locks philosophy, rebuild, upgrades and dyno from Friday practice until the race is settled', () => {
    let st = entered()
    const uid = st.cars[0].uid
    const lock = parcFermeLock(st)
    expect(lock.locked).toBe(true)
    expect(lock.message).toMatch(/parc fermé/)
    expect(lock.message).toMatch(/Friday practice/)
    expect(lock.message).toMatch(/unlocks after the race is settled/)
    expect(parcFermeMessage(st, 'philosophy')).toMatch(/build philosophy/)
    expect(() => upgradeCar(st, uid, abarth)).toThrow(/Upgrades are unavailable/)
    expect(() => upgradeEnginePart(st, uid, abarth, 'turbo')).toThrow(/parc fermé/)
    st = { ...st, cars: st.cars.map((c) => ({ ...c, wear: 40, parts: { turbo: 1 }, calibration: { turbo: 20 } })) }
    expect(() => rebuildEngine(st, uid, abarth)).toThrow(/engine rebuild/)
    expect(() => dynoCalibrate(st, uid, abarth)).toThrow(/Dyno testing/)
  })

  it('still allows repairs, a service, and the engine map', () => {
    let st = entered()
    const uid = st.cars[0].uid
    st = { ...st, cars: st.cars.map((c) => ({ ...c, wear: 40, damage: { zones: { front: 30, rear: 0, left: 0, right: 0, centre: 0 }, updatedAt: '2027-01-08T10:00:00Z', sessions: 1, log: [] } })) }
    st = repairCar(st, uid, abarth, ['front'])
    expect(st.cars[0].damage?.zones.front).toBe(0)
    const wear = st.cars[0].wear
    st = serviceEngine(st, uid, abarth)
    expect(st.cars[0].wear).toBeLessThan(wear!)
    st = setEngineMap(st, uid, 'aggressive')
    expect(st.cars[0].engineMap).toBe('aggressive')
    st = setEngineMap(st, uid, 'eco')
    expect(st.cars[0].engineMap).toBe('eco')
  })

  it('unlocks once the Sunday race is settled', () => {
    let st = entered()
    const roundId = st.seasons[0].rounds[0].id
    st = { ...st, seasons: st.seasons.map((s) => ({ ...s, rounds: s.rounds.map((r) => (r.id === roundId ? { ...r, status: 'done' as const } : r)) })) }
    expect(parcFermeLock(st).locked).toBe(false)
    expect(() => upgradeEnginePart(st, st.cars[0].uid, abarth, 'turbo')).not.toThrow()
  })
})
