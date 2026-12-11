import { NoDataCard } from '../components/NoDataCard'
import { motion } from 'framer-motion'
import { Activity, CornerDownRight, GitCompare, Map as MapIcon, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Card, CardHead, Page, PageHeader, Tabs, stagger } from '../components/ui'
import { LineChart, TraceStack, TrackMap } from '../components/charts'
import { useApp } from '../lib/store'
import { benchmarkFor, useReport, useSession } from '../lib/useSession'
import { formatLapTime, simName } from '../lib/format'
import { deltaTrace, valueAt } from '@shared/analysis/interp'
import { cornerMetrics } from '@shared/analysis/corners'
import type { LapTrace } from '@shared/types'

const REF = -1

export default function Analysis() {
  const { sessions, selectedSessionId, selectSession, compare, setCompare, go } = useApp()
  const s = useSession(selectedSessionId)
  const report = useReport(s)
  const [cursor, setCursor] = useState<number | null>(null)
  const [mapMode, setMapMode] = useState<'speed' | 'brake'>('speed')
  const [hl, setHl] = useState<number | null>(null)
  const bench = s ? benchmarkFor(s) : undefined

  const bestNo = report?.refLap ?? s?.laps[0]?.number ?? 1
  const lapA = compare.lapA ?? bestNo
  const lapB = compare.lapB ?? (bench ? REF : s?.laps.filter((l) => l.valid && l.number !== lapA).sort((a, b) => a.time - b.time)[0]?.number ?? null)
  const trA = s?.laps.find((l) => l.number === lapA)
  const traceB: LapTrace | undefined = lapB === REF ? bench : s?.laps.find((l) => l.number === lapB)?.trace
  const timeB = lapB === REF ? bench?.t[bench.t.length - 1] : s?.laps.find((l) => l.number === lapB)?.time

  const delta = useMemo(() => (trA && traceB ? deltaTrace(trA.trace, traceB) : null), [trA, traceB])
  const zones = report?.zones.filter((z) => !z.flat) ?? []
  const cornerRows = useMemo(() => {
    if (!trA || !traceB) return []
    return zones.map((z) => {
      const a = cornerMetrics(trA.trace, z), b = cornerMetrics(traceB, z)
      return { z, a, b, lost: a.time - b.time }
    })
  }, [trA, traceB, zones.length])
  const maxLost = Math.max(0.05, ...cornerRows.map((r) => Math.abs(r.lost)))

  if (!s || !report || !trA) return <Page key="empty"><PageHeader eyebrow="Lap analysis" title="Lap" accent="analysis" subtitle={sessions.length ? 'Select a session first.' : 'Nothing to analyse yet.'} />
    {sessions.length ? <Card><div className="empty">Pick a session from the archive to analyse it.<div style={{ marginTop: 12 }}><button className="btn primary" onClick={() => go('sessions')}>Open sessions</button></div></div></Card>
      : <NoDataCard line="Lap analysis works on laps recorded from your sims. Nothing has been recorded yet, so there is nothing to analyse." />}</Page>
  const lapOpts = s.laps.map((l) => ({ v: l.number, label: `Lap ${l.number} · ${formatLapTime(l.time)}${l.kind === 'out' ? ' (out)' : l.kind === 'in' ? ' (in)' : l.timing === 'unreliable' ? ' (timing unreliable)' : l.valid ? '' : ' (inv)'}${l.number === bestNo ? ' ★' : ''}` }))

  return (
    <Page>
      <PageHeader eyebrow={`${simName[s.sim]} · ${s.car}`} title={s.track} subtitle="Overlay any two laps, or race against the coach's physics-optimal reference lap. Hover any chart — every trace, the delta and the map stay in sync."
        right={<>
          <select className="input" style={{ width: 260 }} value={s.id} onChange={(e) => selectSession(e.target.value)}>
            {sessions.map((x) => <option key={x.id} value={x.id}>{x.track} · {new Date(x.date).toLocaleDateString('en-GB')} · {formatLapTime(x.bestLap)}</option>)}
          </select>
        </>} />

      <motion.div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 18 }} variants={stagger}>
        <Card style={{ padding: 16 }}>
          <div className="row" style={{ gap: 10 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: '#ff2d55', boxShadow: '0 0 12px #ff2d55' }} /><span className="stat-label">Lap A</span></div>
          <select className="input" style={{ marginTop: 10 }} value={lapA} onChange={(e) => setCompare(Number(e.target.value), lapB)}>{lapOpts.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}</select>
        </Card>
        <Card style={{ padding: 16 }}>
          <div className="row" style={{ gap: 10 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: '#22d3ee', boxShadow: '0 0 12px #22d3ee' }} /><span className="stat-label">Lap B (reference)</span></div>
          <select className="input" style={{ marginTop: 10 }} value={lapB ?? ''} onChange={(e) => setCompare(lapA, Number(e.target.value))}>
            {bench && <option value={REF}>Coach reference · {formatLapTime(bench.t[bench.t.length - 1])}</option>}
            {lapOpts.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
          </select>
        </Card>
        <Card style={{ padding: 16 }} glow="rgba(53,242,154,0.08)">
          <div className="spread">
            <div><div className="stat-label">Gap A → B</div><div className={`mono ${trA.time - (timeB ?? 0) > 0 ? 'down' : 'up'}`} style={{ fontSize: 28, fontWeight: 600, marginTop: 8 }}>{timeB ? `${trA.time - timeB >= 0 ? '+' : '−'}${Math.abs(trA.time - timeB).toFixed(3)}s` : '—'}</div></div>
            {cursor != null && (
              <div style={{ textAlign: 'right' }}>
                <div className="stat-label">@ {Math.round(cursor)} m</div>
                <div className="mono" style={{ fontSize: 13, marginTop: 6 }}><span style={{ color: '#ff2d55' }}>{Math.round(valueAt(trA.trace, 'speed', cursor) * 3.6)}</span> / <span style={{ color: '#22d3ee' }}>{traceB ? Math.round(valueAt(traceB, 'speed', cursor) * 3.6) : '—'}</span> km/h</div>
              </div>
            )}
          </div>
        </Card>
      </motion.div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card hover={false}>
            <CardHead icon={<TrendingUp size={16} />} title="Time delta" right={<span className="dim" style={{ fontSize: 12 }}>above zero = A losing time</span>} />
            {delta && <LineChart series={[{ x: delta.d, y: delta.delta, color: '#ffb020', label: 'Δ', fill: true }]} height={130} xMax={s.trackLength} cursor={cursor} onCursor={setCursor} zeroLine fmt={(v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}`} unit="s" zones={zones} />}
          </Card>
          <Card hover={false}>
            <CardHead icon={<Activity size={16} />} title="Telemetry overlay" right={<span className="row" style={{ gap: 8 }}><span className="chip red">A · L{lapA}</span><span className="chip cyan">B · {lapB === REF ? 'Reference' : `L${lapB}`}</span></span>} />
            <TraceStack a={trA.trace} b={traceB} zones={zones} length={s.trackLength} cursor={cursor} onCursor={setCursor} />
          </Card>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, position: 'sticky', top: 0 }}>
          <Card hover={false}>
            <CardHead icon={<MapIcon size={16} />} title="Track map" right={<Tabs id="map" value={mapMode} onChange={setMapMode} options={[{ value: 'speed', label: 'Speed' }, { value: 'brake', label: 'Inputs' }]} />} />
            <TrackMap trace={trA.trace} mode={mapMode} zones={zones} cursor={cursor} height={330} highlight={hl} />
          </Card>
          <Card hover={false}>
            <CardHead icon={<CornerDownRight size={16} />} title="Corner by corner" right={<GitCompare size={15} className="dim" />} />
            <table className="data">
              <thead><tr><th>Corner</th><th>Brake</th><th>Min</th><th>Exit</th><th style={{ width: 96 }}>Δ time</th></tr></thead>
              <tbody>
                {cornerRows.map((r) => (
                  <tr key={r.z.index} className={`clickable ${hl === r.z.index ? 'sel' : ''}`} onMouseEnter={() => setHl(r.z.index)} onMouseLeave={() => setHl(null)} onClick={() => setCursor(r.z.apex)}>
                    <td><div style={{ fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 150 }} title={r.z.name}><span className="mono" style={{ color: 'var(--accent)' }}>T{r.z.index + 1}</span> {r.z.name}</div></td>
                    <td className="mono" style={{ fontSize: 12 }}>{r.a.brakePoint != null ? `${Math.round(r.a.brakePoint)}` : '—'}<span className="dim">{r.b.brakePoint != null && r.a.brakePoint != null ? ` ${r.a.brakePoint - r.b.brakePoint >= 0 ? '+' : ''}${Math.round(r.a.brakePoint - r.b.brakePoint)}` : ''}</span></td>
                    <td className="mono" style={{ fontSize: 12 }}>{Math.round(r.a.minSpeed * 3.6)}<span className={r.a.minSpeed < r.b.minSpeed ? 'down' : 'up'}> {Math.round((r.a.minSpeed - r.b.minSpeed) * 3.6) >= 0 ? '+' : ''}{Math.round((r.a.minSpeed - r.b.minSpeed) * 3.6)}</span></td>
                    <td className="mono" style={{ fontSize: 12 }}>{Math.round(r.a.exitSpeed * 3.6)}</td>
                    <td>
                      <div className="row" style={{ gap: 8 }}>
                        <div style={{ flex: 1, height: 6, borderRadius: 6, background: 'rgba(255,255,255,0.05)', position: 'relative' }}>
                          <motion.div initial={{ width: 0 }} animate={{ width: `${(Math.abs(r.lost) / maxLost) * 100}%` }} transition={{ duration: 0.8 }} style={{ height: '100%', borderRadius: 6, background: r.lost > 0 ? 'var(--grad)' : 'var(--green)' }} />
                        </div>
                        <span className={`mono ${r.lost > 0 ? 'down' : 'up'}`} style={{ fontSize: 11, width: 40, textAlign: 'right' }}>{r.lost >= 0 ? '+' : ''}{r.lost.toFixed(2)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="dim" style={{ fontSize: 11, marginTop: 10 }}>Brake = braking point (m from S/F) and difference to B. Min/Exit in km/h.</div>
          </Card>
        </div>
      </div>
    </Page>
  )
}
