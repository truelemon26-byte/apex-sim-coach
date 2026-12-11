import { motion } from 'framer-motion'
import * as FLAGS from 'country-flag-icons/string/3x2'
import { ReactNode } from 'react'
import { useWidth } from './charts'
import type { DriverProfile, LearningLevel } from '@shared/types'
import { LEVELS, WeekAttendance } from '@shared/profile/levels'
import { AnimatedNumber, ease } from './ui'
import { useCalm } from '../lib/motion'

const FLAG_SVGS = FLAGS as unknown as Record<string, string>
const regionNames = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en-GB'], { type: 'region' }) : null
export const countryName = (code: string) => { try { return regionNames?.of(code) ?? code } catch { return code } }
export const COUNTRY_CODES = Object.keys(FLAG_SVGS).filter((k) => /^[A-Z]{2}$/.test(k)).sort((a, b) => countryName(a).localeCompare(countryName(b)))

const flagCache = new Map<string, string>()
const flagSrc = (svg: string) => { let v = flagCache.get(svg); if (!v) { v = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`; flagCache.set(svg, v) } return v }

/** Real SVG flags (emoji flags don't render on Windows). */
export function Flag({ code, height = 14, style }: { code: string; height?: number; style?: React.CSSProperties }) {
  const svg = FLAG_SVGS[code?.toUpperCase()]
  if (!svg) return null
  const src = flagSrc(svg)
  return <img src={src} alt={countryName(code)} title={countryName(code)} style={{ height, width: height * 1.5, borderRadius: 3, boxShadow: '0 0 0 1px rgba(255,255,255,0.15)', objectFit: 'cover', ...style }} />
}

export const initialsOf = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'AP'

export const AVATAR_COLOURS = ['#ff2d55', '#ff7a1a', '#ffb020', '#35f29a', '#22d3ee', '#6366f1', '#a78bfa', '#f472b6']

export function Avatar({ profile, size = 96, ring = true }: { profile: Pick<DriverProfile, 'name' | 'initials' | 'avatarColour' | 'avatarImage'>; size?: number; ring?: boolean }) {
  const initials = profile.initials || initialsOf(profile.name)
  const c = profile.avatarColour || '#ff2d55'
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      {ring && (
        <motion.div style={{ position: 'absolute', inset: -5, borderRadius: '50%', background: `conic-gradient(from 0deg, ${c}, transparent 40%, ${c} 70%, transparent)`, filter: 'blur(0.5px)', opacity: 0.85 }}
          animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 9, ease: 'linear' }} />
      )}
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#0a0c12', padding: 3 }}>
        {profile.avatarImage ? (
          <img src={profile.avatarImage} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
        ) : (
          <div style={{ width: '100%', height: '100%', borderRadius: '50%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 30% 25%, ${c}, ${c}55 60%, #0a0c12)`, fontFamily: 'var(--display)', fontStyle: 'italic', fontWeight: 800, fontSize: size * 0.38, letterSpacing: '0.02em', textShadow: '0 2px 12px rgba(0,0,0,0.5)' }}>{initials}</div>
        )}
      </div>
    </div>
  )
}

