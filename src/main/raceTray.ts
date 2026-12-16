// "Tray during races" — main-process controller (v1.5.2). Self-contained: no Electron import, everything it touches
// is injected (see RaceTrayDeps) so it can be unit-tested and so the Electron glue lives in src/main/trayUi.ts + index.ts.
//
// Phases:  idle → handoff → tray ⇄ peek → (race ends) → idle            (Reopen when the race finishes = on)
//                                      └→ waiting → (Show clicked) → idle (Reopen = off: results wait in the tray)
//
// What it does NOT touch: telemetry capture (TelemetryManager, shared-memory/UDP adapters, LapRecorder, store.saveSession).
// Those run in the main process the whole time and never depend on a window. Only renderer-bound pushes are dropped/queued.
import { EventQueue, landingFor, reopenEnabled, trayEnabled, trayMenu, type Landing, type QueuedEvent, type RaceOutcome, type Rect, type RendererSnapshot, type TrayMenuItem } from '../shared/trayMode'
import type { Settings } from '../shared/types'
import type { LaunchSpec } from '../shared/career/acLaunch'

export interface WinLike { isDestroyed(): boolean; getBounds(): Rect; isMaximized(): boolean; destroy(): void }
export interface TrayUi { show(items: TrayMenuItem[]): boolean; update(items: TrayMenuItem[]): void; hide(): void }
export interface PauseHook { name: string; pause: () => void; resume: () => void }
/** What the launch handler tells us about the race that was just handed off. */
export interface ActiveRace { method: 'cm' | 'direct'; iniPath: string; startedAt: number; spec: LaunchSpec; docs: string }
export interface Persisted { v: 1; phase: 'tray' | 'peek' | 'waiting'; race: ActiveRace; snapshot: RendererSnapshot | null; bounds: Rect | null; maximised: boolean; queue: QueuedEvent[]; savedAt: number }
export interface RestorePayload { snapshot: RendererSnapshot | null; landing: Landing; outcome: RaceOutcome | null; kind: string; label: string }

export interface RaceTrayDeps {
  settings(): Settings
  getWindow(): WinLike | null
  createWindow(o: { bounds?: Rect | null; maximised?: boolean; peek?: boolean; onClosed: () => void }): Promise<WinLike>
  bringToFront(w: WinLike): void
  requestSnapshot(w: WinLike, race: ActiveRace): Promise<RendererSnapshot | null>
  sendToWindow(w: WinLike, channel: string, payload: unknown): void
  ui: TrayUi
  persist: { read(): Promise<Persisted | null>; write(p: Persisted | null): Promise<void> }
  quit(): void
  /** Recovery after an app restart mid-race. */
  isAcRunning(): Promise<boolean>
  readResult(race: ActiveRace): Promise<unknown | null>
  resumeWatch?(race: ActiveRace): void
  log?(msg: string): void
  now?(): number
  env?: Record<string, string | undefined>
}

type Phase = 'idle' | 'handoff' | 'tray' | 'peek' | 'waiting'

export class RaceTray {
  phase: Phase = 'idle'
  race: ActiveRace | null = null
  private queue = new EventQueue()
  private hooks: PauseHook[] = []
  private paused = false
  private snapshot: RendererSnapshot | null = null
  private bounds: Rect | null = null
  private maximised = false
  private peekWin: WinLike | null = null
  private closingPeek = false
  private restore: RestorePayload | null = null
  private pendingFinish: { outcome: RaceOutcome } | null = null
  private writeTimer: ReturnType<typeof setTimeout> | null = null
  quitting = false
  /** Recovered mid-race with AC still running: the persisted record stays until the live result arrives. */
  private recoveredWatching = false
  constructor(private d: RaceTrayDeps) {}

  private log(m: string) { this.d.log?.(`[tray] ${m}`) }
  registerHook(h: PauseHook) { this.hooks.push(h) }

  /** True while renderer-bound events must be held back (no usable full window). */
  holding() { return this.phase !== 'idle' }
  /** The app must not quit just because the last window was destroyed. */
  keepAlive() { return !this.quitting && (this.phase === 'handoff' || this.phase === 'tray' || this.phase === 'peek' || this.phase === 'waiting') }
  currentLabel() { return this.race?.spec.tag.label ?? 'Assetto Corsa' }
  info() { return this.race ? { label: this.currentLabel(), kind: this.race.spec.tag.kind, startedAt: this.race.startedAt, phase: this.phase } : null }

  /** Called by the main process's send(): returns true when the event was consumed (queued or dropped) instead of being sent to a window. */
  route(channel: string, payload: unknown): boolean {
    if (!this.holding()) {
      if (channel === 'ac:result' && this.recoveredWatching) { this.recoveredWatching = false; this.race = null; this.d.persist.write(null).catch(() => {}) }
      return false
    }
    if (channel === 'ac:result') { this.queue.push(channel, payload); this.schedulePersist(); this.onResult(payload).catch((e) => this.log(`finish failed: ${(e as Error).message}`)); return true }
    if (this.queue.push(channel, payload, this.d.now?.())) this.schedulePersist()
    return true
  }

