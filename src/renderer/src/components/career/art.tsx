// Career art: stylised animated SVG driver avatar, car silhouettes with livery previews, and the
// isometric garage scene. All drawn in SVG/CSS — no external images.
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { LIVERIES, wearById, type Avatar, type CareerCar, type GarageTier, type LiveryDesign, type OwnedCar } from '@shared/career'

const pat = (id: string, d: { primary: string; secondary: string; design: string }) => {
  if (d.design === 'chequer') return <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill={d.primary} /><rect width="4" height="4" fill={d.secondary} /><rect x="4" y="4" width="4" height="4" fill={d.secondary} /></pattern>
  return <linearGradient id={id} x1="0" x2="1"><stop offset="0" stopColor={d.primary} /><stop offset="1" stopColor={d.primary} /></linearGradient>
}

const ARM = 'transform 0.55s cubic-bezier(.3,1.5,.5,1)'
/** Driver avatar. pose: idle (breathing), celebrate (arms up, bounce), sign (pen arm). */
export function DriverAvatar({ avatar, size = 180, pose = 'idle', id = 'av' }: { avatar: Avatar; size?: number; pose?: 'idle' | 'celebrate' | 'sign'; id?: string }) {
  const h = wearById(avatar.helmet) ?? wearById('h-basic')!
  const s = wearById(avatar.suit) ?? wearById('s-basic')!
  const g = wearById(avatar.gloves) ?? wearById('g-basic')!
  const b = wearById(avatar.boots) ?? wearById('b-basic')!
  const up = pose === 'celebrate'
  return (
    <motion.svg viewBox="0 0 120 200" width={size * 0.6} height={size} style={{ overflow: 'visible' }}
      animate={up ? { y: [0, -10, 0] } : { y: [0, -1.5, 0] }} transition={{ repeat: Infinity, duration: up ? 0.7 : 3, ease: 'easeInOut' }}>
      <defs>
        {pat(`${id}-h`, h)}
        <linearGradient id={`${id}-visor`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7dd3fc" stopOpacity="0.9" /><stop offset="1" stopColor="#0b1020" /></linearGradient>
        <radialGradient id={`${id}-shadow`}><stop offset="0" stopColor="#000" stopOpacity="0.45" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="60" cy="194" rx="38" ry="6" fill={`url(#${id}-shadow)`} />
      {/* legs */}
      <rect x="40" y="120" width="16" height="58" rx="7" fill={s.primary} />
      <rect x="64" y="120" width="16" height="58" rx="7" fill={s.primary} />
      {s.design === 'stripe' && <><rect x="46" y="122" width="4" height="54" fill={s.secondary} /><rect x="70" y="122" width="4" height="54" fill={s.secondary} /></>}
      {/* boots */}
      <path d="M38 176 h20 v8 q0 4 -4 4 h-20 q-2 0 -2 -3 z" fill={b.primary} /><path d="M62 176 h20 v8 q0 4 -4 4 h-16 q-2 0 0 -3 z" fill={b.primary} />
      {b.design === 'stripe' && <><rect x="38" y="180" width="20" height="2" fill={b.secondary} /><rect x="62" y="180" width="20" height="2" fill={b.secondary} /></>}
      {/* torso */}
      <path d="M34 70 q26 -10 52 0 l4 54 q-30 8 -60 0 z" fill={s.primary} />
      {s.design === 'split' && <path d="M60 64 L60 130 L90 124 L86 70 Q74 65 60 64 z" fill={s.secondary} />}
      {s.design === 'stripe' && <rect x="56" y="64" width="8" height="64" fill={s.secondary} />}
      <rect x="50" y="88" width="20" height="14" rx="3" fill="#fff" opacity="0.92" />
      <text x="60" y="99" textAnchor="middle" fontSize="11" fontWeight="800" fill="#12151e" fontFamily="monospace">{avatar.number}</text>
      {/* arms */}
      <g style={{ transform: `rotate(${up ? 150 : pose === 'sign' ? 20 : 8}deg)`, transformOrigin: '33px 76px', transformBox: 'view-box', transition: ARM }}>
        <rect x="26" y="72" width="13" height="46" rx="6" fill={s.primary} /><circle cx="32.5" cy="121" r="7" fill={g.primary} />
      </g>
      <g style={{ transform: `rotate(${up ? -150 : pose === 'sign' ? -55 : -8}deg)`, transformOrigin: '87px 76px', transformBox: 'view-box', transition: ARM }}>
        <rect x="81" y="72" width="13" height="46" rx="6" fill={s.primary} /><circle cx="87.5" cy="121" r="7" fill={g.primary} />
        {pose === 'sign' && <rect x="85" y="124" width="3" height="16" rx="1" fill="#c9a227" />}
      </g>
      {/* neck + helmet */}
      <rect x="52" y="56" width="16" height="14" rx="4" fill={avatar.skin} />
      <ellipse cx="60" cy="38" rx="24" ry="26" fill={`url(#${id}-h)`} />
      {h.design === 'stripe' && <rect x="56" y="12" width="8" height="52" fill={h.secondary} />}
      {h.design === 'halo' && <ellipse cx="60" cy="38" rx="24" ry="26" fill="none" stroke={h.secondary} strokeWidth="4" />}
      {h.design === 'flame' && <path d="M38 50 q6 -16 10 -6 q4 -14 9 -2 q5 -12 9 0 q5 -10 9 4 q4 -4 3 8 z" fill={h.secondary} opacity="0.9" />}
      {h.design === 'plain' && <ellipse cx="60" cy="38" rx="24" ry="26" fill="none" stroke={h.secondary} strokeWidth="1.5" />}
      <path d="M40 34 q20 -8 40 0 v10 q-20 8 -40 0 z" fill={`url(#${id}-visor)`} />
      <path d="M44 36 q8 -3 14 -2" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" fill="none" strokeLinecap="round" />
    </motion.svg>
  )
}

export const liveryOf = (id: string | null | undefined): LiveryDesign | null => (id ? LIVERIES.find((l) => l.id === id) ?? null : null)
const DEFAULT_LIVERY: LiveryDesign = { id: 'plain', name: 'Factory', price: 0, base: '#c9ced9', stripe: '#8b93a5', accent: '#2a2f3c', pattern: 'solid' }

/** Side-view car silhouette with a livery painted on. */
export function CarArt({ body, livery, width = 220, number, id = 'car', drive = false }: { body: CareerCar['body']; livery?: LiveryDesign | null; width?: number; number?: number; id?: string; drive?: boolean }) {
  const L = livery ?? DEFAULT_LIVERY
  const shapes: Record<CareerCar['body'], string> = {
    hatch: 'M14 62 L20 44 Q24 38 34 36 L62 34 Q72 22 92 20 L134 20 Q150 22 158 36 L184 40 Q196 44 198 56 L198 64 Q196 68 190 68 L20 68 Q14 68 14 62 Z',
    coupe: 'M10 62 L18 46 Q26 40 44 38 L74 36 Q92 22 118 22 L140 24 Q160 30 170 40 L192 44 Q200 48 200 58 L200 64 Q198 68 192 68 L18 68 Q10 68 10 62 Z',
    beetle: 'M16 64 Q14 50 30 46 Q44 20 96 16 Q150 18 168 46 Q192 50 192 62 Q192 68 186 68 L22 68 Q16 68 16 64 Z',
    rally: 'M12 60 L20 42 Q24 36 34 34 L60 32 Q70 18 92 16 L134 16 Q152 18 160 34 L186 38 Q198 42 200 54 L200 62 Q198 66 192 66 L18 66 Q12 66 12 60 Z',
    kart: 'M20 60 L60 56 L80 44 L118 42 L130 50 L180 52 Q196 54 196 60 L196 64 L20 64 Z',
    formula: 'M4 58 L4 50 L18 50 L22 56 L70 54 L92 42 L112 40 L124 48 L170 48 L178 34 L204 34 L204 46 L196 50 L196 62 L10 62 Z',
    proto: 'M6 60 Q8 52 30 48 L70 44 Q96 26 126 26 L150 28 Q170 34 182 42 L204 44 L206 56 Q204 64 196 64 L14 64 Q6 64 6 60 Z'
  }
  const wheelsY = body === 'kart' ? 64 : body === 'formula' ? 62 : 68
  const wheels = body === 'kart' ? [44, 172] : body === 'beetle' ? [52, 158] : body === 'formula' ? [40, 172] : [50, 162]
  const clip = `${id}-clip`
  const reduceLights = false
  return (
    <motion.svg viewBox="0 0 212 88" width={width} height={width * 0.415} style={{ overflow: 'visible' }} animate={drive ? { x: [0, 2, 0] } : undefined} transition={{ repeat: Infinity, duration: 0.6 }}>
      <defs>
        <clipPath id={clip}><path d={shapes[body]} /></clipPath>
        <radialGradient id={`${id}-rim`}><stop offset="0" stopColor="#e8ebf2" /><stop offset="0.7" stopColor="#9aa3b5" /><stop offset="1" stopColor="#5d6475" /></radialGradient>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.25" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="0.55" stopColor="#000" stopOpacity="0.08" /><stop offset="1" stopColor="#000" stopOpacity="0.35" /></linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.35" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.25" /></linearGradient>
      </defs>
      <ellipse cx="106" cy={wheelsY + 10} rx="96" ry="6" fill="#000" opacity="0.4" />
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="212" height="88" fill={L.base} />
        {L.pattern === 'stripes' && <><rect x="0" y="44" width="212" height="6" fill={L.stripe} /><rect x="0" y="53" width="212" height="3" fill={L.accent} /></>}
        {L.pattern === 'halves' && <rect x="0" y="46" width="212" height="40" fill={L.stripe} />}
        {L.pattern === 'chevron' && <path d="M60 0 L110 44 L60 88 L84 88 L134 44 L84 0 Z" fill={L.stripe} />}
        {L.pattern === 'racing-number' && <circle cx="110" cy="48" r="13" fill={L.accent} />}
        {L.pattern === 'sponsor' && <><rect x="0" y="40" width="212" height="18" fill={L.stripe} /><rect x="0" y="58" width="212" height="4" fill={L.accent} /></>}
        <rect x="0" y="0" width="212" height="88" fill={`url(#${id}-shine)`} />
        <rect x="0" y="0" width="212" height="88" fill={`url(#${id}-body)`} />
        <path d="M0 40 Q106 30 212 40" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
      </g>
      {body !== 'kart' && body !== 'formula' && <path d={body === 'beetle' ? 'M60 42 Q76 24 104 22 L104 42 Z M110 22 Q140 24 152 42 L110 42 Z' : 'M70 36 Q78 26 94 24 L112 24 L112 36 Z M118 24 L134 24 Q146 26 152 36 L118 36 Z'} fill="#0b1020" opacity="0.85" />}
      {body === 'formula' && <g><circle cx="104" cy="36" r="8" fill="#e8ebf2" /><path d="M92 44 Q104 30 118 44" stroke="#111" strokeWidth="3" fill="none" /></g>}
      {body === 'kart' && <g><circle cx="100" cy="30" r="10" fill="#e8ebf2" /><rect x="92" y="38" width="16" height="10" rx="3" fill={L.accent} /></g>}
      {number != null && body !== 'kart' && body !== 'formula' && <text x="110" y="53" textAnchor="middle" fontSize="12" fontWeight="900" fill={L.pattern === 'racing-number' ? '#fff' : L.accent} fontFamily="monospace">{number}</text>}
      {/* body details: arches, door line, lights, mirror (original drawing, no real-car marks) */}
      {body !== 'kart' && body !== 'formula' && (
        <g>
          {wheels.map((x) => <path key={`arch${x}`} d={`M${x - 17} ${wheelsY} A17 17 0 0 1 ${x + 17} ${wheelsY}`} fill="#0b0d12" opacity="0.9" />)}
          <path d={`M${wheels[0] + 20} ${wheelsY - 4} L${wheels[1] - 20} ${wheelsY - 4}`} stroke="#000" strokeOpacity="0.35" strokeWidth="3" />
          {body !== 'proto' && <><path d={body === 'beetle' ? 'M104 30 L104 62' : 'M114 38 L116 62'} stroke="#000" strokeOpacity="0.3" strokeWidth="1" /><rect x={body === 'beetle' ? 90 : 100} y="44" width="8" height="2" rx="1" fill="#000" opacity="0.45" /></>}
          <ellipse cx={body === 'beetle' ? 176 : 192} cy={body === 'beetle' ? 50 : 48} rx="5" ry="3.2" fill="#fff8d6" />
          {!reduceLights && <ellipse cx={body === 'beetle' ? 186 : 204} cy={body === 'beetle' ? 50 : 48} rx="12" ry="4" fill="#fff8d6" opacity="0.18" />}
          <rect x={body === 'beetle' ? 18 : 14} y={body === 'proto' ? 50 : 46} width="5" height="6" rx="1.5" fill="#ff2d3d" />
          {(body === 'hatch' || body === 'coupe' || body === 'rally') && <path d="M150 36 l7 -1 l1 4 l-7 1 z" fill="#0b1020" />}
          {body === 'rally' && <><rect x="168" y="50" width="22" height="7" rx="3" fill="#111" /><circle cx="173" cy="53.5" r="2.6" fill="#fff8d6" /><circle cx="185" cy="53.5" r="2.6" fill="#fff8d6" /><rect x="96" y="12" width="20" height="4" rx="2" fill="#111" /><rect x={wheels[0] + 14} y={wheelsY - 4} width="3" height="12" fill="#222" /><rect x={wheels[1] + 14} y={wheelsY - 4} width="3" height="12" fill="#222" /></>}
          {body === 'proto' && <path d="M120 26 L150 10 L156 10 L150 28 Z" fill={L.stripe} />}
          {(body === 'coupe' || body === 'proto') && <rect x="176" y="62" width="26" height="3" fill="#111" />}
        </g>
      )}
      {wheels.map((x) => {
        const R = body === 'kart' ? 9 : 13, r = body === 'kart' ? 5 : 8.5
        return (
          <g key={x}>
            {drive && <animateTransform attributeName="transform" type="rotate" from={`0 ${x} ${wheelsY}`} to={`360 ${x} ${wheelsY}`} dur="0.5s" repeatCount="indefinite" />}
            <circle cx={x} cy={wheelsY} r={R} fill="#151515" />
            <circle cx={x} cy={wheelsY} r={R - 1.6} fill="none" stroke="#2c2c2c" strokeWidth="1" />
            <circle cx={x} cy={wheelsY} r={r} fill={`url(#${id}-rim)`} />
            {body !== 'kart' && <circle cx={x} cy={wheelsY} r={r * 0.62} fill="#4b5263" />}
            {[0, 72, 144, 216, 288].map((a) => <rect key={a} x={x - 0.9} y={wheelsY - r} width="1.8" height={r} fill="#d5dae4" transform={`rotate(${a} ${x} ${wheelsY})`} />)}
            <circle cx={x} cy={wheelsY} r={body === 'kart' ? 1.4 : 2} fill="#1d212b" />
          </g>
        )
      })}
    </motion.svg>
  )
}

/** Isometric garage: floor with one bay per slot, owned cars parked, facilities shown as props. */
const THEMES: Record<string, { wall: string; light: string }> = { 'th-midnight': { wall: '#13203a', light: '#22d3ee' }, 'th-paddock': { wall: '#3a1420', light: '#ffb48a' }, 'th-gold': { wall: '#1c1708', light: '#ffd23f' } }
export function GarageScene({ tier, slots, cars, catalog, facilities, selected, onSelect, theme, decor = [], badge }: { tier: GarageTier; slots: number; cars: OwnedCar[]; catalog: CareerCar[]; facilities: string[]; selected?: string | null; onSelect?: (uid: string) => void; theme?: string | null; decor?: string[]; badge?: string | null }) {
  const reduce = useReducedMotion()
  const T = theme ? THEMES[theme] : undefined
  const [rolling, setRolling] = useState(!reduce)
  useEffect(() => { const t = setTimeout(() => setRolling(false), 1300 + 250 * slots + 1600); return () => clearTimeout(t) }, [])
  const cols = Math.min(5, Math.max(2, Math.ceil(slots / 2)))
  const rows = Math.ceil(slots / cols)
  const bayW = 180, bayH = 140, K = Math.cos((58 * Math.PI) / 180), FLOOR_TOP = 100
  const W = cols * bayW, H = rows * bayH
  const wall = T?.wall ?? (tier === 'lockup' ? '#2a2f3c' : tier === 'unit' ? '#1f2a3a' : '#2a1f33')
  const light = T?.light ?? '#fff6d8'
  const floor = tier === 'workshop' ? '#e8ebf2' : tier === 'unit' ? '#9aa3b5' : '#6b7280'
  return (
    <div style={{ position: 'relative', height: FLOOR_TOP + H * K + 70, perspective: 1600, overflow: 'hidden', borderRadius: 18, background: `radial-gradient(ellipse at 50% 20%, ${wall}, #0a0c12 75%)` }}>
      {/* ceiling strip lights flicker on */}
      <div aria-hidden style={{ position: 'absolute', top: 4, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 60, zIndex: 1 }}>
        {[0, 1, 2, 3].map((i) => (
          <motion.div key={i} initial={{ opacity: reduce ? 1 : 0.1 }} animate={reduce ? { opacity: 1 } : { opacity: [0.1, 1, 0.2, 1, 0.5, 1] }} transition={{ duration: 1.1, delay: 0.5 + i * 0.18, times: [0, 0.15, 0.3, 0.5, 0.7, 1] }}
            style={{ width: 120, height: 5, borderRadius: 3, background: light, boxShadow: `0 0 18px ${light}, 0 30px 80px ${light}55` }} />
        ))}
      </div>
      {/* light pools on the floor */}
      <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 1.4, duration: 0.8 }} style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 0%, ${light}22, transparent 60%)`, pointerEvents: 'none' }} />
      {/* back wall */}
      <div style={{ position: 'absolute', left: '50%', top: 18, transform: 'translateX(-50%)', width: W * 0.9, height: 70, borderRadius: 10, background: `linear-gradient(180deg, ${wall}, #0f121a)`, border: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, color: 'rgba(255,255,255,0.5)', fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
        {tier === 'lockup' && <div style={{ width: 120, height: 50, background: 'repeating-linear-gradient(0deg, #3a4150 0 6px, #2b313d 6px 8px)', borderRadius: 4 }} />}
        <span>{tier === 'lockup' ? 'Lock-up' : tier === 'unit' ? 'Unit 7' : 'Race workshop'}</span>
        {facilities.includes('simroom') && <span title="Sim & data room" style={{ display: 'inline-flex', gap: 4 }}>{[0, 1, 2].map((i) => <motion.span key={i} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 2, delay: i * 0.3 }} style={{ width: 22, height: 14, borderRadius: 2, background: '#22d3ee', boxShadow: '0 0 10px #22d3ee' }} />)}</span>}
        {facilities.includes('partsstore') && <span title="Parts store" style={{ width: 40, height: 36, background: 'repeating-linear-gradient(180deg, #ffb020 0 3px, transparent 3px 12px)', border: '2px solid #5d6475' }} />}
        {facilities.includes('paintbooth') && <span title="Paint booth" style={{ width: 34, height: 34, borderRadius: 4, background: 'conic-gradient(#ff2d55, #ffb020, #35f29a, #22d3ee, #a78bfa, #ff2d55)' }} />}
        {facilities.includes('tyrebay') && <span title="Tyre bay" style={{ display: 'inline-flex', gap: 2 }}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ width: 10, height: 30, borderRadius: 4, background: '#111', border: '2px solid #333' }} />)}</span>}
        {decor.includes('dc-neon') && <motion.span title="Neon sign" animate={reduce ? undefined : { opacity: [1, 0.6, 1, 1, 0.8, 1] }} transition={{ repeat: Infinity, duration: 3.2 }} style={{ fontWeight: 900, fontSize: 22, letterSpacing: '0.1em', color: '#ff2d55', textShadow: '0 0 6px #ff2d55, 0 0 18px #ff2d55' }}>APEX</motion.span>}
        {decor.includes('dc-trophy-shelf') && <span title="Trophy shelf" style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 4, padding: '0 6px 3px', borderBottom: '4px solid #7c5a3a', boxShadow: '0 6px 12px rgba(255,210,63,0.25)' }}>{['#cd7f32', '#ffd23f', '#c0c6d4'].map((c, i) => <span key={c} style={{ width: 12, height: 18 + (i === 1 ? 6 : 0), background: c, borderRadius: '6px 6px 2px 2px' }} />)}</span>}
        {decor.includes('dc-tool-wall') && <span title="Tool wall" style={{ width: 54, height: 40, borderRadius: 3, background: 'radial-gradient(#1e293b 1px, transparent 1.5px) 0 0/8px 8px, #475569', position: 'relative' }}><span style={{ position: 'absolute', left: 8, top: 6, width: 4, height: 26, background: '#e2e8f0' }} /><span style={{ position: 'absolute', left: 20, top: 8, width: 22, height: 9, background: '#facc15', borderRadius: 2 }} /></span>}
        {badge && <span title="Car badge" style={{ width: 30, height: 30, borderRadius: '50%', border: '3px solid #ffd23f', background: '#12151e', display: 'grid', placeItems: 'center', fontSize: 12 }}>★</span>}
      </div>
      {/* floor */}
      <div style={{ position: 'absolute', left: '50%', top: FLOOR_TOP, width: W, height: H, marginLeft: -W / 2, transform: 'rotateX(58deg) rotateZ(0deg)', transformOrigin: '50% 0', transformStyle: 'preserve-3d' }}>
        <div style={{ position: 'absolute', inset: -20, borderRadius: 16, background: decor.includes('dc-chequer-floor') ? 'repeating-conic-gradient(#e8ebf2 0 25%, #12151e 0 50%) 0 0/40px 40px' : `linear-gradient(180deg, ${floor}55, ${floor}22)`, opacity: decor.includes('dc-chequer-floor') ? 0.55 : 1, border: '1px solid rgba(255,255,255,0.08)' }} />
        {Array.from({ length: slots }).map((_, i) => (
          <div key={i} style={{ position: 'absolute', left: (i % cols) * bayW + 8, top: Math.floor(i / cols) * bayH + 8, width: bayW - 16, height: bayH - 16, border: '2px dashed rgba(255,214,10,0.45)', borderRadius: 8 }} />
        ))}
      </div>
      {/* cars (billboards) */}
      {Array.from({ length: slots }).map((_, i) => {
        const c = cars[i]
        const def = c ? catalog.find((x) => x.id === c.carId) : undefined
        const x = (i % cols) * bayW + bayW / 2 - W / 2
        const yRow = Math.floor(i / cols)
        const y = FLOOR_TOP + (yRow + 0.5) * bayH * K - 46
        return (
          <div key={i} style={{ position: 'absolute', left: `calc(50% + ${x}px)`, top: y, transform: `translateX(-50%) scale(${1 + yRow * 0.06})`, zIndex: 2 + yRow }}>
            {c && def ? (
              <motion.button onClick={() => onSelect?.(c.uid)} initial={{ x: -260, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 60, damping: 13, delay: reduce ? 0 : 1.3 + 0.25 * i }} whileHover={{ y: -4 }}
                style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0, filter: selected === c.uid ? 'drop-shadow(0 0 14px rgba(255,45,85,0.8))' : 'none' }} data-narrate={def.name}>
                <CarArt body={def.body} livery={liveryOf(c.livery)} width={150} id={`g${i}`} number={27} drive={rolling} />
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#fff', textShadow: '0 1px 4px #000', marginTop: 2 }}>{def.name}</div>
              </motion.button>
            ) : (
              <div style={{ width: 130, height: 54, display: 'grid', placeItems: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase' }}>Empty bay</div>
            )}
          </div>
        )
      })}
      {/* roller door rolls up when you walk in */}
      {!reduce && (
        <motion.div aria-hidden initial={{ y: 0 }} animate={{ y: '-102%' }} transition={{ duration: 1.3, delay: 0.15, ease: [0.65, 0, 0.35, 1] }}
          style={{ position: 'absolute', inset: 0, zIndex: 20, background: 'repeating-linear-gradient(180deg, #555d6c 0 18px, #3a414e 18px 21px)', boxShadow: '0 12px 30px rgba(0,0,0,0.7)', pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 14, background: 'repeating-linear-gradient(45deg, #ffb020 0 14px, #12151e 14px 28px)' }} />
        </motion.div>
      )}
    </div>
  )
}
