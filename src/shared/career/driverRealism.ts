// Realistic driver profile systems: age & ageing, FIA/ASN age limits, FIA Driver Categorisation
// (Bronze/Silver/Gold/Platinum), ARDS assessment, medical clearance, Jan-Dec annual licence renewal,
// Super Licence age/theory/FP1 100km points, and age-aware retirement.
// All sources documented in tools/realism-sources.json.
import type { CareerState } from './engine'
import type { LicenceId, SeriesId } from './catalog'
import { superLicenceStatus } from './branches'

export type FiaCategory = 'Bronze' | 'Silver' | 'Gold' | 'Platinum'

export interface DriverRealismState {
  /** Starting age chosen at career creation (default 16). */
  startingAge: number
  /** In-game birth year derived from career start year - startingAge. */
  birthYear: number
  /** ARDS-style assessment for first circuit licence (Motorsport UK). */
  ards: { passed: boolean; passedAt?: string; method?: 'tryout' | 'ards-session'; bestLapMs?: number }
  /** Annual motorsport medical certificate (FIA / Motorsport UK). */
  medical: { cleared: boolean; validYear: number; lastCheckAt?: string }
  /** Last calendar year for which annual Jan-Dec licence renewal was processed. */
  licenceRenewedYear: number
  /** FIA Super Licence ISC theory test status (5 questions, pass >= 4). */
  superLicenceTheory?: { passed: boolean; score: number; passedAt?: string }
  /** Free-Practice-Only Super Licence running (1 SL pt per 100 km in F1 FP1, max 10 pts). */
  fp1KmLogged: number
  fp1PointsEarned: number
  /** Whether the player dismissed the veteran retirement prompt this season. */
  retirementPromptDismissedYear?: number
}

export const DEFAULT_STARTING_AGE = 16

/** Real-world minimum age requirements by series (sources: Motorsport UK, FIA F2 FAQ, BBC Sport / FIA ISC Appendix L). */
export const SERIES_MIN_AGE: Partial<Record<SeriesId, number>> = {
  kart: 14,
  hothatch: 14,
  vwclub: 14,
  transit: 16,
  offroad: 16,
  pickup: 16,
  suv: 16,
  rally: 16,
  touring: 16,
  gt4: 16,
  supercar: 16,
  gt3: 16,
  lmp3: 16,
  lmp2: 17,
  hypercar: 17,
  endurance: 17,
  formula: 15, // FIA F4
  f3: 16,      // FIA F3
  f2: 17,      // FIA F2 (fiaformula2.com FAQ)
  f1: 18       // FIA F1 (17 by FIA exemption with >=40 SL points)
}

export const LICENCE_MIN_AGE: Record<LicenceId, number> = {
  novice: 14,
  club: 14,
  national: 16,
  international: 17,
  'rally-novice': 16,
  'rally-club': 16,
  'rally-national': 17
}

/** Annual Jan-Dec licence renewal fee in Apex Credits (scaled to game economy; real MSUK Race Club is £119). */
export const LICENCE_RENEWAL_FEE: Record<LicenceId, number> = {
  novice: 80,
  club: 120,
  national: 280,
  international: 650,
  'rally-novice': 80,
  'rally-club': 140,
  'rally-national': 320
}

export const MEDICAL_CHECK_FEE = 100
export const FP1_KM_PER_SL_POINT = 100
export const FP1_MAX_SL_POINTS = 10

/** Extract current in-game year from CareerState.calendar.date (fallback 2026). */
export function currentCareerYear(st: Pick<CareerState, 'calendar' | 'startedAt'>): number {
  const raw: unknown = (st.calendar?.date ?? (typeof st.startedAt === 'string' ? st.startedAt : undefined)) ?? '2026-03-01'
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const y = new Date(raw).getUTCFullYear()
    return y >= 1950 && y <= 2200 ? y : 2026
  }
  const y = Number.parseInt(String(raw ?? '2026').slice(0, 4), 10)
  return Number.isFinite(y) && y >= 1950 && y <= 2200 ? y : 2026
}

/** Build default DriverRealismState for a new or migrated career. */
export function initDriverRealism(st: Pick<CareerState, 'calendar' | 'startedAt' | 'tryout' | 'licences' | 'stats'>, startingAge = DEFAULT_STARTING_AGE, at?: string): DriverRealismState {
  const year = typeof at === 'string' ? (Number.parseInt(at.slice(0, 4), 10) || currentCareerYear(st)) : currentCareerYear(st)
  const age = Math.max(14, Math.min(50, Math.round(startingAge)))
  const alreadyExperienced = (st.stats?.races ?? 0) > 0 || (st.licences?.length ?? 0) > 0 || st.tryout?.status === 'done'
  return {
    startingAge: age,
    birthYear: year - age,
    ards: {
      passed: alreadyExperienced,
      passedAt: alreadyExperienced ? ((st.calendar?.date ?? (typeof st.startedAt === 'string' ? st.startedAt : undefined))) : undefined,
      method: alreadyExperienced ? 'tryout' : undefined
    },
    medical: {
      cleared: true,
      validYear: year,
      lastCheckAt: (st.calendar?.date ?? (typeof st.startedAt === 'string' ? st.startedAt : undefined))
    },
    licenceRenewedYear: year,
    fp1KmLogged: 0,
    fp1PointsEarned: 0
  }
}

