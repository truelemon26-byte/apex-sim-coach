// End a career session when the distance, the clock, or the line under the chequered flag
// says it is over — and close Assetto Corsa only after the car has been stopped in the pit
// lane. Closing at speed crashes the game. A stop on track, or a pause, is not the end.
//
// The main process watches AC shared memory (adapters → TelemetryFrame):
//   • a race is finished when the player's own completed laps reach the count Apex launched
//     (a stale numberOfLaps from telemetry must not stretch or shorten it), or when the
//     player crosses the line while the chequered flag is already out. Being lapped does
//     not make that a DNF. A flag while the lap is still being driven is not the finish.
//     Apex does not wait for the rest of the field.
//   • practice and qualifying finish when that clock reaches zero or goes negative
//     ("session over", no flag). A pause with minutes still left is not the end.
//     When AC leaves live it often zeroes the clock; that 0 is judged against the last
//     live reading, so an early quit is not turned into a finish.
//   • Frames are matched on the sim and the track only. AC often publishes a carModel
//     that is not the folder Apex launched (a Clio can report "0").
//   • Apex closes AC only after the session is finished and the car has been stopped
//     in the pit lane for at least PIT_HOLD_S. The hold resets if the car moves.
//     A pause, a stop on track, or the sim leaving live does not close the game,
//     and never while the car is moving. There is no taskkill.
// The result is flagged autoEnded once the session is genuinely finished, so a completed
// session is never a Hardcore quit, crash or restart — including a quit after that point.
import type { TelemetryFrame } from '../types'

export type EndKind = 'practice' | 'qualifying' | 'race'
export const AC_FLAG_CHECKERED = 5
export const PIT_STOP_SPEED = 0.6 // m/s
/** Stopped in the pit lane for at least this long before the session is ended or AC is closed. */
export const PIT_HOLD_S = 2
/**
 * Practice and qualifying are timed (25 minutes unless Settings says otherwise).
 * Assetto Corsa often leaves the live session and stops updating the clock a few
 * seconds before the float hits zero. That tail is the end of the session.
 * Minutes still on the clock are not.
 */
export const TIMED_END_TAIL_S = 15

export interface SessionEndSpec { kind: EndKind; laps?: number; track?: string; car?: string }
export type EndFrame = Pick<TelemetryFrame, 'sim' | 'time' | 'lap' | 'speed' | 'inPit' | 'track' | 'car' | 'paused' | 'sessionTimeLeft'> & Partial<Pick<TelemetryFrame, 'inPitLane' | 'numberOfLaps' | 'flag' | 'simStatus' | 'lapPct' | 'hasExtraLap' | 'isTimedRace'>>
export interface SessionEndState { finished: boolean; finishedReason: string | null; inPitSince: number | null; ended: boolean; endReason: string | null }

export interface TelemetrySeen { frames: number; sharedMemory: boolean }
export interface ResultLike { ok: boolean; lapsCount?: number; playerLaps: unknown[]; position: number | null; drivers?: { lapsDone?: number }[] }

/** Which career launches end themselves: weekend practice / qualifying / race, Clubman Cup races, rival sprints. */
export function endKindFor(spec: { session: string; tag: { kind: string } }): EndKind | null {
  if (!['weekend', 'cup', 'rival'].includes(spec.tag.kind)) return null
  return spec.session === 'practice' || spec.session === 'qualifying' || spec.session === 'race' ? spec.session : null
}

/**
 * Manual End. Practice and qualifying are a DNF only when the clock has not already
 * run out. A race is a Hardcore quit only when the session is not already finished
 * and the player's laps are short of the distance. A chequered-flag finish (including
 * a lapped one) passes `completed` and is not a DNF.
 */
export function manualEndIsDnf(kind: 'practice' | 'qualifying' | 'race' | 'stage', o: { completed?: string | null; laps?: number; target?: number; hardcore?: boolean; fixture?: boolean; ac?: boolean } = {}): boolean {
  if (o.fixture || o.completed) return false
  if (kind === 'practice' || kind === 'qualifying') return true
  if (kind === 'race' && o.hardcore && !o.ac && (o.laps ?? 0) < (o.target ?? 0)) return true
  return false
}

/**
 * Live frames never arrived, so the clock was never seen and nothing can auto-close
 * the game. A practice or qualifying result file is written for a finish and for an
 * early quit, so it is not evidence the time limit ran out. A race result is evidence
 * only when the player's laps reached the distance, or the player is classified and
 * someone else completed it (lapped under the flag). This never closes Assetto Corsa.
 */
