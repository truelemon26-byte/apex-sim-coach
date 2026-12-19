// v1.5.33 corner-by-corner debrief: the best lap against the player's other valid laps, corner by corner.
// Corners are segmented from the best lap's speed / braking profile (detectCorners). Every number is measured
// from the recorded traces; the gain per corner is the median time the other laps lost there. With fewer than
// two valid laps that have full traces there is nothing to compare, and the debrief says so.
import type { Lap, Session } from '../types'
import { cornerMetrics, detectCorners, type CornerMetrics } from '../analysis/corners'
import { median } from '../analysis/interp'
import { validLaps } from '../analysis/laps'
import { telemetryFindings } from './telemetryInsights'

export interface CornerRow {
  index: number
  name: string
  direction: 'left' | 'right'
  /** seconds through the corner on the best lap and the median of the other laps */
  timeBest: number
  timeOthers: number
  /** seconds per lap available here: median other-lap time minus best-lap time (never negative) */
  gain: number
  /** metres; negative = the other laps braked earlier than the best lap */
  brakeDelta: number | null
  /** km/h; positive = the best lap carried more apex speed */
  apexSpeedLoss: number
  /** metres; positive = the other laps picked up the throttle later */
  pickupDelta: number | null
  exitSpeedLoss: number
  lockup: number
  wheelspin: number
  throttleLifts: number
  advice: string[]
}
export interface CornerDebrief {
  ok: boolean
  message: string | null
  bestLap: number | null
  lapsCompared: number[]
  rows: CornerRow[]
  totalGain: number
  /** tyre / brake temperature notes from the car channels (measured) */
  carNotes: string[]
}

export const CORNER_DEBRIEF_EMPTY = 'Drive at least two clean, complete laps in one session for a corner-by-corner comparison.'
const kmh = (ms: number) => ms * 3.6
const r1 = (x: number) => Math.round(x * 10) / 10
const med = (xs: number[]) => (xs.length ? median(xs) : NaN)
const traced = (l: Lap) => !!l.trace && l.trace.d.length >= 50 && !l.traceMismatch

export function cornerDebrief(s: Session | null | undefined): CornerDebrief {
  const empty = (message: string): CornerDebrief => ({ ok: false, message, bestLap: null, lapsCompared: [], rows: [], totalGain: 0, carNotes: [] })
  if (!s) return empty(CORNER_DEBRIEF_EMPTY)
  const laps = validLaps(s).filter(traced)
  if (laps.length < 2) return empty(CORNER_DEBRIEF_EMPTY)
  const best = laps.reduce((a, b) => (b.time < a.time ? b : a))
  const others = laps.filter((l) => l !== best)
  const maxRpm = best.trace.rpm.reduce((m, v) => (Number.isFinite(v) && v > m ? v : m), 0) * 1.02 || 8000
  const zones = detectCorners(best.trace, s.track, s.trackId).filter((z) => !z.flat)
  const rows: CornerRow[] = []
  for (const z of zones) {
    let b: CornerMetrics, os: CornerMetrics[]
    try { b = cornerMetrics(best.trace, z, maxRpm); os = others.map((l) => cornerMetrics(l.trace, z, maxRpm)) } catch { continue }
    const okO = os.filter((m) => Number.isFinite(m.time) && m.time > 0)
    if (!okO.length || !Number.isFinite(b.time)) continue
    const timeOthers = med(okO.map((m) => m.time))
    const brakes = okO.map((m) => m.brakePoint).filter((v): v is number => v != null)
    const pickups = okO.map((m) => m.throttlePickup).filter((v): v is number => v != null)
    const row: CornerRow = {
      index: z.index, name: z.name, direction: z.direction,
      timeBest: Math.round(b.time * 1000) / 1000, timeOthers: Math.round(timeOthers * 1000) / 1000,
      gain: Math.max(0, Math.round((timeOthers - b.time) * 1000) / 1000),
      brakeDelta: b.brakePoint != null && brakes.length ? r1(med(brakes) - b.brakePoint) : null,
      apexSpeedLoss: r1(kmh(b.minSpeed - med(okO.map((m) => m.minSpeed)))),
      pickupDelta: b.throttlePickup != null && pickups.length ? r1(med(pickups) - b.throttlePickup) : null,
      exitSpeedLoss: r1(kmh(b.exitSpeed - med(okO.map((m) => m.exitSpeed)))),
      lockup: Math.max(...okO.map((m) => m.lockup)),
      wheelspin: Math.max(...okO.map((m) => m.wheelspin)),
      throttleLifts: med(okO.map((m) => m.throttleLifts)) - b.throttleLifts,
      advice: []
    }
    const a = row.advice
    if (row.brakeDelta != null && row.brakeDelta < -5) a.push('You braked about ' + Math.round(-row.brakeDelta) + ' m earlier than on your best lap. Use your best-lap braking marker.')
    else if (row.brakeDelta != null && row.brakeDelta > 5 && row.apexSpeedLoss > 1) a.push('You braked about ' + Math.round(row.brakeDelta) + ' m later than on your best lap and lost apex speed: brake at the best-lap marker and release earlier.')
    if (row.apexSpeedLoss > 2) a.push('Your best lap carried ' + row.apexSpeedLoss.toFixed(1) + ' km/h more at the apex. Release the brake more gently into the turn to keep that speed.')
    if (row.pickupDelta != null && row.pickupDelta > 5) a.push('You picked up the throttle about ' + Math.round(row.pickupDelta) + ' m later than on your best lap. Commit to the throttle once the car is pointed at the exit.')
    if (row.throttleLifts >= 1) a.push('You lifted and re-applied the throttle on exit. That hesitation costs drive: one smooth squeeze.')
    if (row.lockup > 0.5) a.push('A wheel locked under braking here. Ease the initial brake pressure a touch.')
    if (row.wheelspin > 0.5) a.push('Wheelspin on the exit. Be more progressive with the throttle until the steering unwinds.')
    if (row.exitSpeedLoss > 3 && !a.length) a.push('Your exit was ' + row.exitSpeedLoss.toFixed(1) + ' km/h slower than on your best lap. A later apex gives a straighter, faster exit.')
    if (row.gain >= 0.02 || a.length) rows.push(row)
  }
  rows.sort((x, y) => y.gain - x.gain)
  const carNotes = telemetryFindings(s.laps).filter((f) => f.id.startsWith('car-brakes') || f.id.startsWith('car-tyres') || f.id.startsWith('car-camber')).map((f) => f.title + ': ' + f.advice)
  return { ok: true, message: rows.length ? null : 'Your laps matched your best lap closely in every corner.', bestLap: best.number, lapsCompared: others.map((l) => l.number), rows, totalGain: Math.round(rows.reduce((t, r) => t + r.gain, 0) * 1000) / 1000, carNotes }
}
