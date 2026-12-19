// 1.5.0-demo soundtrack player (music by Dj Ap3Xxx, supplied by Liam). Plays the bundled MP3s in menus and career
// screens: shuffled or rotated, ducked under recorded narration and the generated voice, faded out and stopped the
// moment a session launches in Assetto Corsa (or live telemetry arrives), and resumed after the race. In tray mode the
// window (and this player) is destroyed during the race anyway; the race tray's audio-stop hook silences it first.
import { create } from 'zustand'
import { useApp } from './store'
import { useCareer } from './career'
import { onVoiceover, simRunning, voBusy } from './voiceover'
import { onSpeaking } from './voice'
import { DUCK_MS, FADE_IN_MS, FADE_OUT_MS, SOUNDTRACK, musicTarget, playOrder, soundtrackSettings, type SoundtrackTrack } from '@shared/soundtrack'

const AUDIO = import.meta.glob('../../../../resources/soundtrack/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const ART = import.meta.glob('../../../../resources/soundtrack/art/*.{webm,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const find = (m: Record<string, string>, tail: string) => Object.entries(m).find(([k]) => k.endsWith(tail))?.[1] ?? null
export const trackUrl = (id: string) => find(AUDIO, `/soundtrack/${id}.mp3`)
export const artUrl = (id: string) => find(ART, `/art/${id}.webm`)
export const posterUrl = (id: string) => find(ART, `/art/${id}.webp`)
/** Still cover named in soundtrackCovers.ts (resources/soundtrack/art/<file>.webp). */
export const coverUrl = (file: string) => find(ART, `/art/${file}.webp`)
export const availableTracks = (): SoundtrackTrack[] => SOUNDTRACK.filter((t) => !!trackUrl(t.id))

export interface SoundtrackUi {
  /** the track loaded in the player (null = none yet) */
  track: SoundtrackTrack | null
  /** audible right now (not paused for AC, not switched off) */
  playing: boolean
  /** bumps each time a new track starts (the widget slides in, then collapses) */
  startedSeq: number
}
export const useSoundtrack = create<SoundtrackUi>(() => ({ track: null, playing: false, startedSeq: 0 }))

let audio: HTMLAudioElement | null = null
let order: number[] = []
let pos = -1
let lastIdx: number | null = null
let genSpeaking = false
let fadeTimer: ReturnType<typeof setInterval> | undefined
let target = 0
let rampMs = FADE_IN_MS
let installed = false
let audioCtx: AudioContext | null = null
let boostGain: GainNode | null = null

/** Route the element through a gain stage and a limiter so boost above 100% does not clip hard. */
function attachBoost(a: HTMLAudioElement) {
  boostGain = null
  if (typeof AudioContext === 'undefined') return
  try {
    audioCtx ??= new AudioContext()
    const src = audioCtx.createMediaElementSource(a)
    const gain = audioCtx.createGain()
    const limiter = audioCtx.createDynamicsCompressor()
    limiter.threshold.value = -2
    limiter.knee.value = 4
    limiter.ratio.value = 12
    limiter.attack.value = 0.003
    limiter.release.value = 0.12
    src.connect(gain)
    gain.connect(limiter)
    limiter.connect(audioCtx.destination)
    boostGain = gain
    applyBoost()
    if (audioCtx.state === 'suspended') void audioCtx.resume()
  } catch { boostGain = null }
}
function applyBoost() {
  if (boostGain) boostGain.gain.value = soundtrackSettings(useApp.getState().settings).boost
}
/** The listener pressed the one pause/play button. tick() must not resume until they press it again. */
let userPaused = false

const settings = () => soundtrackSettings(useApp.getState().settings)
const voiceBusy = () => voBusy() || genSpeaking

function clearFade() { if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = undefined } }
/** Moves the volume toward `target` over `rampMs`; pauses when it reaches 0. */
function runFade() {
  clearFade()
  const a = audio
  if (!a) return
  const step = 50
  const from = a.volume
  const delta = target - from
  if (Math.abs(delta) < 0.005) { a.volume = target; if (target === 0) pauseNow(); return }
  const steps = Math.max(1, Math.round(rampMs / step))
  let i = 0
  fadeTimer = setInterval(() => {
    i++
    if (!audio || audio !== a) { clearFade(); return }
    a.volume = Math.max(0, Math.min(1, from + (delta * i) / steps))
    if (i >= steps) { clearFade(); a.volume = Math.max(0, Math.min(1, target)); if (target === 0) pauseNow() }
  }, step)
}
function pauseNow() {
  if (audio) { try { audio.pause() } catch { /* jsdom */ } }
  useSoundtrack.setState({ playing: false })
}
function nextIndex(): number | null {
  const tracks = availableTracks()
  if (!tracks.length) return null
  if (pos < 0 || pos >= order.length - 1) { order = playOrder(tracks.length, { shuffle: settings().shuffle, last: lastIdx }); pos = -1 }
  pos += 1
  return order[pos]
}
function startTrack(idx: number) {
  const tracks = availableTracks()
  const t = tracks[idx]
  const url = t && trackUrl(t.id)
  if (!t || !url || typeof Audio === 'undefined') return
  if (audio) { try { audio.pause() } catch { /* jsdom */ } audio.onended = null; audio.src = '' }
  clearFade()
  const a = new Audio(url)
  a.volume = 0
  a.onended = () => { if (audio === a) { audio = null; tick(true) } }
  a.onerror = () => { if (audio === a) { audio = null; useSoundtrack.setState({ playing: false }) } }
  audio = a
  attachBoost(a)
  lastIdx = idx
  useSoundtrack.setState((s) => ({ track: t, playing: true, startedSeq: s.startedSeq + 1 }))
  try { const p = a.play(); if (p && typeof p.catch === 'function') p.catch(() => { useSoundtrack.setState({ playing: false }) }) } catch { /* jsdom */ }
}