export function blindCompleted(kind: EndKind | 'stage', res: ResultLike | null, telemetry?: TelemetrySeen | null): string | null {
  if (!telemetry || telemetry.frames > 0 || !res?.ok) return null
  if (kind === 'practice' || kind === 'qualifying') return null
  const need = res.lapsCount ?? 0
  const n = res.playerLaps.length
  if (need > 0 && n >= need) return `race distance done (${n}/${need} laps) from the result file`
  const leader = Math.max(0, ...(res.drivers ?? []).map((d) => d.lapsDone ?? 0))
  if ((kind === 'race' || kind === 'stage') && res.position != null && need > 0 && n > 0 && n < need && leader >= need) return `chequered flag (classified P${res.position} on ${n} of ${need} laps, no live telemetry)`
  return null
}

/** Fields the telemetry log was missing: pit lane, flag, car, lap counts, and why the end check is waiting. */
export function sessionFrameLog(f: EndFrame, waiting: string | null): Record<string, unknown> {
  const completed = Math.max(0, (f.lap ?? 1) - 1)
  return {
    car: f.car ?? null,
    lap: f.lap ?? null,
    completed,
    numberOfLaps: f.numberOfLaps ?? null,
    inPit: !!f.inPit,
    inPitLane: !!f.inPitLane,
    flag: f.flag ?? null,
    speed: Math.round((f.speed ?? 0) * 10) / 10,
    paused: !!f.paused,
    simStatus: f.simStatus ?? null,
    sessionTimeLeft: f.sessionTimeLeft ?? null,
    waiting
  }
}