/** Current driver age in years, advancing automatically with the in-game calendar. */
export function driverAge(st: Pick<CareerState, 'realism' | 'calendar' | 'startedAt'>): number {
  const year = currentCareerYear(st)
  const birthYear = st.realism?.birthYear ?? (year - DEFAULT_STARTING_AGE)
  return Math.max(14, year - birthYear)
}

/** Check whether the driver meets the minimum age for a series (including FIA F1 age-17 exemption). */
export function checkSeriesAge(st: Pick<CareerState, 'realism' | 'calendar' | 'startedAt' | 'seasons' | 'ladder'>, series: SeriesId): { ok: boolean; minAge: number; age: number; exemptionUsed?: boolean; reason?: string } {
  const age = driverAge(st)
  const minAge = SERIES_MIN_AGE[series] ?? 14
  if (age >= minAge) return { ok: true, minAge, age }
  if (series === 'f1' && age === 17) {
    const sl = superLicenceStatus(st)
    const totalPts = sl.points + (st.realism?.fp1PointsEarned ?? 0)
    if (totalPts >= 40) {
      return { ok: true, minAge, age, exemptionUsed: true }
    }
  }
  return {
    ok: false,
    minAge,
    age,
    reason: series === 'f1'
      ? `Formula 1 requires age 18 (or 17 by FIA exemption with 40+ Super Licence points). Current age: ${age}.`
      : `Requires minimum age ${minAge} (current age: ${age}).`
  }
}

/** Check whether the driver meets the minimum age for a licence grade. */
export function checkLicenceAge(st: Pick<CareerState, 'realism' | 'calendar' | 'startedAt'>, licenceId: LicenceId): { ok: boolean; minAge: number; age: number; reason?: string } {
  const age = driverAge(st)
  const minAge = LICENCE_MIN_AGE[licenceId] ?? 14
  if (age >= minAge) return { ok: true, minAge, age }
  return { ok: false, minAge, age, reason: `Requires minimum age ${minAge} (current age: ${age}).` }
}

/**
 * FIA Driver Categorisation (Bronze / Silver / Gold / Platinum) based on age, career record and tier
 * (sources: fia.com/fia-driver-categorisation & fiawec.com).
 */
export function fiaDriverCategory(st: Pick<CareerState, 'realism' | 'calendar' | 'startedAt' | 'stats' | 'seasons' | 'licences'>): {
  category: FiaCategory
  reason: string
  allowsHypercar: boolean
  countsAsLmgt3Am: boolean
} {
  const age = driverAge(st)
  const wins = st.stats?.wins ?? 0
  const podiums = st.stats?.podiums ?? 0
  const races = st.stats?.races ?? 0
  const hasIntl = st.licences?.includes('international') ?? false
  const completedF1OrLmp = (st.seasons ?? []).some(s => s.done && (s.series === 'f1' || s.series === 'f2' || s.series === 'endurance' || s.series === 'lmp2'))
  const topTierChampion = (st.seasons ?? []).some(s => s.done && s.finalPosition === 1 && ['f1', 'f2', 'f3', 'gt3', 'endurance', 'lmp2', 'rally'].includes(s.series))

  let category: FiaCategory = 'Bronze'
  let reason = 'Initial FIA Bronze categorisation for new / club-level drivers.'

  if (topTierChampion && hasIntl && (completedF1OrLmp || wins >= 15)) {
    category = 'Platinum'
    reason = 'FIA Platinum: championship-winning international professional record.'
  } else if (hasIntl && (wins >= 8 || podiums >= 18 || completedF1OrLmp)) {
    category = 'Gold'
    reason = 'FIA Gold: proven international pace and top-tier single-seater/GT record.'
  } else if (races >= 8 && (wins >= 2 || podiums >= 5 || (age <= 26 && (st.licences?.includes('national') || st.licences?.includes('club'))))) {
    category = 'Silver'
    reason = 'FIA Silver: competitive national/regional results and developing pro pace.'
  } else if (age >= 50 && category !== 'Bronze') {
    // FIA age-related downgrade consideration for veteran drivers
    category = 'Silver'
    reason = 'FIA Silver: veteran age-adjusted categorisation.'
  }

  return {
    category,
    reason,
    allowsHypercar: category !== 'Bronze',
    countsAsLmgt3Am: category === 'Bronze' || category === 'Silver'
  }
}

