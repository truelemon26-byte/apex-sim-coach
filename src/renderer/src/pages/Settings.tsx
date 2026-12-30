import { APP_TITLE } from '@shared/appVersion'
import { DEFAULT_EXPRESSIVENESS, DEFAULT_REVERB, EXPRESSIVENESS_LABEL, REVERB_LABEL, type Expressiveness, type ReverbLevel } from '@shared/voice/expression'
import { motion } from 'framer-motion'
import { Skull } from 'lucide-react'
import { TrophyInstaller } from '../components/career/TrophyInstaller'
import { useTrophyModels } from '../lib/trophyModels'
import { TROPHY_SOURCES } from '@shared/career/trophyInstall'
import { careerModeLabel, isHardcore, setHardcore } from '@shared/career/hardcore'
import { useCareer } from '../lib/career'
import { Flag, Gauge, Save as SaveIcon } from 'lucide-react'
import { TRYOUT, cupOptions, DEFAULT_PRACTICE_MIN, DEFAULT_QUALIFYING_MIN, SESSION_MINUTES, sessionMinutes, buildPool, TRACK_TYPE_LABEL, SERIES_GROUP, isCompleteCircuit, difficultyReport, setClassTrim, setClassLock, AI_TRIM_MIN, AI_TRIM_MAX } from '@shared/career'
import { Car } from 'lucide-react'
import { NO_TWO_REAL, TWO_REAL, TWO_REAL_CREDITS, TRAFFIC_TRACK_TYPES, classifyLayout, freeRoamOf, fmtMiles, mapTitleFor } from '@shared/career'
import { twoRealStatus } from '../lib/acCareer'
import { TrayModeCard } from '../components/TrayModeCard'
import { balanceOptionsFrom, BALANCE_CAPS, TOLERANCE_CHOICES } from '@shared/career/balance'
import { Scale } from 'lucide-react'
import { Bot, Box, Cable, Database, Download, FolderOpen, GraduationCap, Mic, Monitor, PackagePlus, Play, Radio, Sparkles, Timer, Trash2, User, Volume2 } from 'lucide-react'
import { DISPLAY_MODE_LABEL, DISPLAY_MODES, normaliseDisplayMode } from '@shared/displayMode'
import { TrackPackInstaller } from '../components/tracks/TrackPackInstaller'
import { LevelCard } from '../components/profile'
import { LEVELS } from '@shared/profile/levels'
import { useEffect, useMemo, useState } from 'react'
import { Card, CardHead, Page, PageHeader, Tabs, Toggle, stagger } from '../components/ui'
import { HardwareSetup } from './HardwareSetup'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { say, speak, stopSpeaking } from '../lib/voice'
import { VoicePicker } from '../components/VoicePicker'
import { VoiceoverCard } from '../components/VoiceoverSettings'
import { CareerBackupsCard } from '../components/CareerBackupsCard'
import { SetupWizardCard } from '../components/SetupWizard'
import { CAREER_SETTINGS_SECTIONS, careerAnchorId, scrollToCareerSection, takePendingCareerSection, type CareerSettingsSection } from '../lib/careerSettingsNav'
import { useCalm } from '../lib/motion'
import { CloudSun } from 'lucide-react'
import { PURE, SEASON_LABEL, calendarDate, fmtDay, seasonFor } from '@shared/career'
import { usePureStatus } from '../components/career/conditions'
import { GridPanel } from './career/Tryout'
import { DEFAULT_GRID, MAX_DRIVERS, MIN_DRIVERS, MIN_TEAM_DRIVERS, setGridSize } from '@shared/career'
import type { Recommendation } from '@shared/bench'
import { voicesInGroup } from '@shared/voice/registry'
import type { LearningLevel, Settings } from '@shared/types'
import { CREW_CHIEF_GAMES } from '@shared/crewchief'

interface VoiceStatus {
  kokoro: { installed: boolean; loaded: boolean; loading: boolean; error: string | null; sizeMb: number }
  kokoroVoices: Record<string, { label: string; grade: string }>
  piper: { engine: boolean; voices: Record<string, boolean>; platformSupported: boolean }
  voices: Record<string, { label: string; licence: string; sizeMb: number }>
  packs: { id: string; name: string; author?: string; licence?: string; description?: string; clipCount: number }[]
  packsDir: string
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="spread" style={{ padding: '13px 0', borderBottom: '1px solid var(--line)' }}>
      <div><div style={{ fontWeight: 600, fontSize: 13.5 }}>{label}</div>{hint && <div className="dim" style={{ fontSize: 12, marginTop: 3, maxWidth: 440, lineHeight: 1.45 }}>{hint}</div>}</div>
      <div className="row" style={{ flex: 'none' }}>{children}</div>
    </div>
  )
}

