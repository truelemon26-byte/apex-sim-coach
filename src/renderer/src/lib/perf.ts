// UI frame-rate sample. The animation frame loop stops while the window is hidden
// so a race does not keep the renderer awake beside Assetto Corsa.
import { api } from './api'

export function installPerfLog(): () => void {
  let frames = 0
  let last = performance.now()
  let raf = 0
  let running = false
  const tick = () => {
    if (document.hidden) { running = false; raf = 0; return }
    frames++
    raf = requestAnimationFrame(tick)
  }
  const start = () => {
    if (running || document.hidden) return
    running = true
    last = performance.now()
    frames = 0
    raf = requestAnimationFrame(tick)
  }
  const onVis = () => { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; running = false } else start() }
  start()
  document.addEventListener('visibilitychange', onVis)
  const timer = window.setInterval(() => {
    if (document.hidden) return
    const now = performance.now()
    const dt = (now - last) / 1000
    const fps = dt > 0 ? Math.round(frames / dt) : 0
    frames = 0
    last = now
    try { api?.log?.write?.({ level: 'perf', where: 'ui', message: 'fps', extra: { fps, route: location.hash || document.title } }) } catch { /* optional */ }
  }, 30_000)
  return () => { if (raf) cancelAnimationFrame(raf); clearInterval(timer); document.removeEventListener('visibilitychange', onVis) }
}
