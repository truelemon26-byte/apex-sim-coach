// Career effects: trophy and unlockable art, silhouettes for locked items, the unlock reveal
// (light rays, shine, sparkle particles, sound cue), race-weekend intro with grid lights, upgrade
// install progress, licence card issue. Everything checks reduced motion.
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DEFAULT_AVATAR, LIVERIES, TROPHY_COLOUR, TROPHY_TIER_LABEL, UNLOCK_KIND_LABEL, wearById, type Avatar, type LicenceDef, type PoolTrack, type TrophyTier, type UnlockDef } from '@shared/career'
import { useCareer } from '../../lib/career'
import { playCue } from '../../lib/sfx'
import { CarArt, DriverAvatar } from './art'
import { TrackImage } from './media'

// ───────────────────────────── art

export function TrophyArt({ tier, size = 90, id }: { tier: TrophyTier; size?: number; id: string }) {
  const c = TROPHY_COLOUR[tier]
  const g = `${id}-g`
  const metal = <linearGradient id={g} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.9" /><stop offset="0.25" stopColor={c} /><stop offset="0.7" stopColor={c} /><stop offset="1" stopColor="#000" stopOpacity="0.5" /></linearGradient>
  const base = <><rect x="30" y="96" width="40" height="8" rx="2" fill="#3a2a1c" /><rect x="24" y="104" width="52" height="12" rx="2" fill="#24170f" /><rect x="34" y="107" width="32" height="5" rx="1" fill={c} opacity="0.8" /></>
  return (
    <svg viewBox="0 0 100 120" width={size} height={size * 1.2} aria-hidden style={{ overflow: 'visible' }}>
      <defs>{metal}</defs>
      {tier === 'special' ? (
        <>{base}<rect x="46" y="70" width="8" height="26" fill={`url(#${g})`} /><path d="M50 8 L60 32 L86 34 L66 51 L72 76 L50 62 L28 76 L34 51 L14 34 L40 32 Z" fill={`url(#${g})`} stroke="#fff" strokeOpacity="0.3" /><circle cx="50" cy="44" r="8" fill="#fff" opacity="0.35" /></>
      ) : tier === 'championship' ? (
        <>{base}<path d="M28 14 L72 14 Q74 52 54 62 L54 82 L64 92 L36 92 L46 82 L46 62 Q26 52 28 14 Z" fill={`url(#${g})`} /><path d="M28 20 Q8 22 12 38 Q16 50 32 50" stroke={c} strokeWidth="5" fill="none" /><path d="M72 20 Q92 22 88 38 Q84 50 68 50" stroke={c} strokeWidth="5" fill="none" />
          {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={20 - i * 1} cy={86 - i * 12} rx="3" ry="6" fill="#4ade80" transform={`rotate(-30 ${20 - i} ${86 - i * 12})`} />)}{[0, 1, 2, 3, 4].map((i) => <ellipse key={`r${i}`} cx={80 + i * 1} cy={86 - i * 12} rx="3" ry="6" fill="#4ade80" transform={`rotate(30 ${80 + i} ${86 - i * 12})`} />)}
          <rect x="30" y="10" width="40" height="6" rx="2" fill={c} /><path d="M40 24 L46 24 L44 50 L40 48 Z" fill="#fff" opacity="0.4" /></>
      ) : (
        <>{base}<path d={tier === 'bronze' ? 'M34 30 L66 30 Q66 60 52 66 L52 84 L60 92 L40 92 L48 84 L48 66 Q34 60 34 30 Z' : tier === 'silver' ? 'M32 24 L68 24 Q70 58 53 66 L53 84 L62 92 L38 92 L47 84 L47 66 Q30 58 32 24 Z' : 'M30 18 L70 18 Q72 56 54 64 L54 84 L64 92 L36 92 L46 84 L46 64 Q28 56 30 18 Z'} fill={`url(#${g})`} />
          <path d={tier === 'bronze' ? 'M34 36 Q22 38 26 50 Q30 56 38 54' : 'M32 30 Q18 32 22 46 Q26 54 36 52'} stroke={c} strokeWidth="4" fill="none" /><path d={tier === 'bronze' ? 'M66 36 Q78 38 74 50 Q70 56 62 54' : 'M68 30 Q82 32 78 46 Q74 54 64 52'} stroke={c} strokeWidth="4" fill="none" />
          <path d="M40 30 L45 30 L44 52 L40 50 Z" fill="#fff" opacity="0.4" /></>
      )}
    </svg>
  )
}

