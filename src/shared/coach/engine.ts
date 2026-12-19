// The offline coaching engine. It reads telemetry (per-lap traces), extracts corner metrics,
// compares every lap with your best lap through each corner (and an optional benchmark lap),
// and turns the differences into concrete, prioritised, corner-specific advice.

import type { Lap, LapTrace, Session } from '../types'
import { CornerMetrics, CornerZone, cornerMetrics, detectCorners } from '../analysis/corners'
import { bestLap, consistency, formatLapTime, lapExclusion, theoreticalBest, validLaps } from '../analysis/laps'
import { mean, median, std } from '../analysis/interp'
import { telemetryFindings } from './telemetryInsights'

export type FindingCategory =
  | 'braking' | 'trail-braking' | 'coasting' | 'throttle' | 'apex' | 'min-speed'
  | 'exit' | 'lockup' | 'wheelspin' | 'gear' | 'consistency' | 'car-control' | 'session'

export interface Evidence { label: string; yours: string; target: string }

export interface Finding {
  id: string
  zone: number | null
  corner: string | null
  category: FindingCategory
  severity: 1 | 2 | 3
  gain: number          // estimated seconds per lap available
  title: string
  advice: string
  evidence: Evidence[]
  laps?: number[]
}

export interface CornerReport {
  zone: CornerZone
  perLap: { lap: number; m: CornerMetrics }[]
  bestLapNo: number
  best: CornerMetrics
  median: CornerMetrics
  benchmark?: CornerMetrics
  timeLost: number       // median - best
  benchLost?: number     // best - benchmark
  findings: Finding[]
}

export interface SkillScores {
  braking: number
  trailBraking: number
  throttle: number
  cornering: number
  consistency: number
  carControl: number
}

export interface SessionReport {
  sessionId: string
  refLap: number | null
  bestLap: number | null
  theoretical: number | null
  potential: number
  consistency: number | null
  zones: CornerZone[]
  corners: CornerReport[]
  findings: Finding[]
  skills: SkillScores
  headline: string
  summary: string
  strengths: string[]
  focus: string[]
  metrics: Record<string, number>
  /** v1.4.4: laps the report was built from */
  lapsAnalysed: number
  /** v1.4.4: no timed lap — the report is built from out-laps / invalid laps and must say so */
  partial: boolean
  /** fastest lap used for a partial report (not a valid time) */
  partialBest: number | null
  /** every lap that didn't count, and exactly why */
  excluded: { lap: number; time: number; reason: string }[]
  /** false when there's nothing to compare against (one lap and no reference lap): don't show a gain */
  potentialKnown: boolean
}

/** Shortest stretch of trace we'll analyse in a partial debrief. */
const MIN_PARTIAL_SAMPLES = 20

const KMH = 3.6
const kmh = (v: number) => `${Math.round(v * KMH)} km/h`
const pct = (v: number) => `${Math.round(v * 100)}%`
const r5 = (m: number) => Math.max(5, Math.round(m / 5) * 5)
const clamp = (v: number, a = 6, b = 100) => Math.max(a, Math.min(b, v))

function medianMetrics(list: CornerMetrics[]): CornerMetrics {
  const num = (k: keyof CornerMetrics) => {
    const vals = list.map((m) => m[k]).filter((x): x is number => typeof x === 'number')
    return vals.length ? median(vals) : null
  }
  const first = list[0]
  return {
    zone: first.zone,
    time: num('time') ?? 0,
    entrySpeed: num('entrySpeed') ?? 0,
    brakePoint: num('brakePoint'),
    liftPoint: num('liftPoint'),
    brakePeak: num('brakePeak') ?? 0,
    brakeRelease: num('brakeRelease'),
    turnIn: num('turnIn'),
    trailM: num('trailM') ?? 0,
    trailRatio: num('trailRatio') ?? 0,
    coastTime: num('coastTime') ?? 0,
    minSpeed: num('minSpeed') ?? 0,
    minSpeedD: num('minSpeedD') ?? 0,
    throttlePickup: num('throttlePickup'),
    fullThrottle: num('fullThrottle'),
    exitSpeed: num('exitSpeed') ?? 0,
    minGear: Math.round(num('minGear') ?? 0),
    apexRpm: num('apexRpm') ?? 0,
    lockup: Math.max(...list.map((m) => m.lockup)),
    wheelspin: Math.max(...list.map((m) => m.wheelspin)),
    steerCorrections: num('steerCorrections') ?? 0,
    throttleLifts: num('throttleLifts') ?? 0
  }
}

