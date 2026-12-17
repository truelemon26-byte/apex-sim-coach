// v1.5.33 finish latch. The moment the session-end monitor says a career session is over (race distance done,
// the line under the chequered flag, or the session clock run out), the main process writes this record to
// disk: reason, laps, final position, total time, best lap and the lap list seen live. AC hanging afterwards,
// the player quitting AC by hand, the telemetry stopping, or AC writing an empty / late / no race_out.json
// can no longer turn that finished session into a DNF. A genuine early quit never latches, so it is still a DNF.
import type { TelemetryFrame } from '../types'
import type { CareerLap } from './engine'

export interface LatchLap { number: number; time: number; valid: boolean; timing: 'official' | 'estimated' }
export interface FinishLatch {
  v: 1
  tagId: string
  kind: string
  reason: string
  /** ISO time the finish was seen. */
  at: string
  track: string
  car: string | null
  targetLaps: number | null
  completedLaps: number
  position: number | null
  numCars: number | null
  bestLap: number | null
  lastLap: number | null
  totalTime: number | null
  laps: LatchLap[]
  source: 'telemetry'
}

export type TrackerFrame = Pick<TelemetryFrame, 'time' | 'lap'> & Partial<Pick<TelemetryFrame, 'lastLapTime' | 'bestLapTime' | 'lapTime' | 'position' | 'numCars' | 'lapInvalid' | 'paused' | 'simStatus'>>

/** Wait this long (sim seconds) for AC's own last-lap time before using Apex's clock. */
export const LATCH_OFFICIAL_WAIT_S = 5

/** Follows the player's laps, times and position from live frames (main process, every frame, tray or not). */
export class LiveRaceTracker {
  private lapNo = -1
  private maxCompleted = 0
  private position: number | null = null
  private numCars: number | null = null
  private simBest: number | null = null
  private curInvalid = false
  private prev: TrackerFrame | null = null
  private pending: { n: number; prevLast: number | undefined; since: number; invalid: boolean; estimate: number | null } | null = null
  readonly laps: LatchLap[] = []
  /** Bumped on every change worth persisting. */
  version = 0

  push(f: TrackerFrame) {
    if (!Number.isFinite(f.time) || !Number.isFinite(f.lap)) return
    if (f.simStatus != null && f.simStatus !== 2 && f.simStatus !== 3) { this.resolvePending(f, true); return }
    if (typeof f.position === 'number' && Number.isFinite(f.position) && f.position >= 1 && f.position !== this.position) { this.position = f.position; this.version++ }
    if (typeof f.numCars === 'number' && Number.isFinite(f.numCars) && f.numCars >= 1) this.numCars = f.numCars
    if (typeof f.bestLapTime === 'number' && f.bestLapTime > 0 && Number.isFinite(f.bestLapTime)) this.simBest = f.bestLapTime
    if (f.paused || f.simStatus === 3) { this.prev = f; return }
    this.resolvePending(f, false)
    if (f.lapInvalid) this.curInvalid = true
    const completed = Math.max(0, f.lap - 1)
    if (this.lapNo < 0) { this.lapNo = f.lap; this.prev = f; return }
    if (f.lap === this.lapNo + 1) {
      if (this.pending) this.resolvePending(f, true)
      const est = this.prev && typeof this.prev.lapTime === 'number' && this.prev.lapTime > 0 ? this.prev.lapTime : null
      this.pending = { n: completed, prevLast: this.prev?.lastLapTime, since: f.time, invalid: this.curInvalid, estimate: est }
      this.curInvalid = false
      this.lapNo = f.lap
      if (completed > this.maxCompleted) { this.maxCompleted = completed; this.version++ }
      this.resolvePending(f, false)
    } else if (f.lap !== this.lapNo) {
      // a jump: a restart (counter back down) drops laps that are no longer in this session
      if (f.lap < this.lapNo) {
        const keep = this.laps.filter((l) => l.number <= completed)
        this.laps.length = 0; this.laps.push(...keep)
        this.maxCompleted = completed
        this.version++
      }
      this.pending = null
      this.curInvalid = false
      this.lapNo = f.lap
    }
    this.prev = f
  }