  // ---------------------------------------------------------------- hand-off
  /** A race/session was launched through Content Manager / AC. Hide the app to the tray (if enabled) and free the renderer. */
  async begin(race: ActiveRace): Promise<boolean> {
    const s = this.d.settings()
    const win = this.d.getWindow()
    const env = this.d.env ?? {}
    if (!trayEnabled(s) || !win || win.isDestroyed() || this.phase !== 'idle' || race.spec.tag.fixture || env.APEX_SCREENSHOT === '1') return false
    this.race = race
    this.phase = 'handoff'
    this.queue.load([])
    this.pendingFinish = null
    try {
      const snap = await this.d.requestSnapshot(win, race).catch(() => null)
      if (!snap) throw new Error('the window did not report its state')
      this.snapshot = snap
      if (win.isDestroyed()) throw new Error('window closed during hand-off')
      this.bounds = win.getBounds(); this.maximised = win.isMaximized()
      const ok = this.d.ui.show(trayMenu('tray', this.currentLabel()))
      if (!ok) throw new Error('the system tray is not available')
    } catch (e) {
      // no tray icon = no way to get the window back, so keep the window exactly as it is
      this.log(`tray mode skipped: ${(e as Error).message}`)
      this.d.ui.hide()
      this.phase = 'idle'
      this.race = null
      const q = this.queue.drain()
      const w = this.d.getWindow()
      if (w && !w.isDestroyed()) for (const ev of q) this.d.sendToWindow(w, ev.channel, ev.payload)
      return false
    }
    await this.writePersist('tray')
    this.pause()
    this.phase = 'tray'
    win.destroy()
    this.log(`window destroyed; race "${this.currentLabel()}" running`)
    const pf = this.pendingFinish as { outcome: RaceOutcome } | null
    if (pf) await this.finish(pf.outcome)
    return true
  }

  private pause() {
    if (this.paused) return
    this.paused = true
    for (const h of this.hooks) { try { h.pause() } catch (e) { this.log(`pause ${h.name}: ${(e as Error).message}`) } }
  }
  private resume() {
    if (!this.paused) return
    this.paused = false
    for (const h of this.hooks) { try { h.resume() } catch (e) { this.log(`resume ${h.name}: ${(e as Error).message}`) } }
  }

  // ---------------------------------------------------------------- race end
  private async onResult(payload: unknown) {
    const r = (payload as { result?: { ok?: boolean } | null } | null)?.result
    const outcome: RaceOutcome = r && r.ok !== false ? 'finished' : 'closed-early'
    if (this.phase === 'handoff') { this.pendingFinish = { outcome }; return }
    await this.finish(outcome)
  }

  private async finish(outcome: RaceOutcome) {
    if (this.phase !== 'tray' && this.phase !== 'peek') return
    this.closingPeek = true
    if (this.peekWin && !this.peekWin.isDestroyed()) this.peekWin.destroy()
    this.peekWin = null; this.closingPeek = false
    this.resume()
    const race = this.race!
    this.restore = { snapshot: this.snapshot, landing: landingFor(this.snapshot, race.spec.tag.kind, outcome), outcome, kind: race.spec.tag.kind, label: race.spec.tag.label }
    if (reopenEnabled(this.d.settings())) { await this.openFull() }
    else {
      this.phase = 'waiting'
      this.d.ui.update(trayMenu('waiting', this.currentLabel()))
      await this.writePersist('waiting')
      this.log('race over; waiting for Show Apex Coach (Reopen when the race finishes is off)')
    }
  }

  private async openFull() {
    const win = await this.d.createWindow({ bounds: this.bounds, maximised: this.maximised, onClosed: () => {} })
    this.phase = 'idle'
    this.d.ui.hide()
    this.d.bringToFront(win)
    this.log('window recreated at the saved bounds')
  }

