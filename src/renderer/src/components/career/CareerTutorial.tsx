// Career tutorial: an animated, interactive guided tour. Spotlights the real UI element for each step, with a Framer Motion
// coach-mark beside it (Next / Back / Skip). Steps open the career page they talk about; the Money step also moves on when
// the highlighted card is clicked. Auto-starts once on the first visit to a started career; the outcome (completed or skipped)
// is saved in settings.careerTutorial. Esc or Skip always exits; a missing target falls back to a centred card.
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, GraduationCap, X } from 'lucide-react'
import { create } from 'zustand'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'
import { useCalm } from '../../lib/motion'
import type { CareerTab } from '../../pages/career/ctx'
import { TUTORIAL_STEPS, clampStep, placeCallout, shouldAutoStart, type Rect, type TutorialOutcome } from './tutorialSteps'

interface TourState { active: boolean; step: number; ran: boolean; start: (step?: number) => void; stop: () => void; setStep: (i: number) => void }
export const useTutorial = create<TourState>((set) => ({
  active: false, step: 0, ran: false,
  start: (step = 0) => set({ active: true, ran: true, step: clampStep(step) }),
  stop: () => set({ active: false }),
  setStep: (i) => set({ step: clampStep(i) })
}))

const careerTab = (t: CareerTab) => (window as unknown as { __apexCareerTab?: (t: CareerTab) => void }).__apexCareerTab?.(t)

function findTarget(selectors: string[]): HTMLElement | null {
  for (const s of selectors) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(s))) {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) return el
    }
  }
  return null
}

const PAD = 8
const CARD_W = 380

