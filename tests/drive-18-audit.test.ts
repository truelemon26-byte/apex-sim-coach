import { describe, expect, it } from 'vitest'
import { parseRaceOut } from '../src/shared/career/acLaunch'
import { JUMP_HELD, JumpStartWatch, SessionEndMonitor, blindCompleted, manualEndIsDnf, type EndFrame } from '../src/shared/career/sessionEnd'
import { CAREER_CARS, SERIES, STARTER_SERIES } from '../src/shared/career/catalog'
import { balanceForSeries, F1_TOLERANCE_PCT } from '../src/shared/career/balance'
import { juniorRoundModel } from '../src/shared/career/juniorSpec'
import { buildGrid } from '../src/shared/career/grid'
import { careerAiLevel } from '../src/shared/career/rivals'
import { paceDecision } from '../src/shared/career/aiDifficulty'
import { weekendSessionDate } from '../src/shared/career/conditions'
import { beginContentScan, setContentSessionActive, _resetContentGate } from '../src/main/contentGate'
import type { RivalProfile } from '../src/shared/career/rivals'

const fr = (time: number, lap: number, o: Partial<EndFrame> = {}): EndFrame => ({ sim: 'ac', time, lap, speed: 30, inPit: false, track: 'magione', car: 'abarth500', paused: false, simStatus: 2, ...o })
const rival = (name: string, aggression: number): RivalProfile => ({
  id: name, name, series: 'f1', delta: 0, dev: 0, aggression, band: 'mid', prefers: [], format: 'sprint', rivalry: 0, meetings: 0, h2h: { won: 0, lost: 0 }, createdAt: ''
})

function play(spec: { kind: 'race' | 'practice' | 'qualifying'; laps?: number }, frames: EndFrame[]) {
  const m = new SessionEndMonitor(spec)
  let close: string | null = null
  for (const f of frames) { const r = m.push(f); if (r) close = r }
  return { m, close }
}

describe('drive-18 race finish and flags', () => {
  it('a lapped driver finishes under the chequered flag and is not a DNF', () => {
    const { m, close } = play({ kind: 'race', laps: 5 }, [
      fr(1, 4), fr(2, 4, { flag: 5 }), fr(3, 5, { flag: 5 }),
      fr(4, 5, { flag: 5, inPitLane: true, speed: 0 }),
      fr(6.1, 5, { flag: 5, inPitLane: true, speed: 0 })
    ])
    expect(m.state.finishedReason).toBe('chequered flag')
    expect(close).toMatch(/pit lane/)
    expect(manualEndIsDnf('race', { completed: m.state.finishedReason, laps: 4, target: 5, hardcore: true, ac: true })).toBe(false)
  })

  it('the player finishing first ends on the launched lap count', () => {
    const { m } = play({ kind: 'race', laps: 5 }, [fr(1, 5), fr(2, 6, { flag: 5 })])
    expect(m.state.finishedReason).toMatch(/5\/5/)
  })

  it('a timed race ends on the line after the clock, not mid-lap', () => {
    const mid = play({ kind: 'race' }, [fr(1, 3, { sessionTimeLeft: 20 }), fr(2, 3, { sessionTimeLeft: 0 })])
    expect(mid.m.state.finished).toBe(false)
    const done = play({ kind: 'race' }, [fr(1, 3, { sessionTimeLeft: 20 }), fr(2, 3, { sessionTimeLeft: 0 }), fr(3, 4, { sessionTimeLeft: -1 })])
    expect(done.m.state.finishedReason).toMatch(/timed race done/)
  })

  it('a blue flag does not finish, stall, or count as a penalty end', () => {
    const { m, close } = play({ kind: 'race', laps: 8 }, [
      fr(1, 3, { flag: 1 }), fr(2, 4, { flag: 1 }),
      fr(3, 4, { flag: 1, inPitLane: true, speed: 0 }),
      fr(6, 4, { flag: 1, inPitLane: true, speed: 0 })
    ])
    expect(m.state.finished).toBe(false)
    expect(close).toBeNull()
  })

  it('a pit stop or refuel before the limit does not end the race', () => {
    const { m } = play({ kind: 'race', laps: 8 }, [fr(1, 3), fr(2, 3, { inPitLane: true, speed: 0 }), fr(8, 3, { inPitLane: true, speed: 0 })])
    expect(m.state.finished).toBe(false)
    expect(m.state.ended).toBe(false)
  })

  it('refuelling after the finish does not close the game while the car is moving', () => {
    const { m } = play({ kind: 'race', laps: 3 }, [fr(1, 4), fr(2, 4, { inPitLane: true, speed: 4 }), fr(8, 4, { inPitLane: true, speed: 4 })])
    expect(m.state.finished).toBe(true)
    expect(m.state.ended).toBe(false)
  })

  it('an early practice quit is not turned into a finish', () => {
    const { m } = play({ kind: 'practice' }, [fr(1, 1, { sessionTimeLeft: 900 }), fr(2, 1, { sessionTimeLeft: 0, simStatus: 0 })])
    expect(m.state.finished).toBe(false)
  })

  it('a jump start holds the car and says 15 seconds', () => {
    const j = new JumpStartWatch()
    j.push({ time: 1, speed: 0.2, lap: 1 })
    const held = j.push({ time: 2, speed: 0.1, lap: 1, inPit: true, rpm: 0 })
    expect(held?.message).toContain('15s')
    expect(held?.message).toContain(JUMP_HELD)
    const clear = j.push({ time: 17, speed: 0, lap: 1, inPit: true, penaltyTime: 0, rpm: 900 })
    expect(clear?.phase).toBe('clear')
  })

  it('a partial race_out ranks unfinished cars by laps, not grid index', () => {
    const parsed = parseRaceOut({
      track: 'magione',
      players: [{ name: 'Liam', car: 'abarth500' }, { name: 'Leader', car: 'abarth500' }, { name: 'Slow', car: 'abarth500' }],
      sessions: [{ type: 3, lapsCount: 5, raceResult: [1], laps: [
        { car: 1, lap: 0, time: 80000, cuts: 0 }, { car: 1, lap: 1, time: 80000, cuts: 0 }, { car: 1, lap: 2, time: 80000, cuts: 0 }, { car: 1, lap: 3, time: 80000, cuts: 0 }, { car: 1, lap: 4, time: 80000, cuts: 0 },
        { car: 0, lap: 0, time: 90000, cuts: 0 }, { car: 0, lap: 1, time: 90000, cuts: 0 }, { car: 0, lap: 2, time: 90000, cuts: 0 },
        { car: 2, lap: 0, time: 95000, cuts: 0 }, { car: 2, lap: 1, time: 95000, cuts: 0 }, { car: 2, lap: 2, time: 95000, cuts: 0 }, { car: 2, lap: 3, time: 95000, cuts: 0 }
      ] }]
    }, { car: 'abarth500', track: 'magione' })
    expect(parsed.order.map((o) => o.name)).toEqual(['Leader', 'Slow', 'Liam'])
    expect(parsed.position).toBe(3)
    expect(blindCompleted('race', { ok: true, lapsCount: 5, playerLaps: parsed.playerLaps, position: parsed.position, drivers: parsed.drivers }, { frames: 0, sharedMemory: false })).toMatch(/chequered flag/)
  })
})

