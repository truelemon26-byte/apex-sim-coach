// @vitest-environment jsdom
// 1.5.0-demo soundtrack (music by Dj Ap3Xxx): bundled unaltered, playlist order, ducking under narration, silent while
// AC runs (fade out on launch, back after the race), Settings switches, the Now playing widget and reduced motion.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const created: FakeAudio[] = []
class FakeAudio { src: string; volume = 1; paused = true; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src; created.push(this) } play() { this.paused = false; return Promise.resolve() } pause() { this.paused = true } }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio

const S = await import('../src/shared/soundtrack')
const st = await import('../src/renderer/src/lib/soundtrack')
const vo = await import('../src/renderer/src/lib/voiceover')
const { useApp } = await import('../src/renderer/src/lib/store')
const { useCareer } = await import('../src/renderer/src/lib/career')
const { DEFAULT_SETTINGS } = await import('../src/shared/types')
const ROOT = join(__dirname, '..')
const setSt = (p: Record<string, unknown>, extra: Record<string, unknown> = {}) => useApp.setState({ settings: { ...DEFAULT_SETTINGS, soundtrack: p, ...extra } })

describe('soundtrack rules', () => {
  it('three tracks by Dj Ap3Xxx with their albums; defaults on, 35%, shuffle', () => {
    expect(S.SOUNDTRACK.map((t) => t.title)).toEqual(['Circle in the Smoke', 'Midnight Velocity', 'Midnight Tarmac Chase'])
    expect(S.SOUNDTRACK.map((t) => t.album)).toEqual(['Concrete Rituals', 'Tarmac Theory', 'London Night Velocity'])
    expect(S.SOUNDTRACK_ARTIST).toBe('Dj Ap3Xxx'); expect(S.SOUNDTRACK_CREDIT).toMatch(/^Music: Dj Ap3Xxx/)
    expect(S.soundtrackSettings(null)).toEqual({ enabled: true, volume: 0.35, shuffle: true })
    expect(S.soundtrackSettings({ soundtrack: { volume: 7 } }).volume).toBe(1)
  })
  it('shuffle is a permutation that never repeats the last track first; rotate plays in order after the last', () => {
    for (let seed = 1; seed < 200; seed++) {
      const o = S.playOrder(3, { shuffle: true, last: 2, seed })
      expect([...o].sort()).toEqual([0, 1, 2]); expect(o[0]).not.toBe(2)
    }
    expect(S.playOrder(3, { shuffle: false })).toEqual([0, 1, 2])
    expect(S.playOrder(3, { shuffle: false, last: 1 })).toEqual([2, 0, 1])
    expect(S.playOrder(0, { shuffle: true })).toEqual([])
  })
  it('target volume: off or AC running = silent; ducked under voice lines', () => {
    const s = S.soundtrackSettings(null)
    expect(S.musicTarget({ settings: s, simRunning: false, voiceBusy: false })).toBe(0.35)
    expect(S.musicTarget({ settings: s, simRunning: false, voiceBusy: true })).toBeCloseTo(0.35 * S.DUCK_LEVEL)
    expect(S.musicTarget({ settings: s, simRunning: true, voiceBusy: false })).toBe(0)
    expect(S.musicTarget({ settings: { ...s, enabled: false }, simRunning: false, voiceBusy: false })).toBe(0)
  })
})

