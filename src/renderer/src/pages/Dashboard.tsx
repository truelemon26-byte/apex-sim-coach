import { formatGain } from '@shared/analysis/laps'
import { motion } from 'framer-motion'
import { ArrowRight, Brain, Flame, Lightbulb, Play, Sparkles, Timer, TrendingDown, Trophy, Zap } from 'lucide-react'
import { useMemo } from 'react'
import { AnimatedNumber, Bar, Card, CardHead, Page, PageHeader, rise, stagger } from '../components/ui'
import { LineChart, Radar, Sparkline } from '../components/charts'
import { useApp } from '../lib/store'
import { reportFor, useAllSessions } from '../lib/useSession'
import { formatLapTime, relDate, simName } from '../lib/format'
import { ALL_WEEKS, weekForDate, PROGRAMME } from '@shared/programme/curriculum'
import { dailyStreak, dayKey, drivingByDay } from '@shared/profile/levels'
import { tipOfTheDay } from '@shared/programme/tips'
import { SKILL_LABELS, skillValues } from '../lib/skills'
import { useProfileData } from '../lib/profileData'
import { AttendanceRing, Avatar, Flag, ScoreGauge, WeekStrip } from '../components/profile'
import { pick } from '@shared/voice/phrases'

export default function Dashboard() {
  const { settings, sessions, progress, go, selectSession, profile } = useApp()
  const pd = useProfileData()
  const curWeek = pd.weeks[pd.weeks.length - 1]
  const nudgeText = useMemo(() => pick(`nudge.${pd.nudge.kind}`, { target: pd.level.daysPerWeek, remaining: pd.nudge.remaining, daysLeft: pd.nudge.daysLeft }).text, [pd.nudge.kind, pd.nudge.remaining, pd.nudge.daysLeft, pd.level.daysPerWeek])
  const all = useAllSessions()
  const sorted = useMemo(() => [...all].sort((a, b) => a.date.localeCompare(b.date)), [all])
  const latest = sorted[sorted.length - 1]
  const report = latest ? reportFor(latest) : null
  const firstReport = sorted[0] ? reportFor(sorted[0]) : null
  const week = weekForDate(new Date(settings.programmeStart))
  const weekIdx = ALL_WEEKS.indexOf(week)
  const month = PROGRAMME[week.month - 1]
  const streak = dailyStreak(sessions, progress).current // days with a sim connected and driving
  const droveDays = drivingByDay(sessions, progress)
  const totalLaps = sessions.reduce((a, s) => a + s.lapCount, 0)
  const tip = tipOfTheDay()
  const overall = report ? Math.round(skillValues(report.skills).reduce((a, b) => a + b, 0) / 6) : 0
  const firstOverall = firstReport ? Math.round(skillValues(firstReport.skills).reduce((a, b) => a + b, 0) / 6) : 0

  const trackTrend = useMemo(() => {
    const byTrack = new Map<string, { date: string; best: number }[]>()
    for (const s of sessions) if (s.bestLap) { const arr = byTrack.get(s.track) ?? []; arr.push({ date: s.date, best: s.bestLap }); byTrack.set(s.track, arr) }
    return [...byTrack.entries()].map(([track, arr]) => ({ track, pts: arr.sort((a, b) => a.date.localeCompare(b.date)) })).sort((a, b) => b.pts.length - a.pts.length)
  }, [sessions])
  const main = trackTrend[0]
  const improvement = main && main.pts.length > 1 ? main.pts[0].best - Math.min(...main.pts.map((p) => p.best)) : 0
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <Page>
      <PageHeader eyebrow={`Month ${week.month} · Week ${week.week} · ${month.title}`} title={`${greet},`} accent={settings.driverName || 'Driver'}
        subtitle={<>You are <b style={{ color: 'var(--text)' }}>{Math.round(((weekIdx + 1) / ALL_WEEKS.length) * 100)}%</b> of the way to pro. This week: <b style={{ color: 'var(--text)' }}>{week.title}</b> — {week.focus}</>}
        right={<>
          <button className="btn" onClick={() => go('programme')} data-narrate="Open this week's lesson"><Sparkles size={16} /> This week</button>
          <button className="btn primary" onClick={() => go('live')} data-narrate="Start driving"><Play size={16} /> Start driving</button>
        </>} />

      <motion.div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }} variants={stagger}>
        <Card>
          <div className="spread"><div className="stat-label row" style={{ gap: 6 }}><Timer size={13} /> Best lap · {main?.track ?? '—'}</div></div>
          <div className="stat-value mono" style={{ marginTop: 12 }}>{main ? formatLapTime(Math.min(...main.pts.map((p) => p.best))) : '—'}</div>
          <div className="spread" style={{ marginTop: 8 }}>
            <span className="stat-delta up row" style={{ gap: 4 }}><TrendingDown size={13} /> {improvement >= 0.005 ? `${formatGain(improvement)}s since start` : 'No change since start yet'}</span>
            {main && <Sparkline values={main.pts.map((p) => p.best)} invert color="#35f29a" width={90} height={30} />}
          </div>
        </Card>
        <Card>
          <div className="stat-label row" style={{ gap: 6 }}><Zap size={13} /> Driver rating</div>
          <div className="row" style={{ alignItems: 'flex-end', gap: 8, marginTop: 12 }}>
            <div className="stat-value" style={{ margin: 0 }}><AnimatedNumber value={overall} /></div>
            <span className="dim" style={{ paddingBottom: 6 }}>/ 100</span>
          </div>
          <div className="stat-delta up" style={{ marginTop: 8 }}>+{overall - firstOverall} since your first session</div>
        </Card>
        <Card>
          <div className="stat-label row" style={{ gap: 6 }}><Flame size={13} /> Practice streak</div>
          <div className="row" style={{ alignItems: 'flex-end', gap: 8, marginTop: 12 }}>
            <div className="stat-value" style={{ margin: 0 }}><AnimatedNumber value={streak} /></div>
            <span className="dim" style={{ paddingBottom: 6 }}>days</span>
          </div>
          <div className="row" style={{ gap: 4, marginTop: 12 }}>
            {Array.from({ length: 14 }, (_, i) => {
              const d = new Date(); d.setDate(d.getDate() - (13 - i))
              const on = droveDays.has(dayKey(d))
              return <motion.div key={i} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.3 + i * 0.03 }} style={{ flex: 1, height: 16, borderRadius: 4, background: on ? 'var(--grad)' : 'rgba(255,255,255,0.06)' }} />
            })}
          </div>
        </Card>
        <Card>
          <div className="stat-label row" style={{ gap: 6 }}><Trophy size={13} /> Laps logged</div>
          <div className="stat-value" style={{ marginTop: 12 }}><AnimatedNumber value={totalLaps} /></div>
          <div className="stat-delta muted" style={{ marginTop: 8 }}>{sessions.length} sessions · {progress.achievements.length} achievements</div>
        </Card>
      </motion.div>

      <motion.div className="grid" style={{ gridTemplateColumns: '1.45fr 1fr', marginTop: 18 }} variants={stagger}>
        <Card glow="rgba(255,45,85,0.07)" onClick={() => go('profile')} style={{ cursor: 'pointer' }} data-narrate="Open driver profile">
          <div className="row" style={{ gap: 14, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, minWidth: 110 }}>
              <Avatar profile={profile} size={84} />
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 700 }}>{profile.name || settings.driverName || 'Driver'}</div>
                <div className="row dim" style={{ gap: 6, justifyContent: 'center', fontSize: 11.5, marginTop: 3 }}><Flag code={profile.nationality} height={11} /> {pd.driver.ratingClass}</div>
              </div>
            </div>
            <ScoreGauge value={pd.driver.score} size={128} label="Driver Score" sub={pd.driver.sessionsUsed ? `${pd.driver.sessionsUsed} sessions` : 'Drive to unlock'} />
            <ScoreGauge value={pd.driver.rating} max={5000} size={128} label="Rating" colour="cool" sub={pd.driver.ratingClass} />
            <ScoreGauge value={pd.academy.score} size={128} label="Academy" colour="green" sub={`${pd.academy.lessonsDone} lessons`} />
            <ArrowRight size={18} className="dim" style={{ marginLeft: 'auto' }} />
          </div>
        </Card>
        <Card onClick={() => go('profile')} style={{ cursor: 'pointer' }}>
          <CardHead icon={<Flame size={16} />} title={`${pd.level.name} · this week`} right={<span className={`chip ${pd.nudge.kind === 'met' ? 'green' : pd.nudge.kind === 'on-track' ? 'cyan' : 'amber'}`}>{curWeek?.attended ?? 0}/{pd.level.daysPerWeek} days</span>} />
          <div className="row" style={{ gap: 18 }}>
            <AttendanceRing week={curWeek} size={118} level={profile.level} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{nudgeText}</div>
              <div style={{ marginTop: 12 }}><WeekStrip week={curWeek} /></div>
              <div className="dim" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.5 }}>Only minutes with a sim connected and driving count toward attendance.</div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Streak {pd.stats.currentStreak}d · best {pd.stats.bestStreak}d · {pd.stats.daysLearned} days learned</div>
            </div>
          </div>
        </Card>
      </motion.div>

      <motion.div className="grid" style={{ gridTemplateColumns: '1.55fr 1fr', marginTop: 18 }} variants={stagger}>
        <Card>
          <CardHead icon={<TrendingDown size={16} />} title={`Lap time progression · ${main?.track ?? ''}`} right={<span className="chip green">{main?.pts.length ?? 0} sessions</span>} />
          {main && main.pts.length > 1 ? (
            <LineChart height={230} series={[{ x: main.pts.map((_, i) => i), y: main.pts.map((p) => p.best), color: '#ff2d55', label: 'Best', fill: true }]}
              fmt={(v) => formatLapTime(v, 1)} xLabel={(v) => `S${Math.round(v) + 1}`} />
          ) : <div className="empty">Drive a few sessions to see your progression.</div>}
        </Card>
        <Card>
          <CardHead icon={<Zap size={16} />} title="Skill profile" right={<span className="chip cyan">vs first session</span>} />
          <div style={{ display: 'grid', placeItems: 'center' }}>
            {report && <Radar values={skillValues(report.skills)} compare={firstReport ? skillValues(firstReport.skills) : undefined} labels={SKILL_LABELS} size={270} />}
          </div>
        </Card>
      </motion.div>

      <motion.div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginTop: 18 }} variants={stagger}>
        <Card glow="rgba(34,211,238,0.08)">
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
          ) : <div className="empty">No sessions yet.</div>}
        </Card>
        <Card>
          <CardHead icon={<Sparkles size={16} />} title="This week's drill" right={<span className="chip red">W{weekIdx + 1}/48</span>} />
          <div style={{ fontFamily: 'var(--display)', fontSize: 24, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em' }}>{week.drill.title}</div>
          <p className="muted" style={{ lineHeight: 1.55, fontSize: 13 }}>{week.drill.brief}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {week.drill.targets.map((t) => <div key={t.metric} className="row" style={{ gap: 8, fontSize: 12.5 }}><span className="dot" style={{ color: 'var(--accent)' }} />{t.label}</div>)}
          </div>
          <button className="btn primary sm" style={{ marginTop: 16 }} onClick={() => go('programme')} data-narrate="Go to drill">Go to drill <ArrowRight size={14} /></button>
        </Card>
        <Card glow="rgba(255,176,32,0.08)">
          <CardHead icon={<Lightbulb size={16} />} title="Tip of the day" right={<span className="chip amber">{tip.category}</span>} />
          <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.35 }}>{tip.title}</div>
          <p className="muted" style={{ lineHeight: 1.6, fontSize: 13 }}>{tip.body}</p>
          <div className="spread" style={{ marginTop: 10 }}>
            <span className="dim" style={{ fontSize: 12 }}>Programme progress</span>
            <span className="mono" style={{ fontSize: 12 }}>{weekIdx + 1}/48 weeks</span>
          </div>
          <div style={{ marginTop: 8 }}><Bar value={(weekIdx + 1) / 48} /></div>
        </Card>
      </motion.div>

      <Card style={{ marginTop: 18 }}>
        <CardHead icon={<Timer size={16} />} title="Recent sessions" right={<button className="btn sm ghost" onClick={() => go('sessions')} data-narrate="All sessions">All sessions <ArrowRight size={14} /></button>} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          {sessions.slice(0, 4).map((s, i) => (
            <motion.button key={s.id} className="card hover" style={{ textAlign: 'left', cursor: 'pointer', padding: 16, background: 'rgba(255,255,255,0.025)' }}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.07 }} whileHover={{ y: -3 }}
              onClick={() => { selectSession(s.id); go('analysis') }} data-narrate={`${s.track}, ${relDate(s.date)}`}>
              <div className="spread"><span className="chip">{simName[s.sim]}</span><span className="dim" style={{ fontSize: 11 }}>{relDate(s.date)}</span></div>
              <div style={{ fontWeight: 600, marginTop: 12 }}>{s.track}</div>
              <div className="dim" style={{ fontSize: 12 }}>{s.car} · {s.lapCount} laps</div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 10 }}>{formatLapTime(s.bestLap)}</div>
            </motion.button>
          ))}
        </div>
      </Card>
    </Page>
  )
}