export default function SettingsPage() {
  const { settings, saveSettings, refreshSessions, profile, saveProfile, openHardware, settingsTab, setSettingsTab } = useApp()
  const [vs, setVs] = useState<VoiceStatus | null>(null)
  const [prog, setProg] = useState<{ label: string; pct: number } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [packsOpen, setPacksOpen] = useState(false)
  const [info, setInfo] = useState<{ version: string; platform: string; dataDir: string } | null>(null)
  const refresh = () => api.voice.status().then((s) => setVs(s as VoiceStatus))
  useEffect(() => { refresh(); api.app.info().then((i) => setInfo(i as typeof info)); const off = api.voice.onProgress((p) => setProg(p as { label: string; pct: number })); return () => { off() } }, [])
  const set = (patch: Partial<Settings>) => saveSettings({ ...settings, ...patch })
  const setVoice = (patch: Partial<Settings['voice']>) => saveSettings({ ...settings, voice: { ...settings.voice, ...patch } })
  const v = settings.voice
  const piperInstalled = !!(vs?.piper.engine && vs.piper.voices[v.piperVoice])
  const activeEngine = v.engine === 'system' ? 'system' : vs?.kokoro.installed && v.engine === 'kokoro' ? 'kokoro' : piperInstalled ? 'piper' : vs?.kokoro.installed ? 'kokoro' : 'system'
  const test = () => { stopSpeaking(); speak('Right, nice lap. You’re braking about ten metres early into the hairpin, so try the next board and trail it in. Lovely.', { priority: 'coach' }) }
  const run = async (fn: () => Promise<unknown>) => {
    setErr(null); setProg({ label: 'Starting…', pct: 0 })
    try { await fn(); await refresh(); say('greet.afternoon', { name: profile.nickname || profile.name.split(' ')[0] || 'driver' }) }
    catch (e) { setErr((e as Error).message.replace(/^Error invoking remote method '[^']+': /, '')) }
    setProg(null)
  }
  const install = () => run(() => api.voice.install(v.piperVoice))
  const installK = () => run(() => api.voice.installKokoro())
  const [ccNote, setCcNote] = useState<string | null>(null)
  const [ccBusy, setCcBusy] = useState(false)
  const [ccExe, setCcExe] = useState<string | null>(null)
  useEffect(() => { api.crewchief.status().then((s) => setCcExe(s.exe)).catch(() => setCcExe(null)) }, [settings.crewChief?.exe])
  const ccGame = CREW_CHIEF_GAMES.some((g) => g.id === settings.crewChief?.game) ? settings.crewChief!.game! : 'ASSETTO_64BIT'
  const calibrateCrew = async () => {
    setCcBusy(true); setCcNote(null)
    try {
      const r = await api.crewchief.calibrate(ccGame)
      set({ crewChief: { ...(settings.crewChief ?? {}), game: ccGame, calibrated: r.ok } })
      setCcNote(r.note)
    } catch (e) { setCcNote((e as Error).message) }
    setCcBusy(false)
  }

  return (
    <Page>
      <PageHeader eyebrow="Preferences" title="Settings" subtitle="Everything is stored locally on this PC. Nothing is uploaded anywhere unless you enable the optional AI coach."
        right={<div data-testid="settings-sections"><Tabs id="settings-section" value={settingsTab} onChange={setSettingsTab} options={[{ value: 'general', label: 'General' }, { value: 'hardware', label: 'Wheel & Hardware' }]} /></div>} />
      {settingsTab === 'hardware' ? <HardwareSetup /> : <>
      <motion.div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }} variants={stagger}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <SetupWizardCard />
          <Card hover={false}>
            <CardHead icon={<GraduationCap size={16} />} title="Learning level" right={<span className="chip" style={{ color: LEVELS[profile.level].colour, borderColor: LEVELS[profile.level].colour }}>{LEVELS[profile.level].weeklyMinutes} min / week min</span>} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(['casual', 'semipro', 'pro'] as LearningLevel[]).map((l) => <LevelCard key={l} level={l} compact active={profile.level === l} onClick={() => { saveProfile({ ...profile, level: l }); say('level.set', { level: LEVELS[l].name, days: LEVELS[l].daysPerWeek }) }} />)}
            </div>
            <div className="dim" style={{ fontSize: 12, lineHeight: 1.55, marginTop: 12 }}>Your plan never caps racing, driving or time in the app. It only sets a weekly minimum: {LEVELS[profile.level].weeklyMinutes} minutes of connected sim time. Fall short and your driver score starts to drop. Drive more than that and nothing is taken away. A day only counts while a sim is connected and sending live telemetry — not while Apex is open, paused, in menus, or in demo mode.</div>
            <Row label="Coach nudges" hint="Spoken reminders about your weekly target and streaks when you open the app."><Toggle on={v.nudges} onChange={(x) => setVoice({ nudges: x })} label="Coach nudges" /></Row>
          </Card>

          <Card hover={false}>
            <CardHead icon={<Mic size={16} />} title="Voice · Profile Settings" right={<span className="chip green">Local voice</span>} />
            <div style={{ padding: '4px 0 16px', borderBottom: '1px solid var(--line)', marginBottom: 4 }} data-testid="narration-local">
              <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>Narrator · recorded clips and Kokoro</div>
              <div className="dim" style={{ fontSize: 12, lineHeight: 1.45 }}>Menus and briefings play the pre-recorded clips. Lines that change with your data (names, lap times) are spoken by the local Kokoro voice on this PC. Nothing is sent to a voice service.</div>
            </div>
            <Row label="Menu narration" hint="Speaks screens, menus and buttons as you navigate."><Toggle on={v.menuNarration} onChange={(x) => setVoice({ menuNarration: x })} label="Menu narration" /></Row>
            <Row label="Coach voice" hint="Speaks debriefs, lesson read-outs and live corner callouts."><Toggle on={v.coachVoice} onChange={(x) => setVoice({ coachVoice: x })} label="Coach voice" /></Row>
            <Row label={`Narrator volume · ${Math.round(v.volume * 100)}%`} hint="The live coach and menu voice. Career audio has the same slider."><input type="range" min={0} max={1} step={0.05} value={v.volume} data-testid="voice-narrator-volume" onChange={(e) => setVoice({ volume: +e.target.value })} style={{ width: 200 }} aria-label="Narrator volume" /></Row>
            <Row label={`Speed · ${v.rate.toFixed(2)}×`} hint="1.2× sounds natural for coaching; go higher for snappier callouts."><input type="range" min={0.8} max={1.6} step={0.05} value={v.rate} onChange={(e) => setVoice({ rate: +e.target.value })} style={{ width: 200 }} /></Row>
            <Row label="Expressiveness" hint="Excited for a PB or a win, calm for coaching, urgent for warnings. Live spotter calls always stay short and dry. Off = the old flat read.">
              <select className="input" style={{ width: 220 }} value={v.expressiveness ?? DEFAULT_EXPRESSIVENESS} onChange={(e) => setVoice({ expressiveness: e.target.value as Expressiveness })} data-testid="voice-expressiveness">
                {(Object.keys(EXPRESSIVENESS_LABEL) as Expressiveness[]).map((k) => <option key={k} value={k}>{EXPRESSIVENESS_LABEL[k]}</option>)}
              </select>
            </Row>
            <Row label="Voice reverb" hint="Room sound on coach and menu lines (a generated impulse response, mixed wet/dry). Spotter calls stay dry so they cut through.">
              <select className="input" style={{ width: 220 }} value={v.reverb ?? DEFAULT_REVERB} onChange={(e) => setVoice({ reverb: e.target.value as ReverbLevel })} data-testid="voice-reverb">
                {(Object.keys(REVERB_LABEL) as ReverbLevel[]).map((k) => <option key={k} value={k}>{REVERB_LABEL[k]}</option>)}
              </select>
            </Row>
            {err && <div className="chip red" style={{ marginTop: 10, whiteSpace: 'normal' }}>{err}</div>}
          </Card>

          <Card hover={false}>
            <CardHead icon={<User size={16} />} title="Driver" />
            <Row label="Name"><input className="input" style={{ width: 220 }} value={settings.driverName} onChange={(e) => set({ driverName: e.target.value })} /></Row>
            <Row label="Units"><Tabs id="units" value={settings.units} onChange={(x) => set({ units: x })} options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} /></Row>
            <Row label="Programme start" hint="Your current week is calculated from this date."><input type="date" className="input" style={{ width: 170 }} value={settings.programmeStart.slice(0, 10)} onChange={(e) => { const d = new Date(e.target.value); if (e.target.value && !Number.isNaN(d.getTime())) set({ programmeStart: d.toISOString() }) }} /></Row>
            <Row label="Break reminders" hint="While a sim is connected, the coach reminds you to take a short break after this long. Short, focused sessions beat long tired ones.">
              <select className="input" style={{ width: 150 }} value={settings.breakReminderMin ?? 60} onChange={(e) => set({ breakReminderMin: +e.target.value })} aria-label="Break reminder interval">
                {[[45, 'Every 45 min'], [60, 'Every 60 min'], [90, 'Every 90 min'], [120, 'Every 2 hours'], [0, 'Off']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Row>
            <Row label="Reduce motion" hint="Turns off the background, page transitions and decorative animations across the whole app (career reveals included). Windows’ own “Show animations” setting is also respected."><Toggle on={settings.reducedMotion} onChange={(x) => set({ reducedMotion: x })} label="Reduce motion" /></Row>
            <Row label="Play startup intro video" hint="Plays the Apex Career Sim intro while the app loads and configures telemetry, then opens the dashboard in windowed fullscreen. Press Esc or click to skip it. With Reduce motion on, a still launch card is shown instead."><Toggle on={settings.startupIntro !== false} onChange={(x) => set({ startupIntro: x })} label="Play startup intro video" /></Row>
            <Row label="Display mode" hint="Windowed: a normal resizable window you can move, resize, minimise and close. Windowed Borderless: fills the whole screen without using exclusive fullscreen (the default). Fullscreen: exclusive fullscreen. Changes apply straight away and are remembered next time Apex starts. F11 or Alt+Enter toggles Fullscreen.">
              <div data-testid="display-mode">
                <Tabs id="display-mode" value={normaliseDisplayMode(settings.displayMode)} onChange={(x) => set({ displayMode: x })} options={DISPLAY_MODES.map((m) => ({ value: m, label: DISPLAY_MODE_LABEL[m] }))} />
              </div>
            </Row>
            <Row label="Rescan content" hint="Cars, tracks, skins and mods are scanned while Apex starts and again before a session if those folders changed. Use this after installing content. Nothing is scanned while a race is running.">
              <button className="btn" data-testid="rescan-content" onClick={() => { void api.content.rescan?.() }}>Rescan content</button>
            </Row>
          </Card>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card hover={false}>
            <CardHead icon={<Bot size={16} />} title="AI coach chat (optional)" right={settings.llm.enabled && settings.llm.apiKey ? <span className="chip green">On</span> : <span className="chip">Off · offline engine</span>} />
            <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.55, marginBottom: 6 }}>The coaching engine works fully offline. Optionally connect any OpenAI-compatible API with your own key for free-form chat — it only receives the engine's findings for the session you ask about. The key stays on this PC: it's encrypted with your Windows account (DPAPI) in the local settings file and only sent to the URL above.</div>
            <Row label="Enable AI chat"><Toggle on={settings.llm.enabled} onChange={(x) => set({ llm: { ...settings.llm, enabled: x } })} label="AI chat" /></Row>
            <Row label="Base URL"><input className="input" style={{ width: 260 }} value={settings.llm.baseUrl} onChange={(e) => set({ llm: { ...settings.llm, baseUrl: e.target.value } })} /></Row>
            <Row label="API key"><input className="input" type="password" style={{ width: 260 }} placeholder="sk-…" value={settings.llm.apiKey} onChange={(e) => set({ llm: { ...settings.llm, apiKey: e.target.value } })} /></Row>
            <Row label="Model"><input className="input" style={{ width: 260 }} value={settings.llm.model} onChange={(e) => set({ llm: { ...settings.llm, model: e.target.value } })} /></Row>
          </Card>

          <Card hover={false} data-testid="settings-track-packs">
            <CardHead icon={<PackagePlus size={16} />} title="Assetto Corsa track packs" />
            <Row label="Install track packs" hint="Reads the .zip, .7z and .rar packs in a folder you choose, shows the tracks inside with their lengths, and installs the ones you tick into AC. Stock files are never replaced; anything overwritten is backed up first.">
              <button className="btn primary" onClick={() => setPacksOpen(true)} data-narrate="Install track packs"><PackagePlus size={14} /> Install track packs</button>
            </Row>
            {settings.trackPackFolder && <div className="dim" style={{ fontSize: 11.5, paddingTop: 8 }}>Last folder: {settings.trackPackFolder}</div>}
          </Card>
          <TrackPackInstaller open={packsOpen} onClose={() => setPacksOpen(false)} />

          <Card hover={false}>
            <CardHead icon={<Radio size={16} />} title="Telemetry" />
            <Row label="Auto-detect running sim"><Toggle on={settings.autoDetect} onChange={(x) => set({ autoDetect: x })} label="Auto detect" /></Row>
            <Row label="Live corner callouts" hint="After each lap the coach speaks the corner where you lost most time."><Toggle on={settings.liveCallouts} onChange={(x) => set({ liveCallouts: x })} label="Live callouts" /></Row>
            {(Object.keys(settings.ports) as (keyof Settings['ports'])[]).map((k) => (
              <Row key={k} label={`${{ f1: 'F1 23/24/25', forza: 'Forza', gt7: 'GT7 (receive)', outgauge: 'OutGauge (BeamNG/LFS)', dirt: 'DiRT / Codemasters' }[k]} UDP port`}>
                <PortInput value={settings.ports[k]} onCommit={(p) => set({ ports: { ...settings.ports, [k]: p } })} />
              </Row>
            ))}
            <Row label="PlayStation IP (GT7)"><input className="input mono" style={{ width: 160 }} value={settings.gt7Ip} onChange={(e) => set({ gt7Ip: e.target.value })} /></Row>
          </Card>

          <Card hover={false} data-testid="settings-crew-chief">
            <CardHead icon={<Radio size={16} />} title="Crew Chief" right={settings.crewChief?.calibrated ? <span className="chip green">Starts with Apex</span> : undefined} />
            <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Pick the simulator, then calibrate. Apex sets that game in the Crew Chief desktop app. Once calibrated, Crew Chief starts with Apex every time, the same way Content Manager does.</div>
            <label className="field" style={{ marginTop: 12 }}>
              Simulator
              <select className="input" data-testid="crewchief-game" value={ccGame} onChange={(e) => set({ crewChief: { ...(settings.crewChief ?? {}), game: e.target.value } })} aria-label="Crew Chief simulator">
                {CREW_CHIEF_GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <button className="btn primary" style={{ marginTop: 10 }} disabled={ccBusy} onClick={calibrateCrew} data-testid="crewchief-calibrate" data-narrate="Calibrate Crew Chief">{ccBusy ? 'Calibrating…' : 'Calibrate'}</button>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>{ccExe ? `Found ${ccExe}` : 'CrewChiefV4.exe was not found in the usual install folder.'}</div>
            <Row label="CrewChiefV4.exe" hint="Only needed if Crew Chief is installed somewhere else.">
              <input className="input" style={{ width: 260 }} placeholder="C:\Program Files (x86)\Britton IT Ltd\CrewChiefV4\CrewChiefV4.exe" value={settings.crewChief?.exe ?? ''} onChange={(e) => set({ crewChief: { ...(settings.crewChief ?? {}), game: ccGame, exe: e.target.value } })} aria-label="Crew Chief executable" />
            </Row>
            {ccNote && <div className="chip" style={{ marginTop: 8, whiteSpace: 'normal' }} data-testid="crewchief-note">{ccNote}</div>}
            <Row label={`Crew Chief boost · ${Math.round((settings.crewChief?.boost ?? 1) * 100)}%`} hint="Crew Chief’s own volume stops at 100%. This raises messages to that ceiling and scales the TTS and spotter boosts above their defaults, up to 200%.">
              <input type="range" min={1} max={2} step={0.05} value={settings.crewChief?.boost ?? 1} data-testid="crewchief-boost" onChange={(e) => set({ crewChief: { ...(settings.crewChief ?? {}), boost: +e.target.value } })} style={{ width: 180 }} aria-label="Crew Chief boost" />
            </Row>
            <Row label={`Engine / game volume · ${Math.round((settings.engineVolume ?? 0.6) * 100)}%`} hint="While Assetto Corsa is running, Apex lowers the game’s Windows volume to this level and sets Spotify and Crew Chief to 100%. SpotWheel’s wheel buttons still change Spotify. The original levels come back when the session ends.">
              <input type="range" min={0.1} max={1} step={0.05} value={settings.engineVolume ?? 0.6} data-testid="engine-volume" onChange={(e) => set({ engineVolume: +e.target.value })} style={{ width: 180 }} aria-label="Engine volume" />
            </Row>
          </Card>

          <Card hover={false}>
            <CardHead icon={<Cable size={16} />} title="SimHub" right={<button className="btn sm" onClick={() => openHardware('simhub')} data-narrate="SimHub setup guide">Setup guide</button>} />
            <Row label="Use SimHub" hint="Reads SimHub’s web API so any game SimHub supports can feed Apex. Native connectors take priority when both are running."><Toggle on={settings.simhub.enabled} onChange={(x) => set({ simhub: { ...settings.simhub, enabled: x } })} label="SimHub" /></Row>
            <Row label="Host"><input className="input mono" style={{ width: 160 }} value={settings.simhub.host} onChange={(e) => set({ simhub: { ...settings.simhub, host: e.target.value } })} /></Row>
            <Row label="Port" hint="SimHub’s web server port (default 8888)."><PortInput value={settings.simhub.port} onCommit={(p) => set({ simhub: { ...settings.simhub, port: p } })} /></Row>
            <Row label={`Poll rate · ${settings.simhub.rateHz} Hz`}><input type="range" min={10} max={60} step={5} value={settings.simhub.rateHz} onChange={(e) => set({ simhub: { ...settings.simhub, rateHz: +e.target.value } })} style={{ width: 160 }} /></Row>
          </Card>

          <Card hover={false}>
            <CardHead icon={<Database size={16} />} title="Data" />
            <Row label="Simulated data" hint="Apex only shows laps recorded from your sims. Demo sessions from the Live screen are never saved or counted; this clears any left over from older versions.">
              <button className="btn sm" onClick={async () => { await api.sessions.removeDemo(); refreshSessions() }} data-narrate="Remove demo data"><Trash2 size={14} /> Remove</button>
              {api.fixtureData && <button className="btn sm" onClick={async () => { await api.sessions.restoreDemo(); refreshSessions() }} data-narrate="Restore demo data"><Sparkles size={14} /> Add FIXTURE demo data (dev)</button>}
            </Row>
            <div className="dim" style={{ fontSize: 12, marginTop: 12, lineHeight: 1.6 }}>{APP_TITLE} · {info?.platform}<br />Data folder: <span className="mono" style={{ userSelect: 'text' }}>{info?.dataDir}</span></div>
            <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn sm" onClick={() => api.app.openData()} data-narrate="Open data folder"><FolderOpen size={14} /> Open data folder</button><span className="dim" style={{ fontSize: 11.5 }}>Back this folder up to keep your sessions, career and progress.</span></div>
          </Card>
          <div className="row dim" style={{ gap: 8, fontSize: 11.5 }}><Volume2 size={13} />Voices: Kokoro-82M (Apache-2.0, hexgrad) via kokoro-js; Piper voices Cori (public domain), Northern English Male (CC BY-SA 4.0), Alba (CC BY 4.0), Jenny (Dioco) (attribution required, commercial use OK) and Alan (Mycroft AI, all rights reserved — non-commercial). Phonemes by espeak-ng (GPL-3.0).</div>
        </div>
      </motion.div>
      <CareerSettingsSection settings={settings} set={set} save={saveSettings} />
      </>}
    </Page>
  )
}

