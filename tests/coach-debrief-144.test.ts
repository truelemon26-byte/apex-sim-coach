// v1.4.4: Coach debrief on a single AC lap at the s2s_howdon_road_north mod (Liam's report: "Analysed 1 laps"
// next to "Not enough clean laps yet", "-0.00 sec available", every skill 0).
// Synthetic AC shared-memory stream (FIXTURE) built through the real decoder (accToFrame) and recorder.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import type { Lap, Session, TelemetryFrame } from '../src/shared/types'
import { LapRecorder, PIT_SPEED_MAX } from '../src/shared/recorder'
import { accToFrame, type AccGraphics, type AccPhysics, type AccStatic } from '../src/main/telemetry/decoders/acc'
import { formatGain, isTimedLap, lapExclusion } from '../src/shared/analysis/laps'
import { analyseSession } from '../src/shared/coach/engine'
import { repairSessionTiming } from '../src/shared/timing'

const L = 6000
const ST: AccStatic = { smVersion: '1.7', acVersion: '1.16', car: 'ks_porsche_cayman_gt4_std', track: 's2s_howdon_road_north_3d406fd3', sectorCount: 3, maxRpm: 7800, maxFuel: 64, trackLength: L, isACC: false }
const phys = (v: number, brake = 0, gas = 1): AccPhysics => ({ packetId: 0, gas, brake, fuel: 40, gear: 4, rpm: 6000, steerAngle: 0, speedKmh: v * 3.6, accG: [0, 0, 0], wheelSlip: [0, 0, 0, 0], tyreWear: [100, 100, 100, 100], tyreCoreTemp: [80, 80, 80, 80], tc: 0, heading: 0, abs: 0, clutch: 0, finalFF: 0, tyresOut: 0, airTemp: 20, roadTemp: 25 })
const graph = (g: Partial<AccGraphics>): AccGraphics => ({ packetId: 0, status: 2, completedLaps: 0, iCurrentTime: 0, iLastTime: 0, iBestTime: 0, isInPit: false, sector: 0, lastSectorTime: 0, normPos: 0, x: 0, y: 0, z: 0, ...g })

/** Speed profile with three braking zones so the coach finds corners. */
const speedAt = (pos: number) => { const dips = [0.2, 0.5, 0.8].map((c) => Math.max(0, 1 - Math.abs(pos - c) / 0.05)); return 55 - 35 * Math.max(...dips) }

interface Seg { frames: TelemetryFrame[]; t: number }
/** One lap of driving from position 0 to the line. */
function lap(seg: Seg, completed: number, lastTime: number, o: { pitAtSpeedAt?: number; pauseAt?: number; pauseS?: number } = {}) {
  let pos = 0
  while (pos < 0.999) {
    const v = speedAt(pos)
    const braking = speedAt(pos + 0.005) < v - 0.3
    seg.t += 0.1
    if (o.pauseAt !== undefined && pos >= o.pauseAt && o.pauseS) {
      for (let k = 0; k < o.pauseS * 10; k++) { seg.t += 0.1; seg.frames.push({ ...accToFrame(phys(0), graph({ completedLaps: completed, iLastTime: lastTime, normPos: pos }), ST, seg.t), paused: true }) }
      o.pauseS = 0
    }
    const inPit = o.pitAtSpeedAt !== undefined && Math.abs(pos - o.pitAtSpeedAt) < 0.002
    seg.frames.push(accToFrame(phys(v, braking ? 0.9 : 0, braking ? 0 : 1), graph({ completedLaps: completed, iLastTime: lastTime, normPos: pos, isInPit: inPit }), ST, seg.t))
    pos += (v * 0.1) / L
  }
}
/** Starts stationary in the pit box (AC practice start). */
function pitStart(seg: Seg) { for (let k = 0; k < 30; k++) { seg.t += 0.1; seg.frames.push(accToFrame(phys(0, 0, 0), graph({ isInPit: true, normPos: 0 }), ST, seg.t)) } }
function cross(seg: Seg, completed: number, lastTimeMs: number, n = 3, paused = false) {
  for (let k = 0; k < n; k++) { seg.t += 0.1; const f = accToFrame(phys(50), graph({ completedLaps: completed, iLastTime: lastTimeMs, normPos: 0.0005 + k * 0.0001 }), ST, seg.t); seg.frames.push(paused ? { ...f, paused: true } : f) }
}
function record(frames: TelemetryFrame[], end: 'flush' | 'settle' | 'none' = 'flush') {
  const laps: Lap[] = []
  let session: Session | null = null
  const rec = new LapRecorder({ onLap: (l, s) => { laps.push(l); session = s }, onSession: (s) => { session = s } })
  frames.forEach((f) => rec.push(f))
  if (end === 'settle') rec.settle()
  if (end === 'flush') rec.flush()
  return { laps, session: session as Session | null, rec }
}

