// Spoken lines for v1.5.12. Every finite phrase is a clip id in tools/voiceover/lines.json.
// Templates split into fixed segments plus shared value clips (names, tracks, numbers).
// Open-ended fragments stay unmarked so the player can speak them with Kokoro, one segment at a time.
import { PHRASES } from './phrases'
import { NAME_DB, nameClipIds } from './names'
import { TRACKS } from '../tracks'
import { ALL_WEEKS } from '../programme/curriculum'
import { STOCK_TRACKS } from '../career/tracks'
import { RIVAL_NAMES, RIVAL_NAMES_EXTRA, STAGE_SETUP_FOCUS } from '../career/catalog'
import { STYLE_INFO } from '../career/driverPersona'
import recRaw from '../career/data/career-mods.json'
import { EXTRA } from './dialogue-banks'

export const VOICE_CHAR_CAP = 50_000

export const KOKORO_EXCEPTIONS = [
  'Debrief finding prose ({text}) — written per session from telemetry, not a fixed sentence.',
  'Practice-breakdown paragraphs — lap times, percentages, sector gaps and rival gaps composed on the day.',
  'Lesson, tip, legend and mechanics read-outs — long curriculum and guide text.',
  'Emails, unlock names and challenge briefs — titles come from the live career.',
  'Lap times written as minutes and seconds (1:23.456). A time of 100 seconds or under is spoken from number clips; anything longer is spoken locally.',
  'Corner names that are not in the recorded list and are not "Turn" plus a number from 1 to 40.',
  'Track names that are not in the career list, the stock list, or the built-in demo circuits.',
  'Driver names that are not in the name database, and rival names outside the roster.',
  'Numbers above 100, and finishing positions above 40.',
  'A custom pronunciation the driver typed that is not already in the name database.',
]

export interface Spoken { id?: string; text: string; open?: boolean; glue?: '-'; pause?: boolean }
/** A dash used as a pause. It is not a clip: the recording of "—" came out as speech. */
export function isPauseText(text: string): boolean {
  const t = text.trim()
  return !!t && /^[\u2014\u2013\-]+$/.test(t)
}
export interface SpeechVars {
  name?: string
  track?: string
  corner?: string
  drill?: string
  level?: string
  remaining?: number
  n?: number
  target?: number
  days?: number
  daysLeft?: number
  delta?: number | string
  lost?: number | string
  laps?: number
  pos?: number
  round?: number
  why?: string
  text?: string
  note?: string
  corners?: number
  length?: number | string
  rival?: string
  where?: 'ac' | 'targets' | string
  time?: number | string
  setup?: string
}

export interface VoiceLine { id: string; text: string; group: string }

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const ORDS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first', 'thirty-second', 'thirty-third', 'thirty-fourth', 'thirty-fifth', 'thirty-sixth', 'thirty-seventh', 'thirty-eighth', 'thirty-ninth', 'fortieth']

export function words(n: number): string {
  const x = Math.round(n)
  if (x < 20) return NUM[x] ?? String(x)
  if (x === 100) return 'one hundred'
  if (x < 100) {
    const t = Math.floor(x / 10), u = x % 10
    return TENS[t] + (u ? '-' + NUM[u] : '')
  }
  return String(x)
}

export function slug(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 72)
}

const TOKEN = /\{(name|track|corner|drill|level|remaining|n|target|days|daysLeft|delta|lost|laps|pos|round|rival|where|note|why|Why|text|note|time|corners|length|unit|lapword|setup)\}/g

function normalise(tmpl: string): string {
  return tmpl.replace(/day\{s\}/g, '{unit}')
}

type Bit = { lit: string } | { slot: string }

function tokenize(tmpl: string): Bit[] {
  const bits: Bit[] = []
  const re = new RegExp(TOKEN.source, 'g')
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(tmpl))) {
    if (m.index > last) bits.push({ lit: tmpl.slice(last, m.index) })
    bits.push({ slot: m[1] === 'Why' ? 'Why' : m[1] })
    last = m.index + m[0].length
  }
  if (last < tmpl.length) bits.push({ lit: tmpl.slice(last) })
  return bits
}

