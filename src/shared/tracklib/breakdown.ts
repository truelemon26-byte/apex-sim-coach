// Per-track breakdown: racing line coloured by speed, corners with gear / entry / apex / exit
// speeds and brake points, average and top speed, sectors and an improvement strategy.
//
// Data sources, best first — every number carries its provenance:
//   'measured'  your own laps (best-sector composite reference)
//   'ai-line'   Assetto Corsa's fast_lane.ai (AI racing line with target speeds)
//   'geometry'  AI line geometry only — speeds estimated with a GT3-class physics model
//   'model'     built-in circuit model — speeds estimated with a GT3-class physics model
//   'none'      metadata only (no line until you've driven it)

import type { LapTrace, LearningLevel, Session } from '../types'
import type { AiLine } from './aiLine'
import type { TrackEntry } from './library'
import { cornerMetrics, CornerZone, detectCorners } from '../analysis/corners'
import { idxAt, smooth, timeAt, valueAt } from '../analysis/interp'
import { bestLap, theoreticalBest, validLaps } from '../analysis/laps'
import { analyseSession, Finding } from '../coach/engine'
import { idealLap } from '../sim/synth'
import { GT3, CarModel } from '../sim/car'
import { LEVELS } from '../profile/levels'

export type Provenance = 'measured' | 'ai-line' | 'geometry' | 'model' | 'none'
export const PROVENANCE_LABEL: Record<Provenance, string> = {
  measured: 'Measured — your telemetry',
  'ai-line': 'AI line — from the track’s fast_lane.ai',
  geometry: 'Estimated — physics model on the AI line geometry',
  model: 'Estimated — physics model of the circuit',
  none: 'No line data yet'
}
export const isEstimate = (p: Provenance) => p === 'geometry' || p === 'model'

export interface CornerBreakdown {
  index: number
  name: string
  direction: 'left' | 'right'
  start: number; apex: number; end: number
  flat: boolean
  gear: number
  gearSource: 'measured' | 'estimated'
  entrySpeed: number   // m/s
  apexSpeed: number
  exitSpeed: number
  brakePoint: number | null     // lap distance where braking starts
  brakeBeforeApex: number | null// metres before the apex
  brakeBoard: number | null     // nearest marker board (50/100/150/200...) — approximate
  speedDrop: number             // entry - apex, m/s
  timeIn: number                // seconds spent in zone on the reference
  nextStraight: number          // metres of full throttle after this corner
  type: 'hairpin' | 'slow' | 'medium' | 'fast' | 'flat'
  priority: 'exit' | 'entry' | 'balance' | 'commitment'
  yourBest?: { time: number; apexSpeed: number; exitSpeed: number; brakePoint: number | null }
  lossVsRef?: number
  tip: string
}

export interface StrategyStep {
  title: string
  detail: string
  corner?: string
  gain?: number           // seconds per lap (estimate)
  evidence?: string
  kind: 'personal' | 'track' | 'plan' | 'target'
}

export interface TrackBreakdown {
  key: string
  name: string
  provenance: Provenance
  provenanceNote: string
  length: number
  lengthSource: string
  line: { x: number[]; y: number[]; speed: number[]; d: number[] } | null
  reference: LapTrace | null
  refLapTime: number | null
  refLapSource: string | null
  stats: { avgSpeed: number; topSpeed: number; minSpeed: number; fullThrottlePct: number; brakingPct: number; corners: number } | null
  sectors: { index: number; from: number; to: number; refTime: number | null; yourBest: number | null }[]
  corners: CornerBreakdown[]
  you: { sessions: number; laps: number; bestLap: number | null; theoretical: number | null; lastDriven: string | null } | null
  strategy: StrategyStep[]
}

const KMH = 3.6
const G = 9.81

/** Approximate gear a GT3-class car would use at a speed (labelled as an estimate in the UI). */
export function estimateGear(v: number, car: CarModel = GT3): number {
  // same shift logic as the physics model: the highest gear that keeps revs above ~68% of the limiter
  const wheelRpm = (v / (2 * Math.PI * car.tyreRadius)) * 60
  let g = 1
  for (let k = 1; k <= car.ratios.length; k++) { const r = wheelRpm * car.ratios[k - 1]; if (r >= car.maxRpm * 0.68 && r <= car.maxRpm) g = k }
  return g
}

