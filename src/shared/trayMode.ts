// "Tray during races" (v1.5.2): pure logic shared by the main-process RaceTray, the renderer and the tests.
// No Electron, no DOM. See docs/TRAY-MODE.md.
import type { Settings } from './types'

/** Settings → Career / Performance: both default to ON when the key is missing. */
export const trayEnabled = (s: Pick<Settings, 'trayDuringRaces'> | null | undefined) => s?.trayDuringRaces !== false
export const reopenEnabled = (s: Pick<Settings, 'trayReopen'> | null | undefined) => s?.trayReopen !== false

export interface Rect { x: number; y: number; width: number; height: number }

/** What the renderer reports just before its window is destroyed (so the app can come back to the same place). */
export interface RendererSnapshot {
  route: string
  trackKey: string | null
  selectedSessionId: string | null
  /** Career tab + selection (Career keeps these in component state) and whether the "Continue / Load / New" entry screen was already passed. */
  careerTab: string | null
  careerSel: string | null
  careerEntered: boolean
  /** The career's "waiting for AC" marker; without it the result could not be matched to the launch after reopening. */
  acLaunch: { tagId: string; label: string; method?: 'cm' | 'direct'; roundId?: string; kind?: string; challengeId?: string; tryout?: boolean; bench?: boolean; freeroam?: { mapKey: string; carUid: string }; at: string } | null
  /** release-demo: the Clubman Cup's own "waiting for AC" marker (lib/cup.ts keeps it outside the career store). */
  cupLaunch?: { tagId: string; roundId: string; at: string } | null
  gridPlans: Record<string, unknown>
}

export type QueuedEvent = { channel: string; payload: unknown; at: number }
export interface RaceInfo { tagId: string; kind: string; label: string; startedAt: number; method: 'cm' | 'direct' }
export type RaceOutcome = 'finished' | 'closed-early'

/**
 * Renderer-bound events worth keeping while there is no window. Everything else is dropped:
 * frames/status/detected/callouts are live UI streams that are stale by the time a window returns,
 * and progress bars (packs/voice) belong to a window that no longer exists.
 * Capture itself (laps, sessions, driving time) never goes through here: it is saved by the main process.
 */
export const QUEUED_CHANNELS = ['telemetry:lap', 'telemetry:restart', 'ac:result'] as const
/** Latest value wins (the renderer just refetches). */
export const COALESCED_CHANNELS = ['sessions:changed', 'progress:changed'] as const
export const MAX_QUEUED = 2000

export class EventQueue {
  private items: QueuedEvent[] = []
  get length() { return this.items.length }
  push(channel: string, payload: unknown, at = Date.now()): boolean {
    if ((COALESCED_CHANNELS as readonly string[]).includes(channel)) {
      this.items = this.items.filter((e) => e.channel !== channel)
      this.items.push({ channel, payload, at })
      return true
    }
    if (!(QUEUED_CHANNELS as readonly string[]).includes(channel)) return false
    if (this.items.length >= MAX_QUEUED) { const i = this.items.findIndex((e) => e.channel === 'telemetry:lap'); if (i >= 0) this.items.splice(i, 1); else return false }
    this.items.push({ channel, payload, at })
    return true
  }
  /** Replay order: laps and restarts as they happened, then refresh hints, and the AC result last (it settles the session). */
  drain(): QueuedEvent[] {
    const rank = (c: string) => (c === 'ac:result' ? 2 : (COALESCED_CHANNELS as readonly string[]).includes(c) ? 1 : 0)
    const out = this.items.map((e, i) => ({ e, i })).sort((a, b) => rank(a.e.channel) - rank(b.e.channel) || a.i - b.i).map((x) => x.e)
    this.items = []
    return out
  }
  snapshot(): QueuedEvent[] { return this.items.slice() }
  load(items: QueuedEvent[]) { this.items = Array.isArray(items) ? items.slice(-MAX_QUEUED) : [] }
}

/**
 * Where the window opens after the race. Result in hand → the post-race screen for what was launched;
 * AC crashed / closed early → the screen the user came from (Career: the same tab, where the live session and
 * the crash prompt are). Never an empty or unknown route.
 */