export interface AnalyseOptions { benchmark?: LapTrace; maxRpm?: number }

export function analyseSession(s: Session, opts: AnalyseOptions = {}): SessionReport {
  const excluded = s.laps.map((l) => ({ lap: l.number, time: l.time, reason: lapExclusion(l) })).filter((x): x is { lap: number; time: number; reason: string } => !!x.reason)
  const timed = validLaps(s)
  // v1.4.4: with no timed lap, still read the laps we have (out-laps, invalid laps), clearly labelled
  const partial = !timed.length
  const laps = partial ? s.laps.filter((l) => l.time > 0 && l.trace?.d?.length >= MIN_PARTIAL_SAMPLES) : timed
  const best = partial ? (laps.length ? laps.reduce((a, b) => (b.time < a.time ? b : a)) : null) : bestLap(s)
  const why = excluded.length ? excluded.map((e) => `Lap ${e.lap}: ${e.reason}`).join(' ') : ''
  if (!best || !laps.length) {
    return {
      sessionId: s.id, refLap: null, bestLap: null, theoretical: null, potential: 0, consistency: null,
      zones: [], corners: [], findings: [], skills: { braking: 0, trailBraking: 0, throttle: 0, cornering: 0, consistency: 0, carControl: 0 },
      headline: s.laps.length ? 'No lap with enough telemetry to analyse' : 'No laps recorded yet',
      summary: s.laps.length ? `${why} Drive one full flying lap (cross the line, complete a lap, cross it again) for a full debrief.`.trim() : 'Complete at least one flying lap so the coach has something to read.',
      strengths: [], focus: [], metrics: {}, lapsAnalysed: 0, partial: s.laps.length > 0, partialBest: null, excluded, potentialKnown: false
    }
  }
  // v1.5.33: a loop, not Math.max(...rpm): a very long lap has more samples than the call stack allows arguments
  const maxRpm = opts.maxRpm ?? best.trace.rpm.reduce((m, v) => (Number.isFinite(v) && v > m ? v : m), 0) * 1.02
  const zones = detectCorners(best.trace, s.track, s.trackId)
  const corners: CornerReport[] = zones.map((z) => {
    const perLap = laps.map((l) => ({ lap: l.number, m: cornerMetrics(l.trace, z, maxRpm) }))
    const bestEntry = perLap.reduce((a, b) => (b.m.time < a.m.time ? b : a))
    const med = medianMetrics(perLap.map((p) => p.m))
    const bench = opts.benchmark ? cornerMetrics(opts.benchmark, z, maxRpm) : undefined
    const rep: CornerReport = {
      zone: z, perLap, bestLapNo: bestEntry.lap, best: bestEntry.m, median: med, benchmark: bench,
      timeLost: Math.max(0, med.time - bestEntry.m.time),
      benchLost: bench ? Math.max(0, bestEntry.m.time - bench.time) : undefined,
      findings: []
    }
    rep.findings = cornerFindings(rep, laps.length)
    return rep
  })
  const findings: Finding[] = corners.flatMap((c) => c.findings)
  // Session-level findings
  const times = laps.map((l) => l.time)
  const lapStd = times.length > 1 ? std(times) : 0
  const theo = partial ? null : theoreticalBest(s)
  if (laps.length >= 4 && lapStd / mean(times) > 0.008) {
    findings.push({
      id: 'session-consistency', zone: null, corner: null, category: 'consistency', severity: lapStd / mean(times) > 0.015 ? 3 : 2,
      gain: Math.max(0, median(times) - best.time) * 0.5,
      title: 'Lap-to-lap consistency',
      advice: `Your valid laps spread by ±${lapStd.toFixed(2)} s (median ${(median(times) - best.time).toFixed(2)} s off your best). Before pushing for pace, run 5-lap stints at 98% aiming to land every lap within 0.5 s. Consistency comes from fixed references: the same brake marker, turn-in point and apex every lap.`,
      evidence: [{ label: 'Lap time σ', yours: `${lapStd.toFixed(2)} s`, target: `< ${(mean(times) * 0.005).toFixed(2)} s` }]
    })
  }
  if (theo && best.time - theo > 0.25) {
    findings.push({
      id: 'session-theoretical', zone: null, corner: null, category: 'session', severity: 1,
      gain: (best.time - theo) * 0.4,
      title: 'Your best sectors are already faster than your best lap',
      advice: `Stitching your best sectors together gives ${formatLapTime(theo)}, ${(best.time - theo).toFixed(2)} s quicker than your best lap. The speed is already in you — it's about putting it together on the same lap. Treat each sector as its own target and don't try to win back a mistake in the next corner.`,
      evidence: [{ label: 'Theoretical best', yours: formatLapTime(best.time), target: formatLapTime(theo) }]
    })
  }
  const invalid = s.laps.filter((l) => !l.valid).length
  if (invalid >= 2) {
    findings.push({
      id: 'session-limits', zone: null, corner: null, category: 'session', severity: 1, gain: 0,
      title: `${invalid} laps invalidated`,
      advice: `Track-limits cost you ${invalid} laps this session. Only valid laps count in qualifying and for your licence. Find the corners where you run wide on exit; usually a slightly later apex or 5% less throttle on exit keeps all four wheels in.`,
      evidence: [{ label: 'Invalid laps', yours: `${invalid}`, target: '0' }]
    })
  }
  // v1.5.33: tyre, brake and driver-aid findings from the car channels (measured values only)
  try { findings.push(...telemetryFindings(s.laps)) } catch { /* a malformed old session must not stop the debrief */ }
  findings.sort((a, b) => b.gain - a.gain || b.severity - a.severity)
  const metrics = sessionMetrics(s, laps, corners)
  const skills = skillScores(corners, s, metrics)
  const potential = corners.reduce((a, c) => a + c.timeLost, 0)
  const top = findings.slice(0, 3)
  const strengths = deriveStrengths(skills, corners)
  const topCorner = findings.find((f) => f.corner)
  const potentialKnown = laps.length >= 2 || !!opts.benchmark
  const lapWord = (n: number) => `${n} lap${n === 1 ? '' : 's'}`
  if (partial) {
    return {
      sessionId: s.id, refLap: best.number, bestLap: null, theoretical: null, potential: potentialKnown ? potential : 0,
      consistency: null, zones, corners, findings, skills, metrics, strengths, focus: top.map((f) => f.title),
      headline: `Partial debrief from ${lapWord(laps.length)} that didn\u2019t count`,
      summary: `No valid timed lap yet, so this reads your driving from ${laps.length === 1 ? `lap ${best.number}` : lapWord(laps.length)} anyway. ${why} ` +
        `Times from these laps aren\u2019t used for bests. Drive one full flying lap for a full debrief.`,
      lapsAnalysed: laps.length, partial: true, partialBest: best.time, excluded, potentialKnown
    }
  }
  const headline = topCorner && topCorner.gain >= 0.005
    ? `Biggest gain: ${topCorner.corner} (~${topCorner.gain.toFixed(2)} s)`
    : laps.length === 1 ? 'One clean lap in the bag — drive a few more to compare' : 'Clean, consistent session — time to push the limits'
  const summary = `Best ${formatLapTime(best.time)} on lap ${best.number}` +
    (theo ? `, theoretical ${formatLapTime(theo)}` : '') +
    (potentialKnown ? `. Matching your own best through every corner on every lap is worth ~${potential.toFixed(2)} s per lap on average.` : '. With one lap there\u2019s nothing to compare it with yet, so no time gain is estimated; the findings below are about technique.') +
    (excluded.length ? ` ${lapWord(excluded.length)} didn\u2019t count: ${why}` : '') +
    (top.length ? ` Focus first on ${findings.filter((f) => f.corner).map((f) => f.corner as string).filter((x, i, a) => a.indexOf(x) === i).slice(0, 2).join(' and ')}.` : '')
  return {
    sessionId: s.id, refLap: best.number, bestLap: best.time, theoretical: theo, potential,
    consistency: consistency(s), zones, corners, findings, skills, headline, summary,
    strengths, focus: top.map((f) => f.title), metrics,
    lapsAnalysed: laps.length, partial: false, partialBest: null, excluded, potentialKnown
  }
}

