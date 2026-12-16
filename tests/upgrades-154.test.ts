// v1.5.4: AI braking caps, persistent damage + sponsor-covered repairs, 250 Cr session pay floor, standings,
// practice breakdown and pit-return auto end.
import { describe, expect, it } from 'vitest'
import {
  AI_AGGRESSION_CAP, SESSION_PAYOUT_MIN, SPONSOR_COVER_BASE, SessionEndMonitor, DamageTracker, aiAggressionCap, allCareerCars, buyCar, buyGarage, careerCarById,
  damageOf, damageRestrictor, emptyCareer, faultsFor, hasDamage, performanceImpact, practiceBreakdown, recordCarDamage, repairCar, repairQuote,
  safeAiAggression, sessionPayout, signSponsor, sponsorRepairCover, startCareer, summarise, tx, zonesFromAc,
  type CareerLap, type CareerState
} from '../src/shared/career'

const lap = (n: number, time: number, valid = true): CareerLap => ({ n, time, valid, timing: 'official', sessionId: 's', car: 'abarth500', sim: 'ac' })
function career(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = buyCar(tx(st, 200000, 'bonus', 'test funds'), allCareerCars()[0])
  return st
}
const Z = (front = 0, rear = 0, left = 0, right = 0, centre = 0) => ({ front, rear, left, right, centre })

describe('AI braking: aggression capped so AI brake progressively (no rear wheels lifting)', () => {
  it('never exceeds the global cap and is lower on roads / light FWD cars', () => {
    expect(safeAiAggression(100)).toBeLessThanOrEqual(AI_AGGRESSION_CAP)
    expect(safeAiAggression(100, { trackType: 'street' })).toBeLessThan(safeAiAggression(100))
    const light = { car: { id: 'abarth500', drivetrain: 'FWD', weightKg: 1000 } as never }
    expect(aiAggressionCap(light).cap).toBeLessThan(AI_AGGRESSION_CAP)
    expect(safeAiAggression(10)).toBe(28) // v1.5.5: mapped into the 25..55 band (floor 25)
  })
})

describe('persistent damage', () => {
  it('records, accumulates across sessions and caps at 100% per zone', () => {
    let st = career()
    const uid = st.cars[0].uid
    st = recordCarDamage(st, uid, Z(40), 'Practice')
    st = recordCarDamage(st, uid, Z(70, 10), 'Race')
    const z = damageOf(st.cars.find((c) => c.uid === uid)!)
    expect(z.front).toBe(100)
    expect(z.rear).toBe(10)
    expect(hasDamage(z)).toBe(true)
  })
  it('maps zones to real faults and performance loss', () => {
    const f = faultsFor(Z(60))
    expect(f.length).toBeGreaterThan(0)
    expect(f.every((x) => x.zone === 'front')).toBe(true)
    const im = performanceImpact(Z(60))
    expect(im.conditionPct).toBeLessThan(100)
    expect(im.coolingPct).toBeGreaterThan(0)
    expect(performanceImpact(Z(0, 0, 50)).pullSide).toBe('left')
    expect(damageRestrictor(Z())).toBe(0)
    expect(damageRestrictor(Z(80, 80))).toBeGreaterThan(0)
  })
  it('tracker keeps the peak from AC carDamage frames', () => {
    const t = new DamageTracker()
    t.push([0.5, 0, 0, 0, 0]); t.push([0, 0, 0, 0, 0])
    expect(t.result()?.front).toBeGreaterThan(0)
    expect(zonesFromAc(null).front).toBe(0)
  })
})

