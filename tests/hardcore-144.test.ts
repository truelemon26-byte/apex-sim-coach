// v1.4.4 Hardcore mode: restart detection from (synthetic, FIXTURE) AC shared memory, race_out checks, DNF
// settlement, qualifying forfeit, non-hardcore badge + penalty, the permanent non-hardcore mark and crash appeals.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { accToFrame, type AccGraphics, type AccPhysics, type AccStatic } from '../src/main/telemetry/decoders/acc'
import {
  HARDCORE_BANNER, RestartDetector, STOCK_TRACKS, acceptCrashDnf, appealCrash, appealsLeft, buyCar, buyGarage, careerCarById, careerModeLabel, emptyCareer, enterRound, findRound,
  forfeitQualifying, isHardcore, newSeason, parseRaceOut, recordRestart, restartRule, resultChecks, setHardcore, settleDnf, settleRound, specForRound, startCareer, type CareerState
} from '../src/shared/career'
import { crashFromLog } from '../src/main/ac/crash'
import type { TelemetryFrame } from '../src/shared/types'

const ST: AccStatic = { smVersion: '1.7', acVersion: '1.16', car: 'abarth500', track: 'magione', sectorCount: 3, maxRpm: 7800, maxFuel: 40, trackLength: 2500, isACC: false }
const phys = (v: number): AccPhysics => ({ packetId: 0, gas: 1, brake: 0, fuel: 30, gear: 3, rpm: 6000, steerAngle: 0, speedKmh: v * 3.6, accG: [0, 0, 0], wheelSlip: [0, 0, 0, 0], tyreWear: [100, 100, 100, 100], tyreCoreTemp: [80, 80, 80, 80], heading: 0, abs: 0, tc: 0, finalFF: 0, tyresOut: 0 } as unknown as AccPhysics)
const graph = (g: Partial<AccGraphics>): AccGraphics => ({ packetId: 0, status: 2, completedLaps: 0, iCurrentTime: 0, iLastTime: 0, iBestTime: 0, isInPit: false, sector: 0, lastSectorTime: 0, normPos: 0, x: 0, y: 0, z: 0, session: 2, sessionTimeLeft: -1, distanceTraveled: 0, ...g })

/** Race session driven at 40 m/s; returns frames (10 Hz). */
function drive(fromS: number, toS: number, o: { t0?: number; lapLen?: number; session?: number; left0?: number; distOffset?: number } = {}): TelemetryFrame[] {
  const out: TelemetryFrame[] = []
  const len = o.lapLen ?? 2500
  for (let s = fromS; s < toS; s += 0.1) {
    const dist = 40 * s + (o.distOffset ?? 0)
    const laps = Math.floor(dist / len)
    const lapT = (dist - laps * len) / 40
    out.push(accToFrame(phys(40), graph({ completedLaps: laps, iCurrentTime: Math.round(lapT * 1000), normPos: (dist % len) / len, distanceTraveled: dist, session: o.session ?? 2, sessionTimeLeft: o.left0 !== undefined ? (o.left0 - s) * 1000 : -1 }), ST, (o.t0 ?? 0) + s))
  }
  return out
}
const run = (d: RestartDetector, frames: TelemetryFrame[]) => frames.map((f) => d.push(f)).filter(Boolean)

describe('restart detection (AC shared memory)', () => {
  it('a clean race of several laps never fires', () => {
    expect(run(new RestartDetector(), drive(0, 300))).toHaveLength(0)
  })
  it('Esc → Restart mid-race: laps, distance and lap clock reset → one restart signal', () => {
    const d = new RestartDetector()
    const hits = run(d, [...drive(0, 140), ...drive(0, 30, { t0: 141 })])
    expect(hits).toHaveLength(1)
    expect(hits[0]!.reasons.join(' ')).toMatch(/completed laps reset 2 → 0/)
    expect(hits[0]!.reasons.join(' ')).toMatch(/distance this session reset/)
  })
  it('restart on the first lap (no lap completed yet) is caught by the distance reset', () => {
    const hits = run(new RestartDetector(), [...drive(0, 40), ...drive(0, 10, { t0: 41 })])
    expect(hits).toHaveLength(1)
    expect(hits[0]!.reasons.join(' ')).toMatch(/distance/)
  })
  it('timed session: the session clock jumping back up is a restart', () => {
    const hits = run(new RestartDetector(), [...drive(0, 100, { left0: 900 }), ...drive(0, 10, { t0: 101, left0: 900 })])
    expect(hits[0]!.reasons.join(' ')).toMatch(/session clock jumped back/)
  })
  it('a new session (practice → race) and paused frames are not restarts', () => {
    const d = new RestartDetector()
    expect(run(d, [...drive(0, 100, { session: 0 }), ...drive(0, 50, { t0: 101, session: 2 })])).toHaveLength(0)
    const paused = drive(100, 101).map((f) => ({ ...f, paused: true, lap: 1, distanceTraveled: 0 }))
    expect(run(new RestartDetector(), [...drive(0, 100), ...paused, ...drive(101, 110)])).toHaveLength(0)
  })
  it('the chequered flag and the results screen resetting the lap counter are not a restart', () => {
    const d = new RestartDetector()
    const done = drive(0, 140)
    done[done.length - 1] = { ...done[done.length - 1], flag: 5 }
    const results = drive(0, 10, { t0: 141 })
    expect(run(d, [...done, ...results])).toHaveLength(0)
  })
  it('crossing the line (lap clock back to 0, lap count up) is not a restart', () => {
    expect(run(new RestartDetector(), drive(55, 70))).toHaveLength(0)
  })
})

