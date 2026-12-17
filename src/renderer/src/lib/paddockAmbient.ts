// Phase 2 · B2 ambient paddock bed player. Exactly one looping <audio> element for the whole app (never stacked): it is
// created on the first play, paused (not destroyed) while Assetto Corsa runs or the start-up intro is on screen, and
// released completely on uninstall or when the race tray stops every sound. With no sfx.paddock_ambient.<ext> file in
// resources/voiceover/sfx/ nothing is created at all.
import { useApp } from './store'
import { clipUrl, simRunning } from './voiceover'
import { onStartupRevealed, startupRevealed } from './startupGate'
import { useCareer } from './career'
import { PADDOCK_AMBIENT_SLOT, ambientTarget, paddockAmbientSettings } from '@shared/voice/paddockAmbient'

let audio: HTMLAudioElement | null = null
let installed = false
let stopped = false
let urlOverride: string | null | undefined

const url = () => (urlOverride !== undefined ? urlOverride : clipUrl(PADDOCK_AMBIENT_SLOT))
export const paddockAmbientFile = () => url()

export function tickAmbient() {
  const target = ambientTarget({ settings: paddockAmbientSettings(useApp.getState().settings), hasFile: !!url(), simRunning: simRunning() || !!useCareer.getState().acLaunch, revealed: startupRevealed(), stopped })
  if (target <= 0) { if (audio && !audio.paused) { try { audio.pause() } catch { /* jsdom */ } } return }
  if (typeof Audio === 'undefined') return
  if (!audio) { audio = new Audio(url()!); audio.loop = true }
  audio.volume = target
  if (audio.paused) { try { const p = audio.play(); if (p && typeof p.catch === 'function') p.catch(() => {}) } catch { /* autoplay refused */ } }
}

/** Release the element (tray hide / uninstall). */
export function releaseAmbient() {
  if (!audio) return
  try { audio.pause() } catch { /* jsdom */ }
  audio.loop = false; audio.src = ''
  audio = null
}

export function installPaddockAmbient(bridge?: { onAudioStop?: (cb: (p: unknown) => void) => () => void }): () => void {
  if (installed) return () => {}
  installed = true; stopped = false
  const offs: (() => void)[] = []
  offs.push(useApp.subscribe((n, p) => { if (n.settings?.paddockAmbient !== p.settings?.paddockAmbient) tickAmbient() }))
  offs.push(useCareer.subscribe((n, p) => { if (!!n.acLaunch !== !!p.acLaunch) tickAmbient() }))
  offs.push(onStartupRevealed(() => tickAmbient()))
  if (bridge?.onAudioStop) offs.push(bridge.onAudioStop(() => { stopped = true; releaseAmbient() }))
  const iv = setInterval(() => tickAmbient(), 1000) // live telemetry ends without an event
  offs.push(() => clearInterval(iv))
  tickAmbient()
  return () => { offs.forEach((f) => f()); releaseAmbient(); installed = false }
}

/** Test hooks. */
export const _ambientState = () => (audio ? { volume: audio.volume, paused: audio.paused, loop: audio.loop, src: audio.src } : null)
export function _setAmbientUrl(u: string | null | undefined) { urlOverride = u }
export function _resetAmbient() { releaseAmbient(); installed = false; stopped = false; urlOverride = undefined }
