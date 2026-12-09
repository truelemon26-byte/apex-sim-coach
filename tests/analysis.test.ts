import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { buildTrack } from '../src/shared/tracks'
import { CornerHabit, generateSession, idealLap, simulateLap } from '../src/shared/sim/synth'
import { GT3 } from '../src/shared/sim/car'
import { mulberry32 } from '../src/shared/sim/rng'
import { detectCorners, cornerMetrics } from '../src/shared/analysis/corners'
import { bestLap, theoreticalBest, consistency, formatLapTime } from '../src/shared/analysis/laps'
import { deltaTrace } from '../src/shared/analysis/interp'
import { LapRecorder } from '../src/shared/recorder'
import { parseIbt } from '../src/main/telemetry/decoders/iracing'
import type { Lap, Session, TelemetryFrame } from '../src/shared/types'

const neutral = (n: number): CornerHabit[] => Array.from({ length: n }, () => ({ brakeEff: 0.95, coastM: 0, trail: 0.9, apexFactor: 0.98, throttleDelayM: 0, throttleAggr: 1, lockupRisk: 0, spinRisk: 0, sawing: 0 }))

describe('demo tracks', () => {
  it('build closed loops with the right length and real corner names', () => {
    const t = buildTrack('brands-indy')
    expect(Math.abs(t.length - 1929)).toBeLessThan(5)
    const p0 = t.points[0], pn = t.points[t.points.length - 1]
    expect(Math.hypot(p0.x - pn.x, p0.y - pn.y)).toBeLessThan(5)
    expect(t.corners.map((c) => c.name)).toEqual(['Paddock Hill Bend', 'Druids', 'Graham Hill Bend', 'Surtees', 'McLaren', 'Clark Curve'])
    const m = buildTrack('monza')
    expect(Math.abs(m.length - 5793)).toBeLessThan(5)
    expect(m.corners.find((c) => c.name === 'Variante del Rettifilo')).toBeTruthy()
  })
  it('produces plausible GT3 lap times', () => {
    expect(idealLap('brands-indy').time).toBeGreaterThan(42)
    expect(idealLap('brands-indy').time).toBeLessThan(50)
    expect(idealLap('monza').time).toBeGreaterThan(100)
    expect(idealLap('monza').time).toBeLessThan(115)
  })
})

describe('lap analysis', () => {
  const s = generateSession({ trackId: 'brands-indy', profile: { name: 't', skill: 0.4, inconsistency: 0.3, seed: 42 }, laps: 8 })
  it('computes best and theoretical best', () => {
    const b = bestLap(s)!
    const th = theoreticalBest(s)!
    expect(th).toBeLessThanOrEqual(b.time + 1e-6)
    expect(b.sectors.reduce((a, x) => a + x, 0)).toBeCloseTo(b.time, 2)
    expect(consistency(s)).toBeGreaterThan(0)
  })
  it('delta trace ends at the lap time difference', () => {
    const [a, b] = s.laps
    const d = deltaTrace(b.trace, a.trace, 5)
    expect(d.delta[d.delta.length - 1]).toBeCloseTo(b.trace.t[b.trace.t.length - 1] - a.trace.t[a.trace.t.length - 1], 1)
    expect(d.delta[0]).toBeCloseTo(0, 3)
  })
  it('detects corners generically (unknown track) from the speed trace', () => {
    const b = bestLap(s)!
    const z = detectCorners(b.trace)
    expect(z.length).toBeGreaterThanOrEqual(4)
    expect(z.length).toBeLessThanOrEqual(7)
  })
  it('measures a later brake point when the driver brakes harder', () => {
    const t = buildTrack('brands-indy')
    const h1 = neutral(t.corners.length), h2 = neutral(t.corners.length)
    h2[1] = { ...h2[1], brakeEff: 0.6 } // Druids, timid braking
    const fast = simulateLap(t, GT3, h1, mulberry32(1)).trace
    const slow = simulateLap(t, GT3, h2, mulberry32(1)).trace
    const zones = detectCorners(fast, 'Brands Hatch Indy')
    const druids = zones.find((z) => z.name === 'Druids')!
    const mf = cornerMetrics(fast, druids), ms = cornerMetrics(slow, druids)
    expect(mf.brakePoint! - ms.brakePoint!).toBeGreaterThan(10)
    expect(ms.time).toBeGreaterThan(mf.time)
  })
  it('formats lap times', () => {
    expect(formatLapTime(83.456)).toBe('1:23.456')
    expect(formatLapTime(null)).toBe('--:--.---')
  })
})

