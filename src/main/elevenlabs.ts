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

export const ELEVEN_API = 'https://api.elevenlabs.io'
export interface ElevenRequest { text: string; voiceId: string; modelId: string; settings: ElevenVoiceSettings; kind: ElevenKind }
export interface ElevenEntry { text: string; voiceId: string; modelId: string; kind: ElevenKind; bytes: number; createdAt: string; hits: number; lastUsed: string }
interface ElevenIndex { version: 1; entries: Record<string, ElevenEntry>; apiCalls: number; cacheHits: number; charsGenerated: number; charsSaved: number; failures: number }
export interface ElevenStats { clips: number; bytes: number; apiCalls: number; apiCallsSaved: number; charsGenerated: number; charsSaved: number; failures: number; byKind: Record<ElevenKind, number> }
export type ElevenResult = { file: string; key: string; source: 'cache' | 'api' } | { file: null; key: string; source: 'miss' | 'error'; error?: string }
type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string> }>

export class ElevenVoiceCache {
  private idx: ElevenIndex
  private inflight = new Map<string, Promise<ElevenResult>>()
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

  /** The clip for a line: from disk when cached (0 API calls), else fetched once if allowed. */
  speak(r: ElevenRequest, o: { mayCallApi: boolean }): Promise<ElevenResult> {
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
    if (!text || !o.mayCallApi) return Promise.resolve({ file: null, key, source: 'miss' })
    const apiKey = this.o.getKey()
    if (!apiKey) return Promise.resolve({ file: null, key, source: 'miss' })
    let p = this.inflight.get(key)
    if (!p) {
      p = this.fetchClip({ ...r, text }, key, apiKey).finally(() => this.inflight.delete(key))
      this.inflight.set(key, p)
    }
    return p
  }
  private async fetchClip(r: ElevenRequest, key: string, apiKey: string): Promise<ElevenResult> {
    const f = this.o.fetch ?? (globalThis.fetch as unknown as FetchLike)
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), this.o.timeoutMs ?? 30000)
    try {
      this.idx.apiCalls++
      const res = await f(`${ELEVEN_API}/v1/text-to-speech/${encodeURIComponent(r.voiceId)}?output_format=mp3_44100_128`, {
        method: 'POST', signal: ctl.signal,
        headers: { 'xi-api-key': apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' },
        body: JSON.stringify({ text: r.text, model_id: r.modelId, voice_settings: r.settings })
      })
      if (!res.ok) {
        this.idx.failures++
        this.save()
        const msg = (await res.text().catch(() => '')).slice(0, 200)
        return { file: null, key, source: 'error', error: `ElevenLabs ${res.status}${msg ? `: ${msg}` : ''}` }
      }
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 64) { this.idx.failures++; this.save(); return { file: null, key, source: 'error', error: 'ElevenLabs returned an empty clip' } }
      const file = this.fileFor(key)
      writeFileSync(file + '.part', buf)
      renameSync(file + '.part', file)
      const now = this.nowIso()
      this.idx.entries[key] = { text: r.text, voiceId: r.voiceId, modelId: r.modelId, kind: r.kind, bytes: buf.length, createdAt: now, hits: 0, lastUsed: now }
      this.idx.charsGenerated += r.text.length
      this.save()
      return { file, key, source: 'api' }
    } catch (e) {
      this.idx.failures++
      this.save()
      return { file: null, key, source: 'error', error: (e as Error).name === 'AbortError' ? 'ElevenLabs timed out' : (e as Error).message }
    } finally { clearTimeout(t) }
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
      else if (!o.mayCallApi) skipped++
      else {
        const r = await this.speak(it, { mayCallApi: true })
        if (r.source === 'api') generated++
        else if (r.source === 'cache') cached++
        else { failed++; if (r.source === 'error' && r.error && errors.length < 3) errors.push(r.error) }
        if (r.source === 'error' && /\b(401|403|429)\b/.test((r as { error?: string }).error ?? '')) { skipped += items.length - i - 1; break } // bad key / quota: stop
      }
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

/** Remaining character quota for the key (not a TTS call: no credits used). */
export async function elevenQuota(apiKey: string, f: FetchLike = globalThis.fetch as unknown as FetchLike): Promise<{ ok: true; tier: string; used: number; limit: number } | { ok: false; error: string }> {
  try {
    const r = await f(`${ELEVEN_API}/v1/user/subscription`, { method: 'GET', headers: { 'xi-api-key': apiKey } })
    if (!r.ok) return { ok: false, error: r.status === 401 ? 'ElevenLabs rejected the key (401).' : `ElevenLabs answered ${r.status}.` }
    const j = JSON.parse(await r.text()) as { tier?: string; character_count?: number; character_limit?: number }
    return { ok: true, tier: j.tier ?? 'unknown', used: j.character_count ?? 0, limit: j.character_limit ?? 0 }
  } catch (e) { return { ok: false, error: (e as Error).message } }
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
