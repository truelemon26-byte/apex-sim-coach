// Turns a stream of normalised frames from any adapter into laps and sessions.
import type { Lap, LapTrace, Session, SimId, TelemetryFrame } from './types'
import { sectorSplits } from './sim/synth'

export interface RecorderEvents {
  onLap?: (lap: Lap, session: Session) => void
  onSession?: (session: Session) => void
}

const emptyTrace = (): LapTrace => ({ d: [], t: [], speed: [], throttle: [], brake: [], steer: [], gear: [], rpm: [], x: [], y: [], lockup: [], wheelspin: [], latG: [], lonG: [] })

export class LapRecorder {
  session: Session | null = null
  private trace = emptyTrace()
  private lapStartTime = NaN
  private lastFrame: TelemetryFrame | null = null
  private lapNo = -1
  private distAcc = 0
  private invalid = false
  private sawPit = false
  private startedClean = false
  private fuelStart = NaN
  private tempAcc = [0, 0, 0, 0]
  private tempN = 0
  private px = 0
  private py = 0
  private heading = 0
  constructor(private ev: RecorderEvents = {}) {}

  get currentTrace(): LapTrace { return this.trace }
  get currentLapDistance(): number { return this.trace.d[this.trace.d.length - 1] ?? 0 }

  private ensureSession(f: TelemetryFrame) {
    const stale = this.lastFrame && (f.time < this.lastFrame.time - 5 || f.time - this.lastFrame.time > 300)
    const changed = this.session && (this.session.sim !== f.sim || (f.track && !this.session.track.startsWith(f.track)))
    if (!this.session || stale || changed) {
      if (this.session && this.session.laps.length) this.ev.onSession?.(this.session)
      this.session = {
        id: `${f.sim}_${Date.now().toString(36)}`,
        sim: f.sim as SimId,
        track: (f.track ? (f.trackConfig && !f.track.includes(f.trackConfig) ? `${f.track} - ${f.trackConfig}` : f.track) : 'Unknown track'),
        trackLength: f.trackLength ?? 0,
        car: f.car || 'Unknown car',
        type: 'practice',
        date: new Date().toISOString(),
        laps: [],
        game: f.game
      }
      this.resetLap(f, false)
      this.lapNo = f.lap
    }
    if (f.trackLength && !this.session.trackLength) this.session.trackLength = f.trackLength
  }

  private resetLap(f: TelemetryFrame, clean: boolean) {
    this.trace = emptyTrace()
    this.lapStartTime = f.time
    this.distAcc = 0
    this.invalid = false
    this.sawPit = !!f.inPit
    this.startedClean = clean
    this.fuelStart = f.fuel ?? NaN
    this.tempAcc = [0, 0, 0, 0]
    this.tempN = 0
  }

  push(f: TelemetryFrame) {
    this.ensureSession(f)
    const s = this.session!
    const prev = this.lastFrame
    const dt = prev ? Math.max(0, Math.min(0.5, f.time - prev.time)) : 0
    const L = s.trackLength || f.trackLength || 0
    const hasDist = isFinite(f.lapDist) && f.lapDist >= 0
    // lap boundary detection
    let boundary = false
    if (prev) {
      if (f.lap !== this.lapNo && f.lap > 0 && this.lapNo >= 0 && f.lap === this.lapNo + 1) boundary = true
      else if (hasDist && L > 0 && isFinite(prev.lapDist) && prev.lapDist > L * 0.85 && f.lapDist < L * 0.15 && f.lap === this.lapNo) boundary = true
    }
    if (boundary) {
      this.finishLap(f)
      this.lapNo = f.lap
      this.resetLap(f, true)
    } else if (f.lap !== this.lapNo && f.lap > 0) {
      this.lapNo = f.lap // jump (session restart / reset to pits)
      this.resetLap(f, false)
    }
    // distance (sim value, or integrated speed)
    this.distAcc += f.speed * dt
    const d = hasDist ? f.lapDist : this.distAcc
    // position: world coordinates or dead reckoning from yaw
    let x = f.x, y = f.y
    if (x === undefined || y === undefined || !isFinite(x) || !isFinite(y)) {
      if (f.yaw !== undefined) this.heading = f.yaw
      else if (prev) this.heading -= (f.steer || 0) * 0.15 * f.speed * dt * 0.1
      this.px += Math.cos(this.heading) * f.speed * dt
      this.py += Math.sin(this.heading) * f.speed * dt
      x = this.px; y = this.py
    }
    if (f.lapInvalid) this.invalid = true
    if (f.inPit) this.sawPit = true
    if (f.tyreTemp) { f.tyreTemp.forEach((t, i) => (this.tempAcc[i] += t)); this.tempN++ }
    const tr = this.trace
    const lastD = tr.d[tr.d.length - 1]
    if (lastD === undefined || d > lastD + 0.5) {
      tr.d.push(Math.round(d * 10) / 10)
      tr.t.push(Math.round((f.time - this.lapStartTime) * 1000) / 1000)
      tr.speed.push(Math.round(f.speed * 1000) / 1000)
      tr.throttle.push(Math.round(f.throttle * 1000) / 1000)
      tr.brake.push(Math.round(f.brake * 1000) / 1000)
      tr.steer.push(Math.round(f.steer * 1000) / 1000)
      tr.gear.push(f.gear)
      tr.rpm.push(Math.round(f.rpm))
      tr.x.push(Math.round(x * 10) / 10)
      tr.y.push(Math.round(y * 10) / 10)
      tr.lockup!.push(Math.round((f.lockup ?? 0) * 100) / 100)
      tr.wheelspin!.push(Math.round((f.wheelspin ?? 0) * 100) / 100)
      tr.latG!.push(Math.round((f.latG ?? 0) * 100) / 100)
      tr.lonG!.push(Math.round((f.lonG ?? 0) * 100) / 100)
    }
    this.lastFrame = f
  }

  private finishLap(next: TelemetryFrame) {
    const s = this.session!
    const tr = this.trace
    if (tr.d.length < 20) return
    const covered = tr.d[tr.d.length - 1] - tr.d[0]
    const L = s.trackLength || covered
    if (!this.startedClean || tr.d[0] > 60 || covered < L * 0.9) return
    if (!s.trackLength) s.trackLength = Math.round(covered)
    const computed = next.time - this.lapStartTime
    const time = next.lastLapTime && Math.abs(next.lastLapTime - computed) < 1 ? next.lastLapTime : computed
    const lap: Lap = {
      id: `${s.id}_L${s.laps.length + 1}`,
      number: s.laps.length + 1,
      time: Math.round(time * 1000) / 1000,
      sectors: sectorSplits(tr, s.trackLength, time),
      valid: !this.invalid && !this.sawPit,
      trace: tr,
      fuelUsed: isFinite(this.fuelStart) && next.fuel !== undefined ? Math.round((this.fuelStart - next.fuel) * 100) / 100 : undefined,
      tyreTempAvg: this.tempN ? (this.tempAcc.map((t) => Math.round(t / this.tempN)) as [number, number, number, number]) : undefined,
      tyreWearEnd: next.tyreWear
    }
    s.laps.push(lap)
    this.ev.onLap?.(lap, s)
  }

  /** Close the session (e.g. sim exited). */
  flush(): Session | null {
    const s = this.session
    if (s && s.laps.length) this.ev.onSession?.(s)
    this.session = null
    this.lastFrame = null
    return s
  }
}