const ROUTES = new Set(['dashboard', 'profile', 'live', 'sessions', 'analysis', 'coach', 'programme', 'tracks', 'track', 'tips', 'goals', 'settings', 'legends', 'mechanics', 'challenges', 'career'])
export interface Landing { route: string; careerTab: string | null; careerSel: string | null }
export function landingFor(snap: RendererSnapshot | null, kind: string, outcome: RaceOutcome): Landing {
  // v1.5.35: the retired 'garage' (rig/hardware) route now lives in Settings → Wheel & Hardware.
  if (snap && snap.route === 'garage') snap = { ...snap, route: 'settings' }
  const from: Landing = snap && ROUTES.has(snap.route) ? { route: snap.route, careerTab: snap.careerTab, careerSel: snap.careerSel } : { route: kind === 'tryout' || kind === 'bench' || kind === 'weekend' || kind === 'stage' || kind === 'rival' || kind === 'cup' || kind === 'freeroam' ? 'career' : 'dashboard', careerTab: null, careerSel: null }
  const L = snap?.acLaunch
  if (outcome === 'finished' && L) {
    if (L.tryout || L.bench) return { route: 'career', careerTab: 'tryout', careerSel: null }
    if (L.challengeId) return { route: 'career', careerTab: 'rivals', careerSel: null }
    if (L.roundId) return { route: 'career', careerTab: 'weekend', careerSel: L.roundId }
    if (L.freeroam) return { route: 'career', careerTab: 'freeroam', careerSel: null }
  }
  // Clubman Cup rounds land on the Cup tab (finished or not: an unfinished round stays entered there)
  if (snap?.cupLaunch && kind === 'cup') return { route: 'career', careerTab: 'cup', careerSel: snap.cupLaunch.roundId }
  if (outcome === 'closed-early' && L?.roundId) return { route: 'career', careerTab: 'weekend', careerSel: L.roundId }
  if (from.route === 'career' && !from.careerTab) return { ...from, careerTab: 'hub' }
  return from
}

/** Menu text. Plain strings so the tray (and the tests) never depend on Electron. */
export const TRAY_TEXT = {
  tooltip: 'Apex Career Sim — race in progress',
  show: 'Show Apex Coach',
  quit: 'Quit',
  status: (label: string) => `Race in progress — ${label}`.slice(0, 80),
  statusFinished: 'Race finished — results are ready',
  statusPeek: (label: string) => `Race in progress — ${label} (window open)`.slice(0, 80)
}

export interface TrayMenuItem { label: string; enabled?: boolean; id: 'show' | 'status' | 'quit' }
export function trayMenu(phase: 'tray' | 'peek' | 'waiting', label: string): TrayMenuItem[] {
  return [
    { id: 'show', label: TRAY_TEXT.show, enabled: true },
    { id: 'status', label: phase === 'waiting' ? TRAY_TEXT.statusFinished : phase === 'peek' ? TRAY_TEXT.statusPeek(label) : TRAY_TEXT.status(label), enabled: false },
    { id: 'quit', label: TRAY_TEXT.quit, enabled: true }
  ]
}

export function fmtElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`
}

/**
 * Saved window bounds → bounds that are safe to use now. A monitor may have been unplugged (or the VR desktop layout changed)
 * during the race: if the saved window no longer overlaps any work area by a usable amount it is centred on the primary one.
 */
export function fitBounds(b: Rect | null | undefined, workAreas: Rect[], minW = 1200, minH = 760): Rect | null {
  if (!b || !workAreas.length || !(b.width > 0) || !(b.height > 0)) return null
  const overlap = (a: Rect, c: Rect) => Math.max(0, Math.min(a.x + a.width, c.x + c.width) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.y + a.height, c.y + c.height) - Math.max(a.y, c.y))
  const best = workAreas.reduce((m, w) => (overlap(b, w) > overlap(b, m) ? w : m), workAreas[0])
  const w = Math.min(Math.max(b.width, Math.min(minW, best.width)), best.width), h = Math.min(Math.max(b.height, Math.min(minH, best.height)), best.height)
  if (overlap(b, best) < Math.min(b.width * b.height, 200 * 200)) return { x: best.x + Math.round((best.width - w) / 2), y: best.y + Math.round((best.height - h) / 2), width: w, height: h }
  return { x: b.x, y: b.y, width: w, height: h }
}
