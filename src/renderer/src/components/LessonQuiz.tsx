// Quick three-question check after each lesson. Questions come from the lesson's own key points;
// wrong options are key points from other lessons, so every answer is real course content.
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, HelpCircle, RotateCcw, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ALL_WEEKS, type Week } from '@shared/programme/curriculum'
import { mulberry32 } from '@shared/sim/rng'
import { useApp } from '../lib/store'
import { grantProgrammeCoins } from '../lib/programmeCoins'
import { say } from '../lib/voice'

function hash(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }

export function buildQuiz(week: Week) {
  const rnd = mulberry32(hash(week.id))
  const others = ALL_WEEKS.filter((w) => w.id !== week.id && Math.abs(ALL_WEEKS.indexOf(w) - ALL_WEEKS.indexOf(week)) > 1).flatMap((w) => w.lesson.keyPoints)
  return week.lesson.keyPoints.slice(0, 3).map((correct, qi) => {
    const pool = others.filter((o) => o !== correct)
    const opts = new Set<string>([correct])
    while (opts.size < 3 && pool.length) opts.add(pool[Math.floor(rnd() * pool.length)])
    const options = [...opts].sort(() => rnd() - 0.5)
    return { id: `${week.id}-q${qi + 1}`, prompt: qi === 0 ? `Which of these is a key point from “${week.title}”?` : qi === 1 ? 'And which one of these did the lesson teach?' : 'Last one — which belongs to this lesson?', options, correct }
  })
}

export function LessonQuiz({ week }: { week: Week }) {
  const { progress, saveProgress } = useApp()
  const quiz = useMemo(() => buildQuiz(week), [week])
  const [picked, setPicked] = useState<Record<string, string>>({})
  const answered = quiz.filter((q) => progress.quizzes?.[q.id] !== undefined || picked[q.id])
  const choose = (qid: string, opt: string, correct: string) => {
    if (picked[qid]) return
    setPicked((p) => ({ ...p, [qid]: opt }))
    const ok = opt === correct
    say(ok ? 'quiz.right' : 'quiz.wrong')
    saveProgress(grantProgrammeCoins({ ...progress, quizzes: { ...(progress.quizzes ?? {}), [qid]: ok } }))
  }
  const score = quiz.filter((q) => progress.quizzes?.[q.id]).length
  return (
    <div>
      <div className="spread" style={{ marginBottom: 10 }}>
        <div className="stat-label row" style={{ gap: 6 }}><HelpCircle size={13} /> Quick check · counts toward your Academy Score</div>
        {answered.length > 0 && <span className="row" style={{ gap: 8 }}><span className={`chip ${score === quiz.length ? 'green' : 'amber'}`}>{score}/{quiz.length}</span><button className="btn ghost sm" onClick={() => setPicked({})} data-narrate="Retry quiz"><RotateCcw size={12} /> Retry</button></span>}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 12 }}>
        {quiz.map((q, qi) => {
          const sel = picked[q.id]
          return (
            <motion.div key={q.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: qi * 0.08 }} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{q.prompt}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {q.options.map((o) => {
                  const isC = o === q.correct
                  const state = !sel ? '' : isC ? 'right' : o === sel ? 'wrong' : 'dim'
                  return (
                    <motion.button key={o} whileTap={{ scale: 0.98 }} onClick={() => choose(q.id, o, q.correct)} data-narrate={o}
                      style={{ textAlign: 'left', padding: '8px 10px', borderRadius: 9, fontSize: 12, cursor: sel ? 'default' : 'pointer', color: 'inherit', lineHeight: 1.35,
                        border: `1px solid ${state === 'right' ? 'rgba(53,242,154,0.5)' : state === 'wrong' ? 'rgba(255,45,85,0.5)' : 'var(--line-hi)'}`,
                        background: state === 'right' ? 'rgba(53,242,154,0.1)' : state === 'wrong' ? 'rgba(255,45,85,0.1)' : 'rgba(255,255,255,0.03)', opacity: state === 'dim' ? 0.5 : 1 }}>
                      <span className="row" style={{ gap: 7, alignItems: 'flex-start' }}>
                        <AnimatePresence>{state === 'right' && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><CheckCircle2 size={13} color="var(--green)" /></motion.span>}{state === 'wrong' && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><XCircle size={13} color="var(--accent)" /></motion.span>}</AnimatePresence>
                        {o}
                      </span>
                    </motion.button>
                  )
                })}
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
