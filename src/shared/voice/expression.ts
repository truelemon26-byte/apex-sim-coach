// v1.4.4: expressive delivery for the offline voices. Kokoro and Piper (the bundled neural engines) don't
// read SSML, and the Web Speech fallback ignores it in Chromium, so "prosody" is done the ways each engine
// does support: speaking speed (Kokoro speed / Piper length_scale), Piper's variation controls
// (noise_scale / noise_w), punctuation the models respond to, and a small pitch/level lift on playback.
// Room sound is a Web Audio ConvolverNode fed a generated impulse response (see impulseResponse()).
// Live spotter calls are always short and dry so they stay clear at speed.

export type Mood = 'excited' | 'calm' | 'urgent' | 'spotter' | 'neutral'
export type Expressiveness = 'off' | 'natural' | 'lively'
export type ReverbLevel = 'off' | 'subtle' | 'arena'
export type SpeakPriority = 'nav' | 'coach' | 'callout'

export const EXPRESSIVENESS_LABEL: Record<Expressiveness, string> = { off: 'Off (flat, as before)', natural: 'Natural', lively: 'Lively' }
export const REVERB_LABEL: Record<ReverbLevel, string> = { off: 'Off (dry)', subtle: 'Subtle room', arena: 'Arena' }
export const DEFAULT_EXPRESSIVENESS: Expressiveness = 'natural'
export const DEFAULT_REVERB: ReverbLevel = 'subtle'

const amount = (e: Expressiveness | undefined) => (e === 'off' ? 0 : e === 'lively' ? 1 : 0.55)

const EXCITED_KEY = /^(call\.pb|career\.(win|podium|champion|promotion|trophy)|pb|win|podium|celebrate|achievement)/i
const EXCITED_TEXT = /\b(personal best|new best|pb|you won|victory|winner|champion|podium|purple|fastest lap|promoted)\b/i
const URGENT_TEXT = /\b(warning|careful|danger|stop|unsafe|too hot|overheat|damage|thumbs|emergency|torque limit|disconnected|lost connection|restart(ing)? (counts|=)|dnf)\b/i

/** Picks the delivery for a line from where it's spoken and what it says. */
export function moodFor(priority: SpeakPriority, key: string | undefined, text: string, hint?: Mood): Mood {
  if (hint) return hint
  if (priority === 'callout') return EXCITED_KEY.test(key ?? '') || EXCITED_TEXT.test(text) ? 'excited' : 'spotter'
  if (URGENT_TEXT.test(text)) return 'urgent'
  if (EXCITED_KEY.test(key ?? '') || EXCITED_TEXT.test(text)) return 'excited'
  if (priority === 'coach') return 'calm'
  return 'neutral'
}

export interface Delivery {
  mood: Mood
  /** multiplies the user's speaking rate */
  speed: number
  /** Piper variation (defaults 0.667 / 0.8): higher = livelier intonation */
  noiseScale: number
  noiseW: number
  /** playback rate on the clip (small pitch lift/drop; preservesPitch off) */
  pitch: number
  /** linear gain on the clip */
  gain: number
  /** reverb wet level is multiplied by this (spotter = 0: always dry) */
  roomSend: number
}

/** Engine-level delivery parameters for a mood at an expressiveness setting. 'off' is exactly the old flat voice. */
export function delivery(mood: Mood, e: Expressiveness | undefined = DEFAULT_EXPRESSIVENESS): Delivery {
  const a = amount(e)
  const base: Delivery = { mood, speed: 1, noiseScale: 0.667, noiseW: 0.8, pitch: 1, gain: 1, roomSend: 1 }
  const mix = (target: Partial<Delivery>): Delivery => {
    const o = { ...base }
    for (const k of Object.keys(target) as (keyof Delivery)[]) if (k !== 'mood' && typeof target[k] === 'number') (o[k] as number) = (base[k] as number) + ((target[k] as number) - (base[k] as number)) * a
    return o
  }
  switch (mood) {
    case 'excited': return mix({ speed: 1.08, noiseScale: 0.9, noiseW: 1.0, pitch: 1.04, gain: 1.1 })
    case 'calm': return mix({ speed: 0.95, noiseScale: 0.6, noiseW: 0.7, pitch: 0.985, gain: 0.95 })
    case 'urgent': return mix({ speed: 1.12, noiseScale: 0.75, noiseW: 0.6, pitch: 1.02, gain: 1.15, roomSend: 0.3 })
    // spotter: brisk and always dry, whatever the settings
    case 'spotter': return { ...mix({ speed: 1.12, noiseScale: 0.6, noiseW: 0.6, gain: 1.05 }), roomSend: 0 }
    default: return base
  }
}

/** Shapes the words for the mood using punctuation the neural voices respond to. Never changes meaning. */
export function shapeText(text: string, mood: Mood, e: Expressiveness | undefined = DEFAULT_EXPRESSIVENESS): string {
  const t = text.trim()
  if (!t || e === 'off') return t
  if (mood === 'excited') {
    // lift the first sentence: "New personal best. 1:32.4" -> "New personal best! 1:32.4"
    return t.replace(/^([^.!?]{3,80}?)\.(\s|$)/, '$1!$2')
  }
  if (mood === 'urgent') return t.replace(/^([^.!?]{3,60}?)[.,](\s|$)/, '$1!$2')
  if (mood === 'calm' && e === 'lively') return t.replace(/;\s+/g, '. ')
  if (mood === 'spotter') return t.replace(/\s+/g, ' ')
  return t
}

export interface RoomSpec { seconds: number; decay: number; preDelay: number; wet: number; damp: number }
/** subtle = a small studio room, arena = a big covered grandstand. */
export const ROOMS: Record<Exclude<ReverbLevel, 'off'>, RoomSpec> = {
  subtle: { seconds: 0.7, decay: 3.2, preDelay: 0.012, wet: 0.14, damp: 0.35 },
  arena: { seconds: 2.6, decay: 2.2, preDelay: 0.035, wet: 0.3, damp: 0.55 }
}

/** Wet (reverb) and dry levels for a line: 0 wet when reverb is off or it's a spotter call. */
export function wetDry(level: ReverbLevel | undefined, d: Delivery): { wet: number; dry: number } {
  if (!level || level === 'off' || d.roomSend <= 0) return { wet: 0, dry: 1 }
  const wet = ROOMS[level].wet * d.roomSend
  return { wet, dry: 1 - wet * 0.5 }
}

/** Deterministic stereo impulse response: exponentially decaying noise with a pre-delay and high-frequency
 * damping (one-pole low-pass that closes as the tail decays). Fed to a ConvolverNode. */
export function impulseResponse(sampleRate: number, spec: RoomSpec, seed = 1): [Float32Array, Float32Array] {
  const n = Math.max(1, Math.round(sampleRate * spec.seconds))
  const pre = Math.round(sampleRate * spec.preDelay)
  let s = seed >>> 0 || 1
  const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296) * 2 - 1 }
  const ch = [new Float32Array(n), new Float32Array(n)] as [Float32Array, Float32Array]
  for (const c of ch) {
    let lp = 0
    for (let i = pre; i < n; i++) {
      const x = (i - pre) / (n - pre)
      const env = Math.pow(1 - x, spec.decay)
      const k = 1 - spec.damp * x // tail gets darker
      lp = lp + k * (rnd() - lp)
      c[i] = lp * env
    }
  }
  // normalise so the wet level means the same in both rooms
  let peak = 0
  for (const c of ch) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(c[i]))
  if (peak > 0) for (const c of ch) for (let i = 0; i < n; i++) c[i] /= peak
  return ch
}
