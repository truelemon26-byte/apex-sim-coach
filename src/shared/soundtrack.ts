// 1.5.0-demo soundtrack: music by Dj Ap3Xxx, supplied by Liam Gate. Pure rules (no audio here): the track list,
// settings defaults, playlist order (shuffle or rotate), and the target volume (ducked under narration, silent while
// Assetto Corsa runs). The player is src/renderer/src/lib/soundtrack.ts; the widget is components/NowPlaying.tsx.

export const SOUNDTRACK_ARTIST = 'Dj Ap3Xxx'
export const SOUNDTRACK_CREDIT = 'Music: Dj Ap3Xxx (supplied by Liam Gate, personal use)'

export interface SoundtrackTrack { id: string; title: string; album: string; genre: string; durationS: number }
/** Bundled unaltered as resources/soundtrack/<id>.mp3; artwork loops (8 s, silent) in resources/soundtrack/art/<id>.webm + a still .webp. */
export const SOUNDTRACK: SoundtrackTrack[] = [
  { id: 'circle-in-the-smoke', title: 'Circle in the Smoke', album: 'Concrete Rituals', genre: 'UK Drill-Garage Fusion', durationS: 168 },
  { id: 'midnight-velocity', title: 'Midnight Velocity', album: 'Tarmac Theory', genre: 'Modern Trap', durationS: 163 },
  { id: 'midnight-tarmac-chase', title: 'Midnight Tarmac Chase', album: 'London Night Velocity', genre: 'Drum and Bass', durationS: 160 }
]

export interface SoundtrackSettings {
  /** Music in menus and career screens (default on). */
  enabled: boolean
  /** 0..1 (default 0.35) */
  volume: number
  /** Shuffle the playlist (default on); off = play in order and rotate. */
  shuffle: boolean
}
export const DEFAULT_SOUNDTRACK: SoundtrackSettings = { enabled: true, volume: 0.35, shuffle: true }
/** Music level while narration or a voice line plays (fraction of the music volume). */
export const DUCK_LEVEL = 0.25
/** Fade lengths (ms). Reduced motion still fades audio (it's not motion), but the widget doesn't animate. */
export const FADE_IN_MS = 1200, FADE_OUT_MS = 1500, DUCK_MS = 350

export function soundtrackSettings(s: { soundtrack?: Partial<SoundtrackSettings> } | null | undefined): SoundtrackSettings {
  const v = { ...DEFAULT_SOUNDTRACK, ...(s?.soundtrack ?? {}) }
  const vol = Number.isFinite(v.volume) ? Math.max(0, Math.min(1, v.volume)) : DEFAULT_SOUNDTRACK.volume
  return { enabled: v.enabled !== false, volume: vol, shuffle: v.shuffle !== false }
}

/** Small deterministic PRNG so a shuffle can be tested. */
function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

/**
 * Play order for one pass through the playlist. Shuffle: a Fisher-Yates permutation that never starts with the track that
 * just played (so there's no immediate repeat across passes). Rotate: in order, starting after the last track.
 */
export function playOrder(n: number, o: { shuffle: boolean; last?: number | null; seed?: number }): number[] {
  if (n <= 0) return []
  const base = Array.from({ length: n }, (_, i) => i)
  if (!o.shuffle) { const start = o.last == null ? 0 : (o.last + 1) % n; return base.map((_, i) => (start + i) % n) }
  const r = mulberry(o.seed ?? Date.now())
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [base[i], base[j]] = [base[j], base[i]] }
  if (n > 1 && o.last != null && base[0] === o.last) { const k = 1 + Math.floor(r() * (n - 1)); [base[0], base[k]] = [base[k], base[0]] }
  return base
}

/**
 * Target music volume right now. Silent when the soundtrack is off or Assetto Corsa is running (a race was launched, or
 * live telemetry is arriving); ducked to DUCK_LEVEL while narration or a generated voice line plays.
 */
export function musicTarget(o: { settings: SoundtrackSettings; simRunning: boolean; voiceBusy: boolean }): number {
  if (!o.settings.enabled || o.simRunning) return 0
  return o.settings.volume * (o.voiceBusy ? DUCK_LEVEL : 1)
}

export const fmtTrackTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