describe('drive-18 series and career rules', () => {
  it('F1, F2, F3, Transit, 4x4 and kart series exist with catalogue cars', () => {
    for (const id of ['f1', 'f2', 'f3', 'transit', 'offroad', 'kart']) expect(SERIES.some((s) => s.id === id)).toBe(true)
    expect(STARTER_SERIES).toEqual(expect.arrayContaining(['transit', 'offroad', 'kart']))
    expect(CAREER_CARS.filter((c) => c.series === 'transit')).toHaveLength(3)
    expect(CAREER_CARS.filter((c) => c.series === 'offroad').length).toBeGreaterThanOrEqual(5)
    expect(CAREER_CARS.filter((c) => c.series === 'pickup').length).toBeGreaterThanOrEqual(5)
    expect(CAREER_CARS.filter((c) => c.series === 'suv').length).toBeGreaterThanOrEqual(5)
    expect(CAREER_CARS.filter((c) => c.series === 'f2').length).toBeGreaterThanOrEqual(2)
    expect(CAREER_CARS.filter((c) => c.series === 'f3').length).toBeGreaterThanOrEqual(2)
    expect(CAREER_CARS.filter((c) => c.series === 'kart').length).toBeGreaterThanOrEqual(4)
    expect(balanceForSeries('f1', { tolerancePct: 4 }).tolerancePct).toBe(F1_TOLERANCE_PCT)
  })

  it('F2 grids use one rotating model and the team-mate stance follows the championship', () => {
    const installed = ['lotus_exos_125_s1', 'lotus_98t']
    expect(juniorRoundModel('f2', 0, 'lotus_98t', installed)).toBe('lotus_98t')
    expect(juniorRoundModel('f2', 1, 'lotus_98t', installed)).toBe('lotus_exos_125_s1')
    const base = {
      series: 'f1' as const, playerModel: 'ks_ferrari_f2004', pool: ['ks_ferrari_f2004'],
      installed: [{ id: 'ks_ferrari_f2004', skins: ['a'] }],
      rivals: [{ ...rival('Mate', 40), id: 'mate' }],
      size: 1, suggested: 90, eventId: 't', playerTeam: 't1', teamIds: ['t1']
    }
    expect(buildGrid({ ...base, teammateStance: 'lead' }).entries[0].aiAggression).toBeLessThan(buildGrid({ ...base, teammateStance: 'chase' }).entries[0].aiAggression)
  })

  it('AI level comes from the player class profile, not from a rival lap', () => {
    const level = careerAiLevel({ aiProfile: { level: 86, aggression: 30, classes: { f1: { level: 88, trim: 0, locked: false, races: 2, proposals: [], note: '', source: 'race' } } } as never }, 3, 'street', null, 'f1')
    expect(level).toBe(88)
    const wet = paceDecision({ raceConditions: { weather: 'rain' } } as never, 12)
    expect(wet.proposal).toBe(0)
  })

  it('a race Sunday puts practice on Friday and qualifying on Saturday', () => {
    expect(weekendSessionDate('2027-01-10', 'race')).toBe('2027-01-10')
    expect(weekendSessionDate('2027-01-10', 'practice')).toBe('2027-01-08')
    expect(weekendSessionDate('2027-01-10', 'qualifying')).toBe('2027-01-09')
  })

  it('coach content lists stay in memory while a session is live', () => {
    _resetContentGate()
    setContentSessionActive(true)
    expect(beginContentScan('cars')).toBe(false)
    setContentSessionActive(false)
  })
})