function cornerFindings(c: CornerReport, nLaps: number): Finding[] {
  const out: Finding[] = []
  const { zone: z, best: b, median: m, benchmark: bench } = c
  const name = z.name
  const lost = c.timeLost
  const add = (f: Omit<Finding, 'id' | 'zone' | 'corner'>) => out.push({ ...f, id: `${z.index}-${f.category}`, zone: z.index, corner: name })
  const braking = b.brakePoint !== null && !z.flat

  // Early braking vs best (or benchmark when much better)
  if (braking && m.brakePoint !== null && b.brakePoint !== null) {
    const early = b.brakePoint - m.brakePoint
    const benchEarly = bench?.brakePoint != null ? bench.brakePoint - b.brakePoint : 0
    if (early > 7) {
      add({
        category: 'braking', severity: early > 20 ? 3 : 2, gain: lost * 0.35 + early * 0.004,
        title: `${name}: braking ${Math.round(early)} m early`,
        advice: `${name}: you're braking ~${Math.round(early)} m earlier than your best lap through here (lap ${c.bestLapNo})` +
          (m.coastTime > 0.2 ? ` and then coasting ${m.coastTime.toFixed(1)} s before turn-in` : '') +
          `. Move your brake marker later in ${r5(Math.min(10, early / 2))} m steps, keep initial pressure high (${pct(Math.max(0.8, b.brakePeak))}+) and trail-brake deeper into the corner instead of slowing down on the straight.`,
        evidence: [
          { label: 'Brake point', yours: `${Math.round(m.brakePoint)} m`, target: `${Math.round(b.brakePoint)} m` },
          { label: 'Entry speed', yours: kmh(m.entrySpeed), target: kmh(b.entrySpeed) }
        ]
      })
    } else if (bench && benchEarly > 15) {
      add({
        category: 'braking', severity: 1, gain: (c.benchLost ?? 0) * 0.4,
        title: `${name}: there's a later brake point available`,
        advice: `${name}: even on your best lap you brake ~${Math.round(benchEarly)} m before the coach's reference lap. Build up to it: brake 5 m later each run and check the car still turns in. If it won't turn, you're braking too lightly at the start — hit ${pct(0.9)} pressure immediately, then bleed off.`,
        evidence: [{ label: 'Brake point', yours: `${Math.round(b.brakePoint)} m`, target: `${Math.round(bench.brakePoint!)} m (ref)` }]
      })
    }
    if (m.brakePeak < 0.72 && m.brakePeak > 0.1 && b.entrySpeed - b.minSpeed > 12) {
      add({
        category: 'braking', severity: 2, gain: lost * 0.2 + (0.75 - m.brakePeak) * 0.3,
        title: `${name}: brake pressure too timid`,
        advice: `${name}: your peak brake pressure is only ${pct(m.brakePeak)}. Most cars stop fastest with a firm initial hit of 85-100% (where the tyres have the most load and downforce), then a progressive release. Hitting the brake hard lets you brake later.`,
        evidence: [{ label: 'Peak brake', yours: pct(m.brakePeak), target: '85–100%' }]
      })
    }
  }
  // Coasting
  if (m.coastTime > 0.22) {
    add({
      category: 'coasting', severity: m.coastTime > 0.5 ? 3 : 2, gain: m.coastTime * 0.25,
      title: `${name}: ${m.coastTime.toFixed(2)} s coasting`,
      advice: `${name}: you spend ${m.coastTime.toFixed(2)} s off both pedals between braking and throttle (${b.coastTime < 0.05 ? 'on your best lap through here you didn\'t coast at all' : `best lap: ${b.coastTime.toFixed(2)} s`}). Coasting is wasted grip — the car is neither slowing efficiently nor accelerating. ` +
        (m.minSpeed < 25
          ? 'In a slow corner like this, trail the brake all the way to the point where the car is rotated, then roll straight onto 10-20% maintenance throttle.'
          : 'In a faster corner, replace the coast with a shorter, sharper brake or lift, then get back to balanced throttle as early as possible to keep the platform stable.'),
      evidence: [{ label: 'Coast time', yours: `${m.coastTime.toFixed(2)} s`, target: `< 0.15 s` }]
    })
  }
  // Trail braking
  if (braking && m.turnIn !== null && m.trailRatio < 0.14 && Math.abs(z.apex - z.start) > 40) {
    const releaseBefore = m.turnIn !== null && m.brakeRelease !== null ? Math.max(0, m.turnIn - m.brakeRelease) : 0
    add({
      category: 'trail-braking', severity: m.trailRatio < 0.05 ? 3 : 2, gain: lost * 0.25 + 0.03,
      title: `${name}: not trail-braking`,
      advice: `${name}: ${releaseBefore > 3 ? `you're fully off the brake ${Math.round(releaseBefore)} m before turn-in` : 'you release the brake right at turn-in'} — only ${pct(m.trailRatio)} of the braking happens while turning. Keep 10-30% pressure as you turn in and bleed it to zero towards the apex. The weight stays on the front tyres, the car rotates, and you can brake later.`,
      evidence: [{ label: 'Braking while turning', yours: pct(m.trailRatio), target: '25–45%' }, { label: 'Trail distance', yours: `${Math.round(m.trailM)} m`, target: `${Math.round(Math.max(b.trailM, 15))} m` }]
    })
  }
  // Minimum speed
  const minDef = (b.minSpeed - m.minSpeed) * KMH
  const benchDef = bench ? (bench.minSpeed - b.minSpeed) * KMH : 0
  if (!z.flat && minDef > 2.5) {
    add({
      category: 'min-speed', severity: minDef > 6 ? 3 : 2, gain: lost * 0.3 + minDef * 0.008,
      title: `${name}: over-slowing mid-corner`,
      advice: `${name}: your typical minimum speed is ${kmh(m.minSpeed)} vs ${kmh(b.minSpeed)} on your best — you're over-slowing by ${Math.round(minDef)} km/h. Release the brake a little earlier and smoother so the car rolls more speed to the apex; trust that the tyres have more grip than it feels.`,
      evidence: [{ label: 'Min speed', yours: kmh(m.minSpeed), target: kmh(b.minSpeed) }]
    })
  } else if (bench && !z.flat && benchDef > 5) {
    add({
      category: 'min-speed', severity: 1, gain: (c.benchLost ?? 0) * 0.35,
      title: `${name}: more mid-corner speed available`,
      advice: `${name}: the reference lap carries ${Math.round(benchDef)} km/h more through the apex (${kmh(bench.minSpeed)} vs your best ${kmh(b.minSpeed)}). Work up 2-3 km/h at a time by braking a touch less and using all of the track on entry.`,
      evidence: [{ label: 'Min speed', yours: kmh(b.minSpeed), target: `${kmh(bench.minSpeed)} (ref)` }]
    })
  }
  // Apex position
  const apexShift = m.minSpeedD - b.minSpeedD
  const exitDef = (b.exitSpeed - m.exitSpeed) * KMH
  if (!z.flat && apexShift < -10 && exitDef > 2) {
    add({
      category: 'apex', severity: 2, gain: lost * 0.25 + exitDef * 0.01,
      title: `${name}: early apex`,
      advice: `${name}: your slowest point is ${Math.round(-apexShift)} m earlier than on your best lap — an early apex. It points the car at the outside on exit, so you wait for the throttle and leave ${Math.round(exitDef)} km/h on the exit. Turn in slightly later, aim for a later apex and straighten the exit.`,
      evidence: [{ label: 'Apex (min speed) at', yours: `${Math.round(m.minSpeedD)} m`, target: `${Math.round(b.minSpeedD)} m` }, { label: 'Exit speed', yours: kmh(m.exitSpeed), target: kmh(b.exitSpeed) }]
    })
  } else if (!z.flat && apexShift > 14 && minDef > 1.5) {
    add({
      category: 'apex', severity: 1, gain: lost * 0.15,
      title: `${name}: very late apex`,
      advice: `${name}: you're apexing ${Math.round(apexShift)} m later than your best and carrying less speed through the middle. A late apex is safe, but this one costs entry speed — turn in a touch earlier and let the car run wide on exit.`,
      evidence: [{ label: 'Apex at', yours: `${Math.round(m.minSpeedD)} m`, target: `${Math.round(b.minSpeedD)} m` }]
    })
  }
  // Throttle timing
  if (m.throttlePickup !== null && b.throttlePickup !== null) {
    const late = m.throttlePickup - b.throttlePickup
    if (late > 12) {
      add({
        category: 'throttle', severity: late > 30 ? 3 : 2, gain: lost * 0.3 + late * 0.003,
        title: `${name}: late on the throttle`,
        advice: `${name}: you pick up the throttle ${Math.round(late)} m later than on your best lap. As soon as the car is rotated and you can see the exit, squeeze to 30-50% and build progressively to full as you unwind the steering. Exit speed carries all the way down the next straight.`,
        evidence: [{ label: 'Throttle pickup', yours: `${Math.round(m.throttlePickup)} m`, target: `${Math.round(b.throttlePickup)} m` }, { label: 'Exit speed', yours: kmh(m.exitSpeed), target: kmh(b.exitSpeed) }]
      })
    }
  }
  if (m.throttleLifts >= 1 && !z.complex) {
    const k = c.perLap.filter((p) => p.m.throttleLifts > 0).length
    add({
      category: 'throttle', severity: 1, gain: 0.04 * k / nLaps,
      title: `${name}: lifting after throttle pickup`,
      advice: `${name}: on ${k} of ${nLaps} laps you get on the throttle and then lift again. That usually means turning in too early or picking up the throttle before the car is rotated. Wait a beat, then commit once and keep building.`,
      evidence: [{ label: 'Laps with a lift', yours: `${k}`, target: '0' }]
    })
  }
  // Exit (when not explained by apex/throttle)
  if (!out.some((f) => f.category === 'apex' || f.category === 'throttle') && exitDef > 4) {
    add({
      category: 'exit', severity: 2, gain: exitDef * 0.012,
      title: `${name}: slow exit`,
      advice: `${name}: exit speed ${kmh(m.exitSpeed)} vs ${kmh(b.exitSpeed)} on your best. The exit matters most when a long straight follows — sacrifice a little entry speed, get the car turned early and be flat sooner.`,
      evidence: [{ label: 'Exit speed', yours: kmh(m.exitSpeed), target: kmh(b.exitSpeed) }]
    })
  }
  // Lock-ups
  const lockLaps = c.perLap.filter((p) => p.m.lockup > 0.4)
  if (lockLaps.length) {
    add({
      category: 'lockup', severity: lockLaps.length / nLaps > 0.3 ? 3 : 2, gain: 0.05 * lockLaps.length / nLaps + 0.02,
      title: `${name}: front lock-ups`,
      advice: `${name}: lock-up detected on ${lockLaps.length} of ${nLaps} laps (laps ${lockLaps.map((l) => l.lap).join(', ')}). Peak brake is ${pct(m.brakePeak)}. Downforce and load fall as speed drops, so the same pedal pressure that's fine at 200 km/h locks a tyre at 100 — keep the initial hit, then bleed the pressure off progressively. Flat-spotted tyres also cost grip for the rest of the stint.`,
      evidence: [{ label: 'Laps locked', yours: `${lockLaps.length}/${nLaps}`, target: '0' }],
      laps: lockLaps.map((l) => l.lap)
    })
  }
  // Wheelspin
  const spinLaps = c.perLap.filter((p) => p.m.wheelspin > 0.4)
  if (spinLaps.length) {
    add({
      category: 'wheelspin', severity: spinLaps.length / nLaps > 0.3 ? 2 : 1, gain: 0.04 * spinLaps.length / nLaps + 0.01,
      title: `${name}: wheelspin on exit`,
      advice: `${name}: wheelspin on exit in ${spinLaps.length}/${nLaps} laps (gear ${m.minGear}). Squeeze the throttle over ~0.5 s instead of stepping on it, and unwind the steering as you add throttle. ${m.minGear <= 2 ? `Try gear ${m.minGear + 1} here — less torque at the wheels, easier traction.` : 'If it persists, short-shift early in the exit.'}`,
      evidence: [{ label: 'Laps with wheelspin', yours: `${spinLaps.length}/${nLaps}`, target: '0' }],
      laps: spinLaps.map((l) => l.lap)
    })
  }
  // Gear choice
  if (!z.flat && m.minGear && b.minGear && m.minGear !== b.minGear) {
    add({
      category: 'gear', severity: 1, gain: lost * 0.1,
      title: `${name}: gear choice`,
      advice: `${name}: you usually take this in gear ${m.minGear} (engine at ${pct(m.apexRpm)} of max at the apex) but your best lap used gear ${b.minGear}. ${m.minGear < b.minGear ? 'The lower gear makes the rear nervous and the throttle snappy — try the higher gear for a smoother exit.' : 'The higher gear bogs the engine on exit — drop one more gear for better drive.'}`,
      evidence: [{ label: 'Apex gear', yours: `${m.minGear}`, target: `${b.minGear}` }]
    })
  } else if (!z.flat && m.apexRpm > 0 && m.apexRpm < 0.5) {
    add({
      category: 'gear', severity: 1, gain: 0.02,
      title: `${name}: engine bogging at the apex`,
      advice: `${name}: the engine is down at ${pct(m.apexRpm)} of max revs at the apex in gear ${m.minGear}. That's below the power band — try one gear lower for a stronger exit.`,
      evidence: [{ label: 'Apex RPM', yours: pct(m.apexRpm), target: '> 55%' }]
    })
  }
  // Inconsistency within the corner
  const bps = c.perLap.map((p) => p.m.brakePoint).filter((x): x is number => x !== null)
  const ts = c.perLap.map((p) => p.m.time)
  if (bps.length >= 4 && std(bps) > 9) {
    add({
      category: 'consistency', severity: std(bps) > 18 ? 3 : 2, gain: std(ts) * 0.6,
      title: `${name}: inconsistent brake point`,
      advice: `${name}: your brake point varies by ±${Math.round(std(bps))} m lap to lap (corner time spread ±${std(ts).toFixed(2)} s). Pick a fixed visual marker — a board, the start of a kerb, a shadow — and hit the brakes at exactly the same place every lap. Consistency first, then move the marker later.`,
      evidence: [{ label: 'Brake point σ', yours: `±${Math.round(std(bps))} m`, target: '< ±5 m' }]
    })
  }
  // Steering corrections
  if (m.steerCorrections >= 6 && m.steerCorrections > b.steerCorrections + 1) {
    add({
      category: 'car-control', severity: 1, gain: lost * 0.1,
      title: `${name}: sawing at the wheel`,
      advice: `${name}: ${Math.round(m.steerCorrections)} steering corrections through the corner (best lap ${b.steerCorrections}). Make one smooth, committed input to the apex. If the car won't turn, the cause is entry speed or brake release — adding steering just scrubs the front tyres.`,
      evidence: [{ label: 'Corrections', yours: `${Math.round(m.steerCorrections)}`, target: `≤ ${Math.max(3, b.steerCorrections)}` }]
    })
  }
  // Normalise gains so the sum per corner doesn't exceed what's available
  const available = Math.max(lost, c.benchLost ?? 0, 0.02) + out.filter((f) => f.category === 'lockup' || f.category === 'wheelspin').reduce((a, f) => a + f.gain, 0)
  const total = out.reduce((a, f) => a + f.gain, 0)
  if (total > available && total > 0) out.forEach((f) => (f.gain = (f.gain / total) * available))
  return out
}