describe('v1.4.4 coach debrief: single AC lap on a mod track (FIXTURE stream)', () => {
  it('root cause: the session’s only lap was excluded, and the old engine returned an empty report — now it’s a labelled partial debrief', () => {
    const seg: Seg = { frames: [], t: 0 }
    pitStart(seg); lap(seg, 0, 0); cross(seg, 1, 160000)
    const { laps, session } = record(seg.frames)
    expect(laps).toHaveLength(1)
    expect(laps[0].kind).toBe('out')
    expect(isTimedLap(laps[0])).toBe(false)
    expect(lapExclusion(laps[0])).toMatch(/pit box/)
    const r = analyseSession(session!)
    expect(r.partial).toBe(true)
    expect(r.lapsAnalysed).toBe(1)
    expect(r.headline).not.toMatch(/Not enough clean laps/)
    expect(r.headline).toMatch(/Partial debrief/)
    expect(r.summary).toMatch(/Lap 1: Out-lap/)
    expect(r.partialBest).toBeGreaterThan(100)
    expect(r.bestLap).toBeNull() // never shown as a best
    expect(r.zones.length).toBeGreaterThan(0)
    expect(Object.values(r.skills).some((v) => v > 0)).toBe(true)
    expect(r.potentialKnown).toBe(false) // one lap, no reference: the UI shows "—", never "-0.00"
  })

  it('out-lap then a flying lap: the flying lap counts and gets a full debrief', () => {
    const seg: Seg = { frames: [], t: 0 }
    pitStart(seg); lap(seg, 0, 0); cross(seg, 1, 160000); lap(seg, 1, 160000); cross(seg, 2, 150500)
    const { laps, session } = record(seg.frames)
    expect(laps.map((l) => l.kind)).toEqual(['out', 'timed'])
    expect(laps[1].valid).toBe(true)
    expect(laps[1].time).toBe(150.5)
    const r = analyseSession(session!)
    expect(r.partial).toBe(false)
    expect(r.lapsAnalysed).toBe(1)
    expect(r.bestLap).toBe(150.5)
    expect(r.excluded).toHaveLength(1)
    expect(r.headline).not.toMatch(/Not enough/)
  })

  it('Esc straight after the line: AC_PAUSE frames still deliver the official time, and the pause is not counted', () => {
    const seg: Seg = { frames: [], t: 0 }
    pitStart(seg); lap(seg, 0, 0); cross(seg, 1, 160000)
    const t0 = seg.t
    lap(seg, 1, 160000, { pauseAt: 0.4, pauseS: 30 })
    // crosses the line, AC pauses at once; iLastTime is only published in the paused frames 20 s later
    cross(seg, 2, 160000, 1)
    const driven = Math.round((seg.t - t0 - 30) * 1000) // AC's own lap clock stops while paused
    for (let k = 0; k < 200; k++) { seg.t += 0.1; seg.frames.push({ ...accToFrame(phys(0), graph({ completedLaps: 2, iLastTime: 160000, normPos: 0.001 }), ST, seg.t), paused: true }) }
    cross(seg, 2, driven, 2, true)
    const { laps } = record(seg.frames, 'none')
    const flying = laps.find((l) => l.kind === 'timed')!
    expect(flying).toBeTruthy()
    expect(flying.time).toBeCloseTo(driven / 1000, 3)
    expect(flying.timing).toBe('official')
    expect(flying.traceMismatch).toBeUndefined() // the 30 s mid-lap pause was taken off Apex's clock
  })

  it('frames stop right after the line (AC closed): settle() saves the completed lap instead of losing it', () => {
    const seg: Seg = { frames: [], t: 0 }
    pitStart(seg); lap(seg, 0, 0); cross(seg, 1, 160000); lap(seg, 1, 160000)
    cross(seg, 2, 160000, 1) // counter moved, iLastTime not yet published, then nothing
    const { laps, rec } = record(seg.frames, 'none')
    expect(laps).toHaveLength(1)
    expect(rec.hasPending).toBe(true)
    rec.settle()
    expect(laps).toHaveLength(2)
    expect(laps[1].kind).toBe('timed')
    expect(laps[1].timing).toBe('estimated')
    expect(laps[1].valid).toBe(true)
  })

  it('a mod track that flags "in pit" at racing speed does not turn the lap into an in-lap', () => {
    const seg: Seg = { frames: [], t: 0 }
    pitStart(seg); lap(seg, 0, 0); cross(seg, 1, 160000); lap(seg, 1, 160000, { pitAtSpeedAt: 0.3 }); cross(seg, 2, 150000)
    expect(speedAt(0.3)).toBeGreaterThan(PIT_SPEED_MAX)
    const { laps } = record(seg.frames)
    expect(laps[1].kind).toBe('timed')
    expect(laps[1].valid).toBe(true)
    expect(laps[1].timingNote).toMatch(/pit-box quirk/)
  })

  it('Liam’s stored 9 Dec session (one lap flagged timing-unreliable by the v1.2.0 repair) gets a partial debrief that says why', () => {
    const raw: Session = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'ac_howdon_session.json'), 'utf8'))
    const s = repairSessionTiming(raw).session
    const r = analyseSession(s)
    expect(r.partial).toBe(true)
    expect(r.lapsAnalysed).toBe(1)
    expect(r.excluded[0].reason).toMatch(/Timing unreliable/)
    expect(r.headline).not.toMatch(/Not enough clean laps/)
  })

  it('no recorded laps: an honest empty state, not a contradiction', () => {
    const r = analyseSession({ id: 'x', sim: 'ac', track: 't', trackLength: 0, car: 'c', type: 'practice', date: '', laps: [] } as Session)
    expect(r.lapsAnalysed).toBe(0)
    expect(r.partial).toBe(false)
    expect(r.headline).toBe('No laps recorded yet')
  })

  it('formatGain never prints "-0.00"', () => {
    for (const v of [0, -0, -0.001, 0.001, 0.004, -3]) expect(formatGain(v)).toBe('0.00')
    expect(formatGain(0.25)).toBe('\u22120.25')
    expect(formatGain(null)).toBe('—')
  })
})