export class SessionEndMonitor {
  private s: SessionEndState = { finished: false, finishedReason: null, inPitSince: null, ended: false, endReason: null }
  private sawClock = false
  private maxCompleted = 0
  /** Chequered flag seen. Not a finish until the player crosses the line under it, or the launched laps are in. */
  private sawCheckered = false
  private crossedUnderFlag = false
  /** Last session clock seen while live or paused (seconds). AC zeroes the clock when it leaves live. */
  private lastLiveLeft: number | null = null
  /** v1.5.33 timed race: the race clock was seen running, and the player's completed laps when it ran out. */
  private raceClockSeen = false
  private lapsAtExpiry: number | null = null
  private extraLap = false
  private changes: string[] = []
  private wait = ''
  constructor(private spec: SessionEndSpec) {}
  get state(): SessionEndState { return { ...this.s, inPitSince: this.s.inPitSince } }
  /** Why the session has not been closed yet. Logged with each telemetry sample and when it changes. */
  waiting(): string { return this.wait }
  /** State changes since the last call: finished, hold started, hold reset, closed. */
  drainChanges(): string[] { const c = this.changes; this.changes = []; return c }
  private note(text: string) { this.changes.push(text) }
  private matches(f: EndFrame) {
    if (f.sim !== 'ac') return false
    if (this.spec.track && f.track && !f.track.toLowerCase().startsWith(this.spec.track.toLowerCase())) return false
    // No car check. The launch watch is already this session and this track, and the
    // carModel AC publishes is often not the launched folder ("0" for the Clio).
    // Gating on it dropped every live frame, so the clock and the laps were never seen
    // and every quit was a DNF.
    return true
  }
  private finish(reason: string) {
    if (this.s.finished) return
    this.s.finished = true
    this.s.finishedReason = reason
    this.note(`finished: ${reason}`)
  }
  private targetLaps() {
    const launched = this.spec.laps && this.spec.laps > 0 ? this.spec.laps : 0
    return this.spec.kind === 'race' ? launched : 0
  }
  private describe(f: EndFrame, leftLive: boolean): string {
    if (this.s.ended) return 'closed'
    const target = this.targetLaps() || (f.numberOfLaps && f.numberOfLaps > 0 ? f.numberOfLaps : 0)
    const pit = !!(f.inPit || f.inPitLane)
    if (!this.s.finished) {
      if (this.spec.kind === 'race') return `waiting for the player's laps or the line under the chequered flag (${this.maxCompleted}/${target || '?'} laps, flag ${this.sawCheckered ? 'out' : 'none'})`
      const clock = this.lastLiveLeft == null ? 'unseen' : `${Math.round(this.lastLiveLeft)}s left`
      return `waiting for the session clock (${clock})`
    }
    if (leftLive) return 'finished, sim left live — not closing'
    if (f.speed > PIT_STOP_SPEED) return 'finished, car still moving — not closing'
    if (!pit) return 'finished, stopped outside the pit lane — not closing'
    if (this.s.inPitSince == null) return 'finished, waiting for a 2s stop in the pit lane'
    return `finished, holding in the pit lane`
  }
  /** Feed every AC frame. Returns the reason once, on the frame AC should be closed; null otherwise. */
  push(f: EndFrame): string | null {
    if (this.s.ended || !this.matches(f)) return null
    const leftLive = f.simStatus != null && f.simStatus !== 2 && f.simStatus !== 3
    const paused = (f.paused || f.simStatus === 3) && !leftLive
    const completed = Math.max(0, (f.lap ?? 1) - 1)
    const before = this.maxCompleted
    if (completed > this.maxCompleted) this.maxCompleted = completed
    const rose = this.maxCompleted > before
    const tele = f.numberOfLaps && f.numberOfLaps > 0 ? f.numberOfLaps : 0
    const target = this.spec.kind === 'race' ? (this.targetLaps() || tele) : 0
    const onFinalLap = target > 0 && completed > 0 && completed + 1 >= target
    // A lap that ticks up on the first frame of the chequered flag is still a crossing,
    // unless that tick only puts the car onto the final lap or it is the first sample.
    const singleLap = rose && before > 0 && this.maxCompleted === before + 1
    if (f.flag === AC_FLAG_CHECKERED && singleLap && (this.sawCheckered || (!paused && !onFinalLap))) this.crossedUnderFlag = true
    if (f.flag === AC_FLAG_CHECKERED) this.sawCheckered = true
    if (!this.s.finished) {
      const lapsDone = target > 0 && this.maxCompleted >= target
      // Results screen on the completing lap: the flag was out, then AC left live.
      // A flag while that lap is still being driven is not the finish.
      const sessionOver = this.sawCheckered && onFinalLap && leftLive
      // v1.5.33 timed race (no lap count): once the clock has run out, the next line crossing ends it
      // (two when AC adds an extra lap). Being the leader means no flag is out before that crossing.
      if (this.spec.kind === 'race' && target === 0 && !leftLive && !paused) {
        const left = typeof f.sessionTimeLeft === 'number' && Number.isFinite(f.sessionTimeLeft) ? f.sessionTimeLeft : null
        if (f.hasExtraLap === true) this.extraLap = true
        if (left != null && left > 1) this.raceClockSeen = true
        if (this.raceClockSeen && left != null && left <= 0 && this.lapsAtExpiry == null) { this.lapsAtExpiry = before; this.note(`race clock expired on ${before} laps`) }
      }
      const timedDone = this.spec.kind === 'race' && target === 0 && this.lapsAtExpiry != null && this.maxCompleted >= this.lapsAtExpiry + 1 + (this.extraLap ? 1 : 0)
      if (this.spec.kind === 'race' && lapsDone) this.finish(`race distance done (${Math.max(completed, this.maxCompleted)}/${target} laps)`)
      else if (this.spec.kind === 'race' && this.crossedUnderFlag) this.finish('chequered flag')
      else if (this.spec.kind === 'race' && sessionOver) this.finish('chequered flag')
      else if (timedDone) this.finish(`timed race done (${this.maxCompleted} laps, clock expired)`)
      else if (this.spec.kind !== 'race') {
        const left = typeof f.sessionTimeLeft === 'number' && Number.isFinite(f.sessionTimeLeft) ? f.sessionTimeLeft : null
        if (!leftLive && left != null) {
          // sessionTimeLeft is seconds. A 25-minute session starts at 1500.
          if (left > 1) this.sawClock = true
          this.lastLiveLeft = left
          // Zero or past zero on a live or paused frame is time up. After the clock
          // runs out AC keeps the session open ("session over", no flag) and the
          // value goes negative. There is no lower bound: missing the frame at
          // exactly zero must not leave the session open.
          if (this.sawClock && left <= 1) this.finish('session time up')
          else if (this.sawClock && left <= TIMED_END_TAIL_S && f.flag === AC_FLAG_CHECKERED) this.finish('session time up')
        } else if (leftLive && this.sawClock) {
          // AC left live. A few seconds still on the clock is the end. A 0 here is
          // often AC clearing the clock on an early quit, so use the last live reading.
          const tail = left != null && left > 0 ? left : this.lastLiveLeft
          if (tail != null && tail <= TIMED_END_TAIL_S) this.finish('session time up')
        }
      }
    }
    // A pause before the session is finished is not the end. After it is finished,
    // a pause still does not close the game — only the pit-lane hold does.
    if (paused && !this.s.finished) { this.touchWait(f, leftLive); return null }
    const inPitLane = !!f.inPit || !!f.inPitLane
    const stopped = f.speed <= PIT_STOP_SPEED
    // Never close while the car is moving, on track, or merely because AC paused or left live.
    const holding = this.s.finished && inPitLane && stopped && !leftLive
    if (holding) {
      if (this.s.inPitSince == null) {
        this.s.inPitSince = f.time
        this.note('pit-lane hold started')
      }
      if (f.time - this.s.inPitSince >= PIT_HOLD_S) {
        this.s.ended = true
        this.s.endReason = `${this.s.finishedReason}, stopped in the pit lane`
        this.note(`closing: ${this.s.endReason}`)
        this.touchWait(f, leftLive)
        return this.s.endReason
      }
    } else if (this.s.inPitSince != null) {
      this.s.inPitSince = null
      this.note('pit-lane hold reset')
    }
    this.touchWait(f, leftLive)
    return null
  }
  private touchWait(f: EndFrame, leftLive: boolean) {
    this.wait = this.describe(f, leftLive)
  }
}

