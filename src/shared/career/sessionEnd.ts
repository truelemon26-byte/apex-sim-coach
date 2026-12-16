// End a career session when the distance or the clock is actually done — not a lap early, and not
// after an extra grace while the car is still racing. Closing Assetto Corsa at speed crashes it.
//
// The main process watches AC shared memory (adapters → TelemetryFrame):
//   • a race is finished when completed laps reach the count Apex launched (a stale numberOfLaps
//     from telemetry must not stretch or shorten it). The chequered flag on its own, while the
//     last lap is still being driven, is not the finish. It counts only once that lap is in, or
//     when AC then leaves the live session / resets the lap counter (the results screen).
//   • practice and qualifying (25 minutes by default) finish when that clock reaches zero or
//     goes negative ("session over", no flag). A pause with minutes still left is not the end.
//     When AC leaves live it often zeroes the clock; that 0 is judged against the last live
//     reading, so an early quit is not turned into a finish.
//   • Frames are matched on the sim and the track only. AC often publishes a carModel that is
//     not the folder Apex launched (a Clio can report "0"). Rejecting on it dropped every frame.
//   • A race ends on the player's own laps and flag. Apex does not wait for the rest of the field.
//   • Apex closes AC only once that is true and the car is stopped, AC has paused after the
//     finish, or the sim has left the live session. A live car at speed is left alone.
// The result is flagged autoEnded, so a completed session is never a Hardcore quit, crash or restart.
import type { TelemetryFrame } from '../types'

export type EndKind = 'practice' | 'qualifying' | 'race'
export const AC_FLAG_CHECKERED = 5
export const PIT_STOP_SPEED = 0.6 // m/s
export const PIT_HOLD_S = 2.5
/**
 * Practice and qualifying are timed (25 minutes unless Settings says otherwise).
 * Assetto Corsa often leaves the live session and stops updating the clock a few
 * seconds before the float hits zero. That tail is the end of the session.
 * Minutes still on the clock are not.
 */
export const TIMED_END_TAIL_S = 15
/**
 * Chequered flag on the last lap, and AC never increments the lap or leaves live
 * (the results screen stays "live"). After this the race is finished.
 */
export const FLAG_FINISH_S = 8
/**
 * Race is finished but AC stays live and the frozen speed never drops. Close after
 * this so the tray can reopen. Short enough to not sit on the results screen,
 * long enough that a car still racing the last lap is not closed (that crashes AC).
 */
export const RACE_STUCK_GRACE_S = 12

export interface SessionEndSpec { kind: EndKind; laps?: number; track?: string; car?: string }
export type EndFrame = Pick<TelemetryFrame, 'sim' | 'time' | 'lap' | 'speed' | 'inPit' | 'track' | 'car' | 'paused' | 'sessionTimeLeft'> & Partial<Pick<TelemetryFrame, 'inPitLane' | 'numberOfLaps' | 'flag' | 'simStatus' | 'lapPct'>>
export interface SessionEndState { finished: boolean; finishedReason: string | null; inPitSince: number | null; ended: boolean; endReason: string | null }

/** Which career launches end themselves: weekend practice / qualifying / race, Clubman Cup races, rival sprints. */
export function endKindFor(spec: { session: string; tag: { kind: string } }): EndKind | null {
  if (!['weekend', 'cup', 'rival'].includes(spec.tag.kind)) return null
  return spec.session === 'practice' || spec.session === 'qualifying' || spec.session === 'race' ? spec.session : null
}

