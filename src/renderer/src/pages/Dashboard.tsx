// v1.4.8 Dashboard: only what was recorded from the user's own sims. "All sims" plus one tab per sim with a telemetry connector;
// a sim with no recorded laps shows zeros and "More Driver Data Needed" with a working action (never made-up charts or scores).
import { formatGain } from '@shared/analysis/laps'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Brain, Flame, Gauge, Lightbulb, Play, Rocket, Settings2, Sparkles, Timer, TrendingDown, Trophy, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AnimatedNumber, Bar, Card, CardHead, Page, PageHeader, ease, rise, stagger } from '../components/ui'
import { LineChart, Radar, Sparkline } from '../components/charts'
import { AcQuickLaunch } from '../components/AcQuickLaunch'
import { useApp } from '../lib/store'
import { useCalm } from '../lib/motion'
import { reportFor, useAllSessions } from '../lib/useSession'
import { fmtDuration, formatLapTime, relDate, simName } from '../lib/format'
import { ALL_WEEKS, weekForDate, PROGRAMME } from '@shared/programme/curriculum'
import { attendanceWeeks, dailyStreak, dayKey, drivingByDay } from '@shared/profile/levels'
import { computeDriverScore } from '@shared/profile/scores'
import { tipOfTheDay } from '@shared/programme/tips'
import { SKILL_LABELS, skillValues } from '../lib/skills'
import { referenceFor, useProfileData } from '../lib/profileData'
import { simGuides } from '../lib/simGuides'
import { AttendanceRing, Avatar, Flag, ScoreGauge, WeekStrip } from '../components/profile'
import { pick } from '@shared/voice/phrases'
import { realOnly, programmeFraction } from '@shared/profile/provenance'
import { ALL_TAB, EMPTY_MESSAGE, SIM_TABS, buildSimOverview, sessionsForTab, tabDef, tabLabel, tabsWithData, type SimTabId } from '@shared/profile/simOverview'
import type { Progress } from '@shared/types'

const NO_PROGRESS: Progress = { completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] }
const Z = '—'

