import { motion } from 'framer-motion'
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import type { LapTrace } from '@shared/types'
import type { CornerZone } from '@shared/analysis/corners'
import { extent, idxAt } from '@shared/analysis/interp'
import { ease } from './ui'
import { useCalm } from '../lib/motion'

export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(100, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

function decimate(xs: number[], ys: number[], n = 700) {
  const step = Math.max(1, Math.floor(xs.length / n))
  const ox: number[] = []; const oy: number[] = []
  for (let i = 0; i < xs.length; i += step) { ox.push(xs[i]); oy.push(ys[i]) }
  if (ox[ox.length - 1] !== xs[xs.length - 1]) { ox.push(xs[xs.length - 1]); oy.push(ys[ys.length - 1]) }
  return [ox, oy]
}

function linePath(xs: number[], ys: number[], sx: (v: number) => number, sy: (v: number) => number) {
  let p = ''
  for (let i = 0; i < xs.length; i++) p += `${i ? 'L' : 'M'}${sx(xs[i]).toFixed(1)},${sy(ys[i]).toFixed(1)}`
  return p
}

export interface Series { x: number[]; y: number[]; color: string; label: string; dashed?: boolean; fill?: boolean }

export function LineChart({ series, height = 140, xMax, yMin, yMax, cursor, onCursor, zones, label, unit, fmt = (v) => v.toFixed(0), zeroLine, xLabel = (v) => `${(v / 1000).toFixed(1)}k` }: {
  series: Series[]; height?: number; xMax?: number; yMin?: number; yMax?: number; cursor?: number | null; onCursor?: (x: number | null) => void
  zones?: CornerZone[]; label?: ReactNode; unit?: string; fmt?: (v: number) => string; zeroLine?: boolean; xLabel?: (v: number) => string
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const calm = useCalm()
  const padL = 44, padR = 12, padT = 10, padB = 20
  const all = series.flatMap((s) => s.y)
  const lo = yMin ?? Math.min(...all)
  const hi = yMax ?? Math.max(...all)
  const span = hi - lo || 1
  const X = xMax ?? Math.max(...series.map((s) => s.x[s.x.length - 1] ?? 0))
  const sx = (v: number) => padL + (v / (X || 1)) * (w - padL - padR)
  const sy = (v: number) => padT + (1 - (v - lo) / span) * (height - padT - padB)
  const paths = useMemo(() => series.map((s) => { const [x, y] = decimate(s.x, s.y); return linePath(x, y, sx, sy) }), [series, w, height, lo, hi, X])
  const ticks = [lo, lo + span / 2, hi]
  const handle = (e: React.MouseEvent) => {
    if (!onCursor) return
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const x = ((e.clientX - r.left - padL) / (w - padL - padR)) * X
    onCursor(x < 0 || x > X ? null : x)
  }
  const cx = cursor != null ? sx(cursor) : null
  return (
    <div className="chart-wrap" ref={ref} onMouseMove={handle} onMouseLeave={() => onCursor?.(null)}>
      {label && <div className="stat-label" style={{ position: 'absolute', left: padL + 6, top: 2, zIndex: 2 }}>{label}</div>}
      <svg className="ui-chart" width={w} height={height}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`fill-${i}-${s.color.replace(/[^a-z0-9]/gi, '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.28} /><stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {zones?.filter((z) => !z.flat).map((z) => (
          <g key={z.index}>
            <rect x={sx(z.start)} y={padT} width={Math.max(1, sx(z.end) - sx(z.start))} height={height - padT - padB} fill="rgba(255,255,255,0.025)" />
            <text x={sx(z.apex)} y={height - 6} textAnchor="middle" fill="var(--text-3)" fontSize={9} fontFamily="var(--mono)">T{z.index + 1}</text>
          </g>
        ))}
        <g className="axis">
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={padL} x2={w - padR} y1={sy(t)} y2={sy(t)} stroke="rgba(255,255,255,0.05)" />
              <text x={padL - 8} y={sy(t) + 3} textAnchor="end">{fmt(t)}</text>
            </g>
          ))}
          {!zones && [0.25, 0.5, 0.75, 1].map((f) => <text key={f} x={sx(X * f)} y={height - 4} textAnchor="middle">{xLabel(X * f)}</text>)}
        </g>
        {zeroLine && <line x1={padL} x2={w - padR} y1={sy(0)} y2={sy(0)} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 4" />}
        {series.map((s, i) => s.fill && (
          <motion.path key={`f${i}`} d={`${paths[i]}L${sx(s.x[s.x.length - 1])},${sy(lo)}L${sx(s.x[0])},${sy(lo)}Z`} fill={`url(#fill-${i}-${s.color.replace(/[^a-z0-9]/gi, '')})`} initial={calm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: calm ? 0 : 1.2, delay: calm ? 0 : 0.3 }} />
        ))}
        {series.map((s, i) => (
          <motion.path key={`${i}-${s.label}`} d={paths[i]} fill="none" stroke={s.color} strokeWidth={s.dashed ? 1.4 : 1.8} strokeDasharray={s.dashed ? '4 4' : undefined}
            strokeLinejoin="round" initial={calm ? false : { pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: calm ? 0 : 1.2, ease, delay: calm ? 0 : i * 0.12 }}
            style={{ filter: `drop-shadow(0 0 4px ${s.color}55)` }} />
        ))}
        {cx != null && (
          <g>
            <line x1={cx} x2={cx} y1={padT} y2={height - padB} stroke="rgba(255,255,255,0.5)" strokeWidth={1} />
            {series.map((s, i) => {
              const j = idxAt(s.x, cursor!)
              return <circle key={i} cx={cx} cy={sy(s.y[j])} r={3.5} fill={s.color} stroke="#05060a" strokeWidth={1.5} />
            })}
          </g>
        )}
      </svg>
      {cx != null && (
        <div className="tooltip" style={{ left: Math.min(cx + 10, w - 130), top: 8 }}>
          {series.map((s, i) => <div key={i} style={{ color: s.color }}>{s.label}: {fmt(s.y[idxAt(s.x, cursor!)])}{unit}</div>)}
        </div>
      )}
    </div>
  )
}

