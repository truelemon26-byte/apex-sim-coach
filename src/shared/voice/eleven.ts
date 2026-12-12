// v1.5.7 ElevenLabs live voice: settings and the pure rules for what may call the API (request: "record samples to be played back so
// were not burning API usage with every launch"). The client, the permanent on-disk cache and the key store live in the main process
// (src/main/elevenlabs.ts). The bundled build-time clips (resources/voiceover, shared/voice/voiceover.ts) are always tried first.
export const ELEVEN_DEFAULT_VOICE = 'WrjxnKxK0m1uiaH0uteU'
export const ELEVEN_DEFAULT_MODEL = 'eleven_multilingual_v2'
export type ElevenKind = 'name' | 'phrase' | 'line'
export interface ElevenVoiceSettings { stability: number; similarity_boost: number; style: number; use_speaker_boost: boolean }
export interface ElevenSettings {
  /** Use the ElevenLabs race-engineer voice for names and engineer lines (needs your ElevenLabs API key). Default off. */
  enabled: boolean
  /** Cache-only / offline: play only clips already on disk, never call the API. */
  cacheOnly: boolean
  /** Also voice one-off data lines (debriefs with your lap times). Each unique line costs credits once; repeats play from disk. Default off. */
  dynamicLines: boolean
  voiceId: string
  modelId: string
  voice: ElevenVoiceSettings
  /** Custom pronunciations: written name → how to say it (wins over the name database). */
  pronunciations: Record<string, string>
}
/** v1.5.9 (request: "make it so elevenlabs voice is the only narration"): ElevenLabs is the only narration engine. No Kokoro / Piper /
 * Windows / browser voice ever speaks; without a key (or offline with nothing cached) narration stays silent. */
export const ELEVEN_ONLY = true
export const DEFAULT_ELEVEN: ElevenSettings = { enabled: true, cacheOnly: false, dynamicLines: true, voiceId: ELEVEN_DEFAULT_VOICE, modelId: ELEVEN_DEFAULT_MODEL, voice: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true }, pronunciations: {} }

export function elevenSettings(s: { eleven?: Partial<ElevenSettings> } | null | undefined): ElevenSettings {
  const e = { ...DEFAULT_ELEVEN, ...(s?.eleven ?? {}), enabled: true }
  const c = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : d)
  const v = { ...DEFAULT_ELEVEN.voice, ...(e.voice ?? {}) }
  return { ...e, voiceId: (e.voiceId || '').trim() || ELEVEN_DEFAULT_VOICE, modelId: (e.modelId || '').trim() || ELEVEN_DEFAULT_MODEL, voice: { stability: c(v.stability, 0.5), similarity_boost: c(v.similarity_boost, 0.8), style: c(v.style, 0.15), use_speaker_boost: v.use_speaker_boost !== false }, pronunciations: e.pronunciations && typeof e.pronunciations === 'object' ? e.pronunciations : {} }
}

/** Same words = same clip: whitespace, curly quotes and dashes are normalised before hashing. */
export function normaliseSpeech(text: string): string {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, ' - ').replace(/\s+/g, ' ').trim()
}
/** What goes into the cache key: voice, model, voice settings and the normalised text. */
export function cacheKeyMaterial(o: { voiceId: string; modelId: string; settings: ElevenVoiceSettings; text: string }): string {
  const s = o.settings
  return JSON.stringify({ v: o.voiceId, m: o.modelId, s: [s.stability, s.similarity_boost, s.style, s.use_speaker_boost ? 1 : 0].map((x) => +Number(x).toFixed(3)), t: normaliseSpeech(o.text) })
}

/** Whether a line of this kind may be voiced by ElevenLabs at all (cache-only still plays cached clips). */
export function elevenUsable(kind: ElevenKind, s: ElevenSettings, hasKey: boolean): { use: boolean; mayCallApi: boolean } {
  // v1.5.9: always on (ElevenLabs is the only narration voice); the enabled flag from older saves is ignored
  const allowed = kind !== 'line' || s.dynamicLines
  return { use: true, mayCallApi: allowed && hasKey && !s.cacheOnly }
}
