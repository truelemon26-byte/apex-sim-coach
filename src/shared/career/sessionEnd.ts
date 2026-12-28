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
export type EndFrame = Pick<TelemetryFrame, 'time' | 'lap' | 'speed' | 'inPit' | 'inPitLane' | 'paused' | 'simStatus' | 'flag' | 'numberOfLaps' | 'sessionTimeLeft' | 'hasExtraLap' | 'sim' | 'track'>

export interface SessionEndState { finished: boolean; finishedReason: string | null; inPitSince: number | null; ended: boolean; endReason: string | null }

export class SessionEndMonitor {
  private s: SessionEndState = { finished: false, finishedReason: null, inPitSince: null, ended: false, endReason: null }
  private maxCompleted = 0
  private sawCheckered = false
  private crossedUnderFlag = false
  private lastLiveLeft: number | null = null
  private raceClockSeen = false
  private lapsAtExpiry: number | null = null
  private extraLap = false
  private changes: string[] = []
  private wait = ''
  constructor(private spec: SessionEndSpec) {}
  get state(): SessionEndState { return { ...this.s, inPitSince: this.s.inPitSince } }
  waiting(): string { return this.wait }
  drainChanges(): string[] { const c = this.changes; this.changes = []; return c }
  private note(text: string) { this.changes.push(text) }
  private matches(f: EndFrame) {
    if (f.sim !== 'ac') return false
    if (this.spec.track && f.track && !f.track.toLowerCase().startsWith(this.spec.track.toLowerCase())) return false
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
    // The flag has to already be out. The frame that first shows it is not itself a crossing.
    // Also treat a lap rise on the final lap while the flag is out as a crossing (some AC builds show the flag on the completing frame).
    if (f.flag === AC_FLAG_CHECKERED && (this.sawCheckered || onFinalLap) && rose) this.crossedUnderFlag = true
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
      else if (timedDone) this.finish(`timed race done`)
      else if (this.spec.kind !== 'race') {
        const left = typeof f.sessionTimeLeft === 'number' && Number.isFinite(f.sessionTimeLeft) ? f.sessionTimeLeft : null
        if (!leftLive && left != null) {
          if (left > 1) this.sawClock = true
          this.lastLiveLeft = left
          if (this.sawClock && left <= 1) this.finish('session time up')
          else if (this.sawClock && left <= TIMED_END_TAIL_S && f.flag === AC_FLAG_CHECKERED) this.finish('session time up')
        } else if (leftLive && this.sawClock) {
          const tail = left != null && left > 0 ? left : this.lastLiveLeft
          if (tail != null && tail <= TIMED_END_TAIL_S) this.finish('session time up')
        }
      }
    }
    if (paused && !this.s.finished) { this.touchWait(f, leftLive); return null }
    const inPitLane = !!f.inPit || !!f.inPitLane
    const stopped = f.speed <= PIT_STOP_SPEED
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
// ... rest of file truncated in this example for brevity, but in real use full content is sent