/** Speed / throttle / brake / steer overlays for 1–2 laps with a synced crosshair. */
export function TraceStack({ a, b, zones, length, cursor, onCursor, speedMul = 3.6, speedUnit = ' km/h' }: { a: LapTrace; b?: LapTrace; zones?: CornerZone[]; length: number; cursor: number | null; onCursor: (x: number | null) => void; speedMul?: number; speedUnit?: string }) {
  const A = '#ff2d55', B = '#22d3ee'
  const mk = (tr: LapTrace, ch: keyof LapTrace, mul: number, color: string, label: string) => ({ x: tr.d, y: (tr[ch] as number[]).map((v) => v * mul), color, label })
  const pair = (ch: keyof LapTrace, mul: number) => [mk(a, ch, mul, A, 'A'), ...(b ? [{ ...mk(b, ch, mul, B, 'B'), dashed: false }] : [])]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <LineChart series={pair('speed', speedMul).map((s, i) => ({ ...s, fill: i === 0 }))} height={170} xMax={length} cursor={cursor} onCursor={onCursor} label="Speed" unit={speedUnit} zones={zones} />
      <LineChart series={pair('throttle', 100)} height={86} xMax={length} yMin={0} yMax={100} cursor={cursor} onCursor={onCursor} label="Throttle" unit="%" zones={zones} />
      <LineChart series={pair('brake', 100)} height={86} xMax={length} yMin={0} yMax={100} cursor={cursor} onCursor={onCursor} label="Brake" unit="%" zones={zones} />
      <LineChart series={pair('steer', 100)} height={86} xMax={length} yMin={-100} yMax={100} cursor={cursor} onCursor={onCursor} label="Steering" unit="%" zones={zones} zeroLine />
      <LineChart series={pair('gear', 1)} height={70} xMax={length} cursor={cursor} onCursor={onCursor} label="Gear" zones={zones} />
    </div>
  )
}

