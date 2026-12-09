// Kokoro TTS worker (Electron utilityProcess). Runs the 82M-parameter Kokoro model on CPU via
// onnxruntime-node so synthesis never blocks the main process or the UI.
// Messages in:  { type: 'init', cacheDir, allowDownload } | { type: 'speak', id, text, voice, speed, out }
// Messages out: { type: 'progress', file, loaded, total } | { type: 'ready' } | { type: 'done', id, out, ms, seconds } | { type: 'error', id?, message }
import { writeFileSync, renameSync } from 'fs'

type Msg =
  | { type: 'init'; cacheDir: string; allowDownload: boolean }
  | { type: 'speak'; id: number; text: string; voice: string; speed: number; out: string }

const port = (process as unknown as { parentPort: { on: (e: 'message', cb: (ev: { data: Msg }) => void) => void; postMessage: (m: unknown) => void } }).parentPort
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let tts: any = null
let loading: Promise<void> | null = null
const queue: Extract<Msg, { type: 'speak' }>[] = []
let busy = false

async function init(cacheDir: string, allowDownload: boolean) {
  if (tts) return
  if (loading) return loading
  loading = (async () => {
    const tf = await import('@huggingface/transformers')
    tf.env.cacheDir = cacheDir
    tf.env.allowRemoteModels = allowDownload
    tf.env.allowLocalModels = true
    const { KokoroTTS } = await import('kokoro-js')
    tts = await KokoroTTS.from_pretrained(MODEL, {
      dtype: 'q8', device: 'cpu',
      progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === 'progress') port.postMessage({ type: 'progress', file: p.file, loaded: p.loaded ?? 0, total: p.total ?? 0 })
      }
    })
    port.postMessage({ type: 'ready' })
  })().catch((e) => { loading = null; throw e })
  return loading
}

function wav(samples: Float32Array, rate: number): Buffer {
  const buf = Buffer.alloc(44 + samples.length * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write('WAVE', 8)
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(samples.length * 2, 40)
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2)
  return buf
}

/** Trim leading/trailing near-silence so lines start promptly. */
function trim(a: Float32Array, rate: number): Float32Array {
  const thr = 0.01
  let s = 0, e = a.length - 1
  while (s < e && Math.abs(a[s]) < thr) s++
  while (e > s && Math.abs(a[e]) < thr) e--
  s = Math.max(0, s - Math.round(rate * 0.02))
  e = Math.min(a.length - 1, e + Math.round(rate * 0.08))
  return a.subarray(s, e + 1)
}

async function pump() {
  if (busy) return
  busy = true
  while (queue.length) {
    const job = queue.shift()!
    try {
      if (!tts) throw new Error('kokoro-not-loaded')
      const t0 = Date.now()
      const audio = await tts.generate(job.text, { voice: job.voice, speed: job.speed })
      const rate = audio.sampling_rate as number
      const samples = trim(audio.audio as Float32Array, rate)
      writeFileSync(job.out + '.tmp', wav(samples, rate))
      renameSync(job.out + '.tmp', job.out)
      port.postMessage({ type: 'done', id: job.id, out: job.out, ms: Date.now() - t0, seconds: samples.length / rate })
    } catch (e) {
      port.postMessage({ type: 'error', id: job.id, message: (e as Error).message })
    }
  }
  busy = false
}

port.on('message', async (ev) => {
  const m = ev.data
  if (m.type === 'init') {
    try { await init(m.cacheDir, m.allowDownload) } catch (e) { port.postMessage({ type: 'error', message: (e as Error).message }) }
  } else if (m.type === 'speak') {
    queue.push(m)
    pump()
  }
})
