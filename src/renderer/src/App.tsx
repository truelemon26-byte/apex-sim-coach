import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Activity, BarChart3, BookOpen, Brain, Gauge, GraduationCap, History, LayoutDashboard, Map as MapIcon, Settings as Cog, Target, Trophy, UserRound, Volume2, VolumeX, Cog as Gears, Medal, Briefcase } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Background, ease } from './components/ui'
import { Route, useApp } from './lib/store'
import { installNarration, narrateRoute, onSpeaking, say, speak, speakSequence, stopSpeaking } from './lib/voice'
import { screensQuiet } from './lib/voiceover'
import { greetingKey } from '@shared/voice/phrases'
import { attendanceWeeks } from '@shared/profile/levels'
import { attendanceNudge } from '@shared/profile/scores'
import { Avatar, Flag } from './components/profile'
import Onboarding from './components/Onboarding'
import { ErrorBoundary } from './components/ErrorBoundary'
import { installPerfLog } from './lib/perf'
import { BreakReminder } from './components/BreakReminder'
import { installA11y } from './lib/a11y'
import Profile from './pages/Profile'
import Tracks from './pages/Tracks'
import TrackBreakdown from './pages/TrackBreakdown'
import { simName } from './lib/format'
import Dashboard from './pages/Dashboard'
import Live from './pages/Live'
import Sessions from './pages/Sessions'
import Analysis from './pages/Analysis'
import Coach from './pages/Coach'
import Programme from './pages/Programme'
import Tips from './pages/Tips'
import Goals from './pages/Goals'
import SettingsPage from './pages/Settings'
import Legends from './pages/Legends'
import Mechanics from './pages/Mechanics'
import Challenges from './pages/Challenges'
import { installChallenges } from './lib/challenges'
import { ChallengeHud, ChallengeToast, RewardCelebration } from './components/challenges'
import Career from './pages/Career'
import { installCareer } from './lib/career'
import { installCup } from './lib/cup'
import { installTray } from './lib/tray'
import { CareerToast, CelebrationLayer } from './components/career/parts'
import { DamageLaunchModal } from './components/career/DamageLaunchModal'
import { UnlockRevealLayer } from './components/career/fx'
import { CareerTutorial } from './components/career/CareerTutorial'
import { Subtitles } from './components/Subtitles'
import { installCareerNarration } from './lib/careerNarration'
import { api } from './lib/api'
import { installSoundtrack, useSoundtrack } from './lib/soundtrack'
import { installPaddockAmbient } from './lib/paddockAmbient'
import { SetupWizardHost } from './components/SetupWizard'
import { KeyboardShortcuts } from './components/KeyboardShortcuts'
import { installStartupGate, useStartupRevealed } from './lib/startupGate'

const NAV: { section: string; items: { id: Route; label: string; icon: typeof Gauge }[] }[] = [
  { section: 'Drive', items: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'Driver Profile', icon: UserRound },
    { id: 'live', label: 'Live Telemetry', icon: Activity },
    { id: 'tracks', label: 'Track Library', icon: MapIcon },
    { id: 'career', label: 'Career Mode', icon: Briefcase },
    { id: 'challenges', label: 'Challenges', icon: Medal },
    { id: 'legends', label: 'Legends Challenge', icon: Trophy }
  ] },
  { section: 'Analyse', items: [
    { id: 'sessions', label: 'Sessions', icon: History },
    { id: 'analysis', label: 'Lap Analysis', icon: BarChart3 },
    { id: 'coach', label: 'Race Coach', icon: Brain }
  ] },
  { section: 'Improve', items: [
    { id: 'programme', label: '12-Month Programme', icon: GraduationCap },
    { id: 'tips', label: 'Tips Library', icon: BookOpen },
    { id: 'goals', label: 'Goals & Planner', icon: Target },
    { id: 'mechanics', label: 'Car Mechanics', icon: Gears }
  ] }
]

