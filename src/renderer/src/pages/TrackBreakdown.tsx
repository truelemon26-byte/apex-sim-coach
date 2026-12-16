import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Brain, ChevronRight, Flag as FlagIcon, Gauge, Info, ListOrdered, Map as MapIcon, Route as RouteIcon, Target, Timer, TrendingUp, Volume2, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { parseAiLine, AiLine } from '@shared/tracklib/aiLine'
import { buildBreakdown, isEstimate, PROVENANCE_LABEL, TrackBreakdown as TB } from '@shared/tracklib/breakdown'
import { AnimatedNumber, Bar, Card, CardHead, Page, PageHeader, stagger, swap } from '../components/ui'
import { RacingLine } from '../components/RacingLine'
import { Flag } from '../components/profile'
import { VideoList, videosForTrack } from '../components/YouTube'
import { useApp } from '../lib/store'
import { useAllSessions } from '../lib/useSession'
import { api } from '../lib/api'
import { formatLapTime, simName } from '../lib/format'
import { spokenLine } from '@shared/voice/dialogue'
import { speak, speakSequence, stopSpeaking } from '../lib/voice'
import { ISO2 } from './Tracks'

export const breakdownCache = new Map<string, TB>()

export default function TrackBreakdown() {
  const { trackKey, library, go, settings, profile } = useApp()
  const entry = library.entries.find((e) => e.key === trackKey)
  const all = useAllSessions()
  const mine = useMemo(() => all.filter((s) => s.trackKey === trackKey), [all, trackKey])
  const [ai, setAi] = useState<AiLine | null | undefined>(undefined)
  const [sel, setSel] = useState<number | null>(null)
  const [outline, setOutline] = useState<string | null>(null)
  useEffect(() => {
    if (!trackKey) return
    setAi(undefined)
    api.tracks.aiLine(trackKey).then((buf: Uint8Array | null) => { try { setAi(buf ? parseAiLine(buf) : null) } catch { setAi(null) } })
    api.tracks.outline(trackKey).then((u: string | null) => setOutline(u))
  }, [trackKey])
  const bd = useMemo(() => {
    if (!entry || ai === undefined) return null
    const b = buildBreakdown({ entry, sessions: mine, aiLine: ai, level: profile.level })
    breakdownCache.set(entry.key, b)
    return b
  }, [entry, mine.map((s) => s.id + s.laps.length).join(), ai, profile.level])
  useEffect(() => { if (entry) { const seq = spokenLine('nav.track', { track: entry.name }); if (seq) speakSequence(seq.parts, 'nav') } }, [entry?.key])

  if (!entry) return <Page><div className="empty">Pick a track from the library. <button className="btn" onClick={() => go('tracks')}>Track library</button></div></Page>
  const units = settings.units
  const fmtS = (ms: number) => (units === 'imperial' ? `${Math.round(ms * 2.23694)}` : `${Math.round(ms * 3.6)}`)
  const unitL = units === 'imperial' ? 'mph' : 'km/h'
  const iso = ISO2(entry.country)
  const prov = bd?.provenance ?? 'none'
  const provClass = prov === 'measured' ? 'measured' : prov === 'ai-line' ? 'ai-line' : isEstimate(prov) ? 'estimate' : 'none'
  const videos = videosForTrack(entry.name, entry.circuit)
  const selC = bd?.corners.find((c) => c.index === sel)

  const hear = () => {
    if (!bd) return
    stopSpeaking()
    const intro = spokenLine('track.intro', { track: entry.name, length: bd.length / 1000, corners: bd.stats?.corners ?? bd.corners.length })
    if (intro) speakSequence(intro.parts, 'coach')
    const top = bd.strategy.slice(0, 3)
    top.forEach((s, i) => speak(`${i === 0 ? 'First' : i === 1 ? 'Then' : 'And'}, ${s.title.replace(/^\d+\.\s*/, '')}. ${s.detail}`))
  }

  return (
    <Page>
      <PageHeader eyebrow={`${simName[entry.sim] ?? entry.sim} · track breakdown`} title={entry.name} accent={entry.layoutName}
        subtitle={<span className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          {iso && <Flag code={iso} height={13} />}{entry.city ? `${entry.city}, ` : ''}{entry.country}
          <span className={`prov ${provClass}`}>{bd ? PROVENANCE_LABEL[prov] : 'Loading…'}</span>
          {entry.isMod && <span className="chip violet">Mod{entry.author ? ` · ${entry.author}` : ''}</span>}
        </span>}
        right={<>
          <button className="btn ghost" onClick={() => go('tracks')} data-narrate="Back to track library"><ArrowLeft size={15} /> Library</button>
          <button className="btn" onClick={hear} data-narrate="Hear the breakdown"><Volume2 size={15} /> Hear it</button>
          <button className="btn primary" onClick={() => go('live')} data-narrate="Drive it"><Zap size={15} /> Drive it</button>
        </>} />

      {!bd ? <div className="empty">Building breakdown…</div> : (
        <motion.div variants={stagger} initial="hidden" animate="show">
          <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.75fr) minmax(0,1fr)' }}>
            <Card hover={false} style={{ padding: 14 }}>
              <CardHead icon={<RouteIcon size={16} />} title="Ideal line" right={<span className={`prov ${provClass}`}>{prov === 'measured' ? 'Your best sectors' : prov === 'ai-line' ? 'fast_lane.ai' : isEstimate(prov) ? 'Estimated' : 'No data'}</span>} />
              {bd.line ? <RacingLine line={bd.line} corners={bd.corners} height={470} selected={sel} onSelect={setSel} lapTime={bd.refLapTime} units={units} /> : (
                <div style={{ height: 470, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
                  <div>
                    {outline ? <img src={outline} alt="" style={{ maxHeight: 300, filter: 'invert(1) drop-shadow(0 0 8px rgba(255,45,85,0.6))', opacity: 0.85 }} /> : <MapIcon size={60} color="var(--text-3)" />}
                    <div className="muted" style={{ marginTop: 14, maxWidth: 380 }}>No racing-line data for this track yet. Drive three clean laps and Apex will build the line, corners and speeds from <b>your</b> telemetry.</div>
                  </div>
                </div>
              )}
            </Card>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
              <Card>
                <CardHead icon={<Gauge size={16} />} title="Key numbers" />
                <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Num label="Length" value={bd.length ? `${(bd.length / 1000).toFixed(3)} km` : '—'} sub={bd.lengthSource} />
                  <Num label="Reference lap" value={bd.refLapTime ? formatLapTime(bd.refLapTime) : '—'} sub={bd.refLapSource ?? undefined} mono />
                  <Num label="Average speed" value={bd.stats ? <><AnimatedNumber value={+fmtS(bd.stats.avgSpeed)} /> {unitL}</> : '—'} />
                  <Num label="Top speed" value={bd.stats ? <><AnimatedNumber value={+fmtS(bd.stats.topSpeed)} /> {unitL}</> : '—'} />
                  <Num label="Slowest point" value={bd.stats ? `${fmtS(bd.stats.minSpeed)} ${unitL}` : '—'} />
                  <Num label="Corners" value={bd.stats?.corners ?? '—'} />
                </div>
                {bd.stats && (
                  <div style={{ marginTop: 16 }}>
                    <div className="spread" style={{ fontSize: 12, marginBottom: 4 }}><span className="muted">Full throttle</span><span className="mono">{Math.round(bd.stats.fullThrottlePct * 100)}%</span></div>
                    <Bar value={bd.stats.fullThrottlePct} color="linear-gradient(90deg,#35f29a,#22d3ee)" />
                    <div className="spread" style={{ fontSize: 12, margin: '10px 0 4px' }}><span className="muted">Braking</span><span className="mono">{Math.round(bd.stats.brakingPct * 100)}%</span></div>
                    <Bar value={bd.stats.brakingPct} delay={0.1} />
                  </div>
                )}
                {isEstimate(prov) && <div className="row dim" style={{ gap: 6, fontSize: 11.5, marginTop: 12 }}><Info size={12} /> Speeds, gears and brake points are physics estimates for a GT3-class car — your laps will replace them.</div>}
                {prov === 'ai-line' && <div className="row dim" style={{ gap: 6, fontSize: 11.5, marginTop: 12 }}><Info size={12} /> AI-line speeds are the AI’s target pace (usually a bit slower than a quick human). Gears are estimated.</div>}
              </Card>
              {bd.you && (
                <Card>
                  <CardHead icon={<Timer size={16} />} title="You here" />
                  <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                    <Num label="Best lap" value={bd.you.bestLap ? formatLapTime(bd.you.bestLap) : '—'} mono />
                    <Num label="Best sectors" value={bd.you.theoretical ? formatLapTime(bd.you.theoretical) : '—'} mono />
                    <Num label="Sessions" value={bd.you.sessions} />
                    <Num label="Laps" value={bd.you.laps} />
                  </div>
                </Card>
              )}
            </div>
          </div>

          <Card style={{ marginTop: 18 }}>
            <CardHead icon={<FlagIcon size={16} />} title="Sectors" right={<span className="dim" style={{ fontSize: 11.5 }}>Thirds of the lap by distance</span>} />
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 12 }}>
              {bd.sectors.map((s) => (
                <div key={s.index} style={{ padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
                  <div className="spread"><span className="stat-label">Sector {s.index + 1}</span><span className="dim mono" style={{ fontSize: 11 }}>{Math.round(s.from)}–{Math.round(s.to)} m</span></div>
                  <div className="stat-value mono" style={{ fontSize: 24 }}>{s.refTime ? s.refTime.toFixed(3) : '—'}</div>
                  <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{bd.corners.filter((c) => c.apex >= s.from && c.apex < s.to && !c.flat).map((c) => c.name).join(' · ') || '—'}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card style={{ marginTop: 18 }}>
            <CardHead icon={<ListOrdered size={16} />} title="Corner by corner" right={<span className="dim" style={{ fontSize: 11.5 }}>Click a row to highlight it on the map · gear {bd.corners[0]?.gearSource === 'measured' ? 'measured' : 'estimated'}</span>} />
            <div className="scroll-x">
              <table className="data">
                <thead><tr><th>#</th><th>Corner</th><th>Type</th><th>Gear</th><th>Entry</th><th>Apex</th><th>Exit</th><th>Brake</th><th>Board</th><th>Next straight</th>{bd.you && <th>Your apex / exit</th>}{bd.you && <th>vs ref</th>}<th>Priority</th></tr></thead>
                <tbody>
                  {bd.corners.filter((c) => !c.flat).map((c) => (
                    <tr key={c.index} className={`clickable ${sel === c.index ? 'sel' : ''}`} onClick={() => setSel(sel === c.index ? null : c.index)}>
                      <td className="mono">{c.index + 1}</td>
                      <td><b>{c.name}</b> <span className="dim" style={{ fontSize: 11 }}>{c.direction === 'left' ? '↰' : '↱'}</span></td>
                      <td><span className="chip">{c.type}</span></td>
                      <td className="mono">{c.gear}{c.gearSource === 'estimated' && <span className="dim">*</span>}</td>
                      <td className="mono">{fmtS(c.entrySpeed)}</td>
                      <td className="mono" style={{ color: 'var(--accent)' }}>{fmtS(c.apexSpeed)}</td>
                      <td className="mono up">{fmtS(c.exitSpeed)}</td>
                      <td className="mono">{c.brakeBeforeApex !== null ? `${Math.round(c.brakeBeforeApex)} m` : 'lift'}</td>
                      <td className="mono dim">{c.brakeBoard ? `~${c.brakeBoard}` : '—'}</td>
                      <td className="mono dim">{Math.round(c.nextStraight)} m</td>
                      {bd.you && <td className="mono">{c.yourBest ? `${fmtS(c.yourBest.apexSpeed)} / ${fmtS(c.yourBest.exitSpeed)}` : '—'}</td>}
                      {bd.you && <td className={`mono ${(c.lossVsRef ?? 0) > 0.05 ? 'down' : 'up'}`}>{c.lossVsRef !== undefined ? `${c.lossVsRef > 0 ? '+' : ''}${c.lossVsRef.toFixed(2)}s` : '—'}</td>}
                      <td><span className={`chip ${c.priority === 'exit' ? 'green' : c.priority === 'entry' ? 'red' : c.priority === 'commitment' ? 'cyan' : 'amber'}`}>{c.priority}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>Speeds in {unitL}. Brake = distance before the apex where braking starts on the reference. Board = nearest marker board to the turn-in (approximate).{bd.corners[0]?.gearSource === 'estimated' ? ' * gear estimated for a GT3-class gearbox.' : ''}</div>
            <AnimatePresence mode="wait">
              {selC && (
                <motion.div key={selC.index} variants={swap} initial="hidden" animate="show" exit="exit" className="row" style={{ gap: 12, marginTop: 14, padding: 14, borderRadius: 12, background: 'rgba(255,45,85,0.07)', border: '1px solid rgba(255,45,85,0.25)' }}>
                  <Brain size={18} color="var(--accent)" style={{ flex: 'none' }} />
                  <div><b>{selC.name}</b> — {selC.tip}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>

          <div className="grid" style={{ gridTemplateColumns: videos.length ? 'minmax(0,1.3fr) minmax(0,1fr)' : '1fr', marginTop: 18 }}>
            <Card>
              <CardHead icon={<TrendingUp size={16} />} title="Strategy to go faster" right={<span className={`chip ${bd.strategy.some((s) => s.kind === 'personal') ? 'green' : ''}`}>{bd.strategy.some((s) => s.kind === 'personal') ? 'Personalised from your laps' : 'General — drive it to personalise'}</span>} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {bd.strategy.map((s, i) => (
                  <motion.div key={i} className="row" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} style={{ gap: 14, alignItems: 'flex-start', padding: 14, borderRadius: 12, background: 'rgba(255,255,255,0.025)', border: '1px solid var(--line)' }}>
                    <div className="step-num" style={{ background: s.kind === 'personal' ? 'var(--grad)' : s.kind === 'target' ? 'linear-gradient(120deg,#35f29a,#22d3ee)' : s.kind === 'plan' ? 'linear-gradient(120deg,#a78bfa,#6366f1)' : 'rgba(255,255,255,0.08)' }}>
                      {s.kind === 'target' ? <Target size={14} /> : s.kind === 'plan' ? <ChevronRight size={15} /> : i + 1}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="spread"><b style={{ fontSize: 14 }}>{s.title.replace(/^\d+\.\s*/, '')}</b>{s.gain ? <span className="chip green">~{s.gain.toFixed(2)}s/lap</span> : null}</div>
                      <div className="muted" style={{ fontSize: 13, lineHeight: 1.55, marginTop: 4 }}>{s.detail}</div>
                      {s.evidence && <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>{s.evidence}</div>}
                    </div>
                  </motion.div>
                ))}
              </div>
            </Card>
            {videos.length > 0 && <Card><VideoList videos={videos} title="Track guides" columns={1} /></Card>}
          </div>
        </motion.div>
      )}
    </Page>
  )
}

function Num({ label, value, sub, mono }: { label: string; value: React.ReactNode; sub?: string; mono?: boolean }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div className="stat-label">{label}</div>
      <div className={mono ? 'mono' : ''} style={{ fontFamily: mono ? 'var(--mono)' : 'var(--display)', fontWeight: 700, fontSize: mono ? 20 : 26, marginTop: 5 }}>{value}</div>
      {sub && <div className="dim" style={{ fontSize: 10.5, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={sub}>{sub}</div>}
    </div>
  )
}