export const JUMP_HELD = 'Jump start: held in pits'
export const JUMP_CLEAR = 'Clear to go'

export interface JumpFrame {
  time: number
  speed: number
  lap?: number
  inPit?: boolean
  inPitLane?: boolean
  /** Seconds left on AC's penalty, when shared memory publishes penaltyTime. */
  penaltyTime?: number
  rpm?: number
}
export interface JumpBanner { phase: 'held' | 'clear'; message: string }

/**
 * JUMP_START_PENALTY=1 teleports a creeping car to the pits and locks it.
 * The lock length is not a config this app can write, so the message follows
 * the car: penaltyTime when AC publishes it, otherwise until the car can move.
 * A normal launch (speed builds on the grid) and a later pit stop do not match.
 */
export class JumpStartWatch {
  /** Stored on the session result. No time is added to the race. */
  note: string | null = null
  current: JumpBanner | null = null
  private sawGrid = false
  private maxOut = 0
  private held = false
  private clearAt: number | null = null
  private sawPenalty = false
  private stalled = false

  push(f: JumpFrame): JumpBanner | null {
    if (this.clearAt != null) {
      this.current = f.time - this.clearAt < 8 ? { phase: 'clear', message: JUMP_CLEAR } : null
      return this.current
    }
    const inPits = !!(f.inPit || f.inPitLane)
    const lap = f.lap ?? 1
    if (!this.held) {
      if (lap > 1 || f.time > 120) return null
      if (!inPits) {
        this.sawGrid = true
        this.maxOut = Math.max(this.maxOut, f.speed)
        return null
      }
      // In the pits without having driven off the grid: the teleport. A launch
      // that reaches 2 m/s (about 7 km/h) is a start, not a 0.35 km/h creep.
      if (!this.sawGrid || this.maxOut > 2) return null
      this.held = true
      this.note = JUMP_HELD
    }
    const pen = typeof f.penaltyTime === 'number' && Number.isFinite(f.penaltyTime) && f.penaltyTime >= 0 && f.penaltyTime < 180 ? f.penaltyTime : null
    if (pen != null && pen > 0.4) this.sawPenalty = true
    if ((f.rpm ?? 0) < 200) this.stalled = true
    const moving = f.speed > 1.2
    const penaltyDone = this.sawPenalty && pen != null && pen < 0.4
    const engineBack = this.stalled && (f.rpm ?? 0) > 800
    if (moving || penaltyDone || engineBack) {
      this.clearAt = f.time
      this.current = { phase: 'clear', message: JUMP_CLEAR }
      return this.current
    }
    const left = this.sawPenalty && pen != null ? Math.ceil(pen) : null
    this.current = { phase: 'held', message: left != null ? `${JUMP_HELD} · ${left}s` : JUMP_HELD }
    return this.current
  }
}
