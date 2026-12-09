import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { SessionSummary } from '../src/shared/types'
import type { TrackEntry } from '../src/shared/tracklib/library'
import { LEGENDS, OUTLINES, cardForSession, myTimesFor, showFeedbackButton } from '../src/shared/legends'
import { SIM_LAYOUTS } from '../src/shared/legends/catalogue'
import { VENUES } from '../src/shared/legends/venues'
import { parseInfoboxLayouts, parseLapTime } from '../src/shared/legends/infobox'
import { acCarLooksReal, classifyCar, iracingCarLooksReal, rf2VehicleLooksReal, builtinCars, drivetrainOf } from '../src/shared/cars'
import { scanAcCars, scanIracingCars, scanRf2Vehicles } from '../src/main/cars/scanner'
import { SYSTEMS, systemsForWeek } from '../src/shared/mechanics/systems'
import { buildProfile, CITATIONS, downforceDemand, profileFromOutline, recommendSetup } from '../src/shared/mechanics/recommend'
import { ALL_WEEKS } from '../src/shared/programme/curriculum'

const cards = LEGENDS.cards

describe('Legends record integrity', () => {
  it('every record carries a Wikipedia source with revision permalink', () => {
    const withRec = cards.filter((c) => c.record)
    expect(withRec.length).toBeGreaterThan(100)
    for (const c of withRec) {
      const s = c.record!.source
      expect(s.url).toMatch(/^https:\/\/en\.wikipedia\.org\/wiki\//)
      expect(s.revid).toBeGreaterThan(0)
      expect(s.permalink).toContain(`oldid=${s.revid}`)
      expect(c.record!.type).toBe('Race lap record')
      expect(c.record!.seconds).toBeGreaterThan(15)
      expect(c.wikiLayout).toBeTruthy()
    }
  })
  it('record layout matches the sim layout length (within 3%)', () => {
    for (const c of cards.filter((x) => x.record && x.lengthM)) for (const s of c.sims) if (s.len) expect(Math.abs(s.len - c.lengthM!) / s.len, `${c.id} ${s.sim}`).toBeLessThan(0.03)
  })
  it('fictional circuits never have a record; no-record cards explain why', () => {
    for (const c of cards.filter((x) => x.fictional)) expect(c.record).toBeNull()
    for (const c of cards.filter((x) => !x.record)) expect(c.noRecordReason).toBeTruthy()
    expect(VENUES.filter((v) => v.fictional).length).toBeGreaterThan(3)
  })
  it('outlines are attributed to OpenStreetMap and within 2% of the layout length', () => {
    expect(LEGENDS.attribution.outlines).toMatch(/OpenStreetMap/)
    for (const c of cards.filter((x) => x.outline)) { const o = OUTLINES[c.outline!]; expect(o).toBeTruthy(); expect(Math.abs(o.errPct)).toBeLessThanOrEqual(2) }
  })
  it('catalogue covers the stock tracks of each sim', () => {
    for (const sim of ['ac', 'acc', 'ams2', 'iracing', 'lmu']) expect(SIM_LAYOUTS.filter((l) => l.sim === sim).length).toBeGreaterThan(5)
  })
  it('infobox parser reads layouts and record fields', () => {
    const wt = `{{Infobox motorsport venue\n| layout1 = Grand Prix Circuit (2003–present)\n| length1_km = 3.908\n| record_time1 = 1:09.090<br/>(test)\n| record_driver1 = {{flagicon|GBR}} [[Some Driver]]\n| record_car1 = [[Car X]]\n| record_year1 = 2011\n| record_class1 = [[A1GP]]\n}}`
    const l = parseInfoboxLayouts(wt)
    expect(l[0].label).toBe('Grand Prix Circuit (2003–present)')
    expect(l[0].record!.seconds).toBeCloseTo(69.09, 3)
    expect(l[0].record!.driver).toBe('Some Driver')
    expect(parseLapTime('0:38.032')).toBeCloseTo(38.032, 3)
  })
})

const entry = (o: Partial<TrackEntry>): TrackEntry => ({ key: 'k', sim: 'ac', name: 'x', source: 'scanned', aliases: [], ...o })
const sess = (o: Partial<SessionSummary>): SessionSummary => ({ id: Math.random().toString(36), sim: 'ac', track: 'x', car: 'GT3', type: 'practice', date: '2026-12-01T10:00:00Z', lapCount: 5, bestLap: 50, theoreticalBest: null, consistency: null, ...o })

describe('Legends matching and the Feedback button', () => {
  const indy = entry({ key: 'ac:ks_brands_hatch/indy', folder: 'ks_brands_hatch', layout: 'indy', name: 'Brands Hatch', layoutName: 'Indy', circuit: 'brands-indy', lengthM: 1929 })
  const gp = entry({ key: 'ac:ks_brands_hatch/gp', folder: 'ks_brands_hatch', layout: 'gp', name: 'Brands Hatch', layoutName: 'GP', circuit: 'brands-gp', lengthM: 3908 })
  it('matches AC Brands Hatch Indy to the Indy card, never the GP card', () => {
    const c = cardForSession(sess({ trackKey: indy.key, track: 'ks_brands_hatch - indy' }), [indy, gp])
    expect(c?.layoutName).toMatch(/Indy/)
    const g = cardForSession(sess({ trackKey: gp.key, track: 'ks_brands_hatch - gp' }), [indy, gp])
    expect(g?.layoutName).toMatch(/Grand Prix/)
    expect(g?.id).not.toBe(c?.id)
  })
  it('my times exclude demo sessions and the button hides without a time', () => {
    const card = cardForSession(sess({ trackKey: indy.key }), [indy])!
    const none = myTimesFor(card, [sess({ trackKey: indy.key, demo: true, bestLap: 47 })], [indy])
    expect(none.best).toBeNull()
    expect(showFeedbackButton(none)).toBe(false)
    const mine = myTimesFor(card, [sess({ trackKey: indy.key, bestLap: 51.2, car: 'A' }), sess({ trackKey: indy.key, bestLap: 50.4, car: 'B' }), sess({ trackKey: gp.key, bestLap: 40 })], [indy, gp])
    expect(mine.best!.time).toBe(50.4)
    expect(mine.perCar.map((p) => p.car)).toEqual(['B', 'A'])
    expect(showFeedbackButton(mine)).toBe(true)
  })
})

describe('car scanners', () => {
  it('validators only accept real car content', () => {
    expect(acCarLooksReal('ks_porsche_cayman_gt4_std', ['data.acd', 'porsche.kn5'], ['ui', 'skins'], true)).toBe(true)
    expect(acCarLooksReal('my_car', ['porsche.kn5'], ['ui'], false)).toBe(false) // no ui_car.json
    expect(acCarLooksReal('my_car', [], ['ui'], true)).toBe(false) // no data / model
    expect(acCarLooksReal('_backup', ['data.acd'], [], true)).toBe(false)
    expect(rf2VehicleLooksReal('Oreca07', ['oreca.mas'], [])).toBe(true)
    expect(rf2VehicleLooksReal('readme', ['readme.txt'], [])).toBe(false)
    expect(iracingCarLooksReal('mx5', ['car.dat'])).toBe(true)
    expect(iracingCarLooksReal('mx5', ['notes.txt'])).toBe(false)
  })
  it('scans an AC cars folder, reads ui_car.json and flags mods', async () => {
    const root = mkdtempSync(join(tmpdir(), 'apexcars-'))
    const mk = (id: string, ui: object | null, files: string[]) => {
      mkdirSync(join(root, id, 'ui'), { recursive: true })
      if (ui) writeFileSync(join(root, id, 'ui', 'ui_car.json'), JSON.stringify(ui))
      for (const f of files) writeFileSync(join(root, id, f), 'x')
    }
    mk('ks_porsche_cayman_gt4_std', { name: 'Porsche Cayman GT4', brand: 'Porsche', tags: ['#rwd', 'gt4'], author: 'Kunos Simulazioni', specs: { bhp: '385bhp', weight: '1340kg' } }, ['data.acd', 'cayman.kn5'])
    mk('mod_gt3', { name: 'Mod GT3 Car', tags: ['gt3', 'rwd'], author: 'Someone' }, ['data.acd', 'm.kn5'])
    mk('broken', null, ['x.kn5'])
    const cars = await scanAcCars(root)
    expect(cars.map((c) => c.id).sort()).toEqual(['ks_porsche_cayman_gt4_std', 'mod_gt3'])
    const cay = cars.find((c) => c.id.startsWith('ks_'))!
    expect(cay.class).toBe('gt4'); expect(cay.isMod).toBe(false); expect(cay.drivetrain).toBe('RWD'); expect(cay.bhp).toBe(385)
    expect(cars.find((c) => c.id === 'mod_gt3')!.isMod).toBe(true)
  })
  it('scans rF2 vehicles and iRacing cars folders', async () => {
    const root = mkdtempSync(join(tmpdir(), 'apexveh-'))
    mkdirSync(join(root, 'Oreca07', '1.2'), { recursive: true }); writeFileSync(join(root, 'Oreca07', '1.2', 'o.mas'), 'x')
    mkdirSync(join(root, 'empty'), { recursive: true })
    expect((await scanRf2Vehicles('rf2', root)).map((c) => c.id)).toEqual(['Oreca07'])
    const ir = mkdtempSync(join(tmpdir(), 'apexir-'))
    mkdirSync(join(ir, 'mx5 mx52016')); writeFileSync(join(ir, 'mx5 mx52016', 'car.dat'), 'x')
    mkdirSync(join(ir, 'textures'))
    expect((await scanIracingCars(ir)).length).toBe(1)
  })
  it('classifies cars and has built-in rosters', () => {
    expect(classifyCar('Porsche 911 GT3 R')).toBe('gt3')
    expect(classifyCar('BMW M4 GT4')).toBe('gt4')
    expect(classifyCar('Porsche 911 GT3 Cup')).toBe('cup')
    expect(classifyCar('Oreca 07')).toBe('lmp2')
    expect(drivetrainOf('x', ['awd'])).toBe('AWD')
    expect(builtinCars('acc').length).toBeGreaterThan(30)
  })
})

describe('mechanics and setup recommendations', () => {
  it('covers every requested system with symptoms and sim exposure', () => {
    const ids = SYSTEMS.map((s) => s.id)
    for (const id of ['brake-bias', 'brake-pressure', 'brake-ducts', 'engine-map', 'fuel-map', 'traction-control', 'abs', 'differential', 'gearing', 'tyre-pressures', 'tyre-temps', 'camber', 'toe', 'caster', 'springs', 'arb', 'dampers', 'ride-height', 'wing', 'splitter', 'fuel-load']) expect(ids).toContain(id)
    for (const s of SYSTEMS) { expect(s.symptoms.length).toBeGreaterThan(0); expect(Object.keys(s.sims).length).toBeGreaterThan(3); for (const w of s.academy) expect(ALL_WEEKS.some((x) => x.id === w)).toBe(true) }
    expect(systemsForWeek('m8w3').length).toBeGreaterThan(3)
  })
  it('reads track character from the outline (Monza low, Hungaroring high downforce)', () => {
    const find = (re: RegExp) => cards.find((c) => re.test(c.id) && c.outline)!
    const monza = profileFromOutline(OUTLINES[find(/^monza-modern/).outline!])
    expect(downforceDemand({ ...monza, traits: {}, traitNotes: [] })).toBe('low')
    const hun = profileFromOutline(OUTLINES[find(/^hungaroring/).outline!])
    expect(downforceDemand({ ...hun, traits: {}, traitNotes: [] })).toBe('high')
  })
  it('gives exact values only with a citation (ACC tyre pressures) and directions otherwise', () => {
    const card = cards.find((c) => /^spa-grand/.test(c.id))!
    const p = buildProfile({ card, outline: OUTLINES[card.outline!] })
    const acc = recommendSetup({ sim: 'acc', car: { name: 'Porsche 992 GT3 R', class: 'gt3', drivetrain: 'RWD' }, trackName: 'Spa', profile: p })
    const tp = acc.items.find((i) => i.system === 'tyre-pressures')!
    expect(tp.exact!.value).toMatch(/26\.0–27\.0 psi/)
    expect(tp.exact!.citation.url).toBe(CITATIONS.accPressures.url)
    const ac = recommendSetup({ sim: 'ac', car: { name: 'Cayman GT4', class: 'gt4', drivetrain: 'RWD' }, trackName: 'Spa', profile: p })
    for (const i of ac.items) expect(i.exact).toBeUndefined()
    expect(ac.items.find((i) => i.system === 'wing')!.direction).toMatch(/low downforce/i)
    expect(ac.speech).toContain('Cayman GT4')
  })
  it('personalises from telemetry evidence', () => {
    const p = buildProfile({})
    const r = recommendSetup({ sim: 'ac', car: { name: 'GT3', class: 'gt3' }, trackName: 'X', profile: p, personal: { sessions: 2, laps: 12, lockups: 3, wheelspin: 1, gear: 0, carControl: 0, lockCorners: ['T1'], spinCorners: ['T4'], fuelPerLap: 2.4 } })
    expect(r.items.filter((i) => i.personal).map((i) => i.title)).toEqual(expect.arrayContaining(['Your lock-ups', 'Your wheelspin', 'Fuel']))
    expect(r.items[0].priority).toBe(1)
  })
})

describe('legend feedback wording', () => {
  it('does not repeat the corner name', async () => {
    const { findingLine } = await import('../src/shared/legends/feedback')
    const line = findingLine({ corner: 'Graham Hill Bend', title: 'Graham Hill Bend: front lock-ups', advice: 'Graham Hill Bend: lock-up detected on 3 of 4 laps.', evidence: [] } as never)
    expect(line).toBe('Graham Hill Bend: Front lock-ups. Lock-up detected on 3 of 4 laps.')
    expect(line.match(/Graham Hill Bend/g)).toHaveLength(1)
  })
})
