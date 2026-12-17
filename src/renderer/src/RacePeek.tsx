// v1.5.2 the light window shown when "Show Apex Coach" is clicked mid-race. Nothing heavy is loaded (no Career, 3D or narration code).
import { useEffect, useState } from 'react'
import { fmtElapsed } from '@shared/trayMode'
import { api } from './lib/api'

export function RacePeek() {
  const [info, setInfo] = useState<{ label: string; kind: string; startedAt: number; jump?: { phase: 'held' | 'clear'; message: string } | null } | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    let live = true
    const load = () => api.tray.peekInfo().then((i) => { if (live) setInfo(i) }).catch(() => {})
    load(); const t = setInterval(() => { setNow(Date.now()); load() }, 1000)
    return () => { live = false; clearInterval(t) }
  }, [])
  return (
    <main style={{ height: '100vh', display: 'grid', placeItems: 'center', background: '#06070b', color: '#e8eaf0', fontFamily: 'Inter, system-ui, sans-serif' }} data-testid="race-peek">
      <div style={{ maxWidth: 520, padding: 28, textAlign: 'center' }}>
        <div style={{ fontFamily: '"Barlow Condensed", Inter, sans-serif', fontWeight: 800, fontSize: 30, letterSpacing: 1, textTransform: 'uppercase' }}>Race in progress</div>
        <div style={{ marginTop: 6, color: '#ff4d6a', fontWeight: 700 }}>{info ? info.label : 'Assetto Corsa'}{info ? ` · ${fmtElapsed(now - info.startedAt)}` : ''}</div>
        {info?.jump && <div data-testid="jump-start" style={{ marginTop: 16, padding: '10px 14px', borderRadius: 10, background: info.jump.phase === 'clear' ? '#14301c' : '#3a2410', color: info.jump.phase === 'clear' ? '#8ee0a4' : '#ffc46b', fontWeight: 800, letterSpacing: 0.4 }}>{info.jump.message}</div>}
        <p style={{ marginTop: 14, lineHeight: 1.5, color: '#aab0bf', fontSize: 14 }}>Apex Coach is resting in the system tray to leave memory for the sim. Lap recording carries on as normal. This window closes back to the tray, and the full app reopens on your results as soon as the race finishes.</p>
        <button className="btn" style={{ marginTop: 18, padding: '8px 18px', cursor: 'pointer' }} onClick={() => { api.tray.closePeek() }} data-testid="race-peek-close">Close to tray</button>
      </div>
    </main>
  )
}
