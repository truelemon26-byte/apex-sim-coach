// Target times. Nothing here is a measured fact except the Legends record (a pinned Wikipedia revision).
// The class factors are Apex's documented estimates of typical lap-time ratios between car classes on the
// same circuit (relative to a modern F1 car = 1.00), taken as round numbers from typical race-lap gaps
// (e.g. GT3 ≈ 1.33× and GT4 ≈ 1.43× the F1 race lap at Spa, Monza and Silverstone). They are shown in the UI
// next to every target and replaced by Liam's own baseline once he has laps there.
import type { CarClass } from '../cars'
import type { LegendCard, LegendRecord } from '../legends'
import type { LearningLevel } from '../types'
import type { Challenge, Tier } from './schema'

/** Typical lap-time ratio vs a modern F1 car (1.00). Estimates — see the comment above. */
export const CLASS_PACE: Partial<Record<CarClass, number>> = {
  // 'formula' = the F1 cars sims ship (2014–2017 era in AC), so 1.05 rather than a 2025 car's 1.00
  formula: 1.05, indycar: 1.05, hypercar: 1.17, lmp2: 1.18, lmp3: 1.27, gte: 1.3, gt3: 1.33, gt2: 1.36,
  cup: 1.35, 'formula-junior': 1.3, gt4: 1.43, tcr: 1.47, touring: 1.45, 'road-sport': 1.55, road: 1.68
}

/** Record classes (as written in the Wikipedia infobox) → the same scale. Unknown/historic classes → null (no record-based target). */
export function recordPace(r: LegendRecord): { pace: number; label: string } | null {
  const cls = r.class.toLowerCase()
  const year = parseInt(r.year, 10) || 0
  if (/gt3/.test(cls)) return { pace: CLASS_PACE.gt3!, label: 'GT3' }
  if (/^f1$|euroboss/.test(cls)) {
    if (year >= 2017) return { pace: 1.0, label: 'F1 (2017+)' }
    if (year >= 2014) return { pace: 1.05, label: 'F1 (2014–16)' }
    if (year >= 2009) return { pace: 1.03, label: 'F1 (2009–13)' }
    if (year >= 1995) return { pace: 1.02, label: 'F1 (1995–2008)' }
    return null // historic F1: too different to scale
  }
  if (/indycar/.test(cls)) return { pace: 1.05, label: 'IndyCar' }
  if (/champ car/.test(cls)) return { pace: 1.04, label: 'Champ Car' }
  if (/a1gp|auto gp|f3000|gp2|fr 3\.5|superleague/.test(cls)) return { pace: 1.1, label: 'F2-level single-seater' }
  if (/gb3|^f3$/.test(cls)) return { pace: 1.2, label: 'F3-level single-seater' }
  if (/sports prototype/.test(cls)) return { pace: 1.25, label: 'Sports prototype (LMP3-level)' }
  if (/^cn$/.test(cls)) return { pace: 1.25, label: 'CN prototype' }
  return null
}

/** Slack over the class reference per tier (Rookie easiest). */
export const TIER_FACTOR: Record<Tier, number> = { rookie: 1.12, bronze: 1.08, silver: 1.05, gold: 1.03, pro: 1.015 }
/** Programme tests scale with the learning level (frequency rules are unchanged). */
export const LEVEL_FACTOR: Record<LearningLevel, number> = { casual: 1.03, semipro: 1.0, pro: 0.985 }
/** Improvement asked over your own best when the baseline method applies. */
export const BASELINE_STRETCH: Record<Tier, number> = { rookie: 0.01, bronze: 0.015, silver: 0.02, gold: 0.025, pro: 0.03 }
/** A personal calibration can ease a record-based target by at most this much. */
export const MAX_EASE = 1.08
/** Total-time limits allow this much on top of laps × lap target. */
export const TOTAL_ALLOWANCE = 1.01

export const fmt = (s: number) => { const m = Math.floor(s / 60); const r = s - m * 60; return m ? `${m}:${r.toFixed(3).padStart(6, '0')}` : r.toFixed(3) }
export const fmtTotal = (s: number) => { const m = Math.floor(s / 60); const r = Math.round(s - m * 60); return `${m}:${String(r).padStart(2, '0')}` }

export interface DerivedTarget {
  /** Lap-time target (s) or null when the challenge has none / it can't be derived yet. */
  lap: number | null
  /** Total-time limit (s) for 'total' challenges. */
  total: number | null
  method: 'record' | 'baseline' | 'record+baseline' | 'none' | 'pending'
  /** Human-readable working, e.g. "1:20.901 (F1 2025) × 1.43/1.00 (GT4) × 1.08 (Bronze) = 2:04.873". */
  formula: string[]
  /** Pace class used for the record conversion. */
  carClass?: CarClass
}

/** Liam's baseline on this layout in an allowed class (best official valid lap from non-demo sessions). */
export interface Baseline { best: number; laps: number; sessionId: string; car: string }

