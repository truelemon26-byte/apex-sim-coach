import { motion } from 'framer-motion'
import { Bot, Database, Download, FolderOpen, Mic, Play, Radio, Sparkles, Trash2, User, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Card, CardHead, Page, PageHeader, Tabs, Toggle, stagger } from '../components/ui'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { speak, stopSpeaking } from '../lib/voice'
import type { Settings } from '@shared/types'

interface VoiceStatus {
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
  const { settings, saveSettings, refreshSessions } = useApp()
  const [vs, setVs] = useState<VoiceStatus | null>(null)
  const [prog, setProg] = useState<{ label: string; pct: number } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [info, setInfo] = useState<{ version: string; platform: string; dataDir: string } | null>(null)
  const refresh = () => api.voice.status().then((s) => setVs(s as VoiceStatus))
  useEffect(() => { refresh(); api.app.info().then((i) => setInfo(i as typeof info)); const off = api.voice.onProgress((p) => setProg(p as { label: string; pct: number })); return () => { off() } }, [])
  const set = (patch: Partial<Settings>) => saveSettings({ ...settings, ...patch })
  const setVoice = (patch: Partial<Settings['voice']>) => saveSettings({ ...settings, voice: { ...settings.voice, ...patch } })
  const v = settings.voice
  const installed = vs?.piper.engine && vs.piper.voices[v.piperVoice]

