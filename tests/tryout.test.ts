import { describe, expect, it } from 'vitest'
import {
  AC_STOCK_BASE, CAREER_CARS, STOCK_TRACKS, TRYOUT, TRYOUT_LOCK_MESSAGE, TRYOUT_SPONSOR_TIERS, adaptAiAfterRound, assessTryout, buildRaceIni, buyCar, buyGarage, careerAiLevel,
  careerCarById, completeTryout, emptyCareer, newSeason, parseIni, specForRound, specForTryout, startCareer, startTryout, suggestedAiLevel, regionAiStep, tryoutLapAccepted, tryoutPending,
  type CareerLap, type CareerState
} from '../src/shared/career'
import { buildGrid } from '../src/shared/career/grid'

const lap = (n: number, time: number, valid = true): CareerLap => ({ n, time, valid, timing: 'official', sessionId: 's', car: TRYOUT.model, sim: 'ac' })
const laps = (times: number[], invalid: number[] = []) => times.map((t, i) => lap(i + 1, t, !invalid.includes(i + 1)))
const fresh = () => startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { tryout: true })
const live = (st: CareerState, o: { reassess?: boolean; fixture?: boolean } = {}) => startTryout(st, { id: 'tryout-1', at: '2027-01-04T10:05:00Z', ...o })

describe('try-out picks', () => {
  it('car: the Giulietta QV — stock AC base game and in the career catalogue', () => {
    expect(AC_STOCK_BASE).toContain(TRYOUT.model)
    const c = careerCarById(TRYOUT.carId)!
    expect(c.name).toBe(TRYOUT.carName); expect(c.body).toBe('hatch')
    expect(c.sims.some((m) => m.sim === 'ac' && m.ids.includes(TRYOUT.model) && m.ownership === 'base')).toBe(true)
    // the fastest stock-AC hot hatch in the catalogue (highest tier among AC base-game hatches)
    const stockHatches = CAREER_CARS.filter((x) => x.series === 'hothatch' && x.sims.some((m) => m.sim === 'ac' && m.ownership === 'base'))
    expect(Math.max(...stockHatches.map((x) => x.tier))).toBe(c.tier)
  })
  it('circuit: Magione, a stock AC track with a single layout', () => {
    expect(TRYOUT.track).toBe(STOCK_TRACKS.find((t) => t.folder === 'magione'))
    expect(TRYOUT.track.layout).toBeUndefined(); expect(TRYOUT.track.origin).toBe('stock')
  })
  it('launches as a solo 5-lap race so Assetto Corsa ends the session (no AI, not a timed hotlap)', () => {
    const spec = specForTryout({ id: 'tryout-1', driverName: 'Liam', weathers: ['3_clear'], skin: 'rosso' })
    const ini = parseIni(buildRaceIni(spec))
    expect(ini.RACE).toMatchObject({ TRACK: 'magione', MODEL: TRYOUT.model, CARS: '1', RACE_LAPS: String(TRYOUT.laps) })
    expect(ini.SESSION_0).toMatchObject({ NAME: 'Race', TYPE: '3', LAPS: String(TRYOUT.laps), DURATION_MINUTES: '0', SPAWN_SET: 'START' })
    expect(ini.SESSION_0.LAPS).not.toBe('0')
    expect(ini.APEX_CAREER).toMatchObject({ TAG_KIND: 'tryout', TAG_ID: 'tryout-1' })
    const bench = specForTryout({ id: 'b', driverName: 'L', weathers: ['3_clear'], skin: null, bench: true })
    expect(bench.tag.kind).toBe('bench')
    expect(parseIni(buildRaceIni(bench)).SESSION_0).toMatchObject({ TYPE: '3', LAPS: String(TRYOUT.laps), DURATION_MINUTES: '0' })
    expect(() => specForTryout({ id: 'x', driverName: 'L', weathers: [], skin: null })).toThrow(/weather/)
  })
})

