// Short synthesised sound cues for career moments (unlocks, grid lights). Uses the app's voice volume
// setting; silent when volume is 0. Generated with WebAudio — no sound files.
import { useApp } from './store'
import { cueViaSlot } from './voiceover'

let ctx: AudioContext | null = null
const ac = () => { try { ctx ??= new AudioContext(); return ctx } catch { return null } }

function tone(freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const c = ac(); if (!c) return
  const o = c.createOscillator(), g = c.createGain()
  o.type = type; o.frequency.value = freq
  g.gain.setValueAtTime(0, c.currentTime + at)
  g.gain.linearRampToValueAtTime(vol, c.currentTime + at + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur)
  o.connect(g).connect(c.destination); o.start(c.currentTime + at); o.stop(c.currentTime + at + dur + 0.05)
}

export type Cue = 'unlock' | 'trophy' | 'championship' | 'light' | 'go' | 'install' | 'sign'
export function playCue(cue: Cue) {
  if (cueViaSlot(cue)) return // v1.5.2: Liam's own effect file for this slot, or silenced (effects off / AC running); no file → this earlier synthesised cue
  const v = useApp.getState().settings.voice?.volume ?? 0.8
  if (v <= 0 || (window as unknown as { __apexMute?: boolean }).__apexMute) return
  const k = 0.18 * v
  if (cue === 'unlock') [659, 880, 1175].forEach((f, i) => tone(f, i * 0.09, 0.5, k))
  else if (cue === 'trophy') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.7, k, 'triangle'))
  else if (cue === 'championship') { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.9, k, 'triangle')); tone(1568, 0.62, 1.4, k * 0.7) }
  else if (cue === 'light') tone(440, 0, 0.18, k * 0.8, 'square')
  else if (cue === 'go') tone(880, 0, 0.45, k, 'square')
  else if (cue === 'install') [220, 330].forEach((f, i) => tone(f, i * 0.12, 0.25, k * 0.6, 'sawtooth'))
  else if (cue === 'sign') [784, 988].forEach((f, i) => tone(f, i * 0.08, 0.3, k * 0.8))
}
