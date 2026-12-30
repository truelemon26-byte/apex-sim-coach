// Pre-recorded narration player (ElevenLabs voice clips recorded once at build time, bundled with the app).
// Sound effects come from Liam's own files in resources/voiceover/sfx/<slot>.<ext> (mp3, wav, ogg, …); a slot without
// a file plays nothing here, and the caller falls back to the app's earlier synthesised cue where there was one.
// One line at a time, never overlapping: screen lines replace each other, event lines queue behind (and cut short a
// screen line). Everything goes quiet when a session launches in Assetto Corsa. Missing clips are skipped silently.
// Never calls ElevenLabs: the files come from resources/voiceover via Vite.
import { create } from 'zustand'
import { useApp } from './store'
import { CUE_TO_SFX, SFX_EVENTS, SUBTLE_SFX, enqueueAnnouncement, resolveRecordedClip, simBusy, voiceoverSettings, type SfxEvent, type SfxId } from '@shared/voice/voiceover'

const FILES = import.meta.glob(['../../../../resources/voiceover/**/*.mp3', '../../../../resources/voiceover/sfx/*.{wav,ogg,oga,flac,m4a,aac,webm,opus}'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const SFX_EXTENSIONS = ['mp3', 'wav', 'ogg', 'oga', 'flac', 'm4a', 'aac', 'webm', 'opus']
const MANIFESTS = import.meta.glob('../../../../resources/voiceover/manifest.json', { eager: true, import: 'default' }) as Record<string, { clips?: Record<string, { text?: string }> }>
const URLS = new Map<string, string>()
for (const [k, url] of Object.entries(FILES)) URLS.set(k.slice(k.indexOf('resources/voiceover/') + 'resources/voiceover/'.length), url)
// v1.5.37: licence ceremony clips, Liam's files in resources/licences/sfx/{reveal,firework,celebrate}.<ext>, bundled by Vite.
const LICENCE_FILES = import.meta.glob('../../../../resources/licences/sfx/*.{mp3,wav,ogg,oga,flac,m4a,aac,webm,opus}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export type LicenceSfxName = 'reveal' | 'firework' | 'celebrate'
export const LICENCE_SFX_NAMES: readonly LicenceSfxName[] = ['reveal', 'firework', 'celebrate']
const LICENCE_URLS = new Map<string, string>()
for (const [k, url] of Object.entries(LICENCE_FILES)) {
  const file = k.slice(k.lastIndexOf('/') + 1)
  LICENCE_URLS.set(file.slice(0, file.lastIndexOf('.')), url)
}
/** Bundled URL of a licence ceremony clip, or null when there is no file for it. */
export const licenceSfxUrl = (name: LicenceSfxName): string | null => LICENCE_URLS.get(name) ?? null
export const licenceSfxFiles = () => LICENCE_SFX_NAMES.filter((n) => licenceSfxUrl(n) !== null)

const TEXT = new Map<string, string>()
const BY_TEXT = new Map<string, string>()
for (const m of Object.values(MANIFESTS)) for (const [rel, c] of Object.entries(m.clips ?? {})) if (c.text) {
  TEXT.set(rel, c.text)
  const id = rel.slice(rel.indexOf('/') + 1).replace(/\.mp3$/i, '')
  const key = c.text.replace(/\s+/g, ' ').trim().toLowerCase()
  if (key && !BY_TEXT.has(key)) BY_TEXT.set(key, id)
}

const settings = () => voiceoverSettings(useApp.getState().settings)
const relFor = (id: string) => `${settings().voiceId}/${id}.mp3`
/** The file for an effect slot: sfx/<slot>.<any supported extension>. */
function sfxUrl(id: string): string | null {
  for (const ext of SFX_EXTENSIONS) { const u = URLS.get(`sfx/${id}.${ext}`); if (u) return u }
  return null
}
export const clipUrl = (id: string): string | null => (id.startsWith('sfx.') ? sfxUrl(id) : URLS.get(relFor(id)) ?? null)
export const hasClip = (id: string) => clipUrl(id) !== null
export const clipText = (id: string) => TEXT.get(relFor(id)) ?? ''
/** Clip whose recorded sentence matches this text, or null. Used so a spoken line can play without TTS. */
export function clipIdForText(text: string): string | null {
  const key = text.replace(/\s+/g, ' ').trim().toLowerCase()
  const id = key ? BY_TEXT.get(key) ?? null : null
  return id && hasClip(id) ? id : null
}
export const recordedClip = (id: string) => resolveRecordedClip(id, hasClip)
export const recordedVoices = () => [...new Set([...URLS.keys()].filter((k) => !k.startsWith('sfx/')).map((k) => k.split('/')[0]))]
export const clipCount = () => [...URLS.keys()].filter((k) => !k.startsWith('sfx/')).length
/** Slots that have one of Liam's files. */
export const sfxFiles = () => [...URLS.keys()].filter((k) => k.startsWith('sfx/')).map((k) => k.slice(4).replace(/\.[^.]+$/, ''))

// ── subtitles
export const useSubtitle = create<{ text: string | null }>(() => ({ text: null }))

// ── is the sim running? (set by careerNarration: acLaunch; live telemetry frames)
let lastFrameAt = 0
let launchActive: () => unknown = () => null
export function setLaunchProbe(f: () => unknown) { launchActive = f }
export function noteFrame() { lastFrameAt = Date.now() }
export const simRunning = () => simBusy({ acLaunch: launchActive(), lastFrameAt, now: Date.now() })

// ── tray reopen (release-demo): the window that comes back after a race must not re-announce the screen it lands on.
// The main process opens that window with ?reopen=tray; screen lines stay quiet until the tray snapshot has been applied
// (markTrayReopen) plus a short grace, capped at 20 s. Event lines (the race result, trophies) still play.
const REOPEN_CAP_MS = 20000, REOPEN_GRACE_MS = 3000
let quietScreensUntil = typeof location !== 'undefined' && /[?&]reopen=tray(&|$)/.test(location.search ?? '') ? Date.now() + REOPEN_CAP_MS : 0
export function markTrayReopen(now = Date.now()) { quietScreensUntil = Math.max(Math.min(quietScreensUntil, now + REOPEN_GRACE_MS), now + REOPEN_GRACE_MS) }
export const screensQuiet = (now = Date.now()) => now < quietScreensUntil
/** Test hook. */
export function resetTrayReopen() { quietScreensUntil = 0 }

// ── narration queue
type Kind = 'screen' | 'event'
interface Item { key: string; clips: string[]; kind: Kind }
let queue: Item[] = []
let current: { item: Item; audio: HTMLAudioElement | null; idx: number } | null = null
// grok/apex-sim-coach-FIX: remember when each clip was last spoken so welcome / screen lines
// don't fire again the moment the window returns from a session. 90 s is long enough to cover
// a pit return and the tray reopen; event lines (results, trophies) are not gated by this.
const lastSaid = new Map<string, number>()
const SCREEN_REPEAT_MS = 90_000
// Once the tutorial is finished, never re-explain the same tab. Stored permanently.
const EXPLAINED_KEY = 'apex.explainedScreens'
function explainedScreens(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(EXPLAINED_KEY) || '[]')) } catch { return new Set() }
}
function markExplained(id: string) {
  const s = explainedScreens(); s.add(id)
  try { localStorage.setItem(EXPLAINED_KEY, JSON.stringify([...s])) } catch {}
}
function tutorialDone(): boolean {
  try { return localStorage.getItem('apex.tutorialDone') === '1' || !!document.querySelector('[data-tour-done]') } catch { return false }
}
let clearTimer: ReturnType<typeof setTimeout> | undefined
let listeners: ((b: boolean) => void)[] = []
export function onVoiceover(cb: (busy: boolean) => void) { listeners.push(cb); return () => { listeners = listeners.filter((x) => x !== cb) } }
const emit = () => { const b = voBusy(); listeners.forEach((l) => l(b)) }

