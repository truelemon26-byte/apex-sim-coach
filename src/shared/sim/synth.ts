// Physics-based synthetic lap generator used by demo mode, replay and tests.
// Computes the grip-limited speed profile of the track, then layers a driver model
// (braking efficiency, coasting, trail-braking quality, apex speed, throttle timing,
// lock-ups, wheelspin, steering corrections) so the coach finds genuine, varied issues.

import { buildTrack, BuiltTrack, TrackCorner } from '../tracks'
import type { Lap, LapTrace, Session, SessionType } from '../types'
import { CarModel, GT3 } from './car'
import { gauss, mulberry32 } from './rng'

const G = 9.81

export interface CornerHabit {
  brakeEff: number      // fraction of max decel used in the straight-line stop (0.55..1)
  coastM: number        // metres coasting between brake release and turn-in
  trail: number         // 0..1 how much braking continues into corner entry
  apexFactor: number    // fraction of grip-limited apex speed carried
  throttleDelayM: number// metres after apex before committing to throttle
  throttleAggr: number  // 0.5..1.15 how hard the throttle is applied on exit
  lockupRisk: number    // 0..1 probability per lap
  spinRisk: number      // 0..1 probability per lap
  sawing: number        // 0..1 steering correction amplitude
}

export interface DriverProfile {
  name: string
  skill: number          // 0 (first day) .. 1 (alien)
  inconsistency: number  // 0..1
  seed: number
}

export function baseHabits(track: BuiltTrack, p: DriverProfile): CornerHabit[] {
  const rnd = mulberry32(p.seed * 7919 + track.length)
  const s = p.skill
  return track.corners.map(() => {
    const weak = rnd() < 0.45 - s * 0.3 ? 1 : 0 // some corners are "problem corners"
    return {
      brakeEff: clamp(0.62 + s * 0.34 - weak * 0.1 + gauss(rnd) * 0.04, 0.5, 1),
      coastM: Math.max(0, (1 - s) * 34 + weak * 18 + gauss(rnd) * 6),
      trail: clamp(0.15 + s * 0.8 - weak * 0.2 + gauss(rnd) * 0.08, 0, 1),
      apexFactor: clamp(0.86 + s * 0.13 - weak * 0.04 + gauss(rnd) * 0.015, 0.78, 1),
      throttleDelayM: Math.max(0, (1 - s) * 40 + weak * 15 + gauss(rnd) * 6),
      throttleAggr: clamp(0.66 + s * 0.34 + gauss(rnd) * 0.08, 0.5, 1.15),
      lockupRisk: clamp(0.02 + (1 - s) * 0.08 + weak * 0.08, 0, 0.5),
      spinRisk: clamp(0.02 + (1 - s) * 0.1 + weak * 0.06, 0, 0.5),
      sawing: clamp((1 - s) * 0.5 + weak * 0.2, 0, 1)
    }
  })
}

function clamp(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)) }

function jitter(h: CornerHabit, amt: number, rnd: () => number, improve: number): CornerHabit {
  return {
    brakeEff: clamp(h.brakeEff + improve * 0.03 + gauss(rnd) * 0.05 * amt, 0.5, 1),
    coastM: Math.max(0, h.coastM * (1 - improve * 0.25) + gauss(rnd) * 9 * amt),
    trail: clamp(h.trail + improve * 0.05 + gauss(rnd) * 0.1 * amt, 0, 1),
    apexFactor: clamp(h.apexFactor + improve * 0.008 + gauss(rnd) * 0.018 * amt, 0.75, 1),
    throttleDelayM: Math.max(0, h.throttleDelayM * (1 - improve * 0.2) + gauss(rnd) * 10 * amt),
    throttleAggr: clamp(h.throttleAggr + gauss(rnd) * 0.08 * amt, 0.45, 1.2),
    lockupRisk: h.lockupRisk,
    spinRisk: h.spinRisk,
    sawing: clamp(h.sawing + gauss(rnd) * 0.1 * amt, 0, 1)
  }
}

