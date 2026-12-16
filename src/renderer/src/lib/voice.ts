// Renderer voice service. One voice speaks both the menus and the coach.
// v1.5.12: pre-recorded clips (resources/voiceover) play first. Anything they don't cover is spoken by the local
// Kokoro voice in the main process. No network voice service is called.
// Long text is split into sentences; the next sentence is synthesised while the current one plays.
import { api } from './api'
import { useApp } from './store'
import type { ElevenKind } from '@shared/voice/eleven'
import { NAME_DB, nameClipIds } from '@shared/voice/names'
import { isPauseText, spokenLine, type SpeechVars, type Spoken } from '@shared/voice/dialogue'
import { humanise, pick, sentenceChunks, Vars } from '@shared/voice/phrases'
import { clipUrl, hasClip, justAnnounced, narrateEvent, narrateScreen, noteScreen, onVoiceover, screensQuiet, voBusy } from './voiceover'
import { delivery, impulseResponse, moodFor, ROOMS, shapeText, wetDry, type Delivery, type Mood, type ReverbLevel } from '@shared/voice/expression'

export type Priority = 'nav' | 'coach' | 'callout'
const RANK: Record<Priority, number> = { nav: 0, coach: 1, callout: 2 }

interface Item { text: string; key?: string; clipId?: string; pause?: boolean; priority: Priority; group?: number; d?: Delivery; eleven?: ElevenKind }
/** ~0.18 s of silence, so a dash in a line is a breath rather than a spoken word. */
let silenceUrl: string | null = null
function pauseUrl(): string {
  if (silenceUrl) return silenceUrl
  const sr = 22050, n = Math.round(sr * 0.18), data = n * 2
  const bytes = new Uint8Array(44 + data)
  const v = new DataView(bytes.buffer)
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[o + i] = s.charCodeAt(i) }
  w(0, 'RIFF'); v.setUint32(4, 36 + data, true); w(8, 'WAVE'); w(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  w(36, 'data'); v.setUint32(40, data, true)
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  silenceUrl = `data:audio/wav;base64,${btoa(s)}`
  return silenceUrl
}
let groupSeq = 0
let lastEngine = ''
let lastError = ''
export const currentEngine = () => lastEngine
/** v1.5.9: why the last line was silent ('' = it played; 'no-clip' = no key / offline with nothing cached). */
export const lastNarrationError = () => lastError

let current: { item: Item; audio?: HTMLAudioElement } | null = null
const queue: Item[] = []
let speakingListeners: ((s: boolean) => void)[] = []
let lastNav = ''
const deferred: (() => void)[] = []
onVoiceover((busy) => { if (!busy) deferred.splice(0).forEach((f) => f()) })
let lastNavAt = 0

export function onSpeaking(cb: (s: boolean) => void) {
  speakingListeners.push(cb)
  return () => { speakingListeners = speakingListeners.filter((x) => x !== cb) }
}
const emit = (s: boolean) => speakingListeners.forEach((l) => l(s))

function stopCurrent() {
  if (current?.audio) { current.audio.pause(); current.audio.src = '' }
  current = null
}

async function play(item: Item) {
  const s = useApp.getState().settings.voice
  current = { item }
  emit(true)
  const url = await synth(item)
  if (current?.item !== item) return // superseded while synthesising
  // prefetch the next queued chunk so there's no gap between sentences
  if (queue[0]) synth(queue[0])
  const done = () => { if (current?.item === item) { current = null; emit(false); next() } }
  if (url) {
    const audio = new Audio()
    audio.crossOrigin = 'anonymous' // apexaudio:// answers with CORS, so Web Audio may process it
    audio.src = url
    const d = item.d
    audio.volume = Math.max(0, Math.min(1, s.volume * Math.min(1.2, d?.gain ?? 1)))
    if (d && Math.abs(d.pitch - 1) > 0.001) { audio.preservesPitch = false; audio.playbackRate = d.pitch }
    routeThroughRoom(audio, s.reverb ?? 'subtle', d)
    current.audio = audio
    audio.onended = done
    audio.onerror = () => { current && (current.audio = undefined); done() }
    audio.play().catch(() => done())
  } else done() // ElevenLabs only: no clip = silence, never a robotic fallback voice
}