describe('try-out gating', () => {
  it('a new career cannot buy a garage or a car until the try-out is done', () => {
    const st = fresh()
    expect(tryoutPending(st)).toBe(true)
    expect(() => buyGarage(st, 'lockup')).toThrow(TRYOUT_LOCK_MESSAGE)
    expect(() => buyCar(st, careerCarById('hh-abarth500')!)).toThrow(TRYOUT_LOCK_MESSAGE)
    const done = completeTryout(live(st), laps([95, 95.2, 94.9, 95.1, 95])).state
    expect(tryoutPending(done)).toBe(false)
    expect(() => buyCar(buyGarage(done, 'lockup'), careerCarById('hh-abarth500')!)).not.toThrow()
  })
  it('a live attempt still gates; a failed attempt (under 5 laps) gates and can be retried', () => {
    const st = live(fresh())
    expect(tryoutPending(st)).toBe(true)
    const r = completeTryout(st, laps([95, 96, 95]))
    expect(r.ok).toBe(false); expect(r.message).toMatch(/Only 3 of 5/)
    expect(r.state.tryout).toMatchObject({ status: 'required', attempts: 1, live: null })
    expect(tryoutPending(r.state)).toBe(true)
    const again = completeTryout(live(r.state), laps([95, 96, 95, 95.5, 95.2]))
    expect(again.ok).toBe(true); expect(again.state.tryout!.attempts).toBe(2)
  })
  it('careers from before the try-out, or that own cars, are never gated', () => {
    const old = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    expect(old.tryout).toBeUndefined(); expect(tryoutPending(old)).toBe(false)
    const owner = buyCar(buyGarage(old, 'lockup'), careerCarById('hh-abarth500')!)
    expect(tryoutPending({ ...owner, tryout: { status: 'required', attempts: 0, live: null, result: null, lastFail: null } })).toBe(false)
  })
  it('only real AC laps in the Giulietta QV at Magione count', () => {
    const base = { sim: 'ac' as const, car: TRYOUT.model, track: 'magione', timing: 'official' as const, kind: 'timed' }
    expect(tryoutLapAccepted(base).ok).toBe(true)
    expect(tryoutLapAccepted({ ...base, demo: true }).ok).toBe(false)
    expect(tryoutLapAccepted({ ...base, car: 'abarth500' }).ok).toBe(false)
    expect(tryoutLapAccepted({ ...base, car: 'alfa_romeo_giulietta_qv_le' }).ok).toBe(false)
    expect(tryoutLapAccepted({ ...base, track: 'ks_vallelunga' }).ok).toBe(false)
    expect(tryoutLapAccepted({ ...base, kind: 'out' }).ok).toBe(false)
    expect(tryoutLapAccepted({ ...base, timing: 'unreliable' }).ok).toBe(false)
    expect(tryoutLapAccepted({ ...base, sim: 'ams2' }).ok).toBe(false)
  })
})

describe('difficulty mapping', () => {
  it('pace at the fast reference ≈ AI 98; each 1% slower = 2 points; consistency and cuts adjust; bounded 70–100', () => {
    const ref = TRYOUT.ref.fast
    const a = assessTryout(laps([ref, ref + 0.2, ref + 0.1, ref + 0.3, ref + 0.2]))
    expect(a.ok && a.result.level).toBe(99) // ratio ≈1.0006 → 97.9, spread < 0.5 s → +1
    const slow = assessTryout(laps([ref * 1.05, ref * 1.05 + 0.4, ref * 1.05 + 0.8, ref * 1.05 + 1.2, ref * 1.05 + 0.4]))
    expect(slow.ok && slow.result.level).toBe(89) // best 97.464, avg 98.024 → point 97.632 = 1.0518 → 87.64; spread 0.41 s → +1 → 88.6
  })
  it('the level and aggression come from the formula (checked by hand)', () => {
    const r = assessTryout(laps([100, 101, 102, 101, 100], [3]))
    if (!r.ok) throw new Error('should pass')
    // valid laps 100,101,101,100 → best 100, avg 100.5, spread 0.5; point 100.15; ratio 1.07894 → raw 82.21
    expect(r.result.best).toBe(100); expect(r.result.avg).toBeCloseTo(100.5, 6); expect(r.result.spread).toBeCloseTo(0.5, 6)
    expect(r.result.invalid).toBe(1)
    expect(r.result.level).toBe(81) // 82.21 + 0 (spread 0.5 → 0) − 1 (one cut) = 81.2
    expect(r.result.aggression).toBe(Math.round(10 + (81 - 70) + 5 - 5)) // 21
    expect(r.result.band).toBe('developing')
    expect(r.result.reasons.join(' ')).toMatch(/107%/)
  })
  it('very slow or very fast stays inside AC’s 70–100', () => {
    const s = assessTryout(laps([140, 141, 139, 140, 142]))
    const f = assessTryout(laps([85, 85, 85, 85, 85]))
    expect(s.ok && s.result.level).toBe(70); expect(f.ok && f.result.level).toBe(100)
  })
  it('sponsor tiers: better result, better offer; signing bonus paid once through the ledger', () => {
    const tiers = Object.values(TRYOUT_SPONSOR_TIERS)
    expect(tiers.map((t) => t.bonus)).toEqual([2500, 1500, 750, 0])
    const st = live(fresh())
    const r = completeTryout(st, laps([93, 93.1, 93.2, 93, 93.1]))
    expect(r.state.tryout!.result!.band).toBe('elite')
    expect(r.state.sponsors.map((s) => s.id)).toEqual(['gridlock'])
    expect(r.state.credits).toBe(st.credits + 2500)
    expect(r.state.ledger.at(-1)).toMatchObject({ kind: 'sponsor', amount: 2500 })
    expect(r.state.aiProfile).toMatchObject({ level: r.state.tryout!.result!.level, base: r.state.tryout!.result!.level, source: 'tryout' })
  })
  it('a FIXTURE attempt pays and signs nothing; a re-assessment only updates the AI', () => {
    const fx = completeTryout(live(fresh(), { fixture: true }), laps([93, 93, 93, 93, 93])).state
    expect(fx.sponsors).toEqual([]); expect(fx.tryout!.result!.fixture).toBe(true)
    const signed = completeTryout(live(fresh()), laps([97, 97, 97, 97, 97])).state
    const re = completeTryout(live(signed, { reassess: true }), laps([93, 93, 93, 93, 93])).state
    expect(re.sponsors).toEqual(signed.sponsors); expect(re.credits).toBe(signed.credits)
    expect(re.aiProfile!.level).toBeGreaterThan(signed.aiProfile!.level)
    // an older career that owns cars: starting the try-out counts as a re-assessment
    const owner = buyCar(buyGarage(startCareer(emptyCareer()), 'lockup'), careerCarById('hh-abarth500')!)
    expect(startTryout(owner, { id: 'x' }).tryout!.live!.reassess).toBe(true)
  })
})