export function CareerTutorial() {
  const { active, step, ran, start, stop, setStep } = useTutorial()
  const route = useApp((s) => s.route)
  const go = useApp((s) => s.go)
  const settings = useApp((s) => s.settings)
  const saveSettings = useApp((s) => s.saveSettings)
  const ready = useApp((s) => s.ready)
  const onboarding = useApp((s) => s.onboarding)
  const cst = useCareer((s) => s.st)
  const cloaded = useCareer((s) => s.loaded)
  const calm = useCalm()
  const def = TUTORIAL_STEPS[step]
  const [rect, setRect] = useState<Rect | null>(null)
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight })
  const card = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(260)
  const returnTab = useRef<CareerTab | null>(null)

  // auto-start once, on the first visit to a career that has begun
  const careerReady = cloaded && cst.started && !!cst.garage
  useEffect(() => {
    if (!ready || onboarding || active) return
    if (shouldAutoStart({ route, careerReady, settings, alreadyRan: ran })) { const t = setTimeout(() => start(0), 900); return () => clearTimeout(t) }
  }, [ready, onboarding, route, careerReady, settings?.careerTutorial, ran, active])

  const finish = useCallback((outcome: TutorialOutcome) => {
    stop()
    try { localStorage.setItem('apex.tutorialDone', '1') } catch {}
    const s = useApp.getState()
    if (s.settings?.careerTutorial !== outcome) s.saveSettings({ ...s.settings, careerTutorial: outcome }).catch(() => {})
    // back to where the tour started
    if (returnTab.current) { if (useApp.getState().route !== 'career') useApp.getState().go('career'); const t = returnTab.current; setTimeout(() => careerTab(t), 60) }
    returnTab.current = null
  }, [stop])

  // remember the tab the user was on when the tour began
  useEffect(() => {
    if (!active) return
    const cur = document.querySelector<HTMLElement>('.career-tab[style*="accent"]')?.dataset.tab as CareerTab | undefined
    returnTab.current = cur ?? 'hub'
  }, [active])

  // each step opens its own page
  useEffect(() => {
    if (!active) return
    if (route !== def.route) go(def.route)
    if (def.route === 'career' && def.tab) {
      // the Career page may still be mounting (coming back from Legends), so keep asking until the tab is actually showing
      const t = def.tab; let tries = 0
      const id = setInterval(() => {
        const btn = document.querySelector<HTMLElement>(`.career-tab[data-tab="${t}"]`)
        if ((btn && btn.style.borderColor.includes('accent')) || ++tries > 25) { clearInterval(id); return }
        careerTab(t)
      }, 120)
      return () => clearInterval(id)
    }
  }, [active, step, def, route])

  // follow the target (page transitions, scrolling, resizing)
  useLayoutEffect(() => {
    if (!active) return
    let raf = 0, scrolledFor = ''
    const tick = () => {
      const onRightRoute = useApp.getState().route === def.route
      const el = onRightRoute ? findTarget(def.targets) : null
      if (el) {
        const key = `${step}:${def.id}`
        if (scrolledFor !== key) { scrolledFor = key; const r0 = el.getBoundingClientRect(); if (r0.top < 60 || r0.bottom > window.innerHeight - 20) el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }) }
        const r = el.getBoundingClientRect()
        setRect((p) => (p && Math.abs(p.left - r.left) < 0.5 && Math.abs(p.top - r.top) < 0.5 && Math.abs(p.width - r.width) < 0.5 && Math.abs(p.height - r.height) < 0.5 ? p : { left: r.left, top: r.top, width: r.width, height: r.height }))
      } else setRect(null)
      setVp((p) => (p.w === window.innerWidth && p.h === window.innerHeight ? p : { w: window.innerWidth, h: window.innerHeight }))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, step, def, calm])

  useLayoutEffect(() => { if (card.current) setCardH(card.current.getBoundingClientRect().height) })

  const last = step === TUTORIAL_STEPS.length - 1
  const next = useCallback(() => { if (step >= TUTORIAL_STEPS.length - 1) finish('completed'); else setStep(step + 1) }, [step, finish, setStep])

  // keyboard: Esc exits, arrows move
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish('skipped') }
      else if (e.key === 'ArrowRight') { e.preventDefault(); next() }
      else if (e.key === 'ArrowLeft' && step > 0) { e.preventDefault(); setStep(step - 1) }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [active, finish, next, step, setStep])

  // interactive step: clicking the spotlighted element moves on
  useEffect(() => {
    if (!active || !def.clickTargetAdvances) return
    const onClick = (e: MouseEvent) => {
      const el = findTarget(def.targets)
      if (el && e.target instanceof Node && el.contains(e.target)) setTimeout(next, 150)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [active, def, next])

  useEffect(() => { if (active) card.current?.focus({ preventScroll: true }) }, [active, step])

  const hole = rect ? { left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 } : null
  const cw = Math.min(CARD_W, vp.w - 32)
  const pos = placeCallout(hole, vp.w, vp.h, cw, cardH)
  const dim = 'rgba(3,4,8,0.72)'
  const spring = calm ? { duration: 0 } : { type: 'spring' as const, stiffness: 260, damping: 30 }

  return createPortal(
    <AnimatePresence>
      {active && (
        <motion.div key="tour" data-testid="career-tutorial" data-step={def.id} data-target={hole ? 'found' : 'missing'} data-reduced={calm ? '1' : '0'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: calm ? 0 : 0.25 }}
          style={{ position: 'fixed', inset: 0, zIndex: 90, pointerEvents: 'none' }}>
          {/* dimming: four panels around the hole so the spotlighted element stays clickable; one full sheet when centred */}
          {hole ? (
            <>
              <div style={{ position: 'fixed', left: 0, right: 0, top: 0, height: Math.max(0, hole.top), background: dim, pointerEvents: 'auto' }} />
              <div style={{ position: 'fixed', left: 0, right: 0, top: hole.top + hole.height, bottom: 0, background: dim, pointerEvents: 'auto' }} />
              <div style={{ position: 'fixed', left: 0, width: Math.max(0, hole.left), top: hole.top, height: hole.height, background: dim, pointerEvents: 'auto' }} />
              <div style={{ position: 'fixed', left: hole.left + hole.width, right: 0, top: hole.top, height: hole.height, background: dim, pointerEvents: 'auto' }} />
              <motion.div aria-hidden data-testid="tutorial-spotlight" initial={false} animate={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height }} transition={spring}
                style={{ position: 'fixed', borderRadius: 16, border: '2px solid var(--accent, #ff2d55)', boxShadow: '0 0 0 2px rgba(255,45,85,0.35), 0 0 28px rgba(255,45,85,0.55)', pointerEvents: 'none' }}>
                {!calm && <motion.div animate={{ opacity: [0.15, 0.6, 0.15], scale: [1, 1.015, 1] }} transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }} style={{ position: 'absolute', inset: -6, borderRadius: 20, border: '2px solid #ff6f8a' }} />}
              </motion.div>
            </>
          ) : (
            <div style={{ position: 'fixed', inset: 0, background: dim, pointerEvents: 'auto' }} />
          )}

          <motion.div ref={card} role="dialog" aria-modal="false" aria-labelledby="tour-title" tabIndex={-1} data-testid="tutorial-card" data-side={pos.side}
            initial={calm ? false : { opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1, left: pos.left, top: pos.top }} transition={calm ? { duration: 0 } : { left: spring, top: spring, duration: 0.25 }}
            style={{ position: 'fixed', width: cw, pointerEvents: 'auto', outline: 'none', borderRadius: 16, padding: '16px 18px 14px', color: '#f4f5f8', background: 'linear-gradient(160deg, rgba(28,20,26,0.98), rgba(10,11,18,0.98))', border: '1px solid rgba(255,45,85,0.55)', boxShadow: '0 18px 50px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04)' }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={def.id} initial={calm ? false : { opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={calm ? undefined : { opacity: 0, x: -14 }} transition={{ duration: calm ? 0 : 0.22 }}>
                <div className="row spread" style={{ alignItems: 'center' }}>
                  <div className="eyebrow row" style={{ gap: 6 }}><GraduationCap size={13} /> Career tutorial · {step + 1} / {TUTORIAL_STEPS.length}</div>
                  <button className="btn ghost sm" data-testid="tutorial-close" aria-label="Close tutorial" title="Close (Esc)" onClick={() => finish('skipped')} style={{ padding: '2px 6px' }}><X size={14} /></button>
                </div>
                <h3 id="tour-title" style={{ margin: '6px 0 8px', fontSize: 19, letterSpacing: '-0.01em' }}>{def.title}</h3>
                {def.body.map((b, i) => <p key={i} style={{ margin: '0 0 8px', fontSize: 13, lineHeight: 1.55, color: 'rgba(244,245,248,0.86)' }}>{b}</p>)}
                {def.action && hole && <div className="chip amber" data-testid="tutorial-action" style={{ fontSize: 11.5, marginBottom: 6 }}>{def.action}</div>}
              </motion.div>
            </AnimatePresence>
            <div aria-hidden style={{ display: 'flex', gap: 5, margin: '6px 0 10px' }}>
              {TUTORIAL_STEPS.map((s, i) => <motion.span key={s.id} initial={false} animate={{ width: i === step ? 22 : 7, backgroundColor: i <= step ? '#ff2d55' : 'rgba(255,255,255,0.18)' }} transition={{ duration: calm ? 0 : 0.25 }} style={{ height: 7, borderRadius: 4 }} />)}
            </div>
            <div className="row spread">
              <button className="btn ghost sm" data-testid="tutorial-skip" onClick={() => finish('skipped')}>Skip</button>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn sm" data-testid="tutorial-back" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft size={13} /> Back</button>
                <button className="btn sm primary" data-testid="tutorial-next" onClick={next}>{last ? <><Check size={13} /> Done</> : <>Next <ArrowRight size={13} /></>}</button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

/** Always-available replay button for the Career header. */
export function TutorialButton() {
  const start = useTutorial((s) => s.start)
  const active = useTutorial((s) => s.active)
  return <button className="btn sm" data-testid="career-tutorial-button" title="Replay the career tutorial" aria-label="Tutorial" disabled={active} onClick={() => start(0)}><GraduationCap size={14} /> Tutorial</button>
}
