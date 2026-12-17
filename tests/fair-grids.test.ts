// v1.5.2 fair grids: performance index, tight-band selection, ballast/restrictor, player treatment, one-make cups.
// Car data comes from tests/fixtures/ac-cars/laptop-ac-cars.json: a real extract of Liam's installed AC cars
// (ui_car.json + the data files of unpacked cars). Cars built inline are labelled FIXTURE.
import { describe, expect, it } from 'vitest'
import { firstNumber, parseCarData, parsePowerLut, parseUiPower, parseUiSpecs } from '../src/shared/cars/acData'
import { lenientJson } from '../src/main/tracks/scanner'
import {
  BALANCE_CAPS, BALANCE_DEFAULTS, INDEX_FORMULA, RIVAL_NAMES, balanceField, balanceOptionsFrom, ballastCap, buildGrid, buildOneMakeGrid, buildRaceIni, buyCar, buyGarage, careerCarById, checkOneMake, emptyCareer,
  ensureRoster, indexAfter, indexFor, newSeason, oneMakeLaunch, parseIni, rateAll, rosterFor, safeBalance, selectGridModels, specForRound, stageNoteFor, startCareer, STOCK_TRACKS, trimTo,
  type InstalledAcCar, type LaunchSpec
} from '../src/shared/career'
import { realCars, realFixture } from './helpers/realCars'

const roster = (n = 11) => rosterFor(ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, n), '2027-01-01T00:00:00Z'), 'hothatch')
const HOT = ['abarth500', 'abarth500_s1', 'alfa_romeo_giulietta_qv', 'ks_alfa_mito_qv', 'ks_audi_a1s1', 'j8_honda_civic_eg6', 'j8_honda_civic_ek9_type_r_98', 'honda_civic_ep3_track', 'rs_focus_2003', 'pb_escort_rs_92', 'gti_mkv_2005_golf', 'j8_vw_golf_mk1_gti', 'mini_cooper_johnworks_r56', 'ste_golf_8.5r_4real', 'ks_abarth_595ss']

describe('real car data parsing', () => {
  it('reads numbers from display text and converts only real unit changes', () => {
    expect(firstNumber('1,140 kg')).toBe(1140)
    expect(firstNumber('1058kg (curb)')).toBe(1058)
    expect(firstNumber('PUT IT ON THE DYNO')).toBeUndefined()
    expect(parseUiPower('160bhp')).toEqual({ bhp: 160, unit: 'bhp' })
    expect(parseUiPower('482 whp')).toEqual({ bhp: 482, unit: 'whp' })
    expect(parseUiPower('200 kW').bhp).toBeCloseTo(268.2, 1)
    expect(parseUiPower('300 PS').unit).toBe('ps')
    expect(parseUiSpecs({ bhp: '--', weight: '900 kg' })).toEqual({ weightKg: 900 })
  })
  it('power.lut is rpm|torque: peak power = torque × angular speed', () => {
    const p = parsePowerLut('0|0\n3000|200\n6000|180\n7000|150\n')
    expect(p!.rpm).toBe(6000); expect(p!.peakKw).toBeCloseTo((180 * 6000 * 2 * Math.PI) / 60 / 1000, 0)
    expect(parsePowerLut('')).toBeUndefined()
  })
  it('data files: mass, drivetrain, tyre grip, turbo', () => {
    expect(parseCarData({ carIni: '[BASIC]\r\nTOTALMASS=1214\r\n', drivetrainIni: '[TRACTION]\nTYPE=rwd\n', tyresIni: '[FRONT]\nDY_REF=1.22\n[REAR]\nDY_REF=1.30', engineIni: '[TURBO_0]\nMAX_BOOST=0.7' }))
      .toEqual({ massKg: 1214, drivetrain: 'RWD', tyreDy: 1.22, turbo: true })
  })
  it('real Kunos ui_car.json (raw tabs/newlines inside the description) now parses, so its specs are read', () => {
    const abarth = realFixture().cars.find((c) => c.id === 'abarth500')!
    expect(() => JSON.parse(abarth.ui)).toThrow()
    expect((lenientJson(abarth.ui)!.specs as { bhp: string }).bhp).toBe('160bhp')
  })
})

