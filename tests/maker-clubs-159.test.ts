import { describe, expect, it } from 'vitest'
import {
  MAKER_CLUBS, SERIES, STOCK_TRACKS, VW_CLUB_PRIZE_CAR, allCareerCars, awardPrizeCar, buyCar, buyGarage, careerCarById, carEligibleFor, classPool, clubsForCar, emptyCareer,
  endSeason, isMakerClub, makerClubById, newSeason, seriesById, seriesPrizeCar, startCareer, CONSUMABLES, SERIES_TRAVEL, SERIES_GROUP, REC_PRICE, CareerError, type SeriesId
} from '../src/shared/career'

const CATALOG = allCareerCars(emptyCareer().modList)
const byId = (id: string) => CATALOG.find((c) => c.id === id)
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const brandOf = (brand: string, name: string) => norm(name).includes(norm(brand)) || (brand === 'Mercedes-Benz' && norm(name).includes('mercedes')) || (brand === 'Volkswagen' && /^(vw|volkswagen)/i.test(name))
const AT = '2027-01-04T10:00:00Z'
const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')

describe('v1.5.9 manufacturer clubs', () => {
  it('one club per marque, VW keeps its own VW Club (no duplicate)', () => {
    expect(MAKER_CLUBS.length).toBeGreaterThanOrEqual(10)
    const brands = MAKER_CLUBS.map((c) => c.brand)
    expect(new Set(brands).size).toBe(brands.length)
    expect(brands.some((b) => /volkswagen|^vw$/i.test(b))).toBe(false)
    for (const want of ['Porsche', 'Ford', 'BMW', 'Ferrari', 'Honda', 'Toyota']) expect(brands).toContain(want)
  })
  it('every club is a full series with circuit rules and inherits its parent tables', () => {
    for (const c of MAKER_CLUBS) {
      const s = seriesById(c.id)!
      expect(s, c.id).toBeTruthy()
      expect(s.discipline).toBe('circuit')
      expect(s.trackTypes.length).toBeGreaterThan(0)
      expect(s.trackTypes).not.toContain('rally')
      for (const tbl of [CONSUMABLES, SERIES_TRAVEL, SERIES_GROUP, REC_PRICE] as Record<SeriesId, unknown>[]) expect(tbl[c.id]).toEqual(tbl[c.parent])
      expect(c.name.length).toBeGreaterThan(6)
    }
    expect(SERIES.filter((s) => isMakerClub(s.id)).length).toBe(MAKER_CLUBS.length)
  })
  it('every entry car is a real catalogue car of that brand', () => {
    for (const c of MAKER_CLUBS) {
      expect(c.cars.length, c.id).toBeGreaterThan(0)
      for (const id of c.cars) { const car = byId(id); expect(car, id).toBeTruthy(); expect(brandOf(c.brand, car!.name), c.brand + ' / ' + car!.name).toBe(true) }
    }
  })
  it('the prize is the brand flagship: a valid same-brand catalogue car worth at least every entry car', () => {
    for (const c of MAKER_CLUBS) {
      const prize = byId(c.prizeCar)
      expect(prize, c.id).toBeTruthy()
      expect(brandOf(c.brand, prize!.name), c.brand + ' / ' + prize!.name).toBe(true)
      expect(prize!.series).not.toBe('kart')
      for (const id of c.cars as readonly string[]) expect(prize!.price).toBeGreaterThanOrEqual(byId(id)!.price)
      expect(seriesPrizeCar(c.id)).toBe(c.prizeCar)
    }
    const vw = byId(VW_CLUB_PRIZE_CAR)
    expect(vw && brandOf('Volkswagen', vw.name)).toBe(true)
    expect(seriesPrizeCar('vwclub')).toBe(VW_CLUB_PRIZE_CAR)
    expect(seriesPrizeCar('gt3')).toBeNull()
  })
  it('eligibility: club cars only; clubsForCar finds the brand club', () => {
    const alfa = makerClubById('club-alfa-romeo')!
    const mito = careerCarById('hh-mito')!
    expect(carEligibleFor(alfa.id, mito)).toBe(true)
    expect(carEligibleFor(alfa.id, careerCarById('hh-abarth500')!)).toBe(false)
    expect(clubsForCar('hh-mito').map((c) => c.id)).toContain('club-alfa-romeo')
    expect(carEligibleFor('hothatch', mito)).toBe(mito.series === 'hothatch')
  })
  it('AI grids in a club only use that brand', () => {
    for (const c of MAKER_CLUBS) {
      const installed = CATALOG.flatMap((car) => car.sims.filter((m) => m.sim === 'ac').flatMap((m) => m.ids)).map((id) => ({ id: id.toLowerCase(), cls: 'gt3' as never, skins: [] }))
      const pool = classPool(c.id, CATALOG, {}, installed)
      const brandIds = new Set(CATALOG.filter((car) => car.manufacturer === c.brand || (c.cars as readonly string[]).includes(car.id)).flatMap((car) => car.sims.flatMap((m) => m.ids)).map((x) => x.toLowerCase()))
      for (const id of pool) expect(brandIds.has(id), c.id + ' ' + id).toBe(true)
    }
  })
  it('entry requires owning one of the brand cars', () => {
    let st = buyGarage(startCareer(emptyCareer(), AT), 'lockup')
    st = buyCar(st, careerCarById('hh-abarth500')!)
    const o = { tier: 1 as const, tracks, fallback: true, level: 'semipro' as const, startDate: '2027-01-05T10:00:00Z' }
    // b3b32e5: manufacturer clubs are invitation only, so these checks run with the invite accepted
    st = { ...st, inbox: { read: [], starred: [], archived: [], replies: {}, offers: { 'invite:club-alfa-romeo': { status: 'accepted', at: AT } } } }
    expect(() => newSeason(st, { ...o, series: 'club-alfa-romeo', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid })).toThrow(CareerError)
    expect(() => newSeason(st, { ...o, series: 'club-alfa-romeo', car: careerCarById('hh-mito')!, carUid: st.cars[0].uid })).toThrow(/isn.t the car/)
    st = { ...st, credits: st.credits + 100000, garage: { ...st.garage!, slots: 3 } }
    st = buyCar(st, careerCarById('hh-mito')!)
    const uid = st.cars.find((c) => c.carId === 'hh-mito')!.uid
    const s2 = newSeason(st, { ...o, series: 'club-alfa-romeo', car: careerCarById('hh-mito')!, carUid: uid })
    expect(s2.seasons.at(-1)!.series).toBe('club-alfa-romeo')
  })
  it('awardPrizeCar delivers the flagship, or pays resale when owned / no bay', () => {
    let st = buyGarage(startCareer(emptyCareer(), AT), 'lockup')
    const season = { id: 'season-x', number: 1, series: 'club-alfa-romeo' as SeriesId }
    const prize = byId('rec-touring-alfa-romeo-155-ti-v6-1993')!
    const got = awardPrizeCar(st, season, AT, CATALOG)
    expect(got.cars.some((c) => c.carId === prize.id)).toBe(true)
    expect(got.credits).toBe(st.credits)
    const again = awardPrizeCar(got, season, AT, CATALOG)
    expect(again.cars.filter((c) => c.carId === prize.id).length).toBe(1)
    expect(again.credits).toBe(got.credits + Math.round(prize.price * 0.5))
    const noGarage = awardPrizeCar({ ...st, garage: null }, season, AT, CATALOG)
    expect(noGarage.cars.length).toBe(0)
    expect(noGarage.credits).toBeGreaterThan(st.credits)
    expect(awardPrizeCar(st, { ...season, series: 'gt3' }, AT, CATALOG)).toBe(st)
    expect(typeof endSeason).toBe('function')
  })
})