  const install = async () => {
    setErr(null); setProg({ label: 'Starting…', pct: 0 })
    try { await api.voice.install(v.piperVoice); await refresh(); speak('Hello. I am your Apex coach. Let\u2019s go racing.', { priority: 'coach' }) }
    catch (e) { setErr((e as Error).message.replace(/^Error invoking remote method '[^']+': /, '')) }
    setProg(null)
  }

  return (
    <Page>
      <PageHeader eyebrow="Preferences" title="Settings" subtitle="Everything is stored locally on this PC. Nothing is uploaded anywhere unless you enable the optional AI coach." />
      <motion.div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }} variants={stagger}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card hover={false}>
            <CardHead icon={<Mic size={16} />} title="Voice" right={installed ? <span className="chip green">Piper voice ready</span> : <span className="chip amber">Using system voice</span>} />
            <Row label="Menu narration" hint="Speaks screens, menus and buttons as you navigate."><Toggle on={v.menuNarration} onChange={(x) => setVoice({ menuNarration: x })} label="Menu narration" /></Row>
            <Row label="Coach voice" hint="Speaks debriefs, lesson read-outs and live corner callouts."><Toggle on={v.coachVoice} onChange={(x) => setVoice({ coachVoice: x })} label="Coach voice" /></Row>
            <Row label={`Volume · ${Math.round(v.volume * 100)}%`}><input type="range" min={0} max={1} step={0.05} value={v.volume} onChange={(e) => setVoice({ volume: +e.target.value })} style={{ width: 200 }} /></Row>
            <Row label={`Speaking rate · ${v.rate.toFixed(2)}×`}><input type="range" min={0.7} max={1.4} step={0.05} value={v.rate} onChange={(e) => setVoice({ rate: +e.target.value })} style={{ width: 200 }} /></Row>
            <Row label="British voice" hint={vs ? `${vs.voices[v.piperVoice]?.label} · ${vs.voices[v.piperVoice]?.licence}` : undefined}>
              <Tabs id="pv" value={v.piperVoice} onChange={(x) => setVoice({ piperVoice: x })} options={[{ value: 'cori', label: 'Female · Cori' }, { value: 'northern_male', label: 'Male · Northern English' }]} />
            </Row>
            <div style={{ padding: '14px 0', borderBottom: '1px solid var(--line)' }}>
              <div className="spread">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>Offline neural voice (Piper)</div>
                  <div className="dim" style={{ fontSize: 12, marginTop: 3, lineHeight: 1.45, maxWidth: 420 }}>Free, runs entirely on your PC. One-time download of the engine (~25 MB) and the selected voice (~{vs?.voices[v.piperVoice]?.sizeMb ?? 100} MB).</div>
                </div>
                <div className="row">
                  <button className="btn sm" onClick={() => { stopSpeaking(); speak('Brake at the 100 metre board, trail off as you turn in, and be patient with the throttle.', { priority: 'coach' }) }} data-narrate="Test voice"><Play size={14} /> Test</button>
                  <button className={`btn sm ${installed ? '' : 'primary'}`} onClick={install} disabled={!!prog} data-narrate="Download voice"><Download size={14} /> {installed ? 'Reinstall' : 'Download'}</button>
                </div>
              </div>
              {prog && (
                <div style={{ marginTop: 12 }}>
                  <div className="spread" style={{ fontSize: 12 }}><span className="muted">{prog.label}</span><span className="mono">{Math.round(prog.pct * 100)}%</span></div>
                  <div style={{ height: 6, borderRadius: 6, background: 'rgba(255,255,255,0.06)', marginTop: 6, overflow: 'hidden' }}><motion.div animate={{ width: `${prog.pct * 100}%` }} style={{ height: '100%', background: 'var(--grad)' }} /></div>
                </div>
              )}
              {err && <div className="chip red" style={{ marginTop: 10, whiteSpace: 'normal' }}>{err}</div>}
            </div>
            <Row label="Voice pack" hint="Drop recorded clips into the voice-packs folder (see README for the manifest format). Missing lines fall back to the Piper voice, then the system voice.">
              <select className="input" style={{ width: 190 }} value={v.pack} onChange={(e) => setVoice({ pack: e.target.value })}>
                <option value="default">British voice (Piper)</option>
                {vs?.packs.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.clipCount} clips</option>)}
              </select>
              <button className="btn sm" onClick={() => api.voice.openPacks()} title="Open voice-packs folder" data-narrate="Open voice packs folder"><FolderOpen size={14} /></button>
            </Row>
            <Row label="Voice cache" hint="Synthesised lines are cached so menus speak instantly."><button className="btn sm" onClick={() => api.voice.clearCache()} data-narrate="Clear voice cache"><Trash2 size={14} /> Clear</button></Row>
          </Card>

          <Card hover={false}>
            <CardHead icon={<User size={16} />} title="Driver" />
            <Row label="Name"><input className="input" style={{ width: 220 }} value={settings.driverName} onChange={(e) => set({ driverName: e.target.value })} /></Row>
            <Row label="Units"><Tabs id="units" value={settings.units} onChange={(x) => set({ units: x })} options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} /></Row>
            <Row label="Programme start" hint="Your current week is calculated from this date."><input type="date" className="input" style={{ width: 170 }} value={settings.programmeStart.slice(0, 10)} onChange={(e) => set({ programmeStart: new Date(e.target.value).toISOString() })} /></Row>
            <Row label="Reduce motion" hint="Turns off background and decorative animations."><Toggle on={settings.reducedMotion} onChange={(x) => set({ reducedMotion: x })} label="Reduce motion" /></Row>
          </Card>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card hover={false}>
            <CardHead icon={<Bot size={16} />} title="AI coach chat (optional)" right={settings.llm.enabled && settings.llm.apiKey ? <span className="chip green">On</span> : <span className="chip">Off · offline engine</span>} />
            <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.55, marginBottom: 6 }}>The coaching engine works fully offline. Optionally connect any OpenAI-compatible API with your own key for free-form chat — it only receives the engine's findings for the session you ask about. The key is stored in your local settings file only.</div>
            <Row label="Enable AI chat"><Toggle on={settings.llm.enabled} onChange={(x) => set({ llm: { ...settings.llm, enabled: x } })} label="AI chat" /></Row>
            <Row label="Base URL"><input className="input" style={{ width: 260 }} value={settings.llm.baseUrl} onChange={(e) => set({ llm: { ...settings.llm, baseUrl: e.target.value } })} /></Row>
            <Row label="API key"><input className="input" type="password" style={{ width: 260 }} placeholder="sk-…" value={settings.llm.apiKey} onChange={(e) => set({ llm: { ...settings.llm, apiKey: e.target.value } })} /></Row>
            <Row label="Model"><input className="input" style={{ width: 260 }} value={settings.llm.model} onChange={(e) => set({ llm: { ...settings.llm, model: e.target.value } })} /></Row>
          </Card>

          <Card hover={false}>
            <CardHead icon={<Radio size={16} />} title="Telemetry" />
            <Row label="Auto-detect running sim"><Toggle on={settings.autoDetect} onChange={(x) => set({ autoDetect: x })} label="Auto detect" /></Row>
            <Row label="Live corner callouts" hint="After each lap the coach speaks the corner where you lost most time."><Toggle on={settings.liveCallouts} onChange={(x) => set({ liveCallouts: x })} label="Live callouts" /></Row>
            {(Object.keys(settings.ports) as (keyof Settings['ports'])[]).map((k) => (
              <Row key={k} label={`${{ f1: 'F1 23/24/25', forza: 'Forza', gt7: 'GT7 (receive)', outgauge: 'OutGauge (BeamNG/LFS)', dirt: 'DiRT / Codemasters' }[k]} UDP port`}>
                <input className="input mono" style={{ width: 110 }} type="number" value={settings.ports[k]} onChange={(e) => set({ ports: { ...settings.ports, [k]: Number(e.target.value) } })} />
              </Row>
            ))}
            <Row label="PlayStation IP (GT7)"><input className="input mono" style={{ width: 160 }} value={settings.gt7Ip} onChange={(e) => set({ gt7Ip: e.target.value })} /></Row>
          </Card>

          <Card hover={false}>
            <CardHead icon={<Database size={16} />} title="Data" />
            <Row label="Demo sessions" hint="The app ships with 6 weeks of simulated practice so you can explore every feature.">
              <button className="btn sm" onClick={async () => { await api.sessions.removeDemo(); refreshSessions() }} data-narrate="Remove demo data"><Trash2 size={14} /> Remove</button>
              <button className="btn sm" onClick={async () => { await api.sessions.restoreDemo(); refreshSessions() }} data-narrate="Restore demo data"><Sparkles size={14} /> Restore</button>
            </Row>
            <div className="dim" style={{ fontSize: 12, marginTop: 12, lineHeight: 1.6 }}>Apex Sim Coach {info?.version} · {info?.platform}<br />Data folder: <span className="mono" style={{ userSelect: 'text' }}>{info?.dataDir}</span></div>
          </Card>
          <div className="row dim" style={{ gap: 8, fontSize: 11.5 }}><Volume2 size={13} />Voices: Cori (public domain) and Northern English Male (CC BY-SA 4.0), via Piper by the Rhasspy project.</div>
        </div>
      </motion.div>
    </Page>
  )
}