function Roundel({ colour, size, champion }: { colour: string; size: number; champion?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <circle cx="50" cy="50" r="46" fill="#12151e" stroke={colour} strokeWidth="6" /><circle cx="50" cy="50" r="34" fill={colour} opacity="0.9" />
      <path d="M30 62 L50 30 L70 62 Z" fill="#12151e" /><path d="M40 62 L50 46 L60 62 Z" fill={colour} />
      {champion && [...Array(8)].map((_, i) => <ellipse key={i} cx={50 + 40 * Math.cos((i / 8) * Math.PI + Math.PI)} cy={50 + 40 * Math.sin((i / 8) * Math.PI + Math.PI) * -1 + 0} rx="3" ry="6" fill="#4ade80" />)}
    </svg>
  )
}
function Helmet({ id, size }: { id: string; size: number }) {
  const w = wearById(id)
  const p = w?.primary ?? '#ccc', s = w?.secondary ?? '#888'
  return (
    <svg viewBox="0 0 100 90" width={size} height={size * 0.9} aria-hidden>
      <path d="M14 58 Q10 14 52 10 Q90 12 90 52 L90 66 Q90 76 80 76 L24 76 Q14 76 14 58 Z" fill={p} />
      {w?.design === 'stripe' && <rect x="46" y="10" width="10" height="66" fill={s} />}
      {w?.design === 'halo' && <path d="M14 58 Q10 14 52 10 Q90 12 90 52" stroke={s} strokeWidth="6" fill="none" />}
      {w?.design === 'chequer' && [...Array(5)].map((_, i) => <rect key={i} x={20 + i * 14} y={18 + (i % 2) * 8} width="8" height="8" fill={s} />)}
      {w?.design === 'flame' && <path d="M16 60 q10 -24 16 -8 q6 -22 14 -2 q8 -20 14 2 q8 -16 14 6 q6 -6 10 6 z" fill={s} />}
      <path d="M40 34 Q66 26 90 36 L90 54 Q66 60 40 52 Z" fill="#0b1020" /><path d="M48 38 Q62 34 76 36" stroke="#7dd3fc" strokeWidth="3" fill="none" opacity="0.8" />
    </svg>
  )
}
function DecorArt({ id, size }: { id: string; size: number }) {
  return (
    <svg viewBox="0 0 100 80" width={size} height={size * 0.8} aria-hidden>
      {id === 'dc-trophy-shelf' && <><rect x="8" y="56" width="84" height="6" fill="#7c5a3a" /><rect x="8" y="58" width="84" height="2" fill="#ffd23f" opacity="0.5" />{[22, 50, 78].map((x, i) => <path key={x} d={`M${x - 8} ${30 - i % 2 * 4} h16 q0 14 -6 17 v9 h-4 v-9 q-6 -3 -6 -17 z`} fill={['#cd7f32', '#ffd23f', '#c0c6d4'][i]} />)}</>}
      {id === 'dc-neon' && <><rect x="6" y="18" width="88" height="44" rx="6" fill="#12151e" /><text x="50" y="50" textAnchor="middle" fontSize="24" fontWeight="900" fill="none" stroke="#ff2d55" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 4px #ff2d55)' }}>APEX</text></>}
      {id === 'dc-tool-wall' && <><rect x="6" y="8" width="88" height="64" rx="3" fill="#475569" />{[...Array(24)].map((_, i) => <circle key={i} cx={14 + (i % 8) * 10} cy={16 + Math.floor(i / 8) * 20} r="1.2" fill="#1e293b" />)}<rect x="16" y="20" width="4" height="34" fill="#e2e8f0" /><rect x="12" y="18" width="12" height="6" fill="#ef4444" /><rect x="36" y="22" width="4" height="30" fill="#e2e8f0" /><circle cx="38" cy="22" r="6" fill="none" stroke="#e2e8f0" strokeWidth="3" /><rect x="56" y="24" width="26" height="12" rx="2" fill="#facc15" /><rect x="60" y="44" width="20" height="4" fill="#e2e8f0" /></>}
      {id === 'dc-chequer-floor' && [...Array(40)].map((_, i) => <rect key={i} x={(i % 10) * 10} y={20 + Math.floor(i / 10) * 14} width="10" height="14" fill={(i + Math.floor(i / 10)) % 2 ? '#f2f2f2' : '#12151e'} />)}
    </svg>
  )
}

/** Art for any unlockable. locked → silhouette. */
export function UnlockArt({ def, size = 90, locked = false, avatar = DEFAULT_AVATAR }: { def: UnlockDef; size?: number; locked?: boolean; avatar?: Avatar }) {
  let art: ReactNode
  if (def.kind === 'trophy') art = <TrophyArt tier={def.tier!} size={size * 0.8} id={`ua-${def.id}`} />
  else if (def.kind === 'livery') art = <CarArt body="hatch" livery={LIVERIES.find((l) => l.id === def.grants) ?? null} width={size * 1.5} id={`ua-${def.id}`} number={27} />
  else if (def.kind === 'helmet') art = <Helmet id={def.grants!} size={size} />
  else if (def.kind === 'racewear') { const w = wearById(def.grants!); art = <DriverAvatar avatar={{ ...avatar, ...(w ? { [w.slot]: w.id } : {}) }} size={size * 1.1} id={`ua-${def.id}`} /> }
  else if (def.kind === 'decor') art = <DecorArt id={def.id} size={size * 1.2} />
  else if (def.kind === 'badge') art = <Roundel colour={def.colour} size={size * 0.85} champion={def.id === 'bd-champion'} />
  else if (def.kind === 'title') art = <div style={{ padding: '10px 14px', borderRadius: 8, background: 'linear-gradient(135deg, #1f2430, #12151e)', border: `2px solid ${def.colour}`, fontWeight: 900, fontSize: size * 0.16, color: def.colour, whiteSpace: 'nowrap' }}>{def.name}</div>
  else art = <div style={{ width: size * 1.2, height: size * 0.8, borderRadius: 10, background: `linear-gradient(180deg, ${def.colour}55, #0a0c12)`, border: `2px solid ${def.colour}`, boxShadow: `0 0 20px ${def.colour}55 inset`, display: 'grid', placeItems: 'end center' }}><div style={{ width: '70%', height: 6, marginBottom: 8, background: def.colour, boxShadow: `0 0 12px ${def.colour}` }} /></div>
  return (
    <div style={{ position: 'relative', display: 'grid', placeItems: 'center', minHeight: size }}>
      <div style={locked ? { filter: 'brightness(0) saturate(0)', opacity: 0.55 } : undefined}>{art}</div>
      {locked && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: size * 0.32, fontWeight: 900, color: 'rgba(255,255,255,0.35)' }}>?</div>}
    </div>
  )
}

