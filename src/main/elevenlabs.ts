// v1.5.7 ElevenLabs race-engineer voice with a permanent on-disk clip cache (request: "record samples to be played back so were not
// burning API usage with every launch").
//
// Every clip is stored under <dir>/<sha256>.mp3 where the hash covers {voiceId, modelId, voice settings, normalised text}
// (shared/voice/eleven.ts cacheKeyMaterial). The same line is fetched from ElevenLabs once, ever: later requests, across launches,
// are served from disk with zero API calls. index.json keeps per-clip metadata and the counters shown in Settings → Voice
// (clips, size, API calls made, API calls saved, characters saved).
//
// No Electron imports here (the key store takes safeStorage as a parameter) so the cache is unit-tested with a temp folder and a fake fetch.
import { createHash } from 'crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync, readdirSync } from 'fs'
import { join } from 'path'
import { cacheKeyMaterial, normaliseSpeech, type ElevenKind, type ElevenVoiceSettings } from '../shared/voice/eleven'

export interface ElevenRequest { text: string; voiceId: string; modelId: string; settings: ElevenVoiceSettings; kind: ElevenKind }
export interface ElevenEntry { text: string; voiceId: string; modelId: string; kind: ElevenKind; bytes: number; createdAt: string; hits: number; lastUsed: string }
interface ElevenIndex { version: 1; entries: Record<string, ElevenEntry>; apiCalls: number; cacheHits: number; charsGenerated: number; charsSaved: number; failures: number }
export interface ElevenStats { clips: number; bytes: number; apiCalls: number; apiCallsSaved: number; charsGenerated: number; charsSaved: number; failures: number; byKind: Record<ElevenKind, number> }
export type ElevenResult = { file: string; key: string; source: 'cache' | 'api' } | { file: null; key: string; source: 'miss' | 'error'; error?: string }
type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string> }>

export class ElevenVoiceCache {
  private idx: ElevenIndex
  private inflight = new Map<string, Promise<ElevenResult>>()
  /** v1.5.36: `fetch` is accepted for older callers/tests but is never called. Nothing in this class makes a network request. */
  constructor(private o: { dir: string; fetch?: FetchLike; getKey: () => string | null; now?: () => Date; timeoutMs?: number }) {
    mkdirSync(o.dir, { recursive: true })
    this.idx = this.load()
  }
  private get indexFile() { return join(this.o.dir, 'index.json') }
  private nowIso() { return (this.o.now?.() ?? new Date()).toISOString() }
  private load(): ElevenIndex {
    const empty: ElevenIndex = { version: 1, entries: {}, apiCalls: 0, cacheHits: 0, charsGenerated: 0, charsSaved: 0, failures: 0 }
    try {
      const j = JSON.parse(readFileSync(this.indexFile, 'utf8')) as Partial<ElevenIndex>
      const idx = { ...empty, ...j, entries: { ...(j.entries ?? {}) } }
      for (const k of Object.keys(idx.entries)) if (!existsSync(this.fileFor(k))) delete idx.entries[k] // file deleted by hand
      return idx
    } catch { return empty }
  }
  private save() {
    const tmp = this.indexFile + '.tmp'
    writeFileSync(tmp, JSON.stringify(this.idx))
    renameSync(tmp, this.indexFile)
  }
  fileFor(key: string) { return join(this.o.dir, key + '.mp3') }
  keyOf(r: Pick<ElevenRequest, 'text' | 'voiceId' | 'modelId' | 'settings'>): string {
    return createHash('sha256').update(cacheKeyMaterial(r)).digest('hex')
  }
  has(r: Pick<ElevenRequest, 'text' | 'voiceId' | 'modelId' | 'settings'>) { return existsSync(this.fileFor(this.keyOf(r))) }

