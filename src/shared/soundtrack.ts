// 1.5.0-demo soundtrack: music by Dj Ap3Xxx, supplied by Liam Gate. Pure rules (no audio here): the track list,
// settings defaults, playlist order (shuffle or rotate), and the target volume (ducked under narration, silent while
// Assetto Corsa runs). The player is src/renderer/src/lib/soundtrack.ts; the widget is components/NowPlaying.tsx.

import { SOUNDTRACK_COVERS } from './soundtrackCovers'

export const SOUNDTRACK_ARTIST = 'Dj Ap3Xxx'
export const SOUNDTRACK_CREDIT = 'Music: Dj Ap3Xxx (supplied by Liam Gate, personal use)'

export interface SoundtrackTrack {
  id: string
  title: string
  album: string
  genre: string
  durationS: number
  /** Artist printed under the title. Dj Ap3Xxx tracks omit this and use SOUNDTRACK_ARTIST. */
  artist?: string
  /** webm+webp loop, or a still cover (see soundtrackCovers.ts). */
  art: 'webm' | 'cover'
  /** Basename of resources/soundtrack/art/<cover>.webp when art is 'cover'. */
  cover?: string
}
/** Bundled as resources/soundtrack/<id>.mp3. Dj Ap3Xxx clips use art/<id>.webm + .webp. Supplied tracks come from soundtrackCovers.ts. */
function suppliedTrack(row: { trackId: string; title: string; durationS: number; file: string; artist: string; album: string }): SoundtrackTrack {
  const file = row.file.trim()
  const artist = row.artist.trim()
  const album = row.album.trim()
  if (!file || !artist || !album) throw new Error(`Cover, artist and album are required for ${row.trackId} in src/shared/soundtrackCovers.ts`)
  return { id: row.trackId, title: row.title, album, genre: 'Not stated', durationS: row.durationS, artist, art: 'cover', cover: file }
}
export const SOUNDTRACK: SoundtrackTrack[] = [
  { id: 'circle-in-the-smoke', title: 'Circle in the Smoke', album: 'Concrete Rituals', genre: 'UK Drill-Garage Fusion', durationS: 168, art: 'webm' },
  { id: 'midnight-velocity', title: 'Midnight Velocity', album: 'Tarmac Theory', genre: 'Modern Trap', durationS: 163, art: 'webm' },
  { id: 'midnight-tarmac-chase', title: 'Midnight Tarmac Chase', album: 'London Night Velocity', genre: 'Drum and Bass', durationS: 160, art: 'webm' },
  // v1.5.37: three new tracks from Liam (MP3 + animated artwork MP4). Album and genre from each file's own tags.
  { id: 'empire-of-one', title: 'Empire of One', album: 'Sovereign Reign', genre: 'Modern Trap', durationS: 162.9, art: 'webm' },
  { id: 'gravity-left-behind', title: 'Gravity Left Behind', album: 'Velvet Horizon', genre: 'Liquid Drum & Bass', durationS: 176.7, art: 'webm' },
  { id: 'titanium-bones', title: 'Titanium Bones', album: 'Sovereign Intent', genre: 'Hardcore Trap', durationS: 162.2, art: 'webm' },
  ...SOUNDTRACK_COVERS.map(suppliedTrack)
]
/** Name shown under the song title. A supplied track with no cover yet has no artist, so it is not credited to Dj Ap3Xxx. */
export const trackArtist = (t: SoundtrackTrack) => t.artist || (t.art === 'webm' ? SOUNDTRACK_ARTIST : '')

export interface SoundtrackSettings {
  /** Music in menus and career screens (default on). */
  enabled: boolean
  /** 0..1 while the narrator is quiet (default 0.65). */
  volume: number
  /** Shuffle the playlist (default on); off = play in order and rotate. */
  shuffle: boolean
  /** Absolute level while the narrator speaks (default 0.05). */
  duck: number
  /** Gain above the normal 100% ceiling, 1..2. Default 1 (no boost). */
  boost: number
}
export const DEFAULT_SOUNDTRACK: SoundtrackSettings = { enabled: true, volume: 0.65, shuffle: true, duck: 0.05, boost: 1 }
export const MUSIC_BOOST_MAX = 2
export const clampBoost = (n: number, d = 1) => (Number.isFinite(n) ? Math.max(1, Math.min(MUSIC_BOOST_MAX, n)) : d)
/** Music level while narration or a voice line plays (absolute 0..1). */
export const DUCK_LEVEL = DEFAULT_SOUNDTRACK.duck
/** Fade lengths (ms). Reduced motion still fades audio (it's not motion), but the widget doesn't animate. */
export const FADE_IN_MS = 1200, FADE_OUT_MS = 1500, DUCK_MS = 250

const clamp01 = (n: number, d: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : d)
export function soundtrackSettings(s: { soundtrack?: Partial<SoundtrackSettings> } | null | undefined): SoundtrackSettings {
  const v = { ...DEFAULT_SOUNDTRACK, ...(s?.soundtrack ?? {}) }
  return { enabled: v.enabled !== false, volume: clamp01(v.volume, DEFAULT_SOUNDTRACK.volume), shuffle: v.shuffle !== false, duck: clamp01(v.duck, DEFAULT_SOUNDTRACK.duck), boost: clampBoost(v.boost ?? DEFAULT_SOUNDTRACK.boost) }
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
  return o.voiceBusy ? o.settings.duck : o.settings.volume
}

export const fmtTrackTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