function sessionMetrics(s: Session, laps: Lap[], corners: CornerReport[]): Record<string, number> {
  const times = laps.map((l) => l.time)
  const best = Math.min(...times)
  const braking = corners.filter((c) => c.best.brakePoint !== null && !c.zone.flat)
  const all = corners.flatMap((c) => c.perLap.map((p) => p.m))
  let consec = 0, run = 0
  for (const l of s.laps) { run = l.valid ? run + 1 : 0; consec = Math.max(consec, run) }
  const theo = theoreticalBest(s)
  return {
    totalLaps: s.laps.length,
    validLaps: laps.length,
    consecutiveValid: consec,
    bestLap: best,
    lapStd: times.length > 1 ? std(times) : 0,
    lapStdPct: times.length > 1 ? (std(times) / mean(times)) * 100 : 0,
    lapsWithin1pct: times.filter((t) => t <= best * 1.01).length,
    lapsWithin2pct: times.filter((t) => t <= best * 1.02).length,
    gapToTheoretical: theo ? best - theo : 0,
    avgCoast: mean(all.map((m) => m.coastTime)),
    maxCornerCoast: Math.max(0, ...corners.map((c) => c.median.coastTime)),
    trailRatio: braking.length ? mean(braking.map((c) => c.median.trailRatio)) : 0,
    brakePointStd: braking.length ? mean(braking.map((c) => std(c.perLap.map((p) => p.m.brakePoint ?? 0)))) : 0,
    lockupsPerLap: all.filter((m) => m.lockup > 0.4).length / laps.length,
    wheelspinPerLap: all.filter((m) => m.wheelspin > 0.4).length / laps.length,
    corrections: mean(all.map((m) => m.steerCorrections)),
    throttleLiftsPerLap: all.reduce((a, m) => a + m.throttleLifts, 0) / laps.length,
    brakePeak: braking.length ? mean(braking.map((c) => c.median.brakePeak)) : 0,
    potential: corners.reduce((a, c) => a + c.timeLost, 0)
  }
}