const PAGES: Record<Route, React.ComponentType> = { profile: Profile, tracks: Tracks, track: TrackBreakdown, dashboard: Dashboard, live: Live, sessions: Sessions, analysis: Analysis, coach: Coach, programme: Programme, tips: Tips, goals: Goals, settings: SettingsPage, legends: Legends, mechanics: Mechanics, challenges: Challenges, career: Career }

export default function App() {
  const route = useApp((s) => s.route)
  const go = useApp((s) => s.go)
  const init = useApp((s) => s.init)
  const ready = useApp((s) => s.ready)
  const settings = useApp((s) => s.settings)
  const saveSettings = useApp((s) => s.saveSettings)
  const detected = useApp((s) => s.detected)
  const statuses = useApp((s) => s.statuses)
  const callout = useApp((s) => s.callout)
  const onboarding = useApp((s) => s.onboarding)
  const profile = useApp((s) => s.profile)
  const sessions = useApp((s) => s.sessions)
  const progress = useApp((s) => s.progress)
  const [speaking, setSpeaking] = useState(false)
  // v1.5.38: music, greeting and screen narration wait for the cold-start intro to hand over (lib/startupGate.ts)
  const revealed = useStartupRevealed()
  useEffect(() => installStartupGate(api.startup), [])
  useEffect(() => { if (ready) api.startup?.rendererReady().catch(() => {}) }, [ready])
  useEffect(() => { init(); const off = installNarration(); const off2 = onSpeaking(setSpeaking); const off3 = installA11y(); const off4 = installPerfLog(); return () => { off(); off2(); off3(); off4() } }, [])
  useEffect(() => { if (ready) return installChallenges() }, [ready])
  useEffect(() => { if (ready) { const a = installCareer(), b = installCup(); return () => { a(); b() } } }, [ready])
  useEffect(() => { if (ready) return installCareerNarration() }, [ready]) // v1.5.2 recorded narration + effects
  useEffect(() => { if (ready) return installTray() }, [ready]) // v1.5.2 tray during races
  useEffect(() => {
    if (!ready || !revealed) return
    // Screenshot runs show the widget from a FIXTURE track without starting audio. Tray mode still
    // silences the real player via the audio-stop hook before the window is destroyed.
    if (api.screenshotMode) { (window as unknown as { __apexSoundtrack?: typeof useSoundtrack }).__apexSoundtrack = useSoundtrack; return }
    return installSoundtrack()
  }, [ready, revealed])
  // Phase 2 (B2): ambient paddock bed. One looping element, silent until Liam's file exists, paused while AC runs.
  useEffect(() => { if (!ready || !revealed || api.screenshotMode) return; return installPaddockAmbient(api.tray) }, [ready, revealed])
  useEffect(() => { if (ready && revealed && route !== 'track' && !onboarding) narrateRoute(route) }, [route, ready, revealed])
  // greeting + weekly attendance nudge, once per launch (after onboarding)
  const [greeted, setGreeted] = useState(false)
  useEffect(() => {
    if (!ready || !revealed || onboarding || greeted || !profile.onboarded) return
    setGreeted(true)
    const name = profile.nickname || profile.name.split(' ')[0] || settings.driverName || 'driver'
    const t = setTimeout(() => {
      // Returning from a race: the debrief is the only thing that should speak.
      if (screensQuiet()) return
      const key = greetingKey()
      const last = Number(localStorage.getItem('apex-greet-at') || 0)
      const lastKey = localStorage.getItem('apex-greet-key')
      if (lastKey === key && Date.now() - last < 6 * 3600_000) return
      localStorage.setItem('apex-greet-at', String(Date.now()))
      localStorage.setItem('apex-greet-key', key)
      say(key, { name })
      if (settings.voice.nudges) {
        const n = attendanceNudge(attendanceWeeks(sessions, progress, profile.level, 3), profile.level)
        const days = { casual: 2, semipro: 4, pro: 6 }[profile.level]
        say(`nudge.${n.kind}`, { target: days, remaining: n.remaining, daysLeft: n.daysLeft })
      }
    }, 1400)
    return () => clearTimeout(t)
  }, [ready, onboarding, revealed])
  useEffect(() => {
    if (!callout || !settings.liveCallouts) return
    if (callout.segments?.length) speakSequence(callout.segments, 'callout')
    else speak(callout.text, { priority: 'callout' })
  }, [callout?.at])
  useEffect(() => { document.body.classList.toggle('reduced', settings.reducedMotion) }, [settings.reducedMotion])
  const connected = statuses.find((s) => s.state === 'connected')
  const PageC = PAGES[route]
  const voiceOn = settings.voice.menuNarration || settings.voice.coachVoice
  const showCallout = callout && Date.now() - callout.at < 6000

  // v1.4.3: Settings → Reduce motion (or the Windows "Show animations" setting) now applies to every Framer Motion animation, not only the background
  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <Background />
      <a href="#main-content" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus() }}>Skip to content</a>
      <div className="titlebar" />
      <div className="app">
        <motion.aside className="sidebar" aria-label="Sidebar" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.7, ease }}>
          <div className="brand">
            <div className="brand-mark"><Gauge size={21} color="#fff" strokeWidth={2.4} /></div>
            <div>
              <div className="brand-name">Apex<span style={{ color: 'var(--accent)' }}>/</span>Coach</div>
              <div className="brand-sub">Zero to Pro</div>
            </div>
          </div>
          <nav aria-label="Main navigation" style={{ display: 'contents' }}>
          {NAV.map((g) => (
            <div key={g.section} role="group" aria-labelledby={`nav-${g.section}`} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div className="nav-section" id={`nav-${g.section}`}>{g.section}</div>
              {g.items.map((it) => {
                const Icon = it.icon
                const active = route === it.id || (it.id === 'tracks' && route === 'track')
                return (
                  <motion.button key={it.id} className={`nav-item ${active ? 'active' : ''}`} onClick={() => go(it.id)} whileTap={{ scale: 0.97 }} aria-current={active ? 'page' : undefined} data-narrate={it.label} data-narrate-key={`menu.${it.id}`}>
                    {active && <motion.span layoutId="nav-bg" className="nav-bg" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                    {active && <motion.span layoutId="nav-bar" className="nav-bar" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                    <Icon size={18} strokeWidth={active ? 2.3 : 1.8} />
                    {it.label}
                    {it.id === 'live' && connected && <span className="nav-badge">LIVE</span>}
                  </motion.button>
                )
              })}
            </div>
          ))}
          </nav>
          <div className="sidebar-foot">
            {profile.onboarded && (
              <button className="row" onClick={() => go('profile')} data-narrate="Your driver profile" style={{ gap: 10, padding: 6, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)', cursor: 'pointer', textAlign: 'left' }}>
                <Avatar profile={profile} size={34} ring={false} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row" style={{ gap: 6, fontSize: 12.5, fontWeight: 700 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile.name}</span><Flag code={profile.nationality} height={9} /></div>
                  <div className="dim" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{{ casual: 'Casual', semipro: 'Semi-Pro', pro: 'Professional' }[profile.level]}</div>
                </div>
              </button>
            )}
            <div className="row" style={{ gap: 10, fontSize: 12 }}>
              <span className="dot pulse" style={{ color: connected ? 'var(--green)' : detected ? 'var(--amber)' : 'var(--text-3)' }} />
              <span className="muted">{connected ? `${connected.name} connected` : detected ? `${simName[detected] ?? detected} detected` : 'No sim running'}</span>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <motion.button className={`nav-item ${route === 'settings' ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => go('settings')} data-narrate="Settings" data-narrate-key="menu.settings">
                {route === 'settings' && <motion.span layoutId="nav-bg" className="nav-bg" />}
                <Cog size={18} /> Settings
              </motion.button>
              <button className="btn ghost sm" title="Voice" onClick={() => saveSettings({ ...settings, voice: { ...settings.voice, menuNarration: !voiceOn, coachVoice: !voiceOn } })} data-narrate={voiceOn ? 'Mute voice' : 'Unmute voice'}>
                {voiceOn ? (speaking ? <span className="speaking-wave"><i /><i /><i /><i /></span> : <Volume2 size={17} />) : <VolumeX size={17} />}
              </button>
            </div>
          </div>
        </motion.aside>
        <main className="main" id="main-content" tabIndex={-1} aria-label={NAV.flatMap((g) => g.items).find((i) => i.id === route)?.label ?? (route === 'settings' ? 'Settings' : 'Main content')}>
          <AnimatePresence mode="wait">
            <motion.div key={route} style={{ position: 'absolute', inset: 0 }}
              initial={{ opacity: 0, x: 24, filter: 'blur(8px)' }} animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, x: -24, filter: 'blur(8px)' }}
              transition={{ duration: 0.38, ease }}>
              {ready ? <ErrorBoundary key={route} where={NAV.flatMap((g) => g.items).find((i) => i.id === route)?.label ?? (route === 'settings' ? 'Settings' : route === 'track' ? 'Track breakdown' : 'This screen')} onHome={() => go('dashboard')}><PageC /></ErrorBoundary> : <Loading />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <AnimatePresence>{ready && !onboarding && <ChallengeHud key="hud" />}</AnimatePresence>
      {ready && <RewardCelebration />}
      <SetupWizardHost />
      <KeyboardShortcuts />
      {ready && <ChallengeToast />}
      {ready && <CelebrationLayer />}
      {ready && <UnlockRevealLayer />}
      {ready && <CareerToast />}
      {ready && <DamageLaunchModal />}
      {ready && !onboarding && <CareerTutorial />}
      {ready && !onboarding && <BreakReminder />}
      <Subtitles />
      {ready && <JumpNotice />}
      {ready && <ContentLoadNotice />}
      <AnimatePresence>{ready && onboarding && <Onboarding key="onboarding" />}</AnimatePresence>
      <AnimatePresence>
        {showCallout && (
          <motion.div className="callout-toast" key={callout!.at} initial={{ opacity: 0, y: 30, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20 }} transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
            <div className="row" style={{ gap: 10, marginBottom: 6 }}>
              <span className="speaking-wave"><i /><i /><i /><i /></span>
              <span className="stat-label" style={{ color: 'var(--accent)' }}>Coach · {callout!.corner}</span>
              <span className="mono down" style={{ marginLeft: 'auto', fontSize: 12 }}>+{callout!.lost.toFixed(2)}s</span>
            </div>
            <div style={{ fontSize: 15, lineHeight: 1.45 }}>{callout!.text}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}

function JumpNotice() {
  const [banner, setBanner] = useState<{ phase: 'held' | 'clear'; message: string } | null>(null)
  useEffect(() => api.ac.onJump((b) => {
    setBanner(b)
    speak(b.phase === 'clear' ? 'Clear to go.' : 'Jump start. Held in the pits.', { priority: 'coach', mood: b.phase === 'clear' ? 'calm' : 'urgent' })
    if (b.phase === 'clear') window.setTimeout(() => setBanner((cur) => (cur?.phase === 'clear' ? null : cur)), 8000)
  }), [])
  if (!banner) return null
  return (
    <div data-testid="jump-start" style={{ position: 'fixed', top: 28, left: '50%', transform: 'translateX(-50%)', zIndex: 80, padding: '12px 18px', borderRadius: 12, background: banner.phase === 'clear' ? '#14301c' : '#3a2410', color: banner.phase === 'clear' ? '#8ee0a4' : '#ffc46b', fontWeight: 800, letterSpacing: 0.4 }}>
      {banner.message}
    </div>
  )
}

function ContentLoadNotice() {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => { const off = api.content?.onProgress?.((p) => {
    const msg = (p as { message?: string; done?: boolean })?.message
    setText((p as { done?: boolean })?.done ? null : (msg || 'Scanning content…'))
  }); return () => { off?.() } }, [])
  if (!text) return null
  return <div data-testid="content-load" style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 90, padding: '10px 16px', borderRadius: 10, background: '#121820', color: '#e8eef6', fontWeight: 700 }}>{text}</div>
}

function Loading() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
      <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.1)', borderTopColor: 'var(--accent)' }} />
    </div>
  )
}
