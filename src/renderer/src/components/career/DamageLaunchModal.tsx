// v1.5.34 pre-session damaged-car warning (Liam: "if i start a session with a damaged car i'm warned before launching ... would i
// like to repair"). Shown before Assetto Corsa launches: damage per zone, condition, the repair bill after sponsor cover and three
// choices. Reduced motion: no scale / slide, just the dialog.
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, Rocket, Wrench, X } from 'lucide-react'
import { useEffect } from 'react'
import { SEVERITY_COLOUR, fmtCr, type DamageChoice, type DamageLaunchInfo } from '@shared/career'
import { useDamagePrompt } from '../../lib/damagePrompt'
import { useApp } from '../../lib/store'
import { playSfxEvent } from '../../lib/voiceover'

export function DamageLaunchCard({ info, onChoose, reduce = false }: { info: DamageLaunchInfo; onChoose: (c: DamageChoice) => void; reduce?: boolean }) {
  const q = info.quote
  return (
    <motion.div initial={reduce ? false : { scale: 0.94, y: 16 }} animate={reduce ? undefined : { scale: 1, y: 0 }} exit={reduce ? undefined : { scale: 0.96, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      onClick={(e) => e.stopPropagation()} className="card" role="alertdialog" aria-modal="true" aria-labelledby="damage-launch-title" aria-describedby="damage-launch-body" data-testid="damage-launch-modal" style={{ width: 500, maxWidth: '92vw', padding: 24 }}>
      <div className="row spread"><div className="eyebrow" style={{ color: 'var(--amber, #ffb020)' }}><AlertTriangle size={12} /> Car damaged</div><button className="btn ghost sm" onClick={() => onChoose('cancel')} aria-label="Cancel"><X size={14} /></button></div>
      <h2 id="damage-launch-title" style={{ margin: '6px 0 6px', fontSize: 22 }}>Your {info.carName} is damaged</h2>
      <div id="damage-launch-body" className="dim" style={{ fontSize: 13, lineHeight: 1.55 }}>
        You are about to launch {info.session}. The car is at <b data-testid="damage-launch-condition">{info.conditionPct}% condition</b>, so it will be slower and less reliable until it is repaired. Would you like to repair it first?
      </div>
      <div data-testid="damage-launch-zones" style={{ display: 'grid', gap: 6, marginTop: 14 }}>
        {info.zones.map((z) => (
          <div key={z.zone} className="row spread" style={{ fontSize: 12.5 }}>
            <span>{z.label}</span>
            <span className="row" style={{ gap: 8 }}><span style={{ width: 120, height: 6, borderRadius: 3, background: 'var(--line)', overflow: 'hidden', display: 'inline-block' }}><span style={{ display: 'block', height: '100%', width: Math.min(100, z.pct) + '%', background: SEVERITY_COLOUR[z.severity] }} /></span><span className="mono" style={{ minWidth: 38, textAlign: 'right' }}>{z.pct}%</span></span>
          </div>
        ))}
      </div>
      <div className="kv" style={{ marginTop: 14 }}>
        <span>Repair bill</span><span className="mono">{fmtCr(q.total)}</span>
        {q.sponsorCovered > 0 && <><span>Sponsor cover ({q.sponsorPct}%)</span><span className="mono" style={{ color: 'var(--green)' }}>−{fmtCr(q.sponsorCovered)}</span></>}
        <span>You pay</span><span className="mono" style={{ fontWeight: 800 }} data-testid="damage-launch-cost">{fmtCr(info.cost)}</span>
        <span>Balance now</span><span className="mono">{fmtCr(info.credits)}</span>
      </div>
      {!info.affordable && <div className="chip red" data-testid="damage-launch-short" style={{ marginTop: 12 }}>Not enough credits to repair: you need {fmtCr(info.shortfall)} more.</div>}
      <div className="row" style={{ gap: 10, marginTop: 20, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <button className="btn" data-testid="damage-launch-cancel" onClick={() => onChoose('cancel')}>Cancel</button>
        <button className="btn" data-testid="damage-launch-damaged" onClick={() => onChoose('launch')}><Rocket size={13} /> Launch Damaged</button>
        <button className="btn primary" data-testid="damage-launch-repair" disabled={!info.affordable} title={info.affordable ? undefined : 'You need ' + fmtCr(info.shortfall) + ' more.'} onClick={() => onChoose('repair')}><Wrench size={13} /> Repair &amp; Launch · {fmtCr(info.cost)}</button>
      </div>
      <div className="dim" style={{ fontSize: 11, marginTop: 12 }}>Apex Credits are fictional career money — no real payments.</div>
    </motion.div>
  )
}

export function DamageLaunchModal() {
  const req = useDamagePrompt((s) => s.req)
  const appReduce = !!useApp((s) => s.settings?.reducedMotion)
  const reduce = !!useReducedMotion() || appReduce
  useEffect(() => {
    if (!req) return
    playSfxEvent('damage.warning') // v1.5.36 cockpit caution chime (silent until Liam's file is in the slot)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') req.answer('cancel') }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req])
  return (
    <AnimatePresence>
      {req && (
        <motion.div key="damage-launch" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0 }} onClick={() => req.answer('cancel')}
          style={{ position: 'fixed', inset: 0, zIndex: 95, background: 'rgba(5,6,10,0.72)', backdropFilter: 'blur(8px)', display: 'grid', placeItems: 'center' }}>
          <DamageLaunchCard info={req.info} onChoose={(c) => { if (c === 'repair') playSfxEvent('garage.repair'); req.answer(c) }} reduce={reduce} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