interface LapSimResult { trace: LapTrace; time: number }

/** Index of the corner whose turn-in lies at or after distance d (wrapping). */
function nextCornerIdx(corners: TrackCorner[], d: number, L: number): number {
  let best = 0, bestGap = Infinity
  corners.forEach((c, i) => {
    let gap = c.start - d
    if (gap < 0) gap += L
    if (gap < bestGap) { bestGap = gap; best = i }
  })
  return best
}

export function simulateLap(track: BuiltTrack, car: CarModel, habits: CornerHabit[], rnd: () => number, idealMode = false): LapSimResult {
  const pts = track.points
  const N = pts.length
  const ds = track.step
  const L = track.length
  const latMax = (v: number) => G * (car.latA + car.latB * v * v)
  const brkMax = (v: number) => G * (car.brkA + car.brkB * v * v)
  const drag = (v: number) => car.dragK * v * v + car.roll
  const kEff = pts.map((p) => Math.abs(p.kappa) / 1.32) // racing line uses ~32% more radius than centreline

  // Per-point corner context
  const ctxCorner = new Int16Array(N)
  const inArcEntry = new Uint8Array(N)
  const inArc = new Uint8Array(N)
  const afterApex = new Float32Array(N).fill(-1)
  const coastZone = new Uint8Array(N)
  const prevCorner = new Int16Array(N)
  for (let i = 0; i < N; i++) {
    ctxCorner[i] = nextCornerIdx(track.corners, pts[i].d, L)
    let best = track.corners.length - 1, gap = Infinity
    track.corners.forEach((c, ci) => { let g = pts[i].d - c.apex; if (g < 0) g += L; if (g < gap) { gap = g; best = ci } })
    prevCorner[i] = best
  }
  track.corners.forEach((c, ci) => {
    const h = habits[ci]
    for (let i = 0; i < N; i++) {
      const d = pts[i].d
      if (d >= c.start && d < c.apex) { inArcEntry[i] = 1; inArc[i] = 1; ctxCorner[i] = ci }
      if (d >= c.apex && d < c.end) { inArc[i] = 1 }
      let dd = d - c.apex; if (dd < 0) dd += L
      if (dd >= 0 && dd < (idealMode ? 0 : h.throttleDelayM)) afterApex[i] = ci
      let pre = c.start - d; if (pre < 0) pre += L
      if (!idealMode && pre > 0 && pre <= h.coastM) coastZone[i] = 1
    }
  })

  // 1) cornering speed caps (grip limited, iterative due to downforce)
  const cap = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    const k = kEff[i]
    let vmax = 92
    if (k > 1e-5) {
      const denom = k - G * car.latB
      vmax = denom > 0 ? Math.sqrt((G * car.latA) / denom) : 92
    }
    cap[i] = Math.min(92, vmax)
  }
  // Driver apex factor applies through the arc
  if (!idealMode) {
    track.corners.forEach((c, ci) => {
      for (let i = 0; i < N; i++) {
        const d = pts[i].d
        if (d >= c.start - 10 && d <= c.end) cap[i] *= habits[ci].apexFactor
      }
    })
  }

  // 2) backward pass: braking (two loops for wrap-around)
  const vb = Float64Array.from(cap)
  for (let pass = 0; pass < 2; pass++) {
    for (let j = N - 1; j >= 0; j--) {
      const i = j
      const nx = (i + 1) % N
      const v = vb[nx]
      const h = habits[ctxCorner[i]]
      const coastDecel = drag(v) + car.engineBrake
      let decel: number
      const lat = v * v * kEff[i]
      const circle = Math.sqrt(Math.max(0, 1 - (lat / latMax(v)) ** 2))
      if (idealMode) {
        decel = brkMax(v) * circle + drag(v)
      } else if (coastZone[i]) {
        decel = coastDecel
      } else if (inArcEntry[i]) {
        decel = h.trail * (brkMax(v) * h.brakeEff * circle + drag(v)) + (1 - h.trail) * coastDecel
      } else {
        decel = brkMax(v) * h.brakeEff * Math.max(0.35, circle) + drag(v)
      }
      vb[i] = Math.min(vb[i], Math.sqrt(v * v + 2 * decel * ds))
    }
  }

  // 3) forward pass: traction / power limited acceleration
  const v = new Float64Array(N)
  v[0] = vb[0]
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < N; i++) {
      const nx = (i + 1) % N
      const cur = v[i]
      const lat = cur * cur * kEff[i]
      const circle = Math.sqrt(Math.max(0, 1 - (lat / latMax(Math.max(cur, 1))) ** 2))
      const aggr = idealMode ? 1 : habits[ctxCorner[i]].throttleAggr
      let acc = Math.min(G * car.traction * circle * Math.min(1, aggr), car.power / (car.mass * Math.max(cur, 3))) - drag(cur)
      const ca = afterApex[i]
      if (ca >= 0) acc = Math.min(acc, -drag(cur) * 0.15) // waiting for throttle: maintenance
      const nv = Math.sqrt(Math.max(1, cur * cur + 2 * acc * ds))
      if (nx === 0 && pass === 0) { v[0] = Math.min(vb[0], nv); continue }
      if (nx === 0) break
      v[nx] = Math.min(vb[nx], nv)
    }
  }

  // 4) derive channels
  const tr: LapTrace = { d: [], t: [], speed: [], throttle: [], brake: [], steer: [], gear: [], rpm: [], x: [], y: [], lockup: [], wheelspin: [], latG: [], lonG: [] }
  // per-lap random events
  const lockCorner = track.corners.map((_, ci) => !idealMode && rnd() < habits[ci].lockupRisk)
  const spinCorner = track.corners.map((_, ci) => !idealMode && rnd() < habits[ci].spinRisk)
  let t = 0
  let gear = 1
  let thrS = 0, brkS = 0
  let brakeOnsetCorner = -1
  let lockLeft = 0, spinLeft = 0
  const steerRange = ((car.wheelRangeDeg / 2) * Math.PI) / 180
  for (let i = 0; i < N; i++) {
    const nx = (i + 1) % N
    const vi = v[i]
    const vn = nx === 0 ? v[N - 1] : v[nx]
    const a = (vn * vn - vi * vi) / (2 * ds)
    const need = a + drag(vi)
    const powerAcc = car.power / (car.mass * Math.max(vi, 3))
    let thr = 0, brk = 0
    if (need > 0.05) thr = clamp(Math.sqrt(need / Math.min(powerAcc, G * car.traction * 1.08)), 0, 1)
    if (afterApex[i] >= 0) thr = Math.min(thr, 0.12) // waiting to commit: light maintenance throttle
    else if (need < -car.engineBrake - 0.25) brk = clamp((-need - car.engineBrake * 0.4) / brkMax(vi), 0, 1)
    // light pedal smoothing (driver foot dynamics) — faster on application than release
    thrS += (thr - thrS) * (thr > thrS ? 0.55 : 0.75)
    brkS += (brk - brkS) * (brk > brkS ? 0.8 : 0.45)
    if (thrS < 0.01) thrS = 0
    if (brkS < 0.01) brkS = 0
    // events
    const ci = ctxCorner[i]
    if (brkS > 0.2 && brakeOnsetCorner !== ci) {
      brakeOnsetCorner = ci
      if (lockCorner[ci]) lockLeft = 8 + Math.floor(rnd() * 10)
    }
    const pc = prevCorner[i]
    if (afterApex[i] < 0 && thrS > 0.6 && gear <= 3 && spinCorner[pc] && spinLeft === 0) {
      spinLeft = 6 + Math.floor(rnd() * 8); spinCorner[pc] = false
    }
    const lock = lockLeft > 0 ? clamp(0.55 + rnd() * 0.45, 0, 1) : 0
    const spin = spinLeft > 0 ? clamp(0.5 + rnd() * 0.5, 0, 1) : 0
    if (lockLeft > 0) lockLeft--
    if (spinLeft > 0) spinLeft--
    // steering (bicycle model + understeer + corrections)
    const k = pts[i].kappa / 1.32
    const latUse = (vi * vi * Math.abs(k)) / latMax(vi)
    let wheel = Math.atan(car.wheelbase * k) * car.steerRatio * (1 + 0.35 * latUse ** 3)
    const saw = idealMode ? 0 : habits[ci].sawing * (inArc[i] ? 1 : 0.1)
    wheel += saw * 0.06 * Math.sin(i * 0.9 + rnd() * 0.6) * (0.5 + latUse)
    if (spin > 0) wheel -= Math.sign(k || 1) * 0.25 * spin // opposite lock catch
    const steer = clamp(wheel / steerRange, -1, 1)
    // gearbox
    const wheelRpm = (vi / (2 * Math.PI * car.tyreRadius)) * 60
    const shiftUp = car.maxRpm * 0.95
    while (gear < car.ratios.length && wheelRpm * car.ratios[gear - 1] > shiftUp) gear++
    while (gear > 1 && wheelRpm * car.ratios[gear - 2] < car.maxRpm * 0.68) gear--
    const rpm = Math.max(car.idleRpm, wheelRpm * car.ratios[gear - 1] * (1 + spin * 0.12))
    const r3 = (n: number) => Math.round(n * 1000) / 1000
    tr.d.push(pts[i].d)
    tr.t.push(r3(t))
    tr.speed.push(r3(vi))
    tr.throttle.push(r3(thrS))
    tr.brake.push(r3(brkS))
    tr.steer.push(r3(steer))
    tr.gear.push(gear)
    tr.rpm.push(Math.round(rpm))
    tr.x.push(Math.round(pts[i].x * 10) / 10)
    tr.y.push(Math.round(pts[i].y * 10) / 10)
    tr.lockup!.push(r3(lock))
    tr.wheelspin!.push(r3(spin))
    tr.latG!.push(r3((vi * vi * k) / G))
    tr.lonG!.push(r3(a / G))
    t += ds / Math.max(1, (vi + vn) / 2)
    // lockups and wheelspin cost a little time
    t += lock * 0.004 + spin * 0.006
  }
  return { trace: tr, time: t }
}

