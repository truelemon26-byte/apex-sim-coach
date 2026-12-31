// Career imagery (v1.4.2: real images only). Cars and tracks come only from the user's own AC /
// Content Manager content: a skin preview (preview.jpg / livery.png), the car's ui/preview when no
// skin has one, and content/tracks/<track>/ui[/<layout>]/preview.png (+ outline.png as an overlay),
// served by the main process through api.career.carMedia/trackMedia. ui/badge.png is never used. With
// nothing installed we show a neutral text tile — no illustrations, no drawn cars or tracks.
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'
import { cmInstallPlan, idForStage, type CareerCar, type CarLink, type PoolTrack, type Stage } from '@shared/career'
import { api } from '../../lib/api'
import { useCalm } from '../../lib/motion'
import { useApp } from '../../lib/store'

export const imgUrl = (p: string, stamp?: number) => `apeximg://img/?f=${encodeURIComponent(p)}${stamp ? `&t=${stamp}` : ''}`

/** AC folder for a career car: a scanner/manual link wins, else the stock mapping for the stage. */
export function acIdFor(car: CareerCar, link?: CarLink, stage: Stage = 'street'): string | null {
  if (link?.sim === 'ac') return link.carId
  const m = car.sims.find((s) => s.sim === 'ac' && s.ids.length)
  return m ? idForStage(m, stage) : null
}

const carCache = new Map<string, Promise<{ preview?: string; skins: { id: string; preview: string }[] }>>()
/** Drop cached previews so a car installed in Content Manager shows up on the next read. */
export function clearCarMediaCache() { carCache.clear(); trackCacheClear() }
function trackCacheClear() { trackCache.clear() }

let watchUntil = 0
let watchTimer: ReturnType<typeof setInterval> | null = null
let watchListening = false
function rescanCars() { clearCarMediaCache(); void useApp.getState().refreshCars(true) }
function onInstallFocus() { if (Date.now() <= watchUntil) rescanCars() }
function stopWatch() {
  if (watchTimer) clearInterval(watchTimer)
  watchTimer = null
  if (watchListening) { window.removeEventListener('focus', onInstallFocus); watchListening = false }
}
/** After the install button, rescan on focus and every 15s for three minutes. */
export function watchCarInstall() {
  watchUntil = Date.now() + 3 * 60 * 1000
  if (!watchListening) { window.addEventListener('focus', onInstallFocus); watchListening = true }
  if (!watchTimer) watchTimer = setInterval(() => { if (Date.now() > watchUntil) stopWatch(); else rescanCars() }, 15000)
  rescanCars()
}
export function useCarMedia(acId: string | null, skin?: string | null) {
  const [m, setM] = useState<{ preview?: string; previewStamp?: number; skins: { id: string; preview: string }[] }>({ skins: [] })
  const [tick, setTick] = useState(0)
  const carStamp = useApp((s) => s.carLibrary.cars.length)
  useEffect(() => {
    const onSkin = () => { clearCarMediaCache(); setTick((n) => n + 1) }
    window.addEventListener('apex:skin-updated', onSkin)
    return () => window.removeEventListener('apex:skin-updated', onSkin)
  }, [])
  useEffect(() => {
    if (!acId || !api?.career?.carMedia) { setM({ skins: [] }); return }
    const k = `${acId}|${skin ?? ''}|${tick}|${carStamp}`
    if (!carCache.has(k)) carCache.set(k, api.career.carMedia(acId, skin).catch(() => ({ skins: [] })))
    let live = true
    carCache.get(k)!.then((x) => live && setM(x))
    return () => { live = false }
  }, [acId, skin, tick, carStamp])
  return m
}
const trackCache = new Map<string, Promise<{ preview?: string; outline?: string }>>()
export function useTrackMedia(track: PoolTrack | null | undefined) {
  const [m, setM] = useState<{ preview?: string; outline?: string }>({})
  const stamp = useApp((s) => s.library.entries.length)
  useEffect(() => {
    if (!track || track.sim !== 'ac' || !track.folder || !api?.career?.trackMedia) { setM({}); return }
    const k = `${track.folder}|${track.layout ?? ''}|${stamp}`
    if (!trackCache.has(k)) trackCache.set(k, api.career.trackMedia(track.folder, track.layout).catch(() => ({})))
    let live = true
    trackCache.get(k)!.then((x) => live && setM(x))
    return () => { live = false }
  }, [track?.key, track?.folder, track?.layout, stamp])
  return m
}