describe('performance index from real installed cars', () => {
  it('formula: 100 × √(bhp/t ÷ 150) × traction × grip', () => {
    expect(INDEX_FORMULA).toMatch(/√/)
    expect(indexFor(150)).toBe(100)
    expect(indexFor(600)).toBe(200)
    expect(indexFor(150, 'AWD')).toBe(102)
    expect(indexFor(150, 'FWD')).toBe(99)
    expect(indexFor(150, 'RWD', 1.5)).toBe(103) // grip clamped to +3%
    expect(indexFor(150, 'RWD', 0.8)).toBe(97)
  })
  it('rates Liam’s cars from ui_car.json (packed) and car.ini/power.lut/tyres.ini (unpacked)', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const ab = r.get('abarth500')!
    expect(ab).toMatchObject({ quality: 'measured', bhp: 160, massKg: 1025, drivetrain: 'FWD' })
    expect(ab.index).toBe(indexFor((160 / 1025) * 1000, 'FWD'))
    expect(ab.sources.power).toBe('ui_car.json bhp')
    const z3 = r.get('bmw_z3')!
    expect(z3.massKg).toBe(1214) // car.ini TOTALMASS wins over ui_car.json 1175 kg
    expect(z3.sources.mass).toMatch(/car\.ini/)
    const lying: InstalledAcCar = { id: 'lie', skins: [], cls: 'road', specs: { ui: { bhp: 150, weightKg: 900 }, data: { massKg: 1200 } } } // FIXTURE
    expect(rateAll([lying]).get('lie')!.flags.some((f) => f.code === 'mass-mismatch')).toBe(true)
    expect(z3.tyreDy).toBe(1.22); expect(z3.drivetrain).toBe('RWD')
  })
  it('upgrade stage: the stage car folder carries its own tuned figures', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    expect(r.get('abarth500_s1')!.bhp).toBe(175)
    expect(r.get('abarth500_s1')!.index!).toBeGreaterThan(r.get('abarth500')!.index!)
    // ui_car.json pwratio of the Step 1 car (6.40 kg/hp) disagrees with its own bhp and weight: ignored, recomputed
    expect(r.get('abarth500_s1')!.flags.some((f) => f.code === 'pw-ratio')).toBe(true)
  })
  it('flags what it can’t trust and never invents a spec', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const whp = r.get('ste_golf_8.5r_4real')!
    expect(whp.quality).toBe('estimate'); expect(whp.flags.some((f) => f.code === 'whp')).toBe(true)
    const mini = r.get('mini_cooper_johnworks_r56')!
    expect(mini.quality).toBe('estimate'); expect(mini.flags.some((f) => f.code === 'light-mass')).toBe(true)
    expect(r.get('ks_abarth_595ss_s2')!.quality).toBe('measured') // vintage: 470 kg is believable
    // text in the bhp field and a turbo car: power.lut has no boost, so it isn't used
    const esc = r.get('ford_escort_rsr_cosworth_ss_evo')!
    expect(esc.quality).toBe('estimate'); expect(esc.bhp).toBeNull()
    expect(esc.flags.map((f) => f.code)).toEqual(expect.arrayContaining(['no-power', 'turbo-lut', 'class-estimate']))
    expect(esc.pw).toBeGreaterThan(0)
  })
  it('a car with nothing readable is unrated and its class has no other data: index null', () => {
    const r = rateAll([{ id: 'ghost', cls: 'kart' }])
    expect(r.get('ghost')).toMatchObject({ index: null, quality: 'unrated' })
  })
  it('estimates are conservative: the class 75th percentile, never below the class median (FIXTURE cars)', () => {
    const mk = (id: string, bhp: string): InstalledAcCar => ({ id, skins: [], cls: 'road', specs: { ui: parseUiSpecs({ bhp, weight: '1000 kg' }) } })
    const r = rateAll([mk('a', '100 bhp'), mk('b', '140 bhp'), mk('c', '180 bhp'), { id: 'unk', skins: [], cls: 'road' }])
    expect(r.get('unk')!.quality).toBe('estimate')
    expect(r.get('unk')!.pw!).toBeGreaterThanOrEqual(r.get('b')!.pw!)
  })
  it('power.lut overrides ui_car.json on a non-turbo car when they disagree by more than 15% (FIXTURE data)', () => {
    const lut = '0|0\n5000|250\n6500|210\n'
    const car: InstalledAcCar = { id: 'na', skins: [], cls: 'road', specs: { ui: { bhp: 400, weightKg: 1100 }, data: parseCarData({ powerLut: lut, carIni: '[BASIC]\nTOTALMASS=1100' }) } }
    const r = rateAll([car]).get('na')!
    expect(r.sources.power).toBe('data/power.lut peak'); expect(r.bhp!).toBeLessThan(300)
    expect(r.flags.some((f) => f.code === 'power-mismatch')).toBe(true)
  })
})