export function sectorSplits(trace: LapTrace, L: number, total: number): number[] {
  const at = (frac: number) => {
    const target = L * frac
    for (let i = 1; i < trace.d.length; i++) {
      if (trace.d[i] >= target) {
        const f = (target - trace.d[i - 1]) / (trace.d[i] - trace.d[i - 1])
        return trace.t[i - 1] + f * (trace.t[i] - trace.t[i - 1])
      }
    }
    return total
  }
  const s1 = at(1 / 3), s2 = at(2 / 3)
  return [s1, s2 - s1, total - s2].map((x) => Math.round(x * 1000) / 1000)
}

export interface GenerateOptions {
  trackId: string
  car?: CarModel
  profile: DriverProfile
  laps?: number
  date?: Date
  type?: SessionType
  id?: string
}

export function generateSession(o: GenerateOptions): Session {
  const track = buildTrack(o.trackId)
  const car = o.car ?? GT3
  const rnd = mulberry32(o.profile.seed)
  const base = baseHabits(track, o.profile)
  const nLaps = o.laps ?? 10
  const laps: Lap[] = []
  for (let n = 0; n < nLaps; n++) {
    const improve = Math.min(1, n / Math.max(1, nLaps - 1))
    const habits = base.map((h) => jitter(h, 0.3 + o.profile.inconsistency, rnd, improve))
    const res = simulateLap(track, car, habits, rnd)
    const invalid = rnd() < 0.08 + (1 - o.profile.skill) * 0.06
    laps.push({
      id: `${o.id ?? 'demo'}_L${n + 1}`,
      number: n + 1,
      time: Math.round(res.time * 1000) / 1000,
      sectors: sectorSplits(res.trace, track.length, res.time),
      valid: !invalid,
      trace: res.trace,
      fuelUsed: Math.round(car.fuelPerKm * (track.length / 1000) * (0.95 + rnd() * 0.1) * 100) / 100,
      tyreTempAvg: [82, 84, 79, 80].map((x) => Math.round(x + n * 0.6 + gauss(rnd) * 2)) as [number, number, number, number],
      tyreWearEnd: [0, 1, 2, 3].map((w) => Math.round((1 - (n + 1) * (0.006 + w * 0.0005)) * 1000) / 1000) as [number, number, number, number]
    })
  }
  const date = o.date ?? new Date()
  return {
    id: o.id ?? `demo_${o.trackId}_${date.getTime()}`,
    sim: 'demo',
    track: track.def.name,
    trackId: track.def.id,
    trackLength: track.length,
    car: car.name,
    type: o.type ?? 'practice',
    date: date.toISOString(),
    laps,
    demo: true
  }
}