describe('later races use and adapt the AI level', () => {
  function seasonWith(level: number, aggression = 30) {
    let st: CareerState = completeTryout(live(fresh()), laps([95, 95, 95, 95, 95])).state
    st = { ...st, aiProfile: { level, aggression, base: level, source: 'tryout', updatedAt: '', history: [] } }
    st = buyCar(buyGarage(st, 'lockup'), careerCarById('hh-abarth500')!)
    st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
    return st
  }
  it('specForRound uses the class pace level, not tier or region stacked on the try-out', () => {
    const st = seasonWith(80)
    expect(careerAiLevel(st, 1)).toBe(80); expect(careerAiLevel(st, 3, 'stage2')).toBe(80)
    expect(careerAiLevel(st, 4, 'street', 'international')).toBe(80)
    expect(careerAiLevel({ aiProfile: undefined }, 2)).toBe(suggestedAiLevel(2))
    const s = st.seasons[0]
    const { spec, grid } = specForRound(st, s, s.rounds[0], 'race', { driverName: 'L', installed: [], weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null })
    const lvl = careerAiLevel(st, s.tier, 'street', s.region, s.series)
    expect(spec.aiLevel).toBe(lvl)
    expect(regionAiStep(s.region)).toBe(0)
    const mean = grid.entries.reduce((a, e) => a + e.aiLevel, 0) / grid.entries.length
    expect(Math.abs(mean - lvl)).toBeLessThan(6)
    expect(Math.max(...grid.entries.map((e) => e.aiLevel))).toBeLessThanOrEqual(lvl + 2)
  })
  it('aggression offset moves every rival from their own aggression, clamped 0–100', () => {
    const st = seasonWith(80, 50)
    const rivals = st.rivalRoster.filter((p) => p.series === 'hothatch')
    const g0 = buildGrid({ series: 'hothatch', playerModel: 'abarth500', pool: ['abarth500'], installed: [], rivals, size: 5, suggested: 80, eventId: 'e' })
    const g1 = buildGrid({ series: 'hothatch', playerModel: 'abarth500', pool: ['abarth500'], installed: [], rivals, size: 5, suggested: 80, eventId: 'e', aggressionOffset: 20 })
    // v1.5.4: the offset moves the rival's own (raw) aggression; the value written to race.ini is then braking-capped
    g1.entries.forEach((e, i) => { expect(e.aiAggressionRaw).toBe(Math.min(100, (g0.entries[i].aiAggressionRaw ?? g0.entries[i].aiAggression) + 20)); expect(e.aiAggression).toBeLessThanOrEqual(e.aiAggressionRaw!) })
  })
  it('adapts from real AC results only: a win can rise by 1, a top-5 finish does not, fixtures do not', () => {
    let st = seasonWith(85)
    const s = st.seasons[0]
    const field = s.rivals.length + 1
    const settle = (x: CareerState, i: number, position: number, extra: object = {}) => ({ ...x, seasons: x.seasons.map((se) => ({ ...se, rounds: se.rounds.map((r, j) => (j === i ? { ...r, status: 'done' as const, result: { position, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' as const, ...extra } } : r)) })) })
    st = adaptAiAfterRound(settle(st, 0, 1), s.rounds[0].id)
    expect(st.aiProfile!.level).toBe(86)
    expect(adaptAiAfterRound(st, s.rounds[0].id)).toBe(st) // once per round
    const top5 = Math.min(5, field - 1)
    st = adaptAiAfterRound(settle(st, 1, top5), s.rounds[1].id)
    expect(st.aiProfile!.level).toBe(86) // still racing the leaders: do not make them faster
    const fixture = adaptAiAfterRound(settle(st, 2, 1, { fixture: true }), s.rounds[2].id)
    expect(fixture.aiProfile!.level).toBe(86)
    const pace = adaptAiAfterRound(settle(st, 2, 1, { basis: 'pace-target' }), s.rounds[2].id)
    expect(pace.aiProfile!.level).toBe(86)
    let up: CareerState = { ...st, aiProfile: { ...st.aiProfile!, level: 92, base: 85, classes: undefined } }
    up = adaptAiAfterRound(settle(up, 3, 1), s.rounds[3].id)
    expect(up.aiProfile!.level).toBeLessThanOrEqual(85 + 3 + 1) // try-out band, then at most the small win step
    expect(up.aiProfile!.level).toBeLessThan(92)
  })
})
