// Class AI difficulty, shown the way Zero to Apex shows a category: one number on the sim's own scale,
// plus the race-by-race history that moved it. AC's band is 70–100.
import { motion } from 'framer-motion'
import { Gauge } from 'lucide-react'
import { AC_AI_MAX, AC_AI_MIN, BACK_LAG_MAX, FRONT_LEAD_MAX, aiPointSeconds, classDifficultySeries, difficultyReport } from '@shared/career'
import { LineChart } from '../charts'
import { Card, CardHead, Ring, AnimatedNumber } from '../ui'
import { useCalm } from '../../lib/motion'
import { useCareer } from '../../lib/career'

const fmtLap = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`

export function AiDifficultyChart({ series, lapSec, playerBest, rivalFast }: { series: string; lapSec?: number; playerBest?: number | null; rivalFast?: number | null }) {
  const st = useCareer((s) => s.st)
  const calm = useCalm()
  const lap = lapSec && lapSec > 30 ? lapSec : 120
  const d = difficultyReport(st, series, lap)
  const points = classDifficultySeries(st, series)
  const back = Math.max(AC_AI_MIN, d.played - BACK_LAG_MAX)
  const span = AC_AI_MAX - AC_AI_MIN
  const pct = (level: number) => ((level - AC_AI_MIN) / span) * 100
  const last = points[points.length - 1]
  const gap = playerBest && rivalFast ? playerBest - rivalFast : null
  return (
    <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="ai-difficulty-chart">
      <CardHead icon={<Gauge size={16} />} title={`AI difficulty · ${d.label}`} right={<span className="chip" style={{ fontSize: 10.5 }}>{d.locked ? 'Locked' : d.races ? `${d.races} paced race${d.races === 1 ? '' : 's'}` : 'From the try-out'}{d.trim ? ` · trim ${d.trim > 0 ? '+' : ''}${d.trim}` : ''}</span>} />
      <div className="grid" style={{ gridTemplateColumns: '168px 1fr', gap: 18, alignItems: 'center' }}>
        <div style={{ display: 'grid', justifyItems: 'center', gap: 8 }}>
          <Ring value={(d.played - AC_AI_MIN) / span} size={132} stroke={11} label={<AnimatedNumber value={d.played} />} sub="class AI" />
          <div className="dim" style={{ fontSize: 11, textAlign: 'center' }}>Scale {AC_AI_MIN}–{AC_AI_MAX} · 1 point ≈ {aiPointSeconds(1, lap).toFixed(2)} s here</div>
        </div>
        <div>
          <div className="stat-label" style={{ marginBottom: 4 }}>Level after each race</div>
          <LineChart
            height={168}
            yMin={AC_AI_MIN}
            yMax={AC_AI_MAX}
            xMax={Math.max(1, points.length - 1)}
            fmt={(v) => v.toFixed(0)}
            xLabel={(v) => points[Math.max(0, Math.min(points.length - 1, Math.round(v)))]?.label ?? ''}
            series={[{ x: points.map((_, i) => i), y: points.map((p) => p.level), color: '#ff2d55', label: 'Class AI', fill: true }]}
          />
          <div className="row" style={{ gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
            {points.slice(-6).map((p, i) => (
              <span key={`${p.label}-${i}`} className="chip mono" title={p.reason} style={{ fontSize: 10.5 }}>{p.label} · {p.level}{p.delta ? ` (${p.delta > 0 ? '+' : ''}${p.delta})` : ''}</span>
            ))}
          </div>
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <div className="row spread" style={{ fontSize: 11.5, marginBottom: 6 }}>
          <span className="dim">Field spread</span>
          <span className="mono">Back {back} · Centre {d.played} · Leader {d.leader}</span>
        </div>
        <div style={{ position: 'relative', height: 18, borderRadius: 9, background: 'rgba(255,255,255,0.06)' }}>
          <motion.div initial={calm ? false : { width: 0 }} animate={{ width: `${Math.max(4, pct(d.leader) - pct(back))}%` }} transition={{ duration: calm ? 0 : 0.8 }}
            style={{ position: 'absolute', left: `${pct(back)}%`, top: 3, bottom: 3, borderRadius: 6, background: 'linear-gradient(90deg, rgba(34,211,238,0.55), rgba(255,45,85,0.85))' }} />
          {[{ level: back, label: 'Back' }, { level: d.played, label: 'You aim here' }, { level: d.leader, label: 'Leader' }].map((m) => (
            <span key={m.label} title={`${m.label} · AI ${m.level}`} style={{ position: 'absolute', left: `${pct(m.level)}%`, top: -2, width: 2, height: 22, background: '#fff', transform: 'translateX(-1px)' }} />
          ))}
        </div>
        <div className="row spread dim" style={{ fontSize: 10.5, marginTop: 4 }}><span>{AC_AI_MIN}</span><span>{AC_AI_MAX}</span></div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 12 }}>
        <Stat label="Leader gap" value={`${d.leaderGapSec.toFixed(2)} s`} sub={`on this ${fmtLap(lap)} reference`} />
        <Stat label="Last move" value={last?.delta ? `${last.delta > 0 ? '+' : ''}${last.delta}` : 'Held'} sub={last?.label ?? '—'} />
        <Stat label="Your pace" value={gap == null ? 'After practice' : `${gap <= 0 ? '' : '+'}${gap.toFixed(2)} s`} sub={gap == null ? 'vs the fastest rival' : gap <= 0 ? 'ahead of the fastest rival' : 'behind the fastest rival'} />
      </div>
      {last?.reason && <div className="dim" data-testid="ai-difficulty-note" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.45 }}>{last.reason}</div>}
    </Card>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
      <div className="stat-label">{label}</div>
      <div style={{ fontWeight: 800, fontSize: 16, marginTop: 2 }}>{value}</div>
      <div className="dim" style={{ fontSize: 11 }}>{sub}</div>
    </div>
  )
}
