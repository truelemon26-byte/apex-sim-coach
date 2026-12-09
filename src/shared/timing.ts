// One-off repair for sessions recorded before v1.2.0, when laps were cut by Apex's own position
// tracking (a lap-position wrap could end a lap) and sectors were cut from the trace by distance.
// The sim's official lap times were not stored then, so they cannot be recovered. A lap is kept
// (timing 'estimated') only when its own trace is self-consistent; otherwise it is marked
// 'unreliable' — excluded from bests, Legends and coaching — instead of showing a wrong time.
import type { Lap, Session } from './types'

export const TIMING_VERSION = 2

export interface LapCheck { ok: boolean; reasons: string[]; splineJump: boolean }

/** Checks a stored lap's trace against its stored time and the track length. */
export function checkLegacyLap(l: Lap, trackLength: number, worldXY: boolean): LapCheck {
  const tr = l.trace
  const reasons: string[] = []
  let splineJump = false
  const n = tr.d.length
  if (n < 20) return { ok: false, reasons: ['Too few telemetry samples to verify the lap.'], splineJump }
  const span = tr.t[n - 1] - tr.t[0]
  // the old recorder took the time between boundaries; samples stopped when lap position went backwards
  if (Math.abs(span - l.time) > Math.max(1, l.time * 0.02)) reasons.push(`Samples cover ${span.toFixed(1)} s of a ${l.time.toFixed(1)} s lap.`)
  let xy = 0
  for (let i = 1; i < n; i++) {
    const dd = tr.d[i] - tr.d[i - 1]
    const dxy = Math.hypot(tr.x[i] - tr.x[i - 1], tr.y[i] - tr.y[i - 1])
    xy += dxy
    if (worldXY && dd > 40 && dd > dxy * 4 + 15) splineJump = true
  }
  if (splineJump) reasons.push('The sim’s lap position jumped far further than the car moved (broken track spline), so the lap boundary can’t be trusted.')
  if (worldXY && trackLength > 0 && Math.abs(xy - trackLength) / trackLength > 0.1) reasons.push(`The car covered ${(xy / 1000).toFixed(2)} km, but the track is ${(trackLength / 1000).toFixed(2)} km.`)
  return { ok: reasons.length === 0, reasons, splineJump }
}

/** Re-derives/flags lap timing for a pre-v1.2.0 session. Returns the repaired copy and whether anything changed. */
export function repairSessionTiming(s: Session): { session: Session; changed: boolean; flagged: number } {
  if (s.demo || (s.timingVersion ?? 0) >= TIMING_VERSION) return { session: s, changed: false, flagged: 0 }
  const worldXY = s.sim === 'ac' || s.sim === 'acc' || s.sim === 'iracing' || s.sim === 'rf2' || s.sim === 'lmu' || s.sim === 'ams2'
  let flagged = 0
  let spline = false
  const laps = s.laps.map((l): Lap => {
    if (l.timing) return l
    const c = checkLegacyLap(l, s.trackLength, worldXY)
    if (c.splineJump) spline = true
    if (c.ok) return { ...l, timing: 'estimated', sectorSource: l.sectors.length ? 'estimated' : undefined, kind: l.kind ?? 'timed' }
    flagged++
    return {
      ...l, kind: l.kind ?? 'timed', timing: 'unreliable', traceMismatch: true, sectors: [], sectorSource: undefined,
      timingNote: `Timing unreliable (recorded before v1.2.0, when Apex cut laps itself): ${c.reasons.join(' ')} The sim's official time wasn't stored, so this lap is excluded from bests.`
    }
  })
  return { session: { ...s, laps, timingVersion: TIMING_VERSION, splineUnreliable: s.splineUnreliable || spline || undefined }, changed: true, flagged }
}
