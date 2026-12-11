import { motion } from 'framer-motion'
import { Award, CalendarCheck, Clock, Edit3, Flame, Gauge, GraduationCap, Info, Repeat, Target, Trophy, Wrench, Zap, Map as MapIcon, History } from 'lucide-react'
import { useState } from 'react'
import { AnimatedNumber, Bar, Card, CardHead, Page, PageHeader, stagger, Tabs } from '../components/ui'
import { Radar } from '../components/charts'
import { AttendanceRing, Avatar, countryName, Flag, ScoreGauge, Timeline, WeekStrip } from '../components/profile'
import { DISCIPLINES, INPUTS, SIM_OPTIONS } from '../components/ProfileForm'
import { useApp } from '../lib/store'
import { useProfileData } from '../lib/profileData'
import { fmtDuration } from '../lib/format'
import { ACHIEVEMENTS } from '@shared/programme/achievements'
import { LEVELS } from '@shared/profile/levels'
import { ICONS } from './Goals'
import { pick } from '@shared/voice/phrases'
import { TrophyCabinet } from '../components/challenges'
import { DriverPhoto } from '../components/career/photos'
import { useCareer } from '../lib/career'

const COMP_LABELS: [keyof ReturnType<typeof useProfileData>['driver']['components'], string][] = [
  ['pace', 'Pace'], ['consistency', 'Consistency'], ['cleanliness', 'Clean driving'], ['braking', 'Braking'], ['throttle', 'Throttle'], ['cornering', 'Cornering'], ['carControl', 'Car control'], ['racecraft', 'Racecraft'], ['trend', 'Trend']
]