describe('grid selection: tight band, widened only when it must', () => {
  it('±4% around the player’s car; flagged cars are left out of the strict grid', async () => {
    const { installed } = await realCars()
    const ratings = rateAll(installed)
    const sel = selectGridModels({ pool: HOT, playerModel: 'abarth500', ratings, options: BALANCE_DEFAULTS })
    const ref = ratings.get('abarth500')!.index!
    expect(sel.reference).toEqual({ index: ref, source: 'player' })
    for (const m of sel.models) expect(Math.abs(ratings.get(m)!.index! / ref - 1) * 100).toBeLessThanOrEqual(sel.toleranceUsed + 1e-6)
    expect(sel.models).toEqual(expect.arrayContaining(['abarth500', 'ks_alfa_mito_qv', 'j8_honda_civic_eg6']))
    expect(sel.models).not.toContain('ste_golf_8.5r_4real'); expect(sel.models).not.toContain('mini_cooper_johnworks_r56')
    expect(sel.excluded.find((x) => x.id === 'mini_cooper_johnworks_r56')!.reason).toMatch(/estimate/)
    expect(sel.toleranceUsed).toBe(4); expect(sel.widened).toBe(false)
  })
  it('widens (±6, ±8, ±12%) only when fewer than 3 models fit, and says so', async () => {
    const { installed } = await realCars()
    const ratings = rateAll(installed)
    const pool = ['ks_audi_a1s1', 'honda_civic_ep3_track', 'abarth500']
    const sel = selectGridModels({ pool, playerModel: 'ks_audi_a1s1', ratings, options: BALANCE_DEFAULTS })
    expect(sel.widened).toBe(true); expect(sel.toleranceUsed).toBeGreaterThan(4)
    expect(sel.notes.join(' ')).toMatch(/band widened to ±/)
    expect(sel.models.length).toBeGreaterThanOrEqual(2)
  })
  it('a tighter tolerance from Settings is honoured', async () => {
    const { installed } = await realCars()
    const ratings = rateAll(installed)
    const tight = selectGridModels({ pool: HOT, playerModel: 'abarth500', ratings, options: balanceOptionsFrom({ tolerancePct: 2 }) })
    const std = selectGridModels({ pool: HOT, playerModel: 'abarth500', ratings, options: BALANCE_DEFAULTS })
    expect(tight.models.length).toBeLessThanOrEqual(std.models.length)
    expect(tight.toleranceUsed).toBeGreaterThanOrEqual(2)
  })
  it('player car without data: band is the class median; nothing measured: pool unchanged with a note', () => {
    const mk = (id: string, bhp: string): InstalledAcCar => ({ id, skins: [], cls: 'road', specs: { ui: parseUiSpecs({ bhp, weight: '1000 kg' }) } }) // FIXTURE
    const ratings = rateAll([mk('a', '140 bhp'), mk('b', '150 bhp'), mk('c', '152 bhp'), { id: 'me', skins: [], cls: 'road' }])
    const sel = selectGridModels({ pool: ['a', 'b', 'c'], playerModel: 'me', ratings, options: BALANCE_DEFAULTS })
    expect(sel.reference!.source).toBe('class-median')
    const none = selectGridModels({ pool: ['x', 'y'], playerModel: 'x', ratings: new Map(), options: BALANCE_DEFAULTS })
    expect(none.models).toEqual(['x', 'y']); expect(none.notes.join(' ')).toMatch(/isn’t performance-matched/)
  })
  it('switched off in Settings: plain class grid', async () => {
    const { installed } = await realCars()
    const sel = selectGridModels({ pool: HOT, playerModel: 'abarth500', ratings: rateAll(installed), options: balanceOptionsFrom({ enabled: false }) })
    expect(sel.models).toHaveLength(HOT.length)
  })
})