  private resolvePending(f: TrackerFrame, force: boolean) {
    const p = this.pending
    if (!p) return
    const official = typeof f.lastLapTime === 'number' && Number.isFinite(f.lastLapTime) && f.lastLapTime > 0 && f.lastLapTime !== p.prevLast ? f.lastLapTime : null
    if (official != null) this.record(p.n, official, !p.invalid, 'official')
    else if (force || f.time - p.since > LATCH_OFFICIAL_WAIT_S) { if (p.estimate != null) this.record(p.n, p.estimate, !p.invalid, 'estimated') }
    else return
    this.pending = null
  }

  private record(n: number, time: number, valid: boolean, timing: LatchLap['timing']) {
    if (!(time > 0) || this.laps.some((l) => l.number === n)) return
    this.laps.push({ number: n, time: Math.round(time * 1000) / 1000, valid, timing })
    this.version++
  }

  /** Finish any lap still waiting for its official time (the session is being closed). */
  flushPending() { if (this.pending && this.pending.estimate != null) this.record(this.pending.n, this.pending.estimate, !this.pending.invalid, 'estimated'); this.pending = null }

  get completedLaps() { return this.maxCompleted }
  get hasPending() { return !!this.pending }

  snapshot(): Pick<FinishLatch, 'completedLaps' | 'position' | 'numCars' | 'bestLap' | 'lastLap' | 'totalTime' | 'laps'> {
    const laps = [...this.laps].sort((a, b) => a.number - b.number)
    const valid = laps.filter((l) => l.valid).map((l) => l.time)
    const best = this.simBest ?? (valid.length ? Math.min(...valid) : null)
    const total = laps.length && laps.length >= this.maxCompleted ? Math.round(laps.reduce((s, l) => s + l.time, 0) * 1000) / 1000 : null
    return { completedLaps: this.maxCompleted, position: this.position, numCars: this.numCars, bestLap: best, lastLap: laps.length ? laps[laps.length - 1].time : null, totalTime: total, laps }
  }
}

export function buildLatch(o: { tagId: string; kind: string; reason: string; track: string; car?: string | null; targetLaps?: number | null; at?: string }, t: LiveRaceTracker): FinishLatch {
  return { v: 1, tagId: o.tagId, kind: o.kind, reason: o.reason, at: o.at ?? new Date().toISOString(), track: o.track, car: o.car ?? null, targetLaps: o.targetLaps && o.targetLaps > 0 ? o.targetLaps : null, ...t.snapshot(), source: 'telemetry' }
}

/** Reads a latch from untrusted JSON (a file on disk). Null when it is not a valid latch for this launch. */
export function parseLatch(raw: unknown, tagId?: string): FinishLatch | null {
  if (!raw || typeof raw !== 'object') return null
  const l = raw as FinishLatch
  if (l.v !== 1 || typeof l.tagId !== 'string' || typeof l.reason !== 'string' || !l.reason) return null
  if (tagId && l.tagId !== tagId) return null
  const laps = Array.isArray(l.laps) ? l.laps.filter((x) => x && Number.isFinite(x.number) && Number.isFinite(x.time) && x.time > 0) : []
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return { ...l, laps, completedLaps: num(l.completedLaps) ?? 0, position: num(l.position), numCars: num(l.numCars), bestLap: num(l.bestLap), lastLap: num(l.lastLap), totalTime: num(l.totalTime), targetLaps: num(l.targetLaps) }
}

/** Career laps from a latch, for a finished session whose result file is missing or has no laps. */
export function latchCareerLaps(l: FinishLatch, sessionId: string, car: string, fixture = false): CareerLap[] {
  return l.laps.map((x) => ({ n: x.number, time: x.time, valid: x.valid, timing: x.timing, sessionId, car, sim: 'ac' as const, ...(fixture ? { fixture: true } : {}) }))
}

/** Moves the player's row to their real finishing position and renumbers the rest (pace-target tables). */
export function placePlayer<T extends { me?: boolean; position: number }>(table: T[], position: number): T[] {
  const me = table.find((r) => r.me)
  if (!me || !(position >= 1)) return table
  const others = table.filter((r) => !r.me).sort((a, b) => a.position - b.position)
  const at = Math.min(Math.max(1, Math.round(position)), others.length + 1) - 1
  const order = [...others.slice(0, at), me, ...others.slice(at)]
  return order.map((r, i) => ({ ...r, position: i + 1 }))
}
