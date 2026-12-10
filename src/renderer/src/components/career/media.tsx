// Career imagery. Real pictures come from the user's own AC install (skin preview.jpg, track
// ui/preview.png + outline.png) through api.career.carMedia/trackMedia. When nothing is installed we
// draw original illustrated scenes (TrackArt) and cars (CarArt). No scraped photos or logos.
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'
import { idForStage, type CareerCar, type CarLink, type LiveryDesign, type PoolTrack, type Stage, type TrackType } from '@shared/career'
import { api } from '../../lib/api'
import { CarArt } from './art'

export const imgUrl = (p: string) => `apeximg://img/?f=${encodeURIComponent(p)}`

/** AC folder for a career car: a scanner/manual link wins, else the stock mapping for the stage. */
export function acIdFor(car: CareerCar, link?: CarLink, stage: Stage = 'street'): string | null {
  if (link?.sim === 'ac') return link.carId
  const m = car.sims.find((s) => s.sim === 'ac' && s.ids.length)
  return m ? idForStage(m, stage) : null
}

const carCache = new Map<string, Promise<{ preview?: string; skins: { id: string; preview: string }[] }>>()
export function useCarMedia(acId: string | null, skin?: string | null) {
  const [m, setM] = useState<{ preview?: string; skins: { id: string; preview: string }[] }>({ skins: [] })
  useEffect(() => {
    if (!acId || !api?.career?.carMedia) { setM({ skins: [] }); return }
    const k = `${acId}|${skin ?? ''}`
    if (!carCache.has(k)) carCache.set(k, api.career.carMedia(acId, skin).catch(() => ({ skins: [] })))
    let live = true
    carCache.get(k)!.then((x) => live && setM(x))
    return () => { live = false }
  }, [acId, skin])
  return m
}
const trackCache = new Map<string, Promise<{ preview?: string; outline?: string }>>()
export function useTrackMedia(track: PoolTrack | null | undefined) {
  const [m, setM] = useState<{ preview?: string; outline?: string }>({})
  useEffect(() => {
    if (!track || track.sim !== 'ac' || !track.folder || !api?.career?.trackMedia) { setM({}); return }
    const k = `${track.folder}|${track.layout ?? ''}`
    if (!trackCache.has(k)) trackCache.set(k, api.career.trackMedia(track.folder, track.layout).catch(() => ({})))
    let live = true
    trackCache.get(k)!.then((x) => live && setM(x))
    return () => { live = false }
  }, [track?.key])
  return m
}

/** Mouse parallax / tilt wrapper (a "turntable" feel for car cards). Off with reduced motion. */
export function Tilt({ children, max = 10, style }: { children: ReactNode; max?: number; style?: React.CSSProperties }) {
  const reduce = useReducedMotion()
  const x = useMotionValue(0), y = useMotionValue(0)
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [max, -max]), { stiffness: 150, damping: 15 })
  const ry = useSpring(useTransform(x, [-0.5, 0.5], [-max * 1.6, max * 1.6]), { stiffness: 150, damping: 15 })
  return (
    <motion.div style={{ perspective: 900, ...style }}
      onMouseMove={(e) => { if (reduce) return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left) / r.width - 0.5); y.set((e.clientY - r.top) / r.height - 0.5) }}
      onMouseLeave={() => { x.set(0); y.set(0) }}>
      <motion.div style={{ rotateX: reduce ? 0 : rx, rotateY: reduce ? 0 : ry, transformStyle: 'preserve-3d' }}>{children}</motion.div>
    </motion.div>
  )
}