/** Track map drawn from the trace XY, coloured by speed or braking, with corner labels and a cursor dot. */
export function TrackMap({ trace, mode = 'speed', zones, cursor, height = 340, live, highlight }: { trace: LapTrace; mode?: 'speed' | 'brake' | 'delta'; zones?: CornerZone[]; cursor?: number | null; height?: number; live?: { x: number; y: number } | null; highlight?: number | null }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const { segs, proj, minS, maxS } = useMemo(() => {
    const xs = trace.x, ys = trace.y
    const [minX, maxX] = extent(xs), [minY, maxY] = extent(ys)
    const pad = 34
    const sc = Math.min((w - pad * 2) / (maxX - minX || 1), (height - pad * 2) / (maxY - minY || 1))
    const ox = (w - (maxX - minX) * sc) / 2, oy = (height - (maxY - minY) * sc) / 2
    const proj = (x: number, y: number) => [ox + (x - minX) * sc, height - (oy + (y - minY) * sc)] as const
    // v1.5.33: loop, not spread (a long lap has more samples than a call can take as arguments)
    let minS = Infinity, maxS = -Infinity
    for (const v of trace.speed) { if (Number.isFinite(v)) { if (v < minS) minS = v; if (v > maxS) maxS = v } }
    if (!Number.isFinite(minS)) { minS = 0; maxS = 1 }
    const step = Math.max(1, Math.floor(xs.length / 500))
    const segs: { d: string; c: string }[] = []
    for (let i = 0; i + step < xs.length; i += step) {
      const [x1, y1] = proj(xs[i], ys[i]); const [x2, y2] = proj(xs[i + step], ys[i + step])
      let c: string
      if (mode === 'brake') {
        const b = trace.brake[i], t = trace.throttle[i]
        c = b > 0.05 ? `rgba(255,45,85,${0.4 + b * 0.6})` : t > 0.9 ? '#35f29a' : t > 0.1 ? '#ffb020' : '#8b93a7'
      } else {
        const f = (trace.speed[i] - minS) / (maxS - minS || 1)
        c = `hsl(${(1 - f) * 0 + f * 190}, 95%, ${52 + f * 6}%)`
      }
      segs.push({ d: `M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`, c })
    }
    return { segs, proj, minS, maxS }
  }, [trace, w, height, mode])
  const ci = cursor != null ? idxAt(trace.d, cursor) : null
  const cp = ci != null ? proj(trace.x[ci], trace.y[ci]) : live ? proj(live.x, live.y) : null
  return (
    <div className="chart-wrap" ref={ref}>
      <svg width={w} height={height}>
        <motion.g initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease }} style={{ transformOrigin: 'center' }}>
          <path d={segs.map((s) => s.d).join('')} stroke="rgba(255,255,255,0.06)" strokeWidth={14} strokeLinecap="round" fill="none" />
          {segs.map((s, i) => <path key={i} d={s.d} stroke={s.c} strokeWidth={4} strokeLinecap="round" fill="none" />)}
          {zones?.filter((z) => !z.flat).map((z) => {
            const j = idxAt(trace.d, z.apex)
            const [x, y] = proj(trace.x[j], trace.y[j])
            const hl = highlight === z.index
            return (
              <g key={z.index}>
                <circle cx={x} cy={y} r={hl ? 13 : 10} fill={hl ? '#ff2d55' : 'rgba(6,7,11,0.85)'} stroke={hl ? '#fff' : 'rgba(255,255,255,0.35)'} strokeWidth={1} />
                <text x={x} y={y + 3.5} textAnchor="middle" fontSize={hl ? 10 : 9} fontWeight={700} fill="#fff" fontFamily="var(--mono)">{z.index + 1}</text>
              </g>
            )
          })}
          {(() => { const [x, y] = proj(trace.x[0], trace.y[0]); return <g><rect x={x - 7} y={y - 7} width={14} height={14} rx={3} fill="#fff" /><text x={x + 12} y={y + 4} fontSize={9} fill="var(--text-2)" fontFamily="var(--mono)">S/F</text></g> })()}
        </motion.g>
        {cp && (
          <g>
            <circle cx={cp[0]} cy={cp[1]} r={14} fill="rgba(255,45,85,0.25)"><animate attributeName="r" values="8;18;8" dur="1.4s" repeatCount="indefinite" /></circle>
            <circle cx={cp[0]} cy={cp[1]} r={6} fill="#fff" stroke="#ff2d55" strokeWidth={3} />
          </g>
        )}
      </svg>
      {mode === 'speed' ? (
        <div className="row" style={{ position: 'absolute', right: 8, bottom: 6, gap: 8, fontSize: 10 }}>
          <span className="mono dim">{Math.round(minS * 3.6)}</span>
          <div style={{ width: 90, height: 5, borderRadius: 5, background: 'linear-gradient(90deg, hsl(0,95%,52%), hsl(60,95%,55%), hsl(120,95%,55%), hsl(190,95%,58%))' }} />
          <span className="mono dim">{Math.round(maxS * 3.6)} km/h</span>
        </div>
      ) : (
        <div className="row" style={{ position: 'absolute', right: 8, bottom: 6, gap: 12, fontSize: 10.5 }}>
          <span className="row" style={{ gap: 5 }}><i className="dot" style={{ color: '#ff2d55' }} />Brake</span>
          <span className="row" style={{ gap: 5 }}><i className="dot" style={{ color: '#8b93a7' }} />Coast</span>
          <span className="row" style={{ gap: 5 }}><i className="dot" style={{ color: '#ffb020' }} />Part</span>
          <span className="row" style={{ gap: 5 }}><i className="dot" style={{ color: '#35f29a' }} />Full</span>
        </div>
      )}
    </div>
  )
}

