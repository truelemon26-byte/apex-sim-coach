// Offline British voice engine: Piper neural TTS (downloaded once from Settings), a drop-in voice-pack
// format for recorded clips, and a permanent on-disk cache so every line is synthesised only once.
import { app, utilityProcess, type UtilityProcess } from 'electron'
import { createHash } from 'crypto'
import { spawn, execFile } from 'child_process'
import { createWriteStream, existsSync, mkdirSync, promises as fs, readdirSync } from 'fs'
import { join } from 'path'
import { Readable } from 'stream'
import { normalisePiperId, VOICE_REGISTRY, voiceLabel } from '../shared/voice/registry'
import { pipeline } from 'stream/promises'

// Piper release and voices pinned to exact versions so downloads stay compatible.
const PIPER_RELEASE = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/'
const VOICE_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_GB/'

/** Piper voices from the central registry, keyed by raw model id (legacy 'cori'/'northern_male' are normalised). */
export const PIPER_VOICES: Record<string, { file: string; path: string; label: string; licence: string; sizeMb: number }> = Object.fromEntries(
  VOICE_REGISTRY.filter((v) => v.engine === 'piper').map((v) => [v.rawId, { file: v.rawId, path: `${v.hfPath}/`, label: voiceLabel(v), licence: v.licence, sizeMb: v.sizeMb ?? 60 }])
)
export type PiperVoiceId = string

const base = () => {
  const d = process.env.APEX_DATA_DIR || join(app.getPath('userData'), 'apex-data')
  for (const sub of ['voice', 'voice/cache', 'voice-packs']) { const p = join(d, sub); if (!existsSync(p)) mkdirSync(p, { recursive: true }) }
  return d
}
const voiceDir = () => join(base(), 'voice')
const piperExe = () => join(voiceDir(), 'piper', process.platform === 'win32' ? 'piper.exe' : 'piper')
const modelPath = (v: PiperVoiceId) => join(voiceDir(), `${normalisePiperId(v)}.onnx`)
export const piperVoiceInstalled = (v: PiperVoiceId) => existsSync(modelPath(v)) && existsSync(modelPath(v) + '.json')
export const piperEngineInstalled = () => existsSync(piperExe())

export function packsDir() { return join(base(), 'voice-packs') }

export interface VoicePackManifest {
  id: string
  name: string
  author?: string
  licence?: string
  description?: string
  /** narration key -> audio file (relative to the pack folder), e.g. "nav.dashboard": "nav/dashboard.mp3" */
  lines?: Record<string, string>
  /** exact spoken text -> audio file, for fixed coach phrases */
  phrases?: Record<string, string>
}

export interface VoicePackInfo extends VoicePackManifest { dir: string; clipCount: number }

export function listPacks(): VoicePackInfo[] {
  const out: VoicePackInfo[] = []
  for (const name of readdirSync(packsDir(), { withFileTypes: true })) {
    if (!name.isDirectory()) continue
    const dir = join(packsDir(), name.name)
    try {
      const m = JSON.parse(require('fs').readFileSync(join(dir, 'manifest.json'), 'utf8')) as VoicePackManifest
      out.push({ ...m, id: m.id || name.name, dir, clipCount: Object.keys(m.lines ?? {}).length + Object.keys(m.phrases ?? {}).length })
    } catch { /* invalid pack */ }
  }
  return out
}

export function packClip(packId: string, key: string | undefined, text: string): string | null {
  const p = listPacks().find((x) => x.id === packId)
  if (!p) return null
  // variant keys look like "nav.dashboard.2"; fall back to the base key "nav.dashboard"
  const baseKey = key?.replace(/\.\d+$/, '')
  const rel = (key && p.lines?.[key]) || (baseKey && p.lines?.[baseKey]) || p.phrases?.[text]
  if (!rel) return null
  const file = join(p.dir, rel)
  return existsSync(file) ? file : null
}

export function piperStatus() {
  const voices = Object.fromEntries((Object.keys(PIPER_VOICES) as PiperVoiceId[]).map((v) => [v, existsSync(modelPath(v)) && existsSync(modelPath(v) + '.json')]))
  return { engine: existsSync(piperExe()), voices, platformSupported: ['win32', 'linux', 'darwin'].includes(process.platform) }
}

