// Phase 2 · B4 coaching loop: debrief → weakest area → the matching Motorsport Academy drill.
//
// The weakest area is read from the session's REAL data, in this order:
//   1. corner traces (cornerDebrief): the corner with the most time available, and what cost the time there (braking too
//      early, lock-ups, apex speed, late throttle, wheelspin, exit speed)
//   2. without two comparable traced laps: clean lap-time consistency and track-limit / invalid-lap counts
// Each weakness maps to one Academy module week (month + week id) whose lesson and drill train exactly that skill. With
// no usable data the loop says so and recommends nothing (it never guesses).
import type { Session } from '../types'
import { cornerDebrief, type CornerRow } from './cornerDebrief'
import { consistency, isTimedLap, validLaps } from '../analysis/laps'
import { PROGRAMME } from '../programme/curriculum'
import { academyModule } from '../programme/academy'

export type WeaknessKind = 'braking-early' | 'lockup' | 'apex-speed' | 'late-throttle' | 'wheelspin' | 'exit-speed' | 'corner-line' | 'consistency' | 'track-limits'
export const WEAKNESS_DRILL: Record<WeaknessKind, { weekId: string; label: string }> = {
  'braking-early': { weekId: 'm3w2', label: 'Braking too early' },
  lockup: { weekId: 'm3w3', label: 'Lock-ups under braking' },
  'apex-speed': { weekId: 'm4w2', label: 'Apex speed' },
  'late-throttle': { weekId: 'm5w1', label: 'Late or hesitant throttle' },
  wheelspin: { weekId: 'm5w2', label: 'Wheelspin on exit' },
  'exit-speed': { weekId: 'm5w4', label: 'Exit speed' },
  'corner-line': { weekId: 'm2w3', label: 'Line through the corner' },
  consistency: { weekId: 'm2w4', label: 'Lap-to-lap consistency' },
  'track-limits': { weekId: 'm2w1', label: 'Track limits' }
}
export const COACHING_EMPTY = 'Drive a few clean laps in one session and the debrief will point you at the Academy drill that fixes your weakest area.'

export interface CoachingRecommendation {
  ok: boolean
  message: string | null
  kind: WeaknessKind | null
  /** 'corners' = measured from corner traces; 'laps' = lap-time consistency / invalid laps */
  basis: 'corners' | 'laps' | null
  corner: string | null
  evidence: string[]
  month: number | null
  weekId: string | null
  moduleTitle: string | null
  moduleCode: string | null
  weekTitle: string | null
  drillTitle: string | null
}

const none = (message: string): CoachingRecommendation => ({ ok: false, message, kind: null, basis: null, corner: null, evidence: [], month: null, weekId: null, moduleTitle: null, moduleCode: null, weekTitle: null, drillTitle: null })

function withDrill(kind: WeaknessKind, basis: 'corners' | 'laps', corner: string | null, evidence: string[]): CoachingRecommendation {
  const weekId = WEAKNESS_DRILL[kind].weekId
  const month = Number(/^m(\d+)w/.exec(weekId)![1])
  const week = PROGRAMME[month - 1]?.weeks.find((w) => w.id === weekId)
  const mod = academyModule(month)
  return { ok: true, message: null, kind, basis, corner, evidence, month, weekId, moduleTitle: mod?.title ?? PROGRAMME[month - 1]?.title ?? null, moduleCode: mod?.code ?? null, weekTitle: week?.title ?? null, drillTitle: week?.drill.title ?? null }
}

