// v1.5.33 telemetry health: what the capture pipeline is doing, in numbers, for the log and the status line.
// Pure (no Electron), so the tests drive it with their own clock.

export type HealthState = 'idle' | 'live' | 'paused' | 'stale' | 'recovering'
export interface TelemetryHealthSnapshot {
  state: HealthState
  source: string | null
  hz: number
  frames: number
  lastFrameAgoMs: number | null
  repairedFrames: number
  rejectedFrames: number
  adapterErrors: number
  consumerErrors: number
  reconnects: number
  lastError: string | null
  lastErrorAgoMs: number | null
  startedAt: number
}

/** Frames this long apart with the sim still running = stale. */
export const HEALTH_STALE_MS = 3000

export class TelemetryHealth {
  private frames = 0
  private windowFrames = 0
  private windowStart: number
  private hz = 0
  private lastFrame = 0
  private source: string | null = null
  private paused = false
  private repaired = 0
  private rejected = 0
  private adapterErrors = 0
  private consumerErrors = 0
  private reconnects = 0
  private lastError: string | null = null
  private lastErrorAt = 0
  private recovering = false
  readonly startedAt: number
  constructor(private now: () => number = () => Date.now()) { this.startedAt = this.now(); this.windowStart = this.startedAt }
  frame(source: string, o: { repaired?: boolean; paused?: boolean } = {}) {
    const t = this.now()
    this.frames++; this.windowFrames++
    this.lastFrame = t
    this.source = source
    this.paused = !!o.paused
    this.recovering = false
    if (o.repaired) this.repaired++
    const span = t - this.windowStart
    if (span >= 2000) { this.hz = Math.round((this.windowFrames / (span / 1000)) * 10) / 10; this.windowFrames = 0; this.windowStart = t }
  }
  reject() { this.rejected++ }
  error(where: string, message: string, kind: 'adapter' | 'consumer' = 'adapter') {
    if (kind === 'adapter') this.adapterErrors++; else this.consumerErrors++
    this.lastError = (where + ': ' + message).slice(0, 300)
    this.lastErrorAt = this.now()
  }
  reconnect() { this.reconnects++; this.recovering = true }
  snapshot(): TelemetryHealthSnapshot {
    const t = this.now()
    const ago = this.lastFrame ? t - this.lastFrame : null
    const state: HealthState = this.recovering ? 'recovering' : ago == null ? 'idle' : ago > 60000 ? 'idle' : ago > HEALTH_STALE_MS ? 'stale' : this.paused ? 'paused' : 'live'
    return {
      state, source: this.source, hz: ago != null && ago <= HEALTH_STALE_MS ? this.hz : 0, frames: this.frames, lastFrameAgoMs: ago,
      repairedFrames: this.repaired, rejectedFrames: this.rejected, adapterErrors: this.adapterErrors, consumerErrors: this.consumerErrors,
      reconnects: this.reconnects, lastError: this.lastError, lastErrorAgoMs: this.lastError ? t - this.lastErrorAt : null, startedAt: this.startedAt
    }
  }
}

/** One short British-English line for a connector status, e.g. "60 Hz · 2 reconnects". Empty when there is nothing to say. */
export function healthLine(h: TelemetryHealthSnapshot): string {
  const parts: string[] = []
  if (h.state === 'live' && h.hz > 0) parts.push(Math.round(h.hz) + ' Hz')
  if (h.state === 'stale') parts.push('data paused')
  if (h.state === 'recovering') parts.push('reconnecting')
  if (h.reconnects) parts.push(h.reconnects + ' reconnect' + (h.reconnects === 1 ? '' : 's'))
  return parts.join(' · ')
}

/** Exponential backoff for re-opening a dropped shared-memory mapping or helper. */
export class Backoff {
  private attempt = 0
  private nextAt = 0
  constructor(private minMs = 250, private maxMs = 8000, private factor = 2) {}
  /** True when a retry is allowed now. */
  due(now: number) { return now >= this.nextAt }
  /** Record a failed attempt; returns the delay before the next one. */
  fail(now: number): number {
    const delay = Math.min(this.maxMs, this.minMs * Math.pow(this.factor, this.attempt))
    this.attempt++
    this.nextAt = now + delay
    return delay
  }
  reset() { this.attempt = 0; this.nextAt = 0 }
  get attempts() { return this.attempt }
}
