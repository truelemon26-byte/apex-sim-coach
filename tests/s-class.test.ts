// v1.5.2: S-class hot hatches. The figures in the catalogue must equal what the real mods ship in ui_car.json
// (tests/fixtures/s-class/*.ui_car.json are the unmodified files from Liam's archives).
import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  allCareerCars, buildGrid, buyCar, buyGarage, CAREER_CARS, classPool, emptyCareer, ensureRoster, GRADE_LABEL, HRL_SUPPORT_MOD, isClubmanLeague, mappingRows, rosterFor, RIVAL_NAMES,
  S_CLASS_CARS, S_CLASS_PRICE_FLOOR, startCareer, tx, type InstalledAcCar
} from '../src/shared/career'

const ui = (folder: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', 's-class', `${folder}.ui_car.json`), 'utf8'))
const num = (s: string) => Number(/[\d.]+/.exec(s)![0])

describe('S-class catalogue matches the real mod files', () => {
  it('three S-class cars, tier 4, grade S, in the hot hatch series', () => {
    expect(S_CLASS_CARS.map((c) => c.id)).toEqual(['hh-s-scirocco-gts', 'hh-s-gr-yaris', 'hh-s-a45-amg-awd'])
    for (const c of S_CLASS_CARS) { expect(c.series).toBe('hothatch'); expect(c.tier).toBe(4); expect(c.grade).toBe('S'); expect(CAREER_CARS).toContain(c) }
    expect(GRADE_LABEL.S).toBe('S-class')
  })
  // hh-s-scirocco-gts now sells the Golf GTI MK7.5 (DSG) from Assetto World, so it is checked against that page instead of the old Scirocco ui_car.json.
  for (const c of S_CLASS_CARS.filter((c) => c.id !== 'hh-s-scirocco-gts')) {
    it(`${c.id}: specs, name, brand, year, author equal ui_car.json`, () => {
      const j = ui(c.credit!.folder)
      expect(c.sims[0].ids).toEqual([c.credit!.folder])
      expect(c.sims[0].ownership).toBe('mod')
      expect(c.specs!.raw).toEqual({ bhp: j.specs.bhp, torque: j.specs.torque, weight: j.specs.weight, topspeed: j.specs.topspeed, acceleration: j.specs.acceleration, pwratio: j.specs.pwratio })
      expect(c.specs!.bhp).toBe(num(j.specs.bhp)); expect(c.specs!.torqueNm).toBe(num(j.specs.torque)); expect(c.specs!.weightKg).toBe(num(j.specs.weight)); expect(c.specs!.kgPerBhp).toBe(num(j.specs.pwratio))
      expect(c.specs!.topSpeedKmh).toBe(num(j.specs.topspeed)); expect(c.specs!.accel0to100).toBe(num(j.specs.acceleration))
      // headline power / torque agree with the mod's own curves
      expect(Math.max(...j.powerCurve.map((p: number[]) => p[1]))).toBeCloseTo(c.specs!.curvePeakBhp!, 0)
      expect(Math.max(...j.torqueCurve.map((p: number[]) => p[1]))).toBeCloseTo(c.specs!.curvePeakNm!, 0)
      expect(Math.abs(c.specs!.bhp - c.specs!.curvePeakBhp!)).toBeLessThan(1)
      // power-to-weight is consistent with the shipped bhp and weight
      expect(Math.abs(c.specs!.weightKg / c.specs!.bhp - c.specs!.kgPerBhp)).toBeLessThan(0.02)
      expect(c.name).toBe(j.name); expect(c.credit!.brand).toBe(j.brand)
      if (j.year) expect(c.credit!.year).toBe(j.year)
      else { expect(c.credit!.year).toBeUndefined(); expect(c.credit!.authorNote).toBeTruthy() } // A45: no year in the mod, none invented
      if (j.author && j.author !== 'None') expect(c.credit!.author).toBe(j.author)
      expect(c.credit!.trademark).toBe(true)
    })
  }
  it('hh-s-scirocco-gts: replaced by the Golf GTI MK7.5 (DSG), with the figures and folder from its Assetto World page', () => {
    const c = S_CLASS_CARS.find((x) => x.id === 'hh-s-scirocco-gts')!
    expect(c.name).toBe('Volkswagen Golf GTI MK7.5 (DSG)')
    expect(c.sims[0].ids).toEqual(['vw_golf_gti_mk7.5_dsg'])
    expect(c.credit!.folder).toBe('vw_golf_gti_mk7.5_dsg')
    expect(c.specs!.bhp).toBe(245); expect(c.specs!.torqueNm).toBe(402); expect(c.specs!.weightKg).toBe(1370); expect(c.specs!.topSpeedKmh).toBe(250)
    expect(c.drivetrain).toBe('FWD')
  })
  it('Scirocco and Yaris authors come from their files; the A45 states no author and says so', () => {
    const by = (id: string) => S_CLASS_CARS.find((c) => c.id === id)!
    expect(by('hh-s-scirocco-gts').credit!.author).toBe('TheFerrariGuy') // author on the linked Assetto World page
    expect(by('hh-s-gr-yaris').credit!.author).toBe('Adriaan Suy (MNBA Assetto Modding Group)')
    expect(by('hh-s-a45-amg-awd').credit!.author).toMatch(/not named/i)
  })
})

describe('S-class pricing', () => {
  const nonS = CAREER_CARS.filter((c) => c.series === 'hothatch' && !c.grade)
  it('S-class prices are real catalogue prices, not the old fictional ladder', () => {
    const cars = allCareerCars([])
    for (const c of S_CLASS_CARS) {
      const live = cars.find((x) => x.id === c.id)!
      expect(live.price).toBeGreaterThan(10000)
      expect(live.manufacturer).toBeTruthy()
      expect(live.downloadUrl).toMatch(/^https:\/\//)
    }
    expect(nonS.length).toBeGreaterThan(5)
  })
  it('can be bought like any other car (garage + credits), shows as a mod car in the mapping', () => {
    let st = tx(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 400000, 'prize', 'FIXTURE credits', 'fixture')
    const scirocco = allCareerCars([]).find((c) => c.id === 'hh-s-scirocco-gts')!
    st = buyCar(buyGarage(st, 'unit'), scirocco)
    expect(st.cars[0].carId).toBe('hh-s-scirocco-gts')
    expect(st.cars[0].spent).toBe(scirocco.price)
    const rows = mappingRows(S_CLASS_CARS[1], [], ['ac'])
    expect(rows[0].ownership).toBe('listed'); expect(rows[0].status).not.toBe('installed')
    const installed = mappingRows(S_CLASS_CARS[1], [{ sim: 'ac', id: 'as_toyota_yaris_gr', name: 'x', source: 'scanned' } as never], ['ac'])
    expect(installed[0].status).toBe('installed')
  })
})

describe('S-class grids stay class-matched', () => {
  const installed: InstalledAcCar[] = [
    { id: 'abarth500', skins: ['a'], cls: 'road' }, { id: 'ks_alfa_mito_qv', skins: ['b'], cls: 'road' }, { id: 'alfa_romeo_giulietta_qv', skins: ['c'], cls: 'road' },
    { id: 'vw_golf_gti_mk7.5_dsg', skins: ['00_Pure_White', '01_Indium_Grau'], cls: 'road' }, { id: 'as_toyota_yaris_gr', skins: ['Lime Green'], cls: 'road' }, { id: 'mercedes_a45amg_awd', skins: ['cirrus_white'], cls: 'road' }
  ]
  const cars = allCareerCars([])
  it('a normal hot hatch never meets an S-class car', () => {
    const pool = classPool('hothatch', cars, {}, installed)
    expect(pool).toEqual(expect.arrayContaining(['abarth500', 'ks_alfa_mito_qv', 'alfa_romeo_giulietta_qv']))
    for (const id of ['vw_golf_gti_mk7.5_dsg', 'as_toyota_yaris_gr', 'mercedes_a45amg_awd']) expect(pool).not.toContain(id)
  })
  it('an S-class car grids only against the S-class cars', () => {
    const pool = classPool('hothatch', cars, {}, installed, 'S')
    expect(pool).toEqual(['as_toyota_yaris_gr', 'mercedes_a45amg_awd', 'vw_golf_gti_mk7.5_dsg'])
    const roster = rosterFor(ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, 8), '2027-01-01T00:00:00Z'), 'hothatch')
    const g = buildGrid({ series: 'hothatch', playerModel: 'as_toyota_yaris_gr', playerSkin: 'Lime Green', pool, installed, rivals: roster, size: 5, suggested: 90, eventId: 'e-s' })
    expect(g.entries).toHaveLength(5)
    for (const e of g.entries) expect(pool).toContain(e.model)
    expect(g.hint).toMatch(/Install more/)
  })
  it('a series with no S-class cars installed has an empty S pool (never falls back to lesser cars)', () => {
    expect(classPool('hothatch', cars, {}, installed.slice(0, 3), 'S')).toEqual([])
  })
  it('S-class does not change the Clubman independent-entry rule (event tier 1 of the tier-1 club series)', () => {
    expect(isClubmanLeague('hothatch', 1)).toBe(true)
  })
})

describe('support mod record', () => {
  it('HRL Lods Protect V2 is recorded as a Horizon Life maps app, not a car mod', () => {
    expect(HRL_SUPPORT_MOD.author).toBe('HRL'); expect(HRL_SUPPORT_MOD.note).toMatch(/Horizon Life maps/); expect(HRL_SUPPORT_MOD.note).toMatch(/No car/)
  })
})