const NOW = '2027-02-01T10:00:00Z'
function career(hardcore: boolean | undefined = true): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', hardcore === undefined ? {} : { hardcore }), 'lockup')
  st = buyCar(st, careerCarById('hh-abarth500')!)
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  const r1 = st.seasons[0].rounds[0].id
  st = enterRound(st, r1, careerCarById('hh-abarth500')!, 'semipro')
  return { ...st, active: { seasonId: st.seasons[0].id, roundId: r1, kind: 'race', laps: [], startedAt: NOW, target: 5 } }
}

describe('Hardcore rules', () => {
  it('new careers default to Hardcore; careers from before 1.4.4 are Standard', () => {
    expect(career().hardcore).toBe(true)
    expect(isHardcore(career())).toBe(true)
    expect(isHardcore(career(false))).toBe(false)
    const legacy = { ...career(), hardcore: undefined }
    expect(careerModeLabel(legacy).label).toBe('Standard career')
    expect(HARDCORE_BANNER).toBe('Hardcore: restarting or quitting = DNF')
  })
  it('rule per session kind', () => {
    const hc = career(), soft = career(false)
    expect(restartRule(hc, 'practice').action).toBe('allowed')
    expect(restartRule(hc, 'qualifying').action).toBe('quali-forfeit')
    expect(restartRule(hc, 'race').action).toBe('dnf')
    expect(restartRule(hc, 'stage').action).toBe('dnf')
    expect(restartRule(hc, 'challenge').action).toBe('dnf')
    expect(restartRule(soft, 'race').action).toBe('badge')
    expect(restartRule(soft, 'practice').action).toBe('allowed')
  })
  it('a hardcore DNF: 0 points, retirement, no prize; rivals score and the round is done', () => {
    const st = career()
    const r1 = st.active!.roundId
    const credits = st.credits
    const s = settleDnf(st, r1, 'restart', { detail: 'Restarted the race (completed laps reset 2 → 0)', at: NOW })
    const r = findRound(s, r1)!.round
    expect(r.status).toBe('done')
    expect(r.result).toMatchObject({ points: 0, prize: 0, dnf: { reason: 'restart' } })
    expect(s.credits).toBe(credits)
    expect(s.seasons[0].points).toBe(st.seasons[0].points)
    expect(s.stats.retirements).toBe(1)
    expect(s.stats.races).toBe(st.stats.races + 1)
    expect(s.seasons[0].rivals.reduce((a, b) => a + b.points, 0)).toBeGreaterThan(0)
    expect(s.active).toBeNull()
    expect(s.news.some((n) => /^DNF at .*0 points, no prize money/.test(n.text))).toBe(true); 
    expect(() => settleDnf(s, r1, 'quit')).toThrow(/already settled/)
  })
  it('qualifying restart forfeits the time and the race starts from the back', () => {
    let st = career()
    st = { ...st, active: { ...st.active!, kind: 'qualifying' } }
    const r1 = st.active!.roundId
    st = forfeitQualifying(st, r1, NOW)
    const round = findRound(st, r1)!.round
    expect(round.qualiForfeit).toBeTruthy()
    const env = { driverName: 'Liam', installed: [{ id: 'abarth500', skins: ['red_white'] }], weathers: ['3_clear'], pool: [], model: 'abarth500', skin: null } as never
    const spec = specForRound(st, st.seasons[0], { ...round, qualifying: { laps: [], best: 60, position: 1 } as never }, 'race', env)
    expect(spec.spec.startingPosition).toBe(spec.grid.entries.length + 1)
    const fair = specForRound(st, st.seasons[0], { ...round, qualiForfeit: undefined, qualifying: { laps: [], best: 60, position: 1 } as never }, 'race', env)
    expect(fair.spec.startingPosition).toBe(1)
  })
  it('Hardcore off: restart allowed, “restarted” badge, −10% prize per restart and −1 reputation', () => {
    let st = { ...career(false), reputation: 5 }
    const r1 = st.active!.roundId
    const car = careerCarById('hh-abarth500')!
    const base = settleRound(st, r1, { position: 1, cleanLaps: 0, incidents: 0, cleanRun: 0, basis: 'ac-result' } as never, car)
    st = recordRestart(st, r1, 'race', NOW)
    expect(st.reputation).toBe(4)
    expect(findRound(st, r1)!.round.restarts).toBe(1)
    const after = settleRound(st, r1, { position: 1, cleanLaps: 0, incidents: 0, cleanRun: 0, basis: 'ac-result' } as never, car)
    const p0 = findRound(base, r1)!.round.result!.prize, p1 = findRound(after, r1)!.round.result!.prize
    expect(p1).toBe(Math.round(p0 * 0.9))
    expect(findRound(after, r1)!.round.result!.restarted).toBe(1)
    expect(recordRestart(st, r1, 'practice')).toBe(st)
  })
  it('switching Hardcore off mid-career needs confirmation and marks the career for good', () => {
    const st = career()
    expect(() => setHardcore(st, false)).toThrow(/Confirm/)
    const off = setHardcore(st, false, { confirm: true, at: NOW })
    expect(off.hardcore).toBe(false)
    expect(off.hardcoreBroken).toEqual({ at: NOW, reason: 'turned-off' })
    const back = setHardcore(off, true)
    expect(back.hardcore).toBe(true)
    expect(isHardcore(back)).toBe(false)
    expect(careerModeLabel(back).label).toBe('Non-hardcore career')
    // before the career starts, the choice is free and leaves no mark
    expect(setHardcore(emptyCareer(), false).hardcoreBroken).toBeUndefined()
  })
  it('trophies record whether they were earned in a hardcore career', () => {
    const st = career()
    const r1 = st.active!.roundId
    const won = settleRound(st, r1, { position: 1, cleanLaps: 0, incidents: 0, cleanRun: 0, basis: 'ac-result' } as never, careerCarById('hh-abarth500')!)
    expect(won.trophies.at(-1)!.hardcore).toBe(true)
    const soft = settleRound(setHardcore(st, false, { confirm: true }), r1, { position: 1, cleanLaps: 0, incidents: 0, cleanRun: 0, basis: 'ac-result' } as never, careerCarById('hh-abarth500')!)
    expect(soft.trophies.at(-1)!.hardcore).toBe(false)
  })
  it('AC closing without a result: one crash appeal per season, otherwise a DNF', () => {
    let st = career()
    const r1 = st.active!.roundId
    st = { ...st, pendingCrash: { roundId: r1, kind: 'race', at: NOW, crashHint: 'Unhandled exception at 0x0000' } }
    expect(appealsLeft(st, 1)).toBe(1)
    const ap = appealCrash(st, r1, NOW)
    expect(ap.pendingCrash).toBeNull()
    expect(findRound(ap, r1)!.round.status).toBe('entered')
    expect(appealsLeft(ap, 1)).toBe(0)
    const again = { ...ap, pendingCrash: { roundId: r1, kind: 'race' as const, at: NOW, crashHint: null } }
    expect(() => appealCrash(again, r1)).toThrow(/one crash appeal for Season 1 is used/)
    const dnf = acceptCrashDnf(again, NOW)
    expect(findRound(dnf, r1)!.round.result!.dnf!.reason).toBe('ac-closed')
    expect(dnf.pendingCrash).toBeNull()
  })
  it('crash hint from AC’s log.txt', () => {
    expect(crashFromLog('INIT\nloading track\nUnhandled exception: access violation at 0x7ff\n')).toMatch(/Unhandled exception/)
    expect(crashFromLog('Physics thread crashed\n')).toMatch(/crashed/)
    expect(crashFromLog('INIT\nRACE OVER\nShutting down\n')).toBeNull()
    expect(crashFromLog('CSP crash guard initialised\ncrash helper loaded\n')).toBeNull()
  })
})

