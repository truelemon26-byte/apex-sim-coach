// Racing realism systems: FIA 12-point rolling licence penalty points & race bans,
// rare short injuries & FIA medical clearance, mechanical reliability post-race rulings,
// per-series points systems (F1/F2/F3/WEC/WRC), mandatory pit/tyre strategy, and physical training.
// All sources documented in tools/realism-sources.json.
import type { SeriesId } from './catalog'
import type { StewardOffence } from './stewards'
import { daysBetween } from './conditions'

export interface PenaltyPointEntry {
  id: string
  date: string
  points: number
  reason: string
  roundId: string
}

export interface RaceBanState {
  active: boolean
  roundsRemaining: number
  reason: string
  issuedAt: string
}

export interface InjuryState {
  active: boolean
  kind: string
  roundsRemaining: number
  sustainedAt: string
  medicalCleared: boolean
}

export interface PitStrategyPlan {
  compound: 'soft' | 'medium' | 'hard' | 'inter' | 'wet'
  plannedStopLap: number | null
  fuelLoadPct: number
}

export interface RacingRealismState {
  penaltyPoints: PenaltyPointEntry[]
  raceBan: RaceBanState | null
  injury: InjuryState | null
  trainingFitnessBonus: number
  lastTrainingDate?: string
  pitStrategy?: PitStrategyPlan | null
}

export const defaultRacingRealismState = (): RacingRealismState => ({
  penaltyPoints: [],
  raceBan: null,
  injury: null,
  trainingFitnessBonus: 0,
  pitStrategy: null
})

export const PENALTY_BAN_THRESHOLD = 12
export const PENALTY_WARNING_THRESHOLD = 8
export const PENALTY_WINDOW_DAYS = 365

/** Return only licence penalty points still active within the rolling 12-month FIA window. */
export function activePenaltyEntries(entries: PenaltyPointEntry[], currentDate: string): PenaltyPointEntry[] {
  return entries.filter(e => {
    const age = daysBetween(e.date, currentDate)
    return age >= 0 && age < PENALTY_WINDOW_DAYS
  })
}

export function activePenaltyPointTotal(entries: PenaltyPointEntry[], currentDate: string): number {
  return activePenaltyEntries(entries, currentDate).reduce((sum, e) => sum + e.points, 0)
}

/** Convert post-race steward offences for the player (car 0) into FIA-style licence penalty points (1-3 per offence, max 4/race). */
export function licencePointsForOffences(offences: StewardOffence[]): { points: number; reasons: string[] } {
  let pts = 0
  let cutCount = 0
  const reasons: string[] = []
  for (const o of offences) {
    if (o.offender !== 0) continue
    if (o.kind === 'rejoin') {
      pts += 2
      reasons.push('Unsafe rejoin (+2 pts)')
    } else if (o.kind === 'contact') {
      const add = o.severity === 'heavy' ? 3 : o.severity === 'medium' ? 2 : 1
      pts += add
      reasons.push(`Causing a collision — ${o.severity} (+${add} pt${add > 1 ? 's' : ''})`)
    } else if (o.kind === 'cut') {
      cutCount++
    }
  }
  if (cutCount >= 3) {
    pts += 1
    reasons.push(`Repeated track-limits offences (${cutCount} cuts, +1 pt)`)
  }
  return { points: Math.min(4, pts), reasons }
}

/** Apply steward licence penalty points; warn at 8+, trigger automatic 1-race ban at 12 points (BBC Sport / FIA ISC). */
export function applyLicencePenaltyPoints(
  cur: RacingRealismState,
  offences: StewardOffence[],
  roundId: string,
  currentDate: string
): { state: RacingRealismState; added: number; total: number; warning: boolean; banTriggered: boolean } {
  const { points: added, reasons } = licencePointsForOffences(offences)
  const kept = activePenaltyEntries(cur.penaltyPoints, currentDate)
  if (added <= 0) {
    return { state: { ...cur, penaltyPoints: kept }, added: 0, total: kept.reduce((s, e) => s + e.points, 0), warning: false, banTriggered: false }
  }
  const entry: PenaltyPointEntry = {
    id: `pp:${roundId}:${currentDate}`,
    date: currentDate,
    points: added,
    reason: reasons.join('; '),
    roundId
  }
  const nextEntries = [...kept, entry]
  const total = nextEntries.reduce((s, e) => s + e.points, 0)
  const banTriggered = total >= PENALTY_BAN_THRESHOLD
  const warning = !banTriggered && total >= PENALTY_WARNING_THRESHOLD

  const nextState: RacingRealismState = {
    ...cur,
    penaltyPoints: nextEntries,
    raceBan: banTriggered
      ? {
          active: true,
          roundsRemaining: 1,
          reason: `Reached ${total}/12 licence penalty points within 12 months — automatic 1-race FIA suspension.`,
          issuedAt: currentDate
        }
      : cur.raceBan
  }
  return { state: nextState, added, total, warning, banTriggered }
}