/** The "coach reference": a near-optimal lap from the same physics with no driver errors. */
export function idealLap(trackId: string, car: CarModel = GT3): LapSimResult {
  const track = buildTrack(trackId)
  const neutral: CornerHabit[] = track.corners.map(() => ({ brakeEff: 1, coastM: 0, trail: 1, apexFactor: 1, throttleDelayM: 0, throttleAggr: 1, lockupRisk: 0, spinRisk: 0, sawing: 0 }))
  return simulateLap(track, car, neutral, mulberry32(1), true)
}

/** Builds a believable 6-week history of practice for the demo profile. */
export function demoHistory(now = new Date()): Session[] {
  const out: Session[] = []
  const plan: { daysAgo: number; track: string; skill: number; laps: number; type: SessionType }[] = [
    { daysAgo: 41, track: 'brands-indy', skill: 0.12, laps: 8, type: 'practice' },
    { daysAgo: 37, track: 'brands-indy', skill: 0.16, laps: 10, type: 'practice' },
    { daysAgo: 33, track: 'brands-indy', skill: 0.2, laps: 12, type: 'drill' },
    { daysAgo: 28, track: 'monza', skill: 0.18, laps: 7, type: 'practice' },
    { daysAgo: 24, track: 'brands-indy', skill: 0.26, laps: 12, type: 'practice' },
    { daysAgo: 19, track: 'monza', skill: 0.27, laps: 8, type: 'practice' },
    { daysAgo: 14, track: 'brands-indy', skill: 0.33, laps: 12, type: 'drill' },
    { daysAgo: 9, track: 'monza', skill: 0.36, laps: 9, type: 'race' },
    { daysAgo: 5, track: 'brands-indy', skill: 0.4, laps: 12, type: 'practice' },
    { daysAgo: 2, track: 'brands-indy', skill: 0.44, laps: 14, type: 'practice' },
    { daysAgo: 1, track: 'monza', skill: 0.45, laps: 10, type: 'practice' }
  ]
  plan.forEach((p, i) => {
    const date = new Date(now.getTime() - p.daysAgo * 86400000)
    date.setHours(19, 30, 0, 0)
    out.push(generateSession({
      id: `demo_${i + 1}_${p.track}`,
      trackId: p.track,
      profile: { name: 'Liam', skill: p.skill, inconsistency: 0.55 - p.skill * 0.6, seed: 1000 + i * 17 },
      laps: p.laps,
      date,
      type: p.type
    }))
  })
  return out
}

/** v1.4.8: proves a stored session is one the old first-run seeding generated (same id, same lap count, identical lap times and validity). */
export function isGeneratedDemoSession(s: Session): boolean {
  if (!/^demo_\d+_/.test(s.id) || !Array.isArray(s.laps)) return false
  const ref = demoHistory(new Date(s.date)).find((x) => x.id === s.id)
  return !!ref && ref.laps.length === s.laps.length && ref.laps.every((l, i) => l.time === s.laps[i]?.time && l.valid === s.laps[i]?.valid)
}