const pending = new Map<string, Promise<string | null>>()
const NAME_CLIPS = nameClipIds()
function recordedNameUrl(text: string): string | null {
  const k = text.trim().toLowerCase()
  const hit = NAME_DB.find((e) => e.name.toLowerCase() === k || e.say.toLowerCase() === k)
  return hit ? clipUrl(NAME_CLIPS.get(hit.name) ?? '') : null
}
function synth(item: Item): Promise<string | null> {
  if (item.pause || isPauseText(item.text) || item.clipId === 'seg.x') { lastEngine = 'clip'; lastError = ''; return Promise.resolve(pauseUrl()) }
  if (item.clipId) {
    const url = clipUrl(item.clipId)
    if (url) { lastEngine = 'clip'; lastError = ''; return Promise.resolve(url) }
  } else {
    const named = recordedNameUrl(item.text)
    if (named) { lastEngine = 'clip'; lastError = ''; return Promise.resolve(named) }
  }
  const s = useApp.getState().settings.voice
  const st = item.d ? { speed: item.d.speed, noiseScale: item.d.noiseScale, noiseW: item.d.noiseW } : undefined
  const k = `${s.narrator?.engine ?? ''}|${s.narrator?.rawId ?? ''}|${s.engine}|${s.kokoroVoice}|${s.piperVoice}|${s.rate}|${s.pack}|${item.key ?? ''}|${st ? `${st.speed.toFixed(2)}/${st.noiseScale.toFixed(2)}/${st.noiseW.toFixed(2)}` : ''}|${item.text}`
  let p = pending.get(k)
  if (!p) {
    const s2 = useApp.getState().settings.voice
    p = api.voice.speak({
      text: item.text, key: item.key, voice: s2.piperVoice, rate: s2.rate, pack: s2.pack, engine: 'kokoro',
      kokoroVoice: s2.kokoroVoice, narrator: s2.narrator?.engine === 'kokoro' ? s2.narrator : { engine: 'kokoro', rawId: s2.kokoroVoice },
    }).then((r: { url?: string } | null) => { if (r?.url) { lastEngine = 'kokoro'; lastError = ''; return r.url } lastError = 'no-clip'; return null }).catch((e: { message?: string }) => { lastError = String(e?.message ?? e); return null })
    pending.set(k, p)
    if (pending.size > 40) pending.delete(pending.keys().next().value as string)
  }
  return p
}

function next() {
  const item = queue.shift()
  if (item) play(item)
}

export function speak(text: string, opts: { key?: string; priority?: Priority; raw?: boolean; mood?: Mood; eleven?: ElevenKind } = {}) {
  const st = useApp.getState().settings.voice
  const priority = opts.priority ?? 'coach'
  if (priority === 'nav' ? !st.menuNarration : !st.coachVoice) return
  if (!text.trim() || st.volume <= 0) return
  // v1.5.2 recorded ElevenLabs narration: a recorded line for the same moment replaces this one; anything else
  // waits until the recorded line has finished (menu lines are simply dropped). Live callouts are never held back.
  if (priority !== 'callout' && voBusy()) {
    if (priority === 'nav' || justAnnounced()) return
    if (deferred.length < 3) deferred.push(() => speak(text, opts))
    return
  }
  // v1.4.4: delivery follows the context — excited for a PB or a win, calm coaching, urgent warnings, dry spotter
  const mood = moodFor(priority, opts.key, text, opts.mood)
  const d = delivery(mood, st.expressiveness)
  const spoken = shapeText(opts.raw || opts.key ? text : humanise(text), mood, st.expressiveness)
  const chunks = priority === 'coach' && !opts.key ? sentenceChunks(spoken) : [spoken]
  if (chunks.length > 1) {
    const group = ++groupSeq
    const [first, ...rest] = chunks
    enqueue({ text: first, priority, group, d, eleven: opts.eleven })
    for (const c of rest) queue.push({ text: c, priority, group, d, eleven: opts.eleven })
    if (queue[0]) synth(queue[0])
    return
  }
  enqueue({ text: chunks[0], key: opts.key, priority, d, eleven: opts.eleven })
}