/**
 * 1.5.0-demo Settings → Career: every career option in one place (career screens only link here with a cog).
 * Cards are grouped General & saves · Grid & benchmark · Grid balance · Clubman Cup · 2REAL traffic · Free roam ·
 * Trophies · Audio · Performance.
 */
function CareerSettingsSection({ settings, set, save }: { settings: Settings; set: (p: Partial<Settings>) => void; save: (s: Settings) => void }) {
  const calm = useCalm()
  useEffect(() => { const p = takePendingCareerSection(); if (p) { const t = setTimeout(() => scrollToCareerSection(p, calm), 120); return () => clearTimeout(t) } }, [])
  const at = (id: CareerSettingsSection, el: React.ReactNode) => <div id={careerAnchorId(id)} data-career-section={id} style={{ display: 'flex', flexDirection: 'column', gap: 18, scrollMarginTop: 24 }}>{el}</div>
  return (
    <section id="settings-career" data-testid="settings-career" style={{ marginTop: 34, scrollMarginTop: 24 }}>
      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 14, padding: '14px 18px', marginBottom: 16, background: 'linear-gradient(100deg, #0b0e15 0%, #131a27 60%, #1b1220 100%)', border: '1px solid var(--line)' }}>
        <div aria-hidden style={{ position: 'absolute', left: -20, top: 0, bottom: 0, width: 110, background: 'linear-gradient(100deg, var(--accent), transparent)', transform: 'skewX(-18deg)', opacity: 0.5 }} />
        <div style={{ position: 'relative' }}>
          <div className="eyebrow">Settings</div>
          <div style={{ fontWeight: 900, fontStyle: 'italic', fontSize: 26, textTransform: 'uppercase', letterSpacing: '-0.02em' }}>Career</div>
          <div className="dim" style={{ fontSize: 12.5, marginTop: 2 }}>Every career option lives here, never on the career screens.</div>
          <nav className="row" aria-label="Career settings sections" style={{ gap: 6, flexWrap: 'wrap', marginTop: 10 }} data-testid="career-settings-nav">
            {CAREER_SETTINGS_SECTIONS.map((x) => <button key={x.id} className="btn sm" onClick={() => scrollToCareerSection(x.id, calm)} data-section={x.id}>{x.label}</button>)}
          </nav>
        </div>
      </div>
      {at('tracks', <TrackManagerCard />)}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {at('general', <><CareerSavesCard settings={settings} set={set} /><CareerSessionsCard settings={settings} set={set} /><HardcoreCard /></>)}
          {at('backups', <CareerBackupsCard />)}
          {at('grid', <GridBenchmarkCard settings={settings} set={set} />)}
          {at('balance', <CareerBalanceCard settings={settings} set={set} />)}
          {at('cup', <ClubmanCupCard settings={settings} set={set} />)}
          {at('trophies', <TrophyModelsCard />)}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {at('weather', <PureWeatherCard settings={settings} set={set} />)}
          {at('traffic', <TwoRealCard settings={settings} set={set} />)}
          {at('freeroam', <FreeRoamCard settings={settings} set={set} />)}
          {at('audio', <VoiceoverCard settings={settings} save={save} />)}
          {at('performance', <TrayModeCard settings={settings} set={set} />)}
        </div>
      </div>
    </section>
  )
}

