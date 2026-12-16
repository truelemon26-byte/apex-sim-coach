// v1.5.4 end the session when the player is back in the pits after the last lap (request: "When practice, qualifying or a
// race end make sure when I return to the pit after the last lap the session ends").
//
// Before 1.5.4 Apex only read the result when acs.exe exited, so after the chequered flag the player sat in the pits
// with nothing happening until he quit AC by hand (and in Hardcore a hand quit at the wrong moment looked like a quit).
// The main process now watches AC's shared memory during a career launch (adapters → TelemetryFrame):
//   • the session is FINISHED when: race — completedLaps ≥ numberOfLaps (or the chequered flag is out);
//     practice / qualifying (timed) — the session clock (sessionTimeLeft) has run out after being seen counting down,
//     or the chequered flag is out;
//   • then, once the player is BACK IN THE PITS (isInPit / isInPitLane, Esc → "Return to pits" included) and stopped
//     (< 2 km/h) for a couple of seconds, the session is over: Apex closes AC gracefully (a normal window close, so AC
//     writes race_out.json exactly as on a manual exit), reads the result and settles it.
// The result is flagged autoEnded, so a completed session is never mistaken for a Hardcore quit, crash or restart.
import type { TelemetryFrame } from '../types'

export type EndKind = 'practice' | 'qualifying' | 'race'
export const AC_FLAG_CHECKERED = 5
export const PIT_STOP_SPEED = 0.6 // m/s
export const PIT_HOLD_S = 2.5
/** A finished race that is still "live" (results screen, car not in the pits) closes after this. */
export const RACE_FINISH_GRACE_S = 6

export interface SessionEndSpec { kind: EndKind; laps?: number; track?: string; car?: string }
export type EndFrame = Pick<TelemetryFrame, 'sim' | 'time' | 'lap' | 'speed' | 'inPit' | 'track' | 'car' | 'paused' | 'sessionTimeLeft'> & Partial<Pick<TelemetryFrame, 'inPitLane' | 'numberOfLaps' | 'flag' | 'simStatus'>>
export interface SessionEndState { finished: boolean; finishedReason: string | null; inPitSince: number | null; ended: boolean; endReason: string | null }

/** Which career launches end themselves on pit return: weekend practice / qualifying / race, Clubman Cup races, rival sprints. */
export function endKindFor(spec: { session: string; tag: { kind: string } }): EndKind | null {
  if (!['weekend', 'cup', 'rival'].includes(spec.tag.kind)) return null
  return spec.session === 'practice' || spec.session === 'qualifying' || spec.session === 'race' ? spec.session : null
}

export class SessionEndMonitor {
  private s: SessionEndState = { finished: false, finishedReason: null, inPitSince: null, ended: false, endReason: null }
  private sawClock = false
  private startLaps: number | null = null
  private finishLap: number | null = null
  private finishedAt: number | null = null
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
  /** Feed every AC frame. Returns the reason once, on the frame the session should end; null otherwise. */
  push(f: EndFrame): string | null {
    if (this.s.ended || !this.matches(f)) return null
    // Status 3 is the pause menu. The chequered flag is published on that frame
    // (logs: status 2→3→2 on the final lap). Dropping it left the race unfinished,
    // so the only way out was a quit, and Hardcore scored that quit as a DNF.
    const leftLive = f.simStatus != null && f.simStatus !== 2 && f.simStatus !== 3
    const paused = (f.paused || f.simStatus === 3) && !leftLive
    const completed = Math.max(0, (f.lap ?? 1) - 1)
    if (this.startLaps == null && !paused) this.startLaps = completed
    if (!this.s.finished) {
      // The lap count Apex launched is the distance. Telemetry numberOfLaps is only a fallback:
      // AC often publishes a larger or stale value, and waiting for that never ends the race.
      const launched = this.spec.laps && this.spec.laps > 0 ? this.spec.laps : 0
      const tele = f.numberOfLaps && f.numberOfLaps > 0 ? f.numberOfLaps : 0
      const target = this.spec.kind === 'race' ? (launched || tele) : 0
      // On the final lap AC shows the flag before completedLaps catches up.
      const onFinalLap = target > 0 && completed > 0 && completed + 1 >= target
      const flag = f.flag === AC_FLAG_CHECKERED && completed > 0 && (target <= 0 || onFinalLap || completed >= target)
      if (flag) { this.s.finished = true; this.s.finishedReason = 'chequered flag' }
      else if (this.spec.kind === 'race' && target > 0 && completed >= target) { this.s.finished = true; this.s.finishedReason = `race distance done (${completed}/${target} laps)` }
      else if (this.spec.kind !== 'race' && !paused) {
        const left = f.sessionTimeLeft
        if (left != null && Number.isFinite(left)) {
          if (left > 1) this.sawClock = true
          const clockDone = left <= 1 && (this.sawClock || completed > 0)
          // AC leaves the live session a few seconds before the clock float hits zero,
          // then stops updating shared memory. Treat that as time up so the player
          // is not stuck on the results screen and forced to quit (a DNF).
          const clockDoneOffLive = leftLive && this.sawClock && left <= 15
          if (clockDone || clockDoneOffLive) { this.s.finished = true; this.s.finishedReason = 'session time up' }
        }
      }
    }
    // A pause before the finish is just the menu. After the finish it is the results
    // screen: close from there. Closing the live window at speed crashes AC.
    if (paused && !this.s.finished) return null
    // grok/apex-sim-coach-FIX: sim has left live and we already have a finish reason —
    // end immediately. Waiting for a pit hold never happens once frames were previously dropped.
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
    const inPits = !!f.inPit || !!f.inPitLane
    if (this.s.finished) {
      if (this.finishedAt == null) this.finishedAt = f.time
      // Timed sessions: time is up and the car is waiting. Races: stopped anywhere
      // (results screen, not only the pit box). Do not wait for a manual quit.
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
      // Still rolling, or AC stays "live" on the results screen: close after a short grace.
      if (this.spec.kind === 'race' && f.time - this.finishedAt >= RACE_FINISH_GRACE_S) {
        this.s.ended = true
        this.s.endReason = `${this.s.finishedReason}, race finished`
        return this.s.endReason
      }
      if (this.finishLap == null) this.finishLap = completed
      if (completed > this.finishLap) {
        this.s.ended = true
        this.s.endReason = `${this.s.finishedReason}, cooldown lap done`
        return this.s.endReason
      }
      return null
    }
    if (!inPits || f.speed > PIT_STOP_SPEED) { this.s.inPitSince = null; return null }
    if (this.s.inPitSince == null) this.s.inPitSince = f.time
    return null
  }
}