/** v1.5.7: the exact sentences speak() would voice for a coach line (so pre-recorded ElevenLabs clips match the cache key). */
export function spokenChunks(text: string, mood?: Mood): string[] {
  const st = useApp.getState().settings.voice
  const m = moodFor('coach', undefined, text, mood)
  return sentenceChunks(shapeText(humanise(text), m, st.expressiveness))
}

// ---- v1.4.4 room sound: dry + ConvolverNode wet mix, impulse response generated (no audio files) ----
let ctx: AudioContext | null = null
const convolvers = new Map<string, ConvolverNode>()
function room(level: Exclude<ReverbLevel, 'off'>): ConvolverNode | null {
  if (!ctx) return null
  let c = convolvers.get(level)
  if (!c) {
    const [l, r] = impulseResponse(ctx.sampleRate, ROOMS[level], level === 'arena' ? 7 : 3)
    const buf = ctx.createBuffer(2, l.length, ctx.sampleRate)
    buf.copyToChannel(l as Float32Array<ArrayBuffer>, 0); buf.copyToChannel(r as Float32Array<ArrayBuffer>, 1)
    c = ctx.createConvolver(); c.normalize = true; c.buffer = buf
    c.connect(ctx.destination)
    convolvers.set(level, c)
  }
  return c
}
/** Sends the clip dry to the speakers plus a wet share through the room. Spotter calls and 'off' stay dry. */
function routeThroughRoom(audio: HTMLAudioElement, level: ReverbLevel, d?: Delivery) {
  const { wet, dry } = wetDry(level, d ?? delivery('neutral'))
  if (wet <= 0 || level === 'off' || typeof AudioContext === 'undefined') return
  try {
    ctx = ctx ?? new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const conv = room(level)
    if (!conv) return
    const src = ctx.createMediaElementSource(audio)
    const dryG = ctx.createGain(); dryG.gain.value = dry
    const wetG = ctx.createGain(); wetG.gain.value = wet
    src.connect(dryG).connect(ctx.destination)
    src.connect(wetG).connect(conv)
    audio.addEventListener('ended', () => { try { src.disconnect(); dryG.disconnect(); wetG.disconnect() } catch { /* already gone */ } }, { once: true })
  } catch { /* Web Audio unavailable: plays dry */ }
}

/** Play recorded segments back to back. A segment with no clip is spoken by Kokoro on its own. */
export function speakSequence(parts: Spoken[], priority: Priority = 'coach') {
  const st = useApp.getState().settings.voice
  if (priority === 'nav' ? !st.menuNarration : !st.coachVoice) return
  if (st.volume <= 0) return
  const audible = parts.filter((p) => p.text.trim())
  if (!audible.length) return
  if (priority !== 'callout' && voBusy()) {
    if (priority === 'nav' || justAnnounced()) return
    if (deferred.length < 3) deferred.push(() => speakSequence(parts, priority))
    return
  }
  const group = ++groupSeq
  const d = delivery(moodFor(priority, audible[0].id, audible.map((p) => p.text).join(' ')), st.expressiveness)
  const items: Item[] = audible.map((p) => ({ text: p.text, key: p.id, pause: p.pause || isPauseText(p.text), clipId: p.open || p.pause || isPauseText(p.text) ? undefined : p.id, priority, group, d }))
  const [first, ...rest] = items
  if (!current) { play(first); for (const it of rest) queue.push(it); return }
  enqueue(first)
  if (current?.item === first) queue.unshift(...rest)
  else {
    const at = queue.indexOf(first)
    if (at >= 0) queue.splice(at + 1, 0, ...rest)
    else for (const it of rest) queue.push(it)
  }
}

/** Speak a randomised conversational line from the phrase bank. */
export function say(key: string, vars: Vars = {}, priority: Priority = 'coach') {
  const seq = spokenLine(key, vars as SpeechVars)
  if (seq?.parts.length) { speakSequence(seq.parts, priority); return seq.text }
  const p = pick(key, vars)
  if (p.text && hasClip(`say.${key}`) && narrateEvent(`say.${key}`)) return p.text
  if (p.text) speak(p.text, { key: p.key, priority })
  return p.text
}

