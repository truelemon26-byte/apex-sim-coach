// Shared career UI bits: credit counter, purchase confirmation, celebration overlay, toasts, labels.
import { AnimatePresence, motion } from 'framer-motion'
import { useCalm } from '../../lib/motion'
import { CheckCircle2, Coins, Gamepad2, Sparkles, X, XCircle, Info } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LICENCES, PODIUM_TROPHIES, SPONSORS, SPONSOR_TIER_LABEL, SPONSOR_ARCHETYPE_LABEL, activeDoor, bundledTrophyUrl, fmtCr, isPodiumPlace, sponsorArchetype, sponsorTier, podiumTierCountFor, podiumCountBadge, type PodiumPlace } from '@shared/career'
import { TrophyViewer } from './TrophyViewer'
import { BayReveal, LicenceStamp, SponsorReveal } from './ceremonies'
import { CarPhoto } from './media'
import { celebrationSfx } from '../../lib/careerNarration'
import { playSfx } from '../../lib/voiceover'
import { useApp } from '../../lib/store'
import { LicenceCard } from './fx'
import { Fireworks, LicenceReveal } from './LicenceReveal'
import { AnimatedNumber } from '../ui'
import { useCareer } from '../../lib/career'
import { DriverPhoto, GarageDoorFace } from './photos'