export default function Profile() {
  const { profile, setOnboarding, go } = useApp()
  const d = useProfileData()
  const [tl, setTl] = useState<'rating' | 'score'>('rating')
  const { driver, academy, stats, weeks, level } = d
  const c = driver.components
  const radar = [c.braking, c.cornering, c.consistency, c.racecraft, c.carControl, c.throttle]
  const thisWeek = weeks[weeks.length - 1]
  const nudgeText = pick(`nudge.${d.nudge.kind}`, { target: level.daysPerWeek, remaining: d.nudge.remaining, daysLeft: d.nudge.daysLeft }).text
  const first = profile.name.split(' ')[0] || 'Driver'
  const rest = profile.name.split(' ').slice(1).join(' ')
  const career = useCareer((x) => x.st)

  return (
    <Page>
      <PageHeader eyebrow="Driver profile" title={first} accent={rest || undefined}
        subtitle={<>Every number here comes from your recorded telemetry and programme progress — stored only on this PC.</>}
        right={<button className="btn" onClick={() => setOnboarding(true)} data-narrate="Edit profile"><Edit3 size={15} /> Edit profile</button>} />

      <Card className="hero-card" hover={false} style={{ padding: 26 }}>
        <div className="hero-stripes" />
        <div className="row" style={{ gap: 30, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: 22, flex: '1 1 340px', minWidth: 0 }}>
            <Avatar profile={profile} size={128} />
            {career.started && <button onClick={() => go('career')} title="Your career driver" style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }} data-narrate="Career driver"><DriverPhoto name={profile?.name || 'Driver'} photo={career.driverPhoto ?? null} size={110} /></button>}
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 10 }}>
                <Flag code={profile.nationality} height={16} />
                <span className="dim" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{countryName(profile.nationality)}</span>
              </div>
              <div style={{ fontFamily: 'var(--display)', fontStyle: 'italic', fontWeight: 800, fontSize: 42, textTransform: 'uppercase', lineHeight: 0.95, marginTop: 6 }}>{profile.name || 'Your name'}</div>
              {profile.nickname && <div className="muted" style={{ marginTop: 2 }}>“{profile.nickname}”</div>}
              <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <span className="chip" style={{ borderColor: level.colour, color: level.colour }}><Zap size={11} /> {level.name} · {level.daysPerWeek}/wk</span>
                {driver.sessionsUsed > 0 && <span className="chip violet">{driver.ratingClass} class</span>}
                {profile.disciplines.slice(0, 3).map((x) => <span key={x} className="chip">{DISCIPLINES.find((y) => y.id === x)?.label}</span>)}
              </div>
              <div className="dim" style={{ fontSize: 12, marginTop: 10, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                <span className="row" style={{ gap: 5 }}><Wrench size={12} /> {INPUTS.find((i) => i.id === profile.rig.input)?.label}{profile.rig.wheel ? ` · ${profile.rig.wheel}` : ''}</span>
                {profile.sims.length > 0 && <span>{profile.sims.map((s) => SIM_OPTIONS.find((o) => o.id === s)?.label).join(' · ')}</span>}
              </div>
            </div>
          </div>
          <motion.div className="row" style={{ gap: 18 }} variants={stagger}>
            <div style={{ textAlign: 'center' }}>
              <ScoreGauge value={driver.score} label="Driver score" sub={driver.sessionsUsed ? `${driver.confidence} confidence` : 'drive to unlock'} size={170} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <ScoreGauge value={driver.sessionsUsed ? driver.rating : 0} max={5000} label="Apex rating" colour="cool" sub={driver.sessionsUsed ? driver.ratingClass : 'drive to unlock'} size={170} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <ScoreGauge value={academy.score} label="Academy score" colour="green" sub={`${academy.lessonsDone} lessons · ${academy.drillsPassed} drills`} size={170} />
            </div>
          </motion.div>
        </div>
      </Card>

      <motion.div className="grid" style={{ gridTemplateColumns: 'repeat(7, minmax(0,1fr))', marginTop: 18 }} variants={stagger}>
        {[
          { icon: <CalendarCheck size={13} />, label: 'Days learned', v: stats.daysLearned },
          { icon: <Flame size={13} />, label: 'Current streak', v: stats.currentStreak, suf: 'd' },
          { icon: <Award size={13} />, label: 'Best streak', v: stats.bestStreak, suf: 'd' },
          { icon: <Clock size={13} />, label: 'Seat time', v: stats.seatTime, fmt: (x: number) => fmtDuration(x) },
          { icon: <Repeat size={13} />, label: 'Laps', v: stats.laps },
          { icon: <History size={13} />, label: 'Sessions', v: stats.sessions },
          { icon: <MapIcon size={13} />, label: 'Tracks', v: stats.tracks }
        ].map((s) => (
          <Card key={s.label} style={{ padding: 16 }}>
            <div className="stat-label row" style={{ gap: 6 }}>{s.icon}{s.label}</div>
            <div className="stat-value" style={{ fontSize: 32 }}><AnimatedNumber value={s.v} format={s.fmt ?? ((x) => `${Math.round(x)}${s.suf ?? ''}`)} /></div>
          </Card>
        ))}
      </motion.div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1fr)', marginTop: 18 }}>
        <Card>
          <CardHead icon={<Gauge size={16} />} title="Skill radar" right={<span className="chip">{driver.sessionsUsed} sessions analysed</span>} />
          <div className="row" style={{ gap: 18, alignItems: 'center' }}>
            <div style={{ flex: 'none' }}><Radar values={radar} labels={['Braking', 'Cornering', 'Consistency', 'Racecraft', 'Car control', 'Throttle']} size={300} /></div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 9, minWidth: 0 }}>
              {COMP_LABELS.map(([k, label], i) => (
                <div key={k}>
                  <div className="spread" style={{ fontSize: 12, marginBottom: 4 }}><span className="muted">{label}</span><span className="mono">{Math.round(c[k])}</span></div>
                  <Bar value={c[k] / 100} delay={0.05 * i} color={k === 'trend' ? 'var(--grad-cool)' : undefined} />
                </div>
              ))}
            </div>
          </div>
          {Object.entries(driver.basis).length > 0 && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {Object.entries(driver.basis).map(([k, v]) => <div key={k} className="row dim" style={{ gap: 6, fontSize: 11.5 }}><Info size={12} /><b style={{ textTransform: 'capitalize' }}>{k}:</b> {v}</div>)}
            </div>
          )}
        </Card>
        <Card>
          <CardHead icon={<CalendarCheck size={16} />} title={`Attendance · ${level.name}`} right={<button className="btn sm ghost" onClick={() => go('settings')} data-narrate="Change learning level">Change level</button>} />
          <div className="row" style={{ gap: 22, alignItems: 'center' }}>
            <AttendanceRing week={thisWeek} level={profile.level} size={160} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, lineHeight: 1.5, marginBottom: 14 }}>{nudgeText}</div>
              <WeekStrip week={thisWeek} />
              <div className="row dim" style={{ gap: 14, fontSize: 11, marginTop: 10 }}>
                <span className="row" style={{ gap: 5 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--grad)' }} /> Counts: ≥ {level.minSessionMin} min driving</span>
                <span className="row" style={{ gap: 5 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: 'rgba(255,45,85,0.22)' }} /> Drove, under {level.minSessionMin} min</span>
              </div>
              <div className="dim" style={{ fontSize: 11, marginTop: 6, lineHeight: 1.5 }}>Time only counts while a sim is connected and driving. Having Apex open, sitting paused or in menus, and demo mode don’t count.</div>
            </div>
          </div>
          <div className="glow-line" />
          <div className="stat-label" style={{ marginBottom: 8 }}>Last 16 weeks</div>
          <div className="row" style={{ gap: 5, alignItems: 'flex-end', height: 70 }}>
            {weeks.map((w, i) => (
              <div key={w.start} title={`Week of ${w.start}: ${w.attended}/${w.target}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
                <motion.div initial={{ height: 0 }} animate={{ height: `${Math.max(6, Math.min(1, w.attended / Math.max(1, w.target)) * 100)}%` }} transition={{ delay: 0.03 * i, duration: 0.6 }}
                  style={{ borderRadius: 4, background: w.met ? 'var(--grad)' : w.complete ? 'rgba(255,255,255,0.12)' : 'rgba(255,45,85,0.35)', boxShadow: w.met ? '0 0 10px -2px var(--accent-glow)' : 'none' }} />
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 18, marginTop: 12, fontSize: 12 }}>
            <span><b className="mono">{stats.weeklyStreak}</b> <span className="dim">week streak</span></span>
            <span><b className="mono">{stats.bestWeeklyStreak}</b> <span className="dim">best</span></span>
            <span><b className="mono">{academy.weeksMissed}</b> <span className="dim">weeks missed</span></span>
          </div>
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', marginTop: 18 }}>
        <Card>
          <CardHead icon={<Zap size={16} />} title="Progress timeline" right={<Tabs id="tl" value={tl} onChange={setTl} options={[{ value: 'rating', label: 'Apex rating' }, { value: 'score', label: 'Session score' }]} />} />
          <Timeline points={driver.history.map((h) => ({ date: h.date, value: tl === 'rating' ? h.rating : h.score }))} colour={tl === 'rating' ? '#22d3ee' : '#ff2d55'} height={170} />
          <div className="spread dim" style={{ fontSize: 11, marginTop: 6 }}>
            <span>{driver.history[0] ? new Date(driver.history[0].date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}</span>
            <span>Apex Rating is an iRating-style number (1350 = new driver). It’s Apex’s own scale, not an official iRacing figure.</span>
            <span>{driver.history.length ? 'Latest' : ''}</span>
          </div>
        </Card>
        <Card>
          <CardHead icon={<GraduationCap size={16} />} title="Academy score breakdown" />
          {([['Lessons', academy.parts.lessons, `${academy.lessonsDone}/${academy.lessonsDue} due`], ['Drills passed', academy.parts.drills, `${academy.drillsPassed}/${academy.drillsDue} due`], ['Lesson quizzes', academy.parts.quizzes, academy.quizAccuracy === null ? 'none taken yet' : `${Math.round(academy.quizAccuracy * 100)}% correct`], ['Attendance', academy.parts.attendance, `${academy.weeksMet} weeks met · ${academy.weeksMissed} missed`]] as const).map(([l, v, sub], i) => (
            <div key={l} style={{ marginBottom: 12 }}>
              <div className="spread" style={{ fontSize: 12.5, marginBottom: 5 }}><span>{l} <span className="dim" style={{ fontSize: 11 }}>· {sub}</span></span><span className="mono">{Math.round(v)}</span></div>
              <Bar value={v / 100} delay={0.08 * i} color="linear-gradient(90deg,#35f29a,#22d3ee)" />
            </div>
          ))}
          {academy.testBonus > 0 && <div className="chip violet" style={{ marginTop: 4, marginRight: 6 }}>+{academy.testBonus} pts from programme tests passed</div>}
          {academy.missedPenalty > 0 && <div className="chip red" style={{ marginTop: 4 }}>−{academy.missedPenalty} pts from missed weekly targets</div>}
        </Card>
      </div>

      <div style={{ marginTop: 18 }}><TrophyCabinet /></div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)', marginTop: 18 }}>
        <Card>
          <CardHead icon={<Trophy size={16} />} title="Badges" right={<span className="chip amber">{d.badges.length}/{ACHIEVEMENTS.length}</span>} />
          <motion.div className="grid" style={{ gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 10 }} variants={stagger} initial="hidden" animate="show">
            {ACHIEVEMENTS.map((a) => {
              const on = d.badges.includes(a.id)
              const Icon = ICONS[a.icon] ?? Trophy
              const col = a.tier === 'gold' ? '#ffb020' : a.tier === 'silver' ? '#cbd5e1' : '#d97706'
              return (
                <motion.div key={a.id} className={`badge-tile ${on ? 'on' : 'locked'}`} variants={{ hidden: { opacity: 0, scale: 0.8 }, show: { opacity: on ? 1 : 0.38, scale: 1 } }} whileHover={{ y: -3 }} title={a.description}>
                  <div style={{ width: 40, height: 40, margin: '0 auto 8px', borderRadius: 12, display: 'grid', placeItems: 'center', background: on ? `${col}22` : 'rgba(255,255,255,0.04)', border: `1px solid ${on ? col : 'var(--line)'}`, boxShadow: on ? `0 0 18px -6px ${col}` : 'none' }}><Icon size={19} color={on ? col : '#6b7387'} /></div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.2 }}>{a.title}</div>
                </motion.div>
              )
            })}
          </motion.div>
        </Card>
        <Card>
          <CardHead icon={<Target size={16} />} title="My goals" right={<button className="btn sm ghost" onClick={() => go('goals')}>Planner</button>} />
          {profile.goals.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {profile.goals.map((g, i) => (
                <motion.div key={g} className="row" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} style={{ gap: 10, padding: '9px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
                  <Target size={14} color="var(--accent)" /> <span style={{ fontSize: 13 }}>{g}</span>
                </motion.div>
              ))}
            </div>
          ) : <div className="empty">No goals yet — add some in your profile.</div>}
          <div className="dim" style={{ fontSize: 11.5, marginTop: 12 }}>Member since {new Date(profile.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · {LEVELS[profile.level].weeklyMinutes} min/week recommended</div>
        </Card>
      </div>
    </Page>
  )
}