describe('sponsor-covered repairs at checkout', () => {
  it('baseline cover is 50%: the player pays the other half', () => {
    let st = career()
    const uid = st.cars[0].uid
    st = recordCarDamage(st, uid, Z(50, 20), 'Race')
    const own = st.cars.find((c) => c.uid === uid)!
    const def = careerCarById(own.carId)!
    const q = repairQuote(st, own, def)
    expect(SPONSOR_COVER_BASE).toBe(50)
    expect(q.sponsorPct).toBe(50)
    expect(q.sponsorCovered + q.net).toBe(q.total)
    expect(q.net).toBe(q.total - Math.round(q.total / 2))
    const before = st.credits
    const after = repairCar(st, uid, def)
    expect(before - after.credits).toBe(q.net)
    expect(hasDamage(damageOf(after.cars.find((c) => c.uid === uid)!))).toBe(false)
    const cover = after.ledger.find((l) => l.kind === 'sponsor' && /repair cover/i.test(l.label))
    expect(cover?.amount).toBe(q.sponsorCovered)
    expect(after.ledger.find((l) => l.kind === 'repair')?.amount).toBe(-q.total)
  })
  it('scales up with better sponsor deals and reaches 100% (free at checkout)', () => {
    const base = career()
    const a = sponsorRepairCover(base).pct
    const one = sponsorRepairCover({ ...base, sponsors: [{ id: 'brakeline', since: '', met: [] }] }).pct
    const two = sponsorRepairCover({ ...base, sponsors: [{ id: 'brakeline', since: '', met: [] }, { id: 'gridlock', since: '', met: [] }] }).pct
    const best = sponsorRepairCover({ ...base, sponsors: [{ id: 'brakeline', since: '', met: [] }, { id: 'gridlock', since: '', met: [] }], team: 'apexworks' as never, licences: ['novice', 'club', 'national'] as never })
    expect(a).toBe(50)
    expect(one).toBeGreaterThan(a)
    expect(two).toBeGreaterThan(one)
    expect(best.pct).toBe(100)
    let st = { ...base, sponsors: best.pct ? [{ id: 'brakeline', since: '', met: [] }, { id: 'gridlock', since: '', met: [] }] : [], team: 'apexworks' as never, licences: ['novice', 'club', 'national'] as never } as CareerState
    const uid = st.cars[0].uid
    st = recordCarDamage(st, uid, Z(90), 'Race')
    const own = st.cars.find((c) => c.uid === uid)!
    const q = repairQuote(st, own, careerCarById(own.carId)!)
    expect(q.net).toBe(0)
    expect(repairCar(st, uid, careerCarById(own.carId)!).credits).toBe(st.credits)
  })
  it('signSponsor raises the cover', () => {
    const st = career()
    expect(sponsorRepairCover(signSponsor(st, 'kerbside')).pct).toBe(60)
  })
})

describe('session pay floor', () => {
  it('pays at least 250 Cr for any completed session and more for a good one', () => {
    const poor = sessionPayout({ kind: 'practice', laps: [lap(1, 90, false)], finished: true })
    expect(poor.total).toBeGreaterThanOrEqual(SESSION_PAYOUT_MIN)
    expect(SESSION_PAYOUT_MIN).toBe(250)
    const good = sessionPayout({ kind: 'race', laps: Array.from({ length: 8 }, (_, i) => lap(i + 1, 80 + i * 0.01)), ref: 80.5, position: 1, previousBest: 81, finished: true })
    expect(good.total).toBeGreaterThan(poor.total)
  })
})

describe('practice breakdown', () => {
  it('lists good, bad and improvement points from the real laps', () => {
    const res = summarise('practice', [lap(1, 82), lap(2, 81.2), lap(3, 84, false), lap(4, 81.0), lap(5, 81.4)])
    const pb = practiceBreakdown(res, { ref: { lap: 80.5, source: 'baseline', note: 'x' } })
    expect(pb.stats.best).toBe(81)
    expect(pb.stats.invalid).toBe(1)
    expect(pb.headline.length).toBeGreaterThan(0)
    expect(pb.good.length + pb.bad.length).toBeGreaterThan(0)
    expect(pb.improve.length).toBeGreaterThan(0)
  })
})