export function Credits({ value, big }: { value: number; big?: boolean }) {
  const prev = useRef(value)
  const [delta, setDelta] = useState<number | null>(null)
  useEffect(() => { if (value !== prev.current) { setDelta(value - prev.current); prev.current = value; const t = setTimeout(() => setDelta(null), 1800); return () => clearTimeout(t) } }, [value])
  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 10 }} data-narrate={`${fmtCr(value)} available`}>
      <motion.div animate={delta ? { rotateY: [0, 360] } : {}} transition={{ duration: 0.8 }} style={{ width: big ? 46 : 30, height: big ? 46 : 30, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'radial-gradient(circle at 35% 30%, #ffe08a, #c9961a)', boxShadow: '0 0 24px rgba(255,200,60,0.4)' }}>
        <Coins size={big ? 24 : 16} color="#5b3b00" />
      </motion.div>
      <div>
        <div className="stat-label">Apex Credits</div>
        <div className="mono" style={{ fontSize: big ? 40 : 22, fontWeight: 900, lineHeight: 1.05 }}><AnimatedNumber value={value} format={(v) => Math.round(v).toLocaleString('en-GB')} /> <span style={{ fontSize: big ? 18 : 12, color: 'var(--amber)' }}>AC¢</span></div>
      </div>
      <AnimatePresence>
        {delta != null && (
          <motion.div initial={{ opacity: 0, y: 0 }} animate={{ opacity: 1, y: -26 }} exit={{ opacity: 0 }} className="mono"
            style={{ position: 'absolute', right: 0, top: 0, fontWeight: 800, fontSize: 14, color: delta > 0 ? 'var(--green)' : '#ff6f8a' }}>{delta > 0 ? '+' : ''}{delta.toLocaleString('en-GB')}</motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export interface ConfirmReq { title: string; detail?: ReactNode; price: number; balance: number; cta?: string; onConfirm: () => void }
export function useConfirm() {
  const [req, setReq] = useState<ConfirmReq | null>(null)
  const modal = (
    <AnimatePresence>
      {req && (
        <motion.div key="cf" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(5,6,10,0.7)', backdropFilter: 'blur(8px)', display: 'grid', placeItems: 'center' }} onClick={() => setReq(null)}>
          <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} onClick={(e) => e.stopPropagation()}
            className="card" style={{ width: 460, padding: 24 }} role="dialog" aria-label={req.title}>
            <div className="row spread"><div className="eyebrow">Confirm purchase</div><button className="btn ghost sm" onClick={() => setReq(null)} aria-label="Cancel"><X size={14} /></button></div>
            <h2 style={{ margin: '6px 0 10px', fontSize: 22 }}>{req.title}</h2>
            {req.detail && <div className="dim" style={{ fontSize: 13, lineHeight: 1.55 }}>{req.detail}</div>}
            <div className="kv" style={{ marginTop: 16 }}>
              <span>Price</span><span className="mono" style={{ fontWeight: 800 }}>{fmtCr(req.price)}</span>
              <span>Balance now</span><span className="mono">{fmtCr(req.balance)}</span>
              <span>After purchase</span><span className="mono" style={{ fontWeight: 800, color: req.balance - req.price < 0 ? '#ff6f8a' : 'var(--green)' }}>{fmtCr(req.balance - req.price)}</span>
            </div>
            <div className="row" style={{ gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => { playSfx('sfx.back'); setReq(null) }}>Cancel</button>
              <button className="btn primary" disabled={req.balance - req.price < 0} onClick={() => { const f = req.onConfirm; playSfx('sfx.confirm'); setReq(null); f() }}>{req.cta ?? 'Buy'} · {fmtCr(req.price)}</button>
            </div>
            <div className="dim" style={{ fontSize: 11, marginTop: 12 }}>Apex Credits are fictional career money — no real payments.</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
  return { ask: setReq, modal }
}

export function CelebrationLayer() {
  const { celebration: c, dismiss, st } = useCareer()
  const driverName = useApp((x) => x.profile.name)
  const reduce = useCalm()
  useEffect(() => {
    if (!c) return
    celebrationSfx(c) // v1.5.2 recorded effect (falls back to the synth cue)
    if ((window as unknown as { __apexHold?: boolean }).__apexHold) return
    const t = setTimeout(dismiss, c.kind === 'purchase' ? 2600 : 5600); return () => clearTimeout(t)
  }, [c])
  const colours = ['#ff2d55', '#ffb020', '#35f29a', '#22d3ee', '#a78bfa', '#ffffff']
  const lic = c?.licenceId ? LICENCES.find((l) => l.id === c.licenceId) : undefined
  const carDef = c?.kind === 'car' && c.carId ? useCareer.getState().cars().find((x) => x.id === c.carId) : undefined
  const confetti = useMemo(() => Array.from({ length: 70 }).map((_, i) => ({ x: (((i * 7919) % 1000) / 1000 - 0.5) * 1200, y: (((i * 104729) % 1000) / 1000 - 0.3) * 900, r: (i * 37) % 720, d: 2.4 + ((i * 13) % 10) / 10 })), [c?.title])
  return (
    <AnimatePresence>
      {c && (
        <motion.div key={c.title} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0 }} onClick={dismiss}
          style={{ position: 'fixed', inset: 0, zIndex: 95, display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, rgba(10,12,20,0.75), rgba(5,6,10,0.92))', cursor: 'pointer', overflow: 'hidden' }}>
          {!reduce && c.kind !== 'sponsor' && confetti.slice(0, c.kind === 'purchase' ? 30 : 70).map((p, i) => (
            <motion.span key={i} initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: p.x, y: p.y, opacity: 0, rotate: p.r }} transition={{ duration: p.d, ease: 'easeOut' }}
              style={{ position: 'absolute', left: '50%', top: '45%', width: 8, height: 14, borderRadius: 2, background: colours[i % colours.length] }} />
          ))}
          {c.kind === 'garage' && !reduce && (
            // roller door lifting to reveal the new garage
            // v1.5.34: in the garage door style the player picked (garageDoors.ts)
            <motion.div aria-hidden data-testid="celebration-door" data-door={activeDoor(st).id} initial={{ y: 0 }} animate={{ y: '-105%' }} transition={{ duration: 1.6, delay: 0.3, ease: [0.6, 0, 0.3, 1] }}
              style={{ position: 'absolute', inset: 0, zIndex: 2, background: activeDoor(st).face, boxShadow: '0 20px 40px #000' }}>
              <GarageDoorFace door={activeDoor(st)} />
            </motion.div>
          )}
          {/* v1.5.38 audit: the card itself no longer springs in (or the sparkle wobbles) under reduced motion */}
          <motion.div initial={reduce ? false : { scale: 0.6, y: 40 }} animate={reduce ? undefined : { scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }} style={{ textAlign: 'center', position: 'relative' }}>
            {c.kind === 'podium' && <div data-testid="podium-display" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 22 }}><Podium position={c.position ?? 1} />{isPodiumPlace(c.position ?? 1) && <PodiumTrophy place={(c.position ?? 1) as PodiumPlace} roundId={c.roundId} />}</div>}
            {c.kind === 'season' && <div style={{ display: 'flex', justifyContent: 'center' }}><DriverPhoto name={driverName || 'Driver'} photo={st.driverPhoto} size={170} /></div>}
            {c.kind === 'licence' && (lic ? <div style={{ position: 'relative' }}><Fireworks colour={['#9aa3b5', '#35f29a', '#3b82f6', '#ffd23f'][Math.min(3, lic.grade - 1)] ?? '#ffd23f'} /><LicenceReveal l={lic} /><div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}><LicenceCard l={lic} name={driverName || 'Driver'} number={st.avatar.number} issued={new Date().toISOString()} animate /></div></div> : <div style={{ display: 'flex', justifyContent: 'center' }}><DriverPhoto name={driverName || 'Driver'} photo={st.driverPhoto} size={170} /></div>)}
            {c.kind === 'licence' && lic && <div><LicenceStamp label={lic.name} calm={reduce} sound={false} /></div>}
            {c.kind === 'sponsor' && <Contract who={c.who ?? c.title} colour={c.colour ?? '#ffb020'} calm={reduce} />}
            {c.kind === 'sponsor' && (() => { const sp = SPONSORS.find((x) => x.name === (c.who ?? c.title)); return <SponsorReveal name={c.who ?? c.title} colour={c.colour ?? sp?.colour ?? '#ffb020'} tier={sp ? SPONSOR_TIER_LABEL[sponsorTier(sp)] : undefined} archetype={sp ? SPONSOR_ARCHETYPE_LABEL[sponsorArchetype(sp)] : undefined} calm={reduce} /> })()}
            {c.kind === 'car' && carDef ? <BayReveal title={carDef.name} calm={reduce}><CarPhoto car={carDef} width={400} height={224} label={false} /></BayReveal> : null}
            {c.kind === 'purchase' || c.kind === 'garage' || (c.kind === 'car' && !carDef) ? <motion.div animate={reduce ? undefined : { rotate: [0, -10, 10, 0] }} transition={{ duration: 0.6 }}><Sparkles size={64} color="var(--amber)" /></motion.div> : null}
            <div className="eyebrow" style={{ marginTop: 10 }}>{c.kind === 'podium' ? 'Podium' : c.kind === 'result' ? 'Round result' : c.kind === 'season' ? 'Season complete' : c.kind === 'licence' ? 'Licence issued' : c.kind === 'sponsor' ? 'Contract signed' : c.kind === 'garage' ? 'Keys collected' : 'Purchased'}</div>
            <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: '-0.02em' }}>{c.title}</div>
            {c.sub && <div className="dim" style={{ fontSize: 15 }}>{c.sub}</div>}
            {c.amount != null && c.amount > 0 && <div className="mono" style={{ fontSize: 30, fontWeight: 900, color: 'var(--green)', marginTop: 10 }}>+<AnimatedNumber value={c.amount} format={(v) => Math.round(v).toLocaleString('en-GB')} /> AC¢</div>}
            {c.fixture && <div className="chip amber" style={{ marginTop: 12 }}>Fixture data — not paid</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Podium: three steps rise, your driver photo (or initials) lands on your step, rivals shown by name only. */
function Podium({ position }: { position: number }) {
  const { st } = useCareer()
  const driverName = useApp((x) => x.profile.name) || 'Driver'
  const steps = [{ p: 2, h: 90 }, { p: 1, h: 130 }, { p: 3, h: 64 }]
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 6, height: 330, marginBottom: 6 }}>
      {steps.map((s, i) => (
        <div key={s.p} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <motion.div initial={{ y: -220, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 12, delay: 0.7 + i * 0.15 }}>
            {s.p === position ? <DriverPhoto name={driverName} photo={st.driverPhoto} size={120} /> : <div className="dim" style={{ fontWeight: 800, fontSize: 13, marginBottom: 8 }}>Rival</div>}
          </motion.div>
          <motion.div initial={{ height: 0 }} animate={{ height: s.h }} transition={{ duration: 0.6, delay: 0.1 + i * 0.12, ease: 'easeOut' }}
            style={{ width: 130, borderRadius: '8px 8px 0 0', background: s.p === 1 ? 'linear-gradient(180deg, #ffd23f, #b8860b)' : s.p === 2 ? 'linear-gradient(180deg, #e5e7eb, #9ca3af)' : 'linear-gradient(180deg, #e0a36a, #8b5a2b)', display: 'grid', placeItems: 'start center', paddingTop: 8, fontSize: 30, fontWeight: 900, color: '#12151e', overflow: 'hidden' }}>{s.p}</motion.div>
        </div>
      ))}
    </div>
  )
}