export class SessionEndMonitor {
  private s: SessionEndState = { finished: false, finishedReason: null, inPitSince: null, ended: false, endReason: null }
  private sawClock = false
  private maxCompleted = 0
  /** Chequered flag seen with the last lap already underway. Not a finish by itself. */
  private sawCheckered = false
  private checkeredAt: number | null = null
  private finishedAt: number | null = null
  /** Last session clock seen while live or paused (seconds). AC zeroes the clock when it leaves live. */
  private lastLiveLeft: number | null = null
  constructor(private spec: SessionEndSpec) {}
  get state(): SessionEndState { return { ...this.s } }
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
  }
  /** Feed every AC frame. Returns the reason once, on the frame the session should end; null otherwise. */
  push(f: EndFrame): string | null {
    if (this.s.ended || !this.matches(f)) return null
    // Status 3 is the pause menu. A pause before the distance or the clock is done is not the finish.
    const leftLive = f.simStatus != null && f.simStatus !== 2 && f.simStatus !== 3
    const paused = (f.paused || f.simStatus === 3) && !leftLive
    const completed = Math.max(0, (f.lap ?? 1) - 1)
    if (completed > this.maxCompleted) this.maxCompleted = completed
    const launched = this.spec.laps && this.spec.laps > 0 ? this.spec.laps : 0
    const tele = f.numberOfLaps && f.numberOfLaps > 0 ? f.numberOfLaps : 0
    // The lap count Apex launched is the distance. Telemetry numberOfLaps is only a fallback:
    // AC often publishes a larger or stale value, and waiting for that never ends the race.
    const target = this.spec.kind === 'race' ? (launched || tele) : 0
    const onFinalLap = target > 0 && completed > 0 && completed + 1 >= target
    if (f.flag === AC_FLAG_CHECKERED && onFinalLap) {
      this.sawCheckered = true
      if (this.checkeredAt == null) this.checkeredAt = f.time
    }
    if (!this.s.finished) {
      const lapsDone = target > 0 && this.maxCompleted >= target
      // Results screen: the flag was out on the completing lap, then AC left live or zeroed the counter.
      // A flag while that lap is still being driven is not the finish — unless it stays out and AC
      // never leaves live (the results screen that keeps the session "in progress").
      const counterReset = this.sawCheckered && this.maxCompleted + 1 >= target && completed + 1 < this.maxCompleted
      const sessionOver = this.sawCheckered && onFinalLap && leftLive
      const flagStuck = this.sawCheckered && this.checkeredAt != null && f.time - this.checkeredAt >= FLAG_FINISH_S
      if (this.spec.kind === 'race' && lapsDone) this.finish(`race distance done (${Math.max(completed, this.maxCompleted)}/${target} laps)`)
      else if (this.spec.kind === 'race' && (counterReset || sessionOver || flagStuck)) this.finish('chequered flag')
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
    if (paused && !this.s.finished) return null
    if (this.s.finished && this.finishedAt == null) this.finishedAt = f.time
    // Still on the live session and moving, and the finish is fresh: do not close the game.
    // Closing a car that is still racing crashes Assetto Corsa. A results screen that stays
    // "live" with a frozen speed is not still racing — close it after the grace so the tray
    // can reopen instead of sitting on "race in progress".
    const driving = !leftLive && f.simStatus !== 3 && f.speed > PIT_STOP_SPEED
    const stuck = this.spec.kind === 'race' && this.finishedAt != null && f.time - this.finishedAt >= RACE_STUCK_GRACE_S
    if (leftLive && this.s.finished) {
      this.s.ended = true
      this.s.endReason = `${this.s.finishedReason}, sim left live`
      return this.s.endReason
    }
    if (this.s.finished && f.simStatus === 3) {
      this.s.ended = true
      this.s.endReason = `${this.s.finishedReason}, paused after the finish`
      return this.s.endReason
    }
    if (this.s.finished && stuck) {
      this.s.ended = true
      this.s.endReason = `${this.s.finishedReason}, results screen`
      return this.s.endReason
    }
    if (!this.s.finished || driving) return null
    const inPits = !!f.inPit || !!f.inPitLane
    const stopped = f.speed <= PIT_STOP_SPEED
    if (stopped) {
      if (this.s.inPitSince == null) this.s.inPitSince = f.time
      const hold = inPits ? 1 : PIT_HOLD_S
      if (f.time - this.s.inPitSince >= hold) {
        this.s.ended = true
        this.s.endReason = `${this.s.finishedReason}, ${inPits ? 'in the pits' : 'car stopped'}`
        return this.s.endReason
      }
    } else this.s.inPitSince = null
    return null
  }
}
