// v1.5.36 Animation Pack: contract / sponsor reveal, car delivery bay reveal, licence promotion stamp, standings position
// jumps with delta badges, rival showdown face-off and the story chapter beat card. Every piece takes a "calm" flag
// (OS prefers-reduced-motion OR Settings → Reduce motion, via useCalm) and then renders a static, fully legible layout:
// no movement, no scale, no stagger. Sounds go through the SFX bus (vo.sfx / vo.sfxVolume, silent while AC runs).
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, type ReactNode } from 'react'
import { deltaBadge, myJump, type BeatView, type StandingsJumpRow } from '@shared/career'
import { useCalm } from '../../lib/motion'
import { playSfxEvent } from '../../lib/voiceover'

/** Hook: the caller's calm override (tests / previews) or the app-wide reduced-motion state. */
export function useCeremonyCalm(calm?: boolean) { const sys = useCalm(); return calm ?? sys }
/** Fire a sound once per mount (StrictMode-safe). */
function useOnce(fn: () => void) { const done = useRef(false); useEffect(() => { if (!done.current) { done.current = true; fn() } }, []) } // eslint-disable-line react-hooks/exhaustive-deps
/**
 * v1.5.38 audit: sounds tied to an event (a settled round, a challenge) play once per app session for that event, not
 * every time the tab showing it mounts. Before, opening the Hub replayed the position tick and the Rivals tab replayed the
 * rival alert on every visit.
 */
const playedKeys = new Set<string>()
export function claimSoundKey(key: string | undefined): boolean {
  if (!key) return true
  if (playedKeys.has(key)) return false
  playedKeys.add(key)
  return true
}
/** Test hook. */
export function _resetSoundKeys() { playedKeys.clear() }

// ───────────────────────────── sponsor reveal (shown with the contract)

export function SponsorReveal({ name, colour, tier, archetype, calm }: { name: string; colour: string; tier?: string; archetype?: string; calm?: boolean }) {
  const c = useCeremonyCalm(calm)
  return (
    <motion.div data-testid="sponsor-reveal" data-calm={c} initial={c ? false : { rotateY: 90, opacity: 0 }} animate={c ? undefined : { rotateY: 0, opacity: 1 }} transition={{ delay: 0.9, duration: 0.6, ease: 'easeOut' }}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '8px 14px', borderRadius: 10, border: '2px solid ' + colour, background: 'rgba(10,12,20,0.7)', marginTop: 8 }}>
      <span aria-hidden style={{ width: 28, height: 28, borderRadius: 7, background: colour, display: 'grid', placeItems: 'center', fontWeight: 900, color: '#0b0d12' }}>{name.slice(0, 1)}</span>
      <span style={{ textAlign: 'left' }}><b style={{ display: 'block', fontSize: 14 }}>{name}</b>{(tier || archetype) && <span className="dim" style={{ fontSize: 11 }}>{[tier, archetype].filter(Boolean).join(' · ')}</span>}</span>
    </motion.div>
  )
}

// ───────────────────────────── car delivery: the bay shutter rolls up on the new car