describe('ballast and restrictor', () => {
  it('trims a quicker car to the target within the caps, rounded to 5 kg / 1%', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const fast = r.get('j8_honda_civic_ek9_type_r_98')!, target = r.get('abarth500')!.index!
    const a = trimTo(fast, target, BALANCE_DEFAULTS)
    expect(a.ballastKg).toBeGreaterThan(0); expect(a.restrictorPct).toBeGreaterThan(0)
    expect(a.ballastKg % 5).toBe(0)
    expect(a.ballastKg).toBeLessThanOrEqual(ballastCap(fast.massKg!)); expect(a.restrictorPct).toBeLessThanOrEqual(BALANCE_CAPS.restrictorPct)
    expect(Math.abs(a.indexAfter! / target - 1)).toBeLessThan(0.015)
    expect(a.indexAfter).toBe(indexAfter(fast, a.ballastKg, a.restrictorPct))
  })
  it('never boosts a slower car, and never touches an estimate', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    expect(trimTo(r.get('bmw_z3'), 120, BALANCE_DEFAULTS)).toMatchObject({ ballastKg: 0, restrictorPct: 0 })
    expect(trimTo(r.get('ste_golf_8.5r_4real'), 100, BALANCE_DEFAULTS)).toMatchObject({ ballastKg: 0, restrictorPct: 0, quality: 'estimate' })
    expect(trimTo(undefined, 100, BALANCE_DEFAULTS).ballastKg).toBe(0)
  })
  it('caps hold however large the gap is: ≤ 100 kg and ≤ 8% of mass, ≤ 12% restrictor, remainder shown', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const mini = r.get('pb_escort_tnr_92')! // 158.5 PI
    const a = trimTo(mini, 90, BALANCE_DEFAULTS)
    expect(a.ballastKg).toBe(ballastCap(mini.massKg!)); expect(a.ballastKg).toBeLessThanOrEqual(100)
    expect(a.restrictorPct).toBe(12)
    expect(a.indexAfter!).toBeGreaterThan(90 * 1.05)
  })
  it('ballast-only and restrictor-only options', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const fast = r.get('honda_civic_ep3_track')!, t = 110
    const b = trimTo(fast, t, { ballast: true, restrictor: false })
    const x = trimTo(fast, t, { ballast: false, restrictor: true })
    expect(b.restrictorPct).toBe(0); expect(b.ballastKg).toBeGreaterThan(0)
    expect(x.ballastKg).toBe(0); expect(x.restrictorPct).toBeGreaterThan(0)
    expect(trimTo(fast, t, { ballast: false, restrictor: false })).toMatchObject({ ballastKg: 0, restrictorPct: 0 })
  })
  it('default: the player’s car is the reference and gets nothing; AI above it are trimmed; the spread falls', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const ai = ['ks_alfa_mito_qv', 'j8_honda_civic_ek9_type_r_98', 'pb_escort_rs_92', 'rs_focus_2003'].map((m) => r.get(m))
    const f = balanceField({ player: r.get('abarth500'), ai, options: BALANCE_DEFAULTS })
    expect(f.mode).toBe('anchor-player'); expect(f.player).toMatchObject({ ballastKg: 0, restrictorPct: 0 })
    expect(f.target).toBe(r.get('abarth500')!.index)
    expect(f.ai[0]).toMatchObject({ ballastKg: 0, restrictorPct: 0 }) // Mito is slower: untouched
    expect(f.ai[1].ballastKg + f.ai[1].restrictorPct).toBeGreaterThan(0)
    expect(f.spreadAfterPct!).toBeLessThan(f.spreadBeforePct!)
  })
  it('equalise-all (Settings → Career): everyone including the player is trimmed by the same rule, and it shows', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const f = balanceField({ player: r.get('j8_honda_civic_ek9_type_r_98'), ai: ['abarth500', 'ks_alfa_mito_qv', 'rs_focus_2003'].map((m) => r.get(m)), options: balanceOptionsFrom({ equalisePlayer: true }) })
    expect(f.mode).toBe('equalise-all')
    expect(f.player.ballastKg + f.player.restrictorPct).toBeGreaterThan(0)
    expect(f.notes.join(' ')).toMatch(/Equalise-all is on/)
    expect(f.spreadAfterPct!).toBeLessThan(f.spreadBeforePct!)
  })
  it('balancing off, or both levers off: nothing applied', async () => {
    const { installed } = await realCars()
    const r = rateAll(installed)
    const ai = [r.get('j8_honda_civic_ek9_type_r_98')]
    expect(balanceField({ player: r.get('abarth500'), ai, options: balanceOptionsFrom({ enabled: false }) }).ai[0].ballastKg).toBe(0)
    expect(balanceField({ player: r.get('abarth500'), ai, options: balanceOptionsFrom({ ballast: false, restrictor: false }) }).mode).toBe('off')
  })
  it('options from Settings are clamped', () => {
    expect(balanceOptionsFrom(undefined)).toEqual(BALANCE_DEFAULTS)
    expect(balanceOptionsFrom({ tolerancePct: 99 }).tolerancePct).toBe(12)
    expect(balanceOptionsFrom({ tolerancePct: -3 }).tolerancePct).toBe(4)
  })
})

