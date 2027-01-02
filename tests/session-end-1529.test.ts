import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import { APP_VERSION } from '../src/shared/appVersion'
import { applyLapsIni, finishOrder, parseRaceOut } from '../src/shared/career/acLaunch'
import { STOCK_TRACKS, buyCar, buyGarage, careerCarById, emptyCareer, estimateEmptyRaceTimes, newSeason, pointsForPlace, standingsFromAc, startCareer } from '../src/shared/career'
import { JUMP_CLEAR, JUMP_HELD, JumpStartWatch, PIT_HOLD_S, SessionEndMonitor, blindCompleted, manualEndIsDnf, sessionFrameLog, type EndFrame } from '../src/shared/career/sessionEnd'

const fr = (time: number, lap: number, o: Partial<EndFrame> = {}): EndFrame => ({ sim: 'ac', time, lap, speed: 30, inPit: false, track: 'magione', car: 'abarth500', paused: false, ...o })

describe('1.5.29 session end', () => {
  it('closes only after the car has been stopped in the pit lane for 2 seconds', () => {
    expect(PIT_HOLD_S).toBe(2)
    const m = new SessionEndMonitor({ kind: 'race', laps: 5 })
    expect(m.push(fr(1, 6, { simStatus: 2, speed: 40 }))).toBeNull()
    expect(m.state.finished).toBe(true)
    expect(m.push(fr(2, 6, { simStatus: 3, paused: true, speed: 40 }))).toBeNull()
    expect(m.push(fr(3, 6, { simStatus: 2, speed: 0 }))).toBeNull()
    expect(m.state.ended).toBe(false)
    expect(m.push(fr(10, 6, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(m.push(fr(11.9, 6, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(m.push(fr(12, 6, { simStatus: 2, inPitLane: true, speed: 0 }))).toMatch(/stopped in the pit lane/)
  })

  it('a pause at speed after the finish does not close Assetto Corsa', () => {
    const m = new SessionEndMonitor({ kind: 'practice' })
    m.push(fr(0, 1, { sessionTimeLeft: 25 * 60, simStatus: 2 }))
    expect(m.push(fr(1, 4, { sessionTimeLeft: 0, simStatus: 2, speed: 35 }))).toBeNull()
    expect(m.state.finished).toBe(true)
    expect(m.push(fr(2, 4, { sessionTimeLeft: 0, simStatus: 3, paused: true, speed: 35, inPitLane: true }))).toBeNull()
    expect(m.state.ended).toBe(false)
  })

  it('the pit-lane hold resets when the car moves again', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 3 })
    expect(m.push(fr(1, 4, { simStatus: 2 }))).toBeNull()
    expect(m.push(fr(10, 4, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(m.push(fr(11, 4, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(m.push(fr(12, 4, { simStatus: 2, inPitLane: true, speed: 20 }))).toBeNull()
    expect(m.drainChanges()).toContain('pit-lane hold reset')
    expect(m.push(fr(13, 4, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    // 14.5 would be enough if the timer had kept running from t=10
    expect(m.push(fr(14.5, 4, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(m.state.ended).toBe(false)
    expect(m.push(fr(15, 4, { simStatus: 2, inPitLane: true, speed: 0 }))).toMatch(/pit lane/)
  })

  it('crossing the line under the chequered flag finishes a lapped race', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 8 })
    expect(m.push(fr(1, 3, { simStatus: 2, flag: 0, numberOfLaps: 8, speed: 50 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    // flag comes out while this lap is still being driven
    expect(m.push(fr(2, 3, { simStatus: 2, flag: 5, lapPct: 0.4, speed: 50 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    // the line, under the flag, short of the lap count
    expect(m.push(fr(3, 4, { simStatus: 2, flag: 5, speed: 48 }))).toBeNull()
    expect(m.state.finishedReason).toBe('chequered flag')
    expect(m.state.ended).toBe(false)
    expect(m.waiting()).toMatch(/still moving/)
    expect(m.push(fr(4, 4, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(m.push(fr(6, 4, { simStatus: 2, inPitLane: true, speed: 0 }))).toMatch(/chequered flag, stopped in the pit lane/)
  })

  it('a lap completed on the first chequered frame finishes a lapped race', () => {
    const m = new SessionEndMonitor({ kind: 'race', laps: 8 })
    expect(m.push(fr(1, 3, { simStatus: 2, flag: 0, speed: 50 }))).toBeNull()
    expect(m.state.finished).toBe(false)
    expect(m.push(fr(2, 4, { simStatus: 2, flag: 5, speed: 48 }))).toBeNull()
    expect(m.state.finishedReason).toBe('chequered flag')
    expect(m.state.ended).toBe(false)
  })

  it('manual End after the clock or the flag is a finish, and before that it is a DNF', () => {
    expect(manualEndIsDnf('practice', {})).toBe(true)
    expect(manualEndIsDnf('qualifying', {})).toBe(true)
    expect(manualEndIsDnf('practice', { completed: 'session time up' })).toBe(false)
    expect(manualEndIsDnf('qualifying', { completed: 'session time up' })).toBe(false)
    expect(manualEndIsDnf('race', { hardcore: true, laps: 3, target: 8 })).toBe(true)
    expect(manualEndIsDnf('race', { hardcore: true, laps: 3, target: 8, completed: 'chequered flag' })).toBe(false)
    expect(manualEndIsDnf('practice', { fixture: true })).toBe(false)
  })

  it('a result file with no live clock is not a practice or qualifying finish', () => {
    const timed = { ok: true, playerLaps: [{ n: 1 }, { n: 2 }, { n: 3 }], position: null, lapsCount: 0 }
    expect(blindCompleted('practice', timed, { frames: 0, sharedMemory: false })).toBeNull()
    expect(blindCompleted('qualifying', timed, { frames: 0, sharedMemory: true })).toBeNull()
    expect(blindCompleted('practice', timed, { frames: 40, sharedMemory: false })).toBeNull()
    const lapped = { ok: true, lapsCount: 8, playerLaps: [{ n: 1 }, { n: 2 }, { n: 3 }], position: 12, drivers: [{ lapsDone: 3 }, { lapsDone: 8 }] }
    expect(blindCompleted('race', lapped, { frames: 0, sharedMemory: false })).toMatch(/chequered flag/)
    const quit = { ok: true, lapsCount: 8, playerLaps: [{ n: 1 }], position: null, drivers: [{ lapsDone: 1 }] }
    expect(blindCompleted('race', quit, { frames: 0, sharedMemory: false })).toBeNull()
    expect(blindCompleted('race', { ok: true, lapsCount: 5, playerLaps: [1, 2, 3, 4, 5], position: 1 }, { frames: 0, sharedMemory: false })).toMatch(/from the result file/)
  })

  it('a refuel stop longer than 2 seconds does not finish or close a session that is still running', () => {
    const pit = (time: number, lap: number, extra: Partial<EndFrame> = {}) => fr(time, lap, { simStatus: 2, inPit: true, inPitLane: true, speed: 0, ...extra })
    const practice = new SessionEndMonitor({ kind: 'practice' })
    practice.push(fr(0, 1, { sessionTimeLeft: 25 * 60, simStatus: 2, speed: 30 }))
    expect(practice.push(pit(10, 2, { sessionTimeLeft: 20 * 60 }))).toBeNull()
    expect(practice.push(pit(40, 2, { sessionTimeLeft: 19 * 60 }))).toBeNull()
    expect(practice.state.finished).toBe(false)
    expect(practice.state.ended).toBe(false)
    const quali = new SessionEndMonitor({ kind: 'qualifying' })
    quali.push(fr(0, 1, { sessionTimeLeft: 25 * 60, simStatus: 2 }))
    expect(quali.push(fr(5, 2, { sessionTimeLeft: 18 * 60, simStatus: 3, paused: true, inPitLane: true, speed: 0 }))).toBeNull()
    expect(quali.push(fr(20, 2, { sessionTimeLeft: 17 * 60, simStatus: 3, paused: true, inPitLane: true, speed: 0 }))).toBeNull()
    expect(quali.state.finished).toBe(false)
    expect(quali.state.ended).toBe(false)
    const race = new SessionEndMonitor({ kind: 'race', laps: 12 })
    expect(race.push(fr(1, 4, { simStatus: 2, speed: 40 }))).toBeNull()
    expect(race.push(pit(2, 4))).toBeNull()
    expect(race.push(pit(30, 4))).toBeNull()
    expect(race.state.finished).toBe(false)
    expect(race.state.ended).toBe(false)
  })

  it('two seconds in the pit lane after the clock or the laps closes, and not before', () => {
    const practice = new SessionEndMonitor({ kind: 'practice' })
    practice.push(fr(0, 1, { sessionTimeLeft: 25 * 60, simStatus: 2, speed: 30 }))
    expect(practice.push(fr(100, 6, { sessionTimeLeft: 0, simStatus: 2, speed: 20 }))).toBeNull()
    expect(practice.state.finished).toBe(true)
    expect(practice.push(fr(101, 6, { sessionTimeLeft: 0, simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(practice.push(fr(103, 6, { sessionTimeLeft: 0, simStatus: 2, inPitLane: true, speed: 0 }))).toMatch(/time up, stopped in the pit lane/)
    const race = new SessionEndMonitor({ kind: 'race', laps: 6 })
    expect(race.push(fr(1, 6, { simStatus: 2, speed: 40 }))).toBeNull()
    expect(race.state.finished).toBe(false)
    expect(race.push(fr(2, 7, { simStatus: 2, speed: 40 }))).toBeNull()
    expect(race.state.finishedReason).toMatch(/race distance/)
    expect(race.push(fr(3, 7, { simStatus: 2, inPitLane: true, speed: 0 }))).toBeNull()
    expect(race.push(fr(5, 7, { simStatus: 2, inPitLane: true, speed: 0 }))).toMatch(/stopped in the pit lane/)
  })

  it('the end-check log names the pit lane, the flag, the car and the lap counts', () => {
    const row = sessionFrameLog(fr(4, 6, { inPitLane: true, flag: 5, numberOfLaps: 8, car: '0', speed: 0 }), 'finished, holding in the pit lane')
    expect(row).toMatchObject({ car: '0', lap: 6, completed: 5, numberOfLaps: 8, inPitLane: true, flag: 5, waiting: 'finished, holding in the pit lane' })
    const m = new SessionEndMonitor({ kind: 'race', laps: 3 })
    m.push(fr(1, 4, { simStatus: 2, car: '0', flag: 0 }))
    expect(m.drainChanges().some((n) => n.startsWith('finished:'))).toBe(true)
  })
})

describe('jump start hold', () => {
  const grid = (time: number, speed = 0.1) => ({ time, speed, lap: 1, inPit: false, inPitLane: false, rpm: 900 })
  it('a creep then a teleport to the pits is a jump start, and a launch is not', () => {
    const w = new JumpStartWatch()
    expect(w.push(grid(1, 0.097))).toBeNull()
    const held = w.push({ time: 2, speed: 0, lap: 1, inPit: true, inPitLane: true, rpm: 0 })
    expect(held?.message).toBe(`${JUMP_HELD} · 15s`)
    expect(w.note).toBe(JUMP_HELD)
    expect(w.push({ time: 3, speed: 0, lap: 1, inPit: true, rpm: 0 })?.phase).toBe('held')
    expect(w.push({ time: 24, speed: 3, lap: 1, inPit: true, rpm: 4000 })?.message).toBe(JUMP_CLEAR)

    const launch = new JumpStartWatch()
    expect(launch.push(grid(1, 0.1))).toBeNull()
    expect(launch.push(grid(2, 12))).toBeNull()
    expect(launch.push({ time: 40, speed: 0, lap: 1, inPit: true, inPitLane: true, rpm: 0 })).toBeNull()
    expect(launch.note).toBeNull()
  })

  it('counts down the penalty Assetto Corsa publishes, then says clear when it ends', () => {
    const w = new JumpStartWatch()
    w.push(grid(1))
    expect(w.push({ time: 2, speed: 0, lap: 1, inPitLane: true, rpm: 0, penaltyTime: 22 })?.message).toBe(`${JUMP_HELD} · 22s`)
    expect(w.push({ time: 3, speed: 0, lap: 1, inPitLane: true, rpm: 0, penaltyTime: 14.2 })?.message).toBe(`${JUMP_HELD} · 15s`)
    expect(w.push({ time: 20, speed: 0, lap: 1, inPitLane: true, rpm: 0, penaltyTime: 0 })?.message).toBe(JUMP_CLEAR)
  })

  it('with no penalty timer, stays held until the car can move', () => {
    const w = new JumpStartWatch()
    w.push(grid(1, 0.05))
    w.push({ time: 2, speed: 0, lap: 1, inPit: true, rpm: 0 })
    expect(w.push({ time: 10, speed: 0.2, lap: 1, inPit: false, rpm: 0 })?.message).toBe(`${JUMP_HELD} · 15s`)
    expect(w.push({ time: 24, speed: 0, lap: 1, inPit: true, rpm: 1200 })?.message).toBe(JUMP_CLEAR)
  })

  it('a car that starts in the pits, or pits on a later lap, is not a jump start', () => {
    const pits = new JumpStartWatch()
    expect(pits.push({ time: 1, speed: 0, lap: 1, inPit: true, rpm: 0 })).toBeNull()
    const later = new JumpStartWatch()
    later.push(grid(1, 20))
    expect(later.push({ time: 400, speed: 0, lap: 4, inPitLane: true, rpm: 0 })).toBeNull()
  })
})

describe('empty race_out still classifies the field', () => {
  const players = Array.from({ length: 12 }, (_, i) => ({ name: i === 0 ? 'Liam' : `AI ${i}`, car: 'abarth500' }))
  const raw = {
    track: 'magione', car: 'abarth500', players,
    sessions: [{ type: 3, lapsCount: 8, laps: [], lapstotal: Array(12).fill(0), raceResult: [0, 2, 5, 8, 4, 11, 7, 3, 9, -1, 6, 1] }]
  }
  function season() {
    let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = buyCar(st, careerCarById('hh-abarth500')!)
    const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
    st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
    return { season: st.seasons[0], round: st.seasons[0].rounds[0] }
  }

  it('drops a negative car and appends the missing one, and keeps player laps on allLaps', () => {
    expect(finishOrder([0, 2, 5, 8, 4, 11, 7, 3, 9, -1, 6, 1], 12)).toEqual([0, 2, 5, 8, 4, 11, 7, 3, 9, 6, 1, 10])
    const parsed = parseRaceOut(raw, { car: 'abarth500', track: 'magione' })
    expect(parsed.order.map((o) => o.name)).not.toContain('Car -1')
    expect(parsed.order.at(-1)?.name).toBe('AI 10')
    expect(parsed.drivers.find((d) => d.index === 10)?.classified).toBe(false)
    expect(parsed.position).toBe(1)
    const omitted = parseRaceOut({
      track: 'magione', players,
      sessions: [{ type: 3, lapsCount: 1, laps: [], lapstotal: Array(12).fill(0), raceResult: [1, -1, 4, 2, 3, 6, 8, 7, 9, 11, 10, 5] }]
    }, { car: 'abarth500', track: 'magione' })
    expect(omitted.drivers.find((d) => d.index === 0)?.classified).toBe(false)
    expect(omitted.position).toBe(12)
    const withLaps = applyLapsIni(parsed, [{ n: 1, timeSec: 123.916, cuts: 0, valid: true }, { n: 2, timeSec: 124.1, cuts: 0, valid: true }])
    expect(withLaps.allLaps?.filter((l) => l.car === 0).map((l) => l.timeSec)).toEqual([123.916, 124.1])
    expect(withLaps.drivers[0].totalSec).toBeCloseTo(248.016)
  })

  it('estimates classified AI, keeps the race order, and leaves a missing car without a time', () => {
    const { season: s, round } = season()
    const parsed = parseRaceOut(raw, { car: 'abarth500', track: 'magione' })
    const filled = estimateEmptyRaceTimes(parsed, s, round, 120, 8)
    const sheet = standingsFromAc(filled, { key: 'race', kind: 'race', label: 'Race', rivals: s.rivals })
    expect(sheet.rows.map((r) => r.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(sheet.rows[0].name).toBe('Liam')
    expect(sheet.rows.at(-1)?.name).toBe('AI 10')
    expect(sheet.rows.at(-1)?.laps).toBe(0)
    expect(sheet.rows.at(-1)?.status).toBe('no-time')
    const ai = sheet.rows.filter((r) => r.name.startsWith('AI') && r.name !== 'AI 10')
    expect(ai.every((r) => r.estimated && r.total != null && r.laps === 8)).toBe(true)
    expect(sheet.note).toMatch(/estimated/)
    const kept = estimateEmptyRaceTimes({ ...parsed, drivers: parsed.drivers.map((d) => d.index === 2 ? { ...d, totalSec: 900, bestSec: 110, lapsDone: 8 } : d) }, s, round, 120, 8)
    expect(kept.drivers.find((d) => d.index === 2)?.totalSec).toBe(900)
    expect(kept.drivers.find((d) => d.index === 2)?.estimated).toBeUndefined()
  })

  it('a lapped car keeps its own lap count', () => {
    const { season: s, round } = season()
    const parsed = parseRaceOut(raw, { car: 'abarth500', track: 'magione' })
    const full = estimateEmptyRaceTimes(parsed, s, round, 120, 8).drivers.find((d) => d.index === 1)!
    const lapped = estimateEmptyRaceTimes({ ...parsed, drivers: parsed.drivers.map((d) => d.index === 1 ? { ...d, lapsDone: 6 } : d) }, s, round, 120, 8).drivers.find((d) => d.index === 1)!
    expect(lapped.lapsDone).toBe(6)
    expect(lapped.estimated).toBe(true)
    expect(lapped.totalSec!).toBeCloseTo(full.totalSec! * 6 / 8, 2)
  })

  it('gives rivals the same points table the championship uses', () => {
    expect(pointsForPlace(1)).toBe(25)
    expect(pointsForPlace(2)).toBe(18)
    expect(pointsForPlace(10)).toBe(1)
    expect(pointsForPlace(11)).toBe(0)
    expect(pointsForPlace(12)).toBe(0)
    expect(pointsForPlace(13)).toBe(0)
  })
})

describe('reported version', () => {
  it('matches package.json', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
    expect(APP_VERSION).toBe(pkg.version)
    expect(APP_VERSION).toBe('1.0.57')
  })
})