/** Re-evaluate: start, resume, duck, un-duck, fade out. `advance` = the current track ended (play the next one). */
export function tick(advance = false) {
  if (userPaused && !advance) return
  const s = settings()
  applyBoost()
  const want = musicTarget({ settings: s, simRunning: simRunning(), voiceBusy: voiceBusy() })
  if (want === 0) {
    if (!audio || (target === 0 && (audio.paused || fadeTimer))) return
    rampMs = FADE_OUT_MS
    target = 0
    runFade()
    return
  }
  if (!audio || advance) {
    const idx = nextIndex()
    if (idx == null) return
    startTrack(idx)
    rampMs = FADE_IN_MS
  } else if (audio.paused) {
    try { const p = audio.play(); if (p && typeof p.catch === 'function') p.catch(() => {}) } catch { /* jsdom */ }
    useSoundtrack.setState({ playing: true })
    rampMs = FADE_IN_MS
  } else {
    rampMs = DUCK_MS
  }
  if (target !== want || (!fadeTimer && !!audio && Math.abs(audio.volume - want) > 0.005)) { target = want; runFade() }
}

/** One button: press to pause, press again to play. */
export function toggleSoundtrack() {
  if (!settings().enabled) return
  if (!userPaused && audio && !audio.paused) {
    userPaused = true
    rampMs = 200
    target = 0
    runFade()
    return
  }
  userPaused = false
  tick()
}
export function skipTrack() {
  if (!settings().enabled || simRunning()) return
  const idx = nextIndex()
  if (idx == null) return
  startTrack(idx)
  rampMs = DUCK_MS
  target = musicTarget({ settings: settings(), simRunning: false, voiceBusy: voiceBusy() })
  runFade()
}
/** Stop at once (tray hand-off, tests). */
export function stopSoundtrack() {
  clearFade()
  target = 0
  if (audio) { try { audio.pause() } catch { /* jsdom */ } audio.onended = null; audio.src = '' }
  audio = null
  useSoundtrack.setState({ playing: false })
}
/** Test hook: the live audio element's volume and paused state. */
export const _audioState = () => (audio ? { volume: audio.volume, paused: audio.paused, src: audio.src, target } : null)
export function _resetForTests() { stopSoundtrack(); order = []; pos = -1; lastIdx = null; genSpeaking = false; userPaused = false; useSoundtrack.setState({ track: null, playing: false, startedSeq: 0 }) }
export function _setGenSpeaking(v: boolean) { genSpeaking = v; tick() }

export function installSoundtrack(): () => void {
  if (installed) return () => {}
  installed = true
  const offs: (() => void)[] = []
  offs.push(onVoiceover(() => tick()))
  offs.push(onSpeaking((v) => { genSpeaking = v; tick() }))
  // a launch fades out at once; the result clearing acLaunch lets it come back
  offs.push(useCareer.subscribe((n, p) => { if (!!n.acLaunch !== !!p.acLaunch) tick() }))
  offs.push(useApp.subscribe((n, p) => { if (n.settings?.soundtrack !== p.settings?.soundtrack) { if (n.settings?.soundtrack?.shuffle !== p.settings?.soundtrack?.shuffle) { order = []; pos = -1 } tick() } }))
  // live telemetry ends without an event: re-check once a second
  const iv = setInterval(() => tick(), 1000)
  offs.push(() => clearInterval(iv))
  tick()
  return () => { offs.forEach((f) => f()); stopSoundtrack(); installed = false }
}
