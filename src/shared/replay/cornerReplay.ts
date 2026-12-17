// Phase 2 · B1 telemetry corner replay. Pure helpers behind the replay player in the Coach / session debrief:
// the car marker moves along the REAL recorded world coordinates (trace.x / trace.y) of a lap, with the recorded speed,
// throttle, brake, gear and steering at each moment, plus the time delta to the session's best lap. Nothing is invented:
// a lap without a usable position trace (missing, NaN or flat coordinates) gives an empty replay with a reason, and the
// UI shows that instead of a drawing.
import type { Lap, LapTrace, Session } from '../types'
import { detectCorners, type CornerZone } from '../analysis/corners'
import { idxAt } from '../analysis/interp'
import { validLaps } from '../analysis/laps'

export const REPLAY_SPEEDS = [0.5, 1, 2] as const
export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number]
export const REPLAY_EMPTY_NO_SESSION = 'Pick a session with recorded laps to replay a corner.'
export const REPLAY_EMPTY_NO_TRACE = 'This session has no recorded car position trace, so there is nothing to replay. Laps recorded through shared memory (Assetto Corsa) include the car\'s world position.'
/** minimum usable samples for a replay */
export const MIN_REPLAY_SAMPLES = 20

export interface ReplayFrame { t: number; d: number; x: number; y: number; speedKmh: number; throttle: number; brake: number; gear: number; steer: number; delta: number | null }
export interface ReplayCorner { index: number; name: string; direction: 'left' | 'right'; start: number; apex: number; end: number; tStart: number; tApex: number; tEnd: number }
export interface ReplayView { x: number; y: number; w: number; h: number }
export interface Replay {
  ok: boolean
  reason: string | null
  lapNumber: number | null
  bestLapNumber: number | null
  duration: number
  frames: ReplayFrame[]
  corners: ReplayCorner[]
  /** SVG path of the recorded line, in the same coordinates as the frames */
  path: string
  view: ReplayView
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const empty = (reason: string, lapNumber: number | null = null): Replay => ({ ok: false, reason, lapNumber, bestLapNumber: null, duration: 0, frames: [], corners: [], path: '', view: { x: 0, y: 0, w: 1, h: 1 } })

/** True when a lap trace carries real, varying world coordinates on enough samples. */
export function hasPositionTrace(tr: LapTrace | undefined | null): boolean {
  if (!tr || !Array.isArray(tr.x) || !Array.isArray(tr.y) || !Array.isArray(tr.t)) return false
  const n = Math.min(tr.x.length, tr.y.length, tr.t.length)
  if (n < MIN_REPLAY_SAMPLES) return false
  let good = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < n; i++) {
    const x = tr.x[i], y = tr.y[i]
    if (!finite(x) || !finite(y)) continue
    good++
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y
  }
  // flat / zeroed channels (sims that publish no position) are not a track
  return good >= MIN_REPLAY_SAMPLES && Math.max(maxX - minX, maxY - minY) > 5
}

/** Laps that can be replayed (recorded position trace present), best first. */
export function replayableLaps(s: Session | null | undefined): Lap[] {
  if (!s) return []
  return s.laps.filter((l) => hasPositionTrace(l.trace)).sort((a, b) => (a.valid === b.valid ? a.time - b.time : a.valid ? -1 : 1))
}

function bestTraced(s: Session): Lap | null {
  const laps = validLaps(s).filter((l) => hasPositionTrace(l.trace))
  return laps.length ? laps.reduce((a, b) => (b.time < a.time ? b : a)) : null
}

/** Time into the reference lap at a lap distance (linear between samples). */
function refTimeAt(ref: LapTrace, d: number): number | null {
  if (!ref.d.length) return null
  if (d < ref.d[0] || d > ref.d[ref.d.length - 1]) return null
  const i = idxAt(ref.d, d)
  const j = Math.min(ref.d.length - 1, i + 1)
  const span = ref.d[j] - ref.d[i]
  const k = span > 0 ? (d - ref.d[i]) / span : 0
  return ref.t[i] + (ref.t[j] - ref.t[i]) * k
}

/**
 * Build the replay of one lap (default: the best valid lap with a position trace). Only samples with finite coordinates
 * and a finite time are used; the world Y (forward) axis is flipped for screen drawing.
 */