  // ---------------------------------------------------------------- tray menu
  async onShow() {
    if (this.phase === 'tray') {
      this.phase = 'peek'
      this.d.ui.update(trayMenu('peek', this.currentLabel()))
      const w = await this.d.createWindow({ bounds: this.bounds, peek: true, onClosed: () => { if (this.closingPeek) return; this.peekWin = null; if (this.phase === 'peek') { this.phase = 'tray'; this.d.ui.update(trayMenu('tray', this.currentLabel())); this.log('light window closed; back to tray mode') } } })
      this.peekWin = w
      this.d.bringToFront(w)
    } else if (this.phase === 'peek') {
      if (this.peekWin && !this.peekWin.isDestroyed()) this.d.bringToFront(this.peekWin)
    } else if (this.phase === 'waiting') {
      await this.openFull()
    }
  }
  async onQuit() {
    this.quitting = true
    if (this.writeTimer) { clearTimeout(this.writeTimer); this.writeTimer = null }
    if (this.holding() && this.race) await this.writePersist(this.phase === 'peek' ? 'peek' : this.phase === 'waiting' ? 'waiting' : 'tray').catch(() => {})
    this.d.quit()
  }
  /** Called from before-quit when the quit did not come from the tray menu. */
  async flushForQuit() {
    this.quitting = true
    if (this.writeTimer) { clearTimeout(this.writeTimer); this.writeTimer = null }
    if (this.holding() && this.race) await this.writePersist(this.phase === 'peek' ? 'peek' : this.phase === 'waiting' ? 'waiting' : 'tray').catch(() => {})
  }
  /** The launch was cancelled (renderer's Cancel) before the hand-off finished: end the race so nothing waits forever. */
  onCancelled() { if (this.phase === 'handoff') this.pendingFinish = { outcome: 'closed-early' } }
  /** The race is over (laps or flag). Tray text stops saying "in progress" while AC is closed and the window comes back. */
  markFinished(reason?: string) {
    if (this.phase !== 'tray' && this.phase !== 'peek') return
    this.log(`race finished (${reason ?? 'done'}); waiting for Assetto Corsa to close`)
    this.d.ui.update(trayMenu(this.phase === 'peek' ? 'peek' : 'tray', this.currentLabel(), true))
  }
  /** The light window's "Close to tray" button. */
  closePeek() { if (this.phase === 'peek' && this.peekWin && !this.peekWin.isDestroyed()) this.peekWin.destroy() }

  // ---------------------------------------------------------------- renderer side
  /** The (full) renderer asks once on start-up: where should I go, and what happened while I was away? */
  takeRestore(): RestorePayload | null { const r = this.restore; return r }
  /** The renderer applied the restore and is listening again: replay the queue in order. */
  async rendererReady(win: WinLike) {
    if (!this.restore && !this.queue.length) return
    for (const ev of this.queue.drain()) this.d.sendToWindow(win, ev.channel, ev.payload)
    this.restore = null; this.snapshot = null
    if (this.writeTimer) { clearTimeout(this.writeTimer); this.writeTimer = null }
    if (this.recoveredWatching) return
    this.race = null
    await this.d.persist.write(null).catch(() => {})
  }

  // ---------------------------------------------------------------- persistence + recovery
  private schedulePersist() {
    if (this.writeTimer || !this.race) return
    this.writeTimer = setTimeout(() => { this.writeTimer = null; this.writePersist(this.phase === 'peek' ? 'peek' : this.phase === 'waiting' ? 'waiting' : 'tray').catch(() => {}) }, 750)
  }
  private async writePersist(phase: 'tray' | 'peek' | 'waiting') {
    if (!this.race) return
    await this.d.persist.write({ v: 1, phase, race: this.race, snapshot: this.snapshot, bounds: this.bounds, maximised: this.maximised, queue: this.queue.snapshot(), savedAt: (this.d.now?.() ?? Date.now()) })
  }

  /**
   * App start-up after a quit (or crash) mid-race: nothing is lost. The queued laps are replayed; if AC finished meanwhile its
   * race_out.json becomes the result; if AC is still running we watch for it again. Then the normal window opens on the saved screen.
   */
  async recover(): Promise<'none' | 'result' | 'watching'> {
    const p = await this.d.persist.read().catch(() => null)
    if (!p || p.v !== 1 || !p.race?.spec?.tag) return 'none'
    this.race = p.race; this.snapshot = p.snapshot; this.bounds = p.bounds; this.maximised = p.maximised
    this.queue.load(p.queue)
    const hasResult = p.queue.some((e) => e.channel === 'ac:result')
    let outcome: RaceOutcome = 'closed-early'
    let status: 'none' | 'result' | 'watching' = 'result'
    if (hasResult) { const r = (p.queue.find((e) => e.channel === 'ac:result')?.payload as { result?: { ok?: boolean } | null } | undefined)?.result; outcome = r && r.ok !== false ? 'finished' : 'closed-early' }
    else if (await this.d.isAcRunning()) { status = 'watching'; this.recoveredWatching = true; this.phase = 'idle'; this.d.resumeWatch?.(p.race) }
    else {
      const payload = await this.d.readResult(p.race).catch(() => null)
      if (payload) { this.queue.push('ac:result', payload); const r = (payload as { result?: { ok?: boolean } | null }).result; outcome = r && r.ok !== false ? 'finished' : 'closed-early' }
      else this.queue.push('ac:result', { tag: p.race.spec.tag, method: p.race.method, result: null, file: null, crash: null, bench: null })
    }
    this.restore = { snapshot: this.snapshot, landing: landingFor(this.snapshot, p.race.spec.tag.kind, outcome), outcome: status === 'watching' ? null : outcome, kind: p.race.spec.tag.kind, label: p.race.spec.tag.label }
    this.log(`recovered a race that was running when Apex closed (${status})`)
    return status
  }
}
