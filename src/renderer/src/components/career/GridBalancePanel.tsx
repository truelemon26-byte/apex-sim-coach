// v1.5.2 "Grid balance" panel on the race briefing: every car's performance index, the ballast/restrictor that
// evens it out, the spread before and after, and how the player's car was treated. Information only: the options
// live in Settings → Career. Broadcast-timing-screen styling; the bars grow in unless motion is reduced.
import { motion, useReducedMotion } from 'framer-motion'
import { Scale } from 'lucide-react'
import type { GridPlan } from '@shared/career'
import { Card, CardHead } from '../ui'
import { useApp } from '../../lib/store'

const MODE: Record<string, string> = { 'anchor-player': 'Your car is the reference', 'equalise-all': 'Equalised field', 'one-make': 'One-make: identical cars', off: 'Balancing off' }
const fmtI = (n: number | null | undefined) => (n == null ? '—' : n.toFixed(1))

export function GridBalancePanel({ plan, playerName, names }: { plan: GridPlan; playerName: string; names?: Record<string, string> }) {
  const reduce = !!useReducedMotion() || !!useApp((s) => s.settings?.reducedMotion)
  const b = plan.balance
  if (!b) return null
  const nm = (id: string) => names?.[id] ?? id
  const pr = b.player.rating
  const rows = [
    { key: 'me', who: playerName || 'You', model: b.player.model, index: b.player.applied.index, after: b.player.applied.indexAfter, ballast: b.player.applied.ballastKg, restr: b.player.applied.restrictorPct, quality: pr?.quality ?? 'unrated', me: true },
    ...plan.entries.map((e) => ({ key: e.rivalId, who: e.driverName, model: e.model, index: e.index ?? null, after: e.indexAfter ?? e.index ?? null, ballast: e.ballastKg ?? 0, restr: e.restrictorPct ?? 0, quality: e.indexQuality ?? 'unrated', me: false }))
  ]
  const vals = rows.flatMap((r) => [r.index, r.after]).filter((x): x is number => x != null)
  const lo = vals.length ? Math.min(...vals) * 0.97 : 0, hi = vals.length ? Math.max(...vals) * 1.03 : 1
  const pos = (v: number) => `${((v - lo) / Math.max(1e-6, hi - lo)) * 100}%`
  const ref = b.reference?.index
  const applied = rows.filter((r) => r.ballast > 0 || r.restr > 0).length
  const spreadChip = b.spreadBeforePct != null && b.spreadAfterPct != null ? `Spread ${b.spreadBeforePct.toFixed(1)}% → ${b.spreadAfterPct.toFixed(1)}%` : 'Spread not measurable'
  const flagged = rows.filter((r) => r.quality !== 'measured').length
  return (
    <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="grid-balance">
      <CardHead icon={<Scale size={16} />} title="Grid balance"
        right={<span className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <span className="chip" data-testid="gb-mode">{MODE[b.mode] ?? b.mode}</span>
          {b.mode !== 'one-make' && b.mode !== 'off' && <span className="chip" data-testid="gb-tol">Band ±{b.toleranceUsed}%{b.widened ? ' (widened)' : ''}</span>}
          <span className="chip green" data-testid="gb-spread">{spreadChip}</span>
        </span>} />
      <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 10 }}>
        Performance index (PI) from each car’s installed power and weight. {b.mode === 'one-make' ? 'Everyone races the same car with no ballast or restrictor.' : applied ? `${applied} car${applied === 1 ? '' : 's'} evened out with ballast and restrictor in race.ini (caps ${b.caps.ballastKg} kg or ${Math.round(b.caps.ballastFrac * 100)}% of mass, ${b.caps.restrictorPct}%).` : 'No ballast or restrictor needed.'} Options are in Settings → Career.
      </div>
      {/* PI strip: hollow = before, filled = after; the shaded band is the tolerance around the reference */}
      {vals.length > 1 && (
        <div style={{ position: 'relative', height: 46, marginBottom: 10, borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)', overflow: 'hidden' }} role="img" aria-label={`Performance indexes from ${fmtI(Math.min(...vals))} to ${fmtI(Math.max(...vals))}`}>
          {ref != null && <div style={{ position: 'absolute', top: 0, bottom: 0, left: pos(ref * (1 - b.toleranceUsed / 100)), width: `calc(${pos(ref * (1 + b.toleranceUsed / 100))} - ${pos(ref * (1 - b.toleranceUsed / 100))})`, background: 'rgba(53,242,154,0.10)', borderLeft: '1px dashed rgba(53,242,154,0.5)', borderRight: '1px dashed rgba(53,242,154,0.5)' }} />}
          {rows.map((r, i) => r.index != null && (
            <span key={r.key}>
              {r.after != null && r.after !== r.index && <span style={{ position: 'absolute', top: 6 + (i % 3) * 12, left: pos(Math.min(r.index, r.after)), width: `calc(${pos(Math.max(r.index, r.after))} - ${pos(Math.min(r.index, r.after))})`, height: 2, background: 'rgba(255,255,255,0.25)' }} />}
              <span style={{ position: 'absolute', top: 2 + (i % 3) * 12, left: pos(r.index), width: 8, height: 8, marginLeft: -4, borderRadius: '50%', border: `1.5px solid ${r.me ? 'var(--accent)' : 'var(--text-3)'}`, background: 'transparent' }} />
              {r.after != null && (
                <motion.span initial={reduce ? false : { left: pos(r.index), opacity: 0.2 }} animate={{ left: pos(r.after), opacity: 1 }} transition={reduce ? { duration: 0 } : { duration: 0.7, delay: 0.03 * i }}
                  style={{ position: 'absolute', top: 2 + (i % 3) * 12, width: 8, height: 8, marginLeft: -4, borderRadius: '50%', background: r.me ? 'var(--accent)' : 'var(--cyan)' }} />
              )}
            </span>
          ))}
          <div className="mono dim" style={{ position: 'absolute', left: 8, bottom: 3, fontSize: 10 }}>{fmtI(lo)}</div>
          <div className="mono dim" style={{ position: 'absolute', right: 8, bottom: 3, fontSize: 10 }}>{fmtI(hi)}</div>
        </div>
      )}
      <div style={{ maxHeight: 280, overflow: 'auto', border: '1px solid var(--line)', borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }} data-testid="gb-table">
          <thead><tr className="dim" style={{ textAlign: 'left', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            <th style={{ padding: '6px 8px' }}>Driver · car</th><th style={{ padding: '6px 8px', textAlign: 'right' }}>PI</th><th style={{ padding: '6px 8px', textAlign: 'right' }}>Ballast</th><th style={{ padding: '6px 8px', textAlign: 'right' }}>Restrictor</th><th style={{ padding: '6px 8px', textAlign: 'right' }}>PI after</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} data-testid={r.me ? 'gb-row-me' : 'gb-row'} style={{ borderTop: '1px solid var(--line)', background: r.me ? 'rgba(255,45,85,0.08)' : undefined, fontWeight: r.me ? 700 : 400 }}>
                <td style={{ padding: '5px 8px' }}>{r.who} <span className="dim" style={{ fontSize: 11 }}>· {nm(r.model)}</span>{r.quality !== 'measured' && <span className="chip amber" style={{ marginLeft: 6, fontSize: 10 }} title="Rated from an estimate or not at all: never ballasted, kept out of strict grids">{r.quality === 'estimate' ? 'Estimate' : 'Unrated'}</span>}</td>
                <td className="mono" style={{ padding: '5px 8px', textAlign: 'right' }}>{fmtI(r.index)}</td>
                <td className="mono" style={{ padding: '5px 8px', textAlign: 'right' }}>{r.ballast ? `+${r.ballast} kg` : '0'}</td>
                <td className="mono" style={{ padding: '5px 8px', textAlign: 'right' }}>{r.restr ? `${r.restr}%` : '0'}</td>
                <td className="mono" style={{ padding: '5px 8px', textAlign: 'right', fontWeight: 800 }}>{fmtI(r.after)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="dim" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }} data-testid="gb-player">
        <b style={{ color: 'var(--text)' }}>Your car:</b> {b.player.applied.ballastKg || b.player.applied.restrictorPct ? `+${b.player.applied.ballastKg} kg ballast, ${b.player.applied.restrictorPct}% restrictor (equalise-all is on).` : 'no ballast, no restrictor.'}{pr && pr.quality === 'measured' ? ` ${pr.bhp} bhp · ${pr.massKg} kg · ${pr.pw} bhp/t.` : pr ? ` Rated as an ${pr.quality}: ${pr.flags.find((f) => f.severity === 'warn')?.text ?? 'check the car data'}` : ' No readable data for your car.'}
      </div>
      {b.notes.map((n, i) => <div key={i} className="chip amber" style={{ marginTop: 8, whiteSpace: 'normal', display: 'block' }}>{n}</div>)}
      {flagged > 0 && b.mode !== 'one-make' && <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>{flagged} car{flagged === 1 ? ' is' : 's are'} flagged because installed data is missing or doubtful; they carry no ballast.</div>}
      {b.excluded.length > 0 && (
        <details style={{ marginTop: 8 }}><summary className="dim" style={{ fontSize: 11.5, cursor: 'pointer' }}>{b.excluded.length} installed car{b.excluded.length === 1 ? '' : 's'} left out of this grid</summary>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 11.5 }} className="dim">{b.excluded.map((x) => <li key={x.id}><span className="mono">{x.id}</span>: {x.reason}</li>)}</ul>
        </details>
      )}
      <div className="dim mono" style={{ fontSize: 10.5, marginTop: 8, opacity: 0.8 }}>{b.formula}</div>
    </Card>
  )
}