// ───────────────────────────── particles, rays, shine

export function Sparkles({ n = 40, colours, spread = 420, duration = 1.8, seed = 1 }: { n?: number; colours: string[]; spread?: number; duration?: number; seed?: number }) {
  const reduce = useReducedMotion()
  const parts = useMemo(() => Array.from({ length: n }).map((_, i) => { const a = (i / n) * Math.PI * 2 + ((seed * 7 + i * 13) % 10) / 10; const r = spread * (0.35 + (((seed + i) * 37) % 65) / 100); return { x: Math.cos(a) * r, y: Math.sin(a) * r, s: 3 + ((i * 11) % 6), d: ((i * 17) % 30) / 100, star: i % 3 === 0 } }), [n, spread, seed])
  if (reduce) return null
  return (
    <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', pointerEvents: 'none' }}>
      {parts.map((p, i) => (
        <motion.span key={i} initial={{ x: 0, y: 0, opacity: 0, scale: 0 }} animate={{ x: p.x, y: p.y, opacity: [0, 1, 1, 0], scale: [0, 1.4, 1, 0.4], rotate: p.star ? 180 : 0 }} transition={{ duration, delay: p.d, ease: 'easeOut' }}
          style={{ position: 'absolute', width: p.s, height: p.s, marginLeft: -p.s / 2, marginTop: -p.s / 2, background: colours[i % colours.length], borderRadius: p.star ? 1 : '50%', clipPath: p.star ? 'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)' : undefined, boxShadow: `0 0 8px ${colours[i % colours.length]}` }} />
      ))}
    </div>
  )
}
export function LightRays({ colour, size = 520 }: { colour: string; size?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div aria-hidden animate={reduce ? undefined : { rotate: 360 }} transition={{ repeat: Infinity, duration: 22, ease: 'linear' }}
      style={{ position: 'absolute', left: '50%', top: '50%', width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, borderRadius: '50%', background: `repeating-conic-gradient(${colour}33 0 6deg, transparent 6deg 18deg)`, maskImage: 'radial-gradient(circle, #000 20%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle, #000 20%, transparent 70%)', pointerEvents: 'none' }} />
  )
}
export function Shine({ delay = 0.6, repeat = false }: { delay?: number; repeat?: boolean }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  return <motion.div aria-hidden initial={{ x: '-120%' }} animate={{ x: '220%' }} transition={{ duration: 1.1, delay, ease: 'easeInOut', ...(repeat ? { repeat: Infinity, repeatDelay: 2.4 } : {}) }}
    style={{ position: 'absolute', top: 0, bottom: 0, width: '45%', background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.55), transparent)', mixBlendMode: 'overlay', pointerEvents: 'none' }} />
}

