// grok/apex-sim-coach-FIX: UI frame-rate sample, written to the main-process perf log.
import { api } from './api'

export function installPerfLog(): () => void {
  let frames = 0
  let last = performance.now()
  let raf = 0
  const tick = () => { frames++; raf = requestAnimationFrame(tick) }
  raf = requestAnimationFrame(tick)
  const timer = window.setInterval(() => {
    const now = performance.now()
    const dt = (now - last) / 1000
    const fps = dt > 0 ? Math.round(frames / dt) : 0
    frames = 0
    last = now
    try { api?.log?.write?.({ level: 'perf', where: 'ui', message: 'fps', extra: { fps, route: location.hash || document.title } }) } catch { /* optional */ }
  }, 10_000)
  return () => { cancelAnimationFrame(raf); clearInterval(timer) }
}
