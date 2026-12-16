// v1.5.4 Weekend panels: post-practice performance breakdown (Briefing) and last-session standings + session pay (Sessions).
import { AnimatePresence, motion } from 'framer-motion'
import { Award, ThumbsDown, ThumbsUp, Trophy, TrendingUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { fmtCr, lastStandings, practiceBreakdown, type Round, type SessionStandings } from '@shared/career'

const fmtLap = (t: number | null | undefined) => (t == null ? '—' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`)
const gapTxt = (g: number | null) => (g == null ? '' : g === 0 ? '' : `+${g.toFixed(3)}`)

export function PracticeBreakdownPanel({ round, carName }: { round: Round; carName?: string }) {
  if (!round.practice || !round.practice.laps.length) return null
  const stnd = round.standings?.find((x) => x.key === 'practice') ?? null
  const dmg = round.sessionDamage?.find((x) => x.key === 'practice')?.zones ?? null
  const pb = practiceBreakdown(round.practice, { ref: round.reference ?? null, standings: stnd, damage: dmg, carName })
  const s = pb.stats
  const col = (title: string, icon: ReactNode, items: string[], tone: string, id: string) => items.length ? (
    <div data-testid={id} style={{ padding: 10, borderRadius: 10, background: `${tone}14`, border: `1px solid ${tone}44` }}>
      <div className="row" style={{ gap: 6, fontWeight: 800, fontSize: 12.5, color: tone }}>{icon} {title}</div>
      {items.map((l, i) => <motion.div key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i }} style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.45 }}>• {l}</motion.div>)}
    </div>
  ) : null
  return (
    <div data-testid="practice-breakdown" style={{ marginTop: 12, padding: 12, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
      <div className="eyebrow">Practice breakdown</div>
      <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 4 }} data-testid="practice-headline">{pb.headline}</div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 8, fontSize: 11.5 }} data-testid="practice-stats">
        {[['Best', fmtLap(s.best)], ['Median', fmtLap(s.median)], ['Clean laps', `${s.valid}/${s.laps} (${Math.round(s.cleanPct)}%)`], ['Theoretical', s.theoretical ? fmtLap(s.theoretical) : '—'], ['Spread σ', s.stdev != null ? `${s.stdev.toFixed(2)} s` : '—'], ['Best → median', s.bestToMedian != null ? `${s.bestToMedian.toFixed(2)} s` : '—'], ['vs reference', s.refPct != null ? `${s.refPct >= 0 ? '+' : ''}${s.refPct.toFixed(1)}%` : '—'], ['Trend', s.trend != null ? `${s.trend > 0 ? '+' : ''}${s.trend.toFixed(2)} s/lap` : '—']].map(([k, v]) => (
          <div key={k} style={{ padding: '6px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}><div className="dim" style={{ fontSize: 10 }}>{k}</div><div className="mono" style={{ fontWeight: 700 }}>{v}</div></div>
        ))}
      </div>
      {s.sectors.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 11.5 }} data-testid="practice-sectors">
          {s.sectors.map((x) => <span key={x.index} className="chip" style={{ marginRight: 4, fontSize: 10.5 }}>S{x.index + 1} best {x.best.toFixed(3)} · spread {x.spread.toFixed(2)}{x.lostOnBestLap > 0.05 ? ` · lost ${x.lostOnBestLap.toFixed(2)} on best lap` : ''}</span>)}
        </div>
      )}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
        {col('What went well', <ThumbsUp size={13} />, pb.good, '#35f29a', 'practice-good')}
        {col('What cost you time', <ThumbsDown size={13} />, pb.bad, '#ff6f8a', 'practice-bad')}
      </div>
      {pb.improve.length > 0 && <div style={{ marginTop: 8 }}>{col('How to improve before qualifying', <TrendingUp size={13} />, pb.improve, '#22d3ee', 'practice-improve')}</div>}
    </div>
  )
}

function StandingsTable({ s }: { s: SessionStandings }) {
  const [runs, setRuns] = useState(false)
  return (
    <div data-testid="standings-panel" style={{ marginTop: 12 }}>
      <div className="row spread"><div className="row" style={{ gap: 6, fontWeight: 800, fontSize: 13 }}><Trophy size={14} color="#ffb020" /> Standings · {s.label}</div>
        <span className="chip" style={{ fontSize: 10 }} data-testid="standings-source">{s.source === 'ac-result' ? 'Assetto Corsa result' : 'vs pace targets'}</span></div>
      <div style={{ marginTop: 6, maxHeight: 300, overflowY: 'auto' }}>
        <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
          <thead><tr className="dim" style={{ textAlign: 'left', fontSize: 10.5 }}><th>P</th><th>Driver</th><th>Best</th>{!s.timed && <th>Total</th>}<th>Laps</th><th>Gap</th></tr></thead>
          <tbody>
            {s.rows.map((r) => (
              <tr key={r.position + r.name} data-testid={r.me ? 'standings-me' : 'standings-row'} style={{ background: r.me ? 'rgba(255,45,85,0.12)' : undefined, fontWeight: r.me ? 800 : undefined }}>
                <td className="mono">{r.status === 'ok' ? r.position : '—'}</td><td>{r.name}{r.car ? <span className="dim" style={{ fontSize: 10.5 }}> · {r.car}</span> : null}</td>
                <td className="mono">{fmtLap(r.best)}</td>{!s.timed && <td className="mono">{r.total ? fmtLap(r.total) : '—'}</td>}<td className="mono">{r.laps}</td><td className="mono dim">{gapTxt(r.gap)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {s.runs.length > 0 && (
        <div style={{ marginTop: 6 }}>
          <button className="btn sm" data-testid="standings-all-times" onClick={() => setRuns((v) => !v)}>{runs ? 'Hide' : 'Show'} all recorded times ({s.runs.length})</button>
          <AnimatePresence>{runs && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ maxHeight: 260, overflowY: 'auto', marginTop: 6 }} data-testid="standings-runs">
              {s.runs.map((r, i) => <div key={i} className="row spread mono" style={{ fontSize: 11.5, padding: '2px 0', color: r.valid ? (r.me ? 'var(--accent)' : undefined) : '#ff6f8a' }}><span>{r.name} · lap {r.lap}</span><span>{fmtLap(r.time)}{r.valid ? '' : ' (invalid)'}</span></div>)}
            </motion.div>
          )}</AnimatePresence>
        </div>
      )}
      {s.note && <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>{s.note}</div>}
    </div>
  )
}

export function StandingsPanel({ round }: { round: Round }) {
  const all = round.standings ?? []
  const [pick, setPick] = useState<string | null>(null)
  const last = lastStandings(round)
  if (!last) return <div className="dim" data-testid="standings-empty" style={{ fontSize: 11.5, marginTop: 12 }}>Standings: complete a session to see every driver's times here.</div>
  const shown = all.find((x) => x.key === pick) ?? last
  const reward = round.rewards?.find((r) => r.key.endsWith(':' + shown.key) || r.key === shown.key)
  return (
    <div>
      {all.length > 1 && <div className="row" style={{ gap: 4, marginTop: 12, flexWrap: 'wrap' }}>{all.map((x) => <button key={x.key} className={`btn sm ${x.key === shown.key ? 'primary' : ''}`} onClick={() => setPick(x.key)}>{x.label.replace(/^R\d+ /, '')}</button>)}</div>}
      <StandingsTable s={shown} />
      {reward && (
        <div data-testid="session-reward" style={{ marginTop: 8, padding: 8, borderRadius: 8, background: 'rgba(53,242,154,0.06)', border: '1px solid rgba(53,242,154,0.25)', fontSize: 12 }}>
          <div className="row spread"><b className="row" style={{ gap: 6 }}><Award size={13} color="var(--green)" /> Session pay</b><b className="mono">{fmtCr(reward.total)}{reward.fixture ? ' (fixture, not paid)' : ''}</b></div>
          {reward.lines.map((l) => <div key={l.label} className="row spread dim" style={{ fontSize: 11.5 }}><span>{l.label}</span><span className="mono">+{fmtCr(l.amount)}</span></div>)}
        </div>
      )}
    </div>
  )
}