export function BayReveal({ title, children, calm }: { title: string; children?: ReactNode; calm?: boolean }) {
  const c = useCeremonyCalm(calm)
  return (
    <div data-testid="bay-reveal" data-calm={c} aria-label={'Delivered to your bay: ' + title} style={{ position: 'relative', width: 420, maxWidth: '86vw', height: 236, margin: '0 auto 10px', borderRadius: 12, overflow: 'hidden', background: 'linear-gradient(180deg, #11131a, #05060a)', border: '1px solid #2a2d38' }}>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div>
      {/* floor lights */}
      <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, background: 'repeating-linear-gradient(90deg, #ffb020 0 24px, transparent 24px 48px)', opacity: 0.8 }} />
      {!c && <motion.div aria-hidden data-testid="bay-shutter" initial={{ y: 0 }} animate={{ y: '-102%' }} transition={{ duration: 1.5, delay: 0.25, ease: [0.6, 0, 0.3, 1] }}
        style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(180deg, #3a3f4c 0 14px, #2b2f3a 14px 16px)', boxShadow: '0 16px 30px #000' }} />}
      {!c && <motion.div aria-hidden initial={{ x: '-120%' }} animate={{ x: '120%' }} transition={{ duration: 1.2, delay: 1.5 }} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(100deg, transparent 30%, rgba(255,255,255,0.18) 50%, transparent 70%)' }} />}
      <div style={{ position: 'absolute', left: 10, top: 8 }} className="chip">Bay delivery</div>
    </div>
  )
}

// ───────────────────────────── licence promotion stamp

export function LicenceStamp({ label, colour = '#35f29a', calm, sound = true }: { label: string; colour?: string; calm?: boolean; sound?: boolean }) {
  const c = useCeremonyCalm(calm)
  useOnce(() => { if (sound) playSfxEvent('licence.stamp') })
  return (
    <motion.div data-testid="licence-stamp" data-calm={c} role="img" aria-label={'Promoted: ' + label} initial={c ? false : { scale: 2.6, opacity: 0, rotate: -30 }} animate={c ? undefined : { scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 0.8, type: 'spring', stiffness: 320, damping: 16 }}
      style={{ display: 'inline-grid', placeItems: 'center', padding: '6px 16px', border: '4px double ' + colour, color: colour, borderRadius: 8, fontWeight: 900, letterSpacing: '0.18em', fontSize: 15, textTransform: 'uppercase', transform: c ? 'rotate(-12deg)' : undefined, margin: '6px auto' }}>
      Promoted · {label}
    </motion.div>
  )
}

// ───────────────────────────── standings position jumps

export function StandingsJump({ rows, limit = 8, calm, sound = true, soundKey }: { rows: StandingsJumpRow[]; limit?: number; calm?: boolean; sound?: boolean; /** play the tick once per key (e.g. the settled round id) */ soundKey?: string }) {
  const c = useCeremonyCalm(calm)
  useOnce(() => { if (!sound || !claimSoundKey(soundKey ? 'jump:' + soundKey : undefined)) return; const j = myJump(rows); if (j !== 'same') playSfxEvent(j === 'up' ? 'standings.up' : 'standings.down') })
  const me = rows.find((r) => r.me)
  const shown = rows.slice(0, limit)
  if (me && !shown.includes(me)) shown.push(me)
  return (
    <div data-testid="standings-jump" data-calm={c} style={{ display: 'grid', gap: 4 }}>
      {shown.map((r, i) => (
        <motion.div key={r.id} layout={!c} data-testid={'jump-' + r.id} initial={c ? false : { y: r.delta * 30, opacity: 0.4 }} animate={c ? undefined : { y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.05, type: 'spring', stiffness: 140, damping: 18 }}
          style={{ display: 'grid', gridTemplateColumns: '34px 1fr 64px 50px', alignItems: 'center', gap: 8, padding: '5px 8px', borderRadius: 8, background: r.me ? 'rgba(255,45,85,0.14)' : 'rgba(255,255,255,0.03)', border: r.me ? '1px solid var(--accent)' : '1px solid transparent' }}>
          <b className="mono">P{r.pos}</b>
          <span><span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: r.colour, marginRight: 6 }} />{r.name}</span>
          <span className="mono dim" style={{ textAlign: 'right' }}>{r.points} pts</span>
          <motion.span data-testid={'delta-' + r.id} aria-label={r.delta > 0 ? 'Up ' + r.delta : r.delta < 0 ? 'Down ' + -r.delta : 'No change'} initial={c ? false : { scale: 0 }} animate={c ? undefined : { scale: 1 }} transition={{ delay: 0.6 + i * 0.05 }}
            className={'chip ' + (r.delta > 0 ? 'green' : r.delta < 0 ? 'red' : '')} style={{ justifySelf: 'end', fontSize: 11 }}>{deltaBadge(r.delta)}</motion.span>
        </motion.div>
      ))}
    </div>
  )
}

// ───────────────────────────── rival showdown face-off

