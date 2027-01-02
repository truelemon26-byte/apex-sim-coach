// Owns all connectors, auto-detects the running sim, records laps and produces live coaching callouts.
import { execFile } from 'child_process'
import type { ConnectorStatus, Lap, Session, Settings, SimId, TelemetryFrame } from '../../shared/types'
import { DrivingTimeTracker } from '../../shared/profile/driving'
import { LapRecorder } from '../../shared/recorder'
import { detectCorners } from '../../shared/analysis/corners'
import { liveCallout } from '../../shared/coach/engine'
import { bestLap } from '../../shared/analysis/laps'
import { AccAdapter, Adapter, adapterHooks, Ams2Adapter, DirtAdapter, F1Adapter, ForzaAdapter, GT7Adapter, IRacingAdapter, OutGaugeAdapter, Rf2Adapter } from './adapters'
import { sanitiseFrame } from '../../shared/telemetry/sanitise'
import { TelemetryHealth, healthLine, type TelemetryHealthSnapshot } from '../../shared/telemetry/health'
import { DemoAdapter } from './demo'
import { spokenLine } from '../../shared/voice/dialogue'
import { log } from '../log'
import { SimHubAdapter } from './simhub'
import { RestartDetector, type RestartSignal } from '../../shared/career/hardcore'

export interface ManagerEvents {
  frame: (f: TelemetryFrame) => void
  lap: (lap: Lap, session: Session) => void
  callout: (c: { text: string; corner: string; lost: number; segments?: { id?: string; text: string; open?: boolean }[] }) => void
  session: (s: Session) => void
  detected: (sim: SimId | null) => void
  /** v1.4.4 Hardcore: AC/ACC shared memory shows the session was restarted */
  restart?: (r: RestartSignal & { sim: SimId; track?: string; car?: string }) => void
  /** v1.5.33: every validated frame, unthrottled (session-end monitor, finish latch, damage, free-roam odometer). */
  raw?: (f: TelemetryFrame) => void
}

const PROCESSES: [RegExp, SimId][] = [
  [/^iRacingSim64DX11\.exe$/i, 'iracing'], [/^AC2-Win64-Shipping\.exe$/i, 'acc'], [/^acs\.exe$/i, 'ac'],
  [/^rFactor2\.exe$/i, 'rf2'], [/^Le Mans Ultimate\.exe$/i, 'lmu'], [/^AMS2(AVX)?\.exe$/i, 'ams2'], [/^pCARS2(AVX)?\.exe$/i, 'pcars2'],
  [/^F1_2[3-9]\.exe$/i, 'f1'], [/^Forza(Motorsport|Horizon[45])\.exe$/i, 'forza'], [/^BeamNG\.drive\.x64\.exe$/i, 'beamng'],
  [/^dirtrally2\.exe$/i, 'dirt'], [/^WRC\.exe$/i, 'dirt']
]

/** Frames stopped this long: finish a lap that is waiting for the sim's official time. */
export const IDLE_SETTLE_MS = 6000
/** Frames stopped this long: close and save the session. */
export const IDLE_FLUSH_MS = 90000

export class TelemetryManager {
  adapters: Adapter[] = []
  demo = new DemoAdapter()
  private recorder: LapRecorder
  readonly driving = new DrivingTimeTracker()
  private lastFrameAt = 0
  private frameThrottle = 0
  private telemFrames = 0
  private telemLastStatus: number | undefined
  private telemSampleAt = 0
  detected: SimId | null = null
  private detectTimer: NodeJS.Timeout | null = null
  private idleTimer: NodeJS.Timeout | null = null
  /** True while a career session is running: unused sims and process scans back off. */
  sessionLive = false
  activeSource: SimId | null = null
  /** v1.5.33 capture health (frames, rate, repairs, errors, reconnects) for the log and the status line. */
  readonly health = new TelemetryHealth()
  private healthLoggedAt = 0
  private errorLoggedAt = new Map<string, number>()
  private ev: ManagerEvents