/** v1.5.42: Liam's full-detail podium trophy for your place, in 3D on its own plinth beside the steps (bundled, apexaward://).
 * TrophyViewer handles reduced motion (useCalm: no idle turn) and frees the model and renderer (disposeObject3D / disposeRenderer).
 * Dragging the trophy does not dismiss the celebration. */
function PodiumTrophy({ place, roundId }: { place: PodiumPlace; roundId?: string }) {
  const { st } = useCareer()
  // v1.5.43 (t571u): ×2, ×3, … when this place has been won more than once in this event tier (nothing for a first win)
  const tierCount = podiumTierCountFor(st, place, roundId)
  const badge = podiumCountBadge(tierCount.count)
  const t = PODIUM_TROPHIES[place]
  const reduce = useCalm()
  const col = place === 1 ? '#ffd23f' : place === 2 ? '#e5e7eb' : '#e0a36a'
  return (
    <motion.div data-testid="podium-trophy" data-place={place} data-model={bundledTrophyUrl(t.file)}
      onClick={(ev) => ev.stopPropagation()} onPointerDown={(ev) => ev.stopPropagation()}
      initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : 0.9 }}
      style={{ width: 210, height: 300, display: 'flex', flexDirection: 'column', borderRadius: 14, overflow: 'hidden', cursor: 'grab', border: `1px solid ${col}66`, background: `radial-gradient(ellipse at 50% 40%, ${col}2e 0%, rgba(12,16,24,0.9) 70%)`, boxShadow: `0 0 28px ${col}22` }}>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <TrophyViewer file={t.file} full={{ url: bundledTrophyUrl(t.file) }} earned still={t.still} name={t.name} reduce={reduce} view="hero" compact />
      </div>
      <div style={{ padding: '6px 8px 8px', fontSize: 12, fontWeight: 800, color: col, letterSpacing: '0.04em', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }} data-testid="podium-trophy-name"><span>{t.name}</span>{badge && <span data-testid="podium-trophy-count" title={tierCount.count + ' × ' + t.name + (tierCount.tier ? ' in ' + tierCount.tier : '')} style={{ padding: '0 7px', borderRadius: 999, border: '1px solid ' + col, background: col + '26', fontSize: 12, lineHeight: '18px', fontWeight: 900 }}>{badge}</span>}</div>
      {badge && tierCount.tier && <div data-testid="podium-trophy-tier" style={{ padding: '0 8px 7px', fontSize: 10.5, textAlign: 'center', color: 'rgba(255,255,255,0.7)' }}>{tierCount.tier}</div>}
    </motion.div>
  )
}