export default function Dashboard() {
  const { settings, sessions: stored, progress, go, selectSession, profile, openHardware, detected } = useApp()
  const calm = useCalm()
  const pd = useProfileData()
  const [tab, setTab] = useState<SimTabId>('all')
  const sessions = useMemo(() => realOnly(stored), [stored]) // simulated records never count
  const allOv = useMemo(() => buildSimOverview(sessions, 'all'), [sessions])
  const ov = useMemo(() => buildSimOverview(sessions, tab), [sessions, tab])
  const withData = useMemo(() => tabsWithData(sessions), [sessions])
  const hasActivity = !allOv.empty
  const empty = ov.empty

  // full sessions of this tab (for the coach report, skill radar and driver score)
  const everything = useAllSessions()
  const full = useMemo(() => sessionsForTab(everything, tab).filter((s) => s.laps.length > 0).sort((a, b) => a.date.localeCompare(b.date)), [everything, tab])
  const tabSummaries = useMemo(() => sessionsForTab(sessions, tab).filter((s) => s.lapCount > 0), [sessions, tab])
  const latest = full[full.length - 1]
  const first = full[0]
  const report = latest ? reportFor(latest) : null
  const firstReport = first && first !== latest ? reportFor(first) : null
  const driver = useMemo(() => (tab === 'all' ? pd.driver : computeDriverScore(full.map((s) => ({ session: s, report: reportFor(s), reference: referenceFor(s) })))), [tab, pd.driver, full])
  const overall = !empty && report ? Math.round(skillValues(report.skills).reduce((a, b) => a + b, 0) / 6) : 0
  const firstOverall = firstReport ? Math.round(skillValues(firstReport.skills).reduce((a, b) => a + b, 0) / 6) : overall

  // streak / weekly target: real driving days only (All sims also counts connected time logged by the app; a sim tab counts that sim's recorded laps)
  const tabProgress = tab === 'all' ? progress : NO_PROGRESS
  const streak = empty ? 0 : dailyStreak(tabSummaries, tabProgress).current
  const droveDays = useMemo(() => (empty ? new Set<string>() : new Set(drivingByDay(tabSummaries, tabProgress).keys())), [empty, tabSummaries, tabProgress])
  const weeks = useMemo(() => attendanceWeeks(empty ? [] : tabSummaries, empty ? NO_PROGRESS : tabProgress, profile.level, 2), [empty, tabSummaries, tabProgress, profile.level])
  const curWeek = weeks[weeks.length - 1]
  const nudgeText = useMemo(() => pick(`nudge.${pd.nudge.kind}`, { target: pd.level.daysPerWeek, remaining: pd.nudge.remaining, daysLeft: pd.nudge.daysLeft }).text, [pd.nudge.kind, pd.nudge.remaining, pd.nudge.daysLeft, pd.level.daysPerWeek])

  const week = weekForDate(new Date(settings.programmeStart))
  const weekIdx = hasActivity ? ALL_WEEKS.indexOf(week) : 0
  const month = PROGRAMME[(hasActivity ? week.month : 1) - 1]
  const shownWeek = hasActivity ? week : ALL_WEEKS[0]
  const pct = Math.round(programmeFraction(weekIdx, ALL_WEEKS.length, hasActivity) * 100)
  const tip = tipOfTheDay()
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const prog = ov.progression
  const label = tabLabel(tab)
  const recent = useMemo(() => sessionsForTab(sessions, tab).slice(0, 4), [sessions, tab])
  const lift = calm ? undefined : { y: -3 }
  const dur = calm ? 0 : 0.32

  return (
    <Page>
      <PageHeader eyebrow={hasActivity ? `Month ${week.month} · Week ${week.week} · ${month.title}` : 'Programme · starts with your first recorded laps'} title={`${greet},`} accent={settings.driverName || 'Driver'}
        subtitle={hasActivity
          ? <>You are <b style={{ color: 'var(--text)' }}>{pct}%</b> of the way to pro. This week: <b style={{ color: 'var(--text)' }}>{week.title}</b> — {week.focus}</>
          : <><b style={{ color: 'var(--text)' }}>0%</b> of the way to pro. Everything on this page comes from laps you record in a sim, so it starts at zero.</>}
        right={<>
          <button className="btn" onClick={() => go('programme')} data-narrate="Open this week's lesson"><Sparkles size={16} /> This week</button>
          <button className="btn primary" onClick={() => go('live')} data-narrate="Start driving"><Play size={16} /> Start driving</button>
        </>} />

      <motion.div variants={rise} data-testid="sim-tabs-wrap" style={{ marginTop: 18, overflowX: 'auto', paddingBottom: 4 }}>
        <div className="tabs" role="tablist" aria-label="Sim" data-testid="sim-tabs" style={{ display: 'inline-flex' }}>
          {[ALL_TAB, ...SIM_TABS].map((t) => {
            const on = tab === t.id
            return (
              <button key={t.id} role="tab" aria-selected={on} className={`tab ${on ? 'active' : ''}`} data-testid={`sim-tab-${t.id}`} data-has-data={withData.has(t.id as SimTabId) ? '1' : '0'} onClick={() => setTab(t.id as SimTabId)} data-narrate={`${t.label} tab`}>
                {on && (calm ? <span className="tab-bg" /> : <motion.span layoutId="tab-dashboard-sim" className="tab-bg" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />)}
                {t.label}
                {withData.has(t.id as SimTabId) && <span aria-hidden style={{ display: 'inline-block', width: 5, height: 5, borderRadius: 5, background: 'var(--green, #35f29a)', marginLeft: 7, verticalAlign: 'middle' }} />}
                {on && (calm ? <span style={{ position: 'absolute', left: 12, right: 12, bottom: 2, height: 2, borderRadius: 2, background: 'var(--grad)' }} /> : <motion.span layoutId="tab-dashboard-underline" style={{ position: 'absolute', left: 12, right: 12, bottom: 2, height: 2, borderRadius: 2, background: 'var(--grad)' }} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />)}
              </button>
            )
          })}
        </div>
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} data-testid="dashboard-panel" data-tab={tab} data-empty={empty ? '1' : '0'} variants={panelVariants(dur)} initial={calm ? false : 'hidden'} animate="show" exit={calm ? undefined : 'exit'}>
          <motion.div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginTop: 14 }} variants={stagger}>
            <Card whileHover={lift} data-testid="stat-best">
              <div className="spread"><div className="stat-label row" style={{ gap: 6 }}><Timer size={13} /> Best lap · {ov.headline?.track ?? Z}</div></div>
              <div className="stat-value mono" style={{ marginTop: 12 }} data-testid="stat-best-value">{ov.headline ? formatLapTime(ov.headline.best) : Z}</div>
              <div className="spread" style={{ marginTop: 8 }}>
                <span className="stat-delta up row" style={{ gap: 4 }}><TrendingDown size={13} /> {prog && prog.improvement >= 0.005 ? `${formatGain(prog.improvement)}s since start` : empty ? 'No laps recorded yet' : 'No change since start yet'}</span>
                {prog && prog.pts.length > 1 && <Sparkline values={prog.pts.map((p) => p.best)} invert color="#35f29a" width={90} height={30} />}
              </div>
            </Card>
            <Card whileHover={lift} data-testid="stat-rating">
              <div className="stat-label row" style={{ gap: 6 }}><Zap size={13} /> Driver rating</div>
              <div className="row" style={{ alignItems: 'flex-end', gap: 8, marginTop: 12 }}>
                <div className="stat-value" style={{ margin: 0 }} data-testid="stat-rating-value"><AnimatedNumber value={overall} /></div>
                <span className="dim" style={{ paddingBottom: 6 }}>/ 100</span>
              </div>
              <div className="stat-delta up" style={{ marginTop: 8 }}>{empty ? 'Drive to unlock' : `${overall - firstOverall >= 0 ? '+' : ''}${overall - firstOverall} since your first session`}</div>
            </Card>
            <Card whileHover={lift} data-testid="stat-streak">
              <div className="stat-label row" style={{ gap: 6 }}><Flame size={13} /> Practice streak</div>
              <div className="row" style={{ alignItems: 'flex-end', gap: 8, marginTop: 12 }}>
                <div className="stat-value" style={{ margin: 0 }} data-testid="stat-streak-value"><AnimatedNumber value={streak} /></div>
                <span className="dim" style={{ paddingBottom: 6 }}>days</span>
              </div>
              <div className="row" style={{ gap: 4, marginTop: 12 }}>
                {Array.from({ length: 14 }, (_, i) => {
                  const d = new Date(); d.setDate(d.getDate() - (13 - i))
                  const on = droveDays.has(dayKey(d))
                  return <motion.div key={i} initial={calm ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: calm ? 0 : 0.3 + i * 0.03 }} style={{ flex: 1, height: 16, borderRadius: 4, background: on ? 'var(--grad)' : 'rgba(255,255,255,0.06)' }} />
                })}
              </div>
            </Card>
            <Card whileHover={lift} data-testid="stat-laps">
              <div className="stat-label row" style={{ gap: 6 }}><Trophy size={13} /> Laps logged</div>
              <div className="stat-value" style={{ marginTop: 12 }} data-testid="stat-laps-value"><AnimatedNumber value={ov.laps} /></div>
              <div className="stat-delta muted" style={{ marginTop: 8 }} data-testid="stat-laps-sub">{ov.sessions} sessions · {tab === 'all' ? `${empty ? 0 : pd.badges.length} achievements` : `${fmtDuration(ov.seatSeconds)} driven`}</div>
            </Card>
          </motion.div>

          {empty ? (
            <NeedMoreData tab={tab} label={label} calm={calm} detected={detected} go={go} openHardware={openHardware} guideSteps={tab === 'all' ? [] : (simGuides(settings).find((g) => g.id === tabDef(tab)?.guide)?.steps ?? [])} />
          ) : (
            <>
              <motion.div className="grid" style={{ gridTemplateColumns: '1.45fr 1fr', marginTop: 18 }} variants={stagger}>
                <Card glow="rgba(255,45,85,0.07)" whileHover={lift} onClick={() => go('profile')} style={{ cursor: 'pointer' }} data-narrate="Open driver profile" data-testid="score-card">
                  <div className="row" style={{ gap: 14, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, minWidth: 110 }}>
                      <Avatar profile={profile} size={84} />
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontWeight: 700 }}>{profile.name || settings.driverName || 'Driver'}</div>
                        <div className="row dim" style={{ gap: 6, justifyContent: 'center', fontSize: 11.5, marginTop: 3 }}><Flag code={profile.nationality} height={11} /> {driver.sessionsUsed ? driver.ratingClass : Z}</div>
                      </div>
                    </div>
                    <ScoreGauge value={driver.score} size={128} label="Driver Score" sub={driver.sessionsUsed ? `${driver.sessionsUsed} sessions` : 'Drive to unlock'} />
                    <ScoreGauge value={driver.sessionsUsed ? driver.rating : 0} max={5000} size={128} label="Rating" colour="cool" sub={driver.sessionsUsed ? driver.ratingClass : Z} />
                    {tab === 'all' && <ScoreGauge value={pd.academy.score} size={128} label="Academy" colour="green" sub={`${pd.academy.lessonsDone} lessons`} />}
                    <ArrowRight size={18} className="dim" style={{ marginLeft: 'auto' }} />
                  </div>
                </Card>
                <Card whileHover={lift} onClick={() => go('profile')} style={{ cursor: 'pointer' }}>
                  <CardHead icon={<Flame size={16} />} title={`${pd.level.name} · this week`} right={<span className={`chip ${tab === 'all' && pd.nudge.kind === 'met' ? 'green' : 'cyan'}`}>{Math.round(curWeek?.seatMin ?? 0)}/{pd.level.weeklyMinutes} min</span>} />
                  <div className="row" style={{ gap: 18 }}>
                    <AttendanceRing week={curWeek} size={118} level={profile.level} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{tab === 'all' ? nudgeText : `${Math.round(curWeek?.seatMin ?? 0)} of ${pd.level.weeklyMinutes} minutes this week. No upper limit.`}</div>
                      <div style={{ marginTop: 12 }}><WeekStrip week={curWeek} /></div>
                      <div className="dim" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.5 }}>Only minutes with a sim connected and driving count toward attendance.</div>
                      {tab === 'all' && <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Streak {pd.stats.currentStreak}d · best {pd.stats.bestStreak}d · {pd.stats.daysLearned} days learned</div>}
                    </div>
                  </div>
                </Card>
              </motion.div>

              <motion.div className="grid" style={{ gridTemplateColumns: '1.55fr 1fr', marginTop: 18 }} variants={stagger}>
                <Card whileHover={lift}>
                  <CardHead icon={<TrendingDown size={16} />} title={`Lap time progression · ${prog?.track ?? ''}`} right={<span className="chip green">{prog?.pts.length ?? 0} sessions</span>} />
                  {prog && prog.pts.length > 1 ? (
                    <LineChart height={230} series={[{ x: prog.pts.map((_, i) => i), y: prog.pts.map((p) => p.best), color: '#ff2d55', label: 'Best', fill: true }]} fmt={(v) => formatLapTime(v, 1)} xLabel={(v) => `S${Math.round(v) + 1}`} />
                  ) : <div className="empty">Drive a few more sessions at {prog?.track ?? 'one track'} to see your progression.</div>}
                </Card>
                <Card whileHover={lift}>
                  <CardHead icon={<Zap size={16} />} title="Skill profile" right={<span className="chip cyan">{firstReport ? 'vs first session' : 'latest session'}</span>} />
                  <div style={{ display: 'grid', placeItems: 'center' }}>
                    {report && <Radar values={skillValues(report.skills)} compare={firstReport ? skillValues(firstReport.skills) : undefined} labels={SKILL_LABELS} size={270} />}
                  </div>
                </Card>
              </motion.div>

              <motion.div variants={stagger} style={{ marginTop: 18 }}>
                <Card whileHover={lift} data-testid="best-laps">
                  <CardHead icon={<Trophy size={16} />} title={`Best laps by track and car · ${label}`} right={<span className="chip">{ov.tracks} tracks · {ov.cars} cars · {fmtDuration(ov.seatSeconds)} driven</span>} />
                  <div role="table" aria-label="Best laps by track and car" style={{ display: 'grid', gridTemplateColumns: tab === 'all' ? '1.2fr 1.2fr 0.8fr 0.7fr 0.5fr 0.6fr' : '1.4fr 1.4fr 0.8fr 0.5fr 0.6fr', gap: '0 12px', fontSize: 13 }}>
                    {[...(tab === 'all' ? ['Sim'] : []), 'Track', 'Car', 'Best', 'Laps', 'Last'].map((h) => <div key={h} role="columnheader" className="stat-label" style={{ paddingBottom: 6 }}>{h}</div>)}
                    {ov.bestRows.slice(0, 8).map((r, i) => (
                      <motion.div key={`${r.sim}-${r.track}-${r.car}`} role="row" style={{ display: 'contents' }} initial={calm ? false : { opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: calm ? 0 : 0.25 + i * 0.05, duration: calm ? 0 : 0.3 }}>
                        {tab === 'all' && <div role="cell" style={cell}><span className="chip">{simName[r.sim]}</span></div>}
                        <div role="cell" style={cell}>{r.track}</div>
                        <div role="cell" style={{ ...cell, color: 'var(--text-2)' }}>{r.car}</div>
                        <div role="cell" className="mono" style={{ ...cell, fontWeight: 700 }}>{formatLapTime(r.best)}</div>
                        <div role="cell" className="mono dim" style={cell}>{r.laps}</div>
                        <div role="cell" className="dim" style={cell}>{relDate(r.last)}</div>
                      </motion.div>
                    ))}
                  </div>
                </Card>
              </motion.div>

              <motion.div className="grid" style={{ gridTemplateColumns: tab === 'all' ? '1fr 1fr 1fr' : '1fr', marginTop: 18 }} variants={stagger}>
                <Card glow="rgba(34,211,238,0.08)" whileHover={lift}>
                  <CardHead icon={<Brain size={16} />} title="Coach says" right={<button className="btn sm ghost" onClick={() => go('coach')} data-narrate="Open coach">Full debrief <ArrowRight size={14} /></button>} />
                  {report ? (
                    <>
                      <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.4 }}>{report.headline}</div>
                      <div className="glow-line" />
                      {report.findings.slice(0, 3).map((f, i) => (
                        <motion.div key={f.id} variants={rise} className="spread" style={{ padding: '8px 0', borderBottom: i < 2 ? '1px solid var(--line)' : 'none' }}>
                          <span style={{ fontSize: 13 }}>{f.title}</span>
                          <span className="mono up" style={{ fontSize: 12 }}>{formatGain(f.gain)}s</span>
                        </motion.div>
                      ))}
                    </>
                  ) : <div className="empty">Loading your latest session…</div>}
                </Card>
                {tab === 'all' && (
                  <>
                    <Card whileHover={lift}>
                      <CardHead icon={<Sparkles size={16} />} title="This week's drill" right={<span className="chip red">W{weekIdx + 1}/{ALL_WEEKS.length}</span>} />
                      <div style={{ fontFamily: 'var(--display)', fontSize: 24, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em' }}>{shownWeek.drill.title}</div>
                      <p className="muted" style={{ lineHeight: 1.55, fontSize: 13 }}>{shownWeek.drill.brief}</p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {shownWeek.drill.targets.map((t) => <div key={t.metric} className="row" style={{ gap: 8, fontSize: 12.5 }}><span className="dot" style={{ color: 'var(--accent)' }} />{t.label}</div>)}
                      </div>
                      <button className="btn primary sm" style={{ marginTop: 16 }} onClick={() => go('programme')} data-narrate="Go to drill">Go to drill <ArrowRight size={14} /></button>
                    </Card>
                    <Card glow="rgba(255,176,32,0.08)" whileHover={lift}>
                      <CardHead icon={<Lightbulb size={16} />} title="Tip of the day" right={<span className="chip amber">{tip.category}</span>} />
                      <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.35 }}>{tip.title}</div>
                      <p className="muted" style={{ lineHeight: 1.6, fontSize: 13 }}>{tip.body}</p>
                      <div className="spread" style={{ marginTop: 10 }}>
                        <span className="dim" style={{ fontSize: 12 }}>Programme progress</span>
                        <span className="mono" style={{ fontSize: 12 }}>{pct}%</span>
                      </div>
                      <div style={{ marginTop: 8 }}><Bar value={pct / 100} /></div>
                    </Card>
                  </>
                )}
              </motion.div>

              <Card style={{ marginTop: 18 }} whileHover={lift}>
                <CardHead icon={<Timer size={16} />} title={`Recent sessions${tab === 'all' ? '' : ` · ${label}`}`} right={<button className="btn sm ghost" onClick={() => go('sessions')} data-narrate="All sessions">All sessions <ArrowRight size={14} /></button>} />
                <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                  {recent.map((s, i) => (
                    <motion.button key={s.id} className="card hover" style={{ textAlign: 'left', cursor: 'pointer', padding: 16, background: 'rgba(255,255,255,0.025)' }}
                      initial={calm ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: calm ? 0 : 0.4 + i * 0.07 }} whileHover={lift}
                      onClick={() => { selectSession(s.id); go('analysis') }} data-narrate={`${s.track}, ${relDate(s.date)}`}>
                      <div className="spread"><span className="chip">{simName[s.sim]}</span><span className="dim" style={{ fontSize: 11 }}>{relDate(s.date)}</span></div>
                      <div style={{ fontWeight: 600, marginTop: 12 }}>{s.track}</div>
                      <div className="dim" style={{ fontSize: 12 }}>{s.car} · {s.lapCount} laps</div>
                      <div className="mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 10 }}>{formatLapTime(s.bestLap)}</div>
                    </motion.button>
                  ))}
                </div>
              </Card>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </Page>
  )
}

