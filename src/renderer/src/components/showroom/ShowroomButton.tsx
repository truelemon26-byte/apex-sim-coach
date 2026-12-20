import * as React from 'react'
import { createPortal } from 'react-dom'

export function ShowroomButton({selected}:{selected?:string|null}) {
  const [open, setOpen] = React.useState(false)
  const button = React.useRef<HTMLButtonElement>(null)
  const screen = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!open || !screen.current) return
    let canceled=false, dispose: undefined | (() => void)
    const host=screen.current, focusTarget=button.current
    const close = () => setOpen(false)
    const prevent = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const els = Array.from(host.querySelectorAll<HTMLElement>('button,select,input')).filter(el=>el.getClientRects().length && !el.hasAttribute('disabled'))
      if (!els.length) return
      if (event.shiftKey && (document.activeElement===els[0] || !els.includes(document.activeElement as HTMLElement))) { event.preventDefault(); els[els.length-1].focus() }
      else if (!event.shiftKey && document.activeElement===els[els.length-1]) { event.preventDefault(); els[0].focus() }
    }
    host.addEventListener('keydown',prevent)
    Promise.all([import('./viewer.js'),import('./careerAdapter')]).then(([{
mountShowroom},{
careerOptions}])=>{
      if (!canceled) dispose=mountShowroom(host,close,careerOptions(selected))
    }).catch(()=>{
      if (canceled) return
      const b=document.createElement('button');b.className='btn';b.textContent='Showroom unavailable — return to Garage';b.onclick=close;host.appendChild(b)
    })
    return ()=>{canceled=true;host.removeEventListener('keydown',prevent);dispose?.();focusTarget?.focus()}
  }, [open,selected])
  return <><button ref={button} type="button" className="btn primary" data-testid="open-apex-showroom" onClick={()=>setOpen(true)}>APEX · 3D Showroom</button>
    {open && createPortal(<div role="dialog" aria-modal="true" aria-label="APEX 3D Showroom" ref={screen} className="apx-studio-shell" style={{position:'fixed',inset:0,zIndex:2147483600,background:'#14191e'}}/>,document.body)}
  </>
}
