import { useChallenges } from './challenges'
import { academyBonus } from '@shared/challenges'
// Derives everything the profile, dashboard and coach show about the driver: Driver Score,
// Apex Rating, Academy Score, attendance and stats. Pure computation over local data.
import { useMemo } from 'react'
import type { Session } from '@shared/types'
import { useApp } from './store'
import { reportFor, useAllSessions } from './useSession'
import { idealLap } from '@shared/sim/synth'
import { TRACKS } from '@shared/tracks'
import { computeAcademyScore, computeDriverScore, computeStats, attendanceNudge, DriverScore, AcademyScore, ProfileStats } from '@shared/profile/scores'
import { WeekAttendance, LEVELS, drivingByDay } from '@shared/profile/levels'
import { computeAchievements } from '@shared/programme/achievements'
import { SYSTEMS } from '@shared/mechanics/systems'
import { PROGRAMME } from '@shared/programme/curriculum'
import { realOnly } from '@shared/profile/provenance'

const refCache = new Map<string, number>()
export function referenceFor(s: Session): number | null {
  const id = s.trackId ?? TRACKS.find((t) => t.name === s.track)?.id
  if (!id || !TRACKS.some((t) => t.id === id)) return null
  if (!refCache.has(id)) refCache.set(id, idealLap(id).time)
  return refCache.get(id)!
}

export interface ProfileData {
  driver: DriverScore
  academy: AcademyScore
  stats: ProfileStats
  weeks: WeekAttendance[]
  nudge: ReturnType<typeof attendanceNudge>
  badges: string[]
  level: (typeof LEVELS)[keyof typeof LEVELS]
  sessions: Session[]
}

export function useProfileData(): ProfileData {
  const { sessions: allSummaries, progress, profile, settings } = useApp()
  // v1.4.8: statistics are computed from real recorded sessions only (simulated/demo records never count)
  const summaries = useMemo(() => realOnly(allSummaries), [allSummaries])
  const everything = useAllSessions()
  const all = useMemo(() => realOnly(everything), [everything])
  const chSt = useChallenges((s) => s.st)
  const key = all.map((s) => `${s.id}:${s.laps.length}`).join('|')
  return useMemo(() => {
    const inputs = all.map((s) => ({ session: s, report: reportFor(s), reference: referenceFor(s) }))
    const driver = computeDriverScore(inputs)
    const { stats, weeks } = computeStats(summaries, progress, profile.level)
    const academy = computeAcademyScore(progress, weeks, settings.programmeStart, new Date(), academyBonus(chSt))
    const drillsPassed = new Set(progress.drillResults.filter((d) => d.passed).map((d) => d.drillId)).size
    const monthsDone = PROGRAMME.filter((m) => m.weeks.every((w) => progress.completedLessons.includes(w.lesson.id))).map((m) => m.month)
    const badges = computeAchievements(all, drillsPassed, monthsDone, [...drivingByDay(summaries, progress).keys()])
    if (weeks.some((w) => w.met)) badges.push('week-target')
    if (stats.bestWeeklyStreak >= 4) badges.push('month-attendance')
    if (driver.rating >= 2000) badges.push('rating-2000')
    if (academy.score >= 60) badges.push('academy-60')
    const learned = progress.mechanicsLearned?.length ?? 0
    if (learned >= 5) badges.push('mechanic-5')
    if (learned >= SYSTEMS.length) badges.push('mechanic-all')
    return { driver, academy, stats, weeks, nudge: attendanceNudge(weeks, profile.level), badges, level: LEVELS[profile.level], sessions: all }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, summaries, progress, profile.level, settings.programmeStart, chSt.passes])
}
