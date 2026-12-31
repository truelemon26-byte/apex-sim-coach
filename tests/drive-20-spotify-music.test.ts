import { describe, expect, it } from 'vitest'
import { decideMusic, parseNowPlaying } from '../src/shared/spotifyMusic'

const base = { soundtrackEnabled: true, userPaused: false, sessionRunning: false, revealed: true, spotify: 'stopped' as const, narrationBusy: false, volume: 0.65, duck: 0.05 }

describe('drive-20 music state', () => {
  it('starts the soundtrack after the intro when Spotify is not playing', () => {
    expect(decideMusic({ ...base, revealed: false }).soundtrack).toBe(0)
    expect(decideMusic(base).soundtrack).toBe(0.65)
  })

  it('pauses the soundtrack while Spotify is playing and shows Spotify', () => {
    const d = decideMusic({ ...base, spotify: 'playing' })
    expect(d.soundtrack).toBe(0)
    expect(d.showSpotify).toBe(true)
  })

  it('fades the soundtrack back when Spotify pauses', () => {
    const d = decideMusic({ ...base, spotify: 'paused' })
    expect(d.soundtrack).toBe(0.65)
    expect(d.showSpotify).toBe(false)
  })

  it('ducks the soundtrack, and Spotify when Spotify is the one playing', () => {
    expect(decideMusic({ ...base, narrationBusy: true }).soundtrack).toBe(0.05)
    const spot = decideMusic({ ...base, spotify: 'playing', narrationBusy: true })
    expect(spot.soundtrack).toBe(0)
    expect(spot.duckSpotify).toBe(true)
    expect(decideMusic({ ...base, spotify: 'playing', narrationBusy: false }).duckSpotify).toBe(false)
  })

  it('stays silent during a race and does not duck Spotify then', () => {
    const d = decideMusic({ ...base, sessionRunning: true, spotify: 'playing', narrationBusy: true })
    expect(d.soundtrack).toBe(0)
    expect(d.duckSpotify).toBe(false)
  })

  it('parses a media-session event and ignores a broken one', () => {
    expect(parseNowPlaying({ title: 'Song', artist: 'A', status: 'playing' }, 'spotwheel')).toMatchObject({ title: 'Song', status: 'playing', source: 'spotwheel' })
    expect(parseNowPlaying({ status: 'nope' }, 'apex')).toBeNull()
  })
})