const panelVariants = (dur: number) => ({ hidden: { opacity: 0, x: 22 }, show: { opacity: 1, x: 0, transition: { duration: dur, ease, staggerChildren: 0.06, delayChildren: 0.04 } }, exit: { opacity: 0, x: -18, transition: { duration: 0.16 } } })
const cell = { padding: '9px 0', borderTop: '1px solid var(--line)', whiteSpace: 'nowrap' as const, overflow: 'hidden', textOverflow: 'ellipsis' }

function NeedMoreData({ tab, label, calm, detected, go, openHardware, guideSteps }: { tab: SimTabId; label: string; calm: boolean; detected: string | null; go: (r: 'live' | 'career') => void; openHardware: (t: string) => void; guideSteps: string[] }) {
  const isAc = tab === 'ac' || tab === 'all'
  const running = detected && (tab === 'all' || tabDef(tab)?.sims.includes(detected as never))
  const pulse = calm ? undefined : { opacity: [1, 0.72, 1] }
  return (
    <motion.div variants={rise} style={{ marginTop: 18 }}>
      <Card hover={false} glow="rgba(255,45,85,0.10)" data-testid="dashboard-empty" style={{ textAlign: 'center', padding: '34px 24px' }}>
        <motion.div aria-hidden animate={calm ? undefined : { boxShadow: ['0 0 0 0 rgba(255,45,85,0.35)', '0 0 0 16px rgba(255,45,85,0)'] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut' }}
          style={{ width: 56, height: 56, borderRadius: 56, margin: '0 auto 14px', display: 'grid', placeItems: 'center', background: 'rgba(255,45,85,0.12)', border: '1px solid rgba(255,45,85,0.4)' }}><Gauge size={26} /></motion.div>
        <motion.h2 data-testid="dashboard-empty-heading" animate={pulse} transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }} style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 30, fontWeight: 800, fontStyle: 'italic', textTransform: 'uppercase', letterSpacing: '0.02em' }}>{EMPTY_MESSAGE.heading}</motion.h2>
        <p data-testid="dashboard-empty-line" className="muted" style={{ maxWidth: 560, margin: '10px auto 0', lineHeight: 1.6, fontSize: 14 }}>
          {tab === 'all'
            ? 'Nothing has been recorded from any sim yet, so every score here is zero. Launch a supported sim and complete a few laps with Apex running, and this page fills in from your own telemetry.'
            : `No laps have been recorded in ${label} yet, so every score on this tab is zero. Complete a few laps in ${label} with Apex running and this tab fills in from your own telemetry.`}
        </p>
        {running && <div className="chip green" style={{ marginTop: 12 }} data-testid="dashboard-empty-detected">{simName[detected as string] ?? detected} is running. Drive a few laps and they will appear here.</div>}
        {isAc && (
          <div style={{ marginTop: 6 }}>
            <motion.div animate={calm ? undefined : { scale: [1, 1.02, 1] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} style={{ display: 'inline-block', width: '100%' }}><AcQuickLaunch /></motion.div>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>Opens Assetto Corsa through Content Manager (or directly) as a solo hot lap.{tab === 'all' ? ' Other sims are picked up automatically when you start them.' : ''}</div>
          </div>
        )}
        {!isAc && (
          <div style={{ marginTop: 14 }}>
            {guideSteps.length > 0 && <ol className="dim" style={{ textAlign: 'left', maxWidth: 560, margin: '0 auto 14px', fontSize: 12.5, lineHeight: 1.6, paddingLeft: 20 }} data-testid="dashboard-empty-steps">{guideSteps.slice(0, 3).map((s, i) => <li key={i}>{s}</li>)}</ol>}
            <motion.div animate={calm ? undefined : { scale: [1, 1.04, 1] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} style={{ display: 'inline-block' }}>
              <button className="btn primary" onClick={() => openHardware('sims')} data-testid="dashboard-empty-setup" data-narrate={`Open ${label} setup`}><Settings2 size={15} /> Set up {label}</button>
            </motion.div>
          </div>
        )}
        <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 16, flexWrap: 'wrap' }}>
          {isAc && <button className="btn" onClick={() => go('career')} data-testid="dashboard-empty-career"><Rocket size={14} /> Open Career mode</button>}
          <button className="btn" onClick={() => go('live')} data-testid="dashboard-empty-live"><Play size={14} /> Live telemetry</button>
          {isAc && <button className="btn" onClick={() => openHardware('sims')} data-testid="dashboard-empty-setup-ac"><Settings2 size={14} /> Sim setup</button>}
        </div>
      </Card>
    </motion.div>
  )
}
