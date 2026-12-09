// Corner detection and per-corner metric extraction. Works for any sim: zones are derived
// from the reference lap's speed trace; if the track is known its real corner names are attached.

import type { LapTrace } from '../types'
import { buildTrack, TRACKS } from '../tracks'
import { idxAt, smooth, valueAt, timeAt } from './interp'

export interface CornerZone {
  index: number
  name: string
  start: number   // m (speed max before)
  apex: number    // m (min speed on reference)
  end: number     // m (speed max after)
  direction: 'left' | 'right'
  flat: boolean   // taken without meaningful slowdown on reference
  complex?: boolean // multi-apex complex (chicane/esses)
}

export interface CornerMetrics {
  zone: number
  time: number            // time through zone
  entrySpeed: number      // m/s at zone start
  brakePoint: number | null
  liftPoint: number | null
  brakePeak: number
  brakeRelease: number | null
  turnIn: number | null
  trailM: number          // metres braking after turn-in
  trailRatio: number      // fraction of braking distance after turn-in
  coastTime: number       // s with neither pedal applied
  minSpeed: number
  minSpeedD: number
  throttlePickup: number | null
  fullThrottle: number | null
  exitSpeed: number
  minGear: number
  apexRpm: number
  lockup: number          // 0..1 max
  wheelspin: number       // 0..1 max
  steerCorrections: number
  throttleLifts: number   // lift-and-reapply events after pickup
}

function trackIdFromName(name?: string): string | undefined {
  if (!name) return undefined
  const n = name.toLowerCase()
  return TRACKS.find((t) => n.includes(t.name.toLowerCase()) || n.includes(t.id) || (t.id === 'brands-indy' && n.includes('brands')) || (t.id === 'monza' && n.includes('monza')))?.id
}

export function detectCorners(ref: LapTrace, trackName?: string, trackId?: string): CornerZone[] {
  const sp = smooth(ref.speed, 4)
  const N = sp.length
  const L = ref.d[N - 1]
  const tid = trackId ?? trackIdFromName(trackName)
  let apexIdx: number[] = []
  let names: string[] = []
  let dirs: ('left' | 'right')[] = []
  let complexes: boolean[] = []
  if (tid) {
    const tr = buildTrack(tid)
    for (const c of tr.corners) {
      const a = idxAt(ref.d, c.start - 15), b = idxAt(ref.d, c.end + 10)
      let mi = a
      for (let i = a; i <= b; i++) if (sp[i] < sp[mi]) mi = i
      apexIdx.push(mi); names.push(c.name); dirs.push(c.direction); complexes.push(tr.def.segments.some((sg) => sg.group === c.name))
    }
  } else {
    // generic: local minima with a meaningful slowdown, or sustained steering
    const win = Math.max(3, Math.round(60 / Math.max(0.5, L / N)))
    for (let i = 1; i < N - 1; i++) {
      let isMin = true
      for (let j = Math.max(0, i - win); j <= Math.min(N - 1, i + win); j++) if (sp[j] < sp[i]) { isMin = false; break }
      if (!isMin) continue
      let pre = sp[i]
      for (let j = i; j >= Math.max(0, i - win * 4); j--) pre = Math.max(pre, sp[j])
      if (pre - sp[i] < 2.5) continue
      if (apexIdx.length && ref.d[i] - ref.d[apexIdx[apexIdx.length - 1]] < 40) continue
      apexIdx.push(i)
    }
    names = apexIdx.map((_, k) => `Turn ${k + 1}`)
    dirs = apexIdx.map((i) => (ref.steer[i] >= 0 ? 'right' : 'left'))
  }
  const zones: CornerZone[] = []
  apexIdx.forEach((ai, k) => {
    const prev = k > 0 ? apexIdx[k - 1] : 0
    const next = k < apexIdx.length - 1 ? apexIdx[k + 1] : N - 1
    let si = prev, ei = next
    for (let i = prev; i <= ai; i++) if (sp[i] >= sp[si]) si = i
    for (let i = ai; i <= next; i++) if (sp[i] > sp[ei] || ei === next) { if (sp[i] >= sp[ei]) ei = i }
    // end: first point after apex where speed reaches 97% of the next straight's max
    let mx = ai
    for (let i = ai; i <= next; i++) if (sp[i] > sp[mx]) mx = i
    ei = mx
    for (let i = ai; i <= mx; i++) if (sp[i] >= sp[ai] + (sp[mx] - sp[ai]) * 0.85) { ei = i; break }
    const flat = sp[si] - sp[ai] < 2.5
    zones.push({ index: k, name: names[k], start: ref.d[si], apex: ref.d[ai], end: ref.d[Math.max(ei, ai + 1)] ?? ref.d[ai], direction: dirs[k], flat, complex: complexes[k] ?? false })
  })
  return zones
}

