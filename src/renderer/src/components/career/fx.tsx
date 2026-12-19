// Career effects (v1.4.2: motion and typography only — every picture is a real photo or a real AC
// preview, see photos.tsx / media.tsx): the unlock reveal (light rays, shine, particles, sound cue)
// applied to the real trophy/kit photo, race-weekend intro over the real track preview with grid
// lights, upgrade install progress, licence card issue. Everything checks reduced motion.
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { RARITY_LABEL, TROPHY_COLOUR, TROPHY_TIER_LABEL, UNLOCK_KIND_LABEL, type LicenceDef, type PoolTrack } from '@shared/career'
import { useCareer } from '../../lib/career'
import { playCue } from '../../lib/sfx'
import { playSfxEvent } from '../../lib/voiceover'
import { TrackPhoto } from './media'
import { UnlockVisual } from './photos'
import { useCalm } from '../../lib/motion'

// ───────────────────────────── particles, rays, shine

export function Sparkles({ n = 40, colours, spread = 420, duration = 1.8, seed = 1 }: { n?: number; colours: string[]; spread?: number; duration?: number; seed?: number }) {
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  const parts = useMemo(() => Array.from({ length: n }).map((_, i) => { const a = (i / n) * Math.PI * 2 + ((seed * 7 + i * 13) % 10) / 10; const r = spread * (0.35 + (((seed + i) * 37) % 65) / 100); return { x: Math.cos(a) * r, y: Math.sin(a) * r, s: 3 + ((i * 11) % 6), d: ((i * 17) % 30) / 100, star: i % 3 === 0 } }), [n, spread, seed])
  if (reduce) return null
  return (
    <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', pointerEvents: 'none' }}>
      {parts.map((p, i) => (
        <motion.span key={i} initial={{ x: 0, y: 0, opacity: 0, scale: 0 }} animate={{ x: p.x, y: p.y, opacity: [0, 1, 1, 0], scale: [0, 1.4, 1, 0.4], rotate: p.star ? 180 : 0 }} transition={{ duration, delay: p.d, ease: 'easeOut' }}
          style={{ position: 'absolute', width: p.s, height: p.s, marginLeft: -p.s / 2, marginTop: -p.s / 2, background: colours[i % colours.length], borderRadius: '50%', boxShadow: `0 0 8px ${colours[i % colours.length]}` }} />
      ))}
    </div>
  )
}
export function LightRays({ colour, size = 520 }: { colour: string; size?: number }) {
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  return (
    <motion.div aria-hidden animate={reduce ? undefined : { rotate: 360 }} transition={{ repeat: Infinity, duration: 22, ease: 'linear' }}
      style={{ position: 'absolute', left: '50%', top: '50%', width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, borderRadius: '50%', background: `repeating-conic-gradient(${colour}33 0 6deg, transparent 6deg 18deg)`, maskImage: 'radial-gradient(circle, #000 20%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle, #000 20%, transparent 70%)', pointerEvents: 'none' }} />
  )
}
export function Shine({ delay = 0.6, repeat = false }: { delay?: number; repeat?: boolean }) {
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  if (reduce) return null
  return <motion.div aria-hidden initial={{ x: '-120%' }} animate={{ x: '220%' }} transition={{ duration: 1.1, delay, ease: 'easeInOut', ...(repeat ? { repeat: Infinity, repeatDelay: 2.4 } : {}) }}
    style={{ position: 'absolute', top: 0, bottom: 0, width: '45%', background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.55), transparent)', mixBlendMode: 'overlay', pointerEvents: 'none' }} />
}

// ───────────────────────────── unlock reveal

/** Plays queued unlocks one after another: lights down, rays, item spins in, shine, sparkles, sound + voice. */
export function UnlockRevealLayer() {
  const { unlockQueue, celebration } = useCareer()
  // wait for any celebration (podium, purchase) to finish first
  const cur = celebration ? undefined : unlockQueue[0]
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  const next = () => useCareer.setState((s) => ({ unlockQueue: s.unlockQueue.slice(1) }))
  useEffect(() => {
    if (!cur) return
    playCue(cur.def.kind === 'trophy' ? (cur.def.tier === 'championship' ? 'championship' : 'trophy') : cur.def.kind === 'collectible' ? (cur.def.rarity === 'legendary' ? 'championship' : 'trophy') : 'unlock')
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
              {cur.def.kind === 'trophy' ? `${TROPHY_TIER_LABEL[cur.def.tier!]} trophy unlocked` : cur.def.kind === 'collectible' && cur.def.rarity ? `${RARITY_LABEL[cur.def.rarity]} collectible unlocked · Collectibles Room` : `${UNLOCK_KIND_LABEL[cur.def.kind]} unlocked`}
            </motion.div>
            <motion.div initial={{ rotateY: reduce ? 0 : 540, scale: 0.2, y: 40 }} animate={{ rotateY: 0, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 60, damping: 11, delay: 0.25 }}
              style={{ position: 'relative', margin: '18px auto', width: 'fit-content', padding: 20, overflow: 'hidden', borderRadius: 20 }}>
              <UnlockVisual def={cur.def} size={190} />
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
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  const [lights, setLights] = useState(0) // 0..5 on, 6 = out/go
  useEffect(() => {
    playSfxEvent('race.launch') // v1.5.36 engine-start stinger before AC launches (silent without Liam's file; quiet once AC runs)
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
        <TrackPhoto track={track} height={typeof window !== 'undefined' ? window.innerHeight : 800} fly rounded={0} label={false} />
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
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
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
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  const colour = ['#9aa3b5', '#35f29a', '#3b82f6', '#ffd23f', '#ffb020'][Math.min(4, l.grade)] ?? '#9aa3b5'
  return (
    <motion.div initial={anim && !reduce ? { rotateY: 180, scale: 0.6, y: 60 } : false} animate={{ rotateY: 0, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 70, damping: 12 }}
      style={{ position: 'relative', width: 340, height: 210, borderRadius: 16, padding: 18, overflow: 'hidden', background: `linear-gradient(135deg, #1b2030, #0e1119 60%), radial-gradient(circle at 80% 20%, ${colour}44, transparent 60%)`, border: `1.5px solid ${colour}`, boxShadow: `0 20px 50px rgba(0,0,0,0.5), 0 0 30px ${colour}33`, transformStyle: 'preserve-3d' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: `repeating-linear-gradient(115deg, transparent 0 18px, ${colour}0f 18px 19px)` }} />
      <div className="row spread"><span className="eyebrow" style={{ color: colour }}>Apex Motorsport · fictional</span><span className="chip" style={{ borderColor: colour, color: colour, fontWeight: 900 }}>Grade {l.grade}</span></div>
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
