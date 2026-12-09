import type { Session } from '../types'
import { bestLap, validLaps } from '../analysis/laps'

export interface Achievement { id: string; title: string; description: string; icon: string; tier: 'bronze' | 'silver' | 'gold' }
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-session', title: 'Lights Out', description: 'Complete your first session', icon: 'Flag', tier: 'bronze' },
  { id: 'ten-clean', title: 'Clean Sheet', description: '10 consecutive clean laps', icon: 'ShieldCheck', tier: 'bronze' },
  { id: 'hundred-laps', title: 'Centurion', description: '100 laps recorded', icon: 'Repeat', tier: 'silver' },
  { id: 'five-hundred-laps', title: 'Mileage Monster', description: '500 laps recorded', icon: 'Gauge', tier: 'gold' },
  { id: 'streak-3', title: 'On a Roll', description: 'Practise 3 days in a row', icon: 'Flame', tier: 'bronze' },
  { id: 'streak-7', title: 'Week of Speed', description: 'Practise 7 days in a row', icon: 'Flame', tier: 'silver' },
  { id: 'two-tracks', title: 'Globetrotter', description: 'Drive two different tracks', icon: 'Map', tier: 'bronze' },
  { id: 'consistency-80', title: 'Metronome', description: 'Consistency score of 80+ in a session', icon: 'Timer', tier: 'silver' },
  { id: 'consistency-90', title: 'Swiss Watch', description: 'Consistency score of 90+ in a session', icon: 'Timer', tier: 'gold' },
  { id: 'pb-improve-1s', title: 'Second Saver', description: 'Improve a track PB by 1 second', icon: 'TrendingDown', tier: 'silver' },
  { id: 'drill-first', title: 'Drill Sergeant', description: 'Pass your first drill', icon: 'Target', tier: 'bronze' },
  { id: 'drill-ten', title: 'Drill Master', description: 'Pass 10 drills', icon: 'Target', tier: 'gold' },
  { id: 'month-1', title: 'Foundations Laid', description: 'Complete Month 1 of the programme', icon: 'GraduationCap', tier: 'silver' },
  { id: 'live-session', title: 'Plugged In', description: 'Record a session from a real sim', icon: 'Plug', tier: 'bronze' },
  { id: 'week-target', title: 'Clocked In', description: 'Hit your weekly attendance target', icon: 'CalendarCheck', tier: 'bronze' },
  { id: 'month-attendance', title: 'Committed', description: 'Hit your weekly target 4 weeks running', icon: 'CalendarCheck', tier: 'gold' },
  { id: 'rating-2000', title: 'National Level', description: 'Reach an Apex Rating of 2000', icon: 'Zap', tier: 'gold' },
  { id: 'mechanic-5', title: 'Spanner in Hand', description: 'Learn 5 Car Mechanics explainers', icon: 'Wrench', tier: 'bronze' },
  { id: 'mechanic-all', title: 'Race Engineer', description: 'Learn every Car Mechanics explainer', icon: 'Wrench', tier: 'gold' },
  { id: 'academy-60', title: 'Top of the Class', description: 'Academy Score of 60+', icon: 'GraduationCap', tier: 'silver' }
]

export function practiceStreak(sessions: { date: string }[], now = new Date()): number {
  const days = new Set(sessions.map((s) => new Date(s.date).toDateString()))
  let streak = 0
  const d = new Date(now)
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1)
  while (days.has(d.toDateString())) { streak++; d.setDate(d.getDate() - 1) }
  return streak
}

export function longestStreak(sessions: { date: string }[]): number {
  const days = Array.from(new Set(sessions.map((s) => new Date(new Date(s.date).toDateString()).getTime()))).sort((a, b) => a - b)
  let best = 0, run = 0, prev = -Infinity
  for (const d of days) { run = d - prev <= 86400000 * 1.5 ? run + 1 : 1; best = Math.max(best, run); prev = d }
  return best
}

export function computeAchievements(sessions: Session[], drillsPassed: number, monthsDone: number[], drivingDays?: string[]): string[] {
  const got = new Set<string>()
  if (sessions.length) got.add('first-session')
  const laps = sessions.reduce((a, s) => a + s.laps.length, 0)
  if (laps >= 100) got.add('hundred-laps')
  if (laps >= 500) got.add('five-hundred-laps')
  for (const s of sessions) {
    let run = 0
    for (const l of s.laps) { run = l.valid ? run + 1 : 0; if (run >= 10) got.add('ten-clean') }
    const v = validLaps(s).map((l) => l.time)
    if (v.length >= 3) {
      const m = v.reduce((a, b) => a + b, 0) / v.length
      const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1))
      const c = 100 - ((sd / m) * 100 - 0.2) * 45
      if (c >= 80) got.add('consistency-80')
      if (c >= 90) got.add('consistency-90')
    }
    if (s.sim !== 'demo') got.add('live-session')
  }
  if (new Set(sessions.map((s) => s.track)).size >= 2) got.add('two-tracks')
  // streaks count days with a sim connected and driving only (demo never counts)
  const real = sessions.filter((s) => !s.demo && s.sim !== 'demo')
  const bestStreak = drivingDays ? longestStreak(drivingDays.map((d) => ({ date: `${d}T12:00:00` }))) : longestStreak(real)
  if (bestStreak >= 3) got.add('streak-3')
  if (bestStreak >= 7) got.add('streak-7')
  const byTrack = new Map<string, number[]>()
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    const b = bestLap(s)
    if (!b) continue
    const arr = byTrack.get(s.track) ?? []
    arr.push(b.time); byTrack.set(s.track, arr)
  }
  for (const arr of byTrack.values()) if (arr.length > 1 && arr[0] - Math.min(...arr) >= 1) got.add('pb-improve-1s')
  if (drillsPassed >= 1) got.add('drill-first')
  if (drillsPassed >= 10) got.add('drill-ten')
  if (monthsDone.includes(1)) got.add('month-1')
  return [...got]
}