const byText = new Map<string, string>()
const lines: VoiceLine[] = []
const recent = new Map<string, number[]>()

function claim(text: string, preferred: string, group: string): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t) return ''
  const hit = byText.get(t)
  if (hit) return hit
  let id = preferred
  let n = 2
  const taken = new Set(lines.map((l) => l.id))
  while (taken.has(id) || [...byText.values()].includes(id)) id = `${preferred}-${n++}`
  byText.set(t, id)
  lines.push({ id, text: t, group })
  return id
}

function lit(text: string, group: string): Spoken | null {
  const raw = text.replace(/\s+/g, ' ')
  const trimmed = raw.trim()
  if (!trimmed) return null
  let glue: '-' | undefined
  let spoken = trimmed
  if (spoken.startsWith('-') && !isPauseText(spoken)) { glue = '-'; spoken = spoken.replace(/^-+\s*/, '').trim() }
  if (!spoken) return null
  if (isPauseText(spoken)) return { text: spoken, pause: true }
  const id = claim(spoken, `seg.${slug(spoken) || 'x'}`, group)
  // A comma-ended head also needs the full-stop form for when the name is left out.
  if (/,\s*$/.test(spoken)) claim(spoken.replace(/,\s*$/, '.'), `seg.${slug(spoken.replace(/,\s*$/, '.')) || 'x'}`, group)
  if (/^[.,!?;:]+\s*/.test(spoken)) {
    const stripped = spoken.replace(/^[.,!?;:]+\s*/, '').trim()
    if (stripped) claim(stripped, `seg.${slug(stripped)}`, group)
  }
  return { id, text: spoken, glue }
}

function punctOnly(text: string): boolean {
  const t = text.trim()
  return !!t && /^[.,!?;:]+$/.test(t)
}

function registerLiteral(text: string, group: string) {
  if (punctOnly(text) || isPauseText(text)) return
  lit(text, group)
}

const LEVELS_SPOKEN: Record<string, string> = { casual: 'Casual', semipro: 'Semi-Pro', pro: 'Professional', Casual: 'Casual', 'Semi-Pro': 'Semi-Pro', Professional: 'Professional' }

const FIXED_WHYS = [
  'carry more speed through the middle',
  'front lock-up, bleed off the brake',
  'wheelspin on exit, squeeze the throttle',
  'late on the throttle',
]

function trackList(): string[] {
  const names = new Set<string>()
  for (const t of TRACKS) names.add(t.name)
  for (const t of STOCK_TRACKS) if (t.name) names.add(t.name)
  const raw = recRaw as { kind?: string; name?: string; notes?: string }[]
  for (const r of raw) if (r.kind === 'track' && r.name && !/as of 17 Dec 2026/i.test(r.notes ?? '')) names.add(r.name.replace(/\s*\(stock\)\s*$/i, '').trim())
  return [...names]
}

function cornerList(): string[] {
  const names = new Set<string>()
  for (const t of TRACKS) for (const s of t.segments) if (s.name) names.add(s.group ?? s.name)
  return [...names]
}