// ───────────────────────────── unlock reveal

/** Plays queued unlocks one after another: lights down, rays, item spins in, shine, sparkles, sound + voice. */
export function UnlockRevealLayer() {
  const { unlockQueue, st, celebration } = useCareer()
  // wait for any celebration (podium, purchase) to finish first
  const cur = celebration ? undefined : unlockQueue[0]
  const reduce = useReducedMotion()
  const next = () => useCareer.setState((s) => ({ unlockQueue: s.unlockQueue.slice(1) }))
  useEffect(() => {
    if (!cur) return
    playCue(cur.def.kind === 'trophy' ? (cur.def.tier === 'championship' ? 'championship' : 'trophy') : 'unlock')
    if ((window as unknown as { __apexHold?: boolean }).__apexHold) return
    const t = setTimeout(next, 5200); return () => clearTimeout(t)
  }, [cur?.def.id, cur?.preview])
  const colour = cur ? (cur.def.kind === 'trophy' ? TROPHY_COLOUR[cur.def.tier!] : cur.def.colour) : '#fff'
  return (
    <AnimatePresence>
      {cur && (
        <motion.div key={cur.def.id + (cur.preview ? 'p' : '')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={next} role="dialog" aria-label={`Unlocked: ${cur.def.name}`}
          style={{ position: 'fixed', inset: 0, zIndex: 97, display: 'grid', placeItems: 'center', background: 'radial-gradient(circle at 50% 45%, rgba(20,22,34,0.85), rgba(3,4,8,0.96))', cursor: 'pointer', overflow: 'hidden' }}>
          <LightRays colour={colour} size={760} />
          <motion.div initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1.2] }} transition={{ duration: reduce ? 0 : 0.9 }} aria-hidden
            style={{ position: 'absolute', left: '50%', top: '45%', width: 320, height: 320, marginLeft: -160, marginTop: -160, borderRadius: '50%', background: `radial-gradient(circle, ${colour}66, transparent 65%)` }} />
          <Sparkles n={60} colours={[colour, '#ffffff', '#ffe08a']} spread={380} seed={cur.def.id.length} />
          <div style={{ position: 'relative', textAlign: 'center' }}>
            <motion.div className="eyebrow" initial={{ opacity: 0, y: -10, letterSpacing: '0.6em' }} animate={{ opacity: 1, y: 0, letterSpacing: '0.24em' }} transition={{ delay: 0.15, duration: 0.6 }} style={{ color: colour }}>
              {cur.def.kind === 'trophy' ? `${TROPHY_TIER_LABEL[cur.def.tier!]} trophy unlocked` : `${UNLOCK_KIND_LABEL[cur.def.kind]} unlocked`}
            </motion.div>
            <motion.div initial={{ rotateY: reduce ? 0 : 540, scale: 0.2, y: 40 }} animate={{ rotateY: 0, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 60, damping: 11, delay: 0.25 }}
              style={{ position: 'relative', margin: '18px auto', width: 'fit-content', padding: 20, overflow: 'hidden', borderRadius: 20 }}>
              <UnlockArt def={cur.def} size={170} avatar={st.avatar} />
              <Shine delay={1.1} repeat />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} style={{ fontSize: 40, fontWeight: 900, letterSpacing: '-0.02em' }}>{cur.def.name}</motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="dim" style={{ fontSize: 15, marginTop: 4 }}>{cur.def.detail}</motion.div>
            {cur.preview && <div className="chip amber" style={{ marginTop: 14 }}>FIXTURE preview — animation only, nothing was earned</div>}
            {unlockQueue.length > 1 && <div className="dim" style={{ fontSize: 12, marginTop: 14 }}>{unlockQueue.length - 1} more · click to continue</div>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ───────────────────────────── race weekend intro: flyover + grid lights

/** Track flyover-style parallax, title card, then five red lights on, lights out, GO. */
export function RaceIntro({ track, title, sub, onDone }: { track: PoolTrack; title: string; sub: string; onDone: () => void }) {
  const reduce = useReducedMotion()
  const [lights, setLights] = useState(0) // 0..5 on, 6 = out/go
  useEffect(() => {
    if (reduce) { const t = setTimeout(onDone, 1200); return () => clearTimeout(t) }
    const hold = (window as unknown as { __apexHold?: boolean }).__apexHold
    const ts: ReturnType<typeof setTimeout>[] = []
    for (let i = 1; i <= 5; i++) ts.push(setTimeout(() => { setLights(i); playCue('light') }, 1600 + i * 700))
    ts.push(setTimeout(() => { setLights(6); playCue('go') }, 1600 + 5 * 700 + 900))
    if (!hold) ts.push(setTimeout(onDone, 1600 + 5 * 700 + 2200))
    return () => ts.forEach(clearTimeout)
  }, [])
  // portal to <body>: the page's transition transform would otherwise trap position:fixed
  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onDone} role="dialog" aria-label={`Race weekend intro: ${title}`}
      style={{ position: 'fixed', inset: 0, zIndex: 96, background: '#05060a', cursor: 'pointer', overflow: 'hidden' }}>
      <motion.div initial={{ scale: 1.5, y: -60 }} animate={{ scale: 1.05, y: 0 }} transition={{ duration: reduce ? 0 : 5, ease: 'easeOut' }} style={{ position: 'absolute', inset: 0 }}>
        <TrackImage track={track} height={typeof window !== 'undefined' ? window.innerHeight : 800} fly id="intro" rounded={0} label={false} />
      </motion.div>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,6,10,0.2), rgba(5,6,10,0.85))' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: '18%', textAlign: 'center' }}>
        <motion.div className="eyebrow" initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}>{sub}</motion.div>
        <motion.div initial={{ opacity: 0, scale: 1.4, filter: 'blur(10px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ delay: 0.5, duration: 0.8 }} style={{ fontSize: 64, fontWeight: 900, letterSpacing: '-0.03em', textShadow: '0 6px 30px #000' }}>{title}</motion.div>
      </div>
      <div style={{ position: 'absolute', left: '50%', top: '58%', transform: 'translateX(-50%)', display: 'flex', gap: 18, padding: '16px 22px', borderRadius: 14, background: '#0b0d12', border: '2px solid #222' }} aria-label={lights === 6 ? 'Lights out' : `${lights} of 5 lights on`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} style={{ display: 'grid', gap: 8 }}>
            {[0, 1].map((r) => <motion.div key={r} animate={{ background: lights >= i && lights < 6 ? '#ff1f3d' : '#2a1015', boxShadow: lights >= i && lights < 6 ? '0 0 28px #ff1f3d' : '0 0 0 transparent' }} transition={{ duration: 0.08 }} style={{ width: 38, height: 38, borderRadius: '50%' }} />)}
          </div>
        ))}
      </div>
      <AnimatePresence>{lights === 6 && <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', left: 0, right: 0, top: '76%', textAlign: 'center', fontSize: 56, fontWeight: 900, color: 'var(--green)', textShadow: '0 0 30px rgba(53,242,154,0.7)' }}>LIGHTS OUT — GO!</motion.div>}</AnimatePresence>
      <div className="dim" style={{ position: 'absolute', bottom: 16, width: '100%', textAlign: 'center', fontSize: 12 }}>Click to skip</div>
    </motion.div>,
    document.body
  )
}

