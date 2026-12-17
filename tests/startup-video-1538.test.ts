// v1.5.38: cold-start intro video (splash window, background start-up, coordinated hand-off to windowed fullscreen).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { INTRO_DURATION_MS, INTRO_URL, READY_TIMEOUT_MS, VIDEO_FALLBACK_MS, StartupCoordinator, introMode, parseRange, type Timers } from '../src/shared/startup'
import { _resetStartupGate, installStartupGate, markStartupRevealed, onStartupRevealed, startupRevealed } from '../src/renderer/src/lib/startupGate'

const ROOT = join(__dirname, '..')
const src = (p: string) => readFileSync(join(ROOT, p), 'utf8')

/** Manual clock for the coordinator's safety timers. */
function fakeTimers() {
  let now = 0
  const list: { at: number; fn: () => void; id: number }[] = []
  let next = 1
  const timers: Timers = { set: (fn, ms) => { const id = next++; list.push({ at: now + ms, fn, id }); return id }, clear: (h) => { const i = list.findIndex((t) => t.id === h); if (i >= 0) list.splice(i, 1) } }
  const advance = (ms: number) => { now += ms; for (const t of [...list].sort((a, b) => a.at - b.at)) if (t.at <= now && list.includes(t)) { list.splice(list.indexOf(t), 1); t.fn() } }
  return { timers, advance, pending: () => list.length }
}

describe('v1.5.38 startup coordinator', () => {
  it('waits for BOTH the video to end and the app to be ready (either order), and reveals once', () => {
    for (const order of ['video-first', 'ready-first'] as const) {
      const t = fakeTimers(); const onReveal = vi.fn()
      const c = new StartupCoordinator({ onReveal, timers: t.timers })
      expect(c.phase).toBe('playing')
      if (order === 'video-first') { c.videoEnded('ended'); expect(c.phase).toBe('waiting-ready'); expect(onReveal).not.toHaveBeenCalled(); c.appReady() }
      else { c.appReady(); expect(onReveal).not.toHaveBeenCalled(); expect(c.phase).toBe('playing'); c.videoEnded('ended') }
      expect(onReveal).toHaveBeenCalledTimes(1); expect(onReveal).toHaveBeenCalledWith('video+ready')
      c.appReady(); c.videoEnded('skip'); t.advance(READY_TIMEOUT_MS * 2)
      expect(onReveal).toHaveBeenCalledTimes(1)
      expect(c.revealed).toBe(true); expect(t.pending()).toBe(0)
    }
  })
  it('a skip ends the intro at once: immediate reveal when ready, otherwise as soon as ready', () => {
    const t = fakeTimers(); const onReveal = vi.fn()
    const c = new StartupCoordinator({ onReveal, timers: t.timers })
    c.appReady(); t.advance(2000); c.videoEnded('skip')
    expect(onReveal).toHaveBeenCalledWith('video+ready'); expect(c.videoEnd).toBe('skip')
    const t2 = fakeTimers(); const r2 = vi.fn(); const phases: string[] = []
    const c2 = new StartupCoordinator({ onReveal: r2, onPhase: (p) => phases.push(p), timers: t2.timers })
    c2.videoEnded('skip'); expect(r2).not.toHaveBeenCalled(); expect(phases).toEqual(['waiting-ready'])
    c2.appReady(); expect(r2).toHaveBeenCalledTimes(1); expect(phases).toEqual(['waiting-ready', 'revealed'])
  })
  it('a video that errors or never reports "ended" can never hang start-up', () => {
    const t = fakeTimers(); const onReveal = vi.fn()
    const c = new StartupCoordinator({ onReveal, timers: t.timers })
    c.appReady(); t.advance(VIDEO_FALLBACK_MS - 1); expect(onReveal).not.toHaveBeenCalled()
    t.advance(1); expect(c.videoEnd).toBe('fallback'); expect(onReveal).toHaveBeenCalledWith('video+ready')
    expect(VIDEO_FALLBACK_MS).toBeGreaterThan(INTRO_DURATION_MS)
    const e = new StartupCoordinator({ onReveal: vi.fn(), timers: fakeTimers().timers }); e.videoEnded('error'); expect(e.phase).toBe('waiting-ready')
  })
  it('the ready safety timeout reveals the dashboard even if the app never reports ready', () => {
    const t = fakeTimers(); const onReveal = vi.fn()
    const c = new StartupCoordinator({ onReveal, timers: t.timers })
    c.videoEnded('ended'); t.advance(READY_TIMEOUT_MS - 1); expect(onReveal).not.toHaveBeenCalled()
    t.advance(1); expect(onReveal).toHaveBeenCalledWith('ready-timeout'); expect(c.reason).toBe('ready-timeout')
    const t2 = fakeTimers(); const r2 = vi.fn()
    new StartupCoordinator({ onReveal: r2, timers: t2.timers }); t2.advance(READY_TIMEOUT_MS + 1)
    expect(r2).toHaveBeenCalledTimes(1)
  })
  it('the reduce-motion launch card needs no video: it reveals as soon as the app is ready', () => {
    const onReveal = vi.fn()
    const c = new StartupCoordinator({ onReveal, timers: fakeTimers().timers, mode: 'card' })
    expect(c.phase).toBe('waiting-ready'); c.appReady(); expect(onReveal).toHaveBeenCalledWith('video+ready')
  })
})

