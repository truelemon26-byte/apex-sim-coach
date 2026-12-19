import { HEALTHY_PRACTICE } from '@shared/coach/health'
import { AnimatePresence, motion } from 'framer-motion'
import { Brain, ChevronDown, MessageSquare, Send, Sparkles, ThumbsUp, Volume2, Crosshair, Cloud, CloudOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Card, CardHead, Page, PageHeader, Ring, SeverityChip, rise, stagger } from '../components/ui'
import { Radar } from '../components/charts'
import { useApp } from '../lib/store'
import { useReport, useSession } from '../lib/useSession'
import { formatLapTime, simName } from '../lib/format'
import { formatGain } from '@shared/analysis/laps'
import { AlertTriangle } from 'lucide-react'
import { SKILL_LABELS, skillValues } from '../lib/skills'
import { offlineAnswer, systemPrompt } from '../lib/offlineCoach'
import { api } from '../lib/api'
import { speak, stopSpeaking } from '../lib/voice'
import { useProfileData } from '../lib/profileData'
import { useBreakdown } from '../lib/useBreakdown'
import type { CoachContext } from '../lib/offlineCoach'
import { spokenDebrief } from '@shared/voice/phrases'
import { isEstimate, PROVENANCE_LABEL } from '@shared/tracklib/breakdown'
import { Map as MapIcon, CalendarCheck, HeartPulse } from 'lucide-react'
import type { Finding } from '@shared/coach/engine'
import { NextChallengeCard } from '../components/challenges'
import { CornerDebriefCard } from '../components/CornerDebriefCard'
import { CornerReplay } from '../components/CornerReplay'
import { CoachingLoopCard } from '../components/CoachingLoopCard'

const CAT_COLOUR: Record<string, string> = { braking: 'red', 'trail-braking': 'violet', coasting: 'amber', throttle: 'green', exit: 'green', apex: 'cyan', 'min-speed': 'cyan', lockup: 'red', wheelspin: 'amber', gear: 'violet', consistency: 'cyan', 'car-control': 'amber', session: '' }

interface Msg { role: 'user' | 'assistant'; content: string; source?: 'offline' | 'llm' }