/** Converts an AI line into a LapTrace (speeds from the file, or physics-estimated from geometry). */
export function traceFromAiLine(ai: AiLine, car: CarModel = GT3): { trace: LapTrace; provenance: Provenance } {
  // resample to ~4 m for stable curvature
  const step = 4
  const N = Math.max(50, Math.round(ai.length / step))
  const X: number[] = [], Y: number[] = [], D: number[] = [], S: number[] = [], GAS: number[] = [], BRK: number[] = []
  for (let k = 0; k < N; k++) {
    const target = (k / N) * ai.length
    let i = idxAt(ai.d, target)
    const j = (i + 1) % ai.count
    const segLen = j === 0 ? ai.length - ai.d[i] : ai.d[j] - ai.d[i]
    const f = segLen > 0 ? Math.max(0, Math.min(1, (target - ai.d[i]) / segLen)) : 0
    const lerp = (arr: number[]) => arr[i] + (arr[j] - arr[i]) * f
    X.push(lerp(ai.x)); Y.push(-lerp(ai.z)); D.push(target)
    if (ai.speed) { S.push(lerp(ai.speed)); GAS.push(lerp(ai.gas!)); BRK.push(lerp(ai.brake!)) }
    i = j
  }
  // signed curvature (left = +) by three-point circle over ±3 samples
  const kap: number[] = new Array(N).fill(0)
  const w = 3
  for (let k = 0; k < N; k++) {
    const a = (k - w + N) % N, c = (k + w) % N
    const ax = X[a], ay = Y[a], bx = X[k], by = Y[k], cx = X[c], cy = Y[c]
    const cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    const ab = Math.hypot(bx - ax, by - ay), bc = Math.hypot(cx - bx, cy - by), ca = Math.hypot(ax - cx, ay - cy)
    kap[k] = ab * bc * ca > 0 ? (2 * cross) / (ab * bc * ca) : 0
  }
  const ks = smooth(kap, 3)
  let provenance: Provenance = 'ai-line'
  let speed = S
  let gas = GAS, brake = BRK
  if (!ai.speed) {
    provenance = 'geometry'
    const latMax = (v: number) => G * (car.latA + car.latB * v * v)
    const brkMax = (v: number) => G * (car.brkA + car.brkB * v * v)
    const vLim = ks.map((k) => {
      const kk = Math.max(1e-4, Math.abs(k))
      let v = 90
      for (let it = 0; it < 6; it++) v = Math.min(90, Math.sqrt(latMax(v) / kk))
      return v
    })
    // two laps around for a periodic solution
    const v = vLim.slice()
    for (let pass = 0; pass < 2; pass++) for (let k = 1; k <= N; k++) {
      const p = (k - 1) % N, q = k % N
      const vp = v[p]
      const acc = Math.min(car.traction * G, car.power / (car.mass * Math.max(5, vp))) - car.dragK * vp * vp - car.roll
      v[q] = Math.min(vLim[q], Math.sqrt(Math.max(1, vp * vp + 2 * acc * step)))
    }
    for (let pass = 0; pass < 2; pass++) for (let k = N - 1; k >= -N; k--) {
      const q = ((k % N) + N) % N, n = (q + 1) % N
      const vn = v[n]
      const dec = brkMax(vn) + car.dragK * vn * vn
      v[q] = Math.min(v[q], Math.sqrt(vn * vn + 2 * dec * step))
    }
    speed = v
    gas = v.map((x, k) => (v[(k + 1) % N] >= x - 0.05 ? (v[(k + 1) % N] > x + 0.05 ? 1 : 0.6) : 0))
    brake = v.map((x, k) => { const dv = x - v[(k + 1) % N]; return dv > 0.15 ? Math.min(1, (dv * x) / (step * brkMax(x)) * 1.1) : 0 })
  }
  const t: number[] = [0]
  for (let k = 1; k < N; k++) t.push(t[k - 1] + step / Math.max(1, (speed[k] + speed[k - 1]) / 2))
  const steer = ks.map((k) => Math.max(-1, Math.min(1, -k * 25)))
  const gear = speed.map((s) => estimateGear(s, car))
  const rpm = speed.map((s, k) => (s / (2 * Math.PI * car.tyreRadius)) * 60 * car.ratios[gear[k] - 1])
  return { trace: { d: D, t, speed, throttle: gas, brake, steer, gear, rpm, x: X, y: Y }, provenance }
}

