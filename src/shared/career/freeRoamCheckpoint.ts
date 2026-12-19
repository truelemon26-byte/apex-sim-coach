// v1.5.33 Free Roam mileage checkpoints. The main process writes the live odometer to disk every 30 s (and on
// quit), so quitting from the tray, an app crash or AC closing mid-drive never loses the miles already driven.
// The checkpoint is consumed exactly once: by the drive's own result, or (when that result can never arrive)
// claimed on the next start. Claiming deletes it, so the same miles are never counted twice.

export interface OdoCheckpoint { v: 1; tagId: string; mapKey: string | null; carUid: string | null; metres: number; startedAt: number; savedAt: number }

export const ODO_CHECKPOINT_MS = 30000

export function parseCheckpoint(raw: unknown): OdoCheckpoint | null {
  if (!raw || typeof raw !== 'object') return null
  const c = raw as OdoCheckpoint
  if (c.v !== 1 || typeof c.tagId !== 'string' || !c.tagId || typeof c.metres !== 'number' || !Number.isFinite(c.metres) || c.metres < 0) return null
  return { v: 1, tagId: c.tagId, mapKey: typeof c.mapKey === 'string' ? c.mapKey : null, carUid: typeof c.carUid === 'string' ? c.carUid : null, metres: c.metres, startedAt: Number(c.startedAt) || 0, savedAt: Number(c.savedAt) || 0 }
}

/** Metres for a drive's result: the larger of the live odometer and its checkpoint (never the sum). */
export function settleMetres(live: number | undefined, cp: OdoCheckpoint | null, tagId: string): number | undefined {
  const saved = cp && cp.tagId === tagId ? cp.metres : undefined
  if (live === undefined && saved === undefined) return undefined
  return Math.round(Math.max(live ?? 0, saved ?? 0))
}

/** Writes the odometer at most every intervalMs, and only when it has moved. */
export class OdoCheckpointer {
  private cp: OdoCheckpoint | null = null
  private lastWrite = 0
  private lastMetres = -1
  constructor(private io: { write: (cp: OdoCheckpoint | null) => Promise<void> | void }, private intervalMs = ODO_CHECKPOINT_MS, private now: () => number = () => Date.now()) {}
  start(tagId: string, meta: { mapKey?: string | null; carUid?: string | null } = {}) {
    const t = this.now()
    this.cp = { v: 1, tagId, mapKey: meta.mapKey ?? null, carUid: meta.carUid ?? null, metres: 0, startedAt: t, savedAt: t }
    this.lastWrite = t; this.lastMetres = -1
  }
  get current(): OdoCheckpoint | null { return this.cp }
  /** Feed the live odometer; returns true when a checkpoint was written. */
  update(metres: number, force = false): boolean {
    if (!this.cp || !Number.isFinite(metres)) return false
    this.cp.metres = Math.max(this.cp.metres, metres)
    const t = this.now()
    if (!force && t - this.lastWrite < this.intervalMs) return false
    if (Math.round(this.cp.metres) === Math.round(this.lastMetres)) return false
    this.cp.savedAt = t
    this.lastWrite = t
    this.lastMetres = this.cp.metres
    try { const r = this.io.write({ ...this.cp }); if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {}) } catch { /* next tick tries again */ }
    return true
  }
  flush() { return this.cp ? this.update(this.cp.metres, true) : false }
  clear() { this.cp = null; this.lastMetres = -1; try { const r = this.io.write(null); if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {}) } catch { /* ignore */ } }
}
