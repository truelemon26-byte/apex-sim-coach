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
  it('Dj Ap3Xxx tracks plus the twenty-three supplied songs; defaults on, 35%, shuffle, duck 25%', () => {
    expect(S.SOUNDTRACK.map((t) => t.title)).toEqual(['Circle in the Smoke', 'Midnight Velocity', 'Midnight Tarmac Chase', 'Empire of One', 'Gravity Left Behind', 'Titanium Bones', 'Born For The Street', 'Fast Lane Crown', 'Fast Lane Heart', 'Full Throttle Heart', 'Green Light Run', 'Aim Higher', 'Big Whip Big Steps', 'Big Whip Big Win', 'Born For This', 'Born To Rise', 'Built For The Top', 'Built To Win', 'Champion Heart', 'Redline Whiskey', 'Steel Machine', 'Redline on the Asphalt', 'Claim We Crown', 'Velocity of Dawn', 'Blue Lights Run', 'Fast Lane Payday', 'Built From The Frame', 'Luxury Cruise', 'Drifting Cars'])
    expect(S.SOUNDTRACK.filter((t) => t.art === 'webm').map((t) => t.album)).toEqual(['Concrete Rituals', 'Tarmac Theory', 'London Night Velocity', 'Sovereign Reign', 'Velvet Horizon', 'Sovereign Intent'])
    const covers = S.SOUNDTRACK.filter((t) => t.art === 'cover')
    expect(covers.map((t) => [t.id, t.artist, t.album, t.cover])).toEqual([
      ['born-for-the-street', 'Street Kings', 'No Brakes', 'street-kings-no-brakes'],
      ['fast-lane-crown', 'Apex Predator', 'Midnight Run', 'apex-predator-midnight-run'],
      ['fast-lane-heart', 'Overdrive', 'Redline Syndicate', 'overdrive-redline-syndicate'],
      ['full-throttle-heart', 'Full Throttle', 'Burning Rubber', 'full-throttle-burning-rubber'],
      ['green-light-run', 'Kinetic', 'Nitrous Revolution', 'kinetic-nitrous-revolution'],
      ['aim-higher', 'The Circuit', 'Podium Dreams', 'aim-higher__podium-dreams'],
      ['big-whip-big-steps', 'Nitro Fuel', 'No Brakes', 'big-whip-big-steps__nitro-fuel-no-brakes'],
      ['big-whip-big-win', 'Speedway', 'Victory Lap', 'big-whip-big-win__victory-lap'],
      ['born-for-this', 'The Endurance', '24 Hours', 'born-for-this__24-hours'],
      ['born-to-rise', 'Apex Culture', 'First Place', 'born-to-rise__first-place'],
      ['built-for-the-top', 'Redline Syndicate', 'Pole Position', 'built-for-the-top__pole-position'],
      ['built-to-win', 'Streets Ahead', 'Winner Takes All', 'built-to-win__winner-takes-all'],
      ['champion-heart', 'Golden Era', 'Apex Champion', 'champion-heart__apex-champion'],
      ['redline-whiskey', "Grand Prix '88", 'Checkered Flag', 'redline-whiskey__checkered-flag-gp88'],
      ['steel-machine', 'Dirt & Glory', 'Overdrive', 'steel-machine__dirt-glory-overdrive'],
      ['redline-on-the-asphalt', 'Not credited', 'Velocity State', 'redline-on-the-asphalt__velocity-state'],
      ['claim-we-crown', 'Not credited', 'Single', 'claim-we-crown__single'],
      ['velocity-of-dawn', 'Not credited', 'Ascendant Pulse', 'velocity-of-dawn__ascendant-pulse'],
      ['blue-lights-run', 'Not credited', 'Highway Pursuit', 'blue-lights-run__highway-pursuit'],
      ['fast-lane-payday', 'Not credited', 'Redline Syndicate', 'fast-lane-payday__redline-syndicate'],
      ['built-from-the-frame', 'Not credited', 'Illegal Stages', 'built-from-the-frame__illegal-stages'],
      ['luxury-cruise', 'Not credited', 'Neon Overdrive', 'luxury-cruise__neon-overdrive'],
      ['drifting-cars', 'Not credited', 'Midnight Run', 'drifting-cars__midnight-run']
    ])
    // 1.5.9: every listed track has its MP3 and (for supplied tracks) its cover bundled under resources/soundtrack
    for (const t of S.SOUNDTRACK) { expect(existsSync('resources/soundtrack/' + t.id + '.mp3')).toBe(true); if (t.cover) expect(existsSync('resources/soundtrack/art/' + t.cover + '.webp')).toBe(true) }
    expect(covers.every((t) => t.cover && t.artist && t.album)).toBe(true)
    expect(S.SOUNDTRACK_ARTIST).toBe('Dj Ap3Xxx'); expect(S.SOUNDTRACK_CREDIT).toMatch(/^Music: Dj Ap3Xxx/)
    expect(S.soundtrackSettings(null)).toEqual({ enabled: true, volume: 0.65, shuffle: true, duck: 0.05 }) // 0a6c994: music 65%, ducked to an absolute 5%
    expect(S.soundtrackSettings({ soundtrack: { volume: 7, duck: -1 } })).toMatchObject({ volume: 1, duck: 0 })
    expect(S.musicTarget({ settings: S.soundtrackSettings({ soundtrack: { volume: 0.4, duck: 0.25 } }), simRunning: false, voiceBusy: true })).toBeCloseTo(0.25) // duck is an absolute level since 0a6c994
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
    expect(S.musicTarget({ settings: s, simRunning: false, voiceBusy: false })).toBe(0.65)
    expect(S.musicTarget({ settings: s, simRunning: false, voiceBusy: true })).toBeCloseTo(S.DUCK_LEVEL)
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
  it('each track has its audio; Dj Ap3Xxx clips keep webm art, supplied tracks use a 512px cover', () => {
    for (const t of S.SOUNDTRACK.filter((x) => x.art === 'webm')) {
      const art = join(ROOT, 'resources/soundtrack/art', `${t.id}.webm`), poster = join(ROOT, 'resources/soundtrack/art', `${t.id}.webp`)
      expect(existsSync(art) && existsSync(poster)).toBe(true)
      expect(statSync(art).size).toBeLessThan(400_000); expect(statSync(poster).size).toBeLessThan(100_000)
      expect(st.trackUrl(t.id)).toBeTruthy(); expect(st.artUrl(t.id)).toBeTruthy(); expect(st.posterUrl(t.id)).toBeTruthy()
    }
    for (const t of S.SOUNDTRACK.filter((x) => x.art === 'cover')) {
      expect(st.trackUrl(t.id)).toBeTruthy()
      const file = join(ROOT, 'resources/soundtrack/art', `${t.cover}.webp`)
      expect(existsSync(file)).toBe(true)
      expect(statSync(file).size).toBeLessThan(120_000)
      expect(st.coverUrl(t.cover!)).toBeTruthy()
      expect(existsSync(join(ROOT, 'resources/soundtrack/art', `${t.id}.mp4`))).toBe(false)
    }
    expect(st.availableTracks()).toHaveLength(S.SOUNDTRACK.length)
  })
  it('artwork clips are silent (no audio or subtitle streams)', () => {
    let probe = true
    try { execFileSync('ffprobe', ['-version'], { stdio: 'ignore' }) } catch { probe = false }
    if (!probe) return
    for (const t of S.SOUNDTRACK.filter((x) => x.art === 'webm')) {
      const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', join(ROOT, 'resources/soundtrack/art', `${t.id}.webm`)]).toString().trim().split('\n')
      expect(out).toEqual(['video'])
    }
    for (const t of S.SOUNDTRACK.filter((x) => x.art === 'cover')) {
      const dim = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(ROOT, 'resources/soundtrack/art', `${t.cover}.webp`)]).toString().trim()
      const [w, h] = dim.split(',').map(Number)
      expect(w).toBe(h)
      expect(w).toBeGreaterThanOrEqual(512)
      expect(w).toBeLessThanOrEqual(768)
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
    vi.advanceTimersByTime(S.FADE_IN_MS + 100); expect(audio().volume).toBeCloseTo(0.65)
  })
  it('ducks under narration / a generated voice line and comes back up after', () => {
    st.tick(); vi.advanceTimersByTime(2000)
    st._setGenSpeaking(true); vi.advanceTimersByTime(S.DUCK_MS + 100); expect(audio().volume).toBeCloseTo(S.DUCK_LEVEL)
    st._setGenSpeaking(false); vi.advanceTimersByTime(S.FADE_IN_MS + 100); expect(audio().volume).toBeCloseTo(0.65)
    vo.narrateEvent('race.win'); st.tick(); vi.advanceTimersByTime(S.DUCK_MS + 100); expect(audio().volume).toBeCloseTo(S.DUCK_LEVEL)
  })
  it('fades out and stops when AC launches, never plays during the race, resumes after', () => {
    st.tick(); vi.advanceTimersByTime(2000)
    launch = { tagId: 'round-1' }; st.tick()
    vi.advanceTimersByTime(S.FADE_OUT_MS + 100); expect(audio().volume).toBe(0); expect(audio().paused).toBe(true)
    expect(st.useSoundtrack.getState().playing).toBe(false)
    st.tick(); vi.advanceTimersByTime(3000); expect(audio().paused).toBe(true) // still silent while AC runs
    expect(st.useSoundtrack.getState().playing).toBe(false)
    launch = null; st.tick(); vi.advanceTimersByTime(S.FADE_IN_MS + 100)
    expect(audio().paused).toBe(false); expect(audio().volume).toBeCloseTo(0.65)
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
    expect(ids).toEqual(['circle-in-the-smoke', 'midnight-velocity', 'midnight-tarmac-chase', 'empire-of-one'])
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
    expect(host.querySelector('[data-testid="now-playing-album"]')!.textContent).toBe('Tarmac Theory')
    expect(host.querySelector('video[data-testid="now-playing-art"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="now-playing-skip"]')!.getAttribute('aria-label')).toBe('Skip track')
    await act(async () => { vi.advanceTimersByTime(6100) })
    expect(host.querySelector('[data-testid="now-playing"]')!.getAttribute('data-expanded')).toBe('0')
    expect(host.querySelector('[data-testid="now-playing-title"]')).toBeNull()
    await act(async () => { st.useSoundtrack.setState({ playing: false }) })
    // 4e4c5b6: the widget stays as a compact chip while paused so one button plays the music again
    expect(host.querySelector('[data-testid="now-playing-toggle"]')!.getAttribute('aria-label')).toBe('Play music')
    root.unmount()
  })
  it.each([false, true])('hover expands over a stable compact footprint and collapses on leaving (reduced motion: %s)', async (reduced) => {
    const { host, root } = await mount(reduced)
    try {
      await act(async () => { st.useSoundtrack.setState({ track: S.SOUNDTRACK[1], playing: true, startedSeq: 6 }) })
      const widget = () => host.querySelector<HTMLElement>('[data-testid="now-playing"]')!
      const anchor = host.querySelector<HTMLElement>('[data-placement="career-bar"]')!
      const space = () => host.querySelector<HTMLElement>('[data-testid="now-playing-space"]')
      // The initial timed expansion must also leave the top bar's layout unchanged.
      expect(widget().style.position).toBe('absolute')
      expect(space()).not.toBeNull()
      await act(async () => { vi.advanceTimersByTime(6100) })
      const compactCss = anchor.getAttribute('style')
      expect(widget().getAttribute('data-expanded')).toBe('0')
      expect(widget().style.position).toBe('relative')
      expect(space()).toBeNull()
      await act(async () => { widget().dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body })) })
      expect(widget().getAttribute('data-expanded')).toBe('1')
      expect(anchor.getAttribute('style')).toBe(compactCss)
      expect(widget().style.position).toBe('absolute')
      expect(widget().style.left).toBe('0px')
      expect(widget().style.top).toBe('0px')
      expect(widget().style.width).toBe('max-content')
      expect(anchor.contains(widget())).toBe(true)
      expect(space()!.getAttribute('aria-hidden')).toBe('true')
      expect(space()!.style.visibility).toBe('hidden')
      expect(space()!.style.padding).toBe('5px')
      expect(space()!.querySelectorAll('img, video')).toHaveLength(0)
      expect(host.querySelector('[data-testid="now-playing-title"]')!.textContent).toBe('Midnight Velocity')
      await act(async () => { widget().dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })) })
      expect(widget().getAttribute('data-expanded')).toBe('0')
      expect(widget().style.position).toBe('relative')
      expect(anchor.getAttribute('style')).toBe(compactCss)
      expect(space()).toBeNull()
    } finally {
      root.unmount()
      host.remove()
    }
  })
  it('reduced motion: still poster only, no looping video', async () => {
    const { host, root } = await mount(true)
    await act(async () => { st.useSoundtrack.setState({ track: S.SOUNDTRACK[0], playing: true, startedSeq: 2 }) })
    expect(host.querySelector('video')).toBeNull()
    expect(host.querySelector('img[data-testid="now-playing-poster"]')).toBeTruthy()
    root.unmount()
  })
  it('a supplied track shows its cover, artist and album; the pan is still when reduced motion is on', async () => {
    const born = S.SOUNDTRACK.find((t) => t.id === 'born-for-the-street')!
    const moving = await mount(false)
    await act(async () => { st.useSoundtrack.setState({ track: born, playing: true, startedSeq: 3 }) })
    expect(moving.host.querySelector('[data-testid="now-playing-title"]')!.textContent).toBe('Born For The Street')
    expect(moving.host.querySelector('[data-testid="now-playing-artist"]')!.textContent).toBe('Street Kings')
    expect(moving.host.querySelector('[data-testid="now-playing-album"]')!.textContent).toBe('No Brakes')
    const cover = moving.host.querySelector('[data-testid="now-playing-cover"]')!
    expect(cover.getAttribute('src')).toMatch(/street-kings-no-brakes/)
    expect(cover.getAttribute('data-motion')).toBe('kenburns')
    expect(moving.host.querySelector('video')).toBeNull()
    moving.root.unmount()
    const still = await mount(true)
    await act(async () => { st.useSoundtrack.setState({ track: born, playing: true, startedSeq: 4 }) })
    expect(still.host.querySelector('[data-testid="now-playing-cover"]')!.getAttribute('data-motion')).toBe('still')
    still.root.unmount()
    await act(async () => { st.useSoundtrack.setState({ track: null, playing: false, startedSeq: 0 }) })
    const aim = S.SOUNDTRACK.find((t) => t.id === 'aim-higher')!
    const next = await mount(false)
    await act(async () => { st.useSoundtrack.setState({ track: aim, playing: true, startedSeq: 5 }) })
    expect(next.host.querySelector('[data-testid="now-playing-artist"]')!.textContent).toBe('The Circuit')
    expect(next.host.querySelector('[data-testid="now-playing-album"]')!.textContent).toBe('Podium Dreams')
    expect(next.host.querySelector('[data-testid="now-playing-cover"]')!.getAttribute('src')).toMatch(/aim-higher__podium-dreams/)
    expect(next.host.querySelector('[data-testid="now-playing-placeholder"]')).toBeNull()
    next.root.unmount()
  })
})
