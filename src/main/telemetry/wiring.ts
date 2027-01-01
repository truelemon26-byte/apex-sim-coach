// Where telemetry capture meets storage. Extracted from index.ts in v1.5.2 so that the exact same wiring is used by the app
// and by the "capture keeps working with no window" test.
//
// INVARIANT (tray mode relies on it): every lap and session is saved HERE, in the main process, straight to storage.
// The renderer only ever receives copies for the UI (send). Nothing on the capture path awaits a renderer round-trip,
// and the renderer buffers nothing that is needed for saving. `send` may drop or queue events while there is no window.
import type { Lap, Session, TelemetryFrame } from '../../shared/types'
import type { ManagerEvents } from './manager'

export interface CaptureDeps {
  saveSession: (s: Session) => Promise<unknown>
  send: (channel: string, payload: unknown) => void
  /** Demo/simulated sessions are only stored in dev/screenshot runs. */
  fixtureAllowed: () => boolean
  /** v1.5.33: every validated frame, unthrottled (session watch, finish latch, free-roam odometer). Main process only. */
  watch?: (f: TelemetryFrame) => void
  /** Endurance hourly reports: sees every completed lap before it is saved. Return true to keep an AI-driven lap out of the saved session. */
  lapHook?: (lap: Lap, session: Session) => boolean
}

export function captureEvents(d: CaptureDeps): ManagerEvents {
  const store1 = (s: Session) => !s.demo && s.sim !== 'demo' || d.fixtureAllowed()
  // v1.5.33: a renderer that is gone (tray mode) or a send that throws never breaks saving
  const send = (channel: string, payload: unknown) => { try { d.send(channel, payload) } catch { /* window destroyed mid-send */ } }
  return {
    raw: (f) => d.watch?.(f),
    frame: (f) => send('telemetry:frame', f),
    restart: (r) => send('telemetry:restart', r),
    lap: async (lap: Lap, session: Session) => {
      // v1.5.33: a failed save is reported (thrown after the sends), but the lap still reaches the career and challenges
      let saveError: unknown = null
      let aiLap = false
      try { aiLap = d.lapHook?.(lap, session) === true } catch { aiLap = false }
      if (aiLap) { const i = session.laps.indexOf(lap); if (i >= 0) session.laps.splice(i, 1) }
      if (store1(session)) { try { await d.saveSession(session) } catch (e) { saveError = e } } // v1.4.8: simulated (demo) sessions are never stored in a normal install
      // challenges validate from this event: the sim's lap counter/time/validity plus where and in what it was driven
      if (!aiLap) send('telemetry:lap', { lap: { ...lap, trace: undefined }, sessionId: session.id, laps: session.laps.length, sim: session.sim, track: session.track, trackKey: session.trackKey, car: session.car, demo: !!session.demo || session.sim === 'demo' })
      send('sessions:changed', null)
      if (saveError) throw saveError
    },
    callout: (c) => send('telemetry:callout', c),
    session: async (s) => { if (s.laps.length && store1(s)) { await d.saveSession(s); send('sessions:changed', null) } },
    detected: (sim) => send('telemetry:detected', sim)
  }
}
