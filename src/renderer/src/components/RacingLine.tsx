// Animated racing line: drawn on with a mask, coloured by speed, corners numbered, brake points
// marked, and a "ghost car" lapping at the reference pace.
import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef } from 'react'
import type { CornerBreakdown } from '@shared/tracklib/breakdown'
import { useWidth } from './charts'
import { extent } from '@shared/analysis/interp'
import { ease } from './ui'
import { useCalm } from '../lib/motion'

export interface LineData { x: number[]; y: number[]; speed: number[]; d: number[] }

const speedColour = (f: number) => `hsl(${f * 190}, 95%, ${52 + f * 6}%)`

export function RacingLine({ line, corners = [], height = 460, selected, onSelect, lapTime, units = 'metric', showGhost = true }: { line: LineData; corners?: CornerBreakdown[]; height?: number; selected?: number | null; onSelect?: (i: number | null) => void; lapTime?: number | null; units?: 'metric' | 'imperial'; showGhost?: boolean }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const uid = useRef(`rl${Math.random().toString(36).slice(2, 8)}`).current
  const geo = useMemo(() => {
    const xs = line.x, ys = line.y
    const [minX, maxX] = extent(xs), [minY, maxY] = extent(ys)
    const pad = 40
    const sc = Math.min((w - pad * 2) / (maxX - minX || 1), (height - pad * 2) / (maxY - minY || 1))
    const ox = (w - (maxX - minX) * sc) / 2, oy = (height - (maxY - minY) * sc) / 2
    const proj = (x: number, y: number): [number, number] => [ox + (x - minX) * sc, height - (oy + (y - minY) * sc)]
    const pts = xs.map((x, i) => proj(x, ys[i]))
    const minS = Math.min(...line.speed), maxS = Math.max(...line.speed)
    const segs: { d: string; c: string }[] = []
    const step = Math.max(1, Math.floor(pts.length / 600))
    for (let i = 0; i < pts.length; i += step) {
      const j = Math.min(pts.length - 1, i + step)
      if (j === i) break
      const f = (line.speed[i] - minS) / (maxS - minS || 1)
      segs.push({ d: `M${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}L${pts[j][0].toFixed(1)},${pts[j][1].toFixed(1)}`, c: speedColour(f) })
    }
    const full = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('') + 'Z'
    const at = (dist: number): [number, number] => {
      let lo = 0, hi = line.d.length - 1
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (line.d[m] <= dist) lo = m; else hi = m }
      return pts[lo]
    }
    return { pts, segs, full, minS, maxS, at }
  }, [line, w, height])

  // ghost car at reference pace (4× real time)
  // v1.5.39 full audit: no looping ghost car and no line draw-in under reduced motion (useCalm)
  const calm = useCalm()
  const ghostRef = useRef<SVGGElement>(null)
  useEffect(() => {
    if (calm || !showGhost || !lapTime || lapTime <= 0) return
    let raf = 0
    const t0 = performance.now()
    // time->distance from cumulative speeds
    const ts: number[] = [0]
    for (let i = 1; i < line.d.length; i++) ts.push(ts[i - 1] + (line.d[i] - line.d[i - 1]) / Math.max(1, (line.speed[i] + line.speed[i - 1]) / 2))
    const T = ts[ts.length - 1] || lapTime
    const tick = () => {
      const t = (((performance.now() - t0) / 1000) * 4 + 0) % T
      let lo = 0, hi = ts.length - 1
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m }
      const p = geo.pts[lo]
      if (p && ghostRef.current) { ghostRef.current.setAttribute('transform', `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})`); ghostRef.current.style.opacity = '1' }
      raf = requestAnimationFrame(tick)
    }
    const start = setTimeout(() => { raf = requestAnimationFrame(tick) }, 2200)
    return () => { clearTimeout(start); cancelAnimationFrame(raf) }
  }, [geo, lapTime, showGhost, line, calm])


  const fmtS = (ms: number) => (units === 'imperial' ? Math.round(ms * 2.23694) : Math.round(ms * 3.6))
  return (
    <div className="chart-wrap" ref={ref} style={{ height }}>
      <svg width={w} height={height} key={`${w}`}>
        <defs>
          <mask id={`${uid}-m`} maskUnits="userSpaceOnUse">
            <motion.path d={geo.full} stroke="#fff" strokeWidth={14} fill="none" strokeLinecap="round" strokeLinejoin="round" initial={calm ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={calm ? { duration: 0 } : { duration: 2.2, ease: [0.45, 0, 0.2, 1] }} />
          </mask>
          <filter id={`${uid}-glow`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {/* tarmac */}
        <motion.path d={geo.full} stroke="rgba(255,255,255,0.07)" strokeWidth={20} fill="none" strokeLinejoin="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
        <path d={geo.full} stroke="rgba(0,0,0,0.5)" strokeWidth={9} fill="none" strokeLinejoin="round" />
        {/* speed-coloured line, revealed by the mask */}
        <g mask={`url(#${uid}-m)`} filter={`url(#${uid}-glow)`}>
          {geo.segs.map((s, i) => <path key={i} d={s.d} stroke={s.c} strokeWidth={4.5} strokeLinecap="round" fill="none" />)}
        </g>
        {/* brake points */}
        {corners.filter((c) => c.brakePoint !== null && !c.flat).map((c, i) => {
          const [x, y] = geo.at(c.brakePoint!)
          return <motion.g key={`b${c.index}`} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 2 + i * 0.05 }} style={{ transformOrigin: `${x}px ${y}px` }}>
            <rect x={x - 3} y={y - 3} width={6} height={6} transform={`rotate(45 ${x} ${y})`} fill="#ff2d55" stroke="#fff" strokeWidth={1} />
          </motion.g>
        })}
        {/* corner badges */}
        {corners.filter((c) => !c.flat).map((c, i) => {
          const [x, y] = geo.at(c.apex)
          const hl = selected === c.index
          return (
            <motion.g key={c.index} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.6 + i * 0.06, type: 'spring', stiffness: 300, damping: 18 }} style={{ transformOrigin: `${x}px ${y}px`, cursor: onSelect ? 'pointer' : undefined }}
              onClick={() => onSelect?.(hl ? null : c.index)}>
              {hl && <circle cx={x} cy={y} r={22} fill="rgba(255,45,85,0.18)"><animate attributeName="r" values="14;24;14" dur="1.6s" repeatCount="indefinite" /></circle>}
              <circle cx={x} cy={y} r={hl ? 14 : 11} fill={hl ? '#ff2d55' : 'rgba(6,7,11,0.9)'} stroke={hl ? '#fff' : 'rgba(255,255,255,0.45)'} strokeWidth={1.2} />
              <text x={x} y={y + 3.6} textAnchor="middle" fontSize={hl ? 11 : 9.5} fontWeight={800} fill="#fff" fontFamily="var(--mono)">{c.index + 1}</text>
              {hl && (
                <g>
                  <rect x={x + 18} y={y - 30} width={150} height={52} rx={9} fill="rgba(10,12,18,0.94)" stroke="rgba(255,45,85,0.5)" />
                  <text x={x + 28} y={y - 12} fontSize={11.5} fontWeight={700} fill="#fff">{c.name.length > 20 ? c.name.slice(0, 19) + '…' : c.name}</text>
                  <text x={x + 28} y={y + 6} fontSize={10.5} fill="#a8afc0" fontFamily="var(--mono)">{fmtS(c.entrySpeed)}→{fmtS(c.apexSpeed)}→{fmtS(c.exitSpeed)} · G{c.gear}</text>
                </g>
              )}
            </motion.g>
          )
        })}
        {/* start/finish */}
        {geo.pts[0] && <g><rect x={geo.pts[0][0] - 8} y={geo.pts[0][1] - 8} width={16} height={16} rx={3} fill="#fff" /><text x={geo.pts[0][0] + 14} y={geo.pts[0][1] + 4} fontSize={10} fill="var(--text-2)" fontFamily="var(--mono)">S/F</text></g>}
        {showGhost && lapTime ? (
          <g ref={ghostRef} style={{ opacity: 0 }}>
            <circle r={11} fill="rgba(34,211,238,0.25)" />
            <circle r={5} fill="#fff" stroke="#22d3ee" strokeWidth={2.5} />
          </g>
        ) : null}
      </svg>
      <div className="row" style={{ position: 'absolute', right: 10, bottom: 8, gap: 8, fontSize: 10 }}>
        <span className="mono dim">{fmtS(geo.minS)}</span>
        <div style={{ width: 110, height: 5, borderRadius: 5, background: 'linear-gradient(90deg, hsl(0,95%,52%), hsl(60,95%,55%), hsl(120,95%,55%), hsl(190,95%,58%))' }} />
        <span className="mono dim">{fmtS(geo.maxS)} {units === 'imperial' ? 'mph' : 'km/h'}</span>
      </div>
      <div className="row dim" style={{ position: 'absolute', left: 10, bottom: 8, gap: 12, fontSize: 10.5 }}>
        <span className="row" style={{ gap: 5 }}><i style={{ width: 7, height: 7, background: '#ff2d55', transform: 'rotate(45deg)', display: 'inline-block' }} /> Brake point</span>
        {showGhost && lapTime ? <span className="row" style={{ gap: 5 }}><i className="dot" style={{ color: '#22d3ee', width: 7, height: 7 }} /> Reference pace ×4</span> : null}
      </div>
    </div>
  )
}


export function MiniLine({ x, y, width = 120, height = 70, colour = '#ff2d55' }: { x: number[]; y: number[]; width?: number; height?: number; colour?: string }) {
  if (x.length < 5) return null
  const minX = Math.min(...x), maxX = Math.max(...x), minY = Math.min(...y), maxY = Math.max(...y)
  const sc = Math.min((width - 8) / (maxX - minX || 1), (height - 8) / (maxY - minY || 1))
  const ox = (width - (maxX - minX) * sc) / 2, oy = (height - (maxY - minY) * sc) / 2
  const step = Math.max(1, Math.floor(x.length / 150))
  let d = ''
  for (let i = 0; i < x.length; i += step) d += `${d ? 'L' : 'M'}${(ox + (x[i] - minX) * sc).toFixed(1)},${(height - (oy + (y[i] - minY) * sc)).toFixed(1)}`
  return (
    <svg width={width} height={height}>
      <motion.path d={d + 'Z'} stroke={colour} strokeWidth={2} fill="none" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease }} style={{ filter: `drop-shadow(0 0 4px ${colour})` }} />
    </svg>
  )
}