/** Serve one banned round; clears the 12 penalty points upon completing the suspension per FIA rules. */
export function serveRaceBanRound(cur: RacingRealismState): RacingRealismState {
  if (!cur.raceBan?.active) return cur
  const left = Math.max(0, cur.raceBan.roundsRemaining - 1)
  if (left === 0) {
    return { ...cur, raceBan: null, penaltyPoints: [] }
  }
  return { ...cur, raceBan: { ...cur.raceBan, roundsRemaining: left } }
}

/**
 * Rare, short crash injury model (1-2 rounds max, only after severe crashes) + FIA medical clearance.
 * Deterministic when seed01 in [0,1) is supplied.
 */
export function evaluateCrashInjury(
  damagePct: number,
  maxImpactKmh: number,
  currentDate: string,
  seed01: number
): InjuryState | null {
  if (damagePct < 75 && maxImpactKmh < 110) return null
  const chance = damagePct >= 90 || maxImpactKmh >= 145 ? 0.25 : 0.14
  if (seed01 >= chance) return null
  const severe = damagePct >= 92 || maxImpactKmh >= 155
  return {
    active: true,
    kind: severe ? 'Wrist strain & concussion protocol (FIA Medical)' : 'Rib bruising — precautionary medical stand-down',
    roundsRemaining: severe ? 2 : 1,
    sustainedAt: currentDate,
    medicalCleared: false
  }
}

export function advanceInjuryRecovery(cur: RacingRealismState): { state: RacingRealismState; clearedNow: boolean } {
  if (!cur.injury?.active) return { state: cur, clearedNow: false }
  const left = Math.max(0, cur.injury.roundsRemaining - 1)
  if (left === 0) {
    return {
      state: { ...cur, injury: { ...cur.injury, active: false, roundsRemaining: 0, medicalCleared: true } },
      clearedNow: true
    }
  }
  return {
    state: { ...cur, injury: { ...cur.injury, roundsRemaining: left } },
    clearedNow: false
  }
}

const FAILURE_COMPONENTS = [
  'Hydraulic pressure loss',
  'Gearbox shift actuator failure',
  'Power unit thermal shutdown',
  'Suspension wishbone fatigue',
  'Fuel delivery pump failure'
]

/**
 * Rare post-race mechanical reliability DNF ruling based on damage risk, component wear, and maintenance.
 * Explicitly labelled as a post-race mechanical ruling (cannot be forced reliably inside AC without altering physics).
 */
export function evaluateMechanicalFailure(
  reliabilityRiskPct: number,
  componentWearPct: number,
  seed01: number
): { failed: boolean; probability: number; component?: string; label?: string } {
  const combined = Math.max(0, reliabilityRiskPct) * 0.6 + Math.max(0, componentWearPct) * 0.4
  if (combined < 15) return { failed: false, probability: 0 }
  // Cap at 12% so well-maintained cars remain reliable and racing stays fun
  const probability = Math.min(0.12, Math.round(((combined - 15) / 85) * 0.12 * 1000) / 1000)
  if (seed01 >= probability) return { failed: false, probability }
  const idx = Math.floor((seed01 / Math.max(0.0001, probability)) * FAILURE_COMPONENTS.length) % FAILURE_COMPONENTS.length
  const component = FAILURE_COMPONENTS[idx]
  return {
    failed: true,
    probability,
    component,
    label: `Post-race mechanical ruling (DNF): ${component}.`
  }
}

/**
 * Per-series championship points tables (verified sources: FIA F2 FAQ, FIA F3 FAQ, F1, FIA WEC, WRC).
 */