  constructor(private settings: Settings, events: ManagerEvents) {
    // v1.5.33: one throwing listener (a destroyed window, a renderer bug) can never break capture or the others
    this.ev = this.guard(events)
    const ev = this.ev
    adapterHooks.reconnect = (id, why) => { this.health.reconnect(); log.telem('telemetry reconnect', { source: id, why }) }
    adapterHooks.error = (id, message) => { this.health.error(id, message); this.logError(id, message) }
    this.recorder = new LapRecorder({
      onLap: (lap, session) => {
        ev.lap(lap, session)
        const best = bestLap(session)
        if (best && best.id !== lap.id && lap.valid) {
          const zones = detectCorners(best.trace, session.track, session.trackId)
          const c = liveCallout(lap, best, zones)
          if (c) {
            const seq = c.corner && c.why
              ? spokenLine('call.corner', { corner: c.corner, lost: +c.lost.toFixed(1), why: c.why })
              : c.delta !== undefined && c.delta > 0
                ? spokenLine('call.clean', { delta: +c.delta.toFixed(1) })
                : null
            ev.callout({ text: seq?.text || c.text, corner: c.corner, lost: c.lost, segments: seq?.parts })
          }
        } else if (best && best.id === lap.id && session.laps.length > 1) {
          const seq = spokenLine('call.pb', { time: +lap.time.toFixed(2) })
          ev.callout({ text: seq?.text || `New best. ${lap.time.toFixed(2)}.`, corner: '', lost: 0, segments: seq?.parts })
        }
      },
      onSession: (s) => ev.session(s)
    })
    this.build()
  }

  private build() {
    const p = this.settings.ports
    this.adapters = [
      new IRacingAdapter(), new AccAdapter(), new Rf2Adapter(), new Ams2Adapter(),
      new F1Adapter(p.f1), new ForzaAdapter(p.forza), new GT7Adapter(p.gt7, this.settings.gt7Ip),
      new OutGaugeAdapter(p.outgauge), new DirtAdapter(p.dirt)
    ]
    const sh = this.settings.simhub
    if (sh?.enabled) this.adapters.push(new SimHubAdapter(sh.host || '127.0.0.1', sh.port || 8888, sh.rateHz || 30))
  }

  /** One source at a time. Native connectors win over SimHub (more channels, higher rate). */
  private restarts = new RestartDetector()
  /** Wraps every listener so an exception is counted and logged instead of unwinding into the adapter poll. */
  private guard(e: ManagerEvents): ManagerEvents {
    const wrap = <A extends unknown[]>(name: string, fn: ((...a: A) => unknown) | undefined) => fn ? (...a: A) => {
      try {
        const r = fn(...a)
        if (r && typeof (r as Promise<unknown>).catch === 'function') (r as Promise<unknown>).catch((err) => this.consumerError(name, err))
      } catch (err) { this.consumerError(name, err) }
    } : undefined
    return {
      frame: wrap('frame', e.frame)!, lap: wrap('lap', e.lap)!, callout: wrap('callout', e.callout)!, session: wrap('session', e.session)!,
      detected: wrap('detected', e.detected)!, restart: wrap('restart', e.restart), raw: wrap('raw', e.raw)
    }
  }
  private consumerError(name: string, err: unknown) {
    const msg = (err as Error)?.message ?? String(err)
    this.health.error(name, msg, 'consumer')
    this.logError(`consumer:${name}`, msg)
  }
  /** At most one log line per distinct error source every 10 s. */
  private logError(where: string, message: string) {
    const t = Date.now()
    if (t - (this.errorLoggedAt.get(where) ?? 0) < 10000) return
    this.errorLoggedAt.set(where, t)
    log.telem('telemetry error', { where, message })
  }

