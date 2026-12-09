// Renderer voice service. One voice speaks both the menus and the coach.
// Resolution order for every line:
//   1. active voice pack clip (by line key, then by exact text)   — handled in main
//   2. Piper British voice (offline neural TTS, cached WAV)       — handled in main
//   3. OS / Web Speech fallback, preferring an en-GB voice
import { api } from './api'
import { useApp } from './store'

export type Priority = 'nav' | 'coach' | 'callout'
const RANK: Record<Priority, number> = { nav: 0, coach: 1, callout: 2 }

interface Item { text: string; key?: string; priority: Priority }

let current: { item: Item; audio?: HTMLAudioElement } | null = null
const queue: Item[] = []
let speakingListeners: ((s: boolean) => void)[] = []
let lastNav = ''
let lastNavAt = 0

export function onSpeaking(cb: (s: boolean) => void) {
  speakingListeners.push(cb)
  return () => { speakingListeners = speakingListeners.filter((x) => x !== cb) }
}
const emit = (s: boolean) => speakingListeners.forEach((l) => l(s))

function stopCurrent() {
  if (current?.audio) { current.audio.pause(); current.audio.src = '' }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  current = null
}

function pickWebVoice(male: boolean): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? []
  const gb = voices.filter((v) => /en[-_]GB/i.test(v.lang))
  const pool = gb.length ? gb : voices.filter((v) => /^en/i.test(v.lang))
  const maleRe = /(male|george|ryan|thomas|daniel|arthur|oliver)/i
  const femaleRe = /(female|hazel|libby|sonia|susan|kate|serena|amy|emma)/i
  return pool.find((v) => (male ? maleRe : femaleRe).test(v.name)) ?? pool[0]
}

async function play(item: Item) {
  const s = useApp.getState().settings.voice
  current = { item }
  emit(true)
  let url: string | null = null
  try { url = await api.voice.speak({ text: item.text, key: item.key, voice: s.piperVoice, rate: s.rate, pack: s.pack }) } catch { url = null }
  if (current?.item !== item) return // superseded while synthesising
  const done = () => { if (current?.item === item) { current = null; emit(false); next() } }
  if (url) {
    const audio = new Audio(url)
    audio.volume = Math.max(0, Math.min(1, s.volume))
    current.audio = audio
    audio.onended = done
    audio.onerror = () => { current && (current.audio = undefined); webSpeak(item, done) }
    audio.play().catch(() => webSpeak(item, done))
  } else webSpeak(item, done)
}

function webSpeak(item: Item, done: () => void) {
  if (!('speechSynthesis' in window)) return done()
  const s = useApp.getState().settings.voice
  const u = new SpeechSynthesisUtterance(item.text)
  u.lang = 'en-GB'
  const v = pickWebVoice(s.piperVoice === 'northern_male')
  if (v) u.voice = v
  u.volume = s.volume
  u.rate = s.rate
  u.onend = done
  u.onerror = done
  window.speechSynthesis.speak(u)
}

function next() {
  const item = queue.shift()
  if (item) play(item)
}

export function speak(text: string, opts: { key?: string; priority?: Priority } = {}) {
  const st = useApp.getState().settings.voice
  const priority = opts.priority ?? 'coach'
  if (priority === 'nav' ? !st.menuNarration : !st.coachVoice) return
  if (!text.trim() || st.volume <= 0) return
  const item: Item = { text, key: opts.key, priority }
  if (!current) return play(item)
  const cur = current.item.priority
  if (priority === 'nav') {
    // navigation lines replace each other and never interrupt the coach
    if (cur === 'nav') { stopCurrent(); return play(item) }
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].priority === 'nav') queue.splice(i, 1)
    queue.push(item)
    return
  }
  if (RANK[priority] > RANK[cur] || cur === 'nav') { stopCurrent(); return play(item) }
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
  window.speechSynthesis?.getVoices()
  return () => { document.removeEventListener('mouseover', handler); document.removeEventListener('focusin', handler); document.removeEventListener('mouseout', leave) }
}

/** Standard line keys a voice pack can provide. Documented in the README. */
export const NAV_LINES: Record<string, string> = {
  'nav.dashboard': 'Dashboard. Your progress at a glance.',
  'nav.live': 'Live telemetry. Connect a sim or start the demo.',
  'nav.sessions': 'Sessions. Every outing you have recorded.',
  'nav.analysis': 'Lap analysis. Overlays, delta and corners.',
  'nav.coach': 'Coach. Your personal debrief.',
  'nav.programme': 'Twelve month programme.',
  'nav.tips': 'Tips library.',
  'nav.garage': 'Garage. Sim setup, field of view and wheel settings.',
  'nav.goals': 'Goals, planner and achievements.',
  'nav.settings': 'Settings.'
}
