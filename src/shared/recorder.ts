// Turns a stream of normalised frames from any adapter into laps and sessions.
//
// The SIM is the source of truth for lap boundaries and lap times (v1.2.0):
//  • a lap ends when the sim's lap counter increments (AC/ACC completedLaps, iRacing Lap, rF2/LMU
//    mLapNumber, AMS2 mCurrentLap, SimHub CompletedLaps …) — never on a lap-position wrap when the
//    adapter has a real counter, because a mod track's AI spline can jump or wrap mid-lap;
//  • the lap time is the sim's own last-lap time (iLastTime / LapLastLapTime / mLastLapTime …), taken
//    when it updates after the counter increments (some sims update it a few frames later);
//  • sector times come from the sim's split times where available, otherwise they're estimated from
//    the trace — and dropped entirely if the trace can't be trusted;
//  • our own distance/position only attaches telemetry samples to laps. If the samples don't span the
//    official time (±1%) the trace is flagged, the sim's time still wins.
//  • the first lap after joining mid-lap or leaving the pits is an OUT lap; a lap ending in the pits
//    is an IN lap. Neither counts as a timed lap.
import type { Lap, LapStats, LapTrace, Session, SimId, TelemetryFrame } from './types'
import { sectorSplits } from './sim/synth'

export interface RecorderEvents {
  onLap?: (lap: Lap, session: Session) => void
  onSession?: (session: Session) => void
}

const emptyTrace = (): LapTrace => ({ d: [], t: [], speed: [], throttle: [], brake: [], steer: [], gear: [], rpm: [], x: [], y: [], lockup: [], wheelspin: [], latG: [], lonG: [] })
const r3 = (x: number) => Math.round(x * 1000) / 1000

/** How long to wait (sim seconds) for the sim's last-lap time to update after the counter increments. */
export const OFFICIAL_WAIT_S = 5
/** Official time vs our own sample span tolerance before the trace is flagged. */
export const TRACE_TOLERANCE = 0.01

interface LapState {
  trace: LapTrace
  startTime: number
  invalid: boolean
  startedInPit: boolean
  sawPit: boolean
  startedClean: boolean
  fuelStart: number
  tempAcc: number[]
  tempN: number
  splits: number[]
  splitsBroken: boolean
  /** lap number (1-based) the sim gave this lap */
  simLap: number
  wx: { rainMin: number; rainMax: number; wetMin: number; wetMax: number; grip: Set<string>; source: string } | null
  wheelsOutMax: number | undefined
  /** sim seconds spent paused during this lap (AC_PAUSE frames), removed from Apex's own clock */
  paused: number
  /** in the pit flag at racing speed (mod tracks with pit boxes on the road): ignored, noted */
  pitAtSpeed: boolean
  /** v1.5.33 coaching channel totals */
  acc: StatsAcc
  /** v1.5.33 metres between stored samples (doubles each time the trace is thinned) */
  minStep: number
  /** endurance: frames with the AI flag known, and of those the AI-driven ones */
  aiN: number
  aiFrames: number
}

/** Above this speed an in-pit flag is treated as a track-data quirk, not a pit visit (pit limiters are 60–80 km/h). */
export const PIT_SPEED_MAX = 25

/** v1.5.33: samples per lap trace before it is thinned (every other sample dropped, spacing doubled).
 * Keeps memory bounded on very long laps and hours of free roam; a normal lap never gets near it. */
export const MAX_TRACE_SAMPLES = 40000

type Q4 = [number, number, number, number]
interface QuadAcc { sum: number[]; max: number[]; n: number }
const quadAcc = (): QuadAcc => ({ sum: [0, 0, 0, 0], max: [-Infinity, -Infinity, -Infinity, -Infinity], n: 0 })
function addQuad(a: QuadAcc, v: readonly number[] | undefined) {
  if (!v || v.length !== 4) return
  for (let i = 0; i < 4; i++) { a.sum[i] += v[i]; if (v[i] > a.max[i]) a.max[i] = v[i] }
  a.n++
}
const r1 = (x: number) => Math.round(x * 10) / 10
const quadAvg = (a: QuadAcc): Q4 | undefined => (a.n ? (a.sum.map((s) => r1(s / a.n)) as Q4) : undefined)
const quadMax = (a: QuadAcc): Q4 | undefined => (a.n ? (a.max.map((s) => r1(s)) as Q4) : undefined)