export function buildReplay(s: Session | null | undefined, lapNumber?: number | null): Replay {
  if (!s || !s.laps?.length) return empty(REPLAY_EMPTY_NO_SESSION)
  const pick = lapNumber != null ? s.laps.find((l) => l.number === lapNumber) : (bestTraced(s) ?? replayableLaps(s)[0])
  if (!pick || !hasPositionTrace(pick.trace)) return empty(REPLAY_EMPTY_NO_TRACE, pick?.number ?? null)
  const tr = pick.trace
  const best = bestTraced(s)
  const ref = best && best !== pick ? best.trace : null
  const n = Math.min(tr.x.length, tr.y.length, tr.t.length, tr.d.length)
  const frames: ReplayFrame[] = []
  const t0 = tr.t.find(finite) ?? 0
  const refT0 = ref ? (ref.t.find(finite) ?? 0) : 0
  for (let i = 0; i < n; i++) {
    const x = tr.x[i], y = tr.y[i], t = tr.t[i]
    if (!finite(x) || !finite(y) || !finite(t)) continue
    const tt = t - t0
    if (frames.length && tt < frames[frames.length - 1].t) continue // time must not run backwards
    const rt = ref ? refTimeAt(ref, tr.d[i]) : null
    frames.push({
      t: tt, d: finite(tr.d[i]) ? tr.d[i] : 0, x, y: -y,
      speedKmh: finite(tr.speed?.[i]) ? tr.speed[i] * 3.6 : 0,
      throttle: finite(tr.throttle?.[i]) ? tr.throttle[i] : 0,
      brake: finite(tr.brake?.[i]) ? tr.brake[i] : 0,
      gear: finite(tr.gear?.[i]) ? tr.gear[i] : 0,
      steer: finite(tr.steer?.[i]) ? tr.steer[i] : 0,
      delta: rt == null ? null : +(tt - (rt - refT0)).toFixed(3)
    })
  }
  if (frames.length < MIN_REPLAY_SAMPLES) return empty(REPLAY_EMPTY_NO_TRACE, pick.number)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const f of frames) { if (f.x < minX) minX = f.x; if (f.x > maxX) maxX = f.x; if (f.y < minY) minY = f.y; if (f.y > maxY) maxY = f.y }
  const pad = Math.max(maxX - minX, maxY - minY) * 0.06 + 1
  const view = { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 }
  const step = Math.max(1, Math.floor(frames.length / 1500))
  let path = ''
  for (let i = 0; i < frames.length; i += step) path += (i === 0 ? 'M' : 'L') + frames[i].x.toFixed(1) + ' ' + frames[i].y.toFixed(1)
  const zones: CornerZone[] = (() => { try { return detectCorners(tr, s.track, s.trackId).filter((z) => !z.flat) } catch { return [] } })()
  const timeAtD = (d: number) => { let lo = 0; while (lo < frames.length - 1 && frames[lo].d < d) lo++; return frames[lo].t }
  const corners: ReplayCorner[] = zones.map((z) => ({ index: z.index, name: z.name, direction: z.direction, start: z.start, apex: z.apex, end: z.end, tStart: timeAtD(z.start), tApex: timeAtD(z.apex), tEnd: timeAtD(z.end) }))
  return { ok: true, reason: null, lapNumber: pick.number, bestLapNumber: best?.number ?? null, duration: frames[frames.length - 1].t, frames, corners, path, view }
}

/** The replay state at a playback time (linear interpolation between recorded samples, clamped to the lap). */
export function frameAt(r: Pick<Replay, 'frames'>, t: number): ReplayFrame | null {
  const f = r.frames
  if (!f.length) return null
  if (!(t > f[0].t)) return f[0]
  if (t >= f[f.length - 1].t) return f[f.length - 1]
  let lo = 0, hi = f.length - 1
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f[mid].t <= t) lo = mid; else hi = mid }
  const a = f[lo], b = f[hi]
  const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0
  const mix = (p: number, q: number) => p + (q - p) * k
  return { t, d: mix(a.d, b.d), x: mix(a.x, b.x), y: mix(a.y, b.y), speedKmh: mix(a.speedKmh, b.speedKmh), throttle: mix(a.throttle, b.throttle), brake: mix(a.brake, b.brake), gear: k < 0.5 ? a.gear : b.gear, steer: mix(a.steer, b.steer), delta: a.delta == null || b.delta == null ? (a.delta ?? b.delta) : mix(a.delta, b.delta) }
}

/** Advance playback: wall-clock milliseconds × speed, clamped to the lap or a corner window. Returns the new time and whether it ended. */
export function advancePlayback(t: number, dtMs: number, speed: number, end: number, start = 0): { t: number; ended: boolean } {
  const s = (REPLAY_SPEEDS as readonly number[]).includes(speed) ? speed : 1
  const next = Math.max(start, t) + (Math.max(0, dtMs) / 1000) * s
  return next >= end ? { t: end, ended: true } : { t: next, ended: false }
}

/** Playback window for a corner (a second either side of the zone so the braking point and the exit are visible). */
export function cornerWindow(r: Pick<Replay, 'corners' | 'duration'>, index: number | null): { start: number; end: number } {
  const c = index == null ? null : r.corners.find((x) => x.index === index)
  if (!c) return { start: 0, end: r.duration }
  return { start: Math.max(0, c.tStart - 1), end: Math.min(r.duration, c.tEnd + 1) }
}

export const gearLabel = (g: number) => (g < 0 ? 'R' : g === 0 ? 'N' : String(Math.round(g)))
export const fmtDelta = (d: number | null) => (d == null ? '—' : (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d).toFixed(2) + 's')
