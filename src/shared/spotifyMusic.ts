// Drive-20: career music versus Spotify. Pure state, so the player, the tests and the main process share one rule.
// Spotify and the soundtrack never play together. Narration ducks whichever one is audible, then restores it.

export type SpotifyStatus = 'playing' | 'paused' | 'stopped' | 'unknown'

export interface NowPlaying {
  title: string
  artist: string
  status: SpotifyStatus
  source: 'spotwheel' | 'apex' | 'none'
}

export interface MusicInput {
  soundtrackEnabled: boolean
  userPaused: boolean
  sessionRunning: boolean
  revealed: boolean
  spotify: SpotifyStatus
  narrationBusy: boolean
  volume: number
  duck: number
}

export interface MusicDecision {
  /** Soundtrack target volume, 0..1. */
  soundtrack: number
  /** Show Spotify in the player instead of the soundtrack track. */
  showSpotify: boolean
  /** Ask SpotWheel or the media session to duck Spotify. */
  duckSpotify: boolean
}

export const SPOTIFY_PIPE = '\\\\.\\pipe\\ApexCareerSpotify'

export function decideMusic(o: MusicInput): MusicDecision {
  const spotifyOn = o.spotify === 'playing'
  const showSpotify = spotifyOn || o.spotify === 'paused'
  if (!o.revealed || o.sessionRunning || spotifyOn || !o.soundtrackEnabled || o.userPaused) {
    return { soundtrack: 0, showSpotify, duckSpotify: spotifyOn && o.narrationBusy && !o.sessionRunning }
  }
  const level = o.narrationBusy ? o.duck : o.volume
  return { soundtrack: level, showSpotify: false, duckSpotify: false }
}

export function parseNowPlaying(raw: unknown, source: NowPlaying['source']): NowPlaying | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const status = o.status === 'playing' || o.status === 'paused' || o.status === 'stopped' ? o.status : null
  if (!status) return null
  return { title: typeof o.title === 'string' ? o.title : '', artist: typeof o.artist === 'string' ? o.artist : '', status, source }
}
