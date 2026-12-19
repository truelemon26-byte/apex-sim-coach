// SimHub universal connector. Polls SimHub's built-in web API (GET /api/getgamedata) — the route
// SimHub's author recommends for third-party apps — so any of the 90+ games SimHub supports can
// feed Apex. Uses Node's built-in http with keep-alive; one request in flight at a time.
import http from 'http'
import type { ConnectorStatus, SimId } from '../../shared/types'
import type { Adapter, Emit } from './adapters'
import { decodeSimHub } from './decoders/simhub'

export interface SimHubTest { ok: boolean; status: string; game?: string; running?: boolean; track?: string; car?: string; fields?: number; latencyMs?: number; error?: string }

const agent = new http.Agent({ keepAlive: true, maxSockets: 1 })

/** v1.5.33: a SimHub game-data reply is a few tens of KB; anything past this is not telemetry and is dropped. */
export const SIMHUB_MAX_BODY = 4 * 1024 * 1024
export function fetchGameData(host: string, port: number, timeoutMs = 800): Promise<{ body: unknown; ms: number }> {
  const t0 = performance.now()
  return new Promise((resolve, reject) => {
    const req = http.get({ host, port, path: '/api/getgamedata', agent, timeout: timeoutMs, headers: { Accept: 'application/json' } }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode}`)) }
      const chunks: Buffer[] = []
      let size = 0
      res.on('data', (c: Buffer) => { size += c.length; if (size > SIMHUB_MAX_BODY) { res.destroy(); req.destroy(new Error('SimHub reply too large')); return } chunks.push(c) })
      res.on('end', () => { try { resolve({ body: JSON.parse(Buffer.concat(chunks).toString('utf8')), ms: performance.now() - t0 }) } catch (e) { reject(new Error('SimHub returned something that isn’t JSON')) } })
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
  })
}

export async function testSimHub(host: string, port: number): Promise<SimHubTest> {
  try {
    const { body, ms } = await fetchGameData(host, port, 1500)
    const st = decodeSimHub(body, 0)
    const nd = (body as { NewData?: Record<string, unknown> }).NewData
    return {
      ok: true, latencyMs: Math.round(ms), running: st.running, game: st.game, track: st.frame?.track, car: st.frame?.car, fields: nd ? Object.keys(nd).length : 0,
      status: st.running ? `Connected — ${st.game ?? 'game'} running` : 'Connected to SimHub — no game running yet'
    }
  } catch (e) {
    const msg = (e as Error).message
    const hint = /ECONNREFUSED/.test(msg) ? 'Nothing is listening there. Is SimHub open? Its web server runs on port 8888 by default.' : /timeout/.test(msg) ? 'SimHub didn’t answer in time — check the host/port and Windows firewall.' : msg
    return { ok: false, status: hint, error: msg }
  }
}

export class SimHubAdapter implements Adapter {
  id: SimId = 'simhub'
  name = 'SimHub (universal — 90+ games)'
  kind: ConnectorStatus['kind'] = 'http'
  private timer: NodeJS.Timeout | null = null
  private busy = false
  private lastOk = 0
  private lastData = 0
  private err = ''
  private game: string | undefined
  private failures = 0
  private lastAttempt = 0
  private t0 = performance.now()
  constructor(public host: string, public port: number, public rateHz = 30) {}

  start(emit: Emit) {
    if (this.timer) return
    const interval = Math.max(10, Math.round(1000 / Math.max(5, Math.min(60, this.rateHz))))
    const tick = async () => {
      if (this.busy) return
      // back off to 1 Hz while SimHub isn't reachable, so we don't spam connection attempts
      if (this.failures > 3 && performance.now() - this.lastAttempt < 1000) return
      this.lastAttempt = performance.now()
      this.busy = true
      try {
        const { body } = await fetchGameData(this.host, this.port)
        this.failures = 0; this.err = ''; this.lastOk = performance.now()
        const st = decodeSimHub(body, (performance.now() - this.t0) / 1000)
        this.game = st.game
        if (st.frame) { this.lastData = performance.now(); emit(st.frame) }
      } catch (e) {
        this.failures++
        this.err = (e as Error).message
      } finally { this.busy = false }
    }
    this.timer = setInterval(tick, interval)
  }

  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; agent.destroy() }

  status(): ConnectorStatus {
    const t = performance.now()
    const reachable = t - this.lastOk < 2500
    const live = t - this.lastData < 1500
    return {
      id: 'simhub', name: this.name, kind: 'http', port: this.port, game: this.game,
      state: live ? 'connected' : reachable ? 'listening' : this.timer ? (this.err && !/ECONNREFUSED|timeout/.test(this.err) ? 'error' : 'listening') : 'idle',
      detail: live ? `Receiving ${this.game ?? 'game'} data via SimHub` : reachable ? 'SimHub found — waiting for a game' : this.timer ? `Looking for SimHub at ${this.host}:${this.port}` : 'Off'
    }
  }
}
