// v1.5.46 Endurance is end-game content: only the top prototypes / hypercars are eligible (no LMP2 / LMP3)
import { describe, expect, it } from 'vitest'
import {
  LOOSE_CLASS, RECS, allCareerCars, buyCar, carEligibleFor, classPool, eligibleCarsFor, emptyCareer, newSeason,
  seriesBoard, startCareer, buyGarage, type CareerCar, type CareerState
} from '../src/shared/career'

const AT = '2027-01-04T10:00:00Z'
const TOP = [
  'Mazda 787B', 'Mercedes-Benz C9', 'Porsche 962C Long Tail', 'Audi R18 e-tron quattro', 'Toyota TS040 Hybrid',
  'Porsche 919 Hybrid 2015 / 2016', 'Ferrari 499P LMH 2023', 'D_Peugeot 9X8 2022 LMH', 'Toyota GR010 Hybrid', 'Cadillac V-LMDh'
]
const LOW = ['Adess Nissan 03 LMP3', 'Oreca 07 LMP2']
const catalog = () => allCareerCars([])
const byName = (n: string): CareerCar => catalog().find((c) => c.name === n && c.series === 'endurance')!

describe('v1.5.46 Endurance eligibility: top prototypes only', () => {
  it('Endurance eligible cars (dealership listing) are exactly the 10 top prototypes and exclude LMP2 / LMP3', () => {
    const eligible = eligibleCarsFor('endurance', catalog())
    expect(eligible.map((c) => c.name).sort()).toEqual([...TOP].sort())
    for (const c of eligible) {
      expect(c.tier, c.name).toBe(3)
      expect(['lmp2', 'lmp3'], c.name).not.toContain(c.class)
    }
    expect(seriesBoard('endurance', [], catalog()).cars.map((c) => c.name).sort()).toEqual([...TOP].sort())
  })

  it('LMP2 / LMP3 entries stay in the catalogue but are not eligible for Endurance entry', () => {
    for (const n of LOW) {
      const c = byName(n)
      expect(c, n).toBeTruthy()
      expect(carEligibleFor('endurance', c), n).toBe(false)
    }
    expect(RECS.some((r) => r.name === 'Adess Nissan 03 LMP3')).toBe(true)
    expect(RECS.some((r) => r.name === 'Oreca 07 LMP2')).toBe(true)
    for (const n of TOP) expect(carEligibleFor('endurance', byName(n)), n).toBe(true)
  })

  it('A save that owns an LMP2 / LMP3 keeps the car, but cannot start an Endurance season in it', () => {
    for (const n of LOW) {
      let st: CareerState = startCareer(emptyCareer(), AT)
      st = buyGarage({ ...st, credits: 5_000_000, licences: ['novice', 'club', 'national', 'international'] }, 'compound')
      st = { ...st, seasons: [{ id: 's0', number: 1, series: 'endurance', carUid: 'x', tier: 1, startDate: AT, rounds: [], rivals: [], done: true, points: 0 }] } as CareerState
      const car = byName(n)
      st = buyCar(st, car)
      const owned = st.cars.find((c) => c.carId === car.id)!
      expect(owned, n).toBeTruthy()
      expect(() => newSeason(st, { series: 'endurance', car, carUid: owned.uid, tier: 1, tracks: [], fallback: false, level: 'casual', startDate: '2027-02-01' })).toThrow(/isn't eligible for this series/)
      expect(st.cars.some((c) => c.carId === car.id)).toBe(true)
    }
  })

  it('Endurance AI grids use only the hypercar scanner class and never include installed LMP2 / LMP3 cars', () => {
    expect(LOOSE_CLASS.endurance).toEqual(['hypercar'])
    expect(LOOSE_CLASS.hypercar).toEqual(['hypercar', 'lmp2'])
    const installed = [
      { id: 'ks_mazda_787b', skins: ['a'] },
      { id: 'ks_porsche_919_hybrid_2016', skins: ['a'] },
      { id: 'loose_hyper', skins: ['a'], cls: 'hypercar' as const },
      { id: 'loose_lmp2', skins: ['a'], cls: 'lmp2' as const },
      { id: 'loose_lmp3', skins: ['a'], cls: 'lmp3' as const },
      { id: 'linked_lmp2', skins: ['a'], cls: 'lmp2' as const }
    ]
    const links = { 'rec-endurance-mazda-787b': { sim: 'ac', carId: 'linked_lmp2' } as never }
    const pool = classPool('endurance', catalog(), links, installed)
    expect(pool).toContain('ks_mazda_787b')
    expect(pool).toContain('ks_porsche_919_hybrid_2016')
    expect(pool).toContain('loose_hyper')
    expect(pool).not.toContain('loose_lmp2')
    expect(pool).not.toContain('loose_lmp3')
    expect(pool).not.toContain('linked_lmp2')
  })

  it('Hypercar series eligibility is unchanged', () => {
    const hc = eligibleCarsFor('hypercar', catalog())
    expect(hc.length).toBe(10)
    for (const c of hc) expect(c.series).toBe('hypercar')
  })
})