/** Car picture on an animated turntable: the installed AC skin preview when there is one, else illustrated art. */
export function CarShowcase({ car, link, stage = 'street', skin, livery, width = 300, number, id, spin = true, label = true }: { car: CareerCar; link?: CarLink; stage?: Stage; skin?: string | null; livery?: LiveryDesign | null; width?: number; number?: number; id: string; spin?: boolean; label?: boolean }) {
  const reduce = useReducedMotion()
  const media = useCarMedia(acIdFor(car, link, stage), skin)
  const h = width * 0.56
  return (
    <Tilt>
      <div style={{ position: 'relative', width, height: h, overflow: 'hidden', borderRadius: 14, background: 'radial-gradient(ellipse at 50% 30%, #2a3042, #0c0f17 75%)' }}>
        {/* studio light sweep */}
        {!reduce && <motion.div aria-hidden animate={{ x: ['-60%', '160%'] }} transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut', repeatDelay: 1.5 }}
          style={{ position: 'absolute', top: 0, bottom: 0, width: '35%', background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.10), transparent)', zIndex: 3 }} />}
        {/* turntable */}
        <div aria-hidden style={{ position: 'absolute', left: '8%', right: '8%', bottom: '6%', height: h * 0.26, borderRadius: '50%', background: 'radial-gradient(ellipse, #3a4256 0%, #1a1f2c 70%)', boxShadow: '0 0 30px rgba(34,211,238,0.15) inset' }}>
          {spin && !reduce && <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
            style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'repeating-conic-gradient(rgba(255,255,255,0.05) 0 8deg, transparent 8deg 22deg)' }} />}
        </div>
        {media.preview ? (
          <motion.img src={imgUrl(media.preview)} alt={`${car.name} — your installed AC skin preview`} initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', zIndex: 2 }} />
        ) : (
          <motion.div initial={{ x: -width * 0.7, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 70, damping: 14 }}
            style={{ position: 'absolute', left: 0, right: 0, bottom: h * 0.13, display: 'flex', justifyContent: 'center', zIndex: 2 }}>
            <CarArt body={car.body} livery={livery} width={width * 0.82} number={number} id={id} drive={spin && !reduce} />
          </motion.div>
        )}
        {label && <span className="chip" style={{ position: 'absolute', left: 8, top: 8, zIndex: 4, fontSize: 9.5, background: 'rgba(10,12,18,0.7)' }}>{media.preview ? 'Your AC skin preview' : 'Illustration'}</span>}
      </div>
    </Tilt>
  )
}

// ───────────────────────────── illustrated track scenes

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const SKIES = [['#ff9a5a', '#5b3b8a', '#1a1d3a'], ['#7cc7ff', '#4a90d9', '#1f3b70'], ['#ffd27a', '#e07a5f', '#3d2c5a'], ['#a5b4fc', '#6366f1', '#1e1b4b'], ['#cbd5e1', '#64748b', '#1e293b']]