/** Career · Grid & benchmark: re-run the benchmark, where frame times come from, and the grid size (teams of 2, Clubman independents). */
function GridBenchmarkCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const { st, act, bench, loadBench, launchTryout } = useCareer()
  const [rec, setRec] = useState<Recommendation | null>(null)
  useEffect(() => { if (!bench) loadBench() }, [])
  useEffect(() => { let live = true; if (bench) api.bench?.recommend?.(bench).then((r) => { if (live) setRec((r as Recommendation) ?? null) }).catch(() => {}); return () => { live = false } }, [bench?.id])
  const cur = st.gridSize ?? null
  const [teams, setTeams] = useState(cur?.teams ?? Math.round(DEFAULT_GRID.drivers / 2))
  const [clubman, setClubman] = useState(cur?.clubman ?? DEFAULT_GRID.drivers)
  return (
    <Card hover={false} data-testid="settings-career-grid">
      <CardHead icon={<Gauge size={16} />} title="Career · Grid & benchmark" right={<span className="chip">{cur ? `${cur.drivers} drivers · Clubman ${cur.clubman}` : `Default ${DEFAULT_GRID.drivers} cars`}</span>} />
      <Row label="Re-run benchmark" hint={`Launches a solo ${TRYOUT.laps}-lap race at ${TRYOUT.track.name} in the ${TRYOUT.carName}. Assetto Corsa ends the session when those laps are done. The graphics recommendation (CAS always off, applied only when you click, with a backup and revert) appears in Career → Try-out & benchmark.`}>
        <button className="btn sm" onClick={() => launchTryout({ bench: true })} disabled={!st.started}><Gauge size={14} /> Benchmark</button>
      </Row>
      <Row label="Benchmark: PresentMon" hint="Frame times come from Intel PresentMon (free, open source). Leave blank to look on PATH and in Program Files\\Intel\\PresentMon. Without it, FPS and frame times show as not measured.">
        <input className="input" style={{ width: 240 }} placeholder="C:\\Tools\\PresentMon.exe" value={settings.presentMonPath ?? ''} onChange={(e) => set({ presentMonPath: e.target.value || undefined })} aria-label="PresentMon path" />
      </Row>
      <Row label="Benchmark: headset refresh" hint="Used for the VR frame-time budget only when SteamVR's settings don't say.">
        <select className="input" style={{ width: 150 }} value={settings.vrRefreshHz ?? 0} onChange={(e) => set({ vrRefreshHz: +e.target.value || undefined })} aria-label="Headset refresh rate">
          {[[0, 'From SteamVR'], [72, '72 Hz'], [80, '80 Hz'], [90, '90 Hz'], [120, '120 Hz'], [144, '144 Hz']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Row>
      <div style={{ paddingTop: 6 }}>
        {bench ? <GridPanel b={bench} rec={rec} />
          : (
            <div data-testid="grid-manual" style={{ marginTop: 10 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Grid size</div>
              <div className="dim" style={{ fontSize: 12, margin: '3px 0 8px', lineHeight: 1.45 }}>No benchmark yet, so there’s no recommendation. Team leagues run teams of 2 (minimum 3 teams); Clubman drivers are all independents (minimum 5 cars including you).</div>
              <div className="row" style={{ gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
                <label className="row" style={{ gap: 6 }}>Teams (2 drivers each) <input type="number" className="input" style={{ width: 72 }} min={MIN_TEAM_DRIVERS / 2} max={MAX_DRIVERS / 2} value={teams} onChange={(e) => setTeams(Math.max(MIN_TEAM_DRIVERS / 2, Math.min(MAX_DRIVERS / 2, Math.round(+e.target.value || 0))))} aria-label="Teams" /></label>
                <label className="row" style={{ gap: 6 }}>Clubman independents <input type="number" className="input" style={{ width: 72 }} min={MIN_DRIVERS} max={MAX_DRIVERS} value={clubman} onChange={(e) => setClubman(Math.max(MIN_DRIVERS, Math.min(MAX_DRIVERS, Math.round(+e.target.value || 0))))} aria-label="Clubman independents" /></label>
                <button className="btn sm primary" disabled={!st.started} onClick={() => act((s) => setGridSize(s, { teams, clubman, source: 'manual' }))}>Use this grid</button>
              </div>
            </div>
          )}
      </div>
    </Card>
  )
}

/** v1.4.3: ports are only saved when valid (1024–65535) and on blur/Enter — typing no longer restarts telemetry on every keystroke. */
function PortInput({ value, onCommit }: { value: number; onCommit: (p: number) => void }) {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const n = Number(t)
  const ok = Number.isInteger(n) && n >= 1024 && n <= 65535
  const commit = () => { if (ok && n !== value) onCommit(n); else if (!ok) setT(String(value)) }
  return <input className="input mono" style={{ width: 110, borderColor: ok ? undefined : 'var(--accent)' }} type="number" min={1024} max={65535} value={t} title={ok ? undefined : 'Port must be 1024–65535'} aria-invalid={!ok}
    onChange={(e) => setT(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit() }} />
}

/** v1.5 career setting: the full-detail trophy models (built from the original Meshy downloads into this app's data folder). */
function TrophyModelsCard() {
  const { status } = useTrophyModels()
  const [open, setOpen] = useState(false)
  const n = status ? Object.keys(status.installed).length : 0
  const triangles = status ? Object.values(status.installed).reduce((a, m) => a + m.triangles, 0) : 0
  return (
    <Card hover={false} data-testid="settings-trophy-models">
      <CardHead icon={<Box size={16} />} title="Career · Trophies" right={<span className={`chip ${n >= TROPHY_SOURCES.length ? 'green' : n ? 'amber' : ''}`}>{status ? `${n} of ${TROPHY_SOURCES.length} at full detail` : 'Checking…'}</span>} />
      <Row label="Install trophy models" hint="Builds the full-detail 3D trophies (every triangle, original 4096² maps) from your downloaded 3D trophy models folder, with progress, Cancel and a SHA-256 check. Until a model is installed the Trophy Room shows the lower-detail copy bundled with the app. Your downloads are only read, never changed.">
        <button className="btn primary" onClick={() => setOpen(true)} data-testid="settings-trophy-install"><Box size={14} /> Install trophy models</button>
      </Row>
      {status && n > 0 && <div className="dim" style={{ fontSize: 11.5, paddingTop: 8 }}>Installed in {status.dir} · {(triangles / 1e6).toFixed(1)} M triangles in total.</div>}
      <TrophyInstaller open={open} onClose={() => setOpen(false)} />
    </Card>
  )
}

/** v1.5.3 Career · Free Roam: traffic and mileage switches, and which installed layouts count as open maps (the driver can overrule the automatic call). */
function FreeRoamCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const { st, markLayout } = useCareer()
  const library = useApp((s) => s.library)
  const fr = freeRoamOf(st)
  const rows = library.entries.filter((e) => e.sim === 'ac' && e.isMod && e.folder).map((e) => ({ e, v: classifyLayout(e, fr.marks) })).filter((r) => r.v.freeRoam || fr.marks[r.e.key] || r.e.routeMarkers || r.e.hrlLods)
  const addable = library.entries.filter((e) => e.sim === 'ac' && e.isMod && e.folder && !classifyLayout(e, fr.marks).freeRoam)
  return (
    <Card hover={false} data-testid="settings-free-roam">
      <CardHead icon={<Flag size={16} />} title="Career · Free roam" right={<span className="chip">{fmtMiles(fr.stats.metres)} driven</span>} />
      <Row label="2REAL traffic in Free Roam" hint="Civilian traffic on open maps that have a traffic route (data\\traffic.json). Needs 2REAL (see above). Police and carnage mode stay off."><Toggle on={settings.freeRoamTraffic !== false} onChange={(x) => set({ freeRoamTraffic: x })} label="2REAL traffic in Free Roam" /></Row>
      <Row label="Count Free Roam miles" hint="Adds up the miles AC reports while you drive, for milestone trophies. No credits are ever paid for miles."><Toggle on={settings.freeRoamMiles !== false} onChange={(x) => set({ freeRoamMiles: x })} label="Count Free Roam miles" /></Row>
      <div style={{ paddingTop: 10 }}>
        <div style={{ fontWeight: 600, fontSize: 13.5 }}>Open maps and race routes</div>
        <div className="dim" style={{ fontSize: 12, marginTop: 3, lineHeight: 1.45 }}>Apex reads each map’s own files: a layout with an AI line, a start grid, a timing line or point-to-point gates is a race route and goes into your series. One with none of those is an open map and goes to Free Roam. Overrule any call here.</div>
        {Object.entries(rows.reduce<Record<string, typeof rows>>((m, r) => { (m[r.e.folder!.toLowerCase()] ??= []).push(r); return m }, {})).map(([folder, list]) => (
          <details key={folder} style={{ borderBottom: '1px solid var(--line)' }} open={list.length <= 2} data-testid="fr-setting-group">
            <summary style={{ cursor: 'pointer', padding: '8px 0', fontSize: 12.5, fontWeight: 700 }}>{mapTitleFor(list[0].e.folder!)} <span className="dim" style={{ fontWeight: 500 }}>· {list.length} layout{list.length === 1 ? '' : 's'} · {list.filter((r) => r.v.freeRoam).length} Free Roam{list.some((r) => !r.v.freeRoam) ? ` · ${list.filter((r) => !r.v.freeRoam).length} race route` : ''}</span></summary>
            {list.map(({ e, v }) => (
              <div key={e.key} className="spread" style={{ padding: '6px 0 6px 14px', gap: 10 }} data-testid="fr-setting-row">
                <div><div style={{ fontSize: 12.5, fontWeight: 700 }}>{e.name}{e.layout ? ` · ${e.layout}` : ''}</div><div className="dim" style={{ fontSize: 11 }}>{v.freeRoam ? 'Free Roam' : 'Race route'} · {v.reason}</div></div>
                <div className="row" style={{ gap: 6, flex: 'none' }}>
                  {fr.marks[e.key] ? <button className="btn sm" onClick={() => markLayout(e.key, null)}>Back to automatic</button> : <button className="btn sm" onClick={() => markLayout(e.key, v.freeRoam ? 'race' : 'free-roam')}>{v.freeRoam ? 'Treat as race route' : 'Treat as free roam'}</button>}
                </div>
              </div>
            ))}
          </details>
        ))}
        {!rows.length && <div className="dim" style={{ fontSize: 12, padding: '8px 0' }}>No open maps found yet. Install a big map with the track pack installer and it shows up here.</div>}
        {addable.length > 0 && (
          <div className="row" style={{ gap: 8, marginTop: 10 }}>
            <select className="input" style={{ width: 280 }} defaultValue="" aria-label="Add a layout to Free Roam" onChange={(e) => { if (e.target.value) { markLayout(e.target.value, 'free-roam'); e.target.value = '' } }}>
              <option value="">Add an installed layout to Free Roam…</option>
              {addable.slice(0, 200).map((e) => <option key={e.key} value={e.key}>{e.name}{e.layout ? ` · ${e.layout}` : ''}</option>)}
            </select>
          </div>
        )}
      </div>
    </Card>
  )
}

/** v1.5.2 2REAL Traffic: install status, the on/off switch for career races, credits and the licence note. */
/** v1.5.11 Career · Weather & time: Pure handles the weather, seasons follow the career calendar, live weather is never used. */
function PureWeatherCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const st = useCareer((s) => s.st)
  const pure = usePureStatus()
  const day = st.started ? calendarDate(st) : new Date().toISOString().slice(0, 10)
  const on = settings.pureWeather !== false
  return (
    <Card hover={false} data-testid="settings-pure-weather">
      <CardHead icon={<CloudSun size={16} />} title="Career · Weather & time (Pure)" right={<span className={`chip ${pure?.installed ? 'green' : ''}`} data-testid="pure-install">{pure == null ? 'Checking…' : pure.installed ? 'Pure installed' : 'Pure not found'}</span>} />
      <Row label="Pure handles career weather" hint={`Before every career launch Apex selects ${PURE.name} as the Custom Shaders Patch WeatherFX style (weather_fx.ini IMPLEMENTATION=pure, backed up once), lets the AI switch headlights with the light and turns on CSP's seasonal track adjustments. Turning this off leaves your WeatherFX settings alone; the seasonal conditions are still sent.`}>
        <Toggle on={on} onChange={(x) => set({ pureWeather: x })} label="Pure handles career weather" />
      </Row>
      <div className="kv" style={{ fontSize: 12.5, paddingTop: 10 }} data-testid="pure-weather-detail">
        <span>Weather source</span><span><b>Seasonal, from the career calendar</b> · never live real-world weather</span>
        <span>Calendar date</span><span data-testid="pure-calendar-date">{fmtDay(day, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <span>Season now</span><span data-testid="pure-season">{SEASON_LABEL[seasonFor(day, 'north')]} (northern hemisphere) · {SEASON_LABEL[seasonFor(day, 'south')]} (southern)</span>
        <span>Sent with each race</span><span>Calendar date (__CM_DATE), season, CSP weather type for Pure, 24-hour time (night / dusk races), weather controller "base"</span>
        <span>WeatherFX now</span><span className="mono" style={{ fontSize: 11.5 }}>{pure ? `style ${pure.implementation ?? 'not set'} · controller ${pure.controller ?? 'default'}${pure.live ? ' (live: replaced for career races)' : ''}` : '…'}</span>
      </div>
      <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.55, paddingTop: 8 }} data-testid="pure-note">{pure?.note ?? ''} Night and dusk races need CSP's 24-hour conditions; the Calendar shows each round's season and Pure forecast.</div>
    </Card>
  )
}

function TwoRealCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const [status, setStatus] = useState(NO_TWO_REAL)
  useEffect(() => { let live = true; twoRealStatus().then((x) => { if (live) setStatus(x) }).catch(() => {}); return () => { live = false } }, [])
  const ready = status.installed && status.modeInstalled && status.csp.present
  return (
    <Card hover={false} data-testid="settings-two-real">
      <CardHead icon={<Car size={16} />} title="Career · 2REAL traffic" right={<span className={`chip ${ready ? 'green' : ''}`} data-testid="two-real-install">{ready ? `Installed · v${status.version ?? '?'}` : status.installed ? 'Mode missing' : 'Not installed'}</span>} />
      <Row label="Use 2REAL in career races" hint={`Adds civilian traffic to career races and rally stages on street, rally and hill-climb courses whose track has a traffic route (data\\traffic.json). Traffic density follows the event tier, your try-out AI level and your PC’s benchmark headroom. Practice, qualifying, circuits, the try-out and challenges never get traffic. 2REAL has no racing-AI setting: AI level and aggression stay with Apex.`}>
        <Toggle on={settings.twoRealEnabled !== false} onChange={(x) => set({ twoRealEnabled: x })} label="Use 2REAL in career races" />
      </Row>
      <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.55, paddingTop: 6 }} data-testid="two-real-detail">
        {ready ? <>App: apps\lua\TrafficTool · mode: new-modes\traffic · Custom Shaders Patch build {status.csp.build ?? '?'}{status.csp.build != null && status.csp.build < TWO_REAL.minCspBuild ? ` (too old: needs ${TWO_REAL.minCspBuild}+)` : ''} · used on {TRAFFIC_TRACK_TYPES.join(', ')} rounds. Apex installs {TWO_REAL.appZip} first and removes the old TrafficTool folder and cache\lua. The carpack is installed only after the app.</> : <>2REAL {TWO_REAL.testedVersion} ({TWO_REAL.site}). A previous install is removed (apps\lua\TrafficTool and cache\lua) only when {TWO_REAL.appZip} is ready, and the carpack goes in after the app. Needs Custom Shaders Patch 0.2.9 or newer (build {TWO_REAL.minCspBuild}+).</>}
      </div>
      <details style={{ marginTop: 8 }}>
        <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>Credits and licence</summary>
        <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 11.5, lineHeight: 1.55 }} data-testid="two-real-credits">{TWO_REAL_CREDITS.map((c) => <li key={c}>{c}</li>)}</ul>
      </details>
    </Card>
  )
}

