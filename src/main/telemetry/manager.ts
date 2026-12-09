// Owns all connectors, auto-detects the running sim, records laps and produces live coaching callouts.
import { execFile } from 'child_process'
import type { ConnectorStatus, Lap, Session, Settings, SimId, TelemetryFrame } from '../../shared/types'
import { DrivingTimeTracker } from '../../shared/profile/driving'
import { LapRecorder } from '../../shared/recorder'
import { detectCorners } from '../../shared/analysis/corners'
import { liveCallout } from '../../shared/coach/engine'
import { bestLap } from '../../shared/analysis/laps'
import { AccAdapter, Adapter, Ams2Adapter, DirtAdapter, F1Adapter, ForzaAdapter, GT7Adapter, IRacingAdapter, OutGaugeAdapter, Rf2Adapter } from './adapters'
import { DemoAdapter } from './demo'
import { pick } from '../../shared/voice/phrases'
import { SimHubAdapter } from './simhub'

export interface ManagerEvents {
  frame: (f: TelemetryFrame) => void
  lap: (lap: Lap, session: Session) => void
  callout: (c: { text: string; corner: string; lost: number }) => void
  session: (s: Session) => void
  detected: (sim: SimId | null) => void
}

const PROCESSES: [RegExp, SimId][] = [
  [/^iRacingSim64DX11\.exe$/i, 'iracing'], [/^AC2-Win64-Shipping\.exe$/i, 'acc'], [/^acs\.exe$/i, 'ac'],
  [/^rFactor2\.exe$/i, 'rf2'], [/^Le Mans Ultimate\.exe$/i, 'lmu'], [/^AMS2(AVX)?\.exe$/i, 'ams2'], [/^pCARS2(AVX)?\.exe$/i, 'pcars2'],
  [/^F1_2[3-9]\.exe$/i, 'f1'], [/^Forza(Motorsport|Horizon[45])\.exe$/i, 'forza'], [/^BeamNG\.drive\.x64\.exe$/i, 'beamng'],
  [/^dirtrally2\.exe$/i, 'dirt'], [/^WRC\.exe$/i, 'dirt']
]

export class TelemetryManager {
  adapters: Adapter[] = []
  demo = new DemoAdapter()
  private recorder: LapRecorder
  readonly driving = new DrivingTimeTracker()
  private lastFrameAt = 0
  private frameThrottle = 0
  detected: SimId | null = null
  private detectTimer: NodeJS.Timeout | null = null
  activeSource: SimId | null = null

  constructor(private settings: Settings, private ev: ManagerEvents) {
    this.recorder = new LapRecorder({
      onLap: (lap, session) => {
        ev.lap(lap, session)
        const best = bestLap(session)
        if (best && best.id !== lap.id && lap.valid) {
          const zones = detectCorners(best.trace, session.track, session.trackId)
          const c = liveCallout(lap, best, zones)
          if (c) {
            // vary the phrasing so repeated callouts sound like a person, not a loop
            if (c.corner && c.why) c.text = pick('call.corner', { corner: c.corner, lost: `${c.lost.toFixed(1)}`, why: c.why }).text
            else if (c.delta !== undefined && c.delta > 0) c.text = pick('call.clean', { delta: c.delta.toFixed(1) }).text
            ev.callout(c)
          }
        } else if (best && best.id === lap.id && session.laps.length > 1) {
          ev.callout({ text: `${pick('call.pb').text} ${lap.time.toFixed(2)}.`, corner: '', lost: 0 })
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
  private onFrame = (f: TelemetryFrame, source: string = f.sim) => {
    const fresh = performance.now() - this.lastFrameAt < 1500
    if (this.activeSource && this.activeSource !== source && fresh) {
      if (!(this.activeSource === 'simhub' && source !== 'simhub' && source !== 'demo')) return
      this.recorder.flush() // native connector took over from SimHub
    }
    this.activeSource = source as SimId
    this.lastFrameAt = performance.now()
    this.recorder.push(f)
    this.driving.frame({ source, sim: f.sim, paused: f.paused, simTime: isFinite(f.time) ? f.time : undefined })
    // ~30 Hz to the renderer
    if (++this.frameThrottle % 2 === 0) this.ev.frame(f)
  }

  start() {
    for (const a of this.adapters) a.start((f) => this.onFrame(f, a.id))
    if (this.settings.autoDetect) {
      const scan = () => this.scanProcesses()
      scan()
      this.detectTimer = setInterval(scan, 5000)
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

  statuses(): ConnectorStatus[] {
    return [this.demo.status(), ...this.adapters.map((a) => a.status())]
  }

  private scanProcesses() {
    if (process.platform !== 'win32') return
    execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true }, (err, out) => {
      if (err) return
      let found: SimId | null = null
      for (const line of out.split(/\r?\n/)) {
        const name = line.split('","')[0]?.replace(/^"/, '')
        for (const [re, id] of PROCESSES) if (re.test(name)) found = id
      }
      if (found === 'lmu') { const rf = this.adapters.find((a) => a.id === 'rf2') as Rf2Adapter | undefined; if (rf) rf.lmu = true }
      if (found !== this.detected) { this.detected = found; this.ev.detected(found) }
    })
  }
}