/** True while a recorded line is playing or waiting (the generated voice stays quiet meanwhile). */
export const voBusy = () => !!current || queue.length > 0
let lastAnnounceAt = 0
/** A recorded line for the same moment was just started (the generated voice's duplicate should be dropped). */
export const justAnnounced = (now = Date.now()) => now - lastAnnounceAt < 300

function stopAudio() {
  const a = current?.audio
  if (a) { a.onended = null; a.onerror = null; try { a.pause() } catch { /* jsdom */ } a.src = '' }
  current = null
}

function showSubtitle(text: string) {
  if (clearTimer) clearTimeout(clearTimer)
  useSubtitle.setState({ text: settings().subtitles ? text : null })
}
function hideSubtitleSoon() { if (clearTimer) clearTimeout(clearTimer); clearTimer = setTimeout(() => useSubtitle.setState({ text: null }), 900) }

function playItem(item: Item) {
  const text = item.clips.map(clipText).filter(Boolean).join(' ')
  current = { item, audio: null, idx: 0 }
  showSubtitle(text)
  playClip()
  emit()
}

function playClip(): void {
  const c = current
  if (!c) return
  const id = c.item.clips[c.idx]
  const url = id ? clipUrl(id) : null
  if (!url) {
    if (id) console.warn('[narration] missing clip', id)
    return advance()
  }
  if (typeof Audio === 'undefined') { c.audio = null; return } // headless tests: the item stays "playing" until finished/stopped
  const a = new Audio(url)
  a.volume = settings().volume
  c.audio = a
  a.onended = () => advance()
  a.onerror = () => advance() // missing/corrupt file: skip silently
  try { const pr = a.play(); if (pr && typeof pr.catch === 'function') pr.catch(() => advance()) } catch { advance() }
}