export interface EnduranceCrewMember {
  name: string
  category: FiaCategory
  role: 'Lead' | 'Co-Driver' | 'Am Driver'
}

/**
 * Check WEC/Endurance class eligibility & build a compliant 3-driver crew
 * (source: fiawec.com — Hypercar prohibits Bronze; LMGT3 requires >=1 Bronze + >=1 Bronze/Silver).
 */
export function enduranceCrewFor(
  st: Pick<CareerState, 'realism' | 'calendar' | 'startedAt' | 'stats' | 'seasons' | 'licences'>,
  cupClass: 'hypercar' | 'lmp2' | 'lmgt3' | 'lmp3',
  driverName = 'Driver'
): { eligible: boolean; reason?: string; crew: EnduranceCrewMember[] } {
  const { category } = fiaDriverCategory(st)
  const playerName = driverName || 'Driver'
  if (cupClass === 'hypercar' && category === 'Bronze') {
    return {
      eligible: false,
      reason: 'FIA WEC Hypercar rules prohibit Bronze-categorised drivers. Reach FIA Silver or higher first.',
      crew: []
    }
  }
  if (cupClass === 'hypercar') {
    return {
      eligible: true,
      crew: [
        { name: playerName, category, role: 'Lead' },
        { name: 'M. Christensen', category: 'Platinum', role: 'Co-Driver' },
        { name: 'L. Deletraz', category: 'Gold', role: 'Co-Driver' }
      ]
    }
  }
  if (cupClass === 'lmp2') {
    return {
      eligible: true,
      crew: [
        { name: playerName, category, role: category === 'Bronze' ? 'Am Driver' : 'Lead' },
        { name: 'F. Albuquerque', category: 'Platinum', role: 'Co-Driver' },
        { name: 'P. Hanson', category: category === 'Bronze' ? 'Gold' : 'Bronze', role: category === 'Bronze' ? 'Co-Driver' : 'Am Driver' }
      ]
    }
  }
  // LMGT3 / LMP3 pro-am crew: must include at least 1 Bronze and 1 Bronze/Silver
  const crew: EnduranceCrewMember[] = category === 'Bronze'
    ? [
        { name: playerName, category: 'Bronze', role: 'Am Driver' },
        { name: 'C. Eastwood', category: 'Gold', role: 'Lead' },
        { name: 'S. Bovy', category: 'Silver', role: 'Co-Driver' }
      ]
    : category === 'Silver'
      ? [
          { name: playerName, category: 'Silver', role: 'Co-Driver' },
          { name: 'D. Vanthoor', category: 'Platinum', role: 'Lead' },
          { name: 'A. Al Harthy', category: 'Bronze', role: 'Am Driver' }
        ]
      : [
          { name: playerName, category, role: 'Lead' },
          { name: 'M. Gatting', category: 'Silver', role: 'Co-Driver' },
          { name: 'F. Heriau', category: 'Bronze', role: 'Am Driver' }
        ]
  return { eligible: true, crew }
}

/** 5-question FIA International Sporting Code Super Licence theory quiz (pass >= 4/5). */
export interface TheoryQuestion {
  id: string
  question: string
  options: string[]
  correctIndex: number
}

export const SUPER_LICENCE_THEORY_QUESTIONS: TheoryQuestion[] = [
  {
    id: 'sl-q1',
    question: 'How many FIA Super Licence penalty points within a rolling 12-month period trigger an automatic one-race suspension?',
    options: ['8 points', '10 points', '12 points', '15 points'],
    correctIndex: 2
  },
  {
    id: 'sl-q2',
    question: 'Under double-waved yellow flags, what must a driver do?',
    options: ['Lift slightly and stay on the racing line', 'Reduce speed significantly, do not overtake, and be prepared to change direction or stop', 'Maintain racing speed unless a Safety Car is deployed', 'Pit immediately'],
    correctIndex: 1
  },
  {
    id: 'sl-q3',
    question: 'How many Super Licence points are required over the qualifying 2-to-3 season window to apply for a full FIA Super Licence?',
    options: ['25 points', '30 points', '40 points', '50 points'],
    correctIndex: 2
  },
  {
    id: 'sl-q4',
    question: 'How far must a Free-Practice-Only Super Licence holder complete in an F1 FP1 session to earn 1 Super Licence point?',
    options: ['50 km', '100 km', '150 km', '200 km'],
    correctIndex: 1
  },
  {
    id: 'sl-q5',
    question: 'What is the standard minimum age for a full FIA Super Licence (without special FIA exemption)?',
    options: ['16 years old', '17 years old', '18 years old', '20 years old'],
    correctIndex: 2
  }
]

