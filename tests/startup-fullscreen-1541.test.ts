// v1.5.41: the cold-start intro plays full-screen (borderless, matching the dashboard's windowed fullscreen).
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { splashBounds } from '../src/main/splash'

const ROOT = join(__dirname, '..')
const src = (p: string) => readFileSync(join(ROOT, p), 'utf8')

describe('v1.5.41 full-screen startup intro', () => {
  it('splashBounds uses the full primary-display bounds (taskbar included), rounded to whole pixels', () => {
    expect(splashBounds({ x: 0, y: 0, width: 1920, height: 1080 })).toEqual({ x: 0, y: 0, width: 1920, height: 1080 })
    expect(splashBounds({ x: -2560, y: 0, width: 2560.4, height: 1440.6 })).toEqual({ x: -2560, y: 0, width: 2560, height: 1441 })
    expect(splashBounds({ x: 0, y: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0, width: 1, height: 1 })
  })
  it('the splash window is borderless full-screen on the primary display, like the dashboard (no OS/kiosk fullscreen)', () => {
    const s = src('src/main/splash.ts')
    expect(s).toContain('screen.getPrimaryDisplay().bounds')
    expect(s).not.toContain('getPrimaryDisplay().workArea')
    expect(s).not.toContain('splashSize')
    for (const k of ['frame: false', 'thickFrame: false', 'resizable: false', 'alwaysOnTop: true', "backgroundColor: '#000000'", 'fullscreenable: false', 'skipTaskbar: true']) expect(s).toContain(k)
    expect(s).toContain("win.setAlwaysOnTop(true, 'screen-saver')")
    expect(s).toContain('win.setBounds(splashBounds(screen.getPrimaryDisplay().bounds))')
    expect(s).toContain('if (win.isFullScreen()) win.setFullScreen(false)')
    expect(s).not.toContain('setKiosk')
    expect(s).not.toMatch(/fullscreen: true/)
    expect(s).toContain("screen.on('display-metrics-changed', onMetrics)")
    expect(s).toContain("screen.removeListener('display-metrics-changed', onMetrics)")
    // same recipe as the dashboard hand-off target, so the handover stays seamless
    const main = src('src/main/index.ts')
    const pin = main.slice(main.indexOf('function pinWindowed'), main.indexOf('function pinWindowed') + 500)
    expect(pin).toContain('.bounds')
    expect(pin).toContain("w.setAlwaysOnTop(true, 'screen-saver')")
  })
  it('the video and the reduced-motion still card fill the whole viewport on black, keeping the status line and skip hint', () => {
    const html = src('src/renderer/splash.html')
    expect(html).toMatch(/video \{ width: 100vw; height: 100vh; object-fit: contain; background: #000;/)
    expect(html).toMatch(/html, body \{[^}]*width: 100vw; height: 100vh; background: #000;/)
    expect(html).toMatch(/#card \{[^}]*width: 100vw; height: 100vh;[^}]*background: #000;/) 
    expect(html).toContain('Press Esc or click to skip')
    expect(html).toContain('id="status"')
    expect(html).not.toContain('object-fit: cover')
  })
  it('keeps the intro behaviour: Esc/Space/Enter/click skip, card mode, muted autoplay fallback', () => {
    const page = src('src/renderer/splash/splash.ts')
    for (const k of ["e.key === 'Escape'", "e.key === ' '", "e.key === 'Enter'", "window.addEventListener('click'", "mode === 'card'", 'video.muted = true']) expect(page).toContain(k)
    const main = src('src/main/index.ts')
    expect(main).toContain('if (startupHeld || splashAwaitingWindow) return;')
    expect(main).toContain('splashAwaitingWindow')
  })
})