function framesFromLaps(laps: Lap[], L: number): TelemetryFrame[] {
  const out: TelemetryFrame[] = []
  let t0 = 0
  laps.forEach((lap, k) => {
    const tr = lap.trace
    for (let i = 0; i < tr.d.length; i++) {
      out.push({ sim: 'demo', time: t0 + tr.t[i], speed: tr.speed[i], throttle: tr.throttle[i], brake: tr.brake[i], clutch: 0, steer: tr.steer[i], gear: tr.gear[i], rpm: tr.rpm[i], lapDist: tr.d[i], trackLength: L, lap: k + 1, x: tr.x[i], y: tr.y[i], track: 'Brands Hatch Indy', car: 'GT3' })
    }
    t0 += lap.time
  })
  return out
}

describe('lap recorder', () => {
  it('rebuilds laps from a frame stream with correct times', () => {
    const s = generateSession({ trackId: 'brands-indy', profile: { name: 't', skill: 0.5, inconsistency: 0.2, seed: 7 }, laps: 4 })
    const laps: Lap[] = []
    let session: Session | null = null
    const rec = new LapRecorder({ onLap: (l, ss) => { laps.push(l); session = ss } })
    framesFromLaps(s.laps, s.trackLength).forEach((f) => rec.push(f))
    // v1.2.0: lap 1 is recorded as an OUT lap (joined at session start) and never counts as timed
    expect(session!.laps[0].kind).toBe('out')
    laps.splice(0, laps.length, ...laps.filter((l) => l.kind === 'timed'))
    // first lap starts at d=0 but is not a flying lap from the recorder's point of view -> laps 2..4 complete when lap 5 starts; lap 4 finishes on flush only
    expect(laps.length).toBe(2)
    expect(laps[0].time).toBeCloseTo(s.laps[1].time, 1)
    expect(laps[1].time).toBeCloseTo(s.laps[2].time, 1)
    expect(session!.track).toBe('Brands Hatch Indy')
  })
  it('turns an iRacing .ibt file into laps', () => {
    const { frames } = parseIbt(readFileSync(join(__dirname, 'fixtures', 'iracing_sample.ibt')))
    const laps: Lap[] = []
    const rec = new LapRecorder({ onLap: (l) => laps.push(l) })
    frames.forEach((f) => rec.push(f))
    rec.flush()
    expect(laps[0].kind).toBe('out')
    laps.splice(0, laps.length, ...laps.filter((l) => l.kind === 'timed'))
    // this fixture has no LapLastLapTime channel, so Apex times laps between counter changes
    expect(laps.every((l) => l.timing === 'estimated')).toBe(true)
    expect(laps.length).toBe(2) // laps 2 and 3 are complete flying laps
    laps.forEach((l) => expect(l.time).toBeCloseTo(35.355, 1))
    expect(laps[0].sectors.length).toBe(3)
  })
  it('integrates distance when the sim gives none (GT7/Forza style)', () => {
    const s = generateSession({ trackId: 'brands-indy', profile: { name: 't', skill: 0.5, inconsistency: 0.2, seed: 9 }, laps: 4 })
    const frames = framesFromLaps(s.laps, s.trackLength).map((f) => ({ ...f, lapDist: NaN, trackLength: undefined }))
    const laps: Lap[] = []
    const rec = new LapRecorder({ onLap: (l) => laps.push(l) })
    frames.forEach((f) => rec.push(f))
    laps.splice(0, laps.length, ...laps.filter((l) => l.kind === 'timed'))
    expect(laps.length).toBe(2)
    expect(laps[0].time).toBeCloseTo(s.laps[1].time, 1)
    expect(Math.abs(laps[0].trace.d[laps[0].trace.d.length - 1] - s.trackLength)).toBeLessThan(40)
  })
})