/** Contract sheet slides in, signature draws itself, stamp lands. */
function Contract({ who, colour, calm }: { who: string; colour: string; calm?: boolean }) {
  const { st } = useCareer()
  const driverName = useApp((x) => x.profile.name) || 'Driver'
  // v1.5.39 full audit: without a calm prop this used the OS setting only and ignored Settings → Reduce motion
  const appCalm = useCalm()
  const reduce = calm ?? appCalm
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 18, marginBottom: 8 }}>
      <DriverPhoto name={driverName} photo={st.driverPhoto} size={150} />
      <motion.div initial={{ x: 200, rotate: 12, opacity: 0 }} animate={{ x: 0, rotate: -3, opacity: 1 }} transition={{ type: 'spring', stiffness: 90, damping: 14 }}
        style={{ position: 'relative', width: 280, height: 230, borderRadius: 6, background: '#f6f1e4', color: '#2a2a2a', padding: 18, textAlign: 'left', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }}>
        <div style={{ fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: colour, fontWeight: 800 }}>Agreement</div>
        <div style={{ fontWeight: 900, fontSize: 16, marginTop: 4 }}>{who}</div>
        {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ height: 5, borderRadius: 2, background: '#d8d0bc', margin: '9px 0', width: `${90 - i * 9}%` }} />)}
        <motion.div aria-label={`Signed: ${driverName}`} initial={{ clipPath: reduce ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 1.4, delay: 0.6, ease: 'easeInOut' }}
          style={{ position: 'absolute', left: 18, bottom: 24, width: 200, borderBottom: '1px solid #999', fontFamily: '"Segoe Script", "Brush Script MT", cursive', fontSize: 26, color: '#1d3a8a', whiteSpace: 'nowrap', overflow: 'hidden' }}>{driverName}</motion.div>
        <motion.div initial={{ scale: reduce ? 1 : 3, opacity: 0 }} animate={{ scale: 1, opacity: 0.85 }} transition={{ delay: 2.1, type: 'spring', stiffness: 300, damping: 15 }}
          style={{ position: 'absolute', right: 14, top: 40, width: 70, height: 70, borderRadius: '50%', border: `3px solid ${colour}`, color: colour, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 11, transform: 'rotate(-14deg)' }}>SIGNED</motion.div>
      </motion.div>
    </div>
  )
}

