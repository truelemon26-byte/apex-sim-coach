// Where telemetry capture meets storage. Extracted from index.ts in v1.5.2 so that the exact same wiring is used by the app
// and by the "capture keeps working with no window" test.
//
// INVARIANT (tray mode relies on it): every lap and session is saved HERE, in the main process, straight to storage.
// The renderer only ever receives copies for the UI (send). Nothing on the capture path awaits a renderer round-trip,
// and the renderer buffers nothing that is needed for saving. `send` may drop or queue events while there is no window.
import type { Lap, Session } from '../../shared/types'
import type { ManagerEvents } from './manager'

export interface CaptureDeps {
  saveSession: (s: Session) => Promise<unknown>
  send: (channel: string, payload: unknown) => void
  /** Demo/simulated sessions are only stored in dev/screenshot runs. */
  fixtureAllowed: () => boolean
}

export function captureEvents(d: CaptureDeps): ManagerEvents {
  const store1 = (s: Session) => !s.demo && s.sim !== 'demo' || d.fixtureAllowed()
  return {
    frame: (f) => d.send('telemetry:frame', f),
    restart: (r) => d.send('telemetry:restart', r),
    lap: async (lap: Lap, session: Session) => {
      if (store1(session)) await d.saveSession(session) // v1.4.8: simulated (demo) sessions are never stored in a normal install
      // challenges validate from this event: the sim's lap counter/time/validity plus where and in what it was driven
      d.send('telemetry:lap', { lap: { ...lap, trace: undefined }, sessionId: session.id, laps: session.laps.length, sim: session.sim, track: session.track, trackKey: session.trackKey, car: session.car, demo: !!session.demo || session.sim === 'demo' })
      d.send('sessions:changed', null)
    },
    callout: (c) => d.send('telemetry:callout', c),
    session: async (s) => { if (s.laps.length && store1(s)) { await d.saveSession(s); d.send('sessions:changed', null) } },
    detected: (sim) => d.send('telemetry:detected', sim)
  }
}