function enqueue(item: Item) {
  const priority = item.priority
  if (!current) return play(item)
  const cur = current.item.priority
  if (priority === 'nav') {
    // navigation lines replace each other and never interrupt the coach
    if (cur === 'nav') { stopCurrent(); return play(item) }
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].priority === 'nav') queue.splice(i, 1)
    queue.push(item)
    return
  }
  if (RANK[priority] > RANK[cur] || cur === 'nav') {
    // drop the rest of an interrupted multi-sentence line too
    const g = current.item.group
    if (g) for (let i = queue.length - 1; i >= 0; i--) if (queue[i].group === g) queue.splice(i, 1)
    stopCurrent(); return play(item)
  }
  if (priority === 'callout') { // keep only the freshest callout waiting
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].priority === 'callout') queue.splice(i, 1)
  }
  queue.push(item)
}

export function narrate(text: string, key?: string) {
  const now = Date.now()
  if (text === lastNav && now - lastNavAt < 1500) return
  lastNav = text; lastNavAt = now
  speak(text, { key, priority: 'nav' })
}

/** Narrate a screen with a varied, natural line (falls back to the fixed NAV_LINES text). */
export function narrateRoute(route: string, vars: Vars = {}) {
  if (screensQuiet()) return // back from a race: the debrief is the only line
  if (voBusy()) return // a review or event is talking; don't talk over it
  if (narrateScreen(`nav.${route}`)) return // recorded line, or already explained
  if (!useApp.getState().settings.voice.menuNarration) return
  noteScreen(`nav.${route}`)
  const seq = spokenLine(`nav.${route}`, vars as SpeechVars)
  if (seq?.parts.length) { speakSequence(seq.parts, 'nav'); return }
  const p = pick(`nav.${route}`, vars)
  narrate(p.text || NAV_LINES[`nav.${route}`] || '', p.text ? p.key : `nav.${route}`)
}

export function stopSpeaking() { queue.length = 0; stopCurrent(); emit(false) }

/** Global hover/focus narration for any element tagged with data-narrate. */
export function installNarration() {
  let timer: number | undefined
  let lastEl: Element | null = null
  const handler = (e: Event) => {
    const el = (e.target as Element | null)?.closest?.('[data-narrate]')
    if (!el || el === lastEl) return
    lastEl = el
    window.clearTimeout(timer)
    timer = window.setTimeout(() => narrate(el.getAttribute('data-narrate')!, el.getAttribute('data-narrate-key') ?? undefined), 380)
  }
  const leave = (e: Event) => { const el = (e.target as Element | null)?.closest?.('[data-narrate]'); if (el === lastEl) { lastEl = null; window.clearTimeout(timer) } }
  document.addEventListener('mouseover', handler)
  document.addEventListener('focusin', handler)
  document.addEventListener('mouseout', leave)
  return () => { document.removeEventListener('mouseover', handler); document.removeEventListener('focusin', handler); document.removeEventListener('mouseout', leave) }
}

/** Standard line keys a voice pack can provide. Documented in the README. */
export const NAV_LINES: Record<string, string> = {
  'nav.dashboard': 'Dashboard. Your progress at a glance.',
  'nav.profile': 'Your driver profile.',
  'nav.tracks': 'Your track library.',
  'nav.track': 'Track breakdown.',
  'nav.live': 'Live telemetry. Connect a sim or start the demo.',
  'nav.sessions': 'Sessions. Every outing you have recorded.',
  'nav.analysis': 'Lap analysis. Overlays, delta and corners.',
  'nav.coach': 'Coach. Your personal debrief.',
  'nav.programme': 'Twelve month programme.',
  'nav.tips': 'Tips library.',
  'nav.garage': 'Garage. Sim setup, field of view and wheel settings.',
  'nav.goals': 'Goals, planner and achievements.',
  'nav.settings': 'Settings.',
  'nav.legends': 'Legends Challenge. Your laps against the record holders.',
  'nav.challenges': 'Challenges. Pick your next stage.',
  'nav.career': 'Career mode. Let’s see what’s in the garage.',
  'nav.mechanics': 'Car mechanics and setup guide.'
}