  private onFrame = (raw: TelemetryFrame, source: string = raw.sim) => {
    // v1.5.33: NaN / Infinity / torn-read garbage is repaired or the frame is dropped before anything sees it
    const clean = sanitiseFrame(raw)
    if (!clean.frame) { this.health.reject(); return }
    const f = clean.frame
    // smVersion >= 1.8 marks a frame as ACC. Assetto Corsa with a newer page was
    // dropped by the session monitor (it only watches sim === 'ac'), so the race
    // never closed. The running process is the reliable signal.
    if (this.detected === 'ac' && f.sim === 'acc') f.sim = 'ac'
    const fresh = performance.now() - this.lastFrameAt < 1500
    if (this.activeSource && this.activeSource !== source && fresh) {
      if (!(this.activeSource === 'simhub' && source !== 'simhub' && source !== 'demo')) return
      this.recorder.flush() // native connector took over from SimHub
    }
    this.activeSource = source as SimId
    this.lastFrameAt = performance.now()
    this.health.frame(source, { repaired: clean.repaired > 0, paused: f.paused || f.simStatus === 3 })
    try { this.recorder.push(f) } catch (err) { this.consumerError('recorder', err) }
    this.ev.raw?.(f)
    if ((f.sim === 'ac' || f.sim === 'acc') && source !== 'simhub') {
      const r = this.restarts.push(f)
      if (r) this.ev.restart?.({ ...r, sim: f.sim, track: f.track, car: f.car })
    }
    this.driving.frame({ source, sim: f.sim, paused: f.paused, simTime: isFinite(f.time) ? f.time : undefined })
    // grok/apex-sim-coach-FIX: sample telemetry so a session can be diagnosed without a full frame dump.
    this.telemFrames++
    const status = (f as { simStatus?: number }).simStatus
    if (status != null && status !== this.telemLastStatus) {
      log.telem('status change', { sim: f.sim, source, from: this.telemLastStatus, to: status, lap: f.lap, inPit: f.inPit })
      this.telemLastStatus = status
    }
    const now = performance.now()
    if (now - this.healthLoggedAt > 30000) { this.healthLoggedAt = now; log.telem('health', this.health.snapshot()) }
    const sampleEvery = this.sessionLive ? 30000 : 5000
    if (now - this.telemSampleAt > sampleEvery) {
      const hz = this.telemSampleAt ? +(this.telemFrames / ((now - this.telemSampleAt) / 1000)).toFixed(1) : 0
      log.telem('sample', { sim: f.sim, source, hz, status, lap: f.lap, completed: Math.max(0, (f.lap ?? 1) - 1), numberOfLaps: f.numberOfLaps ?? null, car: f.car, speed: Math.round(f.speed ?? 0), timeLeft: f.sessionTimeLeft, inPit: !!f.inPit, inPitLane: !!f.inPitLane, flag: f.flag ?? null, paused: !!f.paused, track: f.track })
      log.perf('telemetry', { sim: f.sim, source, hz, frames: this.telemFrames })
      this.telemFrames = 0
      this.telemSampleAt = now
    }
    // ~30 Hz to the renderer, but never drop the frame that says the session has
    // left live. That single frame is what closes practice, qualifying and the race.
    const leftLive = status != null && status !== 2 && status !== 3
    if (leftLive || ++this.frameThrottle % 2 === 0) this.ev.frame(f)
  }

  /** v1.4.4: when frames stop, finish a lap that already crossed the line (after the official-time wait),
   * and close + save the session once the sim has been gone a while. Before this, a lap completed just
   * before the sim stopped sending frames was never saved. */
  checkIdle(nowMs = performance.now()) {
    if (!this.lastFrameAt || !this.recorder.session) return
    const idle = nowMs - this.lastFrameAt
    if (idle > IDLE_SETTLE_MS && this.recorder.hasPending) this.recorder.settle()
    if (idle > IDLE_FLUSH_MS) { log.telem('idle flush', { idleMs: Math.round(idle), source: this.activeSource }); this.recorder.flush(); this.activeSource = null }
  }

  /** Close and save the current session now (sim exited, app quitting). */
  flush(): Session | null { const s = this.recorder.flush(); this.activeSource = null; return s }