/** v1.4.4 career setting: Hardcore mode (switching off mid-career needs confirmation and marks the career for good). */
function HardcoreCard() {
  const st = useCareer((s) => s.st)
  const act = useCareer((s) => s.act)
  const [confirmOff, setConfirmOff] = useState(false)
  const mode = careerModeLabel(st)
  const on = !!st.hardcore
  return (
    <Card hover={false} data-testid="settings-hardcore">
      <CardHead icon={<Skull size={16} />} title="Career · Hardcore mode" right={<span className={`chip ${mode.tone === 'red' ? 'red' : mode.tone === 'amber' ? 'amber' : ''}`}>{mode.label}</span>} />
      <Row label="Hardcore mode" hint="On: restarting or quitting a career race or event is a DNF (0 points, no prize). Practice restarts are fine; a qualifying restart forfeits the time (start from the back); a rival challenge is one attempt. Off: restarts allowed with a “restarted” badge and −10% prize per restart.">
        <Toggle on={on} label="Hardcore mode" onChange={(v) => { if (!v && st.started && isHardcore(st)) { setConfirmOff(true); return } act((s) => setHardcore(s, v)) }} />
      </Row>
      {confirmOff && (
        <div role="alertdialog" aria-label="Switch Hardcore off?" style={{ marginTop: 10, padding: 12, borderRadius: 10, border: '1px solid rgba(255,209,102,0.5)', background: 'rgba(255,209,102,0.08)' }} data-testid="hardcore-confirm">
          <div style={{ fontWeight: 700 }}>Switch Hardcore off for this career?</div>
          <div className="dim" style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.45 }}>Restarts will be allowed (badged, small prize penalty). Your career, its badge and trophies will be marked <b>non-hardcore permanently</b>, even if you switch Hardcore back on.</div>
          <div className="row" style={{ gap: 8, marginTop: 10 }}>
            <button className="btn sm" onClick={() => setConfirmOff(false)}>Keep Hardcore</button>
            <button className="btn sm" style={{ borderColor: "#ff6f8a", color: "#ff6f8a" }} onClick={() => { act((s) => setHardcore(s, false, { confirm: true })); setConfirmOff(false) }}>Switch off permanently</button>
          </div>
        </div>
      )}
      <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>{st.started ? mode.detail : 'Chosen when you start a career (default: on).'}</div>
    </Card>
  )
}