export interface FaceOffSide { name: string; colour: string; sub?: string }
export function RivalFaceOff({ me, rival, line, calm, sound = true, soundKey }: { me: FaceOffSide; rival: FaceOffSide & { won?: number; lost?: number; rivalry?: number }; line?: string; calm?: boolean; sound?: boolean; /** play the alert once per key (e.g. the challenge id) */ soundKey?: string }) {
  const c = useCeremonyCalm(calm)
  useOnce(() => { if (sound && claimSoundKey(soundKey ? 'rival:' + soundKey : undefined)) playSfxEvent('rival.showdown') })
  const side = (s: FaceOffSide, from: number) => (
    <motion.div initial={c ? false : { x: from, opacity: 0 }} animate={c ? undefined : { x: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}
      style={{ flex: 1, minWidth: 120, padding: 14, borderRadius: 12, background: 'linear-gradient(160deg, ' + s.colour + '33, rgba(10,12,20,0.8))', border: '1px solid ' + s.colour, textAlign: 'center' }}>
      <div style={{ fontWeight: 900, fontSize: 18 }}>{s.name}</div>{s.sub && <div className="dim" style={{ fontSize: 11.5 }}>{s.sub}</div>}
    </motion.div>
  )
  return (
    <div data-testid="rival-faceoff" data-calm={c} role="group" aria-label={'Face-off: ' + me.name + ' versus ' + rival.name} style={{ display: 'grid', gap: 8 }}>
      <div className="row" style={{ gap: 10, alignItems: 'stretch' }}>
        {side(me, -160)}
        <motion.div initial={c ? false : { scale: 3, opacity: 0 }} animate={c ? undefined : { scale: 1, opacity: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 300, damping: 14 }} style={{ alignSelf: 'center', fontWeight: 900, fontSize: 26, color: 'var(--accent)' }}>VS</motion.div>
        {side({ ...rival, sub: rival.sub ?? (rival.won != null ? 'Head-to-head ' + rival.won + '–' + (rival.lost ?? 0) + (rival.rivalry != null ? ' · rivalry ' + rival.rivalry + '/100' : '') : undefined) }, 160)}
      </div>
      {line && <div className="dim" style={{ fontSize: 12.5, fontStyle: 'italic', textAlign: 'center' }}>{line}</div>}
    </div>
  )
}

// ───────────────────────────── story chapter beat card

export function StoryBeatCard({ beat, actTitle, actColour = '#ff2d55', onClose, calm, children }: { beat: BeatView; actTitle: string; actColour?: string; onClose?: () => void; calm?: boolean; children?: ReactNode }) {
  const c = useCeremonyCalm(calm)
  const roman = ['I', 'II', 'III', 'IV', 'V'][beat.act - 1]
  return (
    <motion.div data-testid="story-beat-card" data-calm={c} role="dialog" aria-modal="true" aria-label={'Act ' + roman + ', chapter ' + beat.chapter + ': ' + beat.title}
      initial={c ? false : { opacity: 0, scale: 0.96 }} animate={c ? undefined : { opacity: 1, scale: 1 }} exit={c ? undefined : { opacity: 0 }} onClick={(e) => e.stopPropagation()}
      className="card" style={{ position: 'relative', width: 560, maxWidth: '92vw', padding: '28px 30px', overflow: 'hidden', borderColor: actColour }}>
      {!c && <motion.div aria-hidden initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, ease: 'easeOut' }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 4, background: actColour, transformOrigin: 'left' }} />}
      {c && <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 4, background: actColour }} />}
      <div className="eyebrow" style={{ color: actColour }}>Act {roman} · {actTitle} · Chapter {beat.chapter} of {beat.chapters}</div>
      <motion.h2 initial={c ? false : { opacity: 0, y: 10 }} animate={c ? undefined : { opacity: 1, y: 0 }} transition={{ delay: 0.25 }} style={{ margin: '6px 0 14px', fontSize: 30, fontWeight: 900, letterSpacing: '-0.02em' }}>{beat.title}</motion.h2>
      <motion.div initial={c ? false : { opacity: 0 }} animate={c ? undefined : { opacity: 1 }} transition={{ delay: 0.55 }} className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <div aria-hidden style={{ width: 44, height: 44, flex: '0 0 44px', borderRadius: '50%', background: beat.speaker.colour, display: 'grid', placeItems: 'center', fontWeight: 900, color: '#0b0d12' }}>{beat.speaker.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</div>
        <div><b>{beat.speaker.name}</b> <span className="dim" style={{ fontSize: 12 }}>· {beat.speaker.role}</span>
          <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.55, fontStyle: 'italic' }}>"{beat.line}"</p></div>
      </motion.div>
      {children}
      {onClose && <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}><button className="btn primary sm" data-testid="story-beat-continue" onClick={onClose}>Continue</button></div>}
    </motion.div>
  )
}

/** Fullscreen backdrop for a beat card (portal-free; the Career page mounts it once). */
export function BeatBackdrop({ open, onClose, calm, children }: { open: boolean; onClose: () => void; calm?: boolean; children: ReactNode }) {
  const c = useCeremonyCalm(calm)
  // v1.5.38 audit: the beat card is a modal dialog, so Escape closes it like Continue (keyboard users were stuck behind it)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <AnimatePresence>{open && (
      <motion.div key="beat" initial={c ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={c ? undefined : { opacity: 0 }} onClick={onClose}
        style={{ position: 'fixed', inset: 0, zIndex: 94, background: 'rgba(5,6,10,0.78)', backdropFilter: 'blur(6px)', display: 'grid', placeItems: 'center' }}>{children}</motion.div>
    )}</AnimatePresence>
  )
}