  start() {
    if (!this.idleTimer) this.idleTimer = setInterval(() => this.checkIdle(), 1000)
    for (const a of this.adapters) a.start((f) => this.onFrame(f, a.id))
    if (this.settings.autoDetect) {
      const scan = () => this.scanProcesses()
      scan()
      if (!this.sessionLive) this.detectTimer = setInterval(scan, 5000)
    }
  }

  /** Call when Assetto Corsa starts or the session ends. Capture stays on; background sims go quiet. */
  setSessionLive(live: boolean) {
    this.sessionLive = live
    // A career launch is Assetto Corsa even before the process scan notices acs.exe.
    const active = !live ? null : (this.detected === 'ac' || this.detected === 'acc' || !this.detected ? 'acc' : this.detected)
    for (const a of this.adapters) a.setQuiet?.(live && !!active && a.id !== active)
    if (this.detectTimer) {
      clearInterval(this.detectTimer)
      this.detectTimer = null
      if (this.settings.autoDetect && !live) {
        const scan = () => this.scanProcesses()
        this.detectTimer = setInterval(scan, 5000)
      }
    }
  }

  restart(settings: Settings) {
    this.stop()
    this.settings = settings
    this.build()
    this.start()
  }

  stop() {
    for (const a of this.adapters) a.stop()
    if (this.detectTimer) clearInterval(this.detectTimer)
    this.detectTimer = null
    if (this.idleTimer) clearInterval(this.idleTimer)
    this.idleTimer = null
  }

  startDemo(trackId: string) {
    this.demo.stop()
    this.recorder.flush()
    this.activeSource = null
    this.demo.trackId = trackId
    this.demo.start((f) => this.onFrame(f, 'demo'))
  }

  stopDemo() {
    this.demo.stop()
    this.recorder.flush()
    this.activeSource = null
  }

  currentSession(): Session | null { return this.recorder.session }

  /** v1.5.33: the career session is finished; nothing after this is a Hardcore restart. */
  markFinished() { this.restarts.markFinished() }

  healthSnapshot(): TelemetryHealthSnapshot { return this.health.snapshot() }

  statuses(): ConnectorStatus[] {
    const h = this.health.snapshot()
    const line = healthLine(h)
    return [this.demo.status(), ...this.adapters.map((a) => {
      const s = a.status()
      return line && s.state === 'connected' && h.source === a.id ? { ...s, detail: `${s.detail ?? ''} · ${line}` } : s
    })]
  }

  private scanProcesses() {
    if (this.sessionLive) return
    if (process.platform !== 'win32') return
    // v1.5.33: a hung tasklist must not pile up; a big process list must not overflow the buffer
    execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true, timeout: 8000, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
      if (err) return
      try { this.onProcessList(String(out)) } catch (e) { this.logError('process scan', (e as Error).message) }
    })
  }

  /** Exposed for tests: react to one tasklist /fo csv listing. */
  onProcessList(out: string) {
    {
      let found: SimId | null = null
      for (const line of out.split(/\r?\n/)) {
        const name = line.split('","')[0]?.replace(/^"/, '')
        for (const [re, id] of PROCESSES) if (re.test(name)) found = id
      }
      if (found === 'lmu') { const rf = this.adapters.find((a) => a.id === 'rf2') as Rf2Adapter | undefined; if (rf) rf.lmu = true }
      if (found !== this.detected) {
        // the sim process went away: save what was recorded instead of waiting for the next session
        if (this.detected && !found && this.activeSource && this.activeSource !== 'demo' && this.activeSource !== 'simhub') this.flush()
        if (!found) this.restarts.reset() // AC closed (or crashed): the next launch is a new session, not a restart
        // v1.5.33: AC has gone. Drop its shared memory so its last page is never replayed as live data.
        if ((this.detected === 'ac' || this.detected === 'acc') && found !== this.detected) for (const a of this.adapters) if (a instanceof AccAdapter) a.simGone()
        this.detected = found; this.ev.detected(found)
        if (this.sessionLive) this.setSessionLive(true)
      }
    }
  }
}