/** Original illustrated scene for a track type. fly = slow flyover parallax drift of the layers. */
export function TrackArt({ type, name, width = 400, height = 200, fly = false, id }: { type: TrackType; name: string; width?: number | string; height?: number | string; fly?: boolean; id: string }) {
  const reduce = useReducedMotion()
  const h = hash(name)
  const sky = SKIES[h % SKIES.length]
  const move = fly && !reduce
  const layer = (dist: number, children: ReactNode) => (
    <motion.g animate={move ? { x: [0, -dist, 0] } : undefined} transition={{ repeat: Infinity, duration: 18, ease: 'easeInOut' }}>{children}</motion.g>
  )
  const hills = (y: number, c: string, amp: number, seed: number) => {
    let d = `M-60 ${y}`
    for (let x = -60; x <= 480; x += 40) d += ` Q${x + 20} ${y - amp * (0.4 + (((seed * (x + 97)) >>> 3) % 60) / 100)} ${x + 40} ${y}`
    return <path d={`${d} L480 220 L-60 220 Z`} fill={c} />
  }
  const pines = (y: number, n: number, c: string, s: number) => Array.from({ length: n }).map((_, i) => { const x = -40 + i * (520 / n) + ((s * (i + 3)) % 17); const k = 0.7 + ((s >>> i) % 5) / 10; return <path key={i} d={`M${x} ${y} l${10 * k} ${-30 * k} l${10 * k} ${30 * k} z M${x + 4 * k} ${y - 14 * k} l${6 * k} ${-24 * k} l${6 * k} ${24 * k} z`} fill={c} /> })
  const kerb = (d: string) => <><path d={d} stroke="#ef4444" strokeWidth="7" fill="none" /><path d={d} stroke="#fff" strokeWidth="7" strokeDasharray="8 8" fill="none" /></>
  return (
    <svg viewBox="0 0 400 200" width={width} height={height} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Illustration: ${name}`} style={{ display: 'block' }}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[2]} /><stop offset="0.6" stopColor={sky[1]} /><stop offset="1" stopColor={sky[0]} /></linearGradient>
        <linearGradient id={`${id}-tar`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b4252" /><stop offset="1" stopColor="#1f2430" /></linearGradient>
        <linearGradient id={`${id}-grav`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b08a5a" /><stop offset="1" stopColor="#7a5a36" /></linearGradient>
        <radialGradient id={`${id}-sun`}><stop offset="0" stopColor="#fff7d6" /><stop offset="1" stopColor="#fff7d6" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="400" height="200" fill={`url(#${id}-sky)`} />
      <circle cx={80 + (h % 240)} cy={50} r={36} fill={`url(#${id}-sun)`} />
      {type === 'street' && <>
        {layer(20, hills(120, '#3b4a3f', 30, h))}
        {layer(40, <g>{Array.from({ length: 12 }).map((_, i) => { const x = i * 38 - 20, bh = 30 + ((h >>> i) % 40); return <g key={i}><rect x={x} y={140 - bh} width="32" height={bh} fill="#2b2f3d" /><path d={`M${x - 2} ${140 - bh} l18 -12 l18 12 z`} fill="#4a3f3a" />{Array.from({ length: 3 }).map((__, j) => <rect key={j} x={x + 5 + j * 9} y={148 - bh + 8} width="5" height="6" fill={(h >>> (i + j)) % 3 ? '#ffd27a' : '#1a1d27'} />)}</g> })}</g>)}
        {layer(70, <g><rect x="-60" y="140" width="520" height="8" fill="#6b6b6b" />{Array.from({ length: 14 }).map((_, i) => <g key={i}><rect x={i * 36} y="112" width="3" height="30" fill="#2a2f3c" /><circle cx={i * 36 + 1.5} cy="112" r="4" fill="#ffe08a" opacity="0.9" /></g>)}</g>)}
        <path d="M-10 200 Q160 150 200 150 Q260 150 410 200 Z" fill={`url(#${id}-tar)`} />
        <path d="M60 200 Q180 156 200 156 Q240 156 340 200" stroke="#f5f5f5" strokeWidth="2" strokeDasharray="10 10" fill="none" />
      </>}
      {type === 'club' && <>
        {layer(20, hills(125, '#4d7c4a', 34, h))}
        {layer(40, <g><rect x="40" y="108" width="120" height="22" fill="#cbd5e1" /><path d="M36 108 L164 108 L156 98 L44 98 Z" fill="#475569" />{Array.from({ length: 10 }).map((_, i) => <rect key={i} x={46 + i * 11} y="112" width="8" height="14" fill={['#ef4444', '#3b82f6', '#facc15', '#22c55e'][i % 4]} opacity="0.7" />)}</g>)}
        {layer(60, <g>{Array.from({ length: 22 }).map((_, i) => <circle key={i} cx={i * 22} cy="146" r="6" fill="#111" stroke="#333" />)}</g>)}
        <rect y="150" width="400" height="50" fill="#3f7d3a" />
        <path d="M-20 200 Q120 150 260 158 Q360 164 420 190 L420 200 Z" fill={`url(#${id}-tar)`} />
        {kerb('M-20 200 Q120 150 260 158')}
      </>}
      {type === 'kart' && <>
        {layer(20, hills(130, '#5b7f52', 20, h))}
        {layer(40, <g><rect x="250" y="112" width="90" height="26" fill="#e2e8f0" /><rect x="250" y="106" width="90" height="8" fill="#ef4444" />{Array.from({ length: 30 }).map((_, i) => <rect key={i} x={i * 14} y="136" width="1.5" height="16" fill="#94a3b8" />)}<rect y="136" width="420" height="1.5" fill="#94a3b8" /></g>)}
        <rect y="150" width="400" height="50" fill="#4c8a45" />
        <path d="M20 200 C40 160 120 156 180 170 C240 184 300 150 380 160 L400 200 Z" fill={`url(#${id}-tar)`} />
        {Array.from({ length: 9 }).map((_, i) => <g key={i}>{[0, 1, 2].map((j) => <ellipse key={j} cx={30 + i * 44} cy={168 - j * 5} rx="9" ry="3.5" fill={['#ef4444', '#f5f5f5', '#3b82f6', '#facc15'][(i + j) % 4]} stroke="#111" />)}</g>)}
      </>}
      {type === 'gp' && <>
        {layer(15, hills(118, '#55704f', 18, h))}
        {layer(35, <g><rect x="20" y="96" width="220" height="40" fill="#94a3b8" /><path d="M14 96 L246 96 L236 82 L24 82 Z" fill="#1e293b" />{Array.from({ length: 30 }).map((_, i) => <rect key={i} x={24 + i * 7} y="100" width="5" height="32" fill={['#ef4444', '#f8fafc', '#3b82f6', '#eab308'][(i * 7 + h) % 4]} opacity="0.55" />)}<rect x="270" y="110" width="140" height="26" fill="#e2e8f0" /><rect x="270" y="104" width="140" height="7" fill="#0ea5e9" /></g>)}
        {layer(55, <g><rect x="-20" y="118" width="460" height="6" fill="#e2e8f0" opacity="0.4" /><rect x="120" y="70" width="8" height="70" fill="#334155" /><rect x="300" y="70" width="8" height="70" fill="#334155" /><rect x="120" y="70" width="188" height="14" fill="#334155" /><rect x="140" y="73" width="150" height="8" fill="#f8fafc" opacity="0.6" /></g>)}
        <rect y="140" width="400" height="60" fill="#3f6f3a" />
        <rect y="150" width="400" height="40" fill={`url(#${id}-tar)`} />
        <rect y="150" width="400" height="3" fill="#f8fafc" /><rect y="187" width="400" height="3" fill="#f8fafc" />
        {Array.from({ length: 10 }).map((_, i) => <rect key={i} x={i * 40} y="168" width="20" height="2" fill="#f8fafc" opacity="0.6" />)}
      </>}
      {type === 'rally' && <>
        {layer(15, hills(110, '#2f4a3a', 40, h))}
        {layer(35, <g>{pines(138, 18, '#1f3a2b', h)}</g>)}
        {layer(60, <g>{pines(160, 12, '#173024', h >>> 3)}</g>)}
        <path d="M150 200 Q190 150 230 140 Q260 134 300 138 L320 140 Q270 150 250 200 Z" fill={`url(#${id}-grav)`} />
        {!reduce && fly && <motion.ellipse cx="230" cy="150" rx="40" ry="10" fill="#d6b88a" animate={{ opacity: [0.1, 0.45, 0.1], rx: [30, 55, 30] }} transition={{ repeat: Infinity, duration: 3 }} />}
        <path d="M120 186 L170 150" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4 3" /><path d="M300 186 L268 150" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4 3" />
      </>}
      {type === 'hillclimb' && <>
        {layer(10, <path d="M-40 140 L60 50 L120 110 L190 30 L270 120 L340 60 L440 140 Z" fill="#475569" />)}
        {layer(10, <path d="M170 50 L190 30 L210 52 L200 48 L190 58 L180 48 Z" fill="#f1f5f9" />)}
        {layer(30, hills(150, '#3f5f3a', 30, h))}
        <path d="M60 200 L150 170 Q180 162 160 156 L120 148 Q100 142 140 136 L260 120" stroke="#374151" strokeWidth="14" fill="none" strokeLinecap="round" />
        <path d="M60 200 L150 170 Q180 162 160 156 L120 148 Q100 142 140 136 L260 120" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="5 5" fill="none" />
        {layer(50, <g>{pines(196, 10, '#1f3a2b', h)}</g>)}
      </>}
      {type === 'rallycross' && <>
        {layer(20, hills(128, '#4b6b45', 24, h))}
        {layer(40, <g>{[60, 200, 340].map((x) => <g key={x}><rect x={x} y="60" width="4" height="80" fill="#334155" /><rect x={x - 10} y="56" width="24" height="8" fill="#f8fafc" />{!reduce && fly && <motion.rect x={x - 10} y="56" width="24" height="8" fill="#fef9c3" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 2 }} />}</g>)}</g>)}
        <rect y="148" width="400" height="52" fill="#4a7a40" />
        <path d="M-10 200 Q100 150 200 160 L200 200 Z" fill={`url(#${id}-tar)`} />
        <path d="M200 160 Q300 168 410 150 L410 200 L200 200 Z" fill={`url(#${id}-grav)`} />
        <path d="M230 168 Q250 150 270 168" fill="#8a6a40" />
      </>}
    </svg>
  )
}