function advance(): void {
  const c = current
  if (!c) return
  c.idx++
  if (c.idx < c.item.clips.length) return playClip()
  current = null
  const n = queue.shift()
  if (n) playItem(n)
  else { hideSubtitleSoon(); emit() }
}

/** Test hook / headless: finish the current line. */
export function finishCurrent() { if (current) { current.idx = current.item.clips.length - 1; advance() } }

/**
 * Speak a recorded announcement. Returns false (and plays nothing) when narration is off, the sim is running,
 * or none of the clips exist for the chosen voice, so the caller can fall back to the generated voice.
 */
export function announce(clips: string[], o: { kind?: Kind; key?: string } = {}): boolean {

  // grok/apex-sim-coach-FIX
  const kind = o.kind ?? 'event'
  if (kind === 'screen') {
    const id = clips[0]
    if (id && explainedScreens().has(id)) return true // already explained: swallow so the generated voice does not repeat it
    const prev = id ? lastSaid.get(id) : undefined
    if (prev != null && Date.now() - prev < SCREEN_REPEAT_MS) return true
    if (current?.item.kind === 'screen') return false // already talking; don't stack
    if (current?.item.kind === 'event' || queue.some((q) => q.kind === 'event')) return false // review is talking
  }
  const s = settings()
  if (!s.enabled || s.volume <= 0 || simRunning()) return false
  // swallowed (true) so the generated voice doesn't say the screen either
  if ((o.kind ?? 'event') === 'screen' && screensQuiet()) return true
  const have = clips.map((id) => recordedClip(id)).filter((id): id is string => !!id)
  if (!have.length) {
    console.warn('[narration] no recording for', clips.join(', '))
    const text = clips.map((id) => clipText(id)).filter(Boolean).join(' ')
    if (text) showSubtitle(text)
    return false
  }
  const item: Item = { key: o.key ?? have.join('+'), clips: have, kind: o.kind ?? 'event' }
  lastAnnounceAt = Date.now()
  if (current?.item.key === item.key) return true
  if (kind === 'screen' && clips[0]) {
    lastSaid.set(clips[0], Date.now())
    markExplained(clips[0]) // always remember, tutorial or not
  }
  if (item.kind === 'screen') {
    queue = queue.filter((q) => q.kind !== 'screen')
    if (current?.item.kind === 'event') { queue = enqueueAnnouncement(queue, item); emit(); return true }
    if (!current || current.item.kind === 'screen') { stopAudio(); playItem(item); return true }
    queue = enqueueAnnouncement(queue, item)
  } else {
    queue = queue.filter((q) => q.kind !== 'screen')
    if (current?.item.kind === 'screen') { stopAudio(); playItem(item); return true }
    if (!current) { playItem(item); return true }
    queue = enqueueAnnouncement(queue, item)
  }
  emit()
  return true
}
export const narrateScreen = (id: string) => announce([id], { kind: 'screen' })
export function noteScreen(id: string) { lastSaid.set(id, Date.now()); markExplained(id) }
export const narrateEvent = (...ids: string[]) => announce(ids, { kind: 'event' })