export function Radar({ values, labels, size = 280, compare }: { values: number[]; labels: string[]; size?: number; compare?: number[] }) {
  const calm = useCalm()
  const c = size / 2, R = size / 2 - 42, n = values.length
  const pt = (i: number, v: number) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v] }
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v / 100).join(',')).join(' ')
  return (
    <svg width={size} height={size} style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id="radarFill"><stop offset="0%" stopColor="#ff2d55" stopOpacity={0.15} /><stop offset="100%" stopColor="#ff7a1a" stopOpacity={0.45} /></radialGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={Array.from({ length: n }, (_, i) => pt(i, f).join(',')).join(' ')} fill="none" stroke="rgba(255,255,255,0.07)" />)}
      {Array.from({ length: n }, (_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="rgba(255,255,255,0.06)" /> })}
      {compare && <polygon points={poly(compare)} fill="rgba(34,211,238,0.08)" stroke="#22d3ee" strokeDasharray="4 4" strokeWidth={1.2} />}
      <motion.polygon points={poly(values)} fill="url(#radarFill)" stroke="#ff2d55" strokeWidth={2} initial={calm ? false : { scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: calm ? 0 : 1, ease }} style={{ transformOrigin: `${c}px ${c}px`, filter: 'drop-shadow(0 0 12px rgba(255,45,85,0.5))' }} />
      {values.map((v, i) => { const [x, y] = pt(i, v / 100); return <motion.circle key={i} cx={x} cy={y} r={3.5} fill="#fff" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 + i * 0.05 }} /> })}
      {labels.map((l, i) => {
        const [x, y] = pt(i, 1.24)
        return (
          <g key={l}>
            <text x={x} y={y - 4} textAnchor="middle" fontSize={10.5} fill="var(--text-2)" fontWeight={600} style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>{l}</text>
            <text x={x} y={y + 10} textAnchor="middle" fontSize={12} fill="#fff" fontFamily="var(--mono)" fontWeight={600}>{Math.round(values[i])}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function Bars({ data, height = 160, color = 'var(--accent)', fmt = (v) => v.toFixed(1), highlight }: { data: { label: string; value: number }[]; height?: number; color?: string; fmt?: (v: number) => string; highlight?: number }) {
  const max = Math.max(...data.map((d) => d.value), 0.0001)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height }}>
      {data.map((d, i) => (
        <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
          <span className="mono" style={{ fontSize: 10, color: 'var(--text-2)' }}>{fmt(d.value)}</span>
          <motion.div initial={{ height: 0 }} animate={{ height: `${(d.value / max) * 100}%` }} transition={{ duration: 0.9, ease, delay: i * 0.04 }}
            style={{ width: '100%', maxWidth: 34, borderRadius: '8px 8px 3px 3px', background: highlight === i ? 'var(--grad)' : color, opacity: highlight === undefined || highlight === i ? 1 : 0.55, minHeight: 3 }} />
          <span style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>{d.label}</span>
        </div>
      ))}
    </div>
  )
}

export function Sparkline({ values, width = 120, height = 36, color = '#ff2d55', invert }: { values: number[]; width?: number; height?: number; color?: string; invert?: boolean }) {
  if (values.length < 2) return <svg width={width} height={height} />
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, invert ? 3 + ((v - lo) / span) * (height - 6) : height - 3 - ((v - lo) / span) * (height - 6)])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('')
  const id = `sp${color.replace(/[^a-z0-9]/gi, '')}`
  return (
    <svg width={width} height={height}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.35} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
      <path d={`${d}L${width},${height}L0,${height}Z`} fill={`url(#${id})`} />
      <motion.path d={d} fill="none" stroke={color} strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease }} />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3} fill={color} />
    </svg>
  )
}
