// Driving time: minutes a sim is connected and sending live telemetry (paused / menus excluded),
// accumulated per local calendar day. Demo mode never counts. Attendance, streaks and "days
// learned" are based on this, not on opening the app.
import type { Progress, SessionSummary } from '../types'
import { dayKey } from './levels'

/** Ignore gaps longer than this between frames (disconnects, alt-tab stalls). */
export const MAX_FRAME_GAP_MS = 3000
/** Ignore implausibly large gaps measured on the sim clock too (session restarts). */
const MAX_SIM_GAP_S = 5

export interface DrivingTick {
  source: string
  sim: string
  paused?: boolean
  /** Sim clock seconds (monotonic within a session) when available. */
  simTime?: number
}

interface Last { wall: number; simTime?: number; source: string }

/**
 * Accumulates connected seconds from the live telemetry stream. Uses the sim clock when both frames
 * carry one (so a paused-but-streaming sim doesn't add time), otherwise the wall clock.
 */
export class DrivingTimeTracker {
  private last: Last | null = null
  private pending: Record<string, number> = {}

  constructor(private now: () => number = () => Date.now()) {}

  /** Feed every accepted frame. Returns seconds credited by this frame. */
  frame(t: DrivingTick): number {
    const wall = this.now()
    if (t.source === 'demo' || t.sim === 'demo') { this.last = null; return 0 }
    const prev = this.last
    this.last = { wall, simTime: t.simTime, source: t.source }
    if (t.paused) return 0
    if (!prev || prev.source !== t.source) return 0
    let dt: number
    if (t.simTime !== undefined && prev.simTime !== undefined && isFinite(t.simTime) && isFinite(prev.simTime)) {
      dt = t.simTime - prev.simTime
      if (dt < 0 || dt > MAX_SIM_GAP_S) return 0
    } else {
      dt = (wall - prev.wall) / 1000
      if (dt < 0 || dt > MAX_FRAME_GAP_MS / 1000) return 0
    }
    const k = dayKey(new Date(wall))
    this.pending[k] = (this.pending[k] ?? 0) + dt
    return dt
  }

  /** Returns and clears seconds accumulated since the last drain. */
  drain(): Record<string, number> {
    const p = this.pending
    this.pending = {}
    return p
  }

  hasPending() { return Object.keys(this.pending).length > 0 }
}

/** Merges per-day seconds into progress.driving (never overwrites with less). */
export function addDriving(progress: Progress, add: Record<string, number>): Progress {
  const driving = { ...(progress.driving ?? {}) }
  for (const [k, v] of Object.entries(add)) if (v > 0) driving[k] = Math.round(((driving[k] ?? 0) + v) * 10) / 10
  return { ...progress, driving }
}

const isDemo = (s: { demo?: boolean; sim?: string }) => !!s.demo || s.sim === 'demo'

/**
 * Migration for stored progress: earlier versions counted app opens (progress.logins). Those days are
 * no longer attendance. Where a real (non-demo) recorded session exists on a day, its recorded lap
 * time is used as an estimate of driving time (the best we have for past sessions).
 */
export function migrateDriving(progress: Progress, sessions: SessionSummary[]): { progress: Progress; changed: boolean } {
  if (progress.drivingMigrated) return { progress, changed: false }
  const driving = { ...(progress.driving ?? {}) }
  for (const s of sessions) {
    if (isDemo(s)) continue
    const k = dayKey(s.date)
    driving[k] = Math.round(((driving[k] ?? 0) + (s.seatTime ?? 0)) * 10) / 10
  }
  for (const k of Object.keys(driving)) if (!(driving[k] > 0)) delete driving[k]
  const { logins: _legacy, ...rest } = progress
  return { progress: { ...rest, driving, drivingMigrated: true, legacyLogins: progress.logins ?? progress.legacyLogins }, changed: true }
}
