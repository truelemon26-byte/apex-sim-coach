// Driver Score, Apex Rating and Academy Score. Everything is computed from real recorded
// telemetry (via the coaching engine's per-session reports) and local programme progress.

import type { LearningLevel, Progress, Session, SessionSummary } from '../types'
import type { SessionReport } from '../coach/engine'
import { ALL_WEEKS } from '../programme/curriculum'
import { attendanceWeeks, dailyStreak, dayKey, drivingByDay, LEVELS, weeklyStreak, WeekAttendance } from './levels'

const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v))
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

export interface ScoreInput {
  session: Session
  report: SessionReport
  /** Reference lap for this track (benchmark / track breakdown), seconds, if one exists. */
  reference?: number | null
}

export interface DriverComponents {
  pace: number
  consistency: number
  cleanliness: number
  braking: number
  throttle: number
  cornering: number
  carControl: number
  racecraft: number
  trend: number
}

export interface SessionScore { id: string; date: string; track: string; score: number; rating: number; components: DriverComponents; paceSource: 'reference' | 'self' }

export interface DriverScore {
  score: number                  // 0..100
  rating: number                 // iRating-style number, 1350 = new driver
  ratingClass: string
  components: DriverComponents
  /** Labels whether each component came from data or a fallback estimate. */
  basis: Partial<Record<keyof DriverComponents, string>>
  history: SessionScore[]
  sessionsUsed: number
  confidence: 'none' | 'low' | 'medium' | 'high'
}

export const RATING_START = 1350
export function ratingClass(r: number): string {
  if (r >= 4000) return 'Pro'
  if (r >= 3000) return 'International'
  if (r >= 2000) return 'National'
  if (r >= 1000) return 'Club'
  return 'Rookie'
}

/** Performance rating of one session score on an exponential, iRating-like scale (score 50 ≈ 1350). */
export const perfRating = (score: number) => RATING_START * Math.pow(2, (score - 50) / 15)

function sessionComponents(x: ScoreInput): { c: Omit<DriverComponents, 'trend'>; paceSource: 'reference' | 'self'; isRace: boolean } {
  const { session: s, report: r } = x
  const best = r.bestLap
  let paceSource: 'reference' | 'self' = 'self'
  let pace: number
  if (best && x.reference && x.reference > 0) {
    paceSource = 'reference'
    const gapPct = ((best - x.reference) / x.reference) * 100
    pace = clamp(100 - Math.max(0, gapPct) * 8) // ~2% off the reference ≈ 84, 5% ≈ 60, 10% ≈ 20
  } else {
    // No reference: judge pace from how close the best lap is to the driver's own theoretical
    // best and how much corner potential is left — a weaker but honest signal.
    const gapPct = best && r.theoretical ? ((best - r.theoretical) / best) * 100 : 3
    const potPct = best ? (r.potential / best) * 100 : 3
    pace = clamp(92 - gapPct * 9 - potPct * 6, 10, 92)
  }
  const total = s.laps.length || 1
  const invalidPct = s.laps.filter((l) => !l.valid).length / total
  const m = r.metrics
  const cleanliness = clamp(100 - invalidPct * 140 - (m.lockupsPerLap ?? 0) * 9 - (m.wheelspinPerLap ?? 0) * 6)
  const sk = r.skills
  const isRace = s.type === 'race'
  const racecraft = clamp(sk.consistency * 0.45 + cleanliness * 0.4 + sk.carControl * 0.15 + (isRace ? 5 : 0))
  return {
    c: { pace, consistency: sk.consistency, cleanliness, braking: (sk.braking * 0.6 + sk.trailBraking * 0.4), throttle: sk.throttle, cornering: sk.cornering, carControl: sk.carControl, racecraft },
    paceSource, isRace
  }
}

const W = { pace: 0.24, consistency: 0.18, cleanliness: 0.14, braking: 0.12, throttle: 0.09, cornering: 0.09, carControl: 0.06, racecraft: 0.04, trend: 0.04 }
const weighted = (c: DriverComponents) => (Object.keys(W) as (keyof DriverComponents)[]).reduce((a, k) => a + c[k] * W[k], 0)