function buildLexicon() {
  for (let n = 0; n <= 100; n++) claim(words(n), `val.n.${n}`, 'numbers')
  for (let n = 1; n <= 40; n++) claim(ORDS[n], `val.ord.${n}`, 'ordinals')
  for (let n = 21; n <= 40; n++) claim(`P${n}.`, `pos.${n}`, 'positions')
  claim('point', 'val.point', 'lexicon')
  claim('oh', 'val.oh', 'lexicon')
  claim('day', 'val.day', 'lexicon')
  claim('days', 'val.days', 'lexicon')
  claim('lap', 'val.lap', 'lexicon')
  claim('laps', 'val.laps', 'lexicon')
  claim('kilometres', 'val.km', 'lexicon')
  claim('metres early', 'val.metres-early', 'lexicon')
  claim('you braked', 'val.you-braked', 'lexicon')
  claim('seconds coasting, trail the brake in', 'val.coasting', 'lexicon')
  claim('apex speed', 'val.apex-speed', 'lexicon')
  claim('k p h down', 'val.kph-down', 'lexicon')
  claim('Turn', 'val.turn', 'lexicon')
  claim('in Assetto Corsa', 'val.where.ac', 'lexicon')
  claim('against the pace targets', 'val.where.targets', 'lexicon')
  for (const [id, name] of [['casual', 'Casual'], ['semipro', 'Semi-Pro'], ['pro', 'Professional']] as const) claim(name, `val.level.${id}`, 'levels')
  for (const name of trackList()) claim(name, `val.track.${slug(name) || 'track'}`, 'tracks')
  for (const name of cornerList()) claim(name, `val.corner.${slug(name) || 'corner'}`, 'corners')
  for (const w of ALL_WEEKS) claim(w.drill.title, `val.drill.${slug(w.drill.title) || w.drill.id}`, 'drills')
  for (const name of [...RIVAL_NAMES, ...RIVAL_NAMES_EXTRA]) claim(name, `val.rival.${slug(name)}`, 'rivals')
  for (const [id, info] of Object.entries(STYLE_INFO)) claim(info.tell, `val.tell.${id}`, 'tells')
  for (const why of FIXED_WHYS) {
    claim(why, `val.why.${slug(why)}`, 'whys')
    const cap = why.charAt(0).toUpperCase() + why.slice(1)
    if (cap !== why) claim(cap, `val.why.${slug(cap)}`, 'whys')
  }
  for (const [stage, focus] of Object.entries(STAGE_SETUP_FOCUS)) {
    const sentence = focus.circuit.split('.')[0]
    claim(sentence, `val.setup.${stage}`, 'setup')
  }
}

function numSpoken(n: number, group = 'numbers'): Spoken[] {
  if (!Number.isFinite(n) || n < 0 || n > 100 || Math.round(n) !== n) return [{ text: String(n), open: true }]
  const text = words(n)
  return [{ id: byText.get(text) ?? `val.n.${n}`, text }]
}

function tenths(value: number): Spoken[] {
  if (!Number.isFinite(value) || value < 0 || value > 100) return [{ text: String(value), open: true }]
  const whole = Math.floor(value + 1e-6)
  let tenth = Math.round((value - whole) * 10)
  if (tenth === 10) return tenths(whole + 1)
  const parts: Spoken[] = []
  if (whole > 0) parts.push(...numSpoken(whole))
  parts.push({ id: 'val.point', text: 'point' })
  parts.push(tenth === 0 ? { id: 'val.oh', text: 'oh' } : numSpoken(tenth)[0])
  return parts
}

function hundredths(value: number): Spoken[] {
  if (!Number.isFinite(value) || value < 0 || value > 100) return [{ text: value.toFixed(2), open: true }]
  const whole = Math.floor(value + 1e-6)
  let frac = Math.round((value - whole) * 100)
  if (frac === 100) return hundredths(whole + 1)
  const parts: Spoken[] = []
  if (whole > 0 || frac === 0) parts.push(...numSpoken(whole))
  if (frac === 0) return parts
  const tens = Math.floor(frac / 10)
  const ones = frac % 10
  parts.push({ id: 'val.point', text: 'point' })
  parts.push(tens === 0 ? { id: 'val.oh', text: 'oh' } : numSpoken(tens)[0])
  parts.push(ones === 0 ? { id: 'val.oh', text: 'oh' } : numSpoken(ones)[0])
  return parts
}

function lookup(text: string): Spoken | null {
  const id = byText.get(text) ?? byText.get(text.trim())
  return id ? { id, text: [...byText.entries()].find(([, v]) => v === id)?.[0] ?? text } : null
}

function namePart(name: string): Spoken | null {
  const n = name.trim()
  if (!n) return null
  const ids = nameClipIds()
  const hit = NAME_DB.find((e) => e.name.toLowerCase() === n.toLowerCase() || e.say.toLowerCase() === n.toLowerCase())
  if (hit) return { id: ids.get(hit.name), text: hit.say }
  const rival = lookup(n)
  if (rival) return rival
  return { text: n, open: true }
}