const STANDARD_FEATURE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
const F2_SPRINT = [10, 8, 6, 5, 4, 3, 2, 1]
const F3_SPRINT = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
const WRC_OVERALL = [25, 17, 15, 12, 10, 8, 6, 4, 2, 1]
const WRC_POWER_STAGE = [5, 4, 3, 2, 1]

export function pointsForSeriesResult(
  series: SeriesId | string,
  position: number,
  opts?: {
    sessionType?: 'feature' | 'sprint' | 'power-stage'
    pole?: boolean
    fastestLap?: boolean
    enduranceMultiplier?: 1 | 1.5 | 2
  }
): number {
  if (!Number.isFinite(position) || position < 1) return 0
  const idx = Math.round(position) - 1
  const sessionType = opts?.sessionType ?? 'feature'

  if (series === 'f2') {
    const base = sessionType === 'sprint' ? (F2_SPRINT[idx] ?? 0) : (STANDARD_FEATURE[idx] ?? 0)
    const polePts = sessionType === 'feature' && opts?.pole ? 2 : 0
    const flPts = opts?.fastestLap && position <= 10 ? 1 : 0
    return base + polePts + flPts
  }
  if (series === 'f3') {
    const base = sessionType === 'sprint' ? (F3_SPRINT[idx] ?? 0) : (STANDARD_FEATURE[idx] ?? 0)
    const polePts = sessionType === 'feature' && opts?.pole ? 2 : 0
    const flPts = opts?.fastestLap && position <= 10 ? 1 : 0
    return base + polePts + flPts
  }
  if (series === 'endurance' || series === 'lmp2' || series === 'lmp3') {
    const mult = opts?.enduranceMultiplier ?? 1
    const base = Math.round((STANDARD_FEATURE[idx] ?? 0) * mult)
    const polePts = opts?.pole ? 1 : 0
    return base + polePts
  }
  if (series === 'rally') {
    if (sessionType === 'power-stage') return WRC_POWER_STAGE[idx] ?? 0
    return WRC_OVERALL[idx] ?? 0
  }
  return STANDARD_FEATURE[idx] ?? 0
}

/** Whether a series/session requires a mandatory pit stop (F2 Feature, F1, Endurance). */
export function requiresMandatoryPitStop(series: SeriesId | string, sessionType: 'feature' | 'sprint' = 'feature'): boolean {
  if (series === 'f2') return sessionType === 'feature'
  if (series === 'f1' || series === 'endurance' || series === 'lmp2' || series === 'lmp3') return true
  return false
}

export function checkMandatoryPitStop(
  series: SeriesId | string,
  pitStopsCompleted: number,
  sessionType: 'feature' | 'sprint' = 'feature'
): { compliant: boolean; pointsPenalty: number; note: string } {
  if (!requiresMandatoryPitStop(series, sessionType)) {
    return { compliant: true, pointsPenalty: 0, note: 'No mandatory pit stop required for this event.' }
  }
  if (pitStopsCompleted >= 1) {
    return { compliant: true, pointsPenalty: 0, note: `Mandatory pit stop completed (${pitStopsCompleted} stop${pitStopsCompleted > 1 ? 's' : ''}).` }
  }
  return {
    compliant: false,
    pointsPenalty: 4,
    note: 'Mandatory pit stop missed — stewards applied a post-race 20s / -4 pts classification penalty.'
  }
}

/** Physical training between rounds (raises fitness; +15% bonus with Trainer staff). */
export function runTrainingSession(
  cur: RacingRealismState,
  kind: 'cardio' | 'neck' | 'sim-endurance',
  hasTrainerStaff: boolean,
  currentDate: string
): { state: RacingRealismState; gain: number } {
  const base = kind === 'sim-endurance' ? 3 : 2
  const gain = hasTrainerStaff ? Math.ceil(base * 1.15) : base
  const nextBonus = Math.min(20, (cur.trainingFitnessBonus ?? 0) + gain)
  return {
    state: { ...cur, trainingFitnessBonus: nextBonus, lastTrainingDate: currentDate },
    gain: nextBonus - (cur.trainingFitnessBonus ?? 0)
  }
}

export function fitnessDebriefNote(fitnessScore: number, raceMinutes: number): string | null {
  if (raceMinutes >= 30 && fitnessScore < 45) {
    return `Fitness (${fitnessScore}/100) was low for a ${raceMinutes}-minute stint — late-race consistency suffered. Schedule between-round training.`
  }
  return null
}