/** Running per-lap totals of the coaching channels (every frame, not only stored samples). */
export interface StatsAcc {
  n: number; moving: number; speedSum: number; maxSpeed: number; full: number; braking: number; coasting: number; abs: number; tc: number
  maxLatG: number; maxLonG: number; maxBrakeG: number; gearChanges: number; lastGear: number | null; wheelsOut: number; pitLimiter: boolean
  tyre: QuadAcc; inner: QuadAcc; middle: QuadAcc; outer: QuadAcc; pressure: QuadAcc; brake: QuadAcc; slip: QuadAcc
  wearStart?: Q4; wearEnd?: Q4; fuelStart?: number; fuelEnd?: number; damageEnd?: number[]; posStart?: number; posEnd?: number
  compound?: string; maxSlipAngle: number; grip?: number; airTemp?: number; trackTemp?: number
}
export const newStatsAcc = (): StatsAcc => ({ n: 0, moving: 0, speedSum: 0, maxSpeed: 0, full: 0, braking: 0, coasting: 0, abs: 0, tc: 0, maxLatG: 0, maxLonG: 0, maxBrakeG: 0, gearChanges: 0, lastGear: null, wheelsOut: 0, pitLimiter: false, tyre: quadAcc(), inner: quadAcc(), middle: quadAcc(), outer: quadAcc(), pressure: quadAcc(), brake: quadAcc(), slip: quadAcc(), maxSlipAngle: 0 })

export function accumulateStats(a: StatsAcc, f: TelemetryFrame) {
  a.n++
  const fin = Number.isFinite
  if (fin(f.speed)) { a.speedSum += f.speed; if (f.speed > a.maxSpeed) a.maxSpeed = f.speed }
  const moving = f.speed > 5
  if (moving) {
    a.moving++
    if (f.throttle >= 0.98) a.full++
    if (f.brake > 0.05) a.braking++
    if (f.throttle < 0.05 && f.brake < 0.05) a.coasting++
    if (f.absActive) a.abs++
    if (f.tcActive) a.tc++
  }
  if (f.latG !== undefined && Math.abs(f.latG) > a.maxLatG) a.maxLatG = Math.abs(f.latG)
  if (f.lonG !== undefined) { if (f.lonG > a.maxLonG) a.maxLonG = f.lonG; if (-f.lonG > a.maxBrakeG) a.maxBrakeG = -f.lonG }
  if (a.lastGear != null && f.gear !== a.lastGear && f.gear > 0 && a.lastGear > 0) a.gearChanges++
  a.lastGear = f.gear
  if (f.wheelsOut !== undefined && f.wheelsOut > 2) a.wheelsOut++
  if (f.pitLimiter) a.pitLimiter = true
  addQuad(a.tyre, f.tyreTemp); addQuad(a.inner, f.tyreTempInner); addQuad(a.middle, f.tyreTempMiddle); addQuad(a.outer, f.tyreTempOuter)
  addQuad(a.pressure, f.tyrePressure); addQuad(a.brake, f.brakeTemp); addQuad(a.slip, f.wheelSlip)
  const wear = f.tyreWearRaw ?? f.tyreWear
  if (wear) { if (!a.wearStart) a.wearStart = [...wear] as Q4; a.wearEnd = [...wear] as Q4 }
  if (f.fuel !== undefined) { if (a.fuelStart === undefined) a.fuelStart = f.fuel; a.fuelEnd = f.fuel }
  if (f.carDamage) a.damageEnd = f.carDamage.slice()
  if (f.position !== undefined) { if (a.posStart === undefined) a.posStart = f.position; a.posEnd = f.position }
  if (f.tyreCompound) a.compound = f.tyreCompound
  if (f.slipAngle !== undefined && Math.abs(f.slipAngle) > a.maxSlipAngle && moving) a.maxSlipAngle = Math.abs(f.slipAngle)
  if (f.surfaceGrip !== undefined) a.grip = f.surfaceGrip
  if (f.airTemp !== undefined) a.airTemp = f.airTemp
  if (f.trackTemp !== undefined) a.trackTemp = f.trackTemp
}

