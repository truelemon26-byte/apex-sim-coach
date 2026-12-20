import * as React from 'react'
import { createPortal } from 'react-dom'

export function ShowroomButton() {
  const [open, setOpen] = React.useState(false)
  const [focusCar, setFocusCar] = React.useState<string | null>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const screen = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const openFor = (e: Event) => { const id = (e as CustomEvent).detail?.carId ?? (window as unknown as Record<string, unknown>).__apexShowroomCar; setFocusCar(typeof id === 'string' ? id : null); setOpen(true) }
    window.addEventListener('apex:open-showroom', openFor)
    const pending = (window as unknown as Record<string, unknown>).__apexShowroomCar
    if (typeof pending === 'string') { setFocusCar(pending); setOpen(true); delete (window as unknown as Record<string, unknown>).__apexShowroomCar }
    return () => window.removeEventListener('apex:open-showroom', openFor)
  }, [])
  React.useEffect(() => {
    if (!open || !screen.current) return
    let canceled=false, dispose: undefined | (() => void)
    const host=screen.current, focusTarget=button.current
    const close = () => { setOpen(false); setFocusCar(null) }
    const prevent = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const els = Array.from(host.querySelectorAll<HTMLElement>('button,select')).filter(el=>el.getClientRects().length && !el.hasAttribute('disabled'))
      if (!els.length) return
      if (event.shiftKey && (document.activeElement===els[0] || !els.includes(document.activeElement as HTMLElement))) { event.preventDefault(); els[els.length-1].focus() }
      else if (!event.shiftKey && document.activeElement===els[els.length-1]) { event.preventDefault(); els[0].focus() }
    }
    host.addEventListener('keydown',prevent)
    Promise.all([import('./viewer.js'),import('./careerAdapter')]).then(([{mountShowroom},{careerOptions}])=>{
      if (!canceled) dispose=mountShowroom(host,close,careerOptions(focusCar))
    }).catch(()=>{
      if (canceled) return
      const b=document.createElement('button');b.className='btn';b.textContent='Showroom unavailable — return to Garage';b.onclick=close;host.appendChild(b)
    })
    return ()=>{canceled=true;host.removeEventListener('keydown',prevent);dispose?.();focusTarget?.focus()}
  }, [open, focusCar])
  return <>
    <style>{SHOWROOM_CTA_CSS}</style>
    <button ref={button} type="button" className="apex-showroom-cta" data-testid="open-apex-showroom" data-motion="showroom-cta" onClick={()=>setOpen(true)}>
      <span className="apex-showroom-cta__aura" aria-hidden />
      <span className="apex-showroom-cta__sheen" aria-hidden />
      <span className="apex-showroom-cta__badge" aria-hidden />
      <span className="apex-showroom-cta__label">APEX · 3D Showroom</span>
    </button>
    {open && createPortal(<div role="dialog" aria-modal="true" aria-label="APEX 3D Showroom" ref={screen} className="apx-studio-shell" style={{position:'fixed',inset:0,zIndex:2147483600,background:'#14191e'}}/>,document.body)}
  </>
}

const SHOWROOM_CTA_CSS = `
.apex-showroom-cta {
  position: relative; isolation: isolate; display: flex; align-items: center; justify-content: center; gap: 16px;
  width: 100%; min-height: 96px; padding: 22px 28px 22px 22px; border-radius: 22px; cursor: pointer; color: #fff;
  border: 1px solid rgba(255,255,255,0.32);
  background:
    linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0.02)),
    linear-gradient(115deg, #240812 0%, #3a1020 46%, #4a220c 100%);
  font-family: var(--display, 'Barlow Condensed', sans-serif);
  box-shadow: 0 0 0 1px rgba(255,45,85,0.4), 0 18px 44px -18px rgba(0,0,0,0.9);
  animation: apex-showroom-pulse 2.6s ease-in-out infinite;
  transition: transform 0.18s ease, filter 0.18s ease;
  pointer-events: auto;
}
.apex-showroom-cta:hover { transform: translateY(-3px) scale(1.025); filter: brightness(1.08); }
.apex-showroom-cta:active { transform: translateY(1px) scale(0.985); filter: brightness(0.96); }
.apex-showroom-cta:focus-visible { outline: 2px solid #fff; outline-offset: 4px; }
.apex-showroom-cta__aura {
  position: absolute; inset: -3px; border-radius: 25px; pointer-events: none;
  border: 2px solid rgba(255,45,85,0.35);
  animation: apex-showroom-aura 2.6s ease-in-out infinite;
}
.apex-showroom-cta__sheen {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none; overflow: hidden;
}
.apex-showroom-cta__sheen::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(115deg, transparent 32%, rgba(255,255,255,0.5) 48%, rgba(255,255,255,0.08) 54%, transparent 70%);
  transform: translateX(-130%);
  animation: apex-showroom-sheen 3.4s ease-in-out infinite;
}
.apex-showroom-cta__badge {
  position: relative; z-index: 1; flex: none; width: 62px; height: 62px; border-radius: 16px;
  background: var(--grad, linear-gradient(120deg, #ff2d55 0%, #ff5a36 55%, #ff9a1a 100%));
  box-shadow: 0 10px 28px -10px rgba(255,45,85,0.95);
}
.apex-showroom-cta__badge::before {
  content: '3D'; position: absolute; inset: 0; display: grid; place-items: center;
  font-weight: 800; font-style: italic; font-size: 24px; letter-spacing: 0.06em;
}
.apex-showroom-cta__label {
  position: relative; z-index: 1;
  font-size: clamp(28px, 3.4vw, 42px); font-weight: 800; font-style: italic; letter-spacing: 0.045em;
  text-transform: uppercase; line-height: 0.95; text-shadow: 0 2px 18px rgba(0,0,0,0.5);
}
@keyframes apex-showroom-pulse {
  0%, 100% { box-shadow: 0 0 0 1px rgba(255,45,85,0.4), 0 18px 44px -18px rgba(0,0,0,0.9), 0 0 24px -8px rgba(255,45,85,0.55); }
  50% { box-shadow: 0 0 0 1px rgba(255,154,26,0.8), 0 20px 50px -16px rgba(0,0,0,0.9), 0 0 38px -2px rgba(255,90,54,0.9); }
}
@keyframes apex-showroom-aura {
  0%, 100% { border-color: rgba(255,45,85,0.28); box-shadow: 0 0 16px -4px rgba(255,45,85,0.35); }
  50% { border-color: rgba(255,154,26,0.9); box-shadow: 0 0 28px 1px rgba(255,122,26,0.55); }
}
@keyframes apex-showroom-sheen {
  0%, 55% { transform: translateX(-130%); }
  100% { transform: translateX(130%); }
}
@media (prefers-reduced-motion: reduce) {
  .apex-showroom-cta, .apex-showroom-cta__aura, .apex-showroom-cta__sheen::after { animation: none; transition: none; }
}
`
