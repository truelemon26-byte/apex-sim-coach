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
  for (const c of S_CLASS_CARS) {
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
  it('Scirocco and Yaris authors come from their files; the A45 states no author and says so', () => {
    const by = (id: string) => S_CLASS_CARS.find((c) => c.id === id)!
    expect(by('hh-s-scirocco-gts').credit!.author).toBe('MNBA Assetto Modding Group')
    expect(by('hh-s-gr-yaris').credit!.author).toBe('Adriaan Suy (MNBA Assetto Modding Group)')
    expect(by('hh-s-a45-amg-awd').credit!.author).toMatch(/not named/i)
  })
})

describe('S-class pricing', () => {
  const nonS = CAREER_CARS.filter((c) => c.series === 'hothatch' && !c.grade)
  it('every S-class car costs more than every other hot hatch, but only slightly (< +30% over the dearest)', () => {
    const top = Math.max(...allCareerCars([]).filter((c) => c.series === 'hothatch' && !c.grade).map((c) => c.price))
    expect(top).toBe(S_CLASS_PRICE_FLOOR)
    expect(nonS.length).toBeGreaterThan(5)
    for (const c of S_CLASS_CARS) { expect(c.price).toBeGreaterThan(top); expect(c.price).toBeLessThan(top * 1.3) }
  })
  it('prices rise with power', () => {
    const byPower = [...S_CLASS_CARS].sort((a, b) => a.specs!.bhp - b.specs!.bhp).map((c) => c.price)
    expect(byPower).toEqual([...byPower].sort((a, b) => a - b))
  })
  it('can be bought like any other car (garage + credits), shows as a mod car in the mapping', () => {
    let st = tx(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 200000, 'prize', 'FIXTURE credits', 'fixture')
    st = buyCar(buyGarage(st, 'unit'), S_CLASS_CARS[0])
    expect(st.cars[0].carId).toBe('hh-s-scirocco-gts')
    expect(st.cars[0].spent).toBe(29500)
    const rows = mappingRows(S_CLASS_CARS[1], [], ['ac'])
    expect(rows[0].ownership).toBe('listed'); expect(rows[0].status).not.toBe('installed')
    const installed = mappingRows(S_CLASS_CARS[1], [{ sim: 'ac', id: 'as_toyota_yaris_gr', name: 'x', source: 'scanned' } as never], ['ac'])
    expect(installed[0].status).toBe('installed')
  })
})

describe('S-class grids stay class-matched', () => {
  const installed: InstalledAcCar[] = [
    { id: 'abarth500', skins: ['a'], cls: 'road' }, { id: 'ks_alfa_mito_qv', skins: ['b'], cls: 'road' }, { id: 'alfa_romeo_giulietta_qv', skins: ['c'], cls: 'road' },
    { id: 'mnba_vw_scirocco_gts_2016', skins: ['00_Pure_White', '01_Indium_Grau'], cls: 'road' }, { id: 'as_toyota_yaris_gr', skins: ['Lime Green'], cls: 'road' }, { id: 'mercedes_a45amg_awd', skins: ['cirrus_white'], cls: 'road' }
  ]
  const cars = allCareerCars([])
  it('a normal hot hatch never meets an S-class car', () => {
    const pool = classPool('hothatch', cars, {}, installed)
    expect(pool).toEqual(expect.arrayContaining(['abarth500', 'ks_alfa_mito_qv', 'alfa_romeo_giulietta_qv']))
    for (const id of ['mnba_vw_scirocco_gts_2016', 'as_toyota_yaris_gr', 'mercedes_a45amg_awd']) expect(pool).not.toContain(id)
  })
  it('an S-class car grids only against the S-class cars', () => {
    const pool = classPool('hothatch', cars, {}, installed, 'S')
    expect(pool).toEqual(['as_toyota_yaris_gr', 'mercedes_a45amg_awd', 'mnba_vw_scirocco_gts_2016'])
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