function whyParts(why: string): Spoken[] {
  const w = why.trim()
  const known = lookup(w)
  if (known) return [known]
  let m = /^you braked (\d+) metres early$/i.exec(w)
  if (m) return [{ id: 'val.you-braked', text: 'you braked' }, ...numSpoken(+m[1]), { id: 'val.metres-early', text: 'metres early' }]
  m = /^([\d.]+) seconds coasting, trail the brake in$/i.exec(w)
  if (m) return [...tenths(+m[1]), { id: 'val.coasting', text: 'seconds coasting, trail the brake in' }]
  m = /^apex speed (\d+) k p h down$/i.exec(w)
  if (m) return [{ id: 'val.apex-speed', text: 'apex speed' }, ...numSpoken(+m[1]), { id: 'val.kph-down', text: 'k p h down' }]
  return [{ text: w, open: true }]
}

function slotParts(slot: string, vars: SpeechVars): Spoken[] {
  const num = (v: unknown) => typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v) ? +v : NaN
  if (slot === 'name') {
    const p = namePart(String(vars.name ?? ''))
    return p ? [p] : []
  }
  if (slot === 'track') {
    const t = String(vars.track ?? '')
    return [lookup(t) ?? { text: t, open: true }]
  }
  if (slot === 'corner') {
    const c = String(vars.corner ?? '')
    const known = lookup(c)
    if (known) return [known]
    const turn = /^turn\s+(\d+)$/i.exec(c.trim())
    if (turn) return [{ id: 'val.turn', text: 'Turn' }, ...numSpoken(+turn[1])]
    return [{ text: c, open: true }]
  }
  if (slot === 'drill') {
    const d = String(vars.drill ?? '')
    return [lookup(d) ?? { text: d, open: true }]
  }
  if (slot === 'level') {
    const key = String(vars.level ?? '')
    const spoken = LEVELS_SPOKEN[key] ?? key
    return [lookup(spoken) ?? { text: spoken, open: true }]
  }
  if (slot === 'unit') {
    const n = num(vars.remaining ?? vars.n ?? vars.days ?? 2)
    const word = n === 1 ? 'day' : 'days'
    return [{ id: n === 1 ? 'val.day' : 'val.days', text: word }]
  }
  if (slot === 'lapword') {
    const n = num(vars.laps ?? 2)
    const word = n === 1 ? 'lap' : 'laps'
    return [{ id: n === 1 ? 'val.lap' : 'val.laps', text: word }]
  }
  if (slot === 'where') {
    const ac = vars.where === 'ac' || vars.where === 'in Assetto Corsa'
    return [ac ? { id: 'val.where.ac', text: 'in Assetto Corsa' } : { id: 'val.where.targets', text: 'against the pace targets' }]
  }
  if (slot === 'delta' || slot === 'lost') {
    const v = num(slot === 'delta' ? vars.delta : vars.lost)
    return tenths(v)
  }
  if (slot === 'time') {
    const v = num(vars.time)
    return hundredths(v)
  }
  if (slot === 'length') {
    const raw = vars.length
    const v = typeof raw === 'number' ? raw : typeof raw === 'string' ? +(raw.match(/[\d.]+/)?.[0] ?? NaN) : NaN
    return [...tenths(v), { id: 'val.km', text: 'kilometres' }]
  }
  if (slot === 'pos') {
    const n = Math.round(num(vars.pos))
    if (n >= 1 && n <= 40) return [{ id: `pos.${n}`, text: `P${n}.` }]
    return [{ text: `P${n}`, open: true }]
  }
  if (slot === 'rival') {
    const r = String(vars.rival ?? '')
    return [lookup(r) ?? namePart(r) ?? { text: r, open: true }]
  }
  if (slot === 'setup') {
    const s = String(vars.setup ?? '')
    return [lookup(s) ?? { text: s, open: true }]
  }
  if (slot === 'why' || slot === 'Why') {
    const w = String(vars.why ?? '')
    if (!w) return []
    const parts = whyParts(slot === 'Why' ? w.charAt(0).toUpperCase() + w.slice(1) : w)
    return parts
  }
  if (slot === 'text' || slot === 'note') {
    const t = String((slot === 'text' ? vars.text : vars.note) ?? '')
    return t ? [{ text: t, open: true }] : []
  }
  const key = slot === 'remaining' ? vars.remaining : slot === 'n' ? vars.n : slot === 'target' ? vars.target : slot === 'days' ? vars.days : slot === 'daysLeft' ? vars.daysLeft : slot === 'laps' ? vars.laps : slot === 'round' ? vars.round : slot === 'corners' ? vars.corners : undefined
  return numSpoken(num(key))
}