async function download(url: string, dest: string, onProgress?: (done: number, total: number) => void) {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}) ${url}`)
  const total = Number(res.headers.get('content-length') ?? 0)
  let done = 0
  const body = Readable.fromWeb(res.body as never)
  body.on('data', (c: Buffer) => { done += c.length; onProgress?.(done, total) })
  await pipeline(body, createWriteStream(dest + '.part'))
  await fs.rename(dest + '.part', dest)
}

function piperArchive() {
  if (process.platform === 'win32') return 'piper_windows_amd64.zip'
  if (process.platform === 'darwin') return process.arch === 'arm64' ? 'piper_macos_aarch64.tar.gz' : 'piper_macos_x64.tar.gz'
  return process.arch === 'arm64' ? 'piper_linux_aarch64.tar.gz' : 'piper_linux_x86_64.tar.gz'
}

/** One-click install of the Piper engine and a British voice. */
export async function installPiper(voice: PiperVoiceId, onProgress: (label: string, pct: number) => void) {
  const dir = voiceDir()
  if (!existsSync(piperExe())) {
    const arc = piperArchive()
    const dest = join(dir, arc)
    await download(PIPER_RELEASE + arc, dest, (d, t) => onProgress('Downloading voice engine', t ? d / t : 0))
    onProgress('Unpacking voice engine', 1)
    // bsdtar ships with Windows 10+ and extracts zip as well as tar.gz
    await new Promise<void>((res, rej) => execFile('tar', ['-xf', dest, '-C', dir], { windowsHide: true }, (e) => (e ? rej(e) : res())))
    await fs.rm(dest, { force: true })
    if (process.platform !== 'win32') await fs.chmod(piperExe(), 0o755).catch(() => {})
  }
  voice = normalisePiperId(voice)
  const v = PIPER_VOICES[voice]
  if (!existsSync(modelPath(voice))) {
    await download(VOICE_BASE + v.path + v.file + '.onnx.json', modelPath(voice) + '.json')
    await download(VOICE_BASE + v.path + v.file + '.onnx', modelPath(voice), (d, t) => onProgress(`Downloading ${v.label}`, t ? d / t : 0))
  }
  onProgress('Ready', 1)
  return piperStatus()
}

const inflight = new Map<string, Promise<string>>()

/** Synthesise (or fetch from cache) a line with Piper. Returns the cached WAV path. */
export function piperSpeak(text: string, voice: PiperVoiceId, rate: number, style?: { noiseScale?: number; noiseW?: number }): Promise<string> {
  // v1.4.4: Piper's own variation controls carry the mood (defaults 0.667 / 0.8 = the old flat read)
  const ns = Math.max(0.3, Math.min(1.2, style?.noiseScale ?? 0.667)), nw = Math.max(0.3, Math.min(1.3, style?.noiseW ?? 0.8))
  const styleKey = ns === 0.667 && nw === 0.8 ? '' : `|${ns.toFixed(2)}|${nw.toFixed(2)}`
  const key = createHash('sha1').update(`${voice}|${rate.toFixed(2)}|${text}${styleKey}`).digest('hex')
  const out = join(base(), 'voice', 'cache', `${key}.wav`)
  if (existsSync(out)) return Promise.resolve(out)
  const running = inflight.get(key)
  if (running) return running
  const p = new Promise<string>((resolve, reject) => {
    if (!existsSync(piperExe()) || !existsSync(modelPath(voice))) return reject(new Error('piper-not-installed'))
    const proc = spawn(piperExe(), ['--model', modelPath(voice), '--output_file', out + '.tmp', '--length_scale', (1 / Math.max(0.6, rate)).toFixed(2), '--sentence_silence', '0.12', '--noise_scale', ns.toFixed(3), '--noise_w', nw.toFixed(3)], { windowsHide: true, cwd: join(voiceDir(), 'piper') })
    proc.on('error', reject)
    proc.on('close', async (code) => {
      if (code === 0 && existsSync(out + '.tmp')) { await fs.rename(out + '.tmp', out); resolve(out) } else reject(new Error(`piper exited ${code}`))
    })
    proc.stdin.end(text.replace(/\s+/g, ' ').trim() + '\n')
  }).finally(() => inflight.delete(key))
  inflight.set(key, p)
  return p
}

export async function clearVoiceCache() {
  const dir = join(base(), 'voice', 'cache')
  for (const f of await fs.readdir(dir)) await fs.rm(join(dir, f), { force: true })
}

export async function writeExamplePack() {
  const dir = join(packsDir(), 'example-pack')
  if (existsSync(join(dir, 'manifest.json'))) return
  mkdirSync(dir, { recursive: true })
  const manifest: VoicePackManifest = {
    id: 'example-pack',
    name: 'Example pack (template)',
    author: 'You',
    licence: 'Your own recordings',
    description: 'Copy this folder, record clips for any keys below and list them here. Missing clips fall back to the built-in British voice (Kokoro or Piper).',
    lines: {},
    phrases: {}
  }
  await fs.writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2))
}

// ───────────────────────── Kokoro (default engine) ─────────────────────────
// Kokoro-82M (Apache-2.0) via kokoro-js + onnxruntime-node, in a utilityProcess worker.
// The ~88 MB quantised model is downloaded once from Hugging Face into apex-data/voice/kokoro.

const KOKORO_GRADES: Record<string, string> = { bf_emma: 'B-', bf_isabella: 'C', bm_george: 'C', bm_lewis: 'D+', bf_alice: 'D', bf_lily: 'D', bm_daniel: 'D', bm_fable: 'C' }
export const KOKORO_VOICES: Record<string, { label: string; grade: string }> = Object.fromEntries(
  VOICE_REGISTRY.filter((v) => v.engine === 'kokoro').map((v) => [v.rawId, { label: voiceLabel(v), grade: KOKORO_GRADES[v.rawId] ?? '' }])
)
export type KokoroVoice = string

const kokoroDir = () => join(voiceDir(), 'kokoro')
const KOKORO_MODEL_FILE = () => join(kokoroDir(), 'onnx-community', 'Kokoro-82M-v1.0-ONNX', 'onnx', 'model_quantized.onnx')

export function kokoroStatus() {
  return { installed: existsSync(KOKORO_MODEL_FILE()), loaded: workerReady, loading: !!workerStarting, error: workerError, sizeMb: 92 }
}

let worker: UtilityProcess | null = null
let workerReady = false
let workerStarting: Promise<void> | null = null
let workerError: string | null = null
let jobId = 0
const jobs = new Map<number, { resolve: (p: string) => void; reject: (e: Error) => void }>()
let progressCb: ((label: string, pct: number) => void) | null = null
const fileProgress = new Map<string, { loaded: number; total: number }>()

function startWorker(allowDownload: boolean): Promise<void> {
  if (workerReady && worker) return Promise.resolve()
  if (workerStarting) return workerStarting
  workerError = null
  workerStarting = new Promise<void>((resolve, reject) => {
    const w = utilityProcess.fork(join(__dirname, 'kokoroWorker.js'), [], { serviceName: 'Apex Kokoro TTS', stdio: 'pipe' })
    worker = w
    w.stderr?.on('data', (d: Buffer) => { const t = d.toString(); if (/error/i.test(t)) workerError = t.slice(0, 300) })
    w.on('message', (m: { type: string; id?: number; out?: string; message?: string; file?: string; loaded?: number; total?: number }) => {
      if (m.type === 'ready') { workerReady = true; resolve() }
      else if (m.type === 'progress' && m.file) {
        fileProgress.set(m.file, { loaded: m.loaded ?? 0, total: m.total ?? 0 })
        let l = 0, t = 0
        for (const v of fileProgress.values()) { l += v.loaded; t += v.total }
        progressCb?.('Downloading Kokoro voice model', t ? l / t : 0)
      } else if (m.type === 'done' && m.id !== undefined) { jobs.get(m.id)?.resolve(m.out!); jobs.delete(m.id) }
      else if (m.type === 'error') {
        if (m.id !== undefined) { jobs.get(m.id)?.reject(new Error(m.message)); jobs.delete(m.id) }
        else { workerError = m.message ?? 'Kokoro failed to load'; reject(new Error(workerError)) }
      }
    })
    w.on('exit', (code) => {
      workerReady = false; worker = null
      for (const j of jobs.values()) j.reject(new Error(`kokoro worker exited (${code})`))
      jobs.clear()
      if (workerStarting) reject(new Error(workerError ?? `kokoro worker exited (${code})`))
    })
    w.postMessage({ type: 'init', cacheDir: kokoroDir(), allowDownload })
  }).finally(() => { workerStarting = null })
  return workerStarting
}

/** Downloads (first time) and loads the Kokoro model. */
export async function installKokoro(onProgress: (label: string, pct: number) => void) {
  mkdirSync(kokoroDir(), { recursive: true })
  progressCb = onProgress
  fileProgress.clear()
  try {
    if (worker && !workerReady) { worker.kill(); worker = null }
    await startWorker(true)
    onProgress('Ready', 1)
  } finally { progressCb = null }
  return kokoroStatus()
}

/** Loads Kokoro in the background at startup (only if already downloaded) so the first line is quick. */
export function warmKokoro() {
  if (existsSync(KOKORO_MODEL_FILE())) startWorker(false).catch(() => {})
}

const kInflight = new Map<string, Promise<string>>()
export function kokoroSpeak(text: string, voice: KokoroVoice, speed: number): Promise<string> {
  const clean = text.replace(/\s+/g, ' ').trim()
  const key = createHash('sha1').update(`kokoro|${voice}|${speed.toFixed(2)}|${clean}`).digest('hex')
  const out = join(base(), 'voice', 'cache', `${key}.wav`)
  if (existsSync(out)) return Promise.resolve(out)
  const running = kInflight.get(key)
  if (running) return running
  const p = (async () => {
    if (!existsSync(KOKORO_MODEL_FILE())) throw new Error('kokoro-not-installed')
    await startWorker(false)
    const id = ++jobId
    return new Promise<string>((resolve, reject) => {
      jobs.set(id, { resolve, reject })
      worker!.postMessage({ type: 'speak', id, text: clean, voice, speed: Math.max(0.6, Math.min(1.8, speed)), out })
      setTimeout(() => { if (jobs.has(id)) { jobs.delete(id); reject(new Error('kokoro timeout')) } }, 30000)
    })
  })().finally(() => kInflight.delete(key))
  kInflight.set(key, p)
  return p
}

export function stopKokoro() { worker?.kill(); worker = null; workerReady = false }
