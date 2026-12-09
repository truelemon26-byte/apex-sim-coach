import type { Settings } from '@shared/types'
import { findVoice, type VoiceChoice } from '@shared/voice/registry'

/** Mirrors a narrator choice ({engine, rawId}) into the voice settings (engine + per-engine voice). */
export function applyNarrator(settings: Settings, c: VoiceChoice): Settings {
  const v = findVoice(c)
  if (!v) return settings
  const voice = { ...settings.voice, engine: v.engine, narrator: { engine: v.engine, rawId: v.rawId } }
  if (v.engine === 'kokoro') voice.kokoroVoice = v.rawId as Settings['voice']['kokoroVoice']
  else voice.piperVoice = v.rawId as Settings['voice']['piperVoice']
  return { ...settings, voice }
}

/** The narrator in effect: explicit narrator, else derived from the engine tabs. */
export function narratorOf(voice: Settings['voice']): VoiceChoice {
  const n = voice.narrator
  if (n && findVoice(n)) return n
  return voice.engine === 'piper' ? { engine: 'piper', rawId: voice.piperVoice } : { engine: 'kokoro', rawId: voice.kokoroVoice }
}

export const currentNarrator = (settings: Settings) => narratorOf(settings.voice)