const OPTIONAL = new Set(['name', 'note', 'text', 'why', 'Why', 'rival'])

function needs(tmpl: string): string[] {
  return [...tmpl.matchAll(TOKEN)].map((m) => m[1]).filter((s) => !OPTIONAL.has(s))
}

function satisfied(tmpl: string, vars: SpeechVars): boolean {
  for (const slot of needs(tmpl)) {
    const v = (vars as Record<string, unknown>)[slot === 'Why' ? 'why' : slot]
    if (v == null || v === '') return false
  }
  return true
}

export function joinSpoken(parts: Spoken[]): string {
  let s = ''
  for (const p of parts) {
    const t = p.text.trim()
    if (!t) continue
    if (!s) { s = p.glue === '-' ? t : t; continue }
    if (p.glue === '-') s += '-' + t
    else if (/^[.,!?;:]/.test(t)) s += t
    else s += ' ' + t
  }
  return s.replace(/\s{2,}/g, ' ').trim()
}

function expand(tmpl: string, vars: SpeechVars, group: string): Spoken[] {
  const out: Spoken[] = []
  for (const bit of tokenize(normalise(tmpl))) {
    if ('lit' in bit) {
      if (punctOnly(bit.lit) && out.length) {
        const prev = out[out.length - 1]
        const mark = bit.lit.trim()
        out[out.length - 1] = { ...prev, text: prev.text.replace(/[.,!?;:]+$/, '') + mark }
        continue
      }
      const part = lit(bit.lit, group)
      if (part) out.push(part)
      continue
    }
    const parts = slotParts(bit.slot, vars)
    if (bit.slot === 'name' && !parts.length) {
      const prev = out[out.length - 1]
      if (prev?.text && /,\s*$/.test(prev.text)) {
        const bare = prev.text.replace(/,\s*$/, '.')
        const id = byText.get(bare)
        out[out.length - 1] = { id, text: bare }
      }
      const nextLit = true
      void nextLit
      continue
    }
    out.push(...parts)
  }
  // Drop a duplicated full stop when the name was removed: "Morning." + ". Fancy"
  const cleaned: Spoken[] = []
  for (const p of out) {
    const prev = cleaned[cleaned.length - 1]
    if (prev && /[.!?]$/.test(prev.text) && /^[.,!?;:]+\s*/.test(p.text)) {
      const stripped = p.text.replace(/^[.,!?;:]+\s*/, '').trim()
      if (!stripped) continue
      const id = byText.get(stripped)
      cleaned.push({ id, text: stripped, open: p.open })
      continue
    }
    cleaned.push(p)
  }
  return cleaned
}

function templatesFor(key: string): { rotation: string[]; all: string[] } {
  const extra = (EXTRA[key] ?? []).map(normalise)
  const orig = (PHRASES[key] ?? []).map(normalise)
  const seen = new Set<string>()
  const all: string[] = []
  for (const s of [...extra, ...orig]) {
    const t = s.trim()
    if (!t || seen.has(t)) continue
    seen.add(t)
    all.push(t)
  }
  return { rotation: all.slice(0, 10), all }
}