export function CareerToast() {
  const { toast, setToast } = useCareer()
  useEffect(() => { if (toast) { const t = setTimeout(() => useCareer.setState({ toast: null }), 4200); return () => clearTimeout(t) } }, [toast])
  const Icon = toast?.tone === 'ok' ? CheckCircle2 : toast?.tone === 'err' ? XCircle : Info
  return (
    <AnimatePresence>
      {toast && (
        <motion.div key={toast.text} className="callout-toast" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} onClick={() => setToast('')} style={{ borderColor: toast.tone === 'err' ? 'rgba(255,45,85,0.5)' : toast.tone === 'ok' ? 'rgba(53,242,154,0.4)' : undefined }}>
          <div className="row" style={{ gap: 10 }}><Icon size={18} color={toast.tone === 'err' ? '#ff6f8a' : toast.tone === 'ok' ? 'var(--green)' : 'var(--cyan)'} /><span style={{ fontSize: 13 }}>{toast.text}</span></div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Labels whether an effect really changes something in the sim or only in the career layer. */
export function Effect({ real, children }: { real: boolean; children: ReactNode }) {
  return (
    <div className="row" style={{ gap: 8, alignItems: 'flex-start', fontSize: 12.5, lineHeight: 1.5 }}>
      <span className={`chip ${real ? 'green' : 'violet'}`} style={{ flex: 'none', fontSize: 10 }}>{real ? <><Gamepad2 size={11} /> In-sim</> : 'Career'}</span>
      <span>{children}</span>
    </div>
  )
}

export function FixtureBadge() { return <span className="chip amber" style={{ fontSize: 10 }}>Fixture data</span> }
