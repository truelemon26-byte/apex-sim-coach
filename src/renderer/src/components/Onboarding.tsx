// First-run onboarding: builds the driver profile in six animated steps.
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Flag as FlagIcon, Gauge, Rocket, Sparkles, Target, User, Wrench } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DriverProfile, LearningLevel } from '@shared/types'
import { LEVELS } from '@shared/profile/levels'
import { useApp } from '../lib/store'
import { say } from '../lib/voice'
import { Avatar, countryName, Flag, LevelCard } from './profile'
import { Chip, CountryPicker, DISCIPLINES, GOAL_PRESETS, IdentityFields, RigFields, SIM_OPTIONS, toggleIn } from './ProfileForm'
import { ease } from './ui'

const STEPS = [
  { id: 'you', title: 'Who’s driving?', icon: User, sub: 'Your name and how you look on the grid.' },
  { id: 'nation', title: 'Racing for', icon: FlagIcon, sub: 'Your country. A new career starts on the regional circuits there.' },
  { id: 'rig', title: 'Sims & rig', icon: Wrench, sub: 'What you drive and what you drive it with.' },
  { id: 'style', title: 'Your racing', icon: Gauge, sub: 'Where you want to race and where you’re starting from.' },
  { id: 'level', title: 'Learning level', icon: Sparkles, sub: 'How many days a week you’ll commit. You can change it any time.' },
  { id: 'goals', title: 'Goals', icon: Target, sub: 'What does “pro” look like for you?' }
] as const

