import type { Lap, Session, SessionSummary } from '../types'
import { mean, std } from './interp'

/** A lap that counts for times: valid, a real timed lap (not out/in) and with verified timing. */
export const isTimedLap = (l: Lap) => l.valid && l.time > 0 && l.kind !== 'out' && l.kind !== 'in' && l.timing !== 'unreliable'
/** v1.4.4: why a lap is not a timed lap, in plain words (null when it counts). Older laps have no stored
 * reason, so it is derived from the lap's flags. */
export function lapExclusion(l: Lap): string | null {
  if (isTimedLap(l)) return null
  if (l.exclusion) return l.exclusion
  if (l.timing === 'unreliable') return l.timingNote ?? 'Timing unreliable: the lap time could not be verified.'
  if (!(l.time > 0)) return 'No lap time was recorded.'
  if (l.kind === 'out') return 'Out-lap: it started in the pits or part-way round, so it was not a flying lap.'
  if (l.kind === 'in') return 'In-lap: it ended in the pits.'
  if (!l.valid) return 'The sim flagged this lap invalid (track limits or a cut).'
  return 'Not a timed lap.'
}

/** Signed seconds for the UI that never reads "-0.00": tiny or unknown values show without a minus. */
export function formatGain(v: number | null | undefined, digits = 2): string {
  if (v == null || !isFinite(v)) return '—'
  const r = Number(v.toFixed(digits))
  return r > 0 ? `\u2212${r.toFixed(digits)}` : (0).toFixed(digits)
}

/** Sector times worth showing/comparing (sim splits, or estimated from a trace that matched the lap). */
export const hasTrustedSectors = (l: Lap) => l.sectors.length > 0 && !l.traceMismatch && l.timing !== 'unreliable'

export function validLaps(s: Session): Lap[] {
  const v = s.laps.filter(isTimedLap)
  if (v.length < 3) return v
  // drop outliers (spins, pit laps) > 107% of best
  const best = Math.min(...v.map((l) => l.time))
  return v.filter((l) => l.time <= best * 1.07)
}

export function bestLap(s: Session): Lap | null {
  const v = validLaps(s)
  if (!v.length) return null
  return v.reduce((a, b) => (b.time < a.time ? b : a))
}

export function bestSectors(s: Session): number[] {
  const v = validLaps(s).filter(hasTrustedSectors)
  if (!v.length) return []
  const n = Math.max(...v.map((l) => l.sectors.length))
  return Array.from({ length: n }, (_, i) => Math.min(...v.map((l) => l.sectors[i] ?? Infinity)))
}

export function theoreticalBest(s: Session): number | null {
  const bs = bestSectors(s)
  if (!bs.length || bs.some((x) => !isFinite(x))) return null
  return bs.reduce((a, b) => a + b, 0)
}

/** Consistency score 0..100 from the coefficient of variation of valid lap times. */
export function consistency(s: Session): number | null {
  const v = validLaps(s)
  if (v.length < 3) return null
  const times = v.map((l) => l.time)
  const cv = std(times) / mean(times)
  return Math.round(Math.max(0, Math.min(100, 100 - (cv * 100 - 0.2) * 45)))
}

export function lapStats(s: Session) {
  const v = validLaps(s)
  const times = v.map((l) => l.time)
  return {
    valid: v.length,
    total: s.laps.length,
    best: times.length ? Math.min(...times) : null,
    average: times.length ? mean(times) : null,
    std: times.length > 1 ? std(times) : null,
    theoretical: theoreticalBest(s),
    consistency: consistency(s)
  }
}

export function summarise(s: Session): SessionSummary {
  const b = bestLap(s)
  return {
    id: s.id, sim: s.sim, track: s.track, car: s.car, type: s.type, date: s.date,
    lapCount: s.laps.length,
    trackKey: s.trackKey,
    seatTime: Math.round(s.laps.reduce((a, l) => a + l.time, 0)),
    bestLap: b ? b.time : null,
    theoreticalBest: theoreticalBest(s),
    consistency: consistency(s),
    demo: s.demo
  }
}

export function formatLapTime(t: number | null | undefined, digits = 3): string {
  if (t == null || !isFinite(t) || t <= 0) return '--:--.---'
  const m = Math.floor(t / 60)
  const s = t - m * 60
  return `${m}:${s.toFixed(digits).padStart(digits + 3, '0')}`
}

export function formatDelta(d: number, digits = 3): string {
  if (!isFinite(d)) return '—'
  return `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(digits)}`
}