/** 270° radial gauge with animated arc, ticks and a glowing tip. */
export function ScoreGauge({ value, max = 100, size = 200, label, sub, colour = 'warm', format = (v: number) => v.toFixed(0), children }: { value: number; max?: number; size?: number; label: string; sub?: ReactNode; colour?: 'warm' | 'cool' | 'green'; format?: (v: number) => string; children?: ReactNode }) {
  const stroke = Math.max(8, size * 0.065)
  const r = (size - stroke) / 2 - 8
  const cx = size / 2, cy = size / 2
  const start = 135, sweep = 270
  const frac = Math.max(0, Math.min(1, value / max))
  const arc = (a0: number, a1: number, rr = r) => {
    const p = (a: number) => [cx + rr * Math.cos((a * Math.PI) / 180), cy + rr * Math.sin((a * Math.PI) / 180)]
    const [x0, y0] = p(a0), [x1, y1] = p(a1)
    return `M${x0},${y0} A${rr},${rr} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}`
  }
  const id = `g-${label.replace(/\W/g, '')}-${colour}`
  const stops = colour === 'cool' ? ['#22d3ee', '#6366f1'] : colour === 'green' ? ['#35f29a', '#22d3ee'] : ['#ff2d55', '#ff9a1a']
  const calm = useCalm()
  const len = (Math.PI * 2 * r * sweep) / 360
  const tipA = ((start + sweep * frac) * Math.PI) / 180
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id={id} x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stopColor={stops[0]} /><stop offset="100%" stopColor={stops[1]} /></linearGradient>
        </defs>
        {Array.from({ length: 28 }, (_, i) => {
          const a = ((start + (sweep * i) / 27) * Math.PI) / 180
          const r1 = r + stroke / 2 + 4, r2 = r1 + (i % 9 === 0 ? 7 : 3)
          return <line key={i} x1={cx + r1 * Math.cos(a)} y1={cy + r1 * Math.sin(a)} x2={cx + r2 * Math.cos(a)} y2={cy + r2 * Math.sin(a)} stroke={i / 27 <= frac ? stops[1] : 'rgba(255,255,255,0.12)'} strokeWidth={1.4} />
        })}
        <path d={arc(start, start + sweep)} stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} fill="none" strokeLinecap="round" />
        <motion.path d={arc(start, start + sweep)} stroke={`url(#${id})`} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={len}
          initial={calm ? false : { strokeDashoffset: len }} animate={{ strokeDashoffset: len * (1 - frac) }} transition={{ duration: calm ? 0 : 1.6, ease }}
          style={{ filter: `drop-shadow(0 0 10px ${stops[0]}88)` }} />
        <motion.circle r={stroke * 0.42} fill="#fff" initial={calm ? false : { opacity: 0 }} animate={{ opacity: frac > 0 ? 1 : 0, cx: cx + r * Math.cos(tipA), cy: cy + r * Math.sin(tipA) }} transition={{ duration: calm ? 0 : 1.6, ease }} style={{ filter: `drop-shadow(0 0 8px ${stops[1]})` }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        {children ?? (
          <div>
            <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: size * 0.27, lineHeight: 0.9 }}><AnimatedNumber value={value} format={format} duration={1.6} /></div>
            <div className="stat-label" style={{ marginTop: 6, fontSize: Math.max(9, size * 0.05) }}>{label}</div>
            {sub && <div style={{ marginTop: 4, fontSize: 11 }} className="muted">{sub}</div>}
          </div>
        )}
      </div>
    </div>
  )
}