export function computeDriverScore(inputs: ScoreInput[]): DriverScore {
  const usable = inputs.filter((x) => x.report.bestLap).sort((a, b) => a.session.date.localeCompare(b.session.date))
  const blank: DriverComponents = { pace: 0, consistency: 0, cleanliness: 0, braking: 0, throttle: 0, cornering: 0, carControl: 0, racecraft: 0, trend: 50 }
  if (!usable.length) return { score: 0, rating: RATING_START, ratingClass: ratingClass(RATING_START), components: blank, basis: {}, history: [], sessionsUsed: 0, confidence: 'none' }

  let rating = RATING_START
  const history: SessionScore[] = []
  const per = usable.map((x) => ({ x, ...sessionComponents(x) }))
  per.forEach((p, i) => {
    const prev = history.slice(-5).map((h) => h.score)
    const raw = weighted({ ...p.c, trend: 50 })
    const trend = prev.length ? clamp(50 + (raw - avg(prev)) * 2.5) : 50
    const comps = { ...p.c, trend }
    const score = weighted(comps)
    // Elo-style smoothing towards the session's performance rating; early sessions move it more.
    const k = i < 5 ? 0.35 : 0.2
    rating = rating + k * (perfRating(score) - rating)
    history.push({ id: p.x.session.id, date: p.x.session.date, track: p.x.session.track, score: Math.round(score), rating: Math.round(rating), components: comps, paceSource: p.paceSource })
  })

  // Overall: recency-weighted over the last 10 sessions
  const recent = per.slice(-10)
  const wts = recent.map((_, i) => Math.pow(1.25, i))
  const sumW = wts.reduce((a, b) => a + b, 0)
  const comp = (k: keyof Omit<DriverComponents, 'trend'>) => recent.reduce((a, p, i) => a + p.c[k] * wts[i], 0) / sumW
  const last5 = history.slice(-5).map((h) => h.score)
  const prev5 = history.slice(-10, -5).map((h) => h.score)
  const trend = prev5.length ? clamp(50 + (avg(last5) - avg(prev5)) * 3) : 50
  const components: DriverComponents = {
    pace: comp('pace'), consistency: comp('consistency'), cleanliness: comp('cleanliness'), braking: comp('braking'),
    throttle: comp('throttle'), cornering: comp('cornering'), carControl: comp('carControl'), racecraft: comp('racecraft'), trend
  }
  const refShare = recent.filter((p) => p.paceSource === 'reference').length / recent.length
  const races = recent.filter((p) => p.isRace).length
  const basis: DriverScore['basis'] = {
    pace: refShare >= 0.5 ? 'Measured against a reference lap' : refShare > 0 ? 'Partly measured against a reference lap' : 'Estimated from your own theoretical best (no reference lap for these tracks yet)',
    racecraft: races ? `Based on ${races} race session${races > 1 ? 's' : ''} plus clean-driving data` : 'Estimated from consistency and clean driving — no race sessions recorded yet',
    trend: prev5.length ? 'Last 5 sessions vs the 5 before' : 'Needs 6+ sessions'
  }
  const n = usable.length
  return {
    score: Math.round(weighted(components)), rating: Math.round(rating), ratingClass: ratingClass(rating), components, basis, history,
    sessionsUsed: n, confidence: n >= 12 ? 'high' : n >= 5 ? 'medium' : 'low'
  }
}

export interface AcademyScore {
  score: number
  parts: { lessons: number; drills: number; quizzes: number; attendance: number }
  lessonsDone: number
  lessonsDue: number
  drillsPassed: number
  drillsDue: number
  quizAccuracy: number | null
  weeksMet: number
  weeksMissed: number
  currentWeekIndex: number
  /** Points deducted because weekly targets were missed (for the UI). */
  missedPenalty: number
  /** Bonus points from passed programme tests (Challenges), already included in score. */
  testBonus: number
}

