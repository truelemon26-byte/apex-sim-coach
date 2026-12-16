// End a career session when the distance or the clock is actually done — not a lap early, and not
// after an extra grace while the car is still racing. Closing Assetto Corsa at speed crashes it.
//
// The main process watches AC shared memory (adapters → TelemetryFrame):
//   • a race is finished when completed laps reach the count Apex launched (a stale numberOfLaps
//     from telemetry must not stretch or shorten it). The chequered flag on its own, while the
//     last lap is still being driven, is not the finish. It counts only once that lap is in, or
//     when AC then leaves the live session / resets the lap counter (the results screen).
//   • practice and qualifying (25 minutes by default) finish when that clock reaches zero,
//     including if the zero arrives on a pause frame, or when AC leaves the live session in
//     the last few seconds and stops updating. Minutes still on the clock are not "time up".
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
  constructor(private spec: SessionEndSpec) {}
  get state(): SessionEndState { return { ...this.s } }
  private matches(f: EndFrame) {
    if (f.sim !== 'ac') return false
    if (this.spec.track && f.track && !f.track.toLowerCase().startsWith(this.spec.track.toLowerCase())) return false
    // The results screen often clears or changes the car string. A frame that has
    // already left the live session still belongs to this launch.
    const leftLive = f.simStatus != null && f.simStatus !== 2 && f.simStatus !== 3
    if (!leftLive && this.spec.car && f.car && f.car.toLowerCase() !== this.spec.car.toLowerCase()) return false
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
    if (f.flag === AC_FLAG_CHECKERED && onFinalLap) this.sawCheckered = true
    if (!this.s.finished) {
      const lapsDone = target > 0 && this.maxCompleted >= target
      // Results screen: the flag was out on the completing lap, then AC left live or zeroed the counter.
      // A flag while that lap is still being driven is not the finish.
      const counterReset = this.sawCheckered && this.maxCompleted + 1 >= target && completed + 1 < this.maxCompleted
      const sessionOver = this.sawCheckered && onFinalLap && leftLive
      if (this.spec.kind === 'race' && lapsDone) this.finish(`race distance done (${Math.max(completed, this.maxCompleted)}/${target} laps)`)
      else if (this.spec.kind === 'race' && (counterReset || sessionOver)) this.finish('chequered flag')
      else if (this.spec.kind !== 'race') {
        const left = f.sessionTimeLeft
        if (left != null && Number.isFinite(left)) {
          if (left > 1) this.sawClock = true
          // sessionTimeLeft is seconds. A 25-minute session starts at 1500.
          // Zero is time up, including on the pause frame. AC also leaves the live
          // session and stops updating a few seconds early; that tail is the end.
          // A pause or a quit with minutes still on the clock is not.
          const near = left <= TIMED_END_TAIL_S && left > -2
          const expired = this.sawClock && left <= 1 && left > -2
          const results = this.sawClock && near && (leftLive || f.flag === AC_FLAG_CHECKERED)
          if (expired || results) this.finish('session time up')
        }
      }
    }
    if (paused && !this.s.finished) return null
    // Still on the live session and moving: do not close the game. That crashes Assetto Corsa.
    const driving = !leftLive && f.simStatus !== 3 && f.speed > PIT_STOP_SPEED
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