function skillScores(corners: CornerReport[], s: Session, mt: Record<string, number>): SkillScores {
  const braking = corners.filter((c) => c.best.brakePoint !== null && !c.zone.flat)
  const benchEarly = mean(braking.map((c) => (c.benchmark?.brakePoint != null && c.best.brakePoint != null ? Math.max(0, c.benchmark.brakePoint - c.median.brakePoint!) : Math.max(0, (c.best.brakePoint ?? 0) - (c.median.brakePoint ?? 0)) * 1.5)))
  const minDef = mean(corners.filter((c) => !c.zone.flat).map((c) => Math.max(0, ((c.benchmark?.minSpeed ?? c.best.minSpeed * 1.03) - c.median.minSpeed) * KMH)))
  const thrLate = mean(corners.map((c) => (c.benchmark?.throttlePickup != null && c.median.throttlePickup != null ? Math.max(0, c.median.throttlePickup - c.benchmark.throttlePickup) : Math.max(0, (c.median.throttlePickup ?? 0) - (c.best.throttlePickup ?? 0)) * 1.5)))
  return {
    braking: Math.round(clamp(100 - benchEarly * 0.8 - Math.max(0, 0.9 - mt.brakePeak) * 70 - mt.lockupsPerLap * 25)),
    trailBraking: Math.round(clamp(mt.trailRatio * 230 + 10 - mt.avgCoast * 40)),
    throttle: Math.round(clamp(100 - thrLate * 0.9 - mt.wheelspinPerLap * 25 - mt.throttleLiftsPerLap * 6)),
    cornering: Math.round(clamp(100 - minDef * 4)),
    consistency: Math.round(consistency(s) ?? clamp(100 - mt.lapStdPct * 40)),
    carControl: Math.round(clamp(100 - Math.max(0, mt.corrections - 2) * 6 - mt.lockupsPerLap * 20 - mt.wheelspinPerLap * 20))
  }
}