export function gradeSuperLicenceTheory(answers: number[]): { passed: boolean; score: number; total: number } {
  const total = SUPER_LICENCE_THEORY_QUESTIONS.length
  let score = 0
  for (let i = 0; i < total; i++) {
    if (answers[i] === SUPER_LICENCE_THEORY_QUESTIONS[i].correctIndex) score++
  }
  return { passed: score >= 4, score, total }
}

/** Record F1 FP1 running distance for a Free-Practice-Only Super Licence (1 pt per 100 km, max 10 pts). */
export function addFp1Distance(realism: DriverRealismState, distanceKm: number): { realism: DriverRealismState; pointsAdded: number } {
  if (distanceKm <= 0) return { realism, pointsAdded: 0 }
  const nextKm = Math.round((realism.fp1KmLogged + distanceKm) * 10) / 10
  const totalPts = Math.min(FP1_MAX_SL_POINTS, Math.floor(nextKm / FP1_KM_PER_SL_POINT))
  const pointsAdded = Math.max(0, totalPts - realism.fp1PointsEarned)
  return {
    realism: { ...realism, fp1KmLogged: nextKm, fp1PointsEarned: totalPts },
    pointsAdded
  }
}

/** Total Super Licence points including FP1 running points. */
export function totalSuperLicencePoints(st: Pick<CareerState, 'seasons' | 'ladder' | 'realism'>): {
  championshipPoints: number
  fp1Points: number
  total: number
  required: number
  qualified: boolean
} {
  const base = superLicenceStatus(st)
  const fp1Points = st.realism?.fp1PointsEarned ?? 0
  const total = base.points + fp1Points
  return {
    championshipPoints: base.points,
    fp1Points,
    total,
    required: base.required,
    qualified: total >= base.required
  }
}

/** Full FIA Super Licence readiness check (Grade A, Age 18 / 17 exemption, 40 SL pts, medical, optional theory). */
export function superLicenceReadiness(st: Pick<CareerState, 'seasons' | 'ladder' | 'realism' | 'calendar' | 'startedAt' | 'licences'>): {
  ready: boolean
  missing: string[]
  ageCheck: ReturnType<typeof checkSeriesAge>
  points: ReturnType<typeof totalSuperLicencePoints>
  hasGradeA: boolean
  theoryPassed: boolean
} {
  const ageCheck = checkSeriesAge(st, 'f1')
  const points = totalSuperLicencePoints(st)
  const hasGradeA = st.licences.includes('international')
  const theoryPassed = st.realism?.superLicenceTheory?.passed ?? false
  const missing: string[] = []
  if (!hasGradeA) missing.push('FIA International Grade A licence')
  if (!ageCheck.ok) missing.push(ageCheck.reason ?? 'Minimum age 18 (17 by FIA exemption)')
  if (!points.qualified) missing.push(`40 Super Licence points (currently ${points.total}/40)`)
  return { ready: missing.length === 0, missing, ageCheck, points, hasGradeA, theoryPassed }
}

/** Calculate annual Jan-Dec licence renewal fee for all currently held licences. */
export function annualLicenceRenewalDue(st: Pick<CareerState, 'licences' | 'realism' | 'calendar' | 'startedAt'>): {
  due: boolean
  year: number
  licenceFee: number
  medicalFee: number
  totalFee: number
} {
  const year = currentCareerYear(st)
  const lastRenewed = st.realism?.licenceRenewedYear ?? year
  if (year <= lastRenewed || st.licences.length === 0) {
    return { due: false, year, licenceFee: 0, medicalFee: 0, totalFee: 0 }
  }
  const highestFee = st.licences.reduce((max, id) => Math.max(max, LICENCE_RENEWAL_FEE[id] ?? 120), 0)
  return {
    due: true,
    year,
    licenceFee: highestFee,
    medicalFee: MEDICAL_CHECK_FEE,
    totalFee: highestFee + MEDICAL_CHECK_FEE
  }
}

/** Age-aware retirement advisory. */
export function retirementAdvisory(st: Pick<CareerState, 'realism' | 'calendar' | 'startedAt'>): {
  eligible: boolean
  advisory: boolean
  age: number
  message: string | null
} {
  const age = driverAge(st)
  if (age >= 45) {
    return {
      eligible: true,
      advisory: true,
      age,
      message: `At age ${age}, you have had a long racing career. You may retire to the Hall of Fame at any time or continue racing as a veteran.`
    }
  }
  if (age >= 38) {
    return {
      eligible: true,
      advisory: false,
      age,
      message: `Veteran stage (age ${age}): retirement to the Hall of Fame is available whenever you choose to hang up your helmet.`
    }
  }
  return { eligible: true, advisory: false, age, message: null }
}