// ───────────────────────────── upgrade install progress

const INSTALL_STEPS = ['Car on the lift', 'Removing old parts', 'Fitting new parts', 'Torque check', 'Dyno run']
export function InstallProgress({ label, onDone }: { label: string; onDone: () => void }) {
  const reduce = useReducedMotion()
  const total = reduce ? 300 : 2800
  const [p, setP] = useState(0)
  useEffect(() => {
    playCue('install')
    const t0 = performance.now(); let raf = 0
    const tick = () => {
      const hold = (window as unknown as { __apexHoldAt?: number }).__apexHoldAt // screenshot-only freeze
      const v = Math.min(1, (performance.now() - t0) / total)
      setP(hold != null ? Math.min(v, hold) : v)
      if (v < 1 || hold != null) raf = requestAnimationFrame(tick); else onDone()
    }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [])
  const step = Math.min(INSTALL_STEPS.length - 1, Math.floor(p * INSTALL_STEPS.length))
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card" style={{ padding: 16, position: 'relative', overflow: 'hidden' }} role="progressbar" aria-valuenow={Math.round(p * 100)} aria-label={label}>
      <div className="row spread"><b>{label}</b><span className="mono">{Math.round(p * 100)}%</span></div>
      <div style={{ height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.08)', marginTop: 10, overflow: 'hidden' }}>
        <div style={{ width: `${p * 100}%`, height: '100%', background: 'repeating-linear-gradient(45deg, var(--amber) 0 10px, #ff8a1a 10px 20px)', backgroundSize: '28px 28px', animation: reduce ? undefined : 'apexStripes 0.6s linear infinite', transition: 'width 0.1s' }} />
      </div>
      <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>{INSTALL_STEPS.map((s, i) => <span key={s} className={`chip ${i < step ? 'green' : i === step ? 'amber' : ''}`} style={{ fontSize: 10 }}>{i < step ? '✓ ' : ''}{s}</span>)}</div>
      {!reduce && <motion.div aria-hidden animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }} style={{ position: 'absolute', right: 14, bottom: 12, width: 22, height: 22, borderRadius: '50%', border: '3px dashed var(--amber)' }} />}
    </motion.div>
  )
}

