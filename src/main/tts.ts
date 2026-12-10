// Unified TTS service. Every narration and coach line goes through synthesizeSpeech(text, voiceId, engine),
// which tries: voice-pack clip -> selected engine -> the other neural engine -> null (renderer: system voice).
// A Piper model that isn't downloaded yet is fetched from Hugging Face on first use (progress events).
import { piperSpeak, kokoroSpeak, kokoroStatus, packClip, piperEngineInstalled, piperVoiceInstalled, installPiper } from './voice'
import { engineOrder, findVoice, normalisePiperId, type NarratorEngine } from '../shared/voice/registry'

export interface SynthRequest {
  text: string
  key?: string
  pack?: string
  rate: number
  /** Legacy per-engine choices, used for the fallback engine. */
  kokoroVoice?: string
  piperVoice?: string
  /** 'system' skips neural engines entirely. */
  engine?: NarratorEngine | 'system'
  /** v1.4.4: delivery for the line (speed multiplier + Piper variation) */
  style?: { speed?: number; noiseScale?: number; noiseW?: number }
}

export interface SynthResult {
  file: string | null
  engine: string
  /** Engines tried and why they were skipped (for diagnostics / UI error). */
  notes: string[]
}

type Progress = (label: string, pct: number, voice?: string) => void
const downloading = new Map<string, Promise<void>>()

/** Downloads a Piper model (+ the Piper engine) if missing. De-duplicated per voice. */
export function ensurePiperVoice(rawId: string, onProgress: Progress): Promise<void> {
  const id = normalisePiperId(rawId)
  const def = findVoice({ engine: 'piper', rawId: id })
  if (!def) return Promise.reject(new Error(`Unknown Piper voice ${rawId}`))
  if (piperEngineInstalled() && piperVoiceInstalled(id)) return Promise.resolve()
  const running = downloading.get(id)
  if (running) return running
  const p = installPiper(id, (label, pct) => onProgress(label, pct, id)).then(() => undefined).finally(() => downloading.delete(id))
  downloading.set(id, p)
  return p
}

/** Auto-download in the background (when a voice is selected); failures are reported via onError. */
export function prefetchPiperVoice(rawId: string, onProgress: Progress, onError: (e: Error) => void) {
  ensurePiperVoice(rawId, onProgress).catch((e) => onError(e as Error))
}

export async function synthesizeSpeech(text: string, voiceId: string | undefined, engine: NarratorEngine | 'system' | undefined, req: Partial<Omit<SynthRequest, 'text' | 'engine'>> & { rate: number }, onProgress: Progress = () => {}): Promise<SynthResult> {
  const notes: string[] = []
  const clip = req.pack && req.pack !== 'default' ? packClip(req.pack, req.key, text) : null
  if (clip) return { file: clip, engine: 'pack', notes }
  if (engine === 'system') return { file: null, engine: 'system', notes }
  const sel = findVoice({ engine, rawId: voiceId }) ?? findVoice({ rawId: voiceId }) ?? { engine: (engine ?? 'kokoro') as NarratorEngine, rawId: voiceId ?? 'bf_emma' }
  const order = engineOrder({ engine: sel.engine, rawId: sel.rawId }, { kokoroVoice: req.kokoroVoice, piperVoice: req.piperVoice ? normalisePiperId(req.piperVoice) : undefined })
  for (const step of order) {
    try {
      if (step.engine === 'kokoro') {
        if (!kokoroStatus().installed) { notes.push('kokoro: not installed'); continue }
        const f = await kokoroSpeak(text, step.rawId ?? 'bf_emma', req.rate * (req.style?.speed ?? 1))
        return { file: f, engine: 'kokoro', notes }
      }
      if (step.engine === 'piper') {
        const id = normalisePiperId(step.rawId ?? 'en_GB-cori-high')
        if (!piperEngineInstalled() || !piperVoiceInstalled(id)) {
          // only auto-download the voice the user actually selected; the fallback must be instant
          if (step !== order[0]) { notes.push(`piper: ${id} not installed`); continue }
          await ensurePiperVoice(id, onProgress)
        }
        const f = await piperSpeak(text, id, req.rate * (req.style?.speed ?? 1), req.style)
        return { file: f, engine: 'piper', notes }
      }
    } catch (e) {
      notes.push(`${step.engine}: ${(e as Error).message}`)
    }
  }
  return { file: null, engine: 'system', notes }
}