describe('bundled media', () => {
  const sha = (p: string) => createHash('sha256').update(readFileSync(join(ROOT, p))).digest('hex')
  it('MP3s are Liam’s files, byte for byte', () => {
    expect(sha('resources/soundtrack/circle-in-the-smoke.mp3')).toBe('37cbf25349dc3f56ba82894a143f3038ca36c057d0635675b532741afdb916fe')
    expect(sha('resources/soundtrack/midnight-velocity.mp3')).toBe('1521826e1d338adc9fd31938bf875be4a87f31ebe544d5fa2c9c99303df02999')
    expect(sha('resources/soundtrack/midnight-tarmac-chase.mp3')).toBe('3319b0c04f9ab3fe8fb74dc815c6be09ed55e542467eacb5877c77273b01fc4a')
  })
  it('each track has a small looping artwork clip and a still poster; the player finds them all', () => {
    for (const t of S.SOUNDTRACK) {
      const art = join(ROOT, 'resources/soundtrack/art', `${t.id}.webm`), poster = join(ROOT, 'resources/soundtrack/art', `${t.id}.webp`)
      expect(existsSync(art) && existsSync(poster)).toBe(true)
      expect(statSync(art).size).toBeLessThan(400_000); expect(statSync(poster).size).toBeLessThan(100_000)
      expect(st.trackUrl(t.id)).toBeTruthy(); expect(st.artUrl(t.id)).toBeTruthy(); expect(st.posterUrl(t.id)).toBeTruthy()
    }
    expect(st.availableTracks()).toHaveLength(3)
  })
  it('artwork clips are silent (no audio or subtitle streams)', () => {
    let probe = true
    try { execFileSync('ffprobe', ['-version'], { stdio: 'ignore' }) } catch { probe = false }
    if (!probe) return
    for (const t of S.SOUNDTRACK) {
      const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', join(ROOT, 'resources/soundtrack/art', `${t.id}.webm`)]).toString().trim().split('\n')
      expect(out).toEqual(['video'])
    }
  })
})

describe('player', () => {
  let launch: unknown = null
  beforeEach(() => { vi.useFakeTimers(); created.length = 0; st._resetForTests(); vo.stopVoiceover(); launch = null; vo.setLaunchProbe(() => launch); setSt({}); useCareer.setState({ acLaunch: null } as never) })
  afterEach(() => { st._resetForTests(); vi.useRealTimers() })
  const audio = () => st._audioState()!

  it('starts a track and fades in to the music volume', () => {
    st.tick(); expect(created).toHaveLength(1); expect(audio().paused).toBe(false)
    expect(st.useSoundtrack.getState().track).toBeTruthy(); expect(st.useSoundtrack.getState().playing).toBe(true)
    vi.advanceTimersByTime(S.FADE_IN_MS + 100); expect(audio().volume).toBeCloseTo(0.35)
  })
  it('ducks under narration / a generated voice line and comes back up after', () => {
    st.tick(); vi.advanceTimersByTime(2000)
    st._setGenSpeaking(true); vi.advanceTimersByTime(S.DUCK_MS + 100); expect(audio().volume).toBeCloseTo(0.35 * S.DUCK_LEVEL)
    st._setGenSpeaking(false); vi.advanceTimersByTime(S.FADE_IN_MS + 100); expect(audio().volume).toBeCloseTo(0.35)
    vo.narrateEvent('race.win'); st.tick(); vi.advanceTimersByTime(S.DUCK_MS + 100); expect(audio().volume).toBeCloseTo(0.35 * S.DUCK_LEVEL)
  })
  it('fades out and stops when AC launches, never plays during the race, resumes after', () => {
    st.tick(); vi.advanceTimersByTime(2000)
    launch = { tagId: 'round-1' }; st.tick()
    vi.advanceTimersByTime(S.FADE_OUT_MS + 100); expect(audio().volume).toBe(0); expect(audio().paused).toBe(true)
    expect(st.useSoundtrack.getState().playing).toBe(false)
    st.tick(); vi.advanceTimersByTime(3000); expect(audio().paused).toBe(true) // still silent while AC runs
    expect(st.useSoundtrack.getState().playing).toBe(false)
    launch = null; st.tick(); vi.advanceTimersByTime(S.FADE_IN_MS + 100)
    expect(audio().paused).toBe(false); expect(audio().volume).toBeCloseTo(0.35)
  })
  it('Settings: off stops it, volume changes the level, skip moves to another track; the tray hand-off stops it at once', () => {
    st.tick(); vi.advanceTimersByTime(2000)
    setSt({ volume: 0.6 }); st.tick(); vi.advanceTimersByTime(S.FADE_IN_MS + 100); expect(audio().volume).toBeCloseTo(0.6)
    const first = st.useSoundtrack.getState().track!.id, seq = st.useSoundtrack.getState().startedSeq
    st.skipTrack(); expect(st.useSoundtrack.getState().track!.id).not.toBe(first); expect(st.useSoundtrack.getState().startedSeq).toBe(seq + 1)
    setSt({ enabled: false }); st.tick(); vi.advanceTimersByTime(S.FADE_OUT_MS + 100); expect(audio().paused).toBe(true)
    setSt({}); st.tick(); vi.advanceTimersByTime(100); expect(audio().paused).toBe(false)
    st.stopSoundtrack(); expect(st._audioState()).toBeNull(); expect(st.useSoundtrack.getState().playing).toBe(false)
  })
  it('plays the next track when one ends; rotate mode plays every track in order', () => {
    setSt({ shuffle: false }); st.tick()
    const ids: string[] = [st.useSoundtrack.getState().track!.id]
    for (let i = 0; i < 3; i++) { created.at(-1)!.onended!(); ids.push(st.useSoundtrack.getState().track!.id) }
    expect(ids).toEqual(['circle-in-the-smoke', 'midnight-velocity', 'midnight-tarmac-chase', 'circle-in-the-smoke'])
  })
  it('the tray hand-off stops music with narration; tray reopen comes back through tick()', () => {
    const t = readFileSync(join(ROOT, 'src/renderer/src/lib/tray.ts'), 'utf8')
    expect(t).toMatch(/onAudioStop\?\.\(\(\) => \{ stopVoiceover\(\); stopSoundtrack\(\) \}\)/)
  })
})

