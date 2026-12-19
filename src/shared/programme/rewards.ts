// Apex coins for the 12-month programme. Generous on purpose: a month of study
// should buy a real car in career mode, so the lessons are worth doing.
import { ALL_WEEKS, PROGRAMME } from './curriculum'
import { academyOf, weekQuizIds } from './academy'
import type { Progress } from '../types'

export const PROGRAMME_COINS = {
  lesson: 800,
  video: 400,
  exam: 1500,
  drill: 1200,
  month: 5000,
  /** v1.5.36 Academy module exam passed */
  moduleExam: 2500
} as const

export interface ProgrammeReward { id: string; amount: number; label: string }

/** Every reward the current progress has earned. Ids are stable so each pays once. */
export function programmeRewards(p: Progress, watched: string[] = []): ProgrammeReward[] {
  const out: ProgrammeReward[] = []
  const lessons = new Set(p.completedLessons)
  const passed = new Set(p.drillResults.filter((d) => d.passed).map((d) => d.drillId))
  for (const w of ALL_WEEKS) {
    if (lessons.has(w.lesson.id)) out.push({ id: `lesson:${w.lesson.id}`, amount: PROGRAMME_COINS.lesson, label: `Lesson complete: ${w.title}` })
    if (passed.has(w.drill.id)) out.push({ id: `drill:${w.drill.id}`, amount: PROGRAMME_COINS.drill, label: `Drill passed: ${w.drill.title}` })
    const quizIds = weekQuizIds(w) // v1.5.36: the week's authored Academy questions
    if (quizIds.every((id) => p.quizzes?.[id])) out.push({ id: `exam:${w.lesson.id}`, amount: PROGRAMME_COINS.exam, label: `Exam passed: ${w.title}` })
  }
  for (const [month, e] of Object.entries(academyOf(p).exams)) if (e.passed) out.push({ id: `academy-exam:${month}`, amount: PROGRAMME_COINS.moduleExam, label: `Module exam passed: ${PROGRAMME[Number(month) - 1]?.title ?? 'Month ' + month}` })
  for (const id of watched) out.push({ id: `video:${id}`, amount: PROGRAMME_COINS.video, label: 'Video watched' })
  for (const m of PROGRAMME) {
    const done = m.weeks.every((w) => lessons.has(w.lesson.id) && passed.has(w.drill.id))
    if (done) out.push({ id: `month:${m.month}`, amount: PROGRAMME_COINS.month, label: `Month ${m.month} complete: ${m.title}` })
  }
  return out
}