/** What cost the time in a corner, from the measured deltas (largest effect wins). */
export function classifyCorner(r: CornerRow): { kind: WeaknessKind; evidence: string[] } {
  const ev: string[] = [`${r.name}: ${r.gain.toFixed(2)}s a lap available against your best lap`]
  const score: [WeaknessKind, number, string | null][] = [
    ['lockup', r.lockup >= 0.3 ? r.lockup * 2 : 0, r.lockup >= 0.3 ? `front lock-up peaks at ${Math.round(r.lockup * 100)}%` : null],
    ['braking-early', r.brakeDelta != null && r.brakeDelta < -5 ? Math.min(2, -r.brakeDelta / 12) : 0, r.brakeDelta != null && r.brakeDelta < -5 ? `braking ${Math.round(-r.brakeDelta)} m earlier than on your best lap` : null],
    ['apex-speed', r.apexSpeedLoss > 2 ? Math.min(2, r.apexSpeedLoss / 5) : 0, r.apexSpeedLoss > 2 ? `${r.apexSpeedLoss.toFixed(1)} km/h less apex speed` : null],
    ['wheelspin', r.wheelspin >= 0.3 ? r.wheelspin * 2 : 0, r.wheelspin >= 0.3 ? `wheelspin peaks at ${Math.round(r.wheelspin * 100)}% on exit` : null],
    ['late-throttle', (r.pickupDelta != null && r.pickupDelta > 5 ? Math.min(2, r.pickupDelta / 12) : 0) + (r.throttleLifts > 0 ? 0.5 : 0), r.pickupDelta != null && r.pickupDelta > 5 ? `throttle ${Math.round(r.pickupDelta)} m later${r.throttleLifts ? ` with ${r.throttleLifts} lift${r.throttleLifts > 1 ? 's' : ''}` : ''}` : r.throttleLifts ? `${r.throttleLifts} throttle lift${r.throttleLifts > 1 ? 's' : ''} after picking up` : null],
    ['exit-speed', r.exitSpeedLoss > 3 ? Math.min(2, r.exitSpeedLoss / 6) : 0, r.exitSpeedLoss > 3 ? `${r.exitSpeedLoss.toFixed(1)} km/h slower on exit` : null]
  ]
  score.sort((a, b) => b[1] - a[1])
  const top = score[0]
  if (top[1] <= 0) return { kind: 'corner-line', evidence: ev }
  return { kind: top[0], evidence: [...ev, ...score.filter((x) => x[1] > 0 && x[2]).slice(0, 2).map((x) => x[2]!)] }
}

/** The weakest area of a real session and the Academy drill that trains it. */
export function coachingRecommendation(s: Session | null | undefined): CoachingRecommendation {
  if (!s || !s.laps?.length || s.demo) return none(COACHING_EMPTY)
  const d = cornerDebrief(s)
  if (d.ok && d.rows.length) {
    const worst = [...d.rows].sort((a, b) => b.gain - a.gain)[0]
    if (worst.gain >= 0.05) { const c = classifyCorner(worst); return withDrill(c.kind, 'corners', worst.name, c.evidence) }
  }
  // no comparable corner traces: clean lap data only
  const timed = s.laps.filter((l) => l.time > 0 && l.kind !== 'out' && l.kind !== 'in' && l.timing !== 'unreliable')
  if (timed.length < 3) return none(COACHING_EMPTY)
  const invalid = timed.filter((l) => !l.valid).length
  const wide = timed.filter((l) => (l.maxWheelsOut ?? 0) >= 3).length
  if (invalid / timed.length >= 0.3 || wide >= 2) {
    const ev = [`${invalid} of ${timed.length} timed laps invalidated`]
    if (wide) ev.push(`${wide} lap${wide > 1 ? 's' : ''} with three or more wheels off the track`)
    return withDrill('track-limits', 'laps', null, ev)
  }
  const cons = consistency(s)
  const valid = validLaps(s).filter(isTimedLap)
  if (cons != null && cons < 85 && valid.length >= 3) {
    const times = valid.map((l) => l.time)
    return withDrill('consistency', 'laps', null, [`consistency ${cons}/100 over ${valid.length} clean laps`, `${(Math.max(...times) - Math.min(...times)).toFixed(2)}s between your fastest and slowest clean lap`])
  }
  if (d.ok) return none('No clear weak spot in this session: every corner is within 0.05s of your best lap. Keep building laps.')
  return none(COACHING_EMPTY)
}