export function deriveTarget(c: Challenge, card: LegendCard | undefined, opts: { level: LearningLevel; baseline?: Baseline | null }): DerivedTarget {
  if (c.target.method === 'none') return { lap: null, total: null, method: 'none', formula: ['No time target — this stage is about clean, consecutive laps.'] }
  const formula: string[] = []
  const cls = c.car.classes[0]
  const tierF = TIER_FACTOR[c.tier]
  const levelF = c.kind === 'gate' ? LEVEL_FACTOR[opts.level] : 1
  let lap: number | null = null
  let method: DerivedTarget['method'] = 'pending'
  const rp = card?.record ? recordPace(card.record) : null
  if (c.target.method === 'record' && card?.record && rp && CLASS_PACE[cls]) {
    const classF = CLASS_PACE[cls]! / rp.pace
    lap = card.record.seconds * classF * tierF * levelF
    method = 'record'
    formula.push(`Record ${card.record.time} (${card.record.driver}, ${card.record.car}, ${card.record.year} — ${rp.label}) from Wikipedia rev ${card.record.source.revid}.`)
    formula.push(`× ${classF.toFixed(3)} class factor (${cls.toUpperCase()} ${CLASS_PACE[cls]!.toFixed(2)} ÷ ${rp.label} ${rp.pace.toFixed(2)} — Apex estimate)`)
    formula.push(`× ${tierF} ${c.tier[0].toUpperCase() + c.tier.slice(1)} tier factor${levelF !== 1 ? ` × ${levelF} ${opts.level} level factor` : ''} = ${fmt(lap)}`)
  }
  const b = opts.baseline
  if (b) {
    const personal = b.best * (1 - BASELINE_STRETCH[c.tier]) * (c.kind === 'gate' ? levelF : 1)
    if (lap === null) {
      lap = personal; method = 'baseline'
      formula.push(`Your best ${fmt(b.best)} (${b.car}) × ${(1 - BASELINE_STRETCH[c.tier]).toFixed(3)} (${(BASELINE_STRETCH[c.tier] * 100).toFixed(1)}% improvement)${levelF !== 1 ? ` × ${levelF}` : ''} = ${fmt(personal)}`)
    } else if (personal > lap) {
      const eased = Math.min(personal, lap * MAX_EASE)
      formula.push(`Calibrated to you: your best ${fmt(b.best)} × ${(1 - BASELINE_STRETCH[c.tier]).toFixed(3)} = ${fmt(personal)}${eased < personal ? `, capped at record-based × ${MAX_EASE} = ${fmt(eased)}` : ''}.`)
      lap = eased; method = 'record+baseline'
    } else formula.push(`Your best ${fmt(b.best)} is already inside the record-based target.`)
  }
  if (lap === null) {
    formula.push(card?.record ? 'The record is in a historic class Apex doesn’t scale — drive 3 timed laps here to set your baseline.' : 'No verified record for this layout — drive 3 timed laps here to set your baseline.')
    return { lap: null, total: null, method: 'pending', formula, carClass: cls }
  }
  lap = Math.round(lap * 1000) / 1000
  let total: number | null = null
  if (c.target.appliesTo === 'total') {
    total = Math.round(lap * c.laps.count * TOTAL_ALLOWANCE)
    formula.push(`Total limit = ${c.laps.count} laps × ${fmt(lap)} × ${TOTAL_ALLOWANCE} = ${fmtTotal(total)}`)
  }
  return { lap: c.target.appliesTo === 'lap' ? lap : null, total, method, formula, carClass: cls }
}

/** A target as fixed for a stage. Passed stages keep theirs forever; unpassed stages show every change. */
export interface LockedTarget { lap: number | null; total: number | null; method: DerivedTarget['method']; formula: string[]; setAt: string; history: { at: string; from: string; to: string; reason: string }[] }

const show = (t: { lap: number | null; total: number | null }) => (t.lap !== null ? fmt(t.lap) : t.total !== null ? fmtTotal(t.total) : '—')

/** Applies a freshly derived target to the locked one. Never changes a passed stage; logs any change. */
export function recalibrate(locked: LockedTarget | undefined, fresh: DerivedTarget, passed: boolean, now = new Date()): LockedTarget {
  const at = now.toISOString()
  if (!locked) return { lap: fresh.lap, total: fresh.total, method: fresh.method, formula: fresh.formula, setAt: at, history: [] }
  if (passed) return locked
  const same = locked.lap === fresh.lap && locked.total === fresh.total
  if (same) return { ...locked, formula: fresh.formula, method: fresh.method }
  const val = (t: { lap: number | null; total: number | null }) => t.lap ?? t.total ?? 0
  const harder = locked.lap !== null || locked.total !== null ? val(fresh) < val(locked) : true
  const reason = fresh.method === 'record+baseline' || fresh.method === 'baseline'
    ? (harder ? 'Recalibrated to your newer, faster laps.' : 'Calibrated to your own laps here.')
    : locked.method === 'pending' ? 'Reference data became available.' : 'Reference data changed.'
  return { lap: fresh.lap, total: fresh.total, method: fresh.method, formula: fresh.formula, setAt: at, history: [...locked.history, { at, from: show(locked), to: show(fresh), reason: `${harder ? 'Tightened' : 'Eased'}: ${reason}` }] }
}
