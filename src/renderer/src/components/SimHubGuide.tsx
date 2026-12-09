// In-app SimHub connection guide + live connection test.
import { motion } from 'framer-motion'
import { Activity, Cable, CheckCircle2, ExternalLink, Loader2, Plug, Radio, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Card, CardHead, stagger, Toggle } from './ui'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { simName } from '../lib/format'

interface TestResult { ok: boolean; status: string; game?: string; running?: boolean; track?: string; car?: string; fields?: number; latencyMs?: number }

const STEPS: { title: string; body: React.ReactNode }[] = [
  { title: 'Install and open SimHub', body: <>SimHub is free from <a href="https://www.simhubdash.com/" target="_blank" rel="noreferrer">simhubdash.com</a>. Leave it running in the background while you drive.</> },
  { title: 'Connect your game in SimHub', body: <>Pick your game in SimHub’s game list. If SimHub says the game needs configuring, press its <b>Configure</b> button — SimHub switches the game’s telemetry on for you. You’re ready when SimHub shows live data while you’re on track.</> },
  { title: 'Check SimHub’s web server', body: <>SimHub serves its dashboards over a built-in web server on <span className="kbd">port 8888</span> by default. Open <span className="kbd">http://127.0.0.1:8888</span> in a browser on this PC — if SimHub’s page loads, Apex can read it too.</> },
  { title: 'Turn on SimHub in Apex', body: <>It’s on by default. Host <span className="kbd">127.0.0.1</span>, port <span className="kbd">8888</span>. If SimHub runs on a different PC, use that PC’s IP address and allow SimHub through its Windows Firewall.</> },
  { title: 'Test, then drive', body: <>Press <b>Test connection</b> below. Once you’re on track the Live page shows “via SimHub” and laps are recorded, matched to your track library and analysed like any other session.</> }
]

export function SimHubGuide() {
  const { settings, saveSettings, statuses } = useApp()
  const [res, setRes] = useState<TestResult | null>(null)
  const [busy, setBusy] = useState(false)
  const sh = settings.simhub
  const st = statuses.find((s) => s.id === 'simhub')
  const test = async () => { setBusy(true); setRes((await api.simhub.test(sh.host, sh.port)) as TestResult); setBusy(false) }
  const live = st?.state === 'connected'

  return (
    <motion.div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', alignItems: 'start' }} variants={stagger} initial="hidden" animate="show">
      <Card hover={false}>
        <CardHead icon={<Cable size={16} />} title="Connect through SimHub" right={<span className="chip cyan">Universal · 90+ games</span>} />
        <div className="muted" style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 16 }}>
          Apex has native connectors for the big sims, but SimHub covers almost everything else — and works even when another app already owns a game’s telemetry. Apex reads SimHub’s own web API (<span className="kbd">/api/getgamedata</span>), the route SimHub’s author recommends for third-party apps, so there’s no plugin to install.
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {STEPS.map((s, i) => (
            <motion.div key={i} className="row" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.06 * i }} style={{ gap: 14, alignItems: 'flex-start' }}>
              <div className="step-num">{i + 1}</div>
              <div><div style={{ fontWeight: 700 }}>{s.title}</div><div className="muted" style={{ fontSize: 13, lineHeight: 1.55, marginTop: 3 }}>{s.body}</div></div>
            </motion.div>
          ))}
        </div>
        <div className="glow-line" />
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Alternative for UDP games (F1, Forza, GT7, DiRT)</div>
        <div className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>If SimHub is holding the game’s UDP port and its game settings offer <b>UDP forwarding</b>, forward to <span className="kbd">127.0.0.1</span> on Apex’s port for that game ({Object.entries(settings.ports).map(([k, v]) => `${k} ${v}`).join(' · ')}). Apex’s native decoder then gets the full packet, including car position for the track map. Don’t forward to 8888/8889 — those belong to SimHub.</div>
        <div className="glow-line" />
        <div style={{ fontWeight: 700, marginBottom: 6 }}>What SimHub data includes</div>
        <div className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>Speed, revs, gear, throttle, brake, clutch, lap times, lap position, track and car names, fuel, tyre temps and wear, ABS/TC flags and heading. SimHub doesn’t publish a normalised steering angle or world position in this feed, so Apex rebuilds the map from heading — for the most detailed analysis, use a native connector when your sim has one.</div>
      </Card>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Card hover={false}>
          <CardHead icon={<Plug size={16} />} title="Connection" right={<Toggle on={sh.enabled} onChange={(x) => saveSettings({ ...settings, simhub: { ...sh, enabled: x } })} label="SimHub" />} />
          <div className="row" style={{ gap: 10 }}>
            <label className="field" style={{ flex: 1 }}>Host<input className="input mono" value={sh.host} onChange={(e) => saveSettings({ ...settings, simhub: { ...sh, host: e.target.value } })} /></label>
            <label className="field" style={{ width: 110 }}>Port<input className="input mono" type="number" value={sh.port} onChange={(e) => saveSettings({ ...settings, simhub: { ...sh, port: Number(e.target.value) } })} /></label>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn primary" onClick={test} disabled={busy} data-narrate="Test SimHub connection">{busy ? <Loader2 size={15} className="spin" /> : <Activity size={15} />} Test connection</button>
            <a className="btn ghost" href={`http://${sh.host}:${sh.port}/`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open SimHub web</a>
          </div>
          {res && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 14, padding: 14, borderRadius: 12, border: `1px solid ${res.ok ? 'rgba(53,242,154,0.35)' : 'rgba(255,45,85,0.35)'}`, background: res.ok ? 'rgba(53,242,154,0.06)' : 'rgba(255,45,85,0.06)' }}>
              <div className="row" style={{ gap: 8, fontWeight: 700 }}>{res.ok ? <CheckCircle2 size={16} color="var(--green)" /> : <XCircle size={16} color="var(--accent)" />}{res.status}</div>
              {res.ok && <div className="kv" style={{ marginTop: 10 }}>
                <span>Latency</span><span className="mono">{res.latencyMs} ms</span>
                <span>Game</span><span>{res.game ?? '—'}</span>
                <span>Track</span><span>{res.track ?? '—'}</span>
                <span>Car</span><span>{res.car ?? '—'}</span>
                <span>Data fields</span><span className="mono">{res.fields}</span>
              </div>}
            </motion.div>
          )}
        </Card>
        <Card hover={false}>
          <CardHead icon={<Radio size={16} />} title="Live status" />
          <div className="row" style={{ gap: 10 }}>
            <span className="dot pulse" style={{ color: live ? 'var(--green)' : st?.state === 'listening' ? 'var(--amber)' : 'var(--text-3)' }} />
            <span>{st?.detail ?? (sh.enabled ? 'Starting…' : 'SimHub connector is off')}</span>
          </div>
          {st?.game && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>SimHub reports: {st.game}{simName[st.game.toLowerCase()] ? '' : ''}</div>}
        </Card>
      </div>
    </motion.div>
  )
}