describe('race.ini', () => {
  const spec = (grid: LaunchSpec['grid'], extra: Partial<LaunchSpec> = {}): LaunchSpec => ({
    tag: { kind: 'weekend', id: 't', label: 't' }, session: 'race', car: { model: 'abarth500', skin: 'red_white' }, track: { folder: 'magione' }, driverName: 'Liam', grid, aiLevel: 90, laps: 5, weather: '3_clear', timeMin: 840, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 1, fixedSetup: false, ...extra
  })
  const e = (m: string, b: number, r: number) => ({ model: m, skin: null, driverName: 'D', aiLevel: 90, aiAggression: 50, rivalId: m, band: 'mid' as const, duplicate: false, ballastKg: b, restrictorPct: r })
  it('writes each car’s BALLAST and RESTRICTOR, within the caps', () => {
    const ini = parseIni(buildRaceIni(spec([e('a', 35, 4), e('b', 500, 90)], { player: { ballastKg: 0, restrictorPct: 0 } })))
    expect(ini.CAR_1).toMatchObject({ BALLAST: '35', RESTRICTOR: '4' })
    expect(ini.CAR_2).toMatchObject({ BALLAST: '100', RESTRICTOR: '12' }) // clamped
    expect(ini.CAR_0).toMatchObject({ BALLAST: '0', RESTRICTOR: '0' })
    expect(safeBalance(40, 5, false, 400).BALLAST).toBe(30) // 8% of a 400 kg car
  })
  it('the player car carries exactly what the briefing says', () => {
    const ini = parseIni(buildRaceIni(spec([e('a', 0, 0)], { player: { ballastKg: 20, restrictorPct: 3 } })))
    expect(ini.CAR_0).toMatchObject({ BALLAST: '20', RESTRICTOR: '3' })
  })
})

