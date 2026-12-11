import { AnimatePresence, motion } from 'framer-motion'
import { Activity, CircleStop, Cpu, Flag, Fuel, Gauge, Play, Radio, Thermometer, Wifi } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Card, CardHead, Page, PageHeader, rise, stagger } from '../components/ui'
import { DeltaBar, GForce, Pedals, Tacho, Wheel } from '../components/gauges'
import { LineChart, TrackMap } from '../components/charts'
import { matchLive } from '@shared/tracklib/library'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { formatLapTime } from '../lib/format'
import { buildTrack, TRACKS, trackByName } from '@shared/tracks'
import type { LapTrace, TelemetryFrame } from '@shared/types'

function useLiveDelta(frame: TelemetryFrame | null) {
  const cur = useRef<{ lap: number; d: number[]; t: number[] }>({ lap: -1, d: [], t: [] })
  const best = useRef<{ time: number; d: number[]; t: number[] } | null>(null)
  if (!frame || frame.lapTime == null) return null
  const c = cur.current
  if (frame.lap !== c.lap) {
    if (c.lap >= 0 && c.t.length > 50 && frame.lastLapTime && (!best.current || frame.lastLapTime < best.current.time)) best.current = { time: frame.lastLapTime, d: c.d, t: c.t }
    cur.current = { lap: frame.lap, d: [], t: [] }
  }
  const cc = cur.current
  if (!cc.d.length || frame.lapDist > cc.d[cc.d.length - 1]) { cc.d.push(frame.lapDist); cc.t.push(frame.lapTime) }
  const b = best.current
  if (!b) return null
  let lo = 0, hi = b.d.length - 1
  if (frame.lapDist <= b.d[0] || frame.lapDist >= b.d[hi]) return null
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b.d[m] <= frame.lapDist) lo = m; else hi = m }
  const f = (frame.lapDist - b.d[lo]) / (b.d[hi] - b.d[lo])
  return frame.lapTime - (b.t[lo] + (b.t[hi] - b.t[lo]) * f)
}