export default function Onboarding() {
  const { profile, saveProfile, setOnboarding, settings, saveSettings } = useApp()
  const [p, setP] = useState<DriverProfile>({ ...profile, name: profile.name || settings.driverName || '' })
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [custom, setCustom] = useState('')
  useEffect(() => { const t = setTimeout(() => say('profile.welcome', { name: (p.name || 'driver').split(' ')[0] }), 500); return () => clearTimeout(t) }, [])
  const S = STEPS[step]
  const countryOk = /^[A-Z]{2}$/.test(p.nationality)
  const canNext = (step !== 0 || p.name.trim().length > 1) && (S.id !== 'nation' || countryOk)
  const go = (d: number) => { setDir(d); setStep((s) => Math.max(0, Math.min(STEPS.length - 1, s + d))) }
  const finish = async () => {
    if (!/^[A-Z]{2}$/.test(p.nationality)) { setDir(-1); setStep(STEPS.findIndex((s) => s.id === 'nation')); return }
    const done = { ...p, onboarded: true, created: p.created || new Date().toISOString() }
    await saveProfile(done)
    await saveSettings({ ...settings, driverName: p.nickname || p.name.split(' ')[0] })
    say('profile.done')
    setOnboarding(false)
  }
  const pickLevel = (l: LearningLevel) => { setP({ ...p, level: l }); say('level.set', { level: LEVELS[l].name, days: LEVELS[l].daysPerWeek }) }

  return (
    <motion.div className="onboard-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
      <motion.div className="onboard" initial={{ opacity: 0, y: 30, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.6, ease }}>
        <div className="onboard-side">
          <div className="brand" style={{ padding: '0 0 26px' }}>
            <div className="brand-mark"><Rocket size={19} color="#fff" /></div>
            <div><div className="brand-name">Apex<span style={{ color: 'var(--accent)' }}>/</span>Coach</div><div className="brand-sub">Driver registration</div></div>
          </div>
          {STEPS.map((s, i) => {
            const Icon = s.icon
            const state = i < step ? 'done' : i === step ? 'now' : 'todo'
            return (
              <button key={s.id} className={`onboard-step ${state}`} onClick={() => { if (i < step || canNext) { setDir(i > step ? 1 : -1); setStep(i) } }}>
                <span className="onboard-step-ico">{state === 'now' && <motion.span layoutId="ob-dot" className="onboard-step-glow" />}<Icon size={15} /></span>
                <span>{s.title}</span>
              </button>
            )
          })}
          <div style={{ marginTop: 'auto' }}>
            <div className="glow-line" />
            <div className="row" style={{ gap: 12 }}>
              <Avatar profile={p} size={46} ring={false} />
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 7, fontWeight: 700 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name || 'New driver'}</span><Flag code={p.nationality} height={11} /></div>
                <div className="dim" style={{ fontSize: 11.5 }}>{LEVELS[p.level].name} · {LEVELS[p.level].daysPerWeek} days/week</div>
              </div>
            </div>
          </div>
        </div>
        <div className="onboard-main">
          <div className="eyebrow">Step {step + 1} of {STEPS.length}</div>
          <div style={{ height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.06)', margin: '12px 0 18px', overflow: 'hidden' }}>
            <motion.div animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ duration: 0.6, ease }} style={{ height: '100%', background: 'var(--grad)' }} />
          </div>
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div key={S.id} custom={dir} initial={{ opacity: 0, x: 40 * dir, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, x: -40 * dir, filter: 'blur(6px)' }} transition={{ duration: 0.38, ease }} style={{ flex: 1, minHeight: 0 }}>
              <h1 className="title" style={{ fontSize: 44 }}>{S.title}</h1>
              <div className="subtitle" style={{ marginBottom: 22 }}>{S.sub}</div>
              {S.id === 'you' && <IdentityFields p={p} set={setP} />}
              {S.id === 'nation' && (
                <div>
                  <div className="row" style={{ gap: 12, marginBottom: 16 }}><Flag code={p.nationality} height={30} /><div style={{ fontFamily: 'var(--display)', fontSize: 26, fontWeight: 700, textTransform: 'uppercase', fontStyle: 'italic' }}>{p.nationality ? countryName(p.nationality) : 'Choose your country'}</div></div>
                  <CountryPicker value={p.nationality} onChange={(c) => setP({ ...p, nationality: c })} height={280} />
                  {!countryOk && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>Pick a country. Your first season is the regional championship there.</div>}
                </div>
              )}
              {S.id === 'rig' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div>
                    <div className="stat-label" style={{ marginBottom: 10 }}>Sims you play</div>
                    <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>{SIM_OPTIONS.map((s) => <Chip key={s.id} on={p.sims.includes(s.id)} onClick={() => setP({ ...p, sims: toggleIn(p.sims, s.id) })}>{s.label}</Chip>)}</div>
                  </div>
                  <RigFields p={p} set={setP} />
                </div>
              )}
              {S.id === 'style' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                  <div>
                    <div className="stat-label" style={{ marginBottom: 10 }}>Discipline focus</div>
                    <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>{DISCIPLINES.map((d) => <Chip key={d.id} on={p.disciplines.includes(d.id)} onClick={() => setP({ ...p, disciplines: toggleIn(p.disciplines, d.id) })}>{d.label}</Chip>)}</div>
                  </div>
                  <div>
                    <div className="stat-label" style={{ marginBottom: 10 }}>Experience so far</div>
                    <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 10 }}>
                      {([['none', 'Brand new', 'Never really raced a sim'], ['casual', 'Casual', 'Played racing games for fun'], ['some-racing', 'Some racing', 'Done a few online races']] as const).map(([id, t, sub]) => (
                        <motion.button key={id} whileHover={{ y: -2 }} onClick={() => setP({ ...p, experience: id })} data-narrate={t}
                          style={{ textAlign: 'left', padding: 14, borderRadius: 12, cursor: 'pointer', color: 'inherit', border: `1px solid ${p.experience === id ? 'var(--accent)' : 'var(--line-hi)'}`, background: p.experience === id ? 'rgba(255,45,85,0.12)' : 'rgba(255,255,255,0.03)' }}>
                          <div style={{ fontWeight: 700 }}>{t}</div><div className="dim" style={{ fontSize: 12, marginTop: 3 }}>{sub}</div>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {S.id === 'level' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(['casual', 'semipro', 'pro'] as LearningLevel[]).map((l) => <LevelCard key={l} level={l} active={p.level === l} onClick={() => pickLevel(l)} />)}
                  <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>A day only counts while a sim is connected and driving. Time is counted in minutes connected, not how long Apex is open, and demo mode doesn't count. Missing your weekly target lowers your Academy Score and breaks your weekly streak. Higher levels also scale drills up and tighten targets.</div>
                </div>
              )}
              {S.id === 'goals' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>{[...GOAL_PRESETS, ...p.goals.filter((g) => !GOAL_PRESETS.includes(g))].map((g) => <Chip key={g} on={p.goals.includes(g)} onClick={() => setP({ ...p, goals: toggleIn(p.goals, g) })}>{g}</Chip>)}</div>
                  <div className="row">
                    <input className="input" placeholder="Add your own goal…" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) { setP({ ...p, goals: [...p.goals, custom.trim()] }); setCustom('') } }} />
                    <button className="btn" onClick={() => { if (custom.trim()) { setP({ ...p, goals: [...p.goals, custom.trim()] }); setCustom('') } }}>Add</button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="spread" style={{ marginTop: 20 }}>
            <button className="btn ghost" onClick={() => (step ? go(-1) : countryOk ? setOnboarding(false) : setStep(STEPS.findIndex((s) => s.id === 'nation')))} data-narrate={step ? 'Back' : 'Skip for now'}>{step ? <><ArrowLeft size={15} /> Back</> : 'Skip for now'}</button>
            {step < STEPS.length - 1
              ? <button className="btn primary" disabled={!canNext} onClick={() => go(1)} data-narrate="Next">Next <ArrowRight size={15} /></button>
              : <button className="btn primary" onClick={finish} data-narrate="Finish and start racing"><Rocket size={15} /> Start racing</button>}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