describe('buildGrid on real installed cars', () => {
  it('class grid is rated: every AI car is in band, evened with ballast/restrictor, the player is untouched', async () => {
    const { installed } = await realCars()
    const withSkins = installed.map((c) => ({ ...c, skins: ['a', 'b', 'c', 'd'] }))
    const g = buildGrid({ series: 'hothatch', playerModel: 'abarth500', playerSkin: 'a', pool: HOT, installed: withSkins, rivals: roster(), size: 11, suggested: 85, eventId: 'e1' })
    expect(g.entries).toHaveLength(11)
    expect(g.balance!.mode).toBe('anchor-player'); expect(g.balance!.player.applied).toMatchObject({ ballastKg: 0, restrictorPct: 0 })
    const ref = g.balance!.reference!.index
    for (const en of g.entries) { expect(en.indexQuality).toBe('measured'); expect(Math.abs(en.index! / ref - 1) * 100).toBeLessThanOrEqual(g.balance!.toleranceUsed + 1e-6) }
    expect(g.balance!.spreadAfterPct!).toBeLessThanOrEqual(g.balance!.spreadBeforePct!)
    expect(g.balance!.notes.join(' ')).toMatch(/Your car is the reference/)
    expect(g.entries.every((x) => (x.ballastKg ?? 0) <= 100 && (x.restrictorPct ?? 0) <= 12)).toBe(true)
    expect(g.balance!.formula).toBe(INDEX_FORMULA)
  })
  it('team leagues: both team-mates drive the same car, and Liam’s team-mate drives Liam’s car', async () => {
    const { installed } = await realCars()
    const withSkins = installed.map((c) => ({ ...c, skins: ['a', 'b', 'c', 'd', 'e'] }))
    const teamIds = ['tm0', 'tm1', 'tm1', 'tm2', 'tm2', 'tm3', 'tm3', 'tm4', 'tm4', 'tm5', 'tm5']
    const g = buildGrid({ series: 'hothatch', playerModel: 'abarth500', playerSkin: 'a', pool: HOT, installed: withSkins, rivals: roster(), size: 11, suggested: 85, eventId: 'e1', teamIds, playerTeam: 'tm0' })
    expect(g.entries[0].model).toBe('abarth500')
    for (const t of new Set(teamIds)) expect(new Set(g.entries.filter((x) => x.teamId === t).map((x) => x.model)).size).toBe(1)
    expect(g.entries.filter((x) => x.teamId === 'tm0')).toHaveLength(1)
    expect(g.entries[1].ballastKg).toBe(g.entries[2].ballastKg) // same car → same trim
  })
  it('no readable data anywhere: the old class-matched grid, with a note and no ballast', () => {
    const inst: InstalledAcCar[] = [{ id: 'one', skins: ['a', 'b'] }, { id: 'two', skins: ['a'] }] // FIXTURE
    const g = buildGrid({ series: 'hothatch', playerModel: 'one', pool: ['one', 'two'], installed: inst, rivals: roster(), size: 4, suggested: 80, eventId: 'e' })
    expect(g.entries.every((x) => x.ballastKg === 0 && x.restrictorPct === 0)).toBe(true)
    expect(g.balance!.notes.join(' ')).toMatch(/isn’t performance-matched/)
  })
  it('equalise-all puts the player’s trim on the briefing and in race.ini', async () => {
    const { installed } = await realCars()
    const g = buildGrid({ series: 'hothatch', playerModel: 'j8_honda_civic_ek9_type_r_98', pool: ['j8_honda_civic_ek9_type_r_98', 'abarth500', 'ks_alfa_mito_qv', 'rs_focus_2003'], installed: installed.map((c) => ({ ...c, skins: ['a', 'b', 'c', 'd'] })), rivals: roster(), size: 6, suggested: 80, eventId: 'e', balance: balanceOptionsFrom({ equalisePlayer: true, tolerancePct: 8 }) })
    expect(g.balance!.mode).toBe('equalise-all')
    const p = g.balance!.player.applied
    expect(p.ballastKg + p.restrictorPct).toBeGreaterThan(0)
  })
})