describe('v1.5.38 when the intro plays', () => {
  it('cold start only: never on a tray reopen, the peek window, or screenshot/harness runs', () => {
    expect(introMode({ coldStart: true, settings: {} })).toBe('video')
    expect(introMode({ coldStart: true, settings: null })).toBe('video')
    expect(introMode({ coldStart: false })).toBe('none')
    expect(introMode({ coldStart: true, reopen: true })).toBe('none')
    expect(introMode({ coldStart: true, peek: true })).toBe('none')
    for (const k of ['APEX_NO_INTRO', 'APEX_SCREENSHOT', 'APEX_TRAY_HARNESS']) expect(introMode({ coldStart: true, env: { [k]: '1' } })).toBe('none')
  })
  it('respects Settings → General "Play startup intro video" (default on) and Reduce motion', () => {
    expect(introMode({ coldStart: true, settings: { startupIntro: false } })).toBe('none')
    expect(introMode({ coldStart: true, settings: { startupIntro: true } })).toBe('video')
    expect(introMode({ coldStart: true, settings: { reducedMotion: true } })).toBe('card')
    expect(introMode({ coldStart: true, settings: { reducedMotion: true, startupIntro: false } })).toBe('none')
    const page = src('src/renderer/src/pages/Settings.tsx')
    expect(page).toContain('label="Play startup intro video"')
    expect(page).toContain('settings.startupIntro !== false')
    expect(src('src/shared/types.ts')).toContain('startupIntro?: boolean')
  })
  it('the main process only opens the splash from the cold-start path; tray reopens recreate the window without it', () => {
    const main = src('src/main/index.ts')
    expect(main).toMatch(/introMode\(\{ coldStart: true, settings: early, env: process\.env, osReducedMotion \}\)/) // audit: OS reduced motion too
    expect(main).toContain("createWindow: (o) => createWindow({ ...o, reopen: !o.peek })")
    expect(main).not.toMatch(/createWindow\(\{[^}]*reopen[^}]*holdForIntro/)
    expect(main).toContain('await createWindow({ holdForIntro: startupHeld })')
    expect(main).toContain("if (o.holdForIntro && startupHeld) return; w.show(); pin()")
    expect(main).toContain('if (startupHeld || splashAwaitingWindow) return;') // window-all-closed while only the splash exists
  })
})

describe('v1.5.38 hand-off to the dashboard', () => {
  it('reveals the dashboard in windowed fullscreen (show + pinWindowed, not kiosk fullscreen), focused, then closes the splash', () => {
    const main = src('src/main/index.ts')
    const reveal = main.slice(main.indexOf('function revealWindowed'), main.indexOf('function revealWindowed') + 400)
    expect(reveal).toContain('w.show()')
    expect(reveal).toContain('pinWindowed(w)')
    expect(reveal).toContain('w.focus()')
    expect(reveal).not.toContain('setKiosk')
    const pin = main.slice(main.indexOf('function pinWindowed'), main.indexOf('function pinWindowed') + 500)
    expect(pin).toContain('if (w.isFullScreen()) w.setFullScreen(false)')
    expect(pin).toContain('w.setBounds(area)')
    const rm = main.slice(main.indexOf('function revealMainWindow'), main.indexOf('function revealWindowed'))
    expect(rm).toContain('revealWindowed(w)')
    expect(rm).toContain('s?.close()')
    expect(rm).toContain("send('startup:revealed'")
    expect(main).toContain('mainInitDone = true')
    expect(main).toContain("ipcMain.handle('startup:rendererReady'")
  })
  it('splash: frameless, dark, autoplay with audio, object-fit contain, Esc/click skip and a status line', () => {
    const s = src('src/main/splash.ts')
    for (const k of ['frame: false', "backgroundColor: '#05060a'", 'show: true', "autoplayPolicy: 'no-user-gesture-required'", "'../preload/splash.js'"]) expect(s).toContain(k)
    const html = src('src/renderer/splash.html')
    expect(html).toContain('object-fit: contain')
    expect(html).toContain('Press Esc or click to skip')
    expect(html).toContain('Starting Apex Career Sim &amp; configuring telemetry…')
    expect(html).toMatch(/media-src[^;]*apexmedia:/)
    const page = src('src/renderer/splash/splash.ts')
    expect(page).toContain("e.key === 'Escape'")
    expect(page).toContain("finish('error')")
    expect(page).toContain('video.muted = true') // autoplay refused → muted fallback, never a stuck splash
    expect(src('electron.vite.config.ts')).toContain("splash: resolve(__dirname, 'src/renderer/splash.html')")
    expect(src('electron.vite.config.ts')).toContain("splash: resolve(__dirname, 'src/preload/splash.ts')")
  })
})

