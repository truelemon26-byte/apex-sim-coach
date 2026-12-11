import { AnimatePresence, motion } from 'framer-motion'
import { CalendarCheck, CalendarDays, Check, Flag, Flame, Gauge, GraduationCap, Map as MapIcon, Plug, Plus, Repeat, ShieldCheck, Target, Timer, Trash2, TrendingDown, Trophy, Zap, Wrench } from 'lucide-react'
import { useProfileData } from '../lib/profileData'
import { useEffect, useMemo, useState } from 'react'
import { Card, CardHead, Page, PageHeader, Ring, stagger } from '../components/ui'
import { useApp } from '../lib/store'
import { useAllSessions } from '../lib/useSession'
import { ACHIEVEMENTS, computeAchievements } from '@shared/programme/achievements'
import { dailyStreak } from '@shared/profile/levels'
import { ALL_WEEKS, PROGRAMME } from '@shared/programme/curriculum'
import { formatLapTime } from '../lib/format'
import type { Goal, PlanItem } from '@shared/types'
import { uid } from '@shared/sim/rng'

export const ICONS: Record<string, typeof Flag> = { Flag, ShieldCheck, Repeat, Gauge, Flame, Map: MapIcon, Timer, TrendingDown, Target, GraduationCap, Plug, CalendarCheck, Zap, Wrench }
const TIER = { bronze: '#d08b4f', silver: '#cfd6e4', gold: '#ffc83d' }
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Goals() {
  const { progress, saveProgress, sessions } = useApp()
  const all = useAllSessions()
  const drillsPassed = new Set(progress.drillResults.filter((d) => d.passed).map((d) => d.drillId)).size
  const drivingStreak = dailyStreak(sessions, progress) // days with a sim connected and driving
  const monthsDone = PROGRAMME.filter((m) => m.weeks.every((w) => progress.completedLessons.includes(w.lesson.id))).map((m) => m.month)
  const pd = useProfileData()
  const earned = useMemo(() => new Set(pd.badges), [pd.badges]) // v1.4.8: always derived from real data, never from a stored cache
  useEffect(() => { if (earned.size !== progress.achievements.length) saveProgress({ ...progress, achievements: [...earned] }) }, [earned.size])
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<Goal['kind']>('laptime')
  const [target, setTarget] = useState('')
  const [planDay, setPlanDay] = useState<number | null>(null)
  const [planTitle, setPlanTitle] = useState('')

  const goalProgress = (g: Goal) => {
    if (g.done) return 1
    if (g.kind === 'laptime') {
      const tr = g.title.toLowerCase()
      const ss = sessions.filter((s) => tr.includes(s.track.toLowerCase()) && s.bestLap)
      const t = Number(g.target)
      if (!ss.length || !t) return 0
      const first = ss[ss.length - 1].bestLap!, best = Math.min(...ss.map((s) => s.bestLap!))
      return best <= t ? 1 : Math.max(0, Math.min(0.99, (first - best) / Math.max(0.01, first - t)))
    }
    return 0
  }
  const addGoal = () => {
    if (!title.trim()) return
    saveProgress({ ...progress, goals: [...progress.goals, { id: uid(), title, kind, target, done: false, created: new Date().toISOString() }] })
    setTitle(''); setTarget('')
  }
  const toggleGoal = (id: string) => saveProgress({ ...progress, goals: progress.goals.map((g) => (g.id === id ? { ...g, done: !g.done } : g)) })
  const removeGoal = (id: string) => saveProgress({ ...progress, goals: progress.goals.filter((g) => g.id !== id) })
  const togglePlan = (id: string) => saveProgress({ ...progress, plan: progress.plan.map((p) => (p.id === id ? { ...p, done: !p.done } : p)) })
  const removePlan = (id: string) => saveProgress({ ...progress, plan: progress.plan.filter((p) => p.id !== id) })
  const addPlan = (day: number) => {
    if (!planTitle.trim()) return
    const item: PlanItem = { id: uid(), day, title: planTitle, minutes: 30 }
    saveProgress({ ...progress, plan: [...progress.plan, item] }); setPlanTitle(''); setPlanDay(null)
  }
  const planMinutes = progress.plan.reduce((a, p) => a + p.minutes, 0)
  const planDone = progress.plan.filter((p) => p.done).reduce((a, p) => a + p.minutes, 0)
  const today = (new Date().getDay() + 6) % 7

  return (
    <Page>
      <PageHeader eyebrow="Goals · planner · achievements" title="Plan the" accent="season" subtitle="Set targets, plan the week's practice and collect achievements along the way." />

      <motion.div className="grid" style={{ gridTemplateColumns: '1.3fr 1fr' }} variants={stagger}>
        <Card hover={false}>
          <CardHead icon={<Target size={16} />} title="Goals" right={<span className="chip">{progress.goals.filter((g) => g.done).length}/{progress.goals.length} done</span>} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <AnimatePresence>
              {progress.goals.map((g) => {
                const p = goalProgress(g)
                return (
                  <motion.div key={g.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                    className="row" style={{ gap: 14, padding: 14, borderRadius: 14, border: '1px solid var(--line)', background: g.done ? 'rgba(53,242,154,0.05)' : 'rgba(255,255,255,0.02)' }}>
                    <Ring value={p} size={50} stroke={5} color={g.done ? 'url(#ringGreen)' : 'url(#ringGrad)'}><span className="mono" style={{ fontSize: 11 }}>{Math.round(p * 100)}%</span></Ring>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, textDecoration: g.done ? 'line-through' : 'none', opacity: g.done ? 0.6 : 1 }}>{g.title}</div>
                      <div className="row" style={{ gap: 6, marginTop: 6 }}>
                        <span className="chip">{g.kind}</span>
                        {g.target && <span className="chip mono">target {g.kind === 'laptime' ? formatLapTime(Number(g.target)) : g.target}</span>}
                        {g.due && <span className="chip"><CalendarDays size={11} /> {new Date(g.due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>}
                      </div>
                    </div>
                    <button className={`btn sm ${g.done ? '' : 'primary'}`} onClick={() => toggleGoal(g.id)} data-narrate={g.done ? 'Reopen goal' : 'Complete goal'}><Check size={14} /></button>
                    <button className="btn sm ghost" onClick={() => removeGoal(g.id)} data-narrate="Delete goal"><Trash2 size={14} /></button>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <input className="input" placeholder="New goal, e.g. Monza under 1:50" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addGoal()} />
            <select className="input" style={{ width: 150 }} value={kind} onChange={(e) => setKind(e.target.value as Goal['kind'])}>
              {['laptime', 'consistency', 'licence', 'irating', 'custom'].map((k) => <option key={k}>{k}</option>)}
            </select>
            <input className="input" style={{ width: 110 }} placeholder="Target" value={target} onChange={(e) => setTarget(e.target.value)} />
            <button className="btn primary" onClick={addGoal} data-narrate="Add goal"><Plus size={16} /></button>
          </div>
        </Card>
        <Card>
          <CardHead icon={<Flame size={16} />} title="Streaks & stats" />
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {[['Current streak', `${drivingStreak.current} days`], ['Longest streak', `${drivingStreak.best} days`], ['Lessons done', `${progress.completedLessons.length}/${ALL_WEEKS.length}`], ['Drills passed', `${drillsPassed}`], ['Laps', `${sessions.reduce((a, s) => a + s.lapCount, 0)}`], ['Achievements', `${earned.size}/${ACHIEVEMENTS.length}`]].map(([l, v]) => (
              <div key={l} style={{ padding: 14, borderRadius: 14, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
                <div className="stat-label">{l}</div>
                <div style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 26, marginTop: 6 }}>{v}</div>
              </div>
            ))}
          </div>
        </Card>
      </motion.div>

      <Card hover={false} style={{ marginTop: 18 }}>
        <CardHead icon={<CalendarDays size={16} />} title="This week's practice plan" right={<span className="chip">{planDone}/{planMinutes} min done</span>} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10 }}>
          {DAYS.map((d, i) => (
            <div key={d} style={{ minHeight: 170, borderRadius: 14, padding: 10, border: `1px solid ${i === today ? 'rgba(255,45,85,0.4)' : 'var(--line)'}`, background: i === today ? 'rgba(255,45,85,0.05)' : 'rgba(255,255,255,0.015)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="spread"><span className="stat-label" style={{ color: i === today ? 'var(--accent)' : undefined }}>{d}{i === today ? ' · today' : ''}</span>
                <button className="btn ghost sm" style={{ padding: 4 }} onClick={() => setPlanDay(planDay === i ? null : i)} data-narrate={`Add to ${d}`}><Plus size={13} /></button></div>
              <AnimatePresence>
                {progress.plan.filter((p) => p.day === i).map((p) => (
                  <motion.div key={p.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                    onClick={() => togglePlan(p.id)} onContextMenu={(e) => { e.preventDefault(); removePlan(p.id) }} title="Click to tick off · right-click to remove"
                    style={{ padding: 10, borderRadius: 10, cursor: 'pointer', background: p.done ? 'rgba(53,242,154,0.1)' : 'rgba(255,255,255,0.05)', border: `1px solid ${p.done ? 'rgba(53,242,154,0.3)' : 'var(--line)'}` }}>
                    <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35, textDecoration: p.done ? 'line-through' : 'none' }}>{p.title}</div>
                    <div className="row" style={{ gap: 6, marginTop: 6 }}><span className="mono dim" style={{ fontSize: 10.5 }}>{p.minutes} min</span>{p.drillId && <span className="chip violet" style={{ padding: '1px 6px', fontSize: 9.5 }}>drill</span>}{p.done && <Check size={12} color="var(--green)" />}</div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {planDay === i && (
                <input autoFocus className="input" style={{ fontSize: 12, padding: 8 }} placeholder="Session…" value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addPlan(i); if (e.key === 'Escape') setPlanDay(null) }} />
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card hover={false} style={{ marginTop: 18 }}>
        <CardHead icon={<Trophy size={16} />} title="Achievements" right={<span className="chip amber">{earned.size} unlocked</span>} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: 12 }}>
          {ACHIEVEMENTS.map((a, i) => {
            const Icon = ICONS[a.icon] ?? Trophy
            const got = earned.has(a.id)
            const col = TIER[a.tier]
            return (
              <motion.div key={a.id} initial={{ opacity: 0, y: 14, rotateX: -30 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ delay: 0.1 + i * 0.04 }} whileHover={{ y: -4, scale: 1.03 }}
                data-narrate={`${a.title}. ${a.description}. ${got ? 'Unlocked' : 'Locked'}`}
                style={{ padding: 14, borderRadius: 16, textAlign: 'center', border: `1px solid ${got ? `${col}66` : 'var(--line)'}`, background: got ? `radial-gradient(circle at 50% 0%, ${col}26, rgba(255,255,255,0.02) 70%)` : 'rgba(255,255,255,0.015)', opacity: got ? 1 : 0.45, filter: got ? 'none' : 'grayscale(1)' }}>
                <div style={{ width: 46, height: 46, borderRadius: 14, margin: '0 auto', display: 'grid', placeItems: 'center', background: got ? `${col}22` : 'rgba(255,255,255,0.05)', boxShadow: got ? `0 0 24px ${col}55` : 'none' }}><Icon size={22} color={got ? col : 'var(--text-3)'} /></div>
                <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 10 }}>{a.title}</div>
                <div className="dim" style={{ fontSize: 10.5, marginTop: 4, lineHeight: 1.4 }}>{a.description}</div>
              </motion.div>
            )
          })}
        </div>
      </Card>
    </Page>
  )
}