/** Track picture: your installed AC preview (with the outline drawn over it) or illustrated art. */
export function TrackImage({ track, height = 120, fly = false, id, rounded = 12, label = true, children }: { track: PoolTrack; height?: number; fly?: boolean; id: string; rounded?: number; label?: boolean; children?: ReactNode }) {
  const reduce = useReducedMotion()
  const m = useTrackMedia(track)
  return (
    <div style={{ position: 'relative', height, borderRadius: rounded, overflow: 'hidden', background: '#0c0f17' }}>
      {m.preview ? (
        <motion.img src={imgUrl(m.preview)} alt={`${track.name} — your installed AC track preview`} initial={{ scale: 1.15, opacity: 0 }} animate={fly && !reduce ? { scale: [1.15, 1.02, 1.15], opacity: 1 } : { scale: 1.02, opacity: 1 }}
          transition={fly ? { repeat: Infinity, duration: 16, ease: 'easeInOut' } : { duration: 0.8 }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <TrackArt type={track.type} name={track.name} width="100%" height="100%" fly={fly} id={id} />
      )}
      {m.outline && (
        <motion.img src={imgUrl(m.outline)} alt="" aria-hidden initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: reduce ? 0 : 1.4, ease: 'easeOut', delay: 0.3 }}
          style={{ position: 'absolute', right: 8, bottom: 8, height: height * 0.55, filter: 'drop-shadow(0 0 6px rgba(0,0,0,0.9)) invert(1)', opacity: 0.9 }} />
      )}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(5,6,10,0.75))' }} />
      {label && <span className="chip" style={{ position: 'absolute', left: 8, top: 8, fontSize: 9.5, background: 'rgba(10,12,18,0.7)' }}>{m.preview ? 'Your AC track preview' : 'Illustration'}</span>}
      {children}
    </div>
  )
}
