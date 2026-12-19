// v1.5.33 coaching from the car channels AC publishes (tyre and brake temperatures, tyre pressures, driver-aid use).
// Every finding quotes the measured numbers from the laps; nothing is estimated or invented. No numbers = no finding.
import type { Lap } from '../types'
import type { Finding } from './engine'

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const WHEELS = ['front left', 'front right', 'rear left', 'rear right']
const fmt = (n: number, unit: string, dp = 0) => n.toFixed(dp) + unit

/** Laps with a stats block, out/in laps excluded when there are timed ones. */
function statLaps(laps: Lap[]): Lap[] {
  const withStats = laps.filter((l) => l.stats && l.stats.samples >= 50)
  const timed = withStats.filter((l) => (l.kind ?? 'timed') === 'timed')
  return timed.length ? timed : withStats
}

export function telemetryFindings(laps: Lap[]): Finding[] {
  const ls = statLaps(laps)
  if (!ls.length) return []
  const out: Finding[] = []
  const nums = (pick: (l: Lap) => number | undefined) => ls.map(pick).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  const lapNos = ls.map((l) => l.number)

  // Brakes: the hottest disc over the laps
  const brakeMax = ls.map((l) => l.stats!.brakeTempMax).filter(Boolean) as number[][]
  if (brakeMax.length) {
    const peak = [0, 1, 2, 3].map((i) => Math.max(...brakeMax.map((b) => b[i])))
    const hot = peak.reduce((m, v, i) => (v > peak[m] ? i : m), 0)
    if (peak[hot] > 900) out.push({
      id: 'car-brakes-hot', zone: null, corner: null, category: 'braking', severity: peak[hot] > 1000 ? 3 : 2, gain: 0,
      title: 'Brakes running very hot',
      advice: 'The ' + WHEELS[hot] + ' disc reached ' + fmt(peak[hot], ' °C') + '. Brake a little earlier and lighter so you are not dragging the brakes into the turn, open the brake ducts if the car allows it, and move the brake bias away from the hotter axle.',
      evidence: [{ label: 'Peak brake temperature', yours: fmt(peak[hot], ' °C'), target: 'under 900 °C' }], laps: lapNos
    })
  }

  // Tyres: average core temperature per corner
  const tyreAvg = ls.map((l) => l.stats!.tyreTempAvg).filter(Boolean) as number[][]
  if (tyreAvg.length) {
    const t = [0, 1, 2, 3].map((i) => avg(tyreAvg.map((x) => x[i])))
    const hi = t.reduce((m, v, i) => (v > t[m] ? i : m), 0)
    const lo = t.reduce((m, v, i) => (v < t[m] ? i : m), 0)
    if (t[hi] > 110) out.push({
      id: 'car-tyres-hot', zone: null, corner: null, category: 'car-control', severity: 2, gain: 0,
      title: 'Tyres overheating',
      advice: 'The ' + WHEELS[hi] + ' tyre averaged ' + fmt(t[hi], ' °C') + '. Smoother steering and less wheelspin on exit cool it down; if it stays hot, lower that tyre\u2019s pressure slightly.',
      evidence: [{ label: 'Average tyre temperature (' + WHEELS[hi] + ')', yours: fmt(t[hi], ' °C'), target: 'under 110 °C' }], laps: lapNos
    })
    else if (t[lo] < 50 && ls.length >= 2) out.push({
      id: 'car-tyres-cold', zone: null, corner: null, category: 'car-control', severity: 1, gain: 0,
      title: 'Tyres not up to temperature',
      advice: 'The ' + WHEELS[lo] + ' tyre averaged only ' + fmt(t[lo], ' °C') + ' over ' + ls.length + ' laps. Cold tyres have less grip: push harder on the out-lap, or raise the pressure a little so the tyre works harder.',
      evidence: [{ label: 'Average tyre temperature (' + WHEELS[lo] + ')', yours: fmt(t[lo], ' °C'), target: 'above 50 °C' }], laps: lapNos
    })
  }

  // Camber: inner versus outer tread temperature on the front axle
  const inner = ls.map((l) => l.stats!.tyreTempInner).filter(Boolean) as number[][]
  const outer = ls.map((l) => l.stats!.tyreTempOuter).filter(Boolean) as number[][]
  if (inner.length && outer.length) {
    const spread = [0, 1].map((i) => avg(inner.map((x) => x[i])) - avg(outer.map((x) => x[i])))
    const s = avg(spread)
    if (s > 15) out.push({
      id: 'car-camber-inner', zone: null, corner: null, category: 'car-control', severity: 1, gain: 0,
      title: 'Front tyres hotter on the inside edge',
      advice: 'The inner tread of the front tyres ran ' + fmt(s, ' °C') + ' hotter than the outer. That points to too much negative camber for how hard you load the tyres: take a little camber out in the setup.',
      evidence: [{ label: 'Front inner − outer tread', yours: fmt(s, ' °C'), target: '0–10 °C' }], laps: lapNos
    })
    else if (s < -5) out.push({
      id: 'car-camber-outer', zone: null, corner: null, category: 'car-control', severity: 1, gain: 0,
      title: 'Front tyres hotter on the outside edge',
      advice: 'The outer tread of the front tyres ran ' + fmt(-s, ' °C') + ' hotter than the inner. The tyre is rolling onto its shoulder: add a little negative camber, or carry less speed into the turn so the front is not sliding.',
      evidence: [{ label: 'Front inner − outer tread', yours: fmt(s, ' °C'), target: '0–10 °C' }], laps: lapNos
    })
  }

  // Driver aids: how often ABS and TC were cutting in
  const abs = nums((l) => l.stats!.absActivePct)
  if (abs.length && avg(abs) > 8) out.push({
    id: 'car-abs-reliance', zone: null, corner: null, category: 'braking', severity: avg(abs) > 15 ? 2 : 1, gain: 0,
    title: 'Leaning on ABS',
    advice: 'ABS was working for ' + fmt(avg(abs), '%', 1) + ' of your moving time. Brake hard at first, then bleed off the pressure as you slow so the wheels never reach the ABS limit. The car stops shorter and turns in better.',
    evidence: [{ label: 'ABS active', yours: fmt(avg(abs), '%', 1), target: 'under 8%' }], laps: lapNos
  })
  const tc = nums((l) => l.stats!.tcActivePct)
  if (tc.length && avg(tc) > 10) out.push({
    id: 'car-tc-reliance', zone: null, corner: null, category: 'throttle', severity: avg(tc) > 20 ? 2 : 1, gain: 0,
    title: 'Traction control cutting in often',
    advice: 'Traction control was cutting power for ' + fmt(avg(tc), '%', 1) + ' of your moving time. Squeeze the throttle on exit instead of stamping on it, and wait until the steering is unwinding.',
    evidence: [{ label: 'TC active', yours: fmt(avg(tc), '%', 1), target: 'under 10%' }], laps: lapNos
  })

  // Track limits from the sim's own wheels-out count
  const out3 = nums((l) => l.stats!.wheelsOutSamples)
  const offLaps = ls.filter((l) => (l.stats!.wheelsOutSamples ?? 0) > 0).length
  if (out3.length && offLaps >= 2 && offLaps >= ls.length / 2) out.push({
    id: 'car-wheels-out', zone: null, corner: null, category: 'session', severity: 1, gain: 0,
    title: 'Three or more wheels off the track',
    advice: 'On ' + offLaps + ' of ' + ls.length + ' laps the car had three or more wheels outside the white lines at some point. That risks an invalid lap and a penalty in a race.',
    evidence: [{ label: 'Laps with wheels off', yours: String(offLaps), target: '0' }], laps: lapNos
  })
  return out
}
