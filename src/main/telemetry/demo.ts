// Demo "live" connector: streams a physics-simulated session in real time at 60 Hz,
// through exactly the same pipeline (recorder, live coach, dashboard) as a real sim.
import type { ConnectorStatus, TelemetryFrame } from '../../shared/types'
import { buildTrack } from '../../shared/tracks'
import { baseHabits, simulateLap, CornerHabit } from '../../shared/sim/synth'
import { GT3 } from '../../shared/sim/car'
import { gauss, mulberry32 } from '../../shared/sim/rng'
import type { Adapter, Emit } from './adapters'
import { valueAt } from '../../shared/analysis/interp'

export class DemoAdapter implements Adapter {
  id = 'demo' as const
  name = 'Demo / Replay'
  kind: ConnectorStatus['kind'] = 'demo'
  private timer: NodeJS.Timeout | null = null
  trackId = 'brands-indy'
  speed = 1
  start(emit: Emit) {
    if (this.timer) return
    const track = buildTrack(this.trackId)
    const rnd = mulberry32(Date.now() & 0xffff)
    const base = baseHabits(track, { name: 'Liam', skill: 0.45, inconsistency: 0.3, seed: 77 })
    let lapNo = 1
    let lap = simulateLap(track, GT3, base, rnd)
    let lapT = 0
    let sessionT = 0
    let last = performance.now()
    let best = Infinity, lastLap = 0
    const fuel = { v: 60 }
    this.timer = setInterval(() => {
      const nowMs = performance.now()
      const dt = Math.min(0.1, (nowMs - last) / 1000) * this.speed
      last = nowMs
      lapT += dt; sessionT += dt
      const tr = lap.trace
      if (lapT >= lap.time) {
        lastLap = lap.time; best = Math.min(best, lap.time)
        lapT -= lap.time
        lapNo++
        const habits: CornerHabit[] = base.map((h) => ({ ...h, brakeEff: Math.min(1, h.brakeEff + gauss(rnd) * 0.04), coastM: Math.max(0, h.coastM + gauss(rnd) * 8), apexFactor: Math.min(1, h.apexFactor + gauss(rnd) * 0.015), throttleDelayM: Math.max(0, h.throttleDelayM + gauss(rnd) * 8) }))
        lap = simulateLap(track, GT3, habits, rnd)
      }
      // find distance at time lapT (trace t is monotonic)
      const t = lap.trace.t
      let lo = 0, hi = t.length - 1
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= lapT) lo = m; else hi = m }
      const f = (lapT - t[lo]) / Math.max(1e-6, t[hi] - t[lo])
      const d = lap.trace.d[lo] + (lap.trace.d[hi] - lap.trace.d[lo]) * f
      const g = (ch: 'speed' | 'throttle' | 'brake' | 'steer' | 'rpm' | 'x' | 'y' | 'latG' | 'lonG' | 'lockup' | 'wheelspin') => valueAt(lap.trace, ch, d)
      fuel.v -= g('throttle') * dt * 0.012
      const frame: TelemetryFrame = {
        sim: 'demo', time: sessionT, speed: g('speed'), throttle: g('throttle'), brake: g('brake'), clutch: 0,
        steer: g('steer'), gear: lap.trace.gear[lo], rpm: g('rpm'), maxRpm: GT3.maxRpm, lapDist: d, lapPct: d / track.length,
        trackLength: track.length, officialLaps: true, lap: lapNo, lapTime: lapT, lastLapTime: lastLap || undefined, bestLapTime: isFinite(best) ? best : undefined,
        sector: Math.min(2, Math.floor((d / track.length) * 3)), x: g('x'), y: g('y'), latG: g('latG'), lonG: g('lonG'),
        tyreTemp: [84 + g('latG') * 2, 86 - g('latG') * 2, 80, 81], tyreWear: [0.97, 0.97, 0.98, 0.98], fuel: fuel.v, fuelCapacity: 120,
        lockup: g('lockup'), wheelspin: g('wheelspin'), track: track.def.name, car: GT3.name
      }
      void tr
      emit(frame)
    }, 1000 / 60)
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null }
  status(): ConnectorStatus { return { id: 'demo', name: this.name, kind: 'demo', state: this.timer ? 'connected' : 'idle', detail: this.timer ? `Streaming ${buildTrack(this.trackId).def.name}` : 'Start a demo session from the Live screen' } }
}