/** Race launch / sim start: fade the line out and drop everything queued. Reduced motion → cut immediately. */
export function duck() {
  queue = []
  for (const s of sfxPlaying) { try { s.pause() } catch { /* jsdom */ } }
  sfxPlaying.clear()
  const a = current?.audio
  const calm = useApp.getState().settings?.reducedMotion
  if (a && !calm && typeof window !== 'undefined') {
    current = null
    const v0 = a.volume
    let i = 0
    const t = setInterval(() => { i++; a.volume = Math.max(0, v0 * (1 - i / 8)); if (i >= 8) { clearInterval(t); try { a.pause() } catch { /* jsdom */ } a.src = '' } }, 40)
  } else stopAudio()
  useSubtitle.setState({ text: null })
  emit()
}
export function stopVoiceover() { queue = []; stopAudio(); useSubtitle.setState({ text: null }); emit() }

// ── sound effects
const SUBTLE: ReadonlySet<SfxId> = SUBTLE_SFX // v1.5.36: confirm, back, position ticks and the inbox ping (shared/voice/voiceover.ts SFX_SLOTS)
const sfxPlaying = new Set<HTMLAudioElement>()
let lastBigAt = 0
/** Play the file in an effect slot (Liam's own audio). Never while the sim runs; big effects don't stack within 1.5 s. Returns false if nothing played. */
export function playSfx(id: SfxId): boolean {
  const s = settings()
  if (!s.sfx || s.sfxVolume <= 0 || simRunning()) return false
  const url = clipUrl(id)
  if (!url) return false
  const now = Date.now()
  if (!SUBTLE.has(id)) { if (now - lastBigAt < 1500) return true; lastBigAt = now }
  if (typeof Audio === 'undefined') return true
  const a = new Audio(url)
  a.volume = s.sfxVolume * (SUBTLE.has(id) ? 0.6 : 1)
  sfxPlaying.add(a)
  a.onended = a.onerror = () => sfxPlaying.delete(a)
  try { const pr = a.play(); if (pr && typeof pr.catch === 'function') pr.catch(() => sfxPlaying.delete(a)) } catch { sfxPlaying.delete(a) }
  return true
}
/**
 * Gate for the app's earlier synthesised cues (lib/sfx.ts). Returns true when the cue was handled here:
 * played from Liam's file for the matching slot, or deliberately silent (effects off, or AC running).
 * Returns false when the slot has no file, so the earlier synthesised cue plays as it did before.
 */
export function cueViaSlot(cue: string): boolean {
  if (!settings().sfx || simRunning()) return true
  const id = CUE_TO_SFX[cue]
  return id ? playSfx(id) : false
}
/** v1.5.36: the first slot in the list that has one of Liam's files plays (e.g. engine start, else the purchase chime). */
export function playFirstSfx(ids: (SfxId | undefined)[]): boolean {
  for (const id of ids) if (id && playSfx(id)) return true
  return false
}
/** v1.5.36: play the slot wired to an app moment (garage door, repair, press cameras, mail, drill pass…). Missing file = silent. */
/**
 * v1.5.37: licence ceremony sequence (reveal, firework at 0.9 s, celebrate at 1.6 s), the timings from LicenceReveal.tsx.
 * Respects the effects switch and volume, and stays quiet while Assetto Corsa runs. Returns false if no clip exists.
 */
export function playLicenceCeremony(): boolean {
  const s = settings()
  if (!s.sfx || s.sfxVolume <= 0 || simRunning()) return false
  const schedule: [LicenceSfxName, number][] = [['reveal', 0], ['firework', 900], ['celebrate', 1600]]
  let any = false
  for (const [name, delay] of schedule) {
    const url = licenceSfxUrl(name)
    if (!url) continue
    any = true
    const start = () => {
      if (simRunning() || typeof Audio === 'undefined') return
      const a = new Audio(url)
      a.volume = s.sfxVolume * 0.8
      sfxPlaying.add(a)
      a.onended = a.onerror = () => sfxPlaying.delete(a)
      try { const pr = a.play(); if (pr && typeof pr.catch === 'function') pr.catch(() => sfxPlaying.delete(a)) } catch { sfxPlaying.delete(a) }
    }
    if (delay === 0) start(); else setTimeout(start, delay)
  }
  return any
}
export const playSfxEvent = (ev: SfxEvent): boolean => playSfx(SFX_EVENTS[ev])
/** Effects switched on and AC not running (used when deciding whether a fallback sound may play). */
export const sfxAllowed = () => settings().sfx && !simRunning()

