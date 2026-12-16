import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import { APP_VERSION } from '../src/shared/appVersion'
import { PIT_HOLD_S, SessionEndMonitor, blindCompleted, manualEndIsDnf, sessionFrameLog, type EndFrame } from '../src/shared/career/sessionEnd'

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

describe('reported version', () => {
  it('matches package.json', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
    expect(APP_VERSION).toBe(pkg.version)
    expect(APP_VERSION).toBe('1.5.31')
  })
})