describe('pit-return auto end', () => {
  const fr = (time: number, lap: number, o: Record<string, unknown> = {}) => ({ sim: 'ac', time, lap, speed: 30, inPit: false, track: 'magione', car: 'abarth500', paused: false, sessionTimeLeft: null, ...o }) as never
  it('a finished race closes on its own, without a pit stop or a quit', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 3 })
    expect(m.push(fr(1, 1, { simStatus: 2 }))).toBeNull()
    expect(m.push(fr(2, 2, { inPit: true, speed: 0, simStatus: 2 }))).toBeNull()
    expect(m.push(fr(10, 2, { inPit: true, speed: 0, simStatus: 2 }))).toBeNull() // pit stop mid-race does not end it
    // last lap done; still racing, so AC must not be closed (that crashes the game)
    expect(m.push(fr(20, 4, { numberOfLaps: 50, simStatus: 2 }))).toBeNull()
    expect(m.push(fr(27, 4, { numberOfLaps: 50, simStatus: 2, speed: 20 }))).toBeNull()
    // the results screen (sim left live) is the close, even if a stale speed is frozen in
    expect(m.push(fr(28, 4, { numberOfLaps: 50, simStatus: 0, speed: 20 }))).toMatch(/race distance/)
  })
  it('the chequered flag finishes the race when the laps are done, not a lap early', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 8 })
    expect(m.push(fr(10, 8, { simStatus: 2, flag: 0 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    // flag while the last lap is still being driven, even if AC pauses: not the finish
    expect(m.push(fr(11, 8, { simStatus: 3, paused: true, flag: 5, lapPct: 0.4 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    // the completing lap is in, then the pause at the flag closes it
    expect(m.push(fr(12, 9, { simStatus: 3, paused: true, flag: 5 }))).toMatch(/race distance/)
    expect(m.state.finished).toBe(true)
  })
  it('a flag on the last lap only closes once AC leaves the live session', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 8 })
    expect(m.push(fr(10, 8, { simStatus: 2, flag: 5, lapPct: 0.5 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    expect(m.push(fr(11, 8, { simStatus: 0, flag: 5, speed: 20 }))).toMatch(/chequered/)
  })
  it('the chequered flag on the last lap does not finish the race while that lap is still being driven', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 8 })
    expect(m.push(fr(10, 8, { simStatus: 2, flag: 5, speed: 40, lapPct: 0.4 }))).toBeNull()
    expect(m.push(fr(40, 8, { simStatus: 2, flag: 5, speed: 40, lapPct: 0.8 }))).toBeNull()
    expect(m.state.finished).toBe(false)
  })
  it('a results screen that stays live still ends the race, so the tray can reopen', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 8 })
    // the line is crossed; AC stays live and the speed is frozen
    expect(m.push(fr(10, 9, { simStatus: 2, flag: 5, speed: 40 }))).toBeNull()
    expect(m.state.finished).toBe(true)
    expect(m.push(fr(16, 9, { simStatus: 2, flag: 5, speed: 40 }))).toBeNull()
    expect(m.push(fr(22, 9, { simStatus: 2, flag: 5, speed: 40 }))).toMatch(/results screen/)
  })
  it('a newer AC page labelled acc, and a layout suffix on the track, still count', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 3, track: 'ks_brands' })
    expect(m.push(fr(1, 1, { sim: 'acc', track: 'ks_brands-gp', simStatus: 2 }))).toBeNull()
    expect(m.push(fr(2, 4, { sim: 'acc', track: 'ks_brands-gp', simStatus: 2, speed: 0 }))).toBeNull()
    expect(m.push(fr(5, 4, { sim: 'acc', track: 'ks_brands-gp', simStatus: 2, speed: 0 }))).toMatch(/stopped/)
  })
  it('a pause before the last lap does not finish the race', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 8 })
    expect(m.push(fr(10, 4, { simStatus: 3, paused: true, flag: 5 }))).toBeNull()
    expect(m.push(fr(12, 4, { simStatus: 3, paused: true }))).toBeNull()
    expect(m.state.finished).toBe(false)
  })
  it('a finished race also closes when the car stops, even off the pit box', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 3 })
    expect(m.push(fr(20, 4, { simStatus: 2 }))).toBeNull()
    expect(m.push(fr(21, 4, { simStatus: 2, speed: 0 }))).toBeNull()
    expect(m.push(fr(24, 4, { simStatus: 2, speed: 0 }))).toMatch(/stopped/)
  })
  it('practice ends when the clock has run out and the player is back in the pits', () => {
    const m = new SessionEndMonitor({ kind: 'practice' })
    m.push(fr(1, 1, { sessionTimeLeft: 600 }))
    m.push(fr(2, 5, { sessionTimeLeft: 0 }))
    m.push(fr(3, 5, { sessionTimeLeft: 0, inPitLane: true, speed: 0 }))
    expect(m.push(fr(6, 5, { sessionTimeLeft: 0, inPitLane: true, speed: 0 }))).toMatch(/time up/)
  })
  it('a 25-minute practice survives a pause and finishes when the clock hits zero', () => {
    const m = new SessionEndMonitor({ kind: 'practice' })
    const full = 25 * 60
    expect(m.push(fr(0, 1, { sessionTimeLeft: full, simStatus: 2, speed: 30 }))).toBeNull()
    // pause with minutes left: not the end
    expect(m.push(fr(120, 2, { sessionTimeLeft: full - 120, simStatus: 3, paused: true, speed: 0 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    // clock is done but the car is still moving: remember the finish, do not close at speed
    expect(m.push(fr(full, 6, { sessionTimeLeft: 0, simStatus: 2, speed: 30 }))).toBeNull()
    expect(m.state.finished).toBe(true)
    expect(m.push(fr(full + 1, 6, { sessionTimeLeft: 0, simStatus: 2, speed: 0 }))).toBeNull()
    expect(m.push(fr(full + 4, 6, { sessionTimeLeft: 0, simStatus: 2, speed: 0 }))).toMatch(/time up/)
  })
  it('a 25-minute qualifying session closes when AC leaves live in the last few seconds', () => {
    const m = new SessionEndMonitor({ kind: 'qualifying' })
    expect(m.push(fr(0, 1, { sessionTimeLeft: 25 * 60, simStatus: 2 }))).toBeNull()
    expect(m.push(fr(1, 4, { sessionTimeLeft: 8, simStatus: 0, speed: 20 }))).toMatch(/time up/)
  })
  it('the pause frame at the end of a 25-minute practice closes the session', () => {
    const m = new SessionEndMonitor({ kind: 'practice' })
    m.push(fr(0, 1, { sessionTimeLeft: 25 * 60, simStatus: 2 }))
    expect(m.push(fr(1, 3, { sessionTimeLeft: 0, simStatus: 3, paused: true, speed: 0 }))).toMatch(/paused after the finish/)
  })
  it('pausing qualifying with time still on the clock does not end it', () => {
    const m = new SessionEndMonitor({ kind: 'qualifying' })
    m.push(fr(0, 1, { sessionTimeLeft: 25 * 60, simStatus: 2 }))
    expect(m.push(fr(1, 2, { sessionTimeLeft: 10 * 60, simStatus: 3, paused: true }))).toBeNull()
    expect(m.state.finished).toBe(false)
  })
  it('leaving the live session early is not a finish', () => {
    const practice = new SessionEndMonitor({ kind: 'practice' })
    practice.push(fr(1, 2, { sessionTimeLeft: 600, simStatus: 2 }))
    expect(practice.push(fr(2, 2, { sessionTimeLeft: 400, simStatus: 0 }))).toBeNull()
    const race = new SessionEndMonitor({ kind: 'race', laps: 10 })
    expect(race.push(fr(1, 2, { numberOfLaps: 10, simStatus: 2 }))).toBeNull()
    expect(race.push(fr(2, 3, { numberOfLaps: 10, simStatus: 0 }))).toBeNull()
  })
  it('the car string AC publishes does not stop the session ending', () => {
    const m = new SessionEndMonitor({ kind: 'practice', track: 'wales_uk', car: 'gsm_renault_clio_197_f1_trackspec' })
    const liam = (time: number, lap: number, o: Record<string, unknown> = {}) => fr(time, lap, { track: 'wales_uk', car: '0', ...o })
    expect(m.push(liam(0, 1, { sessionTimeLeft: 1500, simStatus: 2 }))).toBeNull()
    expect(m.push(liam(1495, 12, { sessionTimeLeft: 1.85, simStatus: 2, speed: 42 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    // "session over", no flag, clock already negative, still moving: remember the finish, do not close
    expect(m.push(liam(1500, 12, { sessionTimeLeft: -3.17, simStatus: 2, speed: 46 }))).toBeNull()
    expect(m.state.finishedReason).toBe('session time up')
    expect(m.push(liam(1590, 12, { sessionTimeLeft: -98, simStatus: 2, speed: 0 }))).toBeNull()
    expect(m.push(liam(1594, 12, { sessionTimeLeft: -102.8, simStatus: 3, paused: true, speed: 0 }))).toMatch(/time up, paused after the finish/)
  })
  it('a clock already past zero is time up, even if the zero frame was missed', () => {
    const m = new SessionEndMonitor({ kind: 'qualifying' })
    m.push(fr(0, 1, { sessionTimeLeft: 5, simStatus: 2 }))
    m.push(fr(9, 1, { sessionTimeLeft: -10, simStatus: 2, speed: 50 }))
    expect(m.state.finished).toBe(true)
  })
  it('quitting with minutes left is not time up, even though AC zeroes the clock on the way out', () => {
    const m = new SessionEndMonitor({ kind: 'practice' })
    m.push(fr(0, 1, { sessionTimeLeft: 1500, simStatus: 2 }))
    m.push(fr(1, 3, { sessionTimeLeft: 400, simStatus: 2 }))
    expect(m.push(fr(2, 1, { sessionTimeLeft: 0, simStatus: 0, speed: 0 }))).toBeNull()
    expect(m.state.finished).toBe(false)
  })
  it('leaving live in the last seconds still ends it when AC zeroes the clock', () => {
    const m = new SessionEndMonitor({ kind: 'practice' })
    m.push(fr(0, 1, { sessionTimeLeft: 1500, simStatus: 2 }))
    m.push(fr(1, 3, { sessionTimeLeft: 6, simStatus: 2 }))
    expect(m.push(fr(2, 1, { sessionTimeLeft: 0, simStatus: 0, speed: 0 }))).toMatch(/time up, sim left live/)
  })
  it('a race ends on the player\'s own laps, not when the rest of the field finishes', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 5, track: 'ks_highlands', car: 'gsm_renault_clio_197_f1_trackspec' })
    const h = (t: number, l: number, o: Record<string, unknown> = {}) => fr(t, l, { track: 'ks_highlands', car: '0', simStatus: 2, ...o })
    expect(m.push(h(1, 5, { speed: 60 }))).toBeNull()
    expect(m.push(h(2, 6, { speed: 60 }))).toBeNull()
    expect(m.state.finished).toBe(true)
    expect(m.push(h(3, 6, { simStatus: 3, paused: true, speed: 40 }))).toMatch(/race distance done \(5\/5 laps\), paused after the finish/)
  })
})