/** Mouse parallax / tilt wrapper (a "turntable" feel for car cards). Off with reduced motion. */
export function Tilt({ children, max = 10, style }: { children: ReactNode; max?: number; style?: React.CSSProperties }) {
  const reduce = useCalm()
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

/** Neutral text tile used when a car/track has no installed preview image. */
function CmInstallButton({ car }: { car: CareerCar }) {
  const plan = cmInstallPlan(car)
  const [msg, setMsg] = useState<string | null>(null)
  if (plan.kind === 'explain') return <div className="dim" data-testid="cm-install-explain" style={{ fontSize: 11, marginTop: 6, lineHeight: 1.4 }}>{plan.text}</div>
  const label = plan.kind === 'install' ? 'Install in Content Manager' : plan.label
  const target = plan.kind === 'install' ? plan.uri : plan.url
  return (
    <div style={{ marginTop: 6 }}>
      <button type="button" className="btn sm" data-testid="cm-install" data-kind={plan.kind} onClick={async (e) => {
        e.stopPropagation()
        const ok = await api?.app?.openExternal?.(target)
        if (ok) { watchCarInstall(); setMsg(plan.kind === 'install' ? 'Content Manager is downloading this car.' : 'Opened the page. This picture updates once the car is installed.') }
        else setMsg('Could not open that link.')
      }}>{label}</button>
      {msg && <div className="dim" data-testid="cm-install-note" style={{ fontSize: 10, marginTop: 4 }}>{msg}</div>}
    </div>
  )
}

export function NoImageTile({ name, sub, url, height, width, compact = false, car }: { name: string; sub?: string; url?: string; height?: number | string; width?: number | string; compact?: boolean; car?: CareerCar }) {
  return (
    <div data-testid="no-image-tile" style={{ width: width ?? '100%', height: height ?? '100%', display: 'grid', placeItems: 'center', textAlign: 'center', padding: compact ? 8 : 16, borderRadius: 'inherit', background: 'linear-gradient(160deg, #161a24, #0b0d13)', border: '1px solid rgba(255,255,255,0.06)', boxSizing: 'border-box' }}>
      <div>
        <div style={{ fontWeight: 900, fontSize: compact ? 13 : 18, letterSpacing: '-0.01em' }}>{name}</div>
        <div className="dim" style={{ fontSize: compact ? 10 : 12, marginTop: 4 }}>{sub ?? 'Install in Content Manager to see preview'}</div>
        {car ? <CmInstallButton car={car} /> : url && <a href={url} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 6, fontSize: compact ? 10 : 12, color: 'var(--cyan)' }} onClick={(e) => e.stopPropagation()}>Get it on Assetto World ↗</a>}
      </div>
    </div>
  )
}

/** Car picture: the installed AC skin preview (studio light sweep + parallax), else a text tile. */
export function CarPhoto({ car, link, stage = 'street', skin, width = 300, height, label = true, modUrl }: { car: CareerCar; link?: CarLink; stage?: Stage; skin?: string | null; width?: number | string; height?: number; label?: boolean; modUrl?: string }) {
  const reduce = useCalm()
  const media = useCarMedia(acIdFor(car, link, stage), skin)
  const h = height ?? (typeof width === 'number' ? width * 0.56 : 200)
  return (
    <Tilt max={media.preview && !reduce ? 6 : 0}>
      <div data-testid="car-photo" data-reduced={reduce ? '1' : '0'} style={{ position: 'relative', width, height: h, overflow: 'hidden', borderRadius: 14, background: '#0c0f17' }}>
        {media.preview ? (
          <motion.img src={imgUrl(media.preview, media.previewStamp)} alt={`${car.name} — your installed AC skin preview`} initial={reduce ? false : { opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduce ? 0 : 0.6 }}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <NoImageTile name={car.name} url={modUrl ?? car.modUrl} compact={h < 140} car={car} />
        )}
        {media.preview && !reduce && <motion.div data-testid="car-photo-sweep" aria-hidden animate={{ x: ['-60%', '160%'] }} transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut', repeatDelay: 1.5 }}
          style={{ position: 'absolute', top: 0, bottom: 0, width: '35%', background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.10), transparent)', pointerEvents: 'none' }} />}
        {label && media.preview && <span className="chip" data-testid="car-photo-label" style={{ position: 'absolute', left: 8, top: 8, fontSize: 9.5, background: 'rgba(10,12,18,0.7)' }}>Your AC skin preview</span>}
      </div>
    </Tilt>
  )
}

/** Track picture: installed ui/preview.png with the outline.png drawn on, else a text tile. */
export function TrackPhoto({ track, height = 120, fly = false, rounded = 12, label = true, children }: { track: PoolTrack; height?: number; fly?: boolean; rounded?: number; label?: boolean; children?: ReactNode }) {
  const reduce = useCalm()
  const m = useTrackMedia(track)
  return (
    <div data-testid="track-photo" style={{ position: 'relative', height, borderRadius: rounded, overflow: 'hidden', background: '#0c0f17' }}>
      {m.preview ? (
        <motion.img src={imgUrl(m.preview)} alt={`${track.name} — your installed AC track preview`} initial={{ scale: 1.15, opacity: 0 }} animate={fly && !reduce ? { scale: [1.15, 1.02, 1.15], opacity: 1 } : { scale: 1.02, opacity: 1 }}
          transition={fly && !reduce ? { repeat: Infinity, duration: 16, ease: 'easeInOut' } : { duration: reduce ? 0 : 0.8 }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <NoImageTile name={track.name} sub={track.sim === 'ac' ? undefined : 'Assetto Corsa track needed for career'} compact={height < 140} />
      )}
      {m.outline && (
        <motion.img src={imgUrl(m.outline)} alt="" aria-hidden initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: reduce ? 0 : 1.4, ease: 'easeOut', delay: 0.3 }}
          style={{ position: 'absolute', left: '50%', bottom: 8, transform: 'translateX(-50%)', height: Math.min(height * 0.32, 120), maxWidth: '28%', objectFit: 'contain', filter: 'drop-shadow(0 0 6px rgba(0,0,0,0.9)) invert(1)', opacity: 0.8, pointerEvents: 'none', zIndex: 1 }} />
      )}
      {m.preview && <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(5,6,10,0.75))', pointerEvents: 'none' }} />}
      {label && m.preview && <span className="chip" style={{ position: 'absolute', left: 8, top: 8, fontSize: 9.5, background: 'rgba(10,12,18,0.7)' }}>Your AC track preview</span>}
      {children}
    </div>
  )
}
