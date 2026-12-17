// @vitest-environment jsdom
// v1.5.43 Engine & Car Upgrade System: PI & class BoP cap, build philosophies, power vs reliability & wear, mid-season R&D and
// practice calibration. Backwards compatibility with v1.5.42 saves, and AI skill (AI_LEVEL) never moved by any of it.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import fixture from './fixtures/laptop-ac-tracks.json'
import { parseTrackLength } from '../src/shared/tracklib/length'
import { trackKey, type TrackEntry } from '../src/shared/tracklib/library'
import * as E from '../src/shared/career'
import type { CareerState, OwnedCar, CareerCar, Season, SeriesId, GridEntry } from '../src/shared/career'
import { CalibrationCard, EngineHealthCard, PhilosophyCard, PiCapCard, WeekendUpgradeStrip } from '../src/renderer/src/components/career/UpgradeSystem'
import { StatsCard } from '../src/renderer/src/components/career/EngineBay'

const entries: TrackEntry[] = fixture.tracks.map((t) => {
  const len = parseTrackLength(t.length)
  return {
    key: trackKey('ac', t.folder, t.layout ?? undefined), sim: 'ac', name: t.name, folder: t.folder, layout: t.layout ?? undefined, source: t.kunos ? 'scanned' : 'mod',
    isMod: !t.kunos, author: t.author ?? undefined, lengthM: len.m, lengthRaw: len.raw, country: t.country ?? undefined,
    tags: t.tags ?? undefined, description: t.description ?? undefined, pitboxes: parseInt(String(t.pitboxes ?? ''), 10) || undefined,
    aiLine: /^dm_/.test(t.folder) ? undefined : t.folder + '/ai/fast_lane.ai', aliases: []
  } as TrackEntry
})
const pool = E.buildPool(entries)
const installedTracks = pool.filter((t) => t.sim === 'ac' && entries.some((e) => e.key === t.key))
const series = (id: SeriesId) => E.SERIES.find((s) => s.id === id)!
const def = E.careerCarById('hh-abarth500')!
const AT = '2027-02-02T10:00:00Z'
const FULL = { turbo: 3, head: 3, exhaust: 3, block: 3, ancillary: 3, gearbox: 3 } as const