/** Weekly attendance ring: one segment per required day; attended days light up in sequence. */
export function AttendanceRing({ week, size = 150, level }: { week: WeekAttendance | undefined; size?: number; level: LearningLevel }) {
  const L = LEVELS[level]
  const target = L.daysPerWeek
  const done = week?.attended ?? 0
  const stroke = size * 0.085
  const r = size / 2 - stroke
  const gap = 10
  const segs = Math.max(target, done)
  const segAngle = (360 - gap * segs) / segs
  const cx = size / 2, cy = size / 2
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [cx + r * Math.cos(((a - 90) * Math.PI) / 180), cy + r * Math.sin(((a - 90) * Math.PI) / 180)]
    const [x0, y0] = p(a0), [x1, y1] = p(a1)
    return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}`
  }
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ overflow: 'visible' }}>
        {Array.from({ length: segs }, (_, i) => {
          const a0 = i * (segAngle + gap) + gap / 2, a1 = a0 + segAngle
          const on = i < done
          const bonus = i >= target
          return (
            <g key={i}>
              <path d={arc(a0, a1)} stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} fill="none" strokeLinecap="round" />
              {on && <motion.path d={arc(a0, a1)} stroke={bonus ? '#35f29a' : L.colour} strokeWidth={stroke} fill="none" strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.5, delay: 0.25 + i * 0.18, ease }}
                style={{ filter: `drop-shadow(0 0 8px ${bonus ? '#35f29a' : L.colour})` }} />}
            </g>
          )
        })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: size * 0.26, lineHeight: 0.9 }}>{done}<span className="dim" style={{ fontSize: size * 0.15 }}>/{target}</span></div>
          <div className="stat-label" style={{ fontSize: 9, marginTop: 4 }}>days this week</div>
        </div>
      </div>
    </div>
  )
}

/** Seven-day strip for the current week. */
export function WeekStrip({ week }: { week: WeekAttendance | undefined }) {
  if (!week) return null
  const today = new Date().toISOString().slice(0, 10)
  return (
    <div className="row" style={{ gap: 6 }}>
      {week.days.map((d, i) => {
        const on = d.drove
        const isToday = d.day === today
        return (
          <motion.div key={d.day} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}
            title={`${d.day}${on ? ` · ${Math.round(d.seatMin)} min connected/driving${d.sessions ? `, ${d.sessions} session${d.sessions > 1 ? 's' : ''}` : ''}` : ' · no driving'}`}
            style={{ flex: 1, textAlign: 'center' }}>
            <div className="dim" style={{ fontSize: 10, marginBottom: 5, fontWeight: 600 }}>{'MTWTFSS'[i]}</div>
            <div style={{ height: 26, borderRadius: 8, border: `1px solid ${isToday ? 'rgba(255,255,255,0.4)' : 'var(--line)'}`, background: d.practice ? 'var(--grad)' : on ? 'rgba(255,45,85,0.22)' : 'rgba(255,255,255,0.03)', boxShadow: d.practice ? '0 0 14px -2px var(--accent-glow)' : 'none' }} />
          </motion.div>
        )
      })}
    </div>
  )
}

export function LevelCard({ level, active, onClick, compact }: { level: LearningLevel; active: boolean; onClick: () => void; compact?: boolean }) {
  const L = LEVELS[level]
  return (
    <motion.button onClick={onClick} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }} data-narrate={`${L.name}: ${L.daysPerWeek} days a week`}
      style={{ position: 'relative', textAlign: 'left', padding: compact ? 14 : 18, borderRadius: 16, cursor: 'pointer', background: active ? `linear-gradient(160deg, ${L.colour}30, rgba(18,21,30,0.7))` : 'rgba(255,255,255,0.03)', border: `1px solid ${active ? L.colour : 'var(--line-hi)'}`, boxShadow: active ? `0 0 30px -10px ${L.colour}` : 'none', color: 'inherit', overflow: 'hidden' }}>
      <div className="spread">
        <div style={{ fontFamily: 'var(--display)', fontStyle: 'italic', fontWeight: 800, fontSize: compact ? 20 : 24, textTransform: 'uppercase', color: active ? '#fff' : 'var(--text)' }}>{L.name}</div>
        <div className="row" style={{ gap: 3 }}>{Array.from({ length: 7 }, (_, i) => <span key={i} style={{ width: 6, height: 14, borderRadius: 2, background: i < L.daysPerWeek ? L.colour : 'rgba(255,255,255,0.1)' }} />)}</div>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{L.tagline}</div>
      {!compact && (
        <div className="row" style={{ gap: 14, marginTop: 12, fontSize: 12 }}>
          <span><b className="mono">{L.daysPerWeek}</b> <span className="dim">days/wk</span></span>
          <span><b className="mono">{L.minSessionMin}+</b> <span className="dim">min sessions</span></span>
          <span><b className="mono">×{L.drillLapFactor}</b> <span className="dim">drill size</span></span>
        </div>
      )}
    </motion.button>
  )
}

/** Animated rating/score timeline. */
export function Timeline({ points, height = 150, colour = '#ff2d55', fmt = (v: number) => v.toFixed(0) }: { points: { date: string; value: number; label?: string }[]; height?: number; colour?: string; fmt?: (v: number) => string }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  if (points.length < 2) return <div className="empty" style={{ padding: 30 }}>Drive a couple of sessions to start your timeline.</div>
  const vals = points.map((p) => p.value)
  const min = Math.min(...vals), max = Math.max(...vals)
  const pad = (max - min) * 0.15 || 10
  const y = (v: number) => height - 18 - ((v - (min - pad)) / (max - min + pad * 2)) * (height - 36)
  const x = (i: number) => 20 + (i / (points.length - 1)) * (W - 40)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('')
  const area = `${d}L${x(points.length - 1)},${height}L${x(0)},${height}Z`
  const gid = `tl${colour.replace('#', '')}`
  return (
    <div ref={ref} className="chart-wrap">
      {W > 0 && (
        <svg width={W} height={height} key={`${W}-${points.length}`}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colour} stopOpacity={0.35} /><stop offset="100%" stopColor={colour} stopOpacity={0} /></linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={0} x2={W} y1={height * f} y2={height * f} stroke="rgba(255,255,255,0.04)" />)}
          <motion.path d={area} fill={`url(#${gid})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.6 }} />
          <motion.path d={d} stroke={colour} strokeWidth={2.5} fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease }} style={{ filter: `drop-shadow(0 0 6px ${colour})` }} />
          {points.map((p, i) => (i === points.length - 1 || i === 0) && (
            <g key={i}>
              <circle cx={x(i)} cy={y(p.value)} r={4} fill="#fff" />
              <text x={x(i) + (i === 0 ? 8 : -8)} y={y(p.value) - 10} textAnchor={i === 0 ? 'start' : 'end'} fill="#fff" fontSize={12} fontFamily="var(--mono)">{fmt(p.value)}</text>
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}
