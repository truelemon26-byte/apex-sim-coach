// Offline British voice engine: Piper neural TTS (downloaded once from Settings), a drop-in voice-pack
// format for recorded clips, and a permanent on-disk cache so every line is synthesised only once.
import { app } from 'electron'
import { createHash } from 'crypto'
import { spawn, execFile } from 'child_process'
import { createWriteStream, existsSync, mkdirSync, promises as fs, readdirSync } from 'fs'
import { join } from 'path'
import { Readable } from 'stream'
import { pipeline } from 'stream/promises'

// Piper release and voices pinned to exact versions so downloads stay compatible.
const PIPER_RELEASE = 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/'
const VOICE_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_GB/'

export const PIPER_VOICES = {
  cori: { file: 'en_GB-cori-high', path: 'cori/high/', label: 'Cori — British female (high quality)', licence: 'Public domain (LibriVox recordings)', sizeMb: 109 },
  northern_male: { file: 'en_GB-northern_english_male-medium', path: 'northern_english_male/medium/', label: 'Northern English male', licence: 'CC BY-SA 4.0 (OpenSLR 83)', sizeMb: 60 }
} as const
export type PiperVoiceId = keyof typeof PIPER_VOICES

const base = () => {
  const d = process.env.APEX_DATA_DIR || join(app.getPath('userData'), 'apex-data')
  for (const sub of ['voice', 'voice/cache', 'voice-packs']) { const p = join(d, sub); if (!existsSync(p)) mkdirSync(p, { recursive: true }) }
  return d
}
const voiceDir = () => join(base(), 'voice')
const piperExe = () => join(voiceDir(), 'piper', process.platform === 'win32' ? 'piper.exe' : 'piper')
const modelPath = (v: PiperVoiceId) => join(voiceDir(), `${PIPER_VOICES[v].file}.onnx`)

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
  const rel = (key && p.lines?.[key]) || p.phrases?.[text]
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
export function piperSpeak(text: string, voice: PiperVoiceId, rate: number): Promise<string> {
  const key = createHash('sha1').update(`${voice}|${rate.toFixed(2)}|${text}`).digest('hex')
  const out = join(base(), 'voice', 'cache', `${key}.wav`)
  if (existsSync(out)) return Promise.resolve(out)
  const running = inflight.get(key)
  if (running) return running
  const p = new Promise<string>((resolve, reject) => {
    if (!existsSync(piperExe()) || !existsSync(modelPath(voice))) return reject(new Error('piper-not-installed'))
    const proc = spawn(piperExe(), ['--model', modelPath(voice), '--output_file', out + '.tmp', '--length_scale', (1 / Math.max(0.6, rate)).toFixed(2), '--sentence_silence', '0.12'], { windowsHide: true, cwd: join(voiceDir(), 'piper') })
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
    description: 'Copy this folder, record clips for any keys below and list them here. Missing clips fall back to the British Piper voice.',
    lines: {},
    phrases: {}
  }
  await fs.writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2))
}