describe('race_out.json checks', () => {
  const raw = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'ac', 'race_out.race.FIXTURE.json'), 'utf8'))
  const exp = { car: raw.players[0].car, track: raw.track }
  it('reads the race length and spots a quit before the finish', () => {
    const full = parseRaceOut(raw, exp)
    const s = raw.sessions[raw.sessions.length - 1]
    expect(full.lapsCount).toBe(s.lapsCount)
    expect(resultChecks(full, { kind: 'race', liveLaps: full.playerLaps.length }).quit).toBe(false)
    const short = JSON.parse(JSON.stringify(raw))
    const ss = short.sessions[short.sessions.length - 1]
    const mine = ss.laps.filter((l: { car: number }) => l.car === 0)
    ss.laps = ss.laps.filter((l: { car: number; lap: number }) => l.car !== 0 || l.lap < 1)
    const q = resultChecks(parseRaceOut(short, exp), { kind: 'race' })
    expect(mine.length).toBe(3); expect(q.quit).toBe(true); expect(q.detail).toMatch(/1 of 3 laps completed/)
  })
  it('fewer laps in race_out than Apex saw live means the session was restarted', () => {
    const r = parseRaceOut(raw, exp)
    const c = resultChecks(r, { kind: 'race', liveLaps: r.playerLaps.length + 2 })
    expect(c.restarted).toBe(true)
    expect(c.detail).toMatch(/restarted/)
  })
  it('an empty lap list with live laps is a missing file, not a quit or a restart', () => {
    const blank = JSON.parse(JSON.stringify(raw))
    const ss = blank.sessions[blank.sessions.length - 1]
    ss.laps = []
    ss.lapstotal = [0, 0, 0]
    const c = resultChecks(parseRaceOut(blank, exp), { kind: 'race', liveLaps: 8 })
    expect(c.quit).toBe(false)
    expect(c.restarted).toBe(false)
  })
})