/** v1.5.2 Career · Grid balance: how AI cars are matched to your car. The race briefing's Grid balance panel only reports the result. */
export function CareerBalanceCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const o = balanceOptionsFrom(settings.careerBalance)
  const put = (p: Partial<typeof o>) => set({ careerBalance: { ...settings.careerBalance, ...p } })
  return (
    <Card hover={false} data-testid="settings-career-balance">
      <CardHead icon={<Scale size={16} />} title="Career · Grid balance" right={<span className={`chip ${o.enabled ? 'green' : ''}`}>{o.enabled ? `±${o.tolerancePct}%` : 'Off'}</span>} />
      <Row label="Balance AI cars by performance" hint="AI cars are picked from installed cars whose performance index (power-to-weight, drivetrain and tyre grip from the car’s own data) is close to yours. Off = the plain class-matched grid.">
        <Toggle on={o.enabled} onChange={(x) => put({ enabled: x })} label="Balance AI cars by performance" />
      </Row>
      <Row label="Matching tolerance" hint="How close an AI car’s index must be to yours. It only widens (to 1.5×, 2× or 3×) when fewer than 3 car models fit, and the race briefing says so.">
        <select className="input" style={{ width: 150 }} value={o.tolerancePct} disabled={!o.enabled} onChange={(e) => put({ tolerancePct: +e.target.value })} aria-label="Matching tolerance">
          {TOLERANCE_CHOICES.map((v) => <option key={v} value={v}>±{v}%{v === 4 ? ' (default)' : ''}</option>)}
        </select>
      </Row>
      <Row label="Ballast" hint={`Even out faster AI cars with Assetto Corsa’s per-car ballast: up to ${BALANCE_CAPS.ballastKg} kg or ${Math.round(BALANCE_CAPS.ballastFrac * 100)}% of the car’s weight, whichever is less.`}>
        <Toggle on={o.ballast} onChange={(x) => put({ ballast: x })} label="Ballast" />
      </Row>
      <Row label="Restrictor" hint={`Even out faster AI cars by cutting engine power, up to ${BALANCE_CAPS.restrictorPct}%. It doesn’t change handling.`}>
        <Toggle on={o.restrictor} onChange={(x) => put({ restrictor: x })} label="Restrictor" />
      </Row>
      <Row label="Include my car when equalising" hint="Off (default): your car is the reference and never gets ballast or a restrictor; only faster AI cars are trimmed. On: the whole field, yours included, is trimmed to one level, and the race briefing shows exactly what you got. One-make cups are always identical cars with no ballast or restrictor.">
        <Toggle on={o.equalisePlayer} onChange={(x) => put({ equalisePlayer: x })} label="Include my car when equalising" />
      </Row>
    </Card>
  )
}