/** Best-sector composite: for each third of the lap, the fastest pass from any valid lap. */
export function compositeReference(sessions: Session[], parts = 3): { trace: LapTrace; time: number; sectorTimes: number[]; bestLapTrace: LapTrace } | null {
  const laps = sessions.flatMap((s) => validLaps(s)).filter((l) => l.trace.d.length > 20)
  if (!laps.length) return null
  const L = Math.min(...laps.map((l) => l.trace.d[l.trace.d.length - 1]))
  const best = laps.reduce((a, b) => (b.time < a.time ? b : a))
  const bounds = Array.from({ length: parts + 1 }, (_, i) => (i / parts) * L)
  const chosen: { lap: (typeof laps)[number]; time: number }[] = []
  for (let p = 0; p < parts; p++) {
    let pick = laps[0], bt = Infinity
    for (const l of laps) { const dt = timeAt(l.trace, bounds[p + 1]) - timeAt(l.trace, bounds[p]); if (dt > 0 && dt < bt) { bt = dt; pick = l } }
    chosen.push({ lap: pick, time: bt })
  }
  const tr: LapTrace = { d: [], t: [], speed: [], throttle: [], brake: [], steer: [], gear: [], rpm: [], x: [], y: [] }
  let tOff = 0
  chosen.forEach((c, p) => {
    const lt = c.lap.trace
    const t0 = timeAt(lt, bounds[p])
    for (let i = 0; i < lt.d.length; i++) {
      const d = lt.d[i]
      if (d < bounds[p] || d >= bounds[p + 1]) continue
      tr.d.push(d); tr.t.push(tOff + lt.t[i] - t0)
      tr.speed.push(lt.speed[i]); tr.throttle.push(lt.throttle[i]); tr.brake.push(lt.brake[i]); tr.steer.push(lt.steer[i])
      tr.gear.push(lt.gear[i]); tr.rpm.push(lt.rpm[i])
      // positions from the best lap so the drawn line is continuous
      tr.x.push(valueAt(best.trace, 'x', d)); tr.y.push(valueAt(best.trace, 'y', d))
    }
    tOff += c.time
  })
  return { trace: tr, time: tOff, sectorTimes: chosen.map((c) => c.time), bestLapTrace: best.trace }
}

function cornerType(apexKmh: number, drop: number): CornerBreakdown['type'] {
  if (drop < 2.5 / 1) return 'flat'
  if (apexKmh < 75) return 'hairpin'
  if (apexKmh < 110) return 'slow'
  if (apexKmh < 160) return 'medium'
  return 'fast'
}

