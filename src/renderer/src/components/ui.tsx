import { animate, motion, useMotionValue, useTransform, type HTMLMotionProps } from 'framer-motion'
import { ReactNode, useEffect, useRef, useState } from 'react'
import { useCalm } from '../lib/motion'

export const ease = [0.22, 1, 0.36, 1] as const

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } }
export const swap = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease, staggerChildren: 0.05 } }, exit: { opacity: 0, y: -10, transition: { duration: 0.2 } } }
export const rise = { hidden: { opacity: 0, y: 18, filter: 'blur(6px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease } } }

export function Card({ children, className = '', hover = true, glow, ...rest }: HTMLMotionProps<'div'> & { hover?: boolean; glow?: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(-999)
  const my = useMotionValue(-999)
  const bg = useTransform([mx, my], ([x, y]) => `radial-gradient(420px circle at ${x}px ${y}px, ${glow ?? 'rgba(255,45,85,0.09)'}, transparent 60%)`)
  return (
    <motion.div
      ref={ref}
      variants={rise}
      className={`card ${hover ? 'hover' : ''} ${className}`}
      onMouseMove={(e) => { const r = ref.current!.getBoundingClientRect(); mx.set(e.clientX - r.left); my.set(e.clientY - r.top) }}
      onMouseLeave={() => { mx.set(-999); my.set(-999) }}
      {...rest}
    >
      {hover && <motion.div style={{ position: 'absolute', inset: 0, background: bg, pointerEvents: 'none', borderRadius: 'inherit' }} />}
      <div style={{ position: 'relative' }}>{children}</div>
    </motion.div>
  )
}

export function CardHead({ icon, title, right }: { icon?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <div className="card-head">
      <div className="card-title">{icon}{title}</div>
      {right}
    </div>
  )
}

export function AnimatedNumber({ value, format = (v) => v.toFixed(0), duration = 1.1 }: { value: number; format?: (v: number) => string; duration?: number }) {
  const [display, setDisplay] = useState(format(0))
  const prev = useRef(0)
  const calm = useCalm() // v1.4.8: OS or in-app Reduce motion = the value is shown instantly
  useEffect(() => {
    if (!isFinite(value)) { setDisplay('—'); return }
    if (calm) { prev.current = value; setDisplay(format(value)); return }
    const c = animate(prev.current, value, { duration, ease, onUpdate: (v) => setDisplay(format(v)) })
    prev.current = value
    return () => c.stop()
  }, [value, calm])
  return <>{display}</>
}

export function Ring({ value, size = 120, stroke = 10, color = 'url(#ringGrad)', label, sub, children }: { value: number; size?: number; stroke?: number; color?: string; label?: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const calm = useCalm()
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg className="ui-ring" width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#ff2d55" /><stop offset="100%" stopColor="#ff9a1a" /></linearGradient>
          <linearGradient id="ringCool" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#22d3ee" /><stop offset="100%" stopColor="#6366f1" /></linearGradient>
          <linearGradient id="ringGreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#35f29a" /><stop offset="100%" stopColor="#22d3ee" /></linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c}
          initial={calm ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: calm ? 0 : 1.4, ease }}
          style={{ filter: 'drop-shadow(0 0 6px rgba(255,45,85,0.45))' }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        {children ?? (
          <div>
            <div style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: size * 0.24, lineHeight: 1 }}>{label}</div>
            {sub && <div className="stat-label" style={{ marginTop: 4, fontSize: 9 }}>{sub}</div>}
          </div>
        )}
      </div>
    </div>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} data-narrate={label ? `${label}: ${on ? 'on' : 'off'}` : undefined} aria-pressed={on}>
      <motion.span className="knob" layout transition={{ type: 'spring', stiffness: 600, damping: 32 }} style={{ left: on ? 20 : 2 }} />
    </button>
  )
}

export function Tabs<T extends string>({ value, options, onChange, id }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; id: string }) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button key={o.value} className={`tab ${value === o.value ? 'active' : ''}`} onClick={() => onChange(o.value)} data-narrate={typeof o.label === 'string' ? `${o.label} tab` : undefined}>
          {value === o.value && <motion.span layoutId={`tab-${id}`} className="tab-bg" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ eyebrow, title, accent, subtitle, right }: { eyebrow: string; title: string; accent?: string; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <motion.div className="page-head" variants={rise}>
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="title">{title} {accent && <span className="grad">{accent}</span>}</h1>
        {subtitle && <div className="subtitle">{subtitle}</div>}
      </div>
      {right && <div className="row">{right}</div>}
    </motion.div>
  )
}

export function Stat({ label, value, delta, deltaGood, mono, icon }: { label: string; value: ReactNode; delta?: ReactNode; deltaGood?: boolean; mono?: boolean; icon?: ReactNode }) {
  return (
    <div>
      <div className="stat-label row" style={{ gap: 6 }}>{icon}{label}</div>
      <div className={`stat-value ${mono ? 'mono' : ''}`}>{value}</div>
      {delta !== undefined && <div className={`stat-delta ${deltaGood ? 'up' : 'down'}`}>{delta}</div>}
    </div>
  )
}

export function Page({ children }: { children: ReactNode }) {
  const calm = useCalm() // reduced motion: content is simply there, no entrance
  return (
    <motion.div className="page" variants={stagger} initial={calm ? false : 'hidden'} animate="show">
      {children}
    </motion.div>
  )
}

export function Bar({ value, color = 'var(--grad)', height = 6, delay = 0 }: { value: number; color?: string; height?: number; delay?: number }) {
  return (
    <div style={{ height, borderRadius: height, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
      <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ duration: 1, ease, delay }} style={{ height: '100%', background: color, borderRadius: height }} />
    </div>
  )
}

export function Background() {
  return (
    <div className="ambient">
      <motion.div className="orb" style={{ width: 620, height: 620, background: 'radial-gradient(circle, rgba(255,45,85,0.38), transparent 70%)', top: -220, right: -120 }} animate={{ x: [0, -60, 0], y: [0, 40, 0] }} transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="orb" style={{ width: 560, height: 560, background: 'radial-gradient(circle, rgba(34,211,238,0.18), transparent 70%)', bottom: -260, left: 160 }} animate={{ x: [0, 80, 0], y: [0, -30, 0] }} transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="orb" style={{ width: 420, height: 420, background: 'radial-gradient(circle, rgba(255,122,26,0.16), transparent 70%)', top: '40%', right: '30%' }} animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
      <div className="grid" />
      <div className="noise" />
    </div>
  )
}

export function SeverityChip({ s }: { s: 1 | 2 | 3 }) {
  return <span className={`chip ${s === 3 ? 'red' : s === 2 ? 'amber' : 'cyan'}`}>{s === 3 ? 'High' : s === 2 ? 'Medium' : 'Low'}</span>
}
