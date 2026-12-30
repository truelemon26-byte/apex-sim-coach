// v1.5.38: cold-start intro video. The splash window plays Liam's intro while the main process loads saves,
// configures telemetry and checks companion apps; the dashboard is revealed (windowed fullscreen) only once BOTH the
// video has finished (or was skipped / failed) AND the app is ready. Safety timers mean start-up can never hang.

/** The intro is 10.46 s long (resources/startup/intro.webm). */
export const INTRO_DURATION_MS = 10_460
/** If the video never reports "ended" (decoder stall, hidden window…), treat it as finished after this long. */
export const VIDEO_FALLBACK_MS = 16_000
/** If the app never reports ready, reveal anyway after this long (counted from the start of the splash). */
export const READY_TIMEOUT_MS = 180_000
/** The renderer stops waiting for the reveal signal after this long, so audio can never stay gated forever. */
export const RENDERER_GATE_TIMEOUT_MS = 45_000
/** Packaged location (extraResources) and the URL the splash page plays. */
export const INTRO_RESOURCE_DIR = 'startup'
export const INTRO_FILE = 'intro.webm'
export const INTRO_URL = 'apexmedia://startup/intro.webm'

export type IntroMode = 'video' | 'card' | 'none'
export type VideoEnd = 'ended' | 'skip' | 'error' | 'fallback' | 'closed'
export type RevealReason = 'video+ready' | 'ready-timeout'
export type StartupPhase = 'playing' | 'waiting-ready' | 'revealed'

export interface IntroSettings { startupIntro?: boolean; reducedMotion?: boolean }

/**
 * v1.5.38 audit: when the dashboard is revealed but its window does not exist yet (the ready timeout fired while a slow
 * start-up was still loading), the splash must stay up until the window is created. Closing it with no other window open
 * fired 'window-all-closed' and quit the app. Returns the delay before the splash closes, or null = keep it for now.
 */
export function splashCloseDelay(hasWindow: boolean): number | null {
  return hasWindow ? 120 : null
}

/**
 * What the cold start shows. The intro only ever plays on a cold start of the full app window: never when the window is
 * recreated after a tray race (reopen), never for the mid-race peek window, never in screenshot/test runs.
 * Reduce motion shows a static launch card instead of the video; Settings → General "Play startup intro video" off = none.
 */
export function introMode(o: { coldStart: boolean; reopen?: boolean; peek?: boolean; settings?: IntroSettings | null; env?: Record<string, string | undefined>; /** v1.5.38 audit: Windows' own "Show animations" off */ osReducedMotion?: boolean }): IntroMode {
  if (!o.coldStart || o.reopen || o.peek) return 'none'
  const env = o.env ?? {}
  if (env.APEX_NO_INTRO === '1' || env.APEX_SCREENSHOT === '1' || env.APEX_TRAY_HARNESS === '1') return 'none'
  if (o.settings?.startupIntro === false) return 'none'
  if (o.settings?.reducedMotion || o.osReducedMotion) return 'card' // app setting OR the OS reduced-motion preference
  return 'video'
}

export interface Timers { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void }
export const realTimers: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) }

/**
 * Waits for both the intro to finish and the app to be ready, then calls onReveal exactly once.
 * - videoEnded: natural end, Esc/click skip, decode error, the splash being closed, or the fallback timer.
 * - appReady: main-process start-up done and the hidden dashboard rendered.
 * - Skip ends the video at once; if the app is already ready the reveal is immediate.
 * - The ready timeout reveals even if the app never signals ready, so start-up can never hang.
 */
export class StartupCoordinator {
  private video = false
  private ready = false
  private done = false
  private handles: unknown[] = []
  videoEnd: VideoEnd | null = null
  reason: RevealReason | null = null

  constructor(private o: { onReveal: (reason: RevealReason) => void; onPhase?: (phase: StartupPhase) => void; timers?: Timers; videoFallbackMs?: number; readyTimeoutMs?: number; mode?: IntroMode }) {
    const t = o.timers ?? realTimers
    if (o.mode === 'card' || o.mode === 'none') { this.video = true; this.videoEnd = 'skip' }
    else this.handles.push(t.set(() => this.videoEnded('fallback'), o.videoFallbackMs ?? VIDEO_FALLBACK_MS))
    this.handles.push(t.set(() => this.reveal('ready-timeout'), o.readyTimeoutMs ?? READY_TIMEOUT_MS))
  }

  get phase(): StartupPhase { return this.done ? 'revealed' : this.video ? 'waiting-ready' : 'playing' }
  get revealed() { return this.done }
  get videoFinished() { return this.video }
  get appIsReady() { return this.ready }

  videoEnded(why: VideoEnd) {
    if (this.done || this.video) return
    this.video = true; this.videoEnd = why
    if (this.ready) this.reveal('video+ready'); else this.o.onPhase?.(this.phase)
  }

  appReady() {
    if (this.done || this.ready) return
    this.ready = true
    if (this.video) this.reveal('video+ready')
  }

  private reveal(reason: RevealReason) {
    if (this.done) return
    this.done = true; this.reason = reason
    const t = this.o.timers ?? realTimers
    for (const h of this.handles) t.clear(h)
    this.handles = []
    this.o.onPhase?.('revealed')
    this.o.onReveal(reason)
  }
}

/** Status line shown along the bottom of the splash while start-up runs. */
export const STARTUP_STATUS = {
  start: 'Starting Apex Career Sim & configuring telemetry…',
  saves: 'Loading your career and saves…',
  telemetry: 'Configuring telemetry…',
  companions: 'Checking companion apps & hardware…',
  content: 'Scanning cars, tracks, skins and mods…',
  dashboard: 'Preparing your dashboard…',
  finishing: 'Finishing start-up…',
  ready: 'Ready'
} as const

/** HTTP Range support for the apexmedia:// protocol (Chromium seeks/streams video with Range requests). */
export function parseRange(header: string | null | undefined, size: number): { start: number; end: number } | null | 'invalid' {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '')) return 'invalid'
  let start: number, end: number
  if (m[1] === '') { const n = Number(m[2]); start = Math.max(0, size - n); end = size - 1 }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1) }
  if (start > end || start >= size) return 'invalid'
  return { start, end }
}
