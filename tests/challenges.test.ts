import { describe, expect, it } from 'vitest'
import {
  ALL_CHALLENGES, GATE_TESTS, STAGES, TIERS, applyPass, challengeById, deriveTarget, evaluateAttempt, recalibrate, recordPace,
  stageStatus, unlockedMonth, validateChallenge, EMPTY_STATE, CLASS_PACE, TIER_FACTOR, LEVEL_FACTOR, carClassOf, xpLevel, liveNumbers,
  type AttemptLap, type Challenge, type ChallengeState, type Attempt
} from '../src/shared/challenges'
import { LEGENDS } from '../src/shared/legends'

const card = (id: string) => LEGENDS.cards.find((c) => c.id === id)!
let n = 0
const lap = (c: Challenge, time: number, p: Partial<AttemptLap> = {}): AttemptLap => ({
  n: ++n, time, valid: true, kind: 'timed', timing: 'official', sim: c.sims[0], car: 'test', carClass: c.car.classes[0], cardId: c.track.card, sessionId: 's', at: '', ...p
})
const def = (id: string) => challengeById(id)!
const tgt = (c: Challenge) => { const d = deriveTarget(c, card(c.track.card), { level: 'semipro' }); return { lap: d.lap, total: d.total } }

describe('schema', () => {
  it('every stage and gate validates', () => {
    for (const c of ALL_CHALLENGES) expect(validateChallenge(c, ALL_CHALLENGES), c.id).toEqual([])
  })
  it('ladder size and ramps', () => {
    expect(STAGES.length).toBeGreaterThanOrEqual(30)
    expect(new Set(STAGES.map((s) => s.tier)).size).toBe(TIERS.length)
    expect(GATE_TESTS.map((g) => g.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    // car speed ramps by tier
    const pace = (t: string) => Math.min(...STAGES.filter((s) => s.tier === t).map((s) => CLASS_PACE[s.car.classes[0]]!))
    expect(pace('rookie')).toBeGreaterThan(pace('bronze')); expect(pace('bronze')).toBeGreaterThan(pace('silver')); expect(pace('silver')).toBeGreaterThan(pace('pro'))
    // weather and distance ramp
    expect(STAGES.filter((s) => s.tier === 'rookie' || s.tier === 'bronze').every((s) => s.weather === 'dry')).toBe(true)
    expect(STAGES.some((s) => s.tier === 'silver' && s.weather === 'changing')).toBe(true)
    expect(STAGES.some((s) => s.tier === 'gold' && s.weather === 'wet')).toBe(true)
    expect(STAGES.some((s) => s.tier === 'silver' && s.endurance?.minDurationMin === 30)).toBe(true)
    expect(STAGES.some((s) => s.endurance?.minDurationMin === 60)).toBe(true)
    expect(STAGES.some((s) => s.track.type === 'nordschleife' && s.tier === 'pro')).toBe(true)
    // wet / changing stages only in sims that publish weather
    for (const s of ALL_CHALLENGES.filter((x) => x.weather === 'wet' || x.weather === 'changing')) expect(s.sims).toEqual(['acc'])
  })
  it('rejects bad definitions', () => {
    const bad = { ...def('b1-monza-gt4'), id: 'Bad Id', sims: ['ams2' as const, 'forza' as const], target: { method: 'record' as const, appliesTo: 'none' as const }, prerequisites: ['nope'] }
    const e = validateChallenge(bad as Challenge, ALL_CHALLENGES)
    expect(e.join('|')).toMatch(/kebab/); expect(e.join('|')).toMatch(/forza does not have/); expect(e.join('|')).toMatch(/must apply to lap or total/); expect(e.join('|')).toMatch(/unknown prerequisite/)
    expect(validateChallenge({ ...def('r3-club-rhythm'), track: { card: 'highlands-short', type: 'flowing' }, target: { method: 'record', appliesTo: 'lap', lapMode: 'best' } } as Challenge).join()).toMatch(/needs a verified record/)
  })
})

describe('target derivation', () => {
  it('record × class factor × tier factor, with the working shown', () => {
    const c = def('b1-monza-gt4')
    const r = card(c.track.card).record!
    const d = deriveTarget(c, card(c.track.card), { level: 'semipro' })
    expect(d.lap).toBeCloseTo(r.seconds * (CLASS_PACE.gt4! / recordPace(r)!.pace) * TIER_FACTOR.bronze, 2)
    expect(d.method).toBe('record')
    expect(d.formula.join(' ')).toMatch(/Wikipedia rev \d+/)
    expect(d.formula.join(' ')).toMatch(/× 1.08 Bronze tier factor/)
  })
  it('a GT3 record needs no class conversion', () => {
    const c = def('g1-bathurst-lap')
    expect(deriveTarget(c, card(c.track.card), { level: 'semipro' }).lap).toBeCloseTo(card(c.track.card).record!.seconds * TIER_FACTOR.gold, 2)
  })
  it('gates scale with the learning level; totals use the documented allowance', () => {
    const g = def('gate-m3')
    const cas = deriveTarget(g, card(g.track.card), { level: 'casual' }).lap!
    const pro = deriveTarget(g, card(g.track.card), { level: 'pro' }).lap!
    expect(cas / pro).toBeCloseTo(LEVEL_FACTOR.casual / LEVEL_FACTOR.pro, 3)
    const t = deriveTarget(def('b2-monza-gt4-ten'), card(def('b2-monza-gt4-ten').track.card), { level: 'semipro' })
    expect(t.lap).toBeNull(); expect(t.total).toBe(Math.round(deriveTarget(def('b1-monza-gt4'), card(def('b1-monza-gt4').track.card), { level: 'semipro' }).lap! * 10 * 1.01))
  })
  it('historic or missing records fall back to the baseline method, never a made-up time', () => {
    const c = { ...def('r3-club-rhythm'), target: { method: 'baseline' as const, appliesTo: 'lap' as const, lapMode: 'best' as const } }
    const none = deriveTarget(c, card(c.track.card), { level: 'semipro' })
    expect(none.lap).toBeNull(); expect(none.method).toBe('pending'); expect(none.formula.join()).toMatch(/baseline/)
    const withB = deriveTarget(c, card(c.track.card), { level: 'semipro', baseline: { best: 70, laps: 5, sessionId: 'x', car: 'mx5' } })
    expect(withB.lap).toBeCloseTo(70 * 0.99, 3); expect(withB.method).toBe('baseline')
  })
  it('baseline calibration eases a record target at most 8%', () => {
    const c = def('b1-monza-gt4'); const rec = deriveTarget(c, card(c.track.card), { level: 'semipro' }).lap!
    const slow = deriveTarget(c, card(c.track.card), { level: 'semipro', baseline: { best: rec * 1.3, laps: 5, sessionId: 'x', car: 'gt4' } })
    expect(slow.lap).toBeCloseTo(rec * 1.08, 2); expect(slow.method).toBe('record+baseline')
    const fast = deriveTarget(c, card(c.track.card), { level: 'semipro', baseline: { best: rec * 0.95, laps: 5, sessionId: 'x', car: 'gt4' } })
    expect(fast.lap).toBeCloseTo(rec, 3)
  })
  it('recalibration never touches a passed stage and logs every change', () => {
    const c = def('b1-monza-gt4'); const d = deriveTarget(c, card(c.track.card), { level: 'semipro' })
    const locked = recalibrate(undefined, d, false, new Date('2026-12-01'))
    const harder = { ...d, lap: d.lap! - 2 }
    expect(recalibrate(locked, harder, true)).toBe(locked)
    const next = recalibrate(locked, harder, false, new Date('2026-12-09'))
    expect(next.lap).toBe(d.lap! - 2)
    expect(next.history[0].reason).toMatch(/^Tightened/)
    expect(recalibrate(next, { ...d, lap: d.lap! + 1 }, false).history[1].reason).toMatch(/^Eased/)
  })
})

describe('attempt validation', () => {
  it('consecutive laps: an invalid lap resets the count', () => {
    const c = def('r1-first-clean'); const t = tgt(c)
    const laps = [lap(c, 60), lap(c, 60), lap(c, 60), lap(c, 61, { valid: false }), lap(c, 60), lap(c, 60), lap(c, 60), lap(c, 60)]
    let ev = evaluateAttempt(c, t, laps)
    expect(ev.status).toBe('running'); expect(ev.run.length).toBe(4); expect(ev.resets).toHaveLength(1); expect(ev.resets[0].reason).toMatch(/Invalid/)
    ev = evaluateAttempt(c, t, [...laps, lap(c, 60)])
    expect(ev.status).toBe('passed'); expect(ev.passedWith).toHaveLength(5)
  })
  it('pit lane and timing-unreliable laps break a run; demo laps never count', () => {
    const c = def('r1-first-clean'); const t = tgt(c)
    const ev = evaluateAttempt(c, t, [lap(c, 60), lap(c, 60), lap(c, 70, { kind: 'in' }), lap(c, 60), lap(c, 60, { timing: 'unreliable' }), lap(c, 60)])
    expect(ev.run.length).toBe(1); expect(ev.resets.map((r) => r.reason).join()).toMatch(/Pit lane.*unreliable/)
    const demo = evaluateAttempt(c, t, Array.from({ length: 6 }, () => lap(c, 60, { demo: true })))
    expect(demo.status).toBe('running'); expect(demo.ignored).toHaveLength(6)
  })
  it('AC track limits: 3+ wheels off is a cut', () => {
    const c = def('r1-first-clean')
    const ev = evaluateAttempt(c, tgt(c), [lap(c, 60), lap(c, 60, { maxWheelsOut: 3 }), lap(c, 60, { maxWheelsOut: 2 })])
    expect(ev.run.length).toBe(1); expect(ev.resets[0].reason).toMatch(/3 wheels off/)
  })
  it('wrong track, car class or sim is ignored, not counted', () => {
    const c = def('b1-monza-gt4'); const t = tgt(c)
    const ev = evaluateAttempt(c, t, [lap(c, 100, { carClass: 'road' }), lap(c, 100, { cardId: 'spa-grand-prix-circuit-2007-present' }), lap(c, 100, { sim: 'iracing' })])
    expect(ev.status).toBe('running'); expect(ev.ignored.map((i) => i.reason).join()).toMatch(/car class.*track.*sim/)
  })
  it('total time limit: 10 laps must fit inside the limit (sliding window)', () => {
    const c = def('b2-monza-gt4-ten'); const t = tgt(c)
    const per = t.total! / 10
    const slow = Array.from({ length: 10 }, () => lap(c, per + 0.5))
    expect(evaluateAttempt(c, t, slow).status).toBe('running')
    const ev = evaluateAttempt(c, t, [...slow, ...Array.from({ length: 10 }, () => lap(c, per - 0.5))])
    expect(ev.status).toBe('passed'); expect(ev.totalUsed!).toBeLessThanOrEqual(t.total!)
    const live = liveNumbers(c, t, evaluateAttempt(c, t, slow.slice(0, 4)), 30)
    expect(live.remainingS).toBeCloseTo(t.total! - 4 * (per + 0.5) - 30, 3); expect(live.paceDelta!).toBeGreaterThan(0)
  })
  it('lap budget turns an endless attempt into a fail', () => {
    const c = def('b2-monza-gt4-ten'); const t = tgt(c)
    const ev = evaluateAttempt(c, t, Array.from({ length: 25 }, (_, i) => lap(c, t.total! / 10, { valid: i % 5 !== 4 })))
    expect(ev.status).toBe('failed')
  })
  it('per-lap "every" and consistency band', () => {
    const c = def('p3-spa-formula-band'); const t = tgt(c)
    const ok = Array.from({ length: 5 }, (_, i) => lap(c, t.lap! - 0.3 + i * 0.05))
    expect(evaluateAttempt(c, t, ok).status).toBe('passed')
    const spread = [t.lap! - 1, t.lap! - 0.1, t.lap! - 0.1, t.lap! - 0.1, t.lap! - 0.1].map((x) => lap(c, x))
    expect(evaluateAttempt(c, t, spread).status).toBe('running')
    const tooSlow = evaluateAttempt(c, t, [lap(c, t.lap! + 0.2)])
    expect(tooSlow.resets[0].reason).toMatch(/Too slow/)
  })
  it('weather: verified in ACC, honour system elsewhere', () => {
    const wet = def('g2-bathurst-wet'); const t = tgt(wet)
    const dryLaps = Array.from({ length: 5 }, () => lap(wet, 130, { conditions: { rainMax: 0, rainMin: 0, wetMax: 0, wetMin: 0, source: 'ACC rainIntensity + trackGripStatus' } }))
    const ev = evaluateAttempt(wet, t, dryLaps)
    expect(ev.status).toBe('running'); expect(ev.weatherVerified).toBe(true); expect(ev.resets[0].reason).toMatch(/Not wet/)
    const wetLaps = Array.from({ length: 5 }, () => lap(wet, 135, { conditions: { rainMax: 0.6, rainMin: 0.4, wetMax: 0.8, wetMin: 0.8, grip: ['wet'], source: 'ACC rainIntensity + trackGripStatus' } }))
    expect(evaluateAttempt(wet, t, wetLaps).status).toBe('passed')
    // AC publishes no weather: a dry stage passes on the honour system and says so
    const r1 = def('r1-first-clean')
    const ac = evaluateAttempt(r1, tgt(r1), Array.from({ length: 5 }, () => lap(r1, 60)))
    expect(ac.status).toBe('passed'); expect(ac.weatherVerified).toBe(false); expect(ac.weatherNote).toMatch(/honour system.*AC/)
    // changing weather must actually change
    const ch = def('s4-barcelona-changing')
    const same = Array.from({ length: 6 }, () => lap(ch, 110, { conditions: { rainMax: 0, rainMin: 0, source: 'ACC' } }))
    expect(evaluateAttempt(ch, tgt(ch), same).status).toBe('running')
    const changing = Array.from({ length: 6 }, (_, i) => lap(ch, 110, { conditions: { rainMax: i * 0.1, rainMin: i * 0.1, source: 'ACC' } }))
    expect(evaluateAttempt(ch, tgt(ch), changing).status).toBe('passed')
  })
  it('endurance: duration, invalid limit, pit rules', () => {
    const c = def('s6-mugello-stint')
    const laps = Array.from({ length: 17 }, () => lap(c, 110))
    expect(evaluateAttempt(c, tgt(c), laps).status).toBe('passed')
    expect(evaluateAttempt(c, tgt(c), laps.slice(0, 10)).status).toBe('running')
    expect(evaluateAttempt(c, tgt(c), [...laps.slice(0, 5), lap(c, 130, { kind: 'in' })]).status).toBe('failed')
    expect(evaluateAttempt(c, tgt(c), [lap(c, 110, { valid: false }), lap(c, 110, { valid: false })]).status).toBe('failed')
    const z = def('g7-zolder-hour')
    const hour = Array.from({ length: 50 }, () => lap(z, 80))
    expect(evaluateAttempt(z, tgt(z), hour).status).toBe('running') // no pit stop yet
    expect(evaluateAttempt(z, tgt(z), [...hour.slice(0, 25), lap(z, 100, { kind: 'in' }), lap(z, 100, { kind: 'out' }), ...hour.slice(25)]).status).toBe('passed')
  })
  it('fuel saving needs calibration laps then less fuel per lap', () => {
    const c = def('s7-hungaroring-fuel'); const t = tgt(c)
    const calib = [lap(c, t.lap! - 1, { fuelUsed: 3.0 }), lap(c, t.lap! - 1, { fuelUsed: 3.0 })]
    const thirsty = evaluateAttempt(c, t, [...calib, lap(c, t.lap! - 1, { fuelUsed: 2.95 })])
    expect(thirsty.resets[0].reason).toMatch(/Fuel 2.95 L/)
    const saver = evaluateAttempt(c, t, [...calib, ...Array.from({ length: 10 }, () => lap(c, t.lap! - 0.5, { fuelUsed: 2.8 }))])
    expect(saver.status).toBe('passed')
  })
})

describe('progression', () => {
  const pass = (st: ChallengeState, id: string): ChallengeState => {
    const c = def(id); const a: Attempt = { id: 'a_' + id, stageId: id, startedAt: '', status: 'running', laps: [], target: tgt(c) }
    return applyPass({ ...st, attempts: [...st.attempts, a] }, c, a, { status: 'passed', run: [], needed: 1, lapsDriven: 1, budget: 10, resets: [], ignored: [], weatherVerified: false, weatherNote: '', checks: [], passedWith: [lap(c, 60)] }).state
  }
  it('stages unlock in order; tiers chain', () => {
    let st = EMPTY_STATE
    expect(stageStatus(def('r1-first-clean'), st)).toBe('unlocked')
    expect(stageStatus(def('r2-national-pace'), st)).toBe('locked')
    st = pass(st, 'r1-first-clean')
    expect(stageStatus(def('r1-first-clean'), st)).toBe('passed')
    expect(stageStatus(def('r2-national-pace'), st)).toBe('unlocked')
    expect(stageStatus(def('b1-monza-gt4'), st)).toBe('locked')
    for (const id of ['r2-national-pace', 'r3-club-rhythm', 'r4-magione-lap', 'r5-national-five', 'r6-monza-ten']) st = pass(st, id)
    expect(stageStatus(def('b1-monza-gt4'), st)).toBe('unlocked')
    expect(st.badges.map((b) => b.id)).toContain('Rookie graduate')
    expect(st.xp).toBe(100 * 5 + 200)
  })
  it('rewards report what was unlocked; fixtures are refused; double passes give nothing', () => {
    const c = def('r1-first-clean')
    const a: Attempt = { id: 'x', stageId: c.id, startedAt: '', status: 'running', laps: [], target: { lap: null, total: null } }
    const ev = { status: 'passed' as const, run: [], needed: 5, lapsDriven: 5, budget: 15, resets: [], ignored: [], weatherVerified: false, weatherNote: '', checks: [], passedWith: [lap(c, 60)] }
    const { state, reward } = applyPass({ ...EMPTY_STATE, attempts: [a] }, c, a, ev)
    expect(reward.xp).toBe(100); expect(reward.unlocked).toContain('National pace')
    expect(applyPass(state, c, a, ev).reward.xp).toBe(0)
    expect(() => applyPass(EMPTY_STATE, c, { ...a, fixture: true }, ev)).toThrow()
  })
  it('programme gates open the next month; grandfathered months stay open', () => {
    let st: ChallengeState = { ...EMPTY_STATE, grandfatheredMonth: 2 }
    expect(unlockedMonth(st)).toBe(2)
    expect(stageStatus(def('gate-m3'), st)).toBe('unlocked')
    expect(stageStatus(def('gate-m4'), st)).toBe('locked')
    st = pass(st, 'gate-m1'); expect(unlockedMonth(st)).toBe(2)
    st = pass(st, 'gate-m3'); expect(unlockedMonth(st)).toBe(4)
    expect(stageStatus(def('gate-m4'), st)).toBe('unlocked')
    expect(unlockedMonth({ ...EMPTY_STATE })).toBe(1)
  })
  it('xp levels and car classes', () => {
    expect(xpLevel(0).level).toBe(1); expect(xpLevel(300).level).toBe(2)
    expect(carClassOf('acc', 'porsche_718_cayman_gt4_mr')).toBe('gt4')
    expect(carClassOf('acc', 'amr_v8_vantage_gt3')).toBe('gt3')
    expect(carClassOf('ac', 'ks_porsche_cayman_gt4_std', [{ key: 'k', sim: 'ac', id: 'ks_porsche_cayman_gt4_std', name: 'Porsche Cayman GT4', class: 'road-sport', source: 'scanned' }])).toBe('road-sport')
  })
})

describe('academy score tie-in', () => {
  it('programme tests add a capped bonus to the academy score', async () => {
    const { computeAcademyScore } = await import('../src/shared/profile/scores')
    const progress = { completedLessons: [], drillResults: [], quizzes: {} } as never
    const start = new Date(Date.now() - 3 * 86400000).toISOString()
    const base = computeAcademyScore(progress, [], start)
    const plus = computeAcademyScore(progress, [], start, new Date(), 2.5)
    expect(plus.testBonus).toBe(2.5)
    expect(plus.score - base.score).toBeGreaterThanOrEqual(2)
    expect(plus.score - base.score).toBeLessThanOrEqual(3)
  })
})
