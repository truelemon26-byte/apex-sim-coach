// Phase 3 · C4 append-only lap storage + session index.
//
// Layout in <data>/sessions:
//   <id>.meta.json     the session without its laps (+ lap order), rewritten atomically (small)
//   <id>.laps.ndjson   one line per lap, APPENDED as laps arrive; a lap whose data changed (timing repair) is appended
//                      again and the last copy wins; a torn last line from a crash or power cut is skipped on read
//   legacy-v1/<id>.json  pre-1.5.39 single-file sessions, moved here (never deleted) once migrated
// and <data>/sessions-index.json: a lightweight summary of every session (best lap, theoretical best, consistency, seat
// time and each lap's time/validity) so start-up, the dashboard and history read ONE small file instead of parsing every
// full lap trace. index.json (the pre-1.5.39 index) is still written beside it, so an older build keeps working.
// Migration is lazy, lossless and non-destructive: the index is built from index.json on first read, and a legacy
// session file is converted the first time it is opened.
import { createHash } from 'crypto'
import { promises as fs, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { Lap, Session, SessionSummary } from '../shared/types'
import { summarise } from '../shared/analysis/laps'

export const INDEX_FILE = 'sessions-index.json'
export const LEGACY_INDEX_FILE = 'index.json'
export const LEGACY_DIR = 'legacy-v1'
export const STORE_VERSION = 2
export interface IndexedLap { n: number; t: number; valid: boolean; kind?: Lap['kind']; timing?: Lap['timing'] }
export interface IndexedSession extends SessionSummary { trackLength?: number; laps?: IndexedLap[]; store?: number }
export interface SessionIndexFile { v: number; sessions: IndexedSession[]; migratedFrom?: string; updatedAt: string }
type SessionMeta = Omit<Session, 'laps'> & { lapOrder: string[]; store: number }

const hash = (s: string) => createHash('sha1').update(s).digest('hex')
export function indexEntry(s: Session): IndexedSession {
  return { ...summarise(s), trackLength: s.trackLength, laps: s.laps.map((l) => ({ n: l.number, t: l.time, valid: l.valid, ...(l.kind ? { kind: l.kind } : {}), ...(l.timing ? { timing: l.timing } : {}) })), store: STORE_VERSION }
}
/** Index entries → the plain summaries the rest of the app (and index.json) use. */
export const toSummary = (x: IndexedSession): SessionSummary => { const { laps: _l, trackLength: _t, store: _s, ...rest } = x; return rest }

async function atomicWrite(file: string, body: string) {
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.tmp`
  await fs.writeFile(tmp, body)
  await fs.rename(tmp, file)
}
async function readText(file: string): Promise<string | null> { try { return await fs.readFile(file, 'utf8') } catch { return null } }

export class LapStore {
  /** per session: lap id → hash of what is on disk */
  private written = new Map<string, Map<string, string>>()
  private queues = new Map<string, Promise<unknown>>()
  private indexQueue: Promise<unknown> = Promise.resolve()
  private indexCache: IndexedSession[] | null = null
  private cacheRoot: string | null = null
  constructor(private root: () => string) {}
  /** The data folder can change (tests, APEX_DATA_DIR): caches belong to one folder. */
  private sync() { const r = this.root(); if (r !== this.cacheRoot) { this.cacheRoot = r; this.indexCache = null; this.written.clear() } }

  get dir() { const d = join(this.root(), 'sessions'); if (!existsSync(d)) mkdirSync(d, { recursive: true }); return d }
  private metaFile(id: string) { return join(this.dir, `${id}.meta.json`) }
  private lapsFile(id: string) { return join(this.dir, `${id}.laps.ndjson`) }
  private legacyFile(id: string) { return join(this.dir, `${id}.json`) }
  private legacyMoved(id: string) { return join(this.dir, LEGACY_DIR, `${id}.json`) }

  private serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = key === '__index' ? this.indexQueue : this.queues.get(key) ?? Promise.resolve()
    const next = prev.catch(() => {}).then(fn)
    if (key === '__index') this.indexQueue = next.catch(() => {})
    else { this.queues.set(key, next); next.finally(() => { if (this.queues.get(key) === next) this.queues.delete(key) }).catch(() => {}) }
    return next
  }

  // ───────────── index
  async readIndex(): Promise<IndexedSession[]> {
    this.sync()
    if (this.indexCache) return this.indexCache
    const text = await readText(join(this.root(), INDEX_FILE))
    if (text != null) {
      try { const f = JSON.parse(text) as SessionIndexFile; if (f && Array.isArray(f.sessions)) return (this.indexCache = f.sessions) } catch { /* damaged: rebuilt below from index.json */ }
    }
    // first run of the new store (or a damaged index): build it from the pre-1.5.39 index.json, no lap files parsed
    let legacy: SessionSummary[] = []
    const lt = await readText(join(this.root(), LEGACY_INDEX_FILE))
    if (lt != null) { try { const v = JSON.parse(lt.replace(/^\uFEFF/, '')); if (Array.isArray(v)) legacy = v } catch { legacy = [] } }
    let list: IndexedSession[] = legacy.map((x) => ({ ...x }))
    // a damaged sessions-index.json with no usable index.json: rebuilt from the session files themselves (slow, rare).
    // v1.5.39 full audit: also when index.json is missing or damaged but session files exist (an interrupted write or a
    // copied data folder). Before, those sessions vanished from history for good and the empty index was written over it.
    if (!legacy.length) list = await this.rebuildFromDisk()
    if (lt != null || text != null || list.length) await this.writeIndex(list, lt != null && legacy.length ? LEGACY_INDEX_FILE : undefined)
    return (this.indexCache = list)
  }
  private async rebuildFromDisk(): Promise<IndexedSession[]> {
    let names: string[] = []
    try { names = await fs.readdir(this.dir) } catch { return [] }
    const ids = new Set(names.filter((f) => f.endsWith('.meta.json')).map((f) => f.slice(0, -'.meta.json'.length)))
    for (const f of names) if (f.endsWith('.json') && !f.endsWith('.meta.json') && !f.includes('.corrupt-')) ids.add(f.slice(0, -5))
    const out: IndexedSession[] = []
    for (const id of ids) { const s = await this.loadUnqueued(id, false); if (s) out.push(indexEntry(s)) }
    return out
  }
  private async writeIndex(list: IndexedSession[], migratedFrom?: string) {
    const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date))
    this.indexCache = sorted
    const f: SessionIndexFile = { v: STORE_VERSION, sessions: sorted, updatedAt: new Date().toISOString(), ...(migratedFrom ? { migratedFrom } : {}) }
    await atomicWrite(join(this.root(), INDEX_FILE), JSON.stringify(f))
    await atomicWrite(join(this.root(), LEGACY_INDEX_FILE), JSON.stringify(sorted.map(toSummary)))
  }
  private updateIndex(fn: (list: IndexedSession[]) => IndexedSession[]) {
    return this.serial('__index', async () => { const next = fn(await this.readIndex()); await this.writeIndex(next) })
  }
  /** Drop the in-memory copy (tests / another process changed the files). */
  invalidate() { this.indexCache = null; this.written.clear() }

  // ───────────── sessions
  /** Save a session: meta rewritten, only new or changed laps appended, index updated. */
  save(s: Session): Promise<IndexedSession> {
    this.sync()
    return this.serial(s.id, async () => {
      const known = this.written.get(s.id) ?? (await this.lapHashes(s.id))
      const lines: string[] = []
      const next = new Map(known)
      for (const lap of s.laps) {
        const body = JSON.stringify(lap)
        const h = hash(body)
        if (known.get(lap.id) === h) continue
        lines.push(`{"op":"lap","lap":${body}}`)
        next.set(lap.id, h)
      }
      const ids = new Set(s.laps.map((l) => l.id))
      for (const id of known.keys()) if (!ids.has(id)) { lines.push(JSON.stringify({ op: 'drop', id })); next.delete(id) }
      if (lines.length) await fs.appendFile(this.lapsFile(s.id), lines.join('\n') + '\n')
      else if (!existsSync(this.lapsFile(s.id))) await fs.writeFile(this.lapsFile(s.id), '')
      const { laps, ...rest } = s
      const meta: SessionMeta = { ...rest, lapOrder: laps.map((l) => l.id), store: STORE_VERSION }
      await atomicWrite(this.metaFile(s.id), JSON.stringify(meta))
      this.written.set(s.id, next)
      const entry = indexEntry(s)
      await this.updateIndex((list) => [...list.filter((x) => x.id !== s.id), entry])
      return entry
    })
  }

  /** Hashes of the laps already on disk (first save of a session in this run). */
  private async lapHashes(id: string): Promise<Map<string, string>> {
    const m = new Map<string, string>()
    const laps = await this.readLaps(id)
    for (const [lid, lap] of laps) m.set(lid, hash(JSON.stringify(lap)))
    return m
  }
  private async readLaps(id: string): Promise<Map<string, Lap>> {
    const out = new Map<string, Lap>()
    const text = await readText(this.lapsFile(id))
    if (!text) return out
    for (const line of text.split('\n')) {
      if (!line.trim()) continue
      try {
        const r = JSON.parse(line) as { op: 'lap'; lap: Lap } | { op: 'drop'; id: string }
        if (r.op === 'lap' && r.lap && typeof r.lap.id === 'string') { out.delete(r.lap.id); out.set(r.lap.id, r.lap) }
        else if (r.op === 'drop') out.delete(r.id)
      } catch { /* torn line from an interrupted append: skipped */ }
    }
    return out
  }

  /** Load a full session (new layout first, else a legacy file, migrated on this first read). */
  load(id: string): Promise<Session | null> {
    this.sync()
    return this.serial(id, () => this.loadUnqueued(id))
  }
  private async loadUnqueued(id: string, updateIdx = true): Promise<Session | null> {
    {
      const mt = await readText(this.metaFile(id))
      if (mt != null) {
        try {
          const meta = JSON.parse(mt) as SessionMeta
          const laps = await this.readLaps(id)
          const order = Array.isArray(meta.lapOrder) ? meta.lapOrder : [...laps.keys()]
          const { lapOrder: _o, store: _s, ...rest } = meta
          return { ...(rest as Omit<Session, 'laps'>), laps: order.map((x) => laps.get(x)).filter((l): l is Lap => !!l) }
        } catch { /* damaged meta: fall through to a legacy copy if one exists */ }
      }
      const lt = (await readText(this.legacyFile(id))) ?? (mt == null ? null : await readText(this.legacyMoved(id)))
      if (lt == null) return null
      let s: Session
      try { s = JSON.parse(lt.replace(/^\uFEFF/, '')) as Session } catch (err) {
        const keep = this.legacyFile(id).replace(/\.json$/i, '') + `.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
        try { await fs.copyFile(this.legacyFile(id), keep) } catch { /* best effort */ }
        console.error(`[apex] session ${id} could not be read (${(err as Error).message}); kept a copy at ${keep}`)
        return null
      }
      if (!s || !Array.isArray(s.laps)) return null
      await this.migrateLegacy(id, s, updateIdx).catch((e) => console.warn(`[apex] session ${id}: migration to the lap store failed, the original stays in place`, e))
      return s
    }
  }

  /** Lossless conversion of one legacy file; the original is moved to sessions/legacy-v1/ only after the new copy is verified. */
  private async migrateLegacy(id: string, s: Session, updateIdx = true) {
    const lines = s.laps.map((l) => `{"op":"lap","lap":${JSON.stringify(l)}}`)
    await atomicWrite(this.lapsFile(id), lines.length ? lines.join('\n') + '\n' : '')
    const { laps, ...rest } = s
    await atomicWrite(this.metaFile(id), JSON.stringify({ ...rest, lapOrder: laps.map((l) => l.id), store: STORE_VERSION } satisfies SessionMeta))
    const back = await this.readLaps(id)
    if (back.size !== new Set(laps.map((l) => l.id)).size) throw new Error('verification failed')
    this.written.set(id, new Map(laps.map((l) => [l.id, hash(JSON.stringify(l))])))
    const legacyDir = join(this.dir, LEGACY_DIR)
    if (!existsSync(legacyDir)) mkdirSync(legacyDir, { recursive: true })
    if (existsSync(this.legacyFile(id))) await fs.rename(this.legacyFile(id), this.legacyMoved(id))
    if (!updateIdx) return
    const entry = indexEntry(s)
    await this.updateIndex((list) => list.some((x) => x.id === id) ? list.map((x) => (x.id === id ? { ...x, ...entry } : x)) : list)
  }

  /** Delete every file of a session (new layout, legacy and migrated copies). */
  remove(id: string): Promise<void> {
    this.sync()
    return this.serial(id, async () => {
      for (const f of [this.metaFile(id), this.lapsFile(id), this.legacyFile(id), this.legacyMoved(id)]) await fs.rm(f, { force: true })
      this.written.delete(id)
      await this.updateIndex((list) => list.filter((x) => x.id !== id))
    })
  }

  /** Rewrite a session's lap file with only the current copy of each lap (drops superseded lines). */
  compact(id: string): Promise<{ before: number; after: number }> {
    return this.serial(id, async () => {
      const text = (await readText(this.lapsFile(id))) ?? ''
      const before = text.split('\n').filter((x) => x.trim()).length
      const laps = await this.readLaps(id)
      const lines = [...laps.values()].map((l) => `{"op":"lap","lap":${JSON.stringify(l)}}`)
      await atomicWrite(this.lapsFile(id), lines.length ? lines.join('\n') + '\n' : '')
      return { before, after: lines.length }
    })
  }
}
