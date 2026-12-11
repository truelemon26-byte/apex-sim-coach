// v1.4.8 data provenance. Apex Sim Coach shows only what was recorded from a sim (or imported from the user's own .ibt files).
// Up to 1.4.7 a first run seeded eleven simulated practice sessions (Brands Hatch Indy / Monza), a programme start 44 days in the
// past, six completed lessons, three goals and a four-item plan "so every screen is alive". That made the Dashboard show lap times,
// ratings, streaks and "15% of the way to pro" the driver never earned. This module holds the pure rules that (a) recognise exactly
// those seeded records and (b) keep simulated records out of every statistic. No Electron / fs here, so it is unit-tested.
import type { Goal, PlanItem, Progress, Session, SessionSummary, Settings } from '../types'

export const SEED_SESSION_ID = /^demo_(\d+)_(brands-indy|monza)$/
export const SEED_PROGRAMME_OFFSET_DAYS = 44
export const SEED_LESSONS = ['m1w1-lesson', 'm1w2-lesson', 'm1w3-lesson', 'm1w4-lesson', 'm2w1-lesson', 'm2w2-lesson']
export const SEED_GOALS: Pick<Goal, 'id' | 'title' | 'kind' | 'target'>[] = [
  { id: 'g1', title: 'Brands Hatch Indy under 49.5 s', kind: 'laptime', target: '49.5' },
  { id: 'g2', title: 'Earn iRacing D licence', kind: 'licence', target: 'D' },
  { id: 'g3', title: '10 clean laps in a row', kind: 'consistency', target: '10' }
]
export const SEED_PLAN: Pick<PlanItem, 'id' | 'title' | 'minutes'>[] = [
  { id: 'p1', title: 'Warm-up + exit-focus drill', minutes: 30 },
  { id: 'p2', title: 'Combination corners (Monza)', minutes: 40 },
  { id: 'p3', title: 'Data review with coach', minutes: 20 },
  { id: 'p4', title: 'Five within 1% milestone', minutes: 45 }
]

/** A simulated record (built-in physics models, never telemetry). */
export const isDemoRecord = (s: { demo?: boolean; sim?: string }) => !!s.demo || s.sim === 'demo'
/** Only records that came from a real sim / import. */
export const realOnly = <T extends { demo?: boolean; sim?: string }>(list: T[]): T[] => list.filter((s) => !isDemoRecord(s))
/** Id + flags of a record written by the old first-run seeding (the laps are then proven against the generator in storage). */
export const looksSeeded = (s: Pick<SessionSummary, 'id' | 'sim' | 'demo'>) => SEED_SESSION_ID.test(s.id) && s.sim === 'demo' && s.demo === true

/** Fixture / demo content is only allowed when explicitly switched on (dev or screenshot runs), never in a normal install. */
export function fixtureDataAllowed(env: Record<string, string | undefined>): boolean {
  return env.APEX_SEED_DEMO === '1' || env.APEX_SCREENSHOT === '1'
}

/** True when `programmeStart` is the date the old seeding wrote: the moment of seeding minus 44 days (± 10 minutes). */
export function programmeStartWasSeeded(programmeStart: string, seededAtIso: string | null | undefined): boolean {
  if (!seededAtIso) return false
  const seeded = new Date(seededAtIso).getTime(), start = new Date(programmeStart).getTime()
  if (!Number.isFinite(seeded) || !Number.isFinite(start)) return false
  return Math.abs(seeded - SEED_PROGRAMME_OFFSET_DAYS * 86400000 - start) <= 10 * 60000
}

export interface ProgressCleanup { progress: Progress; removed: { goals: string[]; plan: string[]; lessons: string[]; achievements: number }; kept: string[] }
/**
 * Removes only what the seeding wrote, matched field for field (id + title + kind/target or minutes). A goal or plan item the user
 * edited no longer matches and stays. The six seeded lessons are removed only when the completed list is exactly the seeded list
 * (any other list could contain lessons he really did). `achievements` is a cache of badges computed from sessions, so it is
 * cleared and recomputed from real data.
 */
export function cleanSeededProgress(p: Progress): ProgressCleanup {
  const removed: ProgressCleanup['removed'] = { goals: [], plan: [], lessons: [], achievements: p.achievements?.length ?? 0 }
  const kept: string[] = []
  const goals = (p.goals ?? []).filter((g) => {
    const seed = SEED_GOALS.find((x) => x.id === g.id)
    if (seed && g.title === seed.title && g.kind === seed.kind && g.target === seed.target) { removed.goals.push(g.id); return false }
    return true
  })
  const plan = (p.plan ?? []).filter((i) => {
    const seed = SEED_PLAN.find((x) => x.id === i.id)
    if (seed && i.title === seed.title && i.minutes === seed.minutes) { removed.plan.push(i.id); return false }
    return true
  })
  let completedLessons = p.completedLessons ?? []
  const sameAsSeed = completedLessons.length === SEED_LESSONS.length && SEED_LESSONS.every((l) => completedLessons.includes(l))
  if (sameAsSeed) { removed.lessons = [...completedLessons]; completedLessons = [] }
  else if (SEED_LESSONS.some((l) => completedLessons.includes(l))) kept.push(`completedLessons (${completedLessons.length}) differs from the seeded list, so it could include real work and was left alone`)
  return { progress: { ...p, goals, plan, completedLessons, achievements: [] }, removed, kept }
}

/** Seeded Settings.programmeStart -> the day of the earliest real activity, else `fallbackIso` (now). */
export function cleanSeededProgrammeStart(settings: Settings, seededAtIso: string | null | undefined, realDates: string[], fallbackIso: string): { settings: Settings; changed: boolean } {
  if (!programmeStartWasSeeded(settings.programmeStart, seededAtIso)) return { settings, changed: false }
  const first = [...realDates].sort()[0]
  return { settings: { ...settings, programmeStart: first ?? fallbackIso }, changed: true }
}

export const hasRealLaps = (sessions: Pick<SessionSummary, 'lapCount' | 'demo' | 'sim'>[]) => realOnly(sessions).some((s) => s.lapCount > 0)

/** The programme calendar only moves once there is real activity; with none it reads Week 1 and 0%. */
export function programmeFraction(weekIdx: number, totalWeeks: number, hasActivity: boolean): number {
  return hasActivity ? Math.min(1, (weekIdx + 1) / totalWeeks) : 0
}

export type SessionLike = Pick<Session, 'id' | 'sim'> & { demo?: boolean }