  /** Disk cache only. v1.5.12 never calls out to a voice API. */
  speak(r: ElevenRequest, _o: { mayCallApi: boolean }): Promise<ElevenResult> {
    const text = normaliseSpeech(r.text)
    const key = this.keyOf({ ...r, text })
    const file = this.fileFor(key)
    if (existsSync(file)) {
      const e = this.idx.entries[key]
      if (e) { e.hits++; e.lastUsed = this.nowIso() }
      this.idx.cacheHits++
      this.idx.charsSaved += text.length
      this.saveSoon()
      return Promise.resolve({ file, key, source: 'cache' })
    }
    return Promise.resolve({ file: null, key, source: 'miss' })
  }
  private saveTimer: ReturnType<typeof setTimeout> | null = null
  private saveSoon() {
    if (this.saveTimer) return
    this.saveTimer = setTimeout(() => { this.saveTimer = null; try { this.save() } catch { /* next save retries */ } }, 1500)
    ;(this.saveTimer as { unref?: () => void }).unref?.()
  }
  flush() { if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null } this.save() }

  /** Pre-record lines (profile name, name database, core phrases): only lines not on disk call the API. */
  async precache(items: Omit<ElevenRequest, never>[], o: { mayCallApi: boolean; onProgress?: (done: number, total: number, text: string) => void }) {
    let cached = 0, generated = 0, failed = 0, skipped = 0
    const errors: string[] = []
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (this.has({ ...it, text: normaliseSpeech(it.text) })) cached++
      else skipped++
      o.onProgress?.(i + 1, items.length, it.text)
    }
    return { cached, generated, failed, skipped, errors }
  }

  stats(): ElevenStats {
    const byKind: Record<ElevenKind, number> = { name: 0, phrase: 0, line: 0 }
    let bytes = 0
    for (const e of Object.values(this.idx.entries)) { bytes += e.bytes; byKind[e.kind] = (byKind[e.kind] ?? 0) + 1 }
    return { clips: Object.keys(this.idx.entries).length, bytes, apiCalls: this.idx.apiCalls, apiCallsSaved: this.idx.cacheHits, charsGenerated: this.idx.charsGenerated, charsSaved: this.idx.charsSaved, failures: this.idx.failures, byKind }
  }
  clear() {
    for (const f of readdirSync(this.o.dir)) if (/^[0-9a-f]{64}\.mp3(\.part)?$/.test(f)) { try { unlinkSync(join(this.o.dir, f)) } catch { /* in use */ } }
    this.idx = { version: 1, entries: {}, apiCalls: this.idx.apiCalls, cacheHits: this.idx.cacheHits, charsGenerated: this.idx.charsGenerated, charsSaved: this.idx.charsSaved, failures: 0 }
    this.save()
  }
}

/** v1.5.12 does not contact a voice service. Kept so older callers still type-check. */
export async function elevenQuota(_apiKey: string, _f?: FetchLike): Promise<{ ok: true; tier: string; used: number; limit: number } | { ok: false; error: string }> {
  return { ok: false, error: 'Live voice calls are off. Narration uses the bundled clips and the local Kokoro voice.' }
}

/** The user's ElevenLabs key, encrypted with the OS key store (Electron safeStorage: DPAPI on Windows). Never sent to the renderer. */
export interface SafeStorageLike { isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string }
export class ElevenKeyStore {
  constructor(private file: string, private safe: SafeStorageLike) {}
  get(): string | null {
    try {
      if (!existsSync(this.file)) return null
      const raw = readFileSync(this.file)
      return this.safe.isEncryptionAvailable() ? this.safe.decryptString(raw).trim() || null : null
    } catch { return null }
  }
  set(key: string): { ok: boolean; error?: string } {
    const k = key.trim()
    if (!/^[A-Za-z0-9_\-]{20,128}$/.test(k)) return { ok: false, error: 'That does not look like an ElevenLabs API key.' }
    if (!this.safe.isEncryptionAvailable()) return { ok: false, error: 'Secure storage is not available on this PC, so the key was not saved.' }
    mkdirSync(join(this.file, '..'), { recursive: true })
    writeFileSync(this.file, this.safe.encryptString(k))
    return { ok: true }
  }
  clear() { try { rmSync(this.file, { force: true }) } catch { /* gone */ } }
  has() { try { return existsSync(this.file) && statSync(this.file).size > 0 } catch { return false } }
}
