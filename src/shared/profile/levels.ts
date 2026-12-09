// Learning levels: weekly attendance targets, minimum session length and programme intensity.
import type { LearningLevel, Progress, SessionSummary } from '../types'
import type { Drill, DrillTarget } from '../programme/curriculum'

export interface LevelDef {
  id: LearningLevel
  name: string
  tagline: string
  daysPerWeek: number        // attended days required per week
  minSessionMin: number      // a driving day only counts as "practice" above this seat time
  weeklyMinutes: number      // recommended seat time per week
  drillLapFactor: number     // scales drill lap counts
  targetStrictness: number   // >1 tightens drill targets, <1 relaxes them
  colour: string
}

export const LEVELS: Record<LearningLevel, LevelDef> = {
  casual: { id: 'casual', name: 'Casual', tagline: 'Steady progress around real life', daysPerWeek: 2, minSessionMin: 20, weeklyMinutes: 60, drillLapFactor: 0.7, targetStrictness: 0.85, colour: '#22d3ee' },
  semipro: { id: 'semipro', name: 'Semi-Pro', tagline: 'Serious improvement, structured weeks', daysPerWeek: 4, minSessionMin: 30, weeklyMinutes: 180, drillLapFactor: 1, targetStrictness: 1, colour: '#ff7a1a' },
  pro: { id: 'pro', name: 'Professional', tagline: 'Full-time training load, pro standards', daysPerWeek: 6, minSessionMin: 45, weeklyMinutes: 420, drillLapFactor: 1.5, targetStrictness: 1.15, colour: '#ff2d55' }
}

/** Local calendar day key YYYY-MM-DD. */
export function dayKey(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

/** Monday 00:00 of the week containing d. */
export function weekStart(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

export interface DayAttendance { day: string; login: boolean; seatMin: number; practice: boolean; sessions: number }
export interface WeekAttendance {
  start: string
  days: DayAttendance[]
  attended: number        // days with a login or any session
  practiceDays: number    // days with seat time ≥ level minimum
  seatMin: number
  target: number
  met: boolean
  complete: boolean       // week is in the past
}

export function attendanceWeeks(sessions: SessionSummary[], progress: Progress, level: LearningLevel, weeks = 12, now = new Date()): WeekAttendance[] {
  const L = LEVELS[level]
  const logins = new Set(progress.logins ?? [])
  const seat = new Map<string, { min: number; n: number }>()
  for (const s of sessions) {
    const k = dayKey(s.date)
    const cur = seat.get(k) ?? { min: 0, n: 0 }
    cur.min += (s.seatTime ?? 0) / 60
    cur.n += 1
    seat.set(k, cur)
  }
  const out: WeekAttendance[] = []
  const thisWeek = weekStart(now)
  for (let w = weeks - 1; w >= 0; w--) {
    const start = new Date(thisWeek); start.setDate(start.getDate() - w * 7)
    const days: DayAttendance[] = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i)
      const k = dayKey(d)
      const st = seat.get(k)
      const seatMin = st?.min ?? 0
      days.push({ day: k, login: logins.has(k), seatMin, practice: seatMin >= L.minSessionMin, sessions: st?.n ?? 0 })
    }
    const attended = days.filter((d) => d.login || d.sessions > 0).length
    const practiceDays = days.filter((d) => d.practice).length
    out.push({ start: dayKey(start), days, attended, practiceDays, seatMin: days.reduce((a, d) => a + d.seatMin, 0), target: L.daysPerWeek, met: attended >= L.daysPerWeek, complete: w > 0 })
  }
  return out
}

/** Consecutive completed weeks (ending last week, plus this week if already met) that hit the target. */
export function weeklyStreak(weeks: WeekAttendance[]): { current: number; best: number } {
  let best = 0, run = 0
  for (const w of weeks) { if (w.met) { run++; best = Math.max(best, run) } else if (w.complete) run = 0 }
  // current: walk back from the end; an unfinished current week doesn't break the streak
  let current = 0
  for (let i = weeks.length - 1; i >= 0; i--) {
    const w = weeks[i]
    if (w.met) current++
    else if (!w.complete) continue
    else break
  }
  return { current, best }
}

/** Daily streak of attended days (login or session). Missing today doesn't break it until tomorrow. */
export function dailyStreak(sessions: SessionSummary[], progress: Progress, now = new Date()): { current: number; best: number } {
  const days = new Set<string>([...(progress.logins ?? []), ...sessions.map((s) => dayKey(s.date))])
  const d = new Date(now)
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
  let current = 0
  while (days.has(dayKey(d))) { current++; d.setDate(d.getDate() - 1) }
  const sorted = [...days].sort()
  let best = 0, run = 0, prev = ''
  for (const k of sorted) {
    if (prev) { const p = new Date(prev); p.setDate(p.getDate() + 1); run = dayKey(p) === k ? run + 1 : 1 } else run = 1
    best = Math.max(best, run); prev = k
  }
  return { current, best: Math.max(best, current) }
}

/** Scales a drill to the learner's level: more laps and tighter targets for Pro, fewer and gentler for Casual. */
export function scaleDrill(drill: Drill, level: LearningLevel): Drill {
  const L = LEVELS[level]
  const scaleTarget = (t: DrillTarget): DrillTarget => {
    if (t.metric.startsWith('skill_')) return { ...t, value: Math.round(Math.min(98, t.value * (1 + (L.targetStrictness - 1) * 0.6))) }
    const count = ['validLaps', 'consecutiveValid', 'totalLaps', 'lapsWithin1pct', 'lapsWithin2pct'].includes(t.metric)
    if (count) return { ...t, value: Math.max(1, Math.round(t.value * L.drillLapFactor)) }
    const v = t.op === '<=' ? t.value / L.targetStrictness : t.value * L.targetStrictness
    const nice = Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 100) / 100
    return { ...t, value: nice }
  }
  const targets = drill.targets.map(scaleTarget)
  const relabel = (t: DrillTarget, orig: DrillTarget) => (t.value === orig.value ? t : { ...t, label: t.label.replace(String(orig.value), String(t.value)) })
  return { ...drill, laps: Math.max(3, Math.round(drill.laps * L.drillLapFactor)), targets: targets.map((t, i) => relabel(t, drill.targets[i])) }
}