export function statsFrom(a: StatsAcc): LapStats | undefined {
  if (!a.n) return undefined
  const pct = (k: number) => (a.moving ? Math.round((k / a.moving) * 1000) / 10 : undefined)
  const s: LapStats = {
    samples: a.n,
    maxSpeed: r1(a.maxSpeed * 3.6), avgSpeed: r1((a.speedSum / a.n) * 3.6),
    fullThrottlePct: pct(a.full), brakingPct: pct(a.braking), coastingPct: pct(a.coasting), absActivePct: pct(a.abs), tcActivePct: pct(a.tc),
    maxLatG: Math.round(a.maxLatG * 100) / 100, maxLonG: Math.round(a.maxLonG * 100) / 100, maxBrakeG: Math.round(a.maxBrakeG * 100) / 100,
    gearChanges: a.gearChanges,
    tyreTempAvg: quadAvg(a.tyre), tyreTempMax: quadMax(a.tyre),
    tyreTempInner: quadAvg(a.inner), tyreTempMiddle: quadAvg(a.middle), tyreTempOuter: quadAvg(a.outer),
    tyrePressureAvg: quadAvg(a.pressure), tyrePressureMax: quadMax(a.pressure),
    brakeTempAvg: quadAvg(a.brake), brakeTempMax: quadMax(a.brake),
    wheelSlipMax: quadMax(a.slip),
    wearStart: a.wearStart, wearEnd: a.wearEnd, fuelStart: a.fuelStart, fuelEnd: a.fuelEnd, damageEnd: a.damageEnd,
    positionStart: a.posStart, positionEnd: a.posEnd, wheelsOutSamples: a.wheelsOut, pitLimiterUsed: a.pitLimiter || undefined,
    compound: a.compound, maxSlipAngle: a.maxSlipAngle ? r1(a.maxSlipAngle) : undefined, surfaceGrip: a.grip, airTemp: a.airTemp, trackTemp: a.trackTemp
  }
  for (const k of Object.keys(s) as (keyof LapStats)[]) if (s[k] === undefined) delete s[k]
  return s
}

const OPTIONAL_TRACE = ['lockup', 'wheelspin', 'latG', 'lonG', 'ffb', 'clutch', 'abs', 'tc', 'vertG', 'slipAngle'] as const
/** Drops every other sample from every channel. */
export function decimateTrace(tr: LapTrace): void {
  const keep = <T>(a: T[] | undefined) => { if (!a) return; let j = 0; for (let i = 0; i < a.length; i += 2) a[j++] = a[i]; a.length = j }
  keep(tr.d); keep(tr.t); keep(tr.speed); keep(tr.throttle); keep(tr.brake); keep(tr.steer); keep(tr.gear); keep(tr.rpm); keep(tr.x); keep(tr.y)
  for (const k of OPTIONAL_TRACE) keep(tr[k])
}
/** Appends to an optional channel, back-filling NaN so it stays aligned with d. */
function pushOpt(tr: LapTrace, key: 'clutch' | 'abs' | 'tc' | 'vertG' | 'slipAngle', v: number | undefined, len: number) {
  if (v !== undefined && Number.isFinite(v)) { const arr = tr[key] ?? (tr[key] = new Array(len - 1).fill(NaN)); arr.push(v) }
  else if (tr[key]) tr[key]!.push(NaN)
}

interface Pending { lap: LapState; endTime: number; prevLast: number | undefined; next: TelemetryFrame; endedInPit: boolean; waitPaused: number }

export class LapRecorder {
  session: Session | null = null
  private cur: LapState = this.newLap(null, false)
  private lastFrame: TelemetryFrame | null = null
  private lapNo = -1
  private distAcc = 0
  private px = 0
  private py = 0
  private heading = 0
  private official = false
  private sawLastLap = false
  private pending: Pending | null = null
  private splitWait: { prev: number | undefined; since: number } | null = null
  constructor(private ev: RecorderEvents = {}) {}

