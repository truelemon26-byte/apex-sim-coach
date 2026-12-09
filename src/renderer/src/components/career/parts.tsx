// Shared career UI bits: credit counter, purchase confirmation, celebration overlay, toasts, labels.
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Coins, Gamepad2, Sparkles, X, XCircle, Info } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fmtCr } from '@shared/career'
import { AnimatedNumber } from '../ui'
import { useCareer } from '../../lib/career'
import { DriverAvatar } from './art'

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
              <button className="btn" onClick={() => setReq(null)}>Cancel</button>
              <button className="btn primary" disabled={req.balance - req.price < 0} onClick={() => { const f = req.onConfirm; setReq(null); f() }}>{req.cta ?? 'Buy'} · {fmtCr(req.price)}</button>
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
  useEffect(() => { if (c) { const t = setTimeout(dismiss, c.kind === 'purchase' ? 2600 : 5200); return () => clearTimeout(t) } }, [c])
  const colours = ['#ff2d55', '#ffb020', '#35f29a', '#22d3ee', '#a78bfa', '#ffffff']
  return (
    <AnimatePresence>
      {c && (
        <motion.div key={c.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={dismiss}
          style={{ position: 'fixed', inset: 0, zIndex: 95, display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, rgba(10,12,20,0.75), rgba(5,6,10,0.92))', cursor: 'pointer' }}>
          {Array.from({ length: c.kind === 'purchase' ? 30 : 70 }).map((_, i) => (
            <motion.span key={i} initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: (Math.random() - 0.5) * 1200, y: (Math.random() - 0.3) * 900, opacity: 0, rotate: Math.random() * 720 }} transition={{ duration: 2.4 + Math.random(), ease: 'easeOut' }}
              style={{ position: 'absolute', left: '50%', top: '45%', width: 8, height: 14, borderRadius: 2, background: colours[i % colours.length] }} />
          ))}
          <motion.div initial={{ scale: 0.6, y: 40 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }} style={{ textAlign: 'center' }}>
            {(c.kind === 'podium' || c.kind === 'season' || c.kind === 'licence') && <div style={{ display: 'flex', justifyContent: 'center' }}><DriverAvatar avatar={st.avatar} size={200} pose="celebrate" id="cel" /></div>}
            {c.kind === 'purchase' || c.kind === 'garage' || c.kind === 'car' ? <motion.div animate={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 0.6 }}><Sparkles size={64} color="var(--amber)" /></motion.div> : null}
            <div className="eyebrow" style={{ marginTop: 10 }}>{c.kind === 'podium' ? 'Podium' : c.kind === 'result' ? 'Round result' : c.kind === 'season' ? 'Season complete' : c.kind === 'licence' ? 'Licence granted' : 'Purchased'}</div>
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