export default function Live() {
  const { frame, statuses, detected } = useApp()
  const [demoTrack, setDemoTrack] = useState('brands-indy')
  const demo = statuses.find((s) => s.id === 'demo')
  const running = statuses.find((s) => s.state === 'connected')
  const live = running && frame && Date.now() > 0
  const delta = useLiveDelta(live ? frame : null)
  const buf = useRef<{ t: number; speed: number; thr: number; brk: number }[]>([])
  if (live && frame) {
    buf.current.push({ t: frame.time, speed: frame.speed * 3.6, thr: frame.throttle * 100, brk: frame.brake * 100 })
    const cut = frame.time - 12
    while (buf.current.length && buf.current[0].t < cut) buf.current.shift()
  }
  const trackDef = frame?.track ? trackByName(frame.track) : undefined
  const library = useApp((st) => st.library)
  const openTrack = useApp((st) => st.openTrack)
  const liveTrack = useMemo(() => (frame?.track ? matchLive(library.entries, { sim: frame.sim, track: frame.trackConfig ? `${frame.track} - ${frame.trackConfig}` : frame.track, length: frame.trackLength })?.entry ?? null : null), [frame?.track, frame?.sim, library])
  const mapTrace: LapTrace | null = useMemo(() => {
    if (!trackDef) return null
    const t = buildTrack(trackDef.id)
    const d = t.points.map((p) => p.d)
    return { d, t: d.map(() => 0), speed: t.points.map((p) => 30 + 60 / (1 + Math.abs(p.kappa) * 120)), throttle: d.map(() => 1), brake: d.map(() => 0), steer: d.map(() => 0), gear: d.map(() => 3), rpm: d.map(() => 0), x: t.points.map((p) => p.x), y: t.points.map((p) => p.y) }
  }, [trackDef?.id])

  const start = async () => { await api.telemetry.startDemo(demoTrack) }
  const stop = async () => { await api.telemetry.stopDemo(); buf.current = [] }

  return (
    <Page>
      <PageHeader eyebrow="Live telemetry" title="On" accent="track"
        subtitle="Apex auto-detects the sim you launch and starts recording. No sim to hand? Stream a physics-simulated demo session through the exact same pipeline (demo laps are never saved or counted anywhere)."
        right={running?.id === 'demo' ? <button className="btn" onClick={stop} data-narrate="Stop demo"><CircleStop size={16} /> Stop demo</button> : (
          <>
            <div className="tabs">
              {TRACKS.map((t) => (
                <button key={t.id} className={`tab ${demoTrack === t.id ? 'active' : ''}`} onClick={() => setDemoTrack(t.id)} data-narrate={t.name}>
                  {demoTrack === t.id && <motion.span layoutId="tab-demo" className="tab-bg" />}{t.name}
                </button>
              ))}
            </div>
            <button className="btn primary" onClick={start} data-narrate="Start demo session"><Play size={16} /> Start demo</button>
          </>
        )} />

      <AnimatePresence mode="wait">
        {live && frame ? (
          <motion.div key="live" variants={stagger} initial="hidden" animate="show" exit={{ opacity: 0 }}>
            <div className="grid" style={{ gridTemplateColumns: '1.1fr 1.4fr 1fr' }}>
              <Card style={{ display: 'grid', placeItems: 'center' }}>
                <Tacho rpm={frame.rpm} maxRpm={frame.maxRpm ?? 8000} speedKmh={frame.speed * 3.6} gear={frame.gear} size={300} />
              </Card>
              <Card>
                <div className="spread">
                  <div>
                    <div className="stat-label">Lap {frame.lap} · {liveTrack?.name ?? frame.track}{frame.game ? ` · via SimHub (${frame.game})` : ''}{liveTrack && <button className="btn ghost sm" style={{ marginLeft: 6, padding: '2px 8px' }} onClick={() => openTrack(liveTrack.key)} data-narrate="Open track breakdown">Breakdown →</button>}</div>
                    <div className="mono" style={{ fontSize: 46, fontWeight: 600, letterSpacing: '-0.03em', marginTop: 6 }}>{formatLapTime(frame.lapTime ?? 0)}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="stat-label">Last</div><div className="mono" style={{ fontSize: 18 }}>{formatLapTime(frame.lastLapTime)}</div>
                    <div className="stat-label" style={{ marginTop: 8 }}>Best</div><div className="mono best" style={{ fontSize: 18 }}>{formatLapTime(frame.bestLapTime)}</div>
                  </div>
                </div>
                <div style={{ marginTop: 18 }}><DeltaBar delta={delta ?? 0} /></div>
                <div className="row" style={{ gap: 8, marginTop: 18 }}>
                  {[0, 1, 2].map((s) => <div key={s} style={{ flex: 1, height: 6, borderRadius: 6, background: (frame.sector ?? 0) > s ? 'var(--green)' : (frame.sector ?? 0) === s ? 'var(--grad)' : 'rgba(255,255,255,0.08)' }} />)}
                </div>
                <div className="spread" style={{ marginTop: 6 }}>{['S1', 'S2', 'S3'].map((s) => <span key={s} className="stat-label">{s}</span>)}</div>
                <div style={{ marginTop: 14 }}>
                  <LineChart height={130} series={[
                    { x: buf.current.map((p) => p.t - (frame.time - 12)), y: buf.current.map((p) => p.speed), color: '#22d3ee', label: 'Speed', fill: true },
                    { x: buf.current.map((p) => p.t - (frame.time - 12)), y: buf.current.map((p) => p.thr * 2.5), color: '#35f29a', label: 'Throttle', dashed: true },
                    { x: buf.current.map((p) => p.t - (frame.time - 12)), y: buf.current.map((p) => p.brk * 2.5), color: '#ff2d55', label: 'Brake' }
                  ]} xMax={12} yMin={0} yMax={300} label="Speed · throttle · brake — last 12 s" xLabel={() => ''} />
                </div>
              </Card>
              <Card>
                <CardHead icon={<Flag size={16} />} title="Position" />
                {mapTrace ? <TrackMap trace={mapTrace} cursor={frame.lapDist} height={250} /> : <div className="empty">Track map builds after your first lap.</div>}
              </Card>
            </div>
            <div className="grid" style={{ gridTemplateColumns: 'auto auto auto 1fr', marginTop: 18 }}>
              <Card><CardHead title="Pedals" /><Pedals throttle={frame.throttle} brake={frame.brake} clutch={frame.clutch} height={150} /></Card>
              <Card style={{ display: 'grid', placeItems: 'center' }}><div className="card-title" style={{ marginBottom: 12 }}>Steering</div><Wheel steer={frame.steer} size={150} /></Card>
              <Card style={{ display: 'grid', placeItems: 'center' }}><div className="card-title" style={{ marginBottom: 12 }}>G-force</div><GForce lat={frame.latG ?? 0} lon={frame.lonG ?? 0} size={150} /></Card>
              <Card>
                <CardHead icon={<Thermometer size={16} />} title="Car" />
                <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {(frame.tyreTemp ?? [0, 0, 0, 0]).map((t, i) => {
                    const col = t > 95 ? '#ff2d55' : t > 75 ? '#35f29a' : '#22d3ee'
                    return (
                      <div key={i} style={{ padding: 12, borderRadius: 12, border: `1px solid ${col}55`, background: `${col}12` }}>
                        <div className="stat-label">{['FL', 'FR', 'RL', 'RR'][i]}</div>
                        <div className="mono" style={{ fontSize: 20, color: col }}>{Math.round(t)}°</div>
                      </div>
                    )
                  })}
                </div>
                <div className="spread" style={{ marginTop: 14 }}>
                  <span className="row muted" style={{ gap: 6 }}><Fuel size={14} /> Fuel</span>
                  <span className="mono">{frame.fuel?.toFixed(1) ?? '—'} L</span>
                </div>
                <div className="row" style={{ gap: 8, marginTop: 10 }}>
                  <span className={`chip ${frame.lockup && frame.lockup > 0.3 ? 'red' : ''}`}>LOCK</span>
                  <span className={`chip ${frame.wheelspin && frame.wheelspin > 0.3 ? 'amber' : ''}`}>SPIN</span>
                  <span className={`chip ${frame.absActive ? 'cyan' : ''}`}>ABS</span>
                  <span className={`chip ${frame.tcActive ? 'violet' : ''}`}>TC</span>
                </div>
              </Card>
            </div>
          </motion.div>
        ) : (
          <motion.div key="idle" variants={stagger} initial="hidden" animate="show" exit={{ opacity: 0 }}>
            <Card style={{ padding: 36, marginBottom: 18 }} glow="rgba(34,211,238,0.08)">
              <div className="row" style={{ gap: 28 }}>
                <div style={{ position: 'relative', width: 110, height: 110, flex: 'none' }}>
                  {[0, 1, 2].map((i) => (
                    <motion.div key={i} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid var(--accent)' }}
                      animate={{ scale: [0.4, 1.3], opacity: [0.8, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }} />
                  ))}
                  <div style={{ position: 'absolute', inset: 30, borderRadius: '50%', background: 'var(--grad)', display: 'grid', placeItems: 'center', boxShadow: '0 0 40px var(--accent-glow)' }}><Radio size={22} color="#fff" /></div>
                </div>
                <div>
                  <div style={{ fontFamily: 'var(--display)', fontSize: 30, fontWeight: 800, fontStyle: 'italic', textTransform: 'uppercase' }}>Waiting for a sim…</div>
                  <p className="muted" style={{ maxWidth: 620, lineHeight: 1.6, margin: '8px 0 0' }}>
                    {detected ? <>Detected <b>{detected}</b> running — telemetry will appear as soon as you leave the pits.</> : <>Launch any supported sim and drive. Shared-memory sims are read automatically; UDP sims need telemetry output switched on (see Garage → Sim setup). Or hit <b>Start demo</b> to watch a simulated GT3 lap around {TRACKS.find((t) => t.id === demoTrack)?.name}.</>}
                  </p>
                </div>
              </div>
            </Card>
            <motion.div variants={rise}><h2 className="section" style={{ marginBottom: 14 }}><Cpu size={18} color="var(--accent)" /> Connectors</h2></motion.div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              {statuses.filter((s) => s.id !== 'demo').concat(demo ? [demo] : []).map((s) => {
                const col = s.state === 'connected' ? 'var(--green)' : s.state === 'listening' ? 'var(--cyan)' : s.state === 'error' ? 'var(--accent)' : 'var(--text-3)'
                return (
                  <Card key={s.id} style={{ padding: 16 }}>
                    <div className="spread">
                      <span className="row" style={{ gap: 8, fontWeight: 600 }}>{s.kind === 'udp' ? <Wifi size={15} /> : s.kind === 'demo' ? <Activity size={15} /> : <Gauge size={15} />}{s.name}</span>
                      <span className="dot pulse" style={{ color: col }} />
                    </div>
                    <div className="row" style={{ gap: 6, marginTop: 10 }}>
                      <span className="chip">{s.kind === 'shared-memory' ? 'Shared memory' : s.kind.toUpperCase()}</span>
                      {s.port && <span className="chip mono">:{s.port}</span>}
                      <span className="chip" style={{ color: col }}>{s.state}</span>
                    </div>
                    <div className="dim" style={{ fontSize: 11.5, marginTop: 10, lineHeight: 1.45, minHeight: 32 }}>{s.detail}</div>
                  </Card>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  )
}