  get currentTrace(): LapTrace { return this.cur.trace }
  get currentLapDistance(): number { return this.cur.trace.d[this.cur.trace.d.length - 1] ?? 0 }

  private newLap(f: TelemetryFrame | null, clean: boolean): LapState {
    return { trace: emptyTrace(), startTime: f?.time ?? NaN, invalid: false, startedInPit: !!f?.inPit, sawPit: !!f?.inPit, startedClean: clean, fuelStart: f?.fuel ?? NaN, tempAcc: [0, 0, 0, 0], tempN: 0, splits: [], splitsBroken: false, simLap: f?.lap ?? 0, wx: null, wheelsOutMax: undefined, paused: 0, pitAtSpeed: false, acc: newStatsAcc(), minStep: 0.5, aiN: 0, aiFrames: 0 }
  }

  private ensureSession(f: TelemetryFrame) {
    const stale = this.lastFrame && (f.time < this.lastFrame.time - 5 || f.time - this.lastFrame.time > 300)
    const changed = this.session && (this.session.sim !== f.sim || (f.track && !this.session.track.startsWith(f.track)))
    if (!this.session || stale || changed) {
      this.finalizePending(true)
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
        game: f.game,
        timingVersion: 2
      }
      this.official = false
      this.sawLastLap = false
      this.splitWait = null
      this.lastFrame = null
      this.cur = this.newLap(f, false)
      this.distAcc = 0
      this.lapNo = f.lap
    }
    if (f.trackLength && !this.session.trackLength) this.session.trackLength = f.trackLength
  }

  push(f: TelemetryFrame) {
    this.ensureSession(f)
    const s = this.session!
    const prev = this.lastFrame
    if (f.officialLaps) this.official = true
    if (f.lastLapTime !== undefined) this.sawLastLap = true
    if (f.bestLapTime && f.bestLapTime > 0) s.simBestLap = r3(f.bestLapTime)
    const dt = prev ? Math.max(0, Math.min(0.5, f.time - prev.time)) : 0
    const L = s.trackLength || f.trackLength || 0
    const hasDist = isFinite(f.lapDist) && f.lapDist >= 0

    // a lap waiting for the sim's official time
    if (this.pending) this.tryFinalize(f)

    // v1.4.4: paused (AC_PAUSE etc.) — nothing is recorded, but a lap that just ended can still pick up
    // the sim's official time, and the pause is taken off Apex's own lap clock
    if (f.paused) {
      const pdt = prev ? Math.max(0, f.time - prev.time) : 0
      this.cur.paused += pdt
      if (this.pending) this.pending.waitPaused += pdt
      this.lastFrame = f
      return
    }

    // lap boundary: the sim's counter first; a position wrap only when the adapter has no counter
    let boundary = false
    if (prev) {
      if (f.lap !== this.lapNo && f.lap > 0 && this.lapNo >= 0 && f.lap === this.lapNo + 1) boundary = true
      else if (!this.official && hasDist && L > 0 && isFinite(prev.lapDist) && prev.lapDist > L * 0.85 && f.lapDist < L * 0.15 && f.lap === this.lapNo) boundary = true
    }

    // spline sanity: the sim's lap distance jumping much further than the car moved
    if (prev && hasDist && isFinite(prev.lapDist) && dt > 0 && !boundary) {
      const dd = f.lapDist - prev.lapDist
      const moved = f.speed * dt
      const wrapLike = L > 0 && prev.lapDist > L * 0.85 && f.lapDist < L * 0.15
      if (!wrapLike && Math.abs(dd - moved) > Math.max(40, moved * 4 + 15)) s.splineUnreliable = true
      else if (wrapLike && this.official) s.splineUnreliable = true // wrapped without the counter moving
    }

    if (boundary) {
      this.closeLap(f, prev!)
      this.lapNo = f.lap
      this.cur = this.newLap(f, true)
      this.distAcc = 0
      this.splitWait = null
    } else if (f.lap !== this.lapNo && f.lap > 0) {
      this.lapNo = f.lap // jump (session restart / reset to pits)
      this.cur = this.newLap(f, false)
      this.distAcc = 0
      this.splitWait = null
    }

    // official split times: when the sector index advances, take the sim's lastSectorTime once it updates
    if (prev && f.sector !== undefined && prev.sector !== undefined && f.sector > prev.sector && !boundary) {
      this.splitWait = { prev: prev.lastSectorTime, since: f.time }
    }
    if (this.splitWait) {
      if (f.lastSectorTime !== undefined && f.lastSectorTime > 0 && f.lastSectorTime !== this.splitWait.prev) { this.cur.splits.push(r3(f.lastSectorTime)); this.splitWait = null }
      else if (f.time - this.splitWait.since > 2) { this.cur.splitsBroken = true; this.splitWait = null }
    }

    // distance: the sim's value, or integrated speed when the sim gives none / its spline is unreliable
    this.distAcc += f.speed * dt
    const d = hasDist && !s.splineUnreliable ? f.lapDist : this.distAcc
    let x = f.x, y = f.y
    if (x === undefined || y === undefined || !isFinite(x) || !isFinite(y)) {
      if (f.yaw !== undefined) this.heading = f.yaw
      else if (prev) this.heading -= (f.steer || 0) * 0.15 * f.speed * dt * 0.1
      this.px += Math.cos(this.heading) * f.speed * dt
      this.py += Math.sin(this.heading) * f.speed * dt
      x = this.px; y = this.py
    }
    const c = this.cur
    if (f.lapInvalid) c.invalid = true
    if (f.aiControlled !== undefined) { c.aiN++; if (f.aiControlled) c.aiFrames++ }
    if (f.inPit) { if (f.speed < PIT_SPEED_MAX) c.sawPit = true; else c.pitAtSpeed = true }
    if (f.tyreTemp) { f.tyreTemp.forEach((t, i) => (c.tempAcc[i] += t)); c.tempN++ }
    if (f.weather) {
      const w = f.weather
      if (!c.wx) c.wx = { rainMin: w.rain, rainMax: w.rain, wetMin: w.wetness ?? NaN, wetMax: w.wetness ?? NaN, grip: new Set(), source: w.source }
      c.wx.rainMin = Math.min(c.wx.rainMin, w.rain); c.wx.rainMax = Math.max(c.wx.rainMax, w.rain)
      if (w.wetness !== undefined) { c.wx.wetMin = isNaN(c.wx.wetMin) ? w.wetness : Math.min(c.wx.wetMin, w.wetness); c.wx.wetMax = isNaN(c.wx.wetMax) ? w.wetness : Math.max(c.wx.wetMax, w.wetness) }
      if (w.grip) c.wx.grip.add(w.grip)
    }
    if (f.wheelsOut !== undefined) c.wheelsOutMax = Math.max(c.wheelsOutMax ?? 0, f.wheelsOut)
    accumulateStats(c.acc, f)
    const tr = c.trace
    const lastD = tr.d[tr.d.length - 1]
    // when the spline jumps we switch to integrated distance; keep samples monotonic in d
    const dd = s.splineUnreliable && lastD !== undefined && d <= lastD ? lastD + Math.max(0.6, f.speed * dt) : d
    if (lastD === undefined || dd > lastD + c.minStep) {
      tr.d.push(Math.round(dd * 10) / 10)
      tr.t.push(r3(f.time - c.startTime - c.paused))
      tr.speed.push(r3(f.speed))
      tr.throttle.push(r3(f.throttle))
      tr.brake.push(r3(f.brake))
      tr.steer.push(r3(f.steer))
      tr.gear.push(f.gear)
      tr.rpm.push(Math.round(f.rpm))
      tr.x.push(Math.round(x * 10) / 10)
      tr.y.push(Math.round(y * 10) / 10)
      tr.lockup!.push(Math.round((f.lockup ?? 0) * 100) / 100)
      tr.wheelspin!.push(Math.round((f.wheelspin ?? 0) * 100) / 100)
      tr.latG!.push(Math.round((f.latG ?? 0) * 100) / 100)
      tr.lonG!.push(Math.round((f.lonG ?? 0) * 100) / 100)
      if (f.ffb !== undefined && isFinite(f.ffb)) { if (!tr.ffb) tr.ffb = new Array(tr.d.length - 1).fill(NaN); tr.ffb.push(Math.round(f.ffb * 1000) / 1000) } else if (tr.ffb) tr.ffb.push(NaN)
      const n = tr.d.length
      pushOpt(tr, 'clutch', f.clutch !== undefined ? Math.round(f.clutch * 1000) / 1000 : undefined, n)
      pushOpt(tr, 'abs', f.absActive === undefined ? undefined : f.absActive ? 1 : 0, n)
      pushOpt(tr, 'tc', f.tcActive === undefined ? undefined : f.tcActive ? 1 : 0, n)
      pushOpt(tr, 'vertG', f.vertG !== undefined ? Math.round(f.vertG * 100) / 100 : undefined, n)
      pushOpt(tr, 'slipAngle', f.slipAngle !== undefined ? Math.round(f.slipAngle * 10) / 10 : undefined, n)
      if (n >= MAX_TRACE_SAMPLES) { decimateTrace(tr); c.minStep *= 2 }
    }
    this.lastFrame = f
  }

  private closeLap(next: TelemetryFrame, prev: TelemetryFrame) {
    this.finalizePending(true)
    const p: Pending = { lap: this.cur, endTime: next.time, prevLast: prev.lastLapTime, next, endedInPit: !!next.inPit, waitPaused: 0 }
    // the sim publishes the new last-lap time on this frame or shortly after
    if (!this.sawLastLap) { this.finish(p, undefined); return }
    this.pending = p
    this.tryFinalize(next)
  }

  private tryFinalize(f: TelemetryFrame) {
    const p = this.pending
    if (!p) return
    if (f.lastLapTime !== undefined && f.lastLapTime > 0 && f.lastLapTime !== p.prevLast) { this.pending = null; this.finish(p, f.lastLapTime, f) }
    else if (!f.paused && f.time - p.endTime - p.waitPaused > OFFICIAL_WAIT_S) { this.pending = null; this.finish(p, undefined, f) }
  }

  private finalizePending(_force: boolean) {
    if (this.pending) { const p = this.pending; this.pending = null; this.finish(p, undefined) }
  }

  private finish(p: Pending, official: number | undefined, latest?: TelemetryFrame) {
    const s = this.session!
    const c = p.lap
    const tr = c.trace
    const computed = p.endTime - c.startTime - c.paused
    const isOut = !c.startedClean || c.startedInPit
    const isIn = !isOut && (c.sawPit || p.endedInPit)
    if (tr.d.length < 20 && !official) return
    if (!isFinite(computed) && !official) return
    let time = official ?? computed
    let timing: Lap['timing'] = official ? 'official' : 'estimated'
    const notes: string[] = []
    // reconcile our samples with the official time
    const span = tr.t.length ? tr.t[tr.t.length - 1] : 0
    const covered = tr.d.length ? tr.d[tr.d.length - 1] - tr.d[0] : 0
    const L = s.trackLength || covered
    let mismatch = false
    if (official) {
      if (isFinite(computed) && Math.abs(computed - official) / official > TRACE_TOLERANCE) { mismatch = true; notes.push(`Apex's clock (${computed.toFixed(3)} s) disagreed with the sim's lap time (${official.toFixed(3)} s); the sim's time is used.`) }
      if (span < official * (1 - TRACE_TOLERANCE * 3)) { mismatch = true; notes.push('Telemetry samples cover only part of the lap.') }
    } else {
      if (this.official && !isOut) notes.push('The sim did not publish a lap time; Apex timed it between lap-counter changes.')
      if (!this.official && (tr.d[0] > 60 || covered < L * 0.9)) { if (!isOut) return } // no counter and a partial lap: not a lap
    }
    if (c.pitAtSpeed) notes.push('The track reported the car "in the pits" at racing speed (a mod-track pit-box quirk); that was ignored.')
    if (s.splineUnreliable) { mismatch = mismatch || (L > 0 && Math.abs(covered - L) / L > 0.05); notes.push('The track’s position data jumped (mod spline); distance was integrated from speed.') }
    if (!official && this.official && !isOut && mismatch) { timing = 'unreliable' }
    if (!s.trackLength && !s.splineUnreliable) s.trackLength = Math.round(covered)
    // sectors: the sim's splits, else estimated from a trustworthy trace, else none
    let sectors: number[] = []
    let sectorSource: Lap['sectorSource'] = undefined
    const nSec = (latest ?? p.next).sectorCount
    if (c.splits.length && !c.splitsBroken && (!nSec || c.splits.length === nSec - 1)) {
      const last = time - c.splits.reduce((a, b) => a + b, 0)
      if (last > 0 && c.splits.every((x) => x > 0)) { sectors = [...c.splits, r3(last)]; sectorSource = 'sim' }
    }
    if (!sectorSource && !mismatch && !s.splineUnreliable && tr.d.length >= 20 && s.trackLength) { sectors = sectorSplits(tr, s.trackLength, time); sectorSource = 'estimated' }
    time = r3(time)
    const lap: Lap = {
      id: `${s.id}_L${s.laps.length + 1}`,
      number: s.laps.length + 1,
      time,
      sectors,
      valid: !c.invalid && !isOut && !isIn && timing !== 'unreliable',
      trace: tr,
      fuelUsed: isFinite(c.fuelStart) && p.next.fuel !== undefined ? Math.round((c.fuelStart - p.next.fuel) * 100) / 100 : undefined,
      tyreTempAvg: c.tempN ? (c.tempAcc.map((t) => Math.round(t / c.tempN)) as [number, number, number, number]) : undefined,
      tyreWearEnd: p.next.tyreWear,
      kind: isOut ? 'out' : isIn ? 'in' : 'timed',
      timing,
      traceMismatch: mismatch || undefined,
      sectorSource,
      timingNote: notes.length ? notes.join(' ') : undefined,
      conditions: c.wx ? { rainMax: r3(c.wx.rainMax), rainMin: r3(c.wx.rainMin), wetMax: isNaN(c.wx.wetMax) ? undefined : r3(c.wx.wetMax), wetMin: isNaN(c.wx.wetMin) ? undefined : r3(c.wx.wetMin), grip: c.wx.grip.size ? [...c.wx.grip] : undefined, source: c.wx.source } : undefined,
      maxWheelsOut: c.wheelsOutMax,
      stats: statsFrom(c.acc),
      traceDecimated: c.minStep > 0.5 || undefined,
      aiDriven: c.aiN && c.aiFrames / c.aiN >= 0.5 ? true : undefined,
      exclusion: isOut ? (c.startedInPit ? 'Out-lap: it started from the pit box / pit lane, so it was a standing start, not a flying lap.' : 'Out-lap: Apex started recording part-way round this lap.')
        : isIn ? 'In-lap: it ended in the pits.'
        : c.invalid ? 'The sim flagged this lap invalid (track limits or a cut).'
        : timing === 'unreliable' ? 'Timing unreliable: the sim did not publish a lap time and Apex\u2019s samples don\u2019t cover the lap.'
        : undefined
    }
    s.laps.push(lap)
    this.ev.onLap?.(lap, s)
  }

  /** v1.4.4: the sim stopped sending frames (paused in a menu, alt-tabbed, exited) — finish a lap that already
   * crossed the line instead of leaving it waiting for an official time that will never arrive. */
  settle(): void { this.finalizePending(true) }

  /** True when a completed lap is still waiting for the sim's official time. */
  get hasPending(): boolean { return !!this.pending }

  /** Close the session (e.g. sim exited). */
  flush(): Session | null {
    this.finalizePending(true)
    const s = this.session
    if (s && s.laps.length) this.ev.onSession?.(s)
    this.session = null
    this.lastFrame = null
    return s
  }
}
