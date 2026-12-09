import { motion } from 'framer-motion'

const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  const [x0, y0] = p(a0), [x1, y1] = p(a1)
  return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`
}

/** Broadcast-style tacho: RPM arc with shift lights, big speed and gear. */
export function Tacho({ rpm, maxRpm, speedKmh, gear, size = 320 }: { rpm: number; maxRpm: number; speedKmh: number; gear: number; size?: number }) {
  const c = size / 2, r = size / 2 - 22
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25
  const f = Math.max(0, Math.min(1, rpm / (maxRpm || 8000)))
  const aNow = a0 + (a1 - a0) * f
  const shift = f > 0.92
  const ticks = Array.from({ length: 11 }, (_, i) => i / 10)
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size}>
        <defs>
          <linearGradient id="tachoGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stopColor="#22d3ee" /><stop offset="65%" stopColor="#ff7a1a" /><stop offset="100%" stopColor="#ff2d55" /></linearGradient>
        </defs>
        <path d={arc(c, c, r, a0, a1)} stroke="rgba(255,255,255,0.06)" strokeWidth={16} fill="none" strokeLinecap="round" />
        <path d={arc(c, c, r, a0 + (a1 - a0) * 0.85, a1)} stroke="rgba(255,45,85,0.22)" strokeWidth={16} fill="none" />
        {f > 0.001 && <path d={arc(c, c, r, a0, aNow)} stroke="url(#tachoGrad)" strokeWidth={16} fill="none" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 10px rgba(255,90,54,0.6))', transition: 'd 0.06s linear' }} />}
        {ticks.map((t) => {
          const a = a0 + (a1 - a0) * t
          return (
            <g key={t}>
              <line x1={c + (r - 16) * Math.cos(a)} y1={c + (r - 16) * Math.sin(a)} x2={c + (r - 24) * Math.cos(a)} y2={c + (r - 24) * Math.sin(a)} stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
              <text x={c + (r - 38) * Math.cos(a)} y={c + (r - 38) * Math.sin(a) + 4} textAnchor="middle" fontSize={10} fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(((maxRpm || 8000) * t) / 1000)}</text>
            </g>
          )
        })}
        <circle cx={c + r * Math.cos(aNow)} cy={c + r * Math.sin(aNow)} r={7} fill="#fff" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <motion.div key={gear} initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: size * 0.3, lineHeight: 0.9, color: shift ? '#ff2d55' : '#fff', textShadow: shift ? '0 0 30px rgba(255,45,85,0.8)' : 'none' }}>
            {gear < 0 ? 'R' : gear === 0 ? 'N' : gear}
          </motion.div>
          <div className="mono" style={{ fontSize: size * 0.1, fontWeight: 600, marginTop: 4 }}>{Math.round(speedKmh)}</div>
          <div className="stat-label">km/h</div>
        </div>
      </div>
      <div style={{ position: 'absolute', top: size * 0.08, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 5 }}>
        {Array.from({ length: 10 }, (_, i) => {
          const on = f > 0.7 + i * 0.025
          const col = i < 4 ? '#35f29a' : i < 7 ? '#ffb020' : '#ff2d55'
          return <div key={i} style={{ width: 9, height: 9, borderRadius: 9, background: on ? col : 'rgba(255,255,255,0.08)', boxShadow: on ? `0 0 10px ${col}` : 'none', transition: 'all 0.08s' }} />
        })}
      </div>
    </div>
  )
}

export function Pedals({ throttle, brake, clutch = 0, height = 180 }: { throttle: number; brake: number; clutch?: number; height?: number }) {
  const bar = (v: number, col: string, label: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <span className="mono" style={{ fontSize: 11 }}>{Math.round(v * 100)}</span>
      <div style={{ width: 30, height, borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid var(--line)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${v * 100}%`, background: col, boxShadow: `0 0 20px ${col}`, transition: 'height 0.05s linear', borderRadius: 8 }} />
      </div>
      <span className="stat-label" style={{ fontSize: 9 }}>{label}</span>
    </div>
  )
  return <div style={{ display: 'flex', gap: 14 }}>{bar(clutch, '#a78bfa', 'Clu')}{bar(brake, '#ff2d55', 'Brk')}{bar(throttle, '#35f29a', 'Thr')}</div>
}

export function Wheel({ steer, size = 150 }: { steer: number; size?: number }) {
  const deg = steer * 450
  return (
    <div style={{ width: size, height: size, transform: `rotate(${deg}deg)`, transition: 'transform 0.05s linear' }}>
      <svg width={size} height={size} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="7" />
        <circle cx="50" cy="50" r="44" fill="none" stroke="#ff2d55" strokeWidth="7" strokeDasharray="8 268.5" strokeDashoffset="4" transform="rotate(-90 50 50)" />
        <path d="M8 52 L36 56 L44 70 L56 70 L64 56 L92 52" stroke="rgba(255,255,255,0.85)" strokeWidth="6" fill="none" strokeLinejoin="round" />
        <circle cx="50" cy="55" r="11" fill="#0d1018" stroke="rgba(255,255,255,0.4)" />
      </svg>
    </div>
  )
}

export function DeltaBar({ delta, width = "100%" }: { delta: number; width?: number | string }) {
  const lim = 1
  const f = Math.max(-1, Math.min(1, delta / lim))
  const good = delta < 0
  return (
    <div style={{ width }}>
      <div className="spread" style={{ marginBottom: 8 }}>
        <span className="stat-label">Delta to best</span>
        <span className="mono" style={{ fontSize: 22, fontWeight: 700, color: good ? 'var(--green)' : 'var(--accent)' }}>{delta >= 0 ? '+' : '−'}{Math.abs(delta).toFixed(2)}</span>
      </div>
      <div style={{ height: 10, borderRadius: 10, background: 'rgba(255,255,255,0.05)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '50%', top: -2, bottom: -2, width: 2, background: 'rgba(255,255,255,0.4)' }} />
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: f < 0 ? `${50 + f * 50}%` : '50%', width: `${Math.abs(f) * 50}%`, background: good ? 'linear-gradient(90deg,#35f29a,#22d3ee)' : 'var(--grad)', transition: 'all 0.1s linear', boxShadow: good ? '0 0 16px rgba(53,242,154,0.6)' : '0 0 16px rgba(255,45,85,0.6)' }} />
      </div>
    </div>
  )
}

export function GForce({ lat, lon, size = 150 }: { lat: number; lon: number; size?: number }) {
  const c = size / 2, R = size / 2 - 8
  const x = c + Math.max(-1, Math.min(1, lat / 3)) * R
  const y = c - Math.max(-1, Math.min(1, lon / 3)) * R
  return (
    <svg width={size} height={size}>
      {[1, 2, 3].map((g) => <circle key={g} cx={c} cy={c} r={(R * g) / 3} fill="none" stroke="rgba(255,255,255,0.08)" />)}
      <line x1={c} x2={c} y1={8} y2={size - 8} stroke="rgba(255,255,255,0.08)" />
      <line y1={c} y2={c} x1={8} x2={size - 8} stroke="rgba(255,255,255,0.08)" />
      <circle cx={x} cy={y} r={7} fill="#ff2d55" style={{ filter: 'drop-shadow(0 0 8px #ff2d55)', transition: 'all 0.06s linear' }} />
      <text x={c + 4} y={18} fontSize={9} fill="var(--text-3)" fontFamily="var(--mono)">3G</text>
    </svg>
  )
}