export default function Coach() {
  const { selectedSessionId, settings, go, setCompare, sessions, selectSession, profile, openTrack } = useApp()
  const s = useSession(selectedSessionId)
  const r = useReport(s)
  const [open, setOpen] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const chatRef = useRef<HTMLDivElement>(null)
  const [showAll, setShowAll] = useState(false)
  useEffect(() => { setMsgs([]); setOpen(null) }, [selectedSessionId])
  useEffect(() => { if (r && !open) setOpen(r.findings[0]?.id ?? null) }, [r])
  useEffect(() => { const el = chatRef.current; if (!el || !msgs.length) return; const all = el.querySelectorAll<HTMLElement>('[data-msg]'); const prev = all.length > 1 ? all[all.length - 2] : null; const target = msgs[msgs.length - 1].role === 'assistant' && prev ? prev.offsetTop - 6 : el.scrollHeight; el.scrollTo({ top: target, behavior: 'smooth' }) }, [msgs, busy])
  const llmOn = settings.llm.enabled && !!settings.llm.apiKey
  const pd = useProfileData()
  const bd = useBreakdown(s?.trackKey)
  const ctx: CoachContext = { profile, level: pd.level, week: pd.weeks[pd.weeks.length - 1], nudge: pd.nudge, driver: pd.driver, academy: pd.academy, breakdown: bd }

  if (!s || !r) return <Page key="empty"><PageHeader eyebrow="Race coach" title="Your" accent="debrief" subtitle="Drive a session to get coaching." /><div style={{ maxWidth: 520 }}><NextChallengeCard /></div></Page>

  const readAloud = () => {
    stopSpeaking()
    for (const line of spokenDebrief(r.headline, r.findings.slice(0, 3))) speak(line, { priority: 'coach', raw: true })
  }

  const ask = async (q: string) => {
    if (!q.trim()) return
    const next: Msg[] = [...msgs, { role: 'user', content: q }]
    setMsgs(next); setInput(''); setBusy(true)
    let answer: Msg
    if (llmOn) {
      try {
        const content = (await api.coach.chat([{ role: 'system', content: systemPrompt(r, s, ctx) }, ...next.map(({ role, content }) => ({ role, content }))])) as string
        answer = { role: 'assistant', content, source: 'llm' }
      } catch (e) {
        answer = { role: 'assistant', content: `(AI coach unavailable: ${(e as Error).message.replace(/^Error invoking remote method '[^']+': /, '')} — answering offline.)\n\n${offlineAnswer(q, r, s, ctx)}`, source: 'offline' }
      }
    } else answer = { role: 'assistant', content: offlineAnswer(q, r, s, ctx), source: 'offline' }
    setMsgs([...next, answer]); setBusy(false)
    speak(answer.content.replace(/\*\*/g, '').split('\n\n')[0], { priority: 'coach' })
  }

  const showIn = (f: Finding) => {
    const cr = r.corners.find((c) => c.zone.index === f.zone)
    setCompare(f.laps?.[0] ?? r.refLap, -1)
    void cr
    go('analysis')
  }

  const totalGain = r.findings.reduce((a, f) => a + f.gain, 0)
  return (
    <Page>
      <PageHeader eyebrow={`Race coach · ${simName[s.sim]} · ${s.track}`} title="Coach" accent="debrief"
        subtitle={r.partial
          ? `Partial debrief: ${r.lapsAnalysed} of ${s.laps.length} recorded lap${s.laps.length === 1 ? '' : 's'} read, none of them a valid timed lap.`
          : `Analysed ${r.lapsAnalysed} timed lap${r.lapsAnalysed === 1 ? '' : 's'}${r.excluded.length ? ` (${s.laps.length} recorded)` : ''} corner by corner against your own best${r.potentialKnown && r.lapsAnalysed < 2 ? ' and a reference lap' : r.lapsAnalysed >= 2 ? ' and a physics-optimal reference lap' : ''}.`}
        right={<>
          <select className="input" style={{ width: 250 }} value={s.id} onChange={(e) => selectSession(e.target.value)}>
            {sessions.map((x) => <option key={x.id} value={x.id}>{x.track} · {new Date(x.date).toLocaleDateString('en-GB')}</option>)}
          </select>
          <button className="btn primary" onClick={readAloud} data-narrate="Read debrief aloud"><Volume2 size={16} /> Read aloud</button>
        </>} />

      <motion.div className="grid" style={{ gridTemplateColumns: '1.6fr 1fr' }} variants={stagger}>
        <Card glow="rgba(255,45,85,0.12)" style={{ background: 'linear-gradient(135deg, rgba(255,45,85,0.12), rgba(18,21,30,0.6) 55%)' }}>
          <div className="row" style={{ gap: 28, alignItems: 'center' }}>
            <Ring value={Math.min(1, r.potential / Math.max(1, (r.bestLap ?? 60) * 0.05))} size={150} stroke={12}>
              <div>
                <div className="mono" style={{ fontSize: 30, fontWeight: 700 }} data-testid="coach-potential">{r.potentialKnown ? formatGain(r.potential) : '—'}</div>
                <div className="stat-label" style={{ fontSize: 9 }}>{r.potentialKnown ? 'sec available' : 'needs 2+ laps'}</div>
              </div>
            </Ring>
            <div style={{ flex: 1 }}>
              <div className="eyebrow"><Sparkles size={13} /> Headline</div>
              <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.3, marginTop: 10 }} className="shimmer-text">{r.headline}</div>
              <p className="muted" style={{ lineHeight: 1.65, marginTop: 10, marginBottom: 0 }}>{r.summary}</p>
              <div className="row" style={{ gap: 18, marginTop: 16 }}>
                {r.partial && r.partialBest
                  ? <span title="From a lap that didn't count, so it isn't a best"><span className="stat-label">Fastest (didn&rsquo;t count)</span> <span className="mono amber" style={{ marginLeft: 6 }}>{formatLapTime(r.partialBest)}</span></span>
                  : <span><span className="stat-label">Best</span> <span className="mono" style={{ marginLeft: 6 }}>{formatLapTime(r.bestLap)}</span></span>}
                <span><span className="stat-label">Theoretical</span> <span className="mono purple" style={{ marginLeft: 6 }}>{formatLapTime(r.theoretical)}</span></span>
                <span><span className="stat-label">Consistency</span> <span className="mono" style={{ marginLeft: 6 }}>{r.consistency != null ? `${Math.round(r.consistency)}%` : '—'}</span></span>
              </div>
            </div>
          </div>
        </Card>
        <Card>
          <CardHead icon={<Brain size={16} />} title="Skill radar" />
          <div style={{ display: 'grid', placeItems: 'center' }}><Radar values={skillValues(r.skills)} labels={SKILL_LABELS} size={250} /></div>
        </Card>
      </motion.div>

      {r.excluded.length > 0 && (
        <Card hover={false} style={{ marginTop: 18, borderColor: r.partial ? 'rgba(255,184,0,0.45)' : undefined }} data-testid="coach-excluded">
          <CardHead icon={<AlertTriangle size={16} />} title={r.partial ? 'Partial debrief: why no lap counted' : `Laps that didn’t count · ${r.excluded.length}`} />
          <table className="data"><thead><tr><th>Lap</th><th>Time</th><th>Why it didn&rsquo;t count</th></tr></thead>
            <tbody>{r.excluded.map((e) => <tr key={e.lap}><td className="mono">{e.lap}</td><td className="mono">{formatLapTime(e.time)}</td><td className="muted" style={{ lineHeight: 1.5 }}>{e.reason}</td></tr>)}</tbody></table>
          {r.partial && <p className="dim" style={{ margin: '12px 0 0', fontSize: 12.5, lineHeight: 1.55 }}>Everything above and below is read from {r.lapsAnalysed === 1 ? 'that lap' : 'those laps'}, so treat it as a first look. Times from them aren&rsquo;t used for bests, Legends or your licence. Drive one full flying lap (cross the line, go round, cross it again) for the full debrief.</p>}
        </Card>
      )}

      <CornerDebriefCard session={s} />
      <CoachingLoopCard session={s} />
      <CornerReplay session={s} />

      <div className="grid" style={{ gridTemplateColumns: '1.6fr 1fr', marginTop: 18, alignItems: 'start' }}>
        <Card hover={false}>
          <CardHead icon={<Crosshair size={16} />} title={`Findings · ${r.findings.length}`} right={<span className="chip green" title={r.potentialKnown ? undefined : 'Needs two or more laps (or a reference lap) to estimate'}>{r.potentialKnown ? `≈ ${formatGain(r.potential).replace('\u2212', '')}s / lap potential` : 'Gain needs 2+ laps'}</span>} />
          <motion.div variants={stagger} initial="hidden" animate="show" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(showAll ? r.findings : r.findings.slice(0, 7)).map((f, i) => {
              const isOpen = open === f.id
              return (
                <motion.div key={f.id} variants={rise} layout style={{ borderRadius: 14, border: `1px solid ${isOpen ? 'rgba(255,45,85,0.35)' : 'var(--line)'}`, background: isOpen ? 'rgba(255,45,85,0.05)' : 'rgba(255,255,255,0.02)', overflow: 'hidden' }}>
                  <button onClick={() => setOpen(isOpen ? null : f.id)} data-narrate={`${f.title}. ${f.gain.toFixed(1)} seconds`} style={{ width: '100%', border: 0, background: 'none', cursor: 'pointer', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left' }}>
                    <span className="mono dim" style={{ width: 22 }}>{String(i + 1).padStart(2, '0')}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{f.title}</div>
                      <div className="row" style={{ gap: 6, marginTop: 6 }}>
                        {f.corner && <span className="chip">{f.corner}</span>}
                        <span className={`chip ${CAT_COLOUR[f.category]}`}>{f.category.replace('-', ' ')}</span>
                        <SeverityChip s={f.severity} />
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="mono up" style={{ fontSize: 17, fontWeight: 600 }}>{formatGain(f.gain)}s</div>
                      <div className="stat-label" style={{ fontSize: 9 }}>per lap</div>
                    </div>
                    <motion.span animate={{ rotate: isOpen ? 180 : 0 }}><ChevronDown size={18} className="dim" /></motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }}>
                        <div style={{ padding: '0 16px 16px 52px' }}>
                          <p style={{ lineHeight: 1.65, margin: '0 0 12px', fontSize: 14 }}>{f.advice}</p>
                          {f.evidence.length > 0 && (
                            <table className="data" style={{ marginBottom: 12 }}>
                              <thead><tr><th>Telemetry</th><th>You</th><th>Target</th></tr></thead>
                              <tbody>{f.evidence.map((e) => <tr key={e.label}><td>{e.label}</td><td className="mono down">{e.yours}</td><td className="mono up">{e.target}</td></tr>)}</tbody>
                            </table>
                          )}
                          <div className="row">
                            {f.zone != null && <button className="btn sm" onClick={() => showIn(f)} data-narrate="Show in lap analysis">Show in lap analysis</button>}
                            <button className="btn sm ghost" onClick={() => speak(`${f.title}. ${f.advice}`, { priority: 'coach' })} data-narrate="Hear this"><Volume2 size={14} /> Hear it</button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )
            })}
          </motion.div>
          {r.findings.length > 7 && <button className="btn sm ghost" style={{ marginTop: 12 }} onClick={() => setShowAll(!showAll)} data-narrate={showAll ? 'Show fewer findings' : 'Show all findings'}>{showAll ? 'Show top findings only' : `Show all ${r.findings.length} findings`}</button>}
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <NextChallengeCard />
          <Card glow="rgba(34,211,238,0.08)">
            <CardHead icon={<CalendarCheck size={16} />} title="Your plan" right={<span className="chip" style={{ color: pd.level.colour, borderColor: pd.level.colour }}>{pd.level.name}</span>} />
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              <div><div className="stat-label">This week</div><div className="mono" style={{ fontSize: 20, marginTop: 4 }}>{ctx.week?.attended ?? 0}<span className="dim" style={{ fontSize: 13 }}>/{pd.level.daysPerWeek}</span></div></div>
              <div><div className="stat-label">Driver</div><div className="mono" style={{ fontSize: 20, marginTop: 4 }}>{Math.round(pd.driver.score)}</div></div>
              <div><div className="stat-label">Rating</div><div className="mono" style={{ fontSize: 20, marginTop: 4 }}>{Math.round(pd.driver.rating)}</div></div>
            </div>
            {bd && bd.strategy.length > 0 && <>
              <div className="glow-line" />
              <div className="spread" style={{ marginBottom: 8 }}>
                <div className="card-title row" style={{ gap: 6 }}><MapIcon size={13} /> {bd.name} strategy</div>
                <span className={`prov ${isEstimate(bd.provenance) ? 'estimate' : bd.provenance}`}>{PROVENANCE_LABEL[bd.provenance]}</span>
              </div>
              {bd.strategy.slice(0, 3).map((x, i) => <div key={i} className="row" style={{ gap: 10, padding: '5px 0', fontSize: 12.5, alignItems: 'flex-start' }}><span className="mono" style={{ color: 'var(--cyan)' }}>{i + 1}</span><span><b>{x.title}</b>{x.gain ? <span className="dim"> · ≈{x.gain.toFixed(2)}s</span> : null}</span></div>)}
              <button className="btn sm ghost" style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => openTrack(bd.key)} data-narrate="Open track breakdown">Full track breakdown →</button>
            </>}
          </Card>
          <Card>
            <CardHead icon={<ThumbsUp size={16} />} title="Strengths" />
            {r.strengths.map((x) => <div key={x} className="row" style={{ gap: 10, padding: '6px 0', fontSize: 13 }}><span className="dot" style={{ color: 'var(--green)' }} />{x}</div>)}
            {!r.strengths.length && <div className="dim">Keep driving — strengths show once you're consistent.</div>}
            <div className="glow-line" />
            <div className="card-title" style={{ marginBottom: 8 }}>Next session focus</div>
            {r.focus.map((x, i) => <div key={x} className="row" style={{ gap: 10, padding: '6px 0', fontSize: 13 }}><span className="mono" style={{ color: 'var(--accent)' }}>{i + 1}</span>{x}</div>)}
          </Card>
          <Card hover={false} data-testid="healthy-practice">
            <CardHead icon={<HeartPulse size={16} />} title="Healthy practice" right={<button className="btn sm ghost" onClick={() => go('settings')} data-narrate="Break reminder settings">Break reminders</button>} />
            {HEALTHY_PRACTICE.map((x, i) => <div key={x} className="row" style={{ gap: 10, padding: '5px 0', fontSize: 12.5, alignItems: 'flex-start', lineHeight: 1.5 }}><span className="mono" style={{ color: 'var(--green)' }}>{i + 1}</span>{x}</div>)}
          </Card>
          <Card hover={false} style={{ display: 'flex', flexDirection: 'column' }}>
            <CardHead icon={<MessageSquare size={16} />} title="Ask the coach" right={llmOn ? <span className="chip green"><Cloud size={12} /> AI · {settings.llm.model}</span> : <span className="chip"><CloudOff size={12} /> Offline engine</span>} />
            <div ref={chatRef} style={{ position: 'relative', height: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
              {!msgs.length && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="dim" style={{ fontSize: 12.5, marginBottom: 4 }}>Answers are grounded in this session's telemetry. Try:</div>
                  {[`How do I go faster through ${r.corners[0]?.zone.name ?? 'turn 1'}?`, 'What should I focus on next?', 'Am I braking too early?', ...(bd ? ['What gears and brake boards here?'] : []), 'How is my attendance this week?'].map((q) => (
                    <button key={q} className="btn sm" style={{ justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'left' }} onClick={() => ask(q)} data-narrate={q}>{q}</button>
                  ))}
                </div>
              )}
              {msgs.map((m, i) => (
                <motion.div key={i} data-msg initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '92%', padding: '10px 13px', borderRadius: 14, fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap', userSelect: 'text',
                    background: m.role === 'user' ? 'var(--grad)' : 'rgba(255,255,255,0.05)', border: m.role === 'user' ? 'none' : '1px solid var(--line)' }}>
                  {m.content.replace(/\*\*/g, '')}
                </motion.div>
              ))}
              {busy && <div className="speaking-wave" style={{ padding: 10 }}><i /><i /><i /><i /></div>}
                          </div>
            <form className="row" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); ask(input) }}>
              <input className="input" placeholder="Ask about a corner, braking, throttle…" value={input} onChange={(e) => setInput(e.target.value)} />
              <button className="btn primary" type="submit" disabled={busy} data-narrate="Send"><Send size={15} /></button>
            </form>
          </Card>
        </div>
      </div>
    </Page>
  )
}
