import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, Check, CheckCircle2, Circle, Flag, Lock, Medal, Target, Volume2, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Bar, Card, CardHead, Page, PageHeader, rise, stagger, swap } from '../components/ui'
import { useApp } from '../lib/store'
import { grantProgrammeCoins } from '../lib/programmeCoins'
import { reportFor, useAllSessions } from '../lib/useSession'
import { relDate } from '../lib/format'
import { ALL_WEEKS, evaluateDrill, LICENCE_PATH, PROGRAMME, weekForDate, type Week } from '@shared/programme/curriculum'
import type { Session } from '@shared/types'
import { say, speak } from '../lib/voice'
import { scaleDrill, LEVELS } from '@shared/profile/levels'
import { VideoList, videosForWeek } from '../components/YouTube'
import { AcademyModuleCard, AcademyQuiz, GraduationPanel, ModuleExam, PreDriveChecklist } from '../components/academy/Academy'
import { markGraduation } from '@shared/programme/academy'
import { playSfxEvent } from '../lib/voiceover'
import { systemsForWeek } from '@shared/mechanics/systems'
import { GateTestCard } from '../components/challenges'
import { useChallenges } from '../lib/challenges'
import { unlockedMonth } from '@shared/challenges'

export function drillMetrics(s: Session) {
  const r = reportFor(s)
  const m: Record<string, number> = { ...r.metrics }
  for (const [k, v] of Object.entries(r.skills)) m[`skill_${k}`] = v
  return m
}

const fmtV = (v: number, unit?: string) => (isNaN(v) ? '—' : `${Math.abs(v) < 10 && !Number.isInteger(v) ? v.toFixed(2) : Math.round(v * 10) / 10}${unit ?? ''}`)

