// FIXTURE telemetry for the Phase 2/3 tests. Synthetic laps on a FIXTURE circuit (a circle, three braking zones).
// Never shown to Liam and never written to a real profile: every id and track name says FIXTURE.
import type { Lap, LapTrace, Session } from '../../src/shared/types'

export const FIXTURE_TRACK_LENGTH = 2400
const CORNERS = [600, 1300, 2000]

/** Speed (m/s) at distance d. `slow` = corner index driven slower / braked earlier on this lap. */
function speedAt(d: number, o: { slow?: number; early?: number }) {
  let v = 60
  CORNERS.forEach((c, i) => {
    const early = o.slow === i ? (o.early ?? 25) : 0
    const k = Math.max(0, 1 - Math.abs(d - (c - early / 2)) / (110 + early))
    const depth = o.slow === i ? 38 : 34
    v = Math.min(v, 60 - depth * k)
  })
  return v
}

export function fixtureTrace(o: { slow?: number; early?: number; xy?: boolean } = {}): LapTrace {
  const tr: LapTrace = { d: [], t: [], speed: [], throttle: [], brake: [], steer: [], gear: [], rpm: [], x: [], y: [] }
  const R = FIXTURE_TRACK_LENGTH / (2 * Math.PI)
  let t = 0
  for (let d = 0; d <= FIXTURE_TRACK_LENGTH; d += 5) {
    const v = speedAt(d, o)
    const next = speedAt(d + 5, o)
    if (d > 0) t += 5 / v
    tr.d.push(d); tr.t.push(+t.toFixed(4)); tr.speed.push(v)
    const braking = next < v - 0.05
    tr.brake.push(braking ? 0.8 : 0); tr.throttle.push(braking ? 0 : next > v + 0.05 ? 0.9 : 1)
    tr.steer.push(CORNERS.some((c) => Math.abs(d - c) < 80) ? 45 : 2)
    tr.gear.push(v < 30 ? 2 : v < 45 ? 3 : 4); tr.rpm.push(4000 + v * 50)
    const a = (d / FIXTURE_TRACK_LENGTH) * 2 * Math.PI
    tr.x.push(o.xy === false ? 0 : +(R * Math.cos(a)).toFixed(3)); tr.y.push(o.xy === false ? 0 : +(R * Math.sin(a)).toFixed(3))
  }
  return tr
}

export function fixtureLap(number: number, o: { slow?: number; early?: number; xy?: boolean; valid?: boolean } = {}): Lap {
  const trace = fixtureTrace(o)
  return { id: `FIXTURE-lap-${number}`, number, time: trace.t[trace.t.length - 1], sectors: [], valid: o.valid ?? true, trace, kind: 'timed', timing: 'official' }
}

export function fixtureSession(laps: Lap[], o: Partial<Session> = {}): Session {
  return { id: 'FIXTURE-session-1', sim: 'ac', track: 'FIXTURE Circuit', trackLength: FIXTURE_TRACK_LENGTH, car: 'FIXTURE car', type: 'practice', date: '2026-12-01T10:00:00.000Z', laps, notes: 'FIXTURE', ...o } as Session
}