function cornerTip(c: Omit<CornerBreakdown, 'tip'>): string {
  const apex = Math.round(c.apexSpeed * KMH)
  const brake = c.brakeBeforeApex ? `${Math.round(c.brakeBeforeApex / 5) * 5} m before the apex` : null
  switch (c.type) {
    case 'flat': return `Flat or a confidence lift. Keep the car settled and aim for a tidy, straight-line exit.`
    case 'hairpin': return `Slow corner: brake hard and straight${brake ? ` (${brake})` : ''}, release gently, get it rotated before the apex and focus on a clean exit in ${c.gear}${ord(c.gear)}${c.nextStraight > 300 ? ` — the ${Math.round(c.nextStraight)} m run afterwards makes exit speed king` : ''}.`
    case 'slow': return `Trail the brake to the apex at about ${apex} km/h, then be patient: full throttle only once the wheel is unwinding.${c.priority === 'exit' ? ' Sacrifice a little entry for a strong exit.' : ''}`
    case 'medium': return `Carry speed: brake${brake ? ` ${brake}` : ''}, trail lightly to the apex and aim for ~${apex} km/h mid-corner. Smooth inputs keep the platform stable.`
    default: return `High-speed: a lift or a dab of brake${brake ? ` (${brake})` : ''} and commit. Minimum speed around ${apex} km/h — small, smooth steering corrections only.`
  }
}
const ord = (n: number) => (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th')

export interface BreakdownInput {
  entry: TrackEntry
  sessions: Session[]
  aiLine?: AiLine | null
  level?: LearningLevel
}

export function buildBreakdown({ entry, sessions, aiLine, level = 'semipro' }: BreakdownInput): TrackBreakdown {
  const mine = sessions.filter((s) => validLaps(s).length)
  const comp = mine.length ? compositeReference(mine) : null
  let provenance: Provenance = 'none'
  let reference: LapTrace | null = null
  let refLapTime: number | null = null
  let refLapSource: string | null = null
  let aiTrace: LapTrace | null = null
  let aiProv: Provenance = 'none'
  if (aiLine) { const r = traceFromAiLine(aiLine); aiTrace = r.trace; aiProv = r.provenance }
  if (comp) { provenance = 'measured'; reference = comp.trace; refLapTime = comp.time; refLapSource = 'Your best sectors stitched together' }
  else if (aiTrace) { provenance = aiProv; reference = aiTrace; refLapTime = aiTrace.t[aiTrace.t.length - 1]; refLapSource = aiProv === 'ai-line' ? 'AI line target speeds (AI pace, not alien pace)' : 'Physics estimate for a GT3-class car' }
  else if (entry.builtinId) { const ideal = idealLap(entry.builtinId); provenance = 'model'; reference = ideal.trace; refLapTime = ideal.time; refLapSource = 'Physics estimate for a GT3-class car' }

  const length = reference ? reference.d[reference.d.length - 1] : entry.lengthM ?? 0
  const lengthSource = provenance === 'measured' ? 'measured' : provenance === 'ai-line' || provenance === 'geometry' ? 'AI line' : entry.lengthSource ?? 'unknown'

  // A benchmark (alien-ish) trace for comparing your laps against: AI line or model when available
  const bench = aiTrace ?? (entry.builtinId ? idealLap(entry.builtinId).trace : null)

  let corners: CornerBreakdown[] = []
  let stats: TrackBreakdown['stats'] = null
  let line: TrackBreakdown['line'] = null
  if (reference) {
    const trackId = entry.builtinId
    const zones: CornerZone[] = detectCorners(reference, entry.name, trackId)
    const maxRpm = Math.max(...reference.rpm) * 1.02 || 8000
    const bestOwn = comp?.bestLapTrace
    corners = zones.map((z, i) => {
      const m = cornerMetrics(reference!, z, maxRpm)
      const nextStart = zones[(i + 1) % zones.length]?.start ?? z.end
      const nextStraight = (() => {
        const a = idxAt(reference!.d, z.apex), b = idxAt(reference!.d, nextStart > z.apex ? nextStart : length)
        let run = 0
        for (let k = a; k < b; k++) if (reference!.throttle[k] > 0.95) run += reference!.d[k + 1] - reference!.d[k]
        return run
      })()
      const drop = m.entrySpeed - m.minSpeed
      const type = z.flat ? 'flat' : cornerType(m.minSpeed * KMH, drop)
      const priority: CornerBreakdown['priority'] = type === 'flat' ? 'commitment' : nextStraight > 350 ? 'exit' : drop > 20 ? 'entry' : 'balance'
      const gearMeasured = provenance === 'measured'
      const gear = gearMeasured ? m.minGear : estimateGear(m.minSpeed)
      const bba = m.brakePoint !== null ? Math.max(0, z.apex - m.brakePoint) : null
      const toEntry = m.brakePoint !== null ? Math.max(0, (m.turnIn ?? z.apex) - m.brakePoint) : null
      const base = {
        index: i, name: z.name, direction: z.direction, start: z.start, apex: z.apex, end: z.end, flat: z.flat,
        gear: gear > 0 && gear < 99 ? gear : estimateGear(m.minSpeed), gearSource: (gearMeasured ? 'measured' : 'estimated') as 'measured' | 'estimated',
        entrySpeed: m.entrySpeed, apexSpeed: m.minSpeed, exitSpeed: m.exitSpeed, brakePoint: m.brakePoint, brakeBeforeApex: bba,
        brakeBoard: toEntry !== null && toEntry > 30 ? Math.max(50, Math.round(toEntry / 50) * 50) : null,
        speedDrop: drop, timeIn: m.time, nextStraight, type: type as CornerBreakdown['type'], priority
      }
      let yourBest: CornerBreakdown['yourBest']
      let lossVsRef: number | undefined
      if (bestOwn) {
        const y = cornerMetrics(bestOwn, z, maxRpm)
        yourBest = { time: y.time, apexSpeed: y.minSpeed, exitSpeed: y.exitSpeed, brakePoint: y.brakePoint }
        if (bench) lossVsRef = y.time - cornerMetrics(bench, z, maxRpm).time
      }
      return { ...base, yourBest, lossVsRef, tip: cornerTip(base) }
    })
    let ft = 0, br = 0
    for (let k = 1; k < reference.d.length; k++) {
      const dd = reference.d[k] - reference.d[k - 1]
      if (reference.throttle[k] > 0.95) ft += dd
      if (reference.brake[k] > 0.1) br += dd
    }
    const sp = reference.speed
    stats = {
      avgSpeed: refLapTime ? length / refLapTime : sp.reduce((a, b) => a + b, 0) / sp.length,
      topSpeed: Math.max(...sp), minSpeed: Math.min(...sp), fullThrottlePct: ft / length, brakingPct: br / length, corners: corners.filter((c) => !c.flat).length
    }
    // racing line for the map; downsample to ≤ 900 points
    const stepK = Math.max(1, Math.floor(reference.d.length / 900))
    const pick = <T,>(a: T[]) => a.filter((_, k) => k % stepK === 0)
    if (reference.x.some((v) => v !== 0) || reference.y.some((v) => v !== 0)) line = { x: pick(reference.x), y: pick(reference.y), speed: pick(reference.speed), d: pick(reference.d) }
  }

  // sectors (thirds of the lap)
  const sectors = [0, 1, 2].map((i) => {
    const from = (i / 3) * length, to = ((i + 1) / 3) * length
    const refTime = reference ? timeAt(reference, Math.min(to, reference.d[reference.d.length - 1])) - timeAt(reference, from) : null
    return { index: i, from, to, refTime: provenance === 'measured' ? comp!.sectorTimes[i] : refTime, yourBest: comp ? comp.sectorTimes[i] : null }
  })

  const allLaps = sessions.flatMap((s) => s.laps)
  const bestTimes = mine.map((s) => bestLap(s)?.time).filter((x): x is number => !!x)
  const theo = mine.map((s) => theoreticalBest(s)).filter((x): x is number => !!x)
  const you = sessions.length ? {
    sessions: sessions.length, laps: allLaps.length, bestLap: bestTimes.length ? Math.min(...bestTimes) : null,
    theoretical: comp ? comp.time : theo.length ? Math.min(...theo) : null,
    lastDriven: [...sessions].sort((a, b) => b.date.localeCompare(a.date))[0].date
  } : null

  const strategy = buildStrategy({ entry, sessions: mine, corners, you, bench, benchLabel: bench === aiTrace ? 'AI line' : 'physics model', level, length })
  return {
    key: entry.key, name: entry.name, provenance, provenanceNote: PROVENANCE_LABEL[provenance], length, lengthSource,
    line, reference, refLapTime, refLapSource, stats, sectors, corners, you, strategy
  }
}

function buildStrategy(o: { entry: TrackEntry; sessions: Session[]; corners: CornerBreakdown[]; you: TrackBreakdown['you']; bench: LapTrace | null; benchLabel: string; level: LearningLevel; length: number }): StrategyStep[] {
  const steps: StrategyStep[] = []
  const L = LEVELS[o.level]
  if (o.sessions.length) {
    // Aggregate findings across your recent sessions here: what keeps coming up, and what it's worth.
    const recent = [...o.sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
    const agg = new Map<string, { f: Finding; n: number; gain: number }>()
    for (const s of recent) {
      const r = analyseSession(s, { benchmark: o.bench ?? undefined })
      for (const f of r.findings) {
        const k = `${f.corner ?? 'session'}|${f.category}`
        const cur = agg.get(k)
        if (cur) { cur.n++; cur.gain += f.gain } else agg.set(k, { f, n: 1, gain: f.gain })
      }
    }
    const ranked = [...agg.values()].map((a) => ({ ...a, avg: a.gain / a.n, weight: (a.gain / a.n) * (0.6 + 0.4 * (a.n / recent.length)) }))
      .filter((a) => a.avg > 0.02 || a.f.severity >= 2).sort((a, b) => b.weight - a.weight).slice(0, 5)
    ranked.forEach((a, i) => steps.push({
      kind: 'personal', title: `${i + 1}. ${a.f.corner ? a.f.corner + ' — ' : ''}${a.f.title}`, detail: a.f.advice, corner: a.f.corner ?? undefined,
      gain: a.avg, evidence: `Seen in ${a.n} of your last ${recent.length} session${recent.length > 1 ? 's' : ''} here${a.f.evidence[0] ? ` · ${a.f.evidence[0].label}: ${a.f.evidence[0].yours} → ${a.f.evidence[0].target}` : ''}`
    }))
    // Corner-by-corner losses vs the benchmark
    const losses = o.corners.filter((c) => (c.lossVsRef ?? 0) > 0.05).sort((a, b) => (b.lossVsRef ?? 0) - (a.lossVsRef ?? 0)).slice(0, 3)
    if (losses.length) steps.push({ kind: 'personal', title: `Biggest gaps to the ${o.benchLabel}`, detail: losses.map((c) => `${c.name}: ${c.lossVsRef!.toFixed(2)} s`).join(' · ') + `. Compare your apex and exit speeds with the corner table below.`, gain: losses.reduce((a, c) => a + (c.lossVsRef ?? 0), 0) * 0.5 })
    if (o.you?.bestLap) {
      const next = Math.min(o.you.theoretical ?? o.you.bestLap, o.you.bestLap * 0.997)
      steps.push({ kind: 'target', title: 'Next lap-time target', detail: `Your best is ${fmt(o.you.bestLap)}. Your stitched best sectors say ${fmt(o.you.theoretical ?? o.you.bestLap)} is already in you — aim for ${fmt(next)} next session before chasing more.` })
    }
  }
  // Track-specific keys from the corner table (works with any data source)
  const real = o.corners.filter((c) => !c.flat)
  if (real.length) {
    const exitKey = [...real].sort((a, b) => b.nextStraight - a.nextStraight)[0]
    if (exitKey && exitKey.nextStraight > 250) steps.push({ kind: 'track', corner: exitKey.name, title: `Exit priority: ${exitKey.name}`, detail: `It leads onto the longest full-throttle run (~${Math.round(exitKey.nextStraight)} m). Every 1 km/h of exit speed here is carried all the way down the straight — brake a touch earlier, get it turned, and be flat early.` })
    const heavy = [...real].sort((a, b) => b.speedDrop - a.speedDrop).slice(0, 2)
    if (heavy.length) steps.push({ kind: 'track', title: `Braking zones that matter most: ${heavy.map((c) => c.name).join(' and ')}`, detail: heavy.map((c) => `${c.name}: ${Math.round(c.entrySpeed * KMH)} → ${Math.round(c.apexSpeed * KMH)} km/h${c.brakeBoard ? `, brake around the ${c.brakeBoard} m board` : ''}`).join('; ') + '. Pick a fixed reference (board, kerb, shadow) and move it 5 m later at a time.' })
    const fast = real.filter((c) => c.type === 'fast' || c.type === 'medium')
    if (fast.length) steps.push({ kind: 'track', title: 'Commitment corners', detail: `${fast.slice(0, 3).map((c) => c.name).join(', ')} reward confidence more than technique. Build up in 2–3 km/h steps at the apex rather than one big leap.` })
    const slowest = [...real].sort((a, b) => a.apexSpeed - b.apexSpeed)[0]
    if (slowest) steps.push({ kind: 'track', corner: slowest.name, title: `Patience at ${slowest.name}`, detail: `Slowest point of the lap (~${Math.round(slowest.apexSpeed * KMH)} km/h, ${slowest.gear}${ord(slowest.gear)} gear${slowest.gearSource === 'estimated' ? ' est.' : ''}). Over-slowing costs less here than over-driving — a messy exit is the biggest time-killer.` })
  }
  // Level-scaled practice plan
  const stint = Math.max(4, Math.round(8 * L.drillLapFactor))
  steps.push({ kind: 'plan', title: `${L.name} practice plan for ${o.entry.name}`, detail: `${L.minSessionMin}+ min sessions. 1) ${Math.max(3, Math.round(stint / 2))} warm-up laps at 95%. 2) ${stint}-lap stint on step 1 only. 3) ${stint}-lap stint on the next item. 4) Finish with a ${Math.round(stint * 1.5)}-lap consistency run — every lap within 0.5 s. Review the debrief before the next session.` })
  return steps
}

const fmt = (t: number) => { const m = Math.floor(t / 60); const s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}` }