export function cornerMetrics(tr: LapTrace, z: CornerZone, maxRpm = 8000): CornerMetrics {
  const a = idxAt(tr.d, z.start), b = Math.min(tr.d.length - 1, idxAt(tr.d, z.end) + 1)
  const apexI = idxAt(tr.d, z.apex)
  let brakePoint: number | null = null, liftPoint: number | null = null, brakePeak = 0, brakeRelease: number | null = null
  let maxSteer = 0
  for (let i = a; i <= b; i++) maxSteer = Math.max(maxSteer, Math.abs(tr.steer[i]))
  let turnIn: number | null = null
  for (let i = a; i <= b; i++) if (Math.abs(tr.steer[i]) > Math.max(0.03, maxSteer * 0.3)) { turnIn = tr.d[i]; break }
  // braking: search from zone start to a little past apex
  const searchEnd = Math.min(b, apexI + Math.round((b - apexI) * 0.5))
  // a lap that brakes earlier than the reference starts braking before the zone: walk back to the real onset
  let a0 = a
  const back = Math.max(0, idxAt(tr.d, z.start - 250))
  while (a0 > back && (tr.brake[a0] > 0.1 || tr.throttle[a0] < 0.85) && (tr.brake[a0 - 1] > 0.1 || tr.throttle[a0 - 1] < 0.85)) a0--
  for (let i = a0; i <= searchEnd; i++) {
    if (brakePoint === null && tr.brake[i] > 0.1) brakePoint = tr.d[i]
    if (liftPoint === null && tr.throttle[i] < 0.85) liftPoint = tr.d[i]
    brakePeak = Math.max(brakePeak, tr.brake[i])
  }
  if (brakePoint !== null) {
    const bi = idxAt(tr.d, brakePoint)
    for (let i = bi; i <= b; i++) { if (tr.brake[i] > 0.04) brakeRelease = tr.d[i]; else if (i > bi + 2 && tr.brake[i] <= 0.04 && tr.d[i] > (brakeRelease ?? 0) + 6) break }
  }
  const trailM = brakeRelease !== null && turnIn !== null ? Math.max(0, brakeRelease - turnIn) : 0
  const brakeDist = brakeRelease !== null && brakePoint !== null ? Math.max(1, brakeRelease - brakePoint) : 1
  const trailRatio = brakePoint !== null ? Math.min(1, trailM / brakeDist) : 0
  // min speed
  let mi = a
  for (let i = a; i <= b; i++) if (tr.speed[i] < tr.speed[mi]) mi = i
  // throttle pickup after brake release / min speed
  const pickupFrom = brakeRelease !== null ? idxAt(tr.d, brakeRelease) : Math.max(a, mi - 10)
  let throttlePickup: number | null = null, fullThrottle: number | null = null
  // commit point: walk back from the first full-throttle point while the throttle stays applied
  let fi = -1
  for (let i = pickupFrom; i <= b; i++) if (tr.throttle[i] > 0.95) { fi = i; break }
  if (fi < 0) { let mx = pickupFrom; for (let i = pickupFrom; i <= b; i++) if (tr.throttle[i] > tr.throttle[mx]) mx = i; if (tr.throttle[mx] > 0.25) fi = mx }
  if (fi >= 0) {
    fullThrottle = tr.throttle[fi] > 0.95 ? tr.d[fi] : null
    let pi = fi
    while (pi > pickupFrom && tr.throttle[pi - 1] > 0.25) pi--
    throttlePickup = tr.d[pi]
  }
  // coasting: between first lift/brake and pickup, neither pedal
  let coastTime = 0
  const cStart = idxAt(tr.d, Math.min(brakePoint ?? Infinity, liftPoint ?? Infinity, z.apex))
  const cEnd = throttlePickup !== null ? idxAt(tr.d, throttlePickup) : b
  for (let i = cStart; i < cEnd; i++) {
    if (tr.throttle[i] < 0.08 && tr.brake[i] < 0.04) coastTime += Math.max(0, tr.t[i + 1] - tr.t[i])
  }
  // throttle lifts after pickup
  let lifts = 0, armed = false
  for (let i = cEnd; i <= b; i++) {
    if (tr.throttle[i] > 0.5) armed = true
    if (armed && tr.throttle[i] < 0.3) { lifts++; armed = false }
  }
  // steering corrections: reversals of steering rate in the zone
  let corr = 0, lastSign = 0
  for (let i = a + 1; i <= b; i++) {
    const dv = tr.steer[i] - tr.steer[i - 1]
    if (Math.abs(dv) < 0.012) continue
    const sgn = Math.sign(dv)
    if (lastSign && sgn !== lastSign) corr++
    lastSign = sgn
  }
  let lock = 0, spin = 0, minGear = 99
  for (let i = a; i <= b; i++) {
    if (tr.lockup) lock = Math.max(lock, tr.lockup[i] ?? 0)
    if (tr.wheelspin && i >= mi) spin = Math.max(spin, tr.wheelspin[i] ?? 0)
    if (tr.gear[i] > 0) minGear = Math.min(minGear, tr.gear[i])
  }
  const exitD = Math.min(z.end, tr.d[mi] + 110)
  return {
    zone: z.index,
    time: timeAt(tr, z.end) - timeAt(tr, z.start),
    entrySpeed: Math.max(tr.speed[a0], tr.speed[a]),
    brakePoint, liftPoint, brakePeak, brakeRelease, turnIn, trailM, trailRatio,
    coastTime,
    minSpeed: tr.speed[mi],
    minSpeedD: tr.d[mi],
    throttlePickup, fullThrottle,
    exitSpeed: valueAt(tr, 'speed', exitD),
    minGear: minGear === 99 ? 0 : minGear,
    apexRpm: tr.rpm[mi] / maxRpm,
    lockup: lock,
    wheelspin: spin,
    steerCorrections: corr,
    throttleLifts: lifts
  }
}
