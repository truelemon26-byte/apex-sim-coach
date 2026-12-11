import { NoDataCard } from '../components/NoDataCard'
import { AnimatePresence, motion } from 'framer-motion'
import { BarChart3, Brain, FileUp, Search, Trash2, Timer, Layers, AlertTriangle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Card, CardHead, Page, PageHeader, Stat, rise, swap } from '../components/ui'
import { Bars } from '../components/charts'
import { useApp } from '../lib/store'
import { useSession } from '../lib/useSession'
import { api } from '../lib/api'
import { formatLapTime, relDate, simName } from '../lib/format'
import { bestSectors, lapStats, theoreticalBest, isTimedLap, hasTrustedSectors } from '@shared/analysis/laps'

export default function Sessions() {
  const { sessions, selectedSessionId, selectSession, go, refreshSessions } = useApp()
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const filtered = useMemo(() => sessions.filter((s) => `${s.track} ${s.car} ${simName[s.sim]} ${s.type}`.toLowerCase().includes(q.toLowerCase())), [sessions, q])
  const sel = useSession(selectedSessionId)
  const stats = sel ? lapStats(sel) : null
  const bs = sel ? bestSectors(sel) : []
  const best = sel ? Math.min(...sel.laps.filter(isTimedLap).map((l) => l.time)) : 0
  const unreliable = sel ? sel.laps.filter((l) => l.timing === 'unreliable') : []
  const timedLaps = sel ? sel.laps.filter((l) => l.kind !== 'out' && l.timing !== 'unreliable') : []

  const importIbt = async () => {
    try {
      const ids = (await api.sessions.importIbt()) as string[]
      if (ids.length) { setMsg(`Imported ${ids.length} session${ids.length > 1 ? 's' : ''} from .ibt`); await refreshSessions(); selectSession(ids[0]) }
    } catch (e) { setMsg(`Import failed: ${(e as Error).message}`) }
  }

  return (
    <Page>
      <PageHeader eyebrow="History" title="Session" accent="archive" subtitle="Every outing is recorded lap by lap with full telemetry. Pick one to see the breakdown."
        right={<>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--text-3)' }} />
            <input className="input" style={{ paddingLeft: 34, width: 240 }} placeholder="Filter by track, car, sim…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn" onClick={importIbt} data-narrate="Import iRacing telemetry file"><FileUp size={16} /> Import .ibt</button>
        </>} />
      {msg && <motion.div variants={rise} className="chip cyan" style={{ marginBottom: 14 }}>{msg}</motion.div>}
      <div className="grid" style={{ gridTemplateColumns: 'minmax(280px, 400px) minmax(0, 1fr)', alignItems: 'start' }}>
        <Card hover={false} style={{ padding: 10, maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' }}>
          {filtered.map((s, i) => (
            <motion.button key={s.id} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.035 }}
              onClick={() => selectSession(s.id)} data-narrate={`${s.track}, ${s.lapCount} laps, ${relDate(s.date)}`}
              style={{ position: 'relative', width: '100%', textAlign: 'left', border: 0, background: 'transparent', padding: '12px 14px', borderRadius: 12, cursor: 'pointer', display: 'block', zIndex: 0 }}>
              {selectedSessionId === s.id && <motion.span layoutId="sess-sel" className="nav-bg" style={{ position: 'absolute', inset: 0, borderRadius: 12, background: 'linear-gradient(90deg, rgba(255,45,85,0.16), rgba(255,45,85,0.02))', border: '1px solid rgba(255,45,85,0.3)', zIndex: -1 }} />}
              <div className="spread">
                <span style={{ fontWeight: 600 }}>{s.track}</span>
                <span className="mono" style={{ fontWeight: 600 }}>{formatLapTime(s.bestLap)}</span>
              </div>
              <div className="spread" style={{ marginTop: 6 }}>
                <span className="dim" style={{ fontSize: 12 }}>{simName[s.sim]} · {s.car} · {s.lapCount} laps</span>
                <span className="row" style={{ gap: 6 }}>
                  {s.type !== 'practice' && <span className={`chip ${s.type === 'drill' ? 'violet' : 'amber'}`} style={{ padding: '2px 8px', fontSize: 10 }}>{s.type}</span>}
                  <span className="dim" style={{ fontSize: 11 }}>{relDate(s.date)}</span>
                </span>
              </div>
            </motion.button>
          ))}
          {!filtered.length && (sessions.length ? <div className="empty">No sessions match.</div> : <div className="empty" data-testid="sessions-none">No sessions recorded yet.</div>)}
        </Card>

        <AnimatePresence mode="wait">
          {sel && stats ? (
            <motion.div key={sel.id} variants={swap} initial="hidden" animate="show" exit="exit" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <Card>
                <div className="spread">
                  <div>
                    <div className="eyebrow">{simName[sel.sim]} · {new Date(sel.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</div>
                    <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: 34, textTransform: 'uppercase', marginTop: 6 }}>{sel.track}</div>
                    <div className="muted">{sel.car} · {sel.type} · {(sel.trackLength / 1000).toFixed(3)} km</div>
                  </div>
                  <div className="row">
                    <button className="btn" onClick={() => go('coach')} data-narrate="Coach debrief"><Brain size={16} /> Debrief</button>
                    <button className="btn primary" onClick={() => go('analysis')} data-narrate="Analyse laps"><BarChart3 size={16} /> Analyse laps</button>
                    <button className="btn ghost" title="Delete session" onClick={async () => { if (confirm('Delete this session?')) { await api.sessions.remove(sel.id); selectSession(null); refreshSessions() } }} data-narrate="Delete session"><Trash2 size={16} /></button>
                  </div>
                </div>
                <div className="glow-line" />
                <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
                  <Stat label="Best lap" value={formatLapTime(stats.best)} mono />
                  <Stat label="Theoretical" value={formatLapTime(theoreticalBest(sel))} mono />
                  <Stat label="Average" value={formatLapTime(stats.average)} mono />
                  <Stat label="Consistency" value={stats.consistency != null ? `${Math.round(stats.consistency)}%` : '—'} />
                  <Stat label="Valid laps" value={`${stats.valid}/${sel.laps.length}`} />
                </div>
              </Card>
              {unreliable.length > 0 && (
                <Card hover={false} glow="rgba(255,200,61,0.10)">
                  <CardHead icon={<AlertTriangle size={16} color="#ffc83d" />} title="Timing unreliable" right={<span className="chip amber">{unreliable.length} lap{unreliable.length === 1 ? '' : 's'} excluded</span>} />
                  <div className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>{unreliable[0].timingNote}</div>
                  {sel.simBestLap ? <div style={{ fontSize: 13, marginTop: 6 }}>Best reported by the sim: <span className="mono">{formatLapTime(sel.simBestLap)}</span></div> : null}
                </Card>
              )}
              <Card>
                <CardHead icon={<Timer size={16} />} title="Lap times" right={<span className="chip green">best highlighted</span>} />
                <Bars data={timedLaps.map((l) => ({ label: `L${l.number}`, value: l.time }))} fmt={(v) => v.toFixed(1)} height={150}
                  highlight={timedLaps.findIndex((l) => isTimedLap(l) && l.time === best)} color="rgba(255,255,255,0.16)" />
              </Card>
              <Card>
                <CardHead icon={<Layers size={16} />} title="Lap & sector breakdown" right={<span className="row" style={{ gap: 8 }}><span className="chip violet">purple = best sector</span>{sel.laps.some((l) => l.sectorSource === 'sim') ? <span className="chip cyan">sectors: sim splits</span> : bs.length ? <span className="chip">sectors: estimated</span> : null}<span className="chip green">green = best lap</span></span>} />
                <table className="data">
                  <thead><tr><th>Lap</th><th>Time</th><th>Δ best</th>{bs.map((_, i) => <th key={i}>S{i + 1}</th>)}<th>Fuel</th><th>Status</th></tr></thead>
                  <tbody>
                    {sel.laps.map((l) => (
                      <tr key={l.id} className="clickable" onClick={() => { useApp.getState().setCompare(l.number, null); go('analysis') }}>
                        <td className="mono">{l.number}</td>
                        <td className={`mono ${isTimedLap(l) && l.time === best ? 'best' : ''}`} style={{ fontWeight: 600 }} title={l.timingNote}>{l.timing === 'unreliable' ? <span className="chip amber" style={{ padding: '2px 8px' }}>Timing unreliable</span> : <>{formatLapTime(l.time)}{l.timing === 'official' ? '' : l.timing === 'estimated' ? <span className="dim" style={{ fontSize: 10, marginLeft: 4 }}>est.</span> : ''}</>}</td>
                        <td className="mono dim">{!isTimedLap(l) || l.time === best ? '—' : `+${(l.time - best).toFixed(3)}`}</td>
                        {bs.map((_, i) => { const sv = hasTrustedSectors(l) ? l.sectors[i] : undefined; return <td key={i} className={`mono ${sv !== undefined && isTimedLap(l) && Math.abs(sv - bs[i]) < 1e-6 ? 'purple' : ''}`}>{sv !== undefined ? sv.toFixed(3) : '—'}</td> })}
                        <td className="mono dim">{l.fuelUsed?.toFixed(2) ?? '—'}</td>
                        <td>{l.kind === 'out' ? <span className="chip" style={{ padding: '2px 8px' }}>out lap</span> : l.kind === 'in' ? <span className="chip" style={{ padding: '2px 8px' }}>in lap</span> : l.timing === 'unreliable' ? <span className="chip amber" style={{ padding: '2px 8px' }}>excluded</span> : l.valid ? <span className="chip green" style={{ padding: '2px 8px' }}>valid</span> : <span className="chip red" style={{ padding: '2px 8px' }}>invalid</span>}{l.traceMismatch && l.timing !== 'unreliable' ? <span className="chip amber" style={{ padding: '2px 8px', marginLeft: 4 }} title={l.timingNote}>partial trace</span> : null}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </motion.div>
          ) : sessions.length ? <Card><div className="empty">Select a session.</div></Card> : <NoDataCard line="Every lap you record from a sim appears here with full telemetry. Nothing has been recorded yet, so there is nothing to show." />}
        </AnimatePresence>
      </div>
    </Page>
  )
}