/** Practice and qualifying lengths. Races stay lap-based. Lives only in Settings → Career. */
function CareerSessionsCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const practice = sessionMinutes(settings.careerPracticeMin, DEFAULT_PRACTICE_MIN)
  const qualifying = sessionMinutes(settings.careerQualifyingMin, DEFAULT_QUALIFYING_MIN)
  return (
    <Card hover={false} data-testid="settings-career-sessions">
      <CardHead icon={<Timer size={16} />} title="Career · Practice & qualifying" right={<span className="chip">{practice} min · {qualifying} min</span>} />
      <Row label="Practice length" hint="Practice is a timed session in Assetto Corsa. 25 minutes is the default. It applies to every career practice launch. Races stay a set number of laps and are not changed here.">
        <MinutesInput value={practice} testId="career-practice-min" label="Practice length in minutes" onCommit={(n) => set({ careerPracticeMin: n })} />
      </Row>
      <Row label="Qualifying length" hint="Qualifying is a timed session. 25 minutes is the default. Your best valid lap in that time is the one that counts. The race after it is still lap-based.">
        <MinutesInput value={qualifying} testId="career-qualifying-min" label="Qualifying length in minutes" onCommit={(n) => set({ careerQualifyingMin: n })} />
      </Row>
      <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>Between {SESSION_MINUTES.min} and {SESSION_MINUTES.max} minutes. The try-out, race weekends, the Clubman Cup and rival races still end when their laps are done.</div>
    </Card>
  )
}

function MinutesInput({ value, onCommit, testId, label }: { value: number; onCommit: (n: number) => void; testId: string; label: string }) {
  const [t, setT] = useState(String(value))
  useEffect(() => setT(String(value)), [value])
  const n = Math.round(Number(t))
  const ok = Number.isFinite(n) && n >= SESSION_MINUTES.min && n <= SESSION_MINUTES.max
  const commit = () => { if (ok && n !== value) onCommit(n); else if (!ok) setT(String(value)) }
  return (
    <label className="row" style={{ gap: 6 }}>
      <input className="input mono" data-testid={testId} aria-label={label} type="number" min={SESSION_MINUTES.min} max={SESSION_MINUTES.max} step={1} value={t}
        style={{ width: 84, borderColor: ok ? undefined : 'var(--accent)' }}
        onChange={(e) => setT(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit() }} />
      <span className="dim" style={{ fontSize: 12 }}>min</span>
    </label>
  )
}

/** v1.5.1 Career autosave, optional re-assessment try-out, and benchmark sources. */
function CareerSavesCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const { st, launchTryout, save } = useCareer()
  const season = st.seasons.find((s) => s.id === st.currentSeason) ?? st.seasons.at(-1)
  const report = st.aiProfile && season ? difficultyReport(st, season.series) : null
  return (
    <Card hover={false} data-testid="settings-career-saves">
      <CardHead icon={<SaveIcon size={16} />} title="Career · General & saves" />
      <Row label="Career autosave" hint="Autosaves after every race result, purchase or sale, and when you quit. The last 3 autosaves are kept beside your 5 save slots (Career → Saves)."><Toggle on={settings.careerAutosave !== false} onChange={(x) => set({ careerAutosave: x })} label="Career autosave" /></Row>
      <Row label="Re-assess AI difficulty" hint={`Drive the sponsor try-out again (5 laps of ${TRYOUT.track.name} in the ${TRYOUT.carName}) to reset the AI level from your current pace. Sponsors and money are unchanged.${report ? ` ${report.label} field centre: AI ${report.played}.` : ''}`}>
        <button className="btn sm" data-testid="settings-reassess" disabled={!st.started || !!st.tryout?.live} onClick={() => launchTryout({ reassess: true })}><Flag size={14} /> Re-assess</button>
      </Row>
      {report && season && (
        <>
          <Row label={`${report.label} difficulty`} hint={report.note}>
            <span className="mono" data-testid="ai-difficulty-level">AI {report.played}</span>
          </Row>
          <Row label="Manual trim" hint={`Adds or removes up to ${AI_TRIM_MAX} AI points for this class only. The field stays within 70–100, and the leader stays within 2 points of the centre.`}>
            <span className="row" style={{ gap: 8 }}>
              <button className="btn sm" data-testid="ai-trim-down" disabled={report.trim <= AI_TRIM_MIN} onClick={() => { void save(setClassTrim(st, season.series, report.trim - 1)) }}>−</button>
              <span className="mono" data-testid="ai-trim-value">{report.trim > 0 ? `+${report.trim}` : report.trim}</span>
              <button className="btn sm" data-testid="ai-trim-up" disabled={report.trim >= AI_TRIM_MAX} onClick={() => { void save(setClassTrim(st, season.series, report.trim + 1)) }}>+</button>
            </span>
          </Row>
          <Row label="Lock difficulty" hint="Stops pace adaptation for this class. The trim still applies.">
            <Toggle on={report.locked} onChange={(x) => { void save(setClassLock(st, season.series, x)) }} label="Lock AI difficulty" />
          </Row>
        </>
      )}
    </Card>
  )
}