describe('v1.5.38 soundtrack and greeting stay gated until the intro hands over', () => {
  afterEach(() => _resetStartupGate())
  it('a cold start with ?intro=1 is gated until startup:revealed', async () => {
    _resetStartupGate({ search: '?intro=1' })
    expect(startupRevealed()).toBe(false)
    let fire: (() => void) | null = null
    const off = installStartupGate({ onRevealed: (cb) => { fire = () => cb(null); return () => { fire = null } }, state: async () => ({ revealed: false }) })
    const seen = vi.fn(); onStartupRevealed(seen)
    await Promise.resolve()
    expect(startupRevealed()).toBe(false); expect(seen).not.toHaveBeenCalled()
    fire!()
    expect(startupRevealed()).toBe(true); expect(seen).toHaveBeenCalledTimes(1)
    off()
  })
  it('catches a reveal that happened before it listened, and never stays gated forever', async () => {
    _resetStartupGate({ search: '?intro=1' })
    installStartupGate({ onRevealed: () => () => {}, state: async () => ({ revealed: true }) })
    await Promise.resolve(); await Promise.resolve()
    expect(startupRevealed()).toBe(true)
    vi.useFakeTimers()
    try {
      _resetStartupGate({ search: '?intro=1' })
      installStartupGate({ onRevealed: () => () => {}, state: () => new Promise(() => {}) }, 45_000)
      vi.advanceTimersByTime(44_999); expect(startupRevealed()).toBe(false)
      vi.advanceTimersByTime(1); expect(startupRevealed()).toBe(true)
    } finally { vi.useRealTimers() }
  })
  it('normal starts and tray reopens are never gated', () => {
    _resetStartupGate({ search: '' }); expect(startupRevealed()).toBe(true)
    _resetStartupGate({ search: '?reopen=tray' }); expect(startupRevealed()).toBe(true)
    _resetStartupGate({ search: '?intro=1' }); markStartupRevealed(); expect(startupRevealed()).toBe(true)
  })
  it('App.tsx starts the soundtrack, the greeting and screen narration only once revealed', () => {
    const app = src('src/renderer/src/App.tsx')
    expect(app).toContain('const revealed = useStartupRevealed()')
    expect(app).toMatch(/if \(!ready \|\| !revealed\) return\n[\s\S]{0,400}return installSoundtrack\(\)\n  \}, \[ready, revealed\]\)/)
    expect(app).toContain('if (!ready || !revealed || onboarding || greeted || !profile.onboarded) return')
    expect(app).toContain('if (ready && revealed && route !== \'track\' && !onboarding) narrateRoute(route)')
    expect(app).toContain('api.startup?.rendererReady()')
  })
})

describe('v1.5.38 intro.webm asset and packaging', () => {
  const file = join(ROOT, 'resources/startup/intro.webm')
  it('exists and is a non-empty VP9 + Opus WebM', () => {
    expect(existsSync(file)).toBe(true)
    expect(statSync(file).size).toBeGreaterThan(1_000_000)
    const head = readFileSync(file).subarray(0, 65536)
    expect([...head.subarray(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]) // EBML
    const text = head.toString('latin1')
    expect(text).toContain('webm')
    expect(text).toContain('V_VP9')
    expect(text).toContain('A_OPUS')
    expect(INTRO_URL).toBe('apexmedia://startup/intro.webm')
  })
  it('is packaged into the Windows build (extraResources), served by apexmedia:// and allowed by the CSP', () => {
    expect(src('electron-builder.yml')).toMatch(/extraResources:[\s\S]*- from: resources\/startup\n\s+to: startup/)
    const main = src('src/main/index.ts')
    expect(main).toContain("scheme: 'apexmedia'")
    expect(main).toContain("protocol.handle('apexmedia'")
    expect(main).toContain("join(process.resourcesPath, INTRO_RESOURCE_DIR)")
    expect(src('src/renderer/index.html')).toMatch(/media-src[^;]*apexmedia:/)
    expect(src('scripts/verify-win-build.mjs')).toContain('resources/startup/intro.webm')
  })
  it('apexmedia:// answers Range requests', () => {
    expect(parseRange(null, 100)).toBeNull()
    expect(parseRange('bytes=0-', 100)).toEqual({ start: 0, end: 99 })
    expect(parseRange('bytes=10-19', 100)).toEqual({ start: 10, end: 19 })
    expect(parseRange('bytes=90-500', 100)).toEqual({ start: 90, end: 99 })
    expect(parseRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 })
    expect(parseRange('bytes=200-', 100)).toBe('invalid')
    expect(parseRange('items=0-1', 100)).toBe('invalid')
  })
})