export default function Programme() {
  const { settings, progress, saveProgress, profile, openMechanics } = useApp()
  const all = useAllSessions()
  const chSt = useChallenges((s) => s.st)
  const openTo = unlockedMonth(chSt)
  const current = weekForDate(new Date(settings.programmeStart))
  // Phase 2 (B4): the coaching loop can ask for a particular drill week
  const focus = useApp((x) => x.academyFocus)
  const [month, setMonth] = useState(focus?.month ?? current.month)
  const [weekId, setWeekId] = useState(focus?.weekId ?? current.id)
  useEffect(() => {
    if (!focus) return
    setMonth(focus.month); setWeekId(focus.weekId)
    useApp.setState({ academyFocus: null })
    requestAnimationFrame(() => document.getElementById(`week-${focus.weekId}`)?.scrollIntoView({ block: 'start' }))
  }, [focus])
  const m = PROGRAMME[month - 1]
  const week = ALL_WEEKS.find((w) => w.id === weekId) ?? m.weeks[0]
  const curIdx = ALL_WEEKS.indexOf(current)
  const lessonsDone = new Set(progress.completedLessons)
  const drillsPassed = new Set(progress.drillResults.filter((d) => d.passed).map((d) => d.drillId))
  const sortedSessions = useMemo(() => [...all].sort((a, b) => b.date.localeCompare(a.date)), [all])
  const [evalId, setEvalId] = useState<string | null>(null)
  const evalSession = sortedSessions.find((s) => s.id === evalId) ?? sortedSessions[0]
  const drill = useMemo(() => scaleDrill(week.drill, profile.level), [week, profile.level])
  const evaluation = useMemo(() => (evalSession ? evaluateDrill(drill, drillMetrics(evalSession)) : null), [evalSession, drill])

  const toggleLesson = (w: Week) => {
    const set = new Set(progress.completedLessons)
    set.has(w.lesson.id) ? set.delete(w.lesson.id) : set.add(w.lesson.id)
    saveProgress(grantProgrammeCoins({ ...progress, completedLessons: [...set] }))
  }
  const recordDrill = () => {
    if (!evaluation || !evalSession) return
    const first = evaluation.results[0]
    saveProgress(grantProgrammeCoins(markGraduation({ ...progress, drillResults: [...progress.drillResults.filter((d) => !(d.drillId === week.drill.id && d.sessionId === evalSession.id)), {
      drillId: week.drill.id, sessionId: evalSession.id, date: new Date().toISOString(), passed: evaluation.passed, value: first?.value ?? 0, target: first?.target.value ?? 0,
      detail: evaluation.results.map((r) => `${r.target.label}: ${fmtV(r.value, r.target.unit)}`).join('; ')
    }] })))
    if (evaluation.passed) playSfxEvent('academy.drill')
    say(evaluation.passed ? 'drill.pass' : 'drill.fail', { drill: week.drill.title })
  }
  const overall = (lessonsDone.size + drillsPassed.size) / (ALL_WEEKS.length * 2)

  return (
    <Page>
      <PageHeader eyebrow="Zero to pro · 12 months · 48 weeks" title="The" accent="programme"
        subtitle="A structured path from your first lap to esports-ready. Each week: a short lesson, then a drill with telemetry targets the coach checks automatically. Lessons, videos and exams pay Apex coins into your career."
        right={<div style={{ width: 260 }}><div className="spread"><span className="stat-label">Overall</span><span className="mono">{Math.round(overall * 100)}%</span></div><div style={{ marginTop: 8 }}><Bar value={overall} height={8} /></div></div>} />

      <Card hover={false} style={{ padding: 16 }}>
        <div className="month-strip">
          {PROGRAMME.map((mm) => {
            const active = mm.month === month
            const done = mm.weeks.filter((w) => lessonsDone.has(w.lesson.id)).length / 4
            const isNow = mm.month === current.month
            return (
              <motion.button key={mm.month} onClick={() => { setMonth(mm.month); setWeekId(mm.weeks[0].id) }} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
                data-narrate={`Month ${mm.month}. ${mm.title}`}
                style={{ position: 'relative', border: `1px solid ${active ? mm.colour : 'var(--line)'}`, background: active ? `${mm.colour}22` : 'rgba(255,255,255,0.02)', borderRadius: 14, padding: '12px 10px', cursor: 'pointer', textAlign: 'left', overflow: 'hidden' }}>
                <div className="spread"><span className="mono" style={{ fontSize: 11, color: mm.colour }}>M{String(mm.month).padStart(2, '0')}</span>{isNow && <span className="dot pulse" style={{ color: mm.colour }} />}{(mm.month > current.month + 1 || mm.month > openTo) && <Lock size={11} className="dim" />}</div>
                <div style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 14, textTransform: 'uppercase', marginTop: 6, lineHeight: 1.05, minHeight: 30 }}>{mm.title}</div>
                <div style={{ height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.08)', marginTop: 8 }}><motion.div initial={{ width: 0 }} animate={{ width: `${done * 100}%` }} transition={{ duration: 0.9, delay: mm.month * 0.04 }} style={{ height: '100%', borderRadius: 3, background: mm.colour }} /></div>
              </motion.button>
            )
          })}
        </div>
      </Card>

      <AnimatePresence mode="wait">
        <motion.div key={month} variants={swap} initial="hidden" animate="show" exit="exit">
          {m.month > openTo && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="row" style={{ gap: 10, marginTop: 18, padding: '12px 16px', borderRadius: 14, border: '1px solid rgba(167,139,250,0.4)', background: 'rgba(167,139,250,0.08)', fontSize: 13 }}>
              <Lock size={16} color="#a78bfa" /> <span><b>Month {m.month} is locked.</b> Pass the Month {m.month - 1} test to open it — you can still preview the lessons below.</span>
            </motion.div>
          )}
          <div className="grid" style={{ gridTemplateColumns: '330px 1fr', marginTop: 18, alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <Card glow={`${m.colour}22`} style={{ background: `linear-gradient(150deg, ${m.colour}26, rgba(18,21,30,0.6) 60%)` }}>
                <div className="stat-label" style={{ color: m.colour }}>Month {m.month}</div>
                <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: 32, textTransform: 'uppercase', lineHeight: 1, marginTop: 6 }}>{m.title}</div>
                <p className="muted" style={{ lineHeight: 1.6, fontSize: 13 }}>{m.theme}</p>
                <div className="row" style={{ gap: 8, alignItems: 'flex-start', fontSize: 12.5 }}><Target size={14} color={m.colour} style={{ marginTop: 2, flex: 'none' }} /><span><b>Goal:</b> {m.goal}</span></div>
                <div className="row" style={{ gap: 8, alignItems: 'flex-start', fontSize: 12.5, marginTop: 8 }}><Flag size={14} color={m.colour} style={{ marginTop: 2, flex: 'none' }} /><span><b>Milestone:</b> {m.milestone}</span></div>
              </Card>
              <Card hover={false}><AcademyModuleCard month={m.month} /></Card>
              <GateTestCard month={m.month} />
              <Card hover={false}><ModuleExam key={m.month} month={m.month} /></Card>
              <Card hover={false} style={{ padding: 10 }}>
                {m.weeks.map((w) => {
                  const active = w.id === week.id
                  const idx = ALL_WEEKS.indexOf(w)
                  return (
                    <button key={w.id} onClick={() => setWeekId(w.id)} data-narrate={`Week ${w.week}. ${w.title}`}
                      style={{ position: 'relative', width: '100%', border: 0, background: 'none', textAlign: 'left', padding: '12px 12px', borderRadius: 12, cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center', zIndex: 0 }}>
                      {active && <motion.span layoutId="week-sel" style={{ position: 'absolute', inset: 0, borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid var(--line-hi)', zIndex: -1 }} />}
                      {lessonsDone.has(w.lesson.id) && drillsPassed.has(w.drill.id) ? <CheckCircle2 size={20} color="var(--green)" /> : lessonsDone.has(w.lesson.id) ? <CheckCircle2 size={20} color={m.colour} /> : <Circle size={20} className="dim" />}
                      <div style={{ flex: 1 }}>
                        <div className="stat-label" style={{ fontSize: 9.5 }}>Week {w.week}{idx === curIdx ? ' · now' : ''}</div>
                        <div style={{ fontWeight: 600, fontSize: 13.5, marginTop: 2 }}>{w.title}</div>
                      </div>
                    </button>
                  )
                })}
              </Card>
              <Card>
                <CardHead icon={<Medal size={16} />} title="Licence path" />
                {LICENCE_PATH.map((l) => (
                  <div key={l.month} className="row" style={{ gap: 12, padding: '6px 0', opacity: l.month <= current.month ? 1 : 0.55 }}>
                    <span className="mono" style={{ width: 34, fontSize: 11, color: 'var(--text-3)' }}>M{l.month}</span>
                    <span className={`chip ${l.month <= current.month ? 'green' : ''}`} style={{ width: 92, justifyContent: 'center' }}>{l.licence}</span>
                    <span className="mono" style={{ fontSize: 11.5 }}>{l.irating}</span>
                    <span className="dim" style={{ fontSize: 11, flex: 1 }}>iR</span>
                  </div>
                ))}
              </Card>
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={week.id} id={`week-${week.id}`} variants={stagger} initial="hidden" animate="show" exit={{ opacity: 0 }} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <Card hover={false}>
                  <div className="spread">
                    <div>
                      <div className="eyebrow"><BookOpen size={13} /> Lesson · {week.lesson.minutes} min read</div>
                      <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: 36, textTransform: 'uppercase', marginTop: 8, lineHeight: 1 }}>{week.title}</div>
                      <div className="muted" style={{ marginTop: 6 }}>{week.focus}</div>
                    </div>
                    <div className="row">
                      <button className="btn" onClick={() => speak(`${week.title}. ${week.lesson.body.join(' ')}`, { priority: 'coach' })} data-narrate="Listen to lesson"><Volume2 size={16} /> Listen</button>
                      <button className={`btn ${lessonsDone.has(week.lesson.id) ? '' : 'primary'}`} onClick={() => toggleLesson(week)} data-narrate="Mark lesson complete">
                        <Check size={16} /> {lessonsDone.has(week.lesson.id) ? 'Completed' : 'Mark complete'}
                      </button>
                    </div>
                  </div>
                  <div className="glow-line" />
                  <div className="grid" style={{ gridTemplateColumns: '1.5fr 1fr', gap: 28 }}>
                    <div className="prose">{week.lesson.body.map((p, i) => <motion.p key={i} variants={rise}>{p}</motion.p>)}</div>
                    <div>
                      <div className="card-title" style={{ marginBottom: 10 }}>Key points</div>
                      {week.lesson.keyPoints.map((k, i) => (
                        <motion.div key={k} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.06 }} className="row" style={{ gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
                          <span style={{ width: 20, height: 20, borderRadius: 6, background: `${m.colour}33`, color: m.colour, display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, flex: 'none' }}>{i + 1}</span>{k}
                        </motion.div>
                      ))}
                    </div>
                  </div>
                  {systemsForWeek(week.id).length > 0 && (
                    <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                      <span className="stat-label">Car Mechanics deep-dives</span>
                      {systemsForWeek(week.id).map((s) => <motion.button key={s.id} className="chip cyan" whileHover={{ y: -2 }} style={{ cursor: 'pointer' }} onClick={() => openMechanics(s.id)} data-narrate={`Explainer: ${s.name}`}>{s.name}</motion.button>)}
                    </div>
                  )}
                  {videosForWeek(week.title).length > 0 && <><div className="glow-line" /><VideoList videos={videosForWeek(week.title)} title="Watch · hand-picked for this lesson" /></>}
                  <div className="glow-line" />
                  <AcademyQuiz key={week.id} week={week} />
                </Card>

                <Card hover={false} glow="rgba(53,242,154,0.08)">
                  <CardHead icon={<Target size={16} />} title={`Drill · ${week.drill.title}`} right={<span className="row" style={{ gap: 6 }}><span className="chip" style={{ color: LEVELS[profile.level].colour, borderColor: LEVELS[profile.level].colour }}>Scaled · {LEVELS[profile.level].name}</span>{drillsPassed.has(week.drill.id) ? <span className="chip green"><CheckCircle2 size={12} /> Passed</span> : <span className="chip">{drill.laps} laps</span>}</span>} />
                  <p className="muted" style={{ lineHeight: 1.6, marginTop: 0 }}>{week.drill.brief}</p>
                  <PreDriveChecklist week={week} />
                  <div className="spread" style={{ marginBottom: 12 }}>
                    <span className="stat-label">Auto-check against session</span>
                    <select className="input" style={{ width: 300 }} value={evalSession?.id ?? ''} onChange={(e) => setEvalId(e.target.value)}>
                      {sortedSessions.map((s) => <option key={s.id} value={s.id}>{s.track} · {relDate(s.date)} · {s.laps.length} laps</option>)}
                    </select>
                  </div>
                  {evaluation && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {evaluation.results.map((res, i) => {
                        const ratio = isNaN(res.value) ? 0 : res.target.op === '>=' ? res.value / (res.target.value || 1) : (res.target.value || 1) / Math.max(1e-6, res.value)
                        return (
                          <motion.div key={res.target.metric} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
                            style={{ padding: 14, borderRadius: 14, border: `1px solid ${res.passed ? 'rgba(53,242,154,0.3)' : 'var(--line)'}`, background: res.passed ? 'rgba(53,242,154,0.05)' : 'rgba(255,255,255,0.02)' }}>
                            <div className="spread">
                              <span className="row" style={{ gap: 10 }}>{res.passed ? <CheckCircle2 size={18} color="var(--green)" /> : <XCircle size={18} color="var(--accent)" />}<span style={{ fontWeight: 600 }}>{res.target.label}</span></span>
                              <span className="mono"><span className={res.passed ? 'up' : 'down'}>{fmtV(res.value, res.target.unit)}</span><span className="dim"> / {res.target.op} {fmtV(res.target.value, res.target.unit)}</span></span>
                            </div>
                            <div style={{ marginTop: 10 }}><Bar value={Math.min(1, ratio)} color={res.passed ? 'linear-gradient(90deg,#35f29a,#22d3ee)' : 'var(--grad)'} delay={0.2 + i * 0.08} /></div>
                          </motion.div>
                        )
                      })}
                      <div className="spread" style={{ marginTop: 6 }}>
                        <span className={evaluation.passed ? 'up' : 'muted'} style={{ fontWeight: 600 }}>{evaluation.passed ? 'All targets met — drill passed!' : `${evaluation.results.filter((x) => x.passed).length}/${evaluation.results.length} targets met`}</span>
                        <button className="btn primary sm" onClick={recordDrill} data-narrate="Record drill result">Record result</button>
                      </div>
                    </div>
                  )}
                  {!sortedSessions.length && <div className="empty">Drive this drill, then it's checked here automatically.</div>}
                </Card>
                {m.month === 12 && <Card hover={false}><GraduationPanel /></Card>}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>
    </Page>
  )
}