// ───────────────────────────── licence card

export function LicenceCard({ l, name, number, issued, animate: anim = false }: { l: LicenceDef; name: string; number: number; issued?: string; animate?: boolean }) {
  const reduce = useReducedMotion()
  const colour = ['#9aa3b5', '#35f29a', '#3b82f6', '#ffd23f', '#ffb020'][Math.min(4, l.grade)] ?? '#9aa3b5'
  return (
    <motion.div initial={anim && !reduce ? { rotateY: 180, scale: 0.6, y: 60 } : false} animate={{ rotateY: 0, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 70, damping: 12 }}
      style={{ position: 'relative', width: 340, height: 210, borderRadius: 16, padding: 18, overflow: 'hidden', background: `linear-gradient(135deg, #1b2030, #0e1119 60%), radial-gradient(circle at 80% 20%, ${colour}44, transparent 60%)`, border: `1.5px solid ${colour}`, boxShadow: `0 20px 50px rgba(0,0,0,0.5), 0 0 30px ${colour}33`, transformStyle: 'preserve-3d' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: `repeating-linear-gradient(115deg, transparent 0 18px, ${colour}0f 18px 19px)` }} />
      <div className="row spread"><span className="eyebrow" style={{ color: colour }}>Apex Motorsport · fictional</span><Roundel colour={colour} size={34} /></div>
      <div style={{ fontSize: 20, fontWeight: 900, marginTop: 8 }}>{l.name}</div>
      <div className="dim" style={{ fontSize: 12 }}>Grade {l.grade} · {l.path} · event tier {l.eventTier}</div>
      <div className="row" style={{ gap: 14, marginTop: 18, alignItems: 'flex-end' }}>
        <div style={{ width: 54, height: 64, borderRadius: 8, background: '#0b0d12', border: '1px solid #333', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 20 }}>#{number}</div>
        <div style={{ fontSize: 12 }}><div className="dim">Holder</div><b>{name}</b><div className="dim" style={{ marginTop: 4 }}>Issued</div><span className="mono">{issued ? new Date(issued).toLocaleDateString('en-GB') : '—'}</span></div>
      </div>
      {anim && <Shine delay={0.9} />}
      {/* holographic seal */}
      <motion.div aria-hidden animate={reduce ? undefined : { rotate: 360 }} transition={{ repeat: Infinity, duration: 8, ease: 'linear' }} style={{ position: 'absolute', right: 18, bottom: 18, width: 46, height: 46, borderRadius: '50%', background: 'conic-gradient(#ff2d55, #ffb020, #35f29a, #22d3ee, #a78bfa, #ff2d55)', opacity: 0.55, mixBlendMode: 'screen' }} />
    </motion.div>
  )
}
