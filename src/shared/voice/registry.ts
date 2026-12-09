// Centralised narrator voice registry: display name -> { engine, raw id }. Used by the Profile
// Settings dropdown, Settings → Voice, the TTS router (main) and tests.
//
// Kokoro-82M v1.0 (kokoro-js 1.2.x): all 8 British voices are in the kokoro-js voice list and their
// embeddings (voices/<id>.bin) ship inside the kokoro-js package, so no separate download is needed.
// Piper: models are downloaded on demand from rhasspy/piper-voices, tag v1.0.0 (the version the
// bundled Piper 2023.11 engine is compatible with). Paths checked with HTTP 200 on 2026-12-09.

export type NarratorEngine = 'kokoro' | 'piper'
export type VoiceGroup = 'British English — Kokoro' | 'British English — Piper' | 'Regional UK'
export const VOICE_GROUPS: VoiceGroup[] = ['British English — Kokoro', 'British English — Piper', 'Regional UK']

export interface VoiceChoice { engine: NarratorEngine; rawId: string }

export interface VoiceDef extends VoiceChoice {
  /** Unique key "engine:rawId". */
  id: string
  /** Display name, e.g. "George". */
  name: string
  /** Subtle style tag shown next to the name, e.g. "British Studio (Male)". */
  style: string
  groups: VoiceGroup[]
  gender: 'male' | 'female'
  licence: string
  /** True when the licence forbids commercial use. */
  nonCommercial?: boolean
  /** Piper only: folder under en/en_GB/ on Hugging Face. */
  hfPath?: string
  sizeMb?: number
}

const K = 'British English — Kokoro' as const
const P = 'British English — Piper' as const
const R = 'Regional UK' as const
const KOKORO_LICENCE = 'Apache-2.0 (Kokoro-82M)'

const defs: Omit<VoiceDef, 'id'>[] = [
  { engine: 'kokoro', rawId: 'bm_george', name: 'George', style: 'British Studio (Male)', groups: [K], gender: 'male', licence: KOKORO_LICENCE },
  { engine: 'kokoro', rawId: 'bm_daniel', name: 'Daniel', style: 'British Broadcast (Male)', groups: [K], gender: 'male', licence: KOKORO_LICENCE },
  { engine: 'kokoro', rawId: 'bm_lewis', name: 'Lewis', style: 'British Warm (Male)', groups: [K], gender: 'male', licence: KOKORO_LICENCE },
  { engine: 'kokoro', rawId: 'bm_fable', name: 'Fable', style: 'British Narrative (Male)', groups: [K], gender: 'male', licence: KOKORO_LICENCE },
  { engine: 'kokoro', rawId: 'bf_emma', name: 'Emma', style: 'British Studio (Female)', groups: [K], gender: 'female', licence: KOKORO_LICENCE },
  { engine: 'kokoro', rawId: 'bf_alice', name: 'Alice', style: 'British Crisp (Female)', groups: [K], gender: 'female', licence: KOKORO_LICENCE },
  { engine: 'kokoro', rawId: 'bf_lily', name: 'Lily', style: 'British Soft (Female)', groups: [K], gender: 'female', licence: KOKORO_LICENCE },
  { engine: 'kokoro', rawId: 'bf_isabella', name: 'Isabella', style: 'British Expressive (Female)', groups: [K], gender: 'female', licence: KOKORO_LICENCE },
  { engine: 'piper', rawId: 'en_GB-alan-medium', name: 'Alan', style: 'Classic UK (Male)', groups: [P], gender: 'male', licence: 'All rights reserved (Mycroft AI) — not licensed for commercial use', nonCommercial: true, hfPath: 'alan/medium', sizeMb: 60 },
  { engine: 'piper', rawId: 'en_GB-northern_english_male-medium', name: 'Northern UK', style: 'Regional (Male)', groups: [P, R], gender: 'male', licence: 'CC BY-SA 4.0 (OpenSLR 83)', hfPath: 'northern_english_male/medium', sizeMb: 60 },
  { engine: 'piper', rawId: 'en_GB-alba-medium', name: 'Alba', style: 'Scottish (Female)', groups: [P, R], gender: 'female', licence: 'CC BY 4.0 (University of Edinburgh)', hfPath: 'alba/medium', sizeMb: 60 },
  { engine: 'piper', rawId: 'en_GB-cori-high', name: 'Cori', style: 'Southern UK (Female)', groups: [P], gender: 'female', licence: 'Public domain (LibriVox recordings)', hfPath: 'cori/high', sizeMb: 109 },
  { engine: 'piper', rawId: 'en_GB-jenny_dioco-medium', name: 'Jenny (Dioco)', style: 'British Clear (Female)', groups: [P], gender: 'female', licence: 'Jenny TTS Dataset licence: attribution required ("Jenny (Dioco)"); commercial use permitted', hfPath: 'jenny_dioco/medium', sizeMb: 60 }
]

export const VOICE_REGISTRY: VoiceDef[] = defs.map((d) => ({ ...d, id: `${d.engine}:${d.rawId}` }))

export const PIPER_HF_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_GB/'

export function piperModelUrls(v: VoiceDef): { onnx: string; json: string } | null {
  if (v.engine !== 'piper' || !v.hfPath) return null
  const b = `${PIPER_HF_BASE}${v.hfPath}/${v.rawId}`
  return { onnx: `${b}.onnx`, json: `${b}.onnx.json` }
}

export function findVoice(c: Partial<VoiceChoice> | null | undefined): VoiceDef | undefined {
  if (!c?.rawId) return undefined
  return VOICE_REGISTRY.find((v) => v.rawId === c.rawId && (!c.engine || v.engine === c.engine))
}

export const DEFAULT_VOICE: VoiceChoice = { engine: 'kokoro', rawId: 'bf_emma' }

/** Voices of one dropdown group, in registry order. */
export function voicesInGroup(g: VoiceGroup): VoiceDef[] {
  return VOICE_REGISTRY.filter((v) => v.groups.includes(g))
}

/** Display label "George — British Studio (Male)". */
export const voiceLabel = (v: VoiceDef) => `${v.name} — ${v.style}`

/**
 * Engine order for synthesis: the selected engine first, then the other neural engine, then system.
 * Within the fallback engine the legacy per-engine choice is used when it is a known voice.
 */
export function engineOrder(selected: VoiceChoice, fallbacks: { kokoroVoice?: string; piperVoice?: string } = {}): { engine: NarratorEngine | 'system'; rawId?: string }[] {
  const other: NarratorEngine = selected.engine === 'kokoro' ? 'piper' : 'kokoro'
  const otherId = other === 'kokoro' ? fallbacks.kokoroVoice ?? 'bf_emma' : fallbacks.piperVoice ?? 'en_GB-cori-high'
  return [{ engine: selected.engine, rawId: selected.rawId }, { engine: other, rawId: otherId }, { engine: 'system' }]
}

/** Legacy Piper ids used by v1.0/v1.1 settings. */
export const LEGACY_PIPER: Record<string, string> = { cori: 'en_GB-cori-high', northern_male: 'en_GB-northern_english_male-medium' }
export const normalisePiperId = (id: string) => LEGACY_PIPER[id] ?? id