/** v1.5.2 Clubman Cup options. These live here, not on the career screens. */
export function ClubmanCupCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const o = cupOptions(settings.clubmanCup)
  const put = (p: Partial<typeof o>) => set({ clubmanCup: { ...settings.clubmanCup, ...p } })
  return (
    <Card hover={false} data-testid="settings-clubman-cup">
      <CardHead icon={<Flag size={16} />} title="Career · Clubman Cup" />
      <Row label="Cup invitations" hint="The invite-only one-make Clubman Cup invites you after 3 normal career races in a Clubman season. Switch off to stop the invitation card appearing; a Cup you have already accepted carries on."><Toggle on={o.invites} onChange={(x) => put({ invites: x })} label="Cup invitations" /></Row>
      <Row label="Cup skins" hint="Every cup car is the identical model either way. Varied gives each car a different skin of it so you can tell them apart; Identical puts the whole grid in one skin. Applies to cups you accept from now on.">
        <Tabs id="cup-skins" value={o.skins} onChange={(x) => put({ skins: x })} options={[{ value: 'varied', label: 'Varied' }, { value: 'identical', label: 'Identical' }]} />
      </Row>
      <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>Fair grid is not optional: identical car, stock spec, default setup, ballast 0 and restrictor 0 for every entry.</div>
    </Card>
  )
}

function TrackManagerCard() {
  const { st, replaceCalendarTrack, unblockTrack, blockTrack } = useCareer()
  const library = useApp((s) => s.library)
  const [filter, setFilter] = useState('')
  const [cls, setCls] = useState('all')
  const blocked = useMemo(() => new Set(st.blockedTracks ?? []), [st.blockedTracks])
  const inSeason = useMemo(() => {
    const keys = new Map<string, number>()
    for (const s of st.seasons) for (const r of s.rounds) if (r.status !== 'done') keys.set(r.track.key, (keys.get(r.track.key) ?? 0) + 1)
    for (const c of st.cup?.seasons ?? []) for (const r of c.rounds) if (r.status !== 'done') keys.set(r.track.key, (keys.get(r.track.key) ?? 0) + 1)
    return keys
  }, [st.seasons, st.cup])
  // v1.5.44: tracks used by an unfinished race round (career non-rally or Clubman Cup) can only be replaced by a complete circuit
  const raceKeys = useMemo(() => {
    const keys = new Set<string>()
    for (const s of st.seasons) if (SERIES_GROUP[s.series] !== 'rally') for (const r of s.rounds) if (r.status !== 'done') keys.add(r.track.key)
    for (const c of st.cup?.seasons ?? []) for (const r of c.rounds) if (r.status !== 'done') keys.add(r.track.key)
    return keys
  }, [st.seasons, st.cup])
  const tracks = useMemo(() => {
    const pool = buildPool(library.entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks).filter((t) => t.sim === 'ac')
    const extra = st.seasons.flatMap((s) => s.rounds.map((r) => r.track)).filter((t) => !pool.some((p) => p.key === t.key))
    const seen = new Set<string>()
    return [...pool, ...extra].filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)))
      .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name))
  }, [library.entries, st.trackTypes, st.lengthOverrides, st.freeRoam?.marks, st.seasons])
  const types = ['all', ...Array.from(new Set(tracks.map((t) => t.type))).sort()]
  const q = filter.trim().toLowerCase()
  const shown = tracks.filter((t) => (cls === 'all' || t.type === cls) && (!q || `${t.name} ${t.folder} ${t.type}`.toLowerCase().includes(q)))
  const choices = tracks.filter((t) => !blocked.has(t.key))
  return (
    <Card hover={false} data-testid="settings-career-tracks" style={{ marginBottom: 18 }}>
      <CardHead icon={<Flag size={16} />} title="Career · Tracks" right={<span className="chip">{shown.length} of {tracks.length}</span>} />
      <div className="dim" style={{ fontSize: 12.5, marginBottom: 8 }}>Every installed track, all classes. Replace one and it slots into every unfinished round that used it. The next launch opens that track in Content Manager. The old track stays off future calendars until you put it back.</div>
      <div className="row" style={{ gap: 8, marginBottom: 8 }}>
        <input className="input" placeholder="Search tracks…" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ flex: 1 }} aria-label="Search tracks" />
        <select className="input" value={cls} onChange={(e) => setCls(e.target.value)} style={{ width: 160 }} aria-label="Track class">
          {types.map((t) => <option key={t} value={t}>{t === 'all' ? 'All classes' : (TRACK_TYPE_LABEL[t as keyof typeof TRACK_TYPE_LABEL] ?? t)}</option>)}
        </select>
      </div>
      <div style={{ maxHeight: 480, overflow: 'auto', display: 'grid', gap: 4 }}>
        {shown.map((t) => {
          const n = inSeason.get(t.key) ?? 0
          const off = blocked.has(t.key)
          return (
            <div key={t.key} className="row spread" style={{ padding: '6px 8px', borderRadius: 8, gap: 10, background: n ? 'rgba(255,180,0,0.08)' : 'transparent', border: off ? '1px solid rgba(255,45,85,0.4)' : '1px solid transparent' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{t.name} {n > 0 && <span className="chip amber" style={{ fontSize: 9 }}>{n} unfinished</span>} {off && <span className="chip red" style={{ fontSize: 9 }}>removed</span>}</div>
                <div className="dim" style={{ fontSize: 11 }}>{TRACK_TYPE_LABEL[t.type] ?? t.type} · {t.country ?? '—'} · {t.folder}{t.layout ? ` / ${t.layout}` : ''}</div>
              </div>
              <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                {off
                  ? <button className="btn sm" onClick={() => unblockTrack(t.key)}>Put back</button>
                  : n > 0
                    ? (
                      <select className="input" style={{ width: 220 }} defaultValue="" onChange={(e) => { const v = e.target.value; e.target.value = ''; if (v) void replaceCalendarTrack(t.key, v) }} aria-label={`Replace ${t.name}`}>
                        <option value="">Replace in season with…</option>
                        {choices.filter((x) => x.key !== t.key && (!raceKeys.has(t.key) || isCompleteCircuit(x).complete)).map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
                      </select>
                    )
                    : <button className="btn sm" onClick={() => blockTrack(t.key)}>Remove from calendars</button>}
              </div>
            </div>
          )
        })}
        {!shown.length && <div className="dim" style={{ fontSize: 12.5 }}>No tracks match. Scan Assetto Corsa in the Track Library if this list is empty.</div>}
      </div>
    </Card>
  )
}