export function computeAcademyScore(progress: Progress, weeks: WeekAttendance[], programmeStart: string, now = new Date(), testBonus = 0): AcademyScore {
  const weekIdx = Math.max(0, Math.min(ALL_WEEKS.length - 1, Math.floor((now.getTime() - new Date(programmeStart).getTime()) / (7 * 86400000))))
  const due = weekIdx + 1
  const lessonsDone = progress.completedLessons.length
  const passed = new Set(progress.drillResults.filter((d) => d.passed).map((d) => d.drillId)).size
  const lessons = clamp((lessonsDone / due) * 100)
  const drills = clamp((passed / due) * 100)
  const q = Object.values(progress.quizzes ?? {})
  const quizAccuracy = q.length ? q.filter(Boolean).length / q.length : null
  const quizzes = quizAccuracy === null ? 0 : clamp(quizAccuracy * 100 * Math.min(1, q.length / Math.max(1, Math.min(due, 8))))
  // Attendance: only weeks since programme start count; missed weeks hurt.
  const startKey = dayKey(new Date(programmeStart))
  const counted = weeks.filter((w) => w.complete && w.days[6].day >= startKey)
  const current = weeks[weeks.length - 1]
  const ratios = counted.map((w) => Math.min(1, w.attended / w.target))
  const wts = ratios.map((_, i) => Math.pow(1.2, i))
  // v1.4.8: no completed week yet = no attendance credit (it used to default to full marks, i.e. ~27 Academy points for doing nothing)
  const base = ratios.length ? ratios.reduce((a, r, i) => a + r * wts[i], 0) / wts.reduce((a, b) => a + b, 0) : 0
  const curBonus = current ? Math.min(1, current.attended / current.target) : 0
  const weeksMissed = counted.filter((w) => !w.met).length
  const attendance = clamp(base * 90 + curBonus * 10)
  const s = lessons * 0.3 + drills * 0.25 + quizzes * 0.15 + attendance * 0.3
  return {
    score: Math.round(clamp(s + testBonus)), testBonus, parts: { lessons, drills, quizzes, attendance }, lessonsDone, lessonsDue: due, drillsPassed: passed, drillsDue: due,
    quizAccuracy, weeksMet: counted.filter((w) => w.met).length, weeksMissed, currentWeekIndex: weekIdx,
    missedPenalty: ratios.length ? Math.round((100 - base * 100) * 0.9 * 0.3) : 0
  }
}

export interface ProfileStats {
  daysLearned: number
  currentStreak: number
  bestStreak: number
  weeklyStreak: number
  bestWeeklyStreak: number
  seatTime: number   // seconds
  laps: number
  sessions: number
  tracks: number
  cars: number
  sims: number
  firstDay: string | null
}

export function computeStats(sessions: SessionSummary[], progress: Progress, level: LearningLevel, now = new Date()): { stats: ProfileStats; weeks: WeekAttendance[] } {
  const weeks = attendanceWeeks(sessions, progress, level, 16, now)
  const days = new Set<string>([...drivingByDay(sessions, progress).keys()]) // only days with connected/driving time
  const d = dailyStreak(sessions, progress, now)
  const w = weeklyStreak(weeks)
  const sorted = [...days].sort()
  return {
    stats: {
      daysLearned: days.size, currentStreak: d.current, bestStreak: d.best, weeklyStreak: w.current, bestWeeklyStreak: w.best,
      seatTime: sessions.reduce((a, s) => a + (s.seatTime ?? 0), 0), laps: sessions.reduce((a, s) => a + s.lapCount, 0), sessions: sessions.length,
      tracks: new Set(sessions.map((s) => s.trackKey ?? s.track)).size, cars: new Set(sessions.map((s) => s.car)).size,
      sims: new Set(sessions.map((s) => s.sim)).size, firstDay: sorted[0] ?? null
    },
    weeks
  }
}

/** What the coach should nudge about this week. */
export function attendanceNudge(weeks: WeekAttendance[], level: LearningLevel, now = new Date()): { kind: 'met' | 'on-track' | 'behind' | 'at-risk' | 'missed-last'; remaining: number; daysLeft: number } {
  const L = LEVELS[level]
  const cur = weeks[weeks.length - 1]
  const last = weeks[weeks.length - 2]
  const dow = (now.getDay() + 6) % 7 // 0 = Monday
  const daysLeft = 7 - dow // including today
  const remaining = Math.max(0, L.daysPerWeek - (cur?.attended ?? 0))
  if (remaining === 0) return { kind: 'met', remaining, daysLeft }
  if (remaining > daysLeft) return { kind: 'at-risk', remaining, daysLeft }
  if (last && last.complete && !last.met && (cur?.attended ?? 0) === 0) return { kind: 'missed-last', remaining, daysLeft }
  const expected = (L.daysPerWeek * (dow + 1)) / 7
  return { kind: (cur?.attended ?? 0) + 0.5 >= expected ? 'on-track' : 'behind', remaining, daysLeft }
}