describe('Now playing widget', () => {
  beforeEach(() => { vi.useFakeTimers(); st._resetForTests(); setSt({}) })
  afterEach(() => { st._resetForTests(); vi.useRealTimers() })
  const mount = async (reduced: boolean) => {
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: reduced } })
    const { NowPlaying } = await import('../src/renderer/src/components/NowPlaying')
    const { createElement } = await import('react')
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(createElement(NowPlaying)) })
    return { host, root, NowPlaying }
  }
  it('slides in with the animated artwork, title and "Dj Ap3Xxx", then collapses to a compact chip', async () => {
    const { host, root } = await mount(false)
    expect(host.querySelector('[data-testid="now-playing"]')).toBeNull() // nothing playing yet
    await act(async () => { st.useSoundtrack.setState({ track: S.SOUNDTRACK[1], playing: true, startedSeq: 1 }) })
    const w = host.querySelector('[data-testid="now-playing"]')!
    expect(w.getAttribute('data-expanded')).toBe('1')
    expect(host.querySelector('[data-testid="now-playing-title"]')!.textContent).toBe('Midnight Velocity')
    expect(host.querySelector('[data-testid="now-playing-artist"]')!.textContent).toBe('Dj Ap3Xxx')
    expect(host.querySelector('video[data-testid="now-playing-art"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="now-playing-skip"]')!.getAttribute('aria-label')).toBe('Skip track')
    await act(async () => { vi.advanceTimersByTime(6100) })
    expect(host.querySelector('[data-testid="now-playing"]')!.getAttribute('data-expanded')).toBe('0')
    expect(host.querySelector('[data-testid="now-playing-title"]')).toBeNull()
    await act(async () => { st.useSoundtrack.setState({ playing: false }) })
    expect(host.querySelector('[data-testid="now-playing"]')).toBeNull() // hidden while AC runs / music off
    root.unmount()
  })
  it('reduced motion: still poster only, no looping video', async () => {
    const { host, root } = await mount(true)
    await act(async () => { st.useSoundtrack.setState({ track: S.SOUNDTRACK[0], playing: true, startedSeq: 2 }) })
    expect(host.querySelector('video')).toBeNull()
    expect(host.querySelector('img[data-testid="now-playing-poster"]')).toBeTruthy()
    root.unmount()
  })
})