function career(): { st: CareerState; uid: string } {
  let st = E.buyGarage({ ...E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z'), credits: 1_000_000 }, 'workshop')
  st = E.buyCar(st, def)
  const uid = st.cars[0].uid
  st = E.newSeason(st, { series: 'hothatch', car: def, carUid: uid, tier: 1, tracks: E.poolForSeries(series('hothatch'), installedTracks, ['ac'], 'british').tracks, fallback: false, level: 'semipro', startDate: '2027-02-01', region: 'british' })
  return { st, uid }
}
const withCar = (st: CareerState, patch: Partial<OwnedCar>): CareerState => ({ ...st, cars: st.cars.map((c, i) => (i === 0 ? { ...c, ...patch } : c)) })
const launch = (st: CareerState, o: { fixture?: boolean } = {}) => { const s = st.seasons.at(-1)!; return E.specForRound(st, s, s.rounds[0], 'race', { driverName: 'Liam', installed: [], weathers: ['3_clear'], pool: ['abarth500', 'ks_alfa_mito_qv'], model: 'abarth500', skin: null, fixture: o.fixture }) }
const ini = (spec: E.LaunchSpec) => E.parseIni(E.buildRaceIni(spec))
const aiLevels = (spec: E.LaunchSpec) => { const i = ini(spec); return Object.keys(i).filter((k) => /^CAR_[1-9]\d*$/.test(k)).map((k) => Number(i[k].AI_LEVEL)) }
const own0 = () => career().st.cars[0]

describe('Pillar 1: Performance Index and class cap', () => {
  it('stock car: PI = 3.4·Accel + 3.3·Top + 3.3·Handling of its build ratings, cap = strongest stock car + allowance, no BoP', () => {
    const o = own0()
    const s = E.buildStats(o, def)
    const r = E.piReport(o, def, E.allCareerCars())
    expect(r.pi).toBe(Math.round(s.acceleration * 3.4 + s.topSpeed * 3.3 + s.handling * 3.3))
    expect(r.stockPi).toBe(r.pi)
    expect(r.cap).toBe(r.pi + E.PI_UPGRADE_ALLOWANCE)
    expect(r.headroom).toBe(E.PI_UPGRADE_ALLOWANCE)
    expect(r.over).toBe(false)
    expect(r.bop).toEqual({ overPi: 0, ballastKg: 0, restrictorPct: 0 })
  })
  it('deterministic: same build → same PI, whatever the order of the parts object', () => {
    const a = { ...own0(), parts: { turbo: 2, block: 1 } }
    const b = { ...own0(), parts: { block: 1, turbo: 2 } }
    expect(E.carPi(a, def)).toBe(E.carPi(b, def))
    expect(E.carPi(a, def)).toBe(E.carPi(structuredClone(a), def))
  })
  it('each part level adds PI; a full tree is over the cap (upgrades are a trade-off, not runaway power)', () => {
    let prev = E.carPi(own0(), def)
    for (const p of E.ENGINE_PARTS) { const pi = E.carPi({ ...own0(), parts: { [p.id]: 1 } }, def); expect(pi, p.id).toBeGreaterThan(prev - 1) }
    const full = { ...own0(), parts: { ...FULL } }
    const r = E.piReport(full, def, E.allCareerCars())
    expect(r.over).toBe(true)
    expect(r.pi - r.stockPi).toBeGreaterThan(E.PI_UPGRADE_ALLOWANCE)
    prev = r.pi
    expect(r.bop.overPi).toBe(r.pi - r.cap)
  })
  it('BoP steps: 5 kg per started 10 PI over (≤ 60 kg), 1% RESTRICTOR per started 15 PI (≤ 6%); one-make is always 0/0', () => {
    expect(E.bopForPi(500, 500)).toEqual({ overPi: 0, ballastKg: 0, restrictorPct: 0 })
    expect(E.bopForPi(501, 500)).toEqual({ overPi: 1, ballastKg: 5, restrictorPct: 1 })
    expect(E.bopForPi(510, 500)).toEqual({ overPi: 10, ballastKg: 5, restrictorPct: 1 })
    expect(E.bopForPi(511, 500)).toEqual({ overPi: 11, ballastKg: 10, restrictorPct: 1 })
    expect(E.bopForPi(516, 500)).toEqual({ overPi: 16, ballastKg: 10, restrictorPct: 2 })
    expect(E.bopForPi(900, 500)).toEqual({ overPi: 400, ballastKg: 60, restrictorPct: 6 })
    expect(E.bopForPi(900, 500, { oneMake: true })).toMatchObject({ ballastKg: 0, restrictorPct: 0 })
  })
  it('the cap follows the strongest stock car of the same class (series + tier), not other classes', () => {
    const strong = { ...def, id: 'x-strong', specs: { bhp: 300, torqueNm: 400, weightKg: 900, kgPerBhp: 3, topSpeedKmh: 260, accel0to100: 5, raw: { bhp: '300', torque: '400', weight: '900', pwratio: '3' } } } as CareerCar
    const otherClass = { ...strong, id: 'x-gt', series: 'gt4' as SeriesId }
    const base = E.classPiCap(def, 'street', [])
    expect(E.classPiCap(def, 'street', [strong])).toBe(E.stockPi({ stage: 'street' }, strong) + E.PI_UPGRADE_ALLOWANCE)
    expect(E.classPiCap(def, 'street', [strong])).toBeGreaterThan(base)
    expect(E.classPiCap(def, 'street', [otherClass])).toBe(base)
  })
  it('stage upgrades raise the cap with the PI (the field shares the stage), damage and wear never change PI', () => {
    const o = own0()
    const s1 = { ...o, stage: 'stage1' as const }
    expect(E.carPi(s1, def) - E.carPi(o, def)).toBe(E.classPiCap(def, 'stage1') - E.classPiCap(def, 'street'))
    const damaged = { ...o, wear: 90, damage: { zones: { front: 80, rear: 0, left: 0, right: 0, centre: 0 }, updatedAt: AT } } as unknown as OwnedCar
    expect(E.carPi(damaged, def)).toBe(E.carPi(o, def))
  })
})

describe('Pillar 1 in the AC launch: BoP on the player car only, one-make 0/0, AI skill untouched', () => {
  it('an over-cap build gets BALLAST + RESTRICTOR on CAR_0 (and shows it), an in-cap build gets none', () => {
    const { st } = career()
    const stock = launch(st).spec
    expect(stock.upgrade?.bopBallastKg).toBe(0)
    expect(stock.player).toEqual({ ballastKg: 0, restrictorPct: 0 })
    const over = withCar(st, { parts: { ...FULL } })
    const r = E.piReport(over.cars[0], def, E.allCareerCars(over.modList))
    const spec = launch(over).spec
    expect(spec.upgrade).toMatchObject({ pi: r.pi, cap: r.cap, overPi: r.bop.overPi, bopBallastKg: r.bop.ballastKg, bopRestrictorPct: r.bop.restrictorPct })
    expect(spec.player).toEqual({ ballastKg: r.bop.ballastKg, restrictorPct: r.bop.restrictorPct })
    const car0 = ini(spec).CAR_0
    expect(Number(car0.BALLAST)).toBe(r.bop.ballastKg)
    // player RESTRICTOR = BoP combined with the stage spec left after the power-part relief (12% street − 4% relief)
    expect(Number(car0.RESTRICTOR)).toBe(E.combineRestrictor(r.bop.restrictorPct, 12 - E.partsReliefPct(over.cars[0], 12)))
    expect(spec.upgrade!.notes.join(' ')).toMatch(/BoP on your car/)
    expect(aiLevels(spec)).toEqual(aiLevels(stock))
  })
  it('a FIXTURE launch starts clean (no BoP, wear or map), like damage', () => {
    const { st } = career()
    const spec = launch(withCar(st, { parts: { ...FULL }, wear: 90, engineMap: 'eco' }), { fixture: true }).spec
    expect(spec.player).toEqual({ ballastKg: 0, restrictorPct: 0 })
    expect(spec.upgrade?.bopBallastKg).toBe(0)
  })
  it('one-make cups stay 0/0 for everybody even with an over-cap build', () => {
    const { st } = career()
    const spec = E.oneMakeLaunch(launch(withCar(st, { parts: { ...FULL } })).spec)
    const i = ini(spec)
    for (const k of Object.keys(i).filter((x) => /^CAR_\d+$/.test(x))) { expect(Number(i[k].BALLAST), k).toBe(0); expect(Number(i[k].RESTRICTOR), k).toBe(0) }
    expect(E.upgradeLaunchFor(withCar(st, { parts: { ...FULL } }), st.seasons[0], { oneMake: true }).pi!.bop).toMatchObject({ ballastKg: 0, restrictorPct: 0 })
  })
  it('engine map in AC: aggressive takes 1% more RESTRICTOR off the player, eco adds 1%; worn engines lose power', () => {
    const { st } = career()
    const base = Number(ini(launch(st).spec).CAR_0.RESTRICTOR)
    expect(base).toBe(12)
    expect(Number(ini(launch(withCar(st, { engineMap: 'aggressive' })).spec).CAR_0.RESTRICTOR)).toBe(11)
    expect(Number(ini(launch(withCar(st, { engineMap: 'eco' })).spec).CAR_0.RESTRICTOR)).toBe(E.combineRestrictor(1, 12))
    const worn = launch(withCar(st, { wear: 65 })).spec
    expect(worn.upgrade?.wearPenaltyPct).toBe(2)
    expect(worn.player?.restrictorPct).toBe(2)
    expect(aiLevels(worn)).toEqual(aiLevels(launch(st).spec))
  })
})

describe('Pillar 2: build philosophies and the AI field', () => {
  it('reads the philosophy from the installed upgrade mix', () => {
    const o = own0()
    expect(E.buildPhilosophy(o)).toBe('balanced')
    expect(E.buildPhilosophy({ ...o, parts: { turbo: 2, head: 2, exhaust: 1 } })).toBe('power')
    expect(E.buildPhilosophy({ ...o, parts: { block: 3, ancillary: 2 } })).toBe('grip')
    expect(E.buildPhilosophy({ ...o, cooling: 2, engineMap: 'eco' })).toBe('endurance')
    expect(E.buildPhilosophy({ ...o, parts: { turbo: 2, block: 2 } })).toBe('balanced')
    expect(E.buildPhilosophy({ ...o, engineMap: 'aggressive', parts: { turbo: 1 } })).toBe('power')
  })
  it('track-type synergy: power loves GP straights, grip loves street / club / hillclimb, endurance the long GP and rally runs, balanced is neutral', () => {
    expect(E.philosophySynergy('power', 'gp')).toBe('strong'); expect(E.philosophySynergy('power', 'street')).toBe('weak')
    expect(E.philosophySynergy('grip', 'street')).toBe('strong'); expect(E.philosophySynergy('grip', 'club')).toBe('strong')
    expect(E.philosophySynergy('endurance', 'gp')).toBe('strong'); expect(E.philosophySynergy('endurance', 'hillclimb')).toBe('weak')
    for (const t of ['gp', 'club', 'street', 'kart', 'rally', 'hillclimb', 'rallycross'] as const) expect(E.philosophySynergy('balanced', t)).toBe('neutral')
    expect(E.synergyNote('power', 'gp')).toMatch(/suits/)
  })
  it('AI field: complementary philosophies inside the player PI band, never a different AI_LEVEL', () => {
    const { st } = career()
    const s = st.seasons[0]
    const rs = E.ensureRoster(st, 'hothatch', s.rivals.map((r) => r.name))
    const rivals = s.rivals.map((r) => rs.rivalRoster.find((p) => p.series === 'hothatch' && p.name === r.name)!).filter(Boolean)
    const base = { series: 'hothatch' as SeriesId, playerModel: 'abarth500', pool: ['abarth500', 'ks_alfa_mito_qv'], installed: [], rivals, size: rivals.length, suggested: 90, eventId: 'ev1' }
    const plain = E.buildGrid(base)
    const g = E.buildGrid({ ...base, playerPhilosophy: 'power', playerPi: 460, piCap: 450 })
    expect(g.entries.map((e) => e.aiLevel)).toEqual(plain.entries.map((e) => e.aiLevel))
    expect(g.entries.map((e) => e.aiAggression)).toEqual(plain.entries.map((e) => e.aiAggression))
    expect(g.entries[0].philosophy).toBe('grip'); expect(g.entries[1].philosophy).toBe('endurance'); expect(g.entries[2].philosophy).toBe('power')
    expect(new Set(g.entries.map((e) => e.philosophy)).size).toBe(3)
    for (const e of g.entries) { expect(e.pi!).toBeGreaterThanOrEqual(450 - E.AI_PI_BAND.below); expect(e.pi!).toBeLessThanOrEqual(450 + E.AI_PI_BAND.above) }
    // style-matched (away) grids keep the car's lean
    expect(E.aiPhilosophyFor(0, 'topSpeed', 'power', true)).toBe('power')
    expect(E.aiPhilosophyFor(0, 'handling', 'power', true)).toBe('grip')
    expect(E.aiPhilosophyFor(0, 'balanced', 'power', true)).toBe('endurance')
    expect(E.complementaryOrder('grip').slice(0, 2)).toEqual(['power', 'endurance'])
  })
})

describe('Pillar 3: power vs reliability and wear', () => {
  it('thermal load: power parts, stage and aggressive map heat it up, cooling and eco cool it down', () => {
    const o = own0()
    expect(E.thermalLoad(o)).toBe(30)
    expect(E.thermalLoad({ ...o, parts: { turbo: 3, head: 3, exhaust: 3 } })).toBe(66)
    expect(E.thermalLoad({ ...o, engineMap: 'aggressive' })).toBe(48)
    expect(E.thermalLoad({ ...o, engineMap: 'eco' })).toBe(18)
    expect(E.thermalLoad({ ...o, cooling: 3 })).toBe(5)
    expect(E.thermalLoad({ ...o, stage: 'race' })).toBe(40)
    expect(E.thermalBand(30)).toBe('cool'); expect(E.thermalBand(50)).toBe('warm'); expect(E.thermalBand(80)).toBe('hot')
    expect(E.wearPerLap(90)).toBeGreaterThan(E.wearPerLap(30))
  })
  it('wear builds per lap at the thermal rate; FIXTURE sessions add none; reliability falls; power loss from 40%', () => {
    const { st, uid } = career()
    const hot = withCar(st, { parts: { turbo: 3, head: 3, exhaust: 3 }, engineMap: 'aggressive' })
    const laps = Array.from({ length: 20 }, () => ({ valid: true }))
    const after = E.recordEngineRun(hot, uid, 'race', laps, { at: AT })
    const rate = E.wearPerLap(E.thermalLoad(hot.cars[0]))
    expect(after.cars[0].wear).toBeCloseTo(20 * rate, 1)
    expect(E.recordEngineRun(hot, uid, 'race', laps, { fixture: true })).toBe(hot)
    const cool = E.recordEngineRun(withCar(st, { cooling: 3 }), uid, 'race', laps, { at: AT })
    expect(cool.cars[0].wear!).toBeLessThan(after.cars[0].wear!)
    expect(E.reliabilityRating({ ...hot.cars[0], wear: 70 })).toBeLessThan(E.reliabilityRating(hot.cars[0]))
    expect([0, 39.9, 40, 59, 60, 80, 100].map((w) => E.wearRestrictorPct({ wear: w }))).toEqual([0, 0, 1, 1, 2, 3, 3])
    const warned = E.recordEngineRun(withCar(st, { wear: 39 }), uid, 'race', laps, { at: AT })
    expect(warned.news.some((n) => /Engine wear \d+%/.test(n.text))).toBe(true)
  })
  it('rebuilds cost more for high-output builds; rebuild and service restore the engine and are on the ledger', () => {
    const { st, uid } = career()
    expect(E.rebuildCost({ ...own0(), wear: 0 }, def)).toBe(0)
    const stockCost = E.rebuildCost({ ...own0(), wear: 60 }, def)
    const hotCost = E.rebuildCost({ ...own0(), wear: 60, parts: { turbo: 3, head: 3, exhaust: 3 }, engineMap: 'aggressive' }, def)
    expect(hotCost).toBeGreaterThan(stockCost)
    const worn = withCar(st, { wear: 60 })
    const rb = E.rebuildEngine(worn, uid, def, AT)
    expect(rb.cars[0].wear).toBe(0); expect(rb.cars[0].rebuilds).toBe(1)
    expect(rb.credits).toBe(worn.credits - E.rebuildCost(worn.cars[0], def))
    expect(rb.ledger.at(-1)!.kind).toBe('maintenance')
    const sv = E.serviceEngine(worn, uid, def, AT)
    expect(sv.cars[0].wear).toBe(60 - E.SERVICE_WEAR)
    expect(() => E.rebuildEngine(st, uid, def)).toThrow(/fresh/)
  })
  it('cooling package levels 1..3 and engine maps', () => {
    const { st, uid } = career()
    let s = st
    for (let i = 1; i <= 3; i++) { s = E.upgradeCooling(s, uid, def, AT); expect(s.cars[0].cooling).toBe(i) }
    expect(() => E.upgradeCooling(s, uid, def)).toThrow(/top level/)
    expect(E.setEngineMap(st, uid, 'aggressive').cars[0].engineMap).toBe('aggressive')
    expect(() => E.setEngineMap(st, uid, 'nitro' as E.EngineMap)).toThrow()
    // cooling is PI-neutral: a reliability buy, not a power buy
    expect(E.carPi(s.cars[0], def)).toBe(E.carPi(st.cars[0], def))
  })
})

describe('Pillar 4b: practice calibration', () => {
  it('a newly fitted part starts raw (half its new level), practice laps calibrate 12.5% a lap, race laps 5%, invalid laps 0', () => {
    const { st, uid } = career()
    const s = E.upgradeEnginePart(st, uid, def, 'turbo', AT)
    const o = s.cars[0]
    expect(E.partCalibration(o, 'turbo')).toBe(0)
    expect(E.partsGains(o).acceleration).toBe(2)
    expect(E.carPi(o, def)).toBeLessThan(E.carPi({ ...o, calibration: { turbo: 100 } }, def))
    expect(E.practiceLapsToCalibrate(o)).toBe(8)
    const p4 = E.recordEngineRun(s, uid, 'practice', [{ valid: true }, { valid: true }, { valid: true }, { valid: false }, { valid: true }], { at: AT })
    expect(E.partCalibration(p4.cars[0], 'turbo')).toBe(50)
    const r2 = E.recordEngineRun(p4, uid, 'race', [{ valid: true }, { valid: true }], { at: AT })
    expect(E.partCalibration(r2.cars[0], 'turbo')).toBe(60)
    const full = E.recordEngineRun(p4, uid, 'practice', Array.from({ length: 6 }, () => ({ valid: true })), { at: AT })
    expect(E.partCalibration(full.cars[0], 'turbo')).toBe(100)
    expect(E.partsGains(full.cars[0]).acceleration).toBe(4)
    expect(full.news.some((n) => /Calibration complete/.test(n.text))).toBe(true)
  })
  it('dyno calibration: paid fallback that calibrates everything at once (no soft-lock for players who skip practice)', () => {
    const { st, uid } = career()
    const s = E.upgradeEnginePart(E.upgradeEnginePart(st, uid, def, 'turbo', AT), uid, def, 'block', AT)
    const cost = E.dynoCalibrationCost(s.cars[0], def)
    expect(cost).toBeGreaterThan(0)
    const d = E.dynoCalibrate(s, uid, def, AT)
    expect(E.uncalibratedParts(d.cars[0])).toEqual([])
    expect(d.credits).toBe(s.credits - cost)
    expect(() => E.dynoCalibrate(d, uid, def)).toThrow(/already calibrated/)
  })
  it('raw power parts give less RESTRICTOR relief until calibrated', () => {
    const o = { ...own0(), parts: { turbo: 3, head: 3, exhaust: 2 } }
    expect(E.partsReliefPct(o, 12)).toBe(4)
    expect(E.partsReliefPct({ ...o, calibration: { turbo: 0, head: 0, exhaust: 0 } }, 12)).toBe(3)
  })
})

describe('Pillar 4a: mid-season R&D packages', () => {
  it('rounds: ~40% and ~70% of the season; one for short seasons', () => {
    expect(E.rdRounds(14)).toEqual([6, 10]); expect(E.rdRounds(10)).toEqual([4, 7]); expect(E.rdRounds(3)).toEqual([2]); expect(E.rdRounds(1)).toEqual([])
    expect(E.rdPackageRelief(0, 0)).toBe(0); expect(E.rdPackageRelief(45, 0)).toBe(1); expect(E.rdPackageRelief(200, 0)).toBe(1); expect(E.rdPackageRelief(200, 1)).toBe(1); expect(E.rdPackageRelief(200, 2)).toBe(0)
  })
  function settledTo(st: CareerState, n: number, dnf = false): CareerState {
    const s0 = st.seasons[0]
    const pre = { ...st, seasons: [{ ...s0, rounds: s0.rounds.map((r, i) => (i < n - 1 ? { ...r, status: 'done' as const, result: { position: 5, points: 10, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' as const } } : i === n - 1 ? { ...r, status: 'entered' as const } : r)) }] }
    const id = pre.seasons[0].rounds[n - 1].id
    return dnf ? E.settleDnf(pre, id, 'quit', { at: AT }) : E.settleRound(pre, id, { position: 3, incidents: 0, cleanLaps: 0, cleanRun: 0, spreadOk: false, basis: 'ac-result' } as never, def, [], AT)
  }
  it('settling the mid-season round delivers a package sized from the player PI gain; announced in the Paddock Feed and Inbox; AI skill unchanged', () => {
    const { st } = career()
    const n = E.rdRounds(st.seasons[0].rounds.length)[0]
    const up = withCar(st, { parts: { turbo: 2, head: 2, exhaust: 2 } })
    expect(settledTo(up, n - 1).seasons[0].rdPackages ?? []).toEqual([])
    const s = settledTo(up, n)
    const pk = s.seasons[0].rdPackages!
    expect(pk).toHaveLength(1)
    const gain = E.carPi(up.cars[0], def) - E.stockPi(up.cars[0], def)
    expect(pk[0]).toMatchObject({ n: 1, afterRound: n, reliefPct: E.rdPackageRelief(gain, 0), playerPi: E.carPi(up.cars[0], def) })
    expect(pk[0].reliefPct).toBe(1)
    const feed = E.buildFeed(s, 'Liam')
    const post = feed.find((p) => p.id === 'rd-' + s.seasons[0].id + '-1')!
    expect(post.topic).toBe('upgrade'); expect(post.text).toMatch(/MID-SEASON R&D/); expect(post.text).toMatch(/skill is untouched/)
    const mail = E.buildInbox(s)
    const rd = mail.filter((m) => m.id.startsWith('rd:'))
    expect(rd).toHaveLength(1)
    expect(rd[0].subject).toMatch(/Mid-season R&D · package 1/)
    expect(mail.some((m) => m.id.startsWith('news:') && /Mid-season R&D package/.test(m.preview))).toBe(false)
    // the next launch: AI RESTRICTOR opened by the package, AI_LEVEL identical
    const specRd = launch(s).spec, specNo = launch({ ...s, seasons: [{ ...s.seasons[0], rdPackages: [] }] }).spec
    expect(specRd.upgrade?.rdReliefPct).toBe(1)
    expect(aiLevels(specRd)).toEqual(aiLevels(specNo))
  })
  it('a stock car gets an in-band package with no power change; DNF rounds deliver too; no duplicates on later rounds', () => {
    const { st } = career()
    const n = E.rdRounds(st.seasons[0].rounds.length)[0]
    const s = settledTo(st, n, true)
    expect(s.seasons[0].rdPackages).toHaveLength(1)
    expect(s.seasons[0].rdPackages![0].reliefPct).toBe(0)
    expect(E.rdPackageText(s.seasons[0].rdPackages![0])).toMatch(/no power change/)
    const later = settledTo({ ...s, seasons: [{ ...s.seasons[0] }] }, n + 1)
    expect(later.seasons[0].rdPackages).toHaveLength(1)
  })
  it('grid + race.ini: R&D relief opens every AI car by the package %, AI_LEVEL and AI_AGGRESSION unchanged', () => {
    const { st } = career()
    const s = st.seasons[0]
    const rs = E.ensureRoster(st, 'hothatch', s.rivals.map((r) => r.name))
    const rivals = s.rivals.map((r) => rs.rivalRoster.find((p) => p.series === 'hothatch' && p.name === r.name)!).filter(Boolean)
    const base = { series: 'hothatch' as SeriesId, playerModel: 'abarth500', pool: ['abarth500'], installed: [], rivals, size: rivals.length, suggested: 90, eventId: 'ev2' }
    const g0 = E.buildGrid(base), g2 = E.buildGrid({ ...base, rdReliefPct: 2 })
    g2.entries.forEach((e: GridEntry, i: number) => { expect(e.aiLevel).toBe(g0.entries[i].aiLevel); expect(e.aiAggression).toBe(g0.entries[i].aiAggression); expect(e.fieldReliefPct).toBe(2); expect(e.rdReliefPct).toBe(2) })
    const spec = launch(st).spec
    const i0 = ini({ ...spec, grid: g0.entries, stageRestrictorPct: 12 }), i2 = ini({ ...spec, grid: g2.entries, stageRestrictorPct: 12 })
    g2.entries.forEach((_, j) => { const k = 'CAR_' + (j + 1); expect(Number(i2[k].RESTRICTOR)).toBe(10); expect(Number(i0[k].RESTRICTOR)).toBe(12); expect(i2[k].AI_LEVEL).toBe(i0[k].AI_LEVEL) })
    expect(E.buildGrid({ ...base, rdReliefPct: 2, oneMake: true }).entries.every((e) => !e.rdReliefPct)).toBe(true)
  })
})

describe('Backwards compatibility with v1.5.42 saves', () => {
  // a v1.5.42-shaped save: parts but no calibration / wear / engineMap / cooling, and seasons without rdPackages
  function legacy(): CareerState {
    const { st } = career()
    const raw = JSON.parse(JSON.stringify(withCar(st, { parts: { turbo: 2, block: 1 }, paddleShiftConverted: true }))) as Record<string, unknown>
    for (const c of raw.cars as Record<string, unknown>[]) { delete c.calibration; delete c.wear; delete c.engineMap; delete c.cooling; delete c.rebuilds }
    for (const s of raw.seasons as Record<string, unknown>[]) delete s.rdPackages
    return E.migrateCareer(raw)
  }
  it('loads; legacy parts are fully calibrated, the engine is fresh (0% wear), standard map, stock cooling', () => {
    const st = legacy()
    const o = st.cars[0]
    expect(E.overallCalibration(o)).toBe(100)
    expect(E.uncalibratedParts(o)).toEqual([])
    expect(E.engineHealth(o)).toMatchObject({ wear: 0, map: 'standard', cooling: 0, wearRestrictorPct: 0 })
    expect(E.rdReliefPct(st.seasons[0])).toBe(0)
  })
  it('stats, relief and launch numbers are exactly the v1.5.42 formulas for a legacy in-cap build', () => {
    const st = legacy()
    const o = st.cars[0]
    expect(E.partsGains(o)).toEqual({ acceleration: 8, topSpeed: 0, handling: 3 })
    expect(E.partsReliefPct(o, 12)).toBe(1)
    const spec = launch(st).spec
    expect(spec.player).toEqual({ ballastKg: 0, restrictorPct: 0 })
    expect(spec.playerPartsReliefPct).toBe(1)
    expect(Number(ini(spec).CAR_0.RESTRICTOR)).toBe(11)
    expect(E.piReport(o, def, E.allCareerCars(st.modList)).over).toBe(false)
  })
  it('survives a JSON round trip with the new fields, and fieldSetupFor still accepts the v1.5.42 call shape', () => {
    const { st, uid } = career()
    const s = E.recordEngineRun(E.upgradeEnginePart(st, uid, def, 'turbo', AT), uid, 'practice', [{ valid: true }], { at: AT })
    const back = E.migrateCareer(JSON.parse(JSON.stringify(s)))
    expect(back.cars[0].calibration).toEqual(s.cars[0].calibration)
    expect(back.cars[0].wear).toBe(s.cars[0].wear)
    expect(E.fieldSetupFor(st, { region: 'british', carUid: 'nope' }, 12)).toMatchObject({ styleCars: false, playerReliefPct: 0, rdReliefPct: 0, playerPhilosophy: 'balanced' })
  })
})

describe('UI: Engine Bay cards and the Weekend preview', () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
  it('PI card: headroom in cap, warning with the exact BoP when over', () => {
    const inCap = html(createElement(PiCapCard, { r: E.piReport(own0(), def) }))
    expect(inCap).toContain('data-testid="pi-headroom"'); expect(inCap).not.toContain('bop-warning')
    const r = E.piReport({ ...own0(), parts: { ...FULL } }, def)
    const over = html(createElement(PiCapCard, { r }))
    expect(over).toContain('data-testid="bop-warning"')
    expect(over).toContain('+' + r.bop.ballastKg + ' kg BALLAST and +' + r.bop.restrictorPct + '% RESTRICTOR')
    expect(over).toContain('>' + r.pi + '<'); expect(over).toContain('cap ' + r.cap)
    expect(html(createElement(PiCapCard, { r, oneMake: true }))).toContain('One-make cup')
  })
  it('philosophy card: label, score bars, synergy chips with the round track highlighted', () => {
    const o = { ...own0(), parts: { turbo: 2, head: 2 } }
    const out = html(createElement(PhilosophyCard, { philosophy: E.buildPhilosophy(o), scores: E.philosophyScores(o), track: 'gp' }))
    expect(out).toContain('Straight-Line / Power'); expect(out).toContain('data-testid="synergy-note"'); expect(out).toContain('GP · Strong')
  })
  it('health card: thermal, wear, reliability, power-loss warning when worn', () => {
    const h = E.engineHealth({ ...own0(), wear: 62, parts: { turbo: 3 } })
    const out = html(createElement(EngineHealthCard, { h, rebuild: 400, service: 150 }))
    expect(out).toContain('data-testid="thermal-value"'); expect(out).toContain('62%'); expect(out).toContain('Reliability ' + h.reliability); expect(out).toContain('−2% power in AC')
  })
  it('calibration card: per-part progress and the practice / dyno hint', () => {
    const o = { ...own0(), parts: { turbo: 1 }, calibration: { turbo: 25 } }
    const out = html(createElement(CalibrationCard, { own: o, dynoCost: 150 }))
    expect(out).toContain('data-testid="calib-turbo"'); expect(out).toContain('25%'); expect(out).toContain('6 clean practice laps')
  })
  it('Performance card shows the PI chip; Weekend strip shows PI/cap, philosophy synergy, calibration, engine, field R&D', () => {
    expect(html(createElement(StatsCard, { own: own0(), def, gearbox: 'h-pattern' }))).toContain('data-testid="stats-pi"')
    const { st } = career()
    const s: Season = { ...st.seasons[0], rdPackages: [{ n: 1, afterRound: 6, reliefPct: 1, playerPi: 420, at: AT }] }
    const o = { ...st.cars[0], parts: { block: 2, ancillary: 2 }, calibration: { block: 50 }, wear: 12 }
    const out = html(createElement(WeekendUpgradeStrip, { st, own: o, def, season: s, round: s.rounds[0] }))
    for (const id of ['wk-pi', 'wk-philosophy', 'wk-calibration', 'wk-engine', 'wk-rd']) expect(out, id).toContain('data-testid="' + id + '"')
    expect(out).toContain('Grip'); expect(out).toContain('−1% RESTRICTOR'); expect(out).toContain('AI skill unchanged')
  })
})