// Lines already on disk. Re-use their ids so we do not pay to record the same sentence twice.
const ALREADY: [string, string][] = [
  ['Live telemetry. Fire up a sim and I\u2019ll pick it up.', 'nav.live'],
  ['The garage. Setup, wheel and SimHub.', 'nav.garage'],
  ['Legends Challenge. Your laps against the record holders.', 'nav.legends'],
  ['Lovely, you\u2019re all set. Let\u2019s go racing.', 'say.profile.done'],
  ['Spot on.', 'say.quiz.right'],
  ['Right, here\u2019s what I saw.', 'say.debrief.open'],
  ['Qualifying time forfeited after the restart. You start from the back.', 'session.forfeit'],
  ['P1.', 'pos.1'],
]

let built = false
function ensure() {
  if (built) return
  built = true
  for (const [text, id] of ALREADY) if (!byText.has(text)) byText.set(text, id)
  buildLexicon()
  const keys = new Set([...Object.keys(PHRASES), ...Object.keys(EXTRA)])
  for (const key of keys) {
    for (const tmpl of templatesFor(key).all) {
      if (!tmpl.includes('{')) claim(tmpl, `dlg.${key}.${slug(tmpl) || 'line'}`, key)
      else for (const bit of tokenize(tmpl)) if ('lit' in bit) registerLiteral(bit.lit, key)
    }
  }
}

export function resetDialogueMemory() { recent.clear() }

/** Pick a variant that has not been used in the last few calls for this event. */
export function chooseIndex(key: string, count: number, rnd: () => number = Math.random, memory = recent): number {
  const window = Math.min(5, Math.max(1, count - 1))
  const prev = memory.get(key) ?? []
  const blocked = new Set(prev.slice(-window))
  let pool: number[] = []
  for (let i = 0; i < count; i++) if (!blocked.has(i)) pool.push(i)
  if (!pool.length) pool = [...Array(count).keys()].filter((i) => i !== prev[prev.length - 1])
  if (!pool.length) pool = [0]
  const i = pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))]
  memory.set(key, [...prev, i].slice(-window))
  return i
}

export function bankOf(event: string): string[] {
  ensure()
  return templatesFor(event).rotation
}

export function spokenLine(event: string, vars: SpeechVars = {}, rnd: () => number = Math.random): { id: string; parts: Spoken[]; text: string } | null {
  ensure()
  const bank = templatesFor(event).rotation.filter((t) => satisfied(t, vars))
  if (!bank.length) return null
  const idx = chooseIndex(event, bank.length, rnd)
  const tmpl = bank[idx]
  const parts = tmpl.includes('{') ? expand(tmpl, vars, event) : [{ id: byText.get(tmpl), text: tmpl }]
  return { id: parts.map((p) => p.id ?? 'open').join('+'), parts, text: joinSpoken(parts) }
}

/** Recorded clip id for an exact spoken sentence, or null when that sentence was never recorded. */
export function recordedIdForText(text: string): string | null {
  ensure()
  const t = text.replace(/\s+/g, ' ').trim()
  return byText.get(t) ?? byText.get(text.trim()) ?? null
}

export function playbackPlan(parts: Spoken[], has: (id: string) => boolean): { kind: 'clip' | 'silent' | 'pause'; id?: string; text: string }[] {
  return parts.filter((p) => p.text.trim()).map((p) => (p.pause || isPauseText(p.text) ? { kind: 'pause' as const, text: p.text } : !p.open && p.id && has(p.id) ? { kind: 'clip' as const, id: p.id, text: p.text } : { kind: 'silent' as const, id: p.id, text: p.text }))
}

export function newVoiceLines(): VoiceLine[] {
  ensure()
  return lines.slice()
}

export function voiceCharTotal(list = newVoiceLines()): number {
  return list.reduce((n, l) => n + l.text.length, 0)
}

export function voiceBreakdown(list = newVoiceLines()): { group: string; lines: number; chars: number }[] {
  const map = new Map<string, { lines: number; chars: number }>()
  for (const l of list) {
    const g = map.get(l.group) ?? { lines: 0, chars: 0 }
    g.lines++
    g.chars += l.text.length
    map.set(l.group, g)
  }
  return [...map.entries()].map(([group, v]) => ({ group, ...v })).sort((a, b) => b.chars - a.chars)
}