describe('one-make cups', () => {
  const e = (b: number, r: number) => ({ model: 'ks_porsche_cayman_gt4_clubsport', skin: null, driverName: 'D', aiLevel: 90, aiAggression: 50, rivalId: 'x', band: 'mid' as const, duplicate: false, ballastKg: b, restrictorPct: r })
  it('identical car, ballast 0 and restrictor 0 for everyone', async () => {
    const { installed } = await realCars()
    const g = buildOneMakeGrid({ series: 'hothatch', playerModel: 'ks_alfa_mito_qv', playerSkin: 'a', installed: installed.map((c) => ({ ...c, skins: ['a', 'b', 'c', 'd', 'e', 'f'] })), rivals: roster(), size: 11, suggested: 85, eventId: 'cup1' })
    expect(new Set(g.entries.map((x) => x.model))).toEqual(new Set(['ks_alfa_mito_qv']))
    expect(g.entries.every((x) => x.ballastKg === 0 && x.restrictorPct === 0)).toBe(true)
    expect(g.balance!.mode).toBe('one-make'); expect(g.duplicated).toBe(false); expect(g.hint).toBeUndefined()
    expect(g.balance!.spreadAfterPct).toBe(0)
  })
  it('the launch guarantee overrides any ballast the entries or the player carry', () => {
    const base: LaunchSpec = { tag: { kind: 'weekend', id: 'c', label: 'c' }, session: 'race', car: { model: 'ks_porsche_cayman_gt4_clubsport' }, track: { folder: 'magione' }, driverName: 'L', grid: [e(30, 5), { ...e(0, 0), model: 'ks_ferrari_488_gt3' }], aiLevel: 90, laps: 5, weather: '3_clear', timeMin: 840, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 1, fixedSetup: false, player: { ballastKg: 20, restrictorPct: 4 } }
    expect(checkOneMake(base).ok).toBe(false)
    expect(checkOneMake(base).problems.length).toBeGreaterThanOrEqual(3)
    const cup = oneMakeLaunch(base)
    expect(checkOneMake(cup)).toEqual({ ok: true, problems: [] })
    const ini = parseIni(buildRaceIni(cup))
    for (const k of ['CAR_0', 'CAR_1', 'CAR_2']) expect(ini[k]).toMatchObject({ BALLAST: '0', RESTRICTOR: '0' })
    expect(ini.CAR_2.MODEL).toBe('ks_porsche_cayman_gt4_clubsport'); expect(ini.RACE.FIXED_SETUP).toBe('1')
    // even if someone forgets oneMakeLaunch but sets the flag, race.ini stays 0/0
    expect(parseIni(buildRaceIni({ ...base, oneMake: true })).CAR_1).toMatchObject({ BALLAST: '0', RESTRICTOR: '0' })
  })
})

describe('career launch wiring', () => {
  function season() {
    let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = buyCar(st, careerCarById('hh-abarth500')!)
    const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
    return newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  }
  it('specForRound uses the index band, writes ballast/restrictor and the player’s (zero) trim', async () => {
    const { installed } = await realCars()
    const st = season(), s = st.seasons[0]
    const withSkins = installed.map((c) => ({ ...c, skins: ['a', 'b', 'c'] }))
    const { spec, grid } = specForRound(st, s, s.rounds[0], 'race', { driverName: 'Liam', installed: withSkins, weathers: ['3_clear'], pool: HOT, model: 'abarth500', skin: 'a' })
    expect(spec.player).toEqual({ ballastKg: 0, restrictorPct: 0 })
    expect(grid.balance!.mode).toBe('anchor-player')
    const ini = parseIni(buildRaceIni(spec))
    expect(grid.entries.map((x, i) => ini[`CAR_${i + 1}`].BALLAST)).toEqual(grid.entries.map((x) => String(x.ballastKg ?? 0)))
    // switching it off in Settings gives the plain class grid with no ballast
    const off = specForRound(st, s, s.rounds[0], 'race', { driverName: 'Liam', installed: withSkins, weathers: ['3_clear'], pool: HOT, model: 'abarth500', skin: 'a', balance: balanceOptionsFrom({ enabled: false }) })
    expect(off.grid.entries.every((x) => !x.ballastKg && !x.restrictorPct)).toBe(true)
  })
  it('stage note: a stage with its own AC car is rated from it; one without says the upgrade isn’t added', () => {
    const st = season()
    const up = { ...st, cars: st.cars.map((c) => ({ ...c, stage: 'stage1' as const })) }
    expect(stageNoteFor(up, up.seasons[0], 'stage1', 'abarth500_s1')).toBeUndefined()
    expect(stageNoteFor(up, up.seasons[0], 'stage1', 'abarth500')).toMatch(/RESTRICTOR 8% and so does every AI car/) // v1.5.5 power ladder
    expect(stageNoteFor(up, up.seasons[0], 'street', 'abarth500')).toBeUndefined()
  })
})