function deriveStrengths(sk: SkillScores, corners: CornerReport[]): string[] {
  const labels: Record<keyof SkillScores, string> = {
    braking: 'Strong, committed braking', trailBraking: 'Good trail-braking technique', throttle: 'Clean throttle application',
    cornering: 'Carrying good mid-corner speed', consistency: 'Very consistent lap times', carControl: 'Smooth, tidy car control'
  }
  const out = (Object.keys(sk) as (keyof SkillScores)[]).filter((k) => sk[k] >= 70).map((k) => labels[k])
  const clean = corners.filter((c) => c.findings.length === 0 && !c.zone.flat).map((c) => c.zone.name)
  if (clean.length) out.push(`Nothing to fix in ${clean.slice(0, 3).join(', ')}`)
  return out
}

/** Quick lap-vs-best comparison used for live in-session callouts. */
export function liveCallout(lap: Lap, best: Lap, zones: CornerZone[]): { text: string; corner: string; lost: number; why?: string; delta?: number } | null {
  if (!zones.length) return null
  let worst: { z: CornerZone; lost: number; m: CornerMetrics; b: CornerMetrics } | null = null
  for (const z of zones) {
    const m = cornerMetrics(lap.trace, z), b = cornerMetrics(best.trace, z)
    const lost = m.time - b.time
    if (!worst || lost > worst.lost) worst = { z, lost, m, b }
  }
  if (!worst || worst.lost < 0.06) {
    const d = lap.time - best.time
    return { text: d <= 0 ? 'New best lap. Great work, keep that rhythm.' : `Plus ${d.toFixed(1)}. Clean lap, keep building.`, corner: '', lost: 0, delta: d }
  }
  const { z, m, b, lost } = worst
  let why = 'carry more speed through the middle'
  if (m.brakePoint !== null && b.brakePoint !== null && b.brakePoint - m.brakePoint > 8) why = `you braked ${Math.round(b.brakePoint - m.brakePoint)} metres early`
  else if (m.lockup > 0.4) why = 'front lock-up, bleed off the brake'
  else if (m.wheelspin > 0.4) why = 'wheelspin on exit, squeeze the throttle'
  else if (m.coastTime > 0.3) why = `${m.coastTime.toFixed(1)} seconds coasting, trail the brake in`
  else if (m.throttlePickup !== null && b.throttlePickup !== null && m.throttlePickup - b.throttlePickup > 12) why = 'late on the throttle'
  else if ((b.minSpeed - m.minSpeed) * KMH > 3) why = `apex speed ${Math.round((b.minSpeed - m.minSpeed) * KMH)} k p h down`
  return { text: `${z.name}: ${lost.toFixed(1)} lost, ${why}.`, corner: z.name, lost, why }
}
