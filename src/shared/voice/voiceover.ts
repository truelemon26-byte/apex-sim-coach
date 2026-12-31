// Pre-recorded narration + sound effects (ElevenLabs, recorded once at build time by tools/voiceover/generate.mjs).
// Pure rules only: settings defaults, which clips an event plays, and when audio must stay quiet. The player lives in
// src/renderer/src/lib/voiceover.ts. Nothing here (or anywhere in the app) calls ElevenLabs.

export const DEFAULT_VOICE_ID = 'WrjxnKxK0m1uiaH0uteU'

export interface VoiceoverSettings {
  /** Pre-recorded narration on/off (default on). */
  enabled: boolean
  /** 0..1 */
  volume: number
  /** Show the spoken line as a subtitle. */
  subtitles: boolean
  /** Which recorded voice folder to play. Another voice has to be recorded at build time first. */
  voiceId: string
  /** Pre-recorded sound effects on/off (default on). */
  sfx: boolean
  /** 0..1 */
  sfxVolume: number
}

export const DEFAULT_VOICEOVER: VoiceoverSettings = { enabled: true, volume: 1, subtitles: true, voiceId: DEFAULT_VOICE_ID, sfx: true, sfxVolume: 0.6 }

export function voiceoverSettings(s: { voiceover?: Partial<VoiceoverSettings> } | null | undefined): VoiceoverSettings {
  const v = { ...DEFAULT_VOICEOVER, ...(s?.voiceover ?? {}) }
  const clamp = (x: number, d: number) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : d)
  return { ...v, volume: clamp(v.volume, DEFAULT_VOICEOVER.volume), sfxVolume: clamp(v.sfxVolume, DEFAULT_VOICEOVER.sfxVolume), voiceId: (v.voiceId || '').trim() || DEFAULT_VOICE_ID }
}

/** Recorded position fragments run P1–P20; beyond that only the lead-in plays. */
export const MAX_POSITION_CLIP = 20
export function positionClips(lead: 'frag.finished' | 'frag.qualified', pos: number | null | undefined): string[] {
  const p = Math.round(pos ?? 0)
  return p >= 1 && p <= MAX_POSITION_CLIP ? [lead, `pos.${p}`] : []
}

/** The 14 original slots (v1.5.2) plus the 8 full-release slots (v1.5.36). Liam drops <slot>.<ext> into resources/voiceover/sfx/. */
export type LegacySfxId = 'sfx.win' | 'sfx.podium' | 'sfx.trophy' | 'sfx.championship' | 'sfx.sponsor' | 'sfx.purchase' | 'sfx.levelup' | 'sfx.posgain' | 'sfx.poslose' | 'sfx.tryout' | 'sfx.invite' | 'sfx.confirm' | 'sfx.back' | 'sfx.lightsout'
export type NewSfxId = 'sfx.garage_door' | 'sfx.repair' | 'sfx.engine_start' | 'sfx.press_camera' | 'sfx.damage_warn' | 'sfx.rival_alert' | 'sfx.drill_pass' | 'sfx.mail_in'
export type SfxId = LegacySfxId | NewSfxId

export interface SfxSlot { id: SfxId; label: string; when: string; seconds: string; subtle?: boolean; since: '1.5.2' | '1.5.36' }
/** Every effect slot, what Liam should record for it, and the moment the app plays it (docs/VOICEOVER.md mirrors this table). */
export const SFX_SLOTS: readonly SfxSlot[] = [
  { id: 'sfx.win', label: 'Race win', when: 'Race win celebration', seconds: '2–3', since: '1.5.2' },
  { id: 'sfx.podium', label: 'Podium', when: 'Podium (P2 / P3) celebration', seconds: '2–3', since: '1.5.2' },
  { id: 'sfx.trophy', label: 'Trophy', when: 'Trophy or unlockable reveal', seconds: '1.5–2', since: '1.5.2' },
  { id: 'sfx.championship', label: 'Championship', when: 'Championship title reveal', seconds: '3–4', since: '1.5.2' },
  { id: 'sfx.sponsor', label: 'Sponsor signed', when: 'Contract signing / sponsor reveal', seconds: '1–1.5', since: '1.5.2' },
  { id: 'sfx.purchase', label: 'Purchase', when: 'Purchases (garage, livery, kit) and the fallback for a car delivery', seconds: '1', since: '1.5.2' },
  { id: 'sfx.levelup', label: 'Level up', when: 'Licence promotion stamp and season end', seconds: '1–1.5', since: '1.5.2' },
  { id: 'sfx.posgain', label: 'Position gained', when: 'Standings row climbs after a round', seconds: '0.3–0.5', subtle: true, since: '1.5.2' },
  { id: 'sfx.poslose', label: 'Position lost', when: 'Standings row drops after a round', seconds: '0.3–0.5', subtle: true, since: '1.5.2' },
  { id: 'sfx.tryout', label: 'Try-out passed', when: 'Sponsor try-out result', seconds: '1.5–2', since: '1.5.2' },
  { id: 'sfx.invite', label: 'Invitation', when: 'Clubman Cup / club invitation card and storyline chapter cards', seconds: '1–1.5', since: '1.5.2' },
  { id: 'sfx.confirm', label: 'Confirm', when: 'Confirm buttons in career dialogs', seconds: '0.15–0.3', subtle: true, since: '1.5.2' },
  { id: 'sfx.back', label: 'Back', when: 'Cancel / back buttons in career dialogs', seconds: '0.15–0.3', subtle: true, since: '1.5.2' },
  { id: 'sfx.lightsout', label: 'Lights out', when: 'Race intro start lights before launching AC', seconds: '2–3', since: '1.5.2' },
  { id: 'sfx.garage_door', label: 'Garage door', when: 'Garage purchase door reveal and garage door upgrades', seconds: '2–2.5', since: '1.5.36' },
  { id: 'sfx.repair', label: 'Repair', when: 'Repairs paid in the garage or the damage modal', seconds: '1.5', since: '1.5.36' },
  { id: 'sfx.engine_start', label: 'Engine start', when: 'Car delivery bay reveal and the race launch stinger', seconds: '2–2.5', since: '1.5.36' },
  { id: 'sfx.press_camera', label: 'Press cameras', when: 'Press Room opens and each answer given', seconds: '1–1.5', since: '1.5.36' },
  { id: 'sfx.damage_warn', label: 'Damage warning', when: 'Pre-session damaged-car warning modal', seconds: '0.8–1', since: '1.5.36' },
  { id: 'sfx.rival_alert', label: 'Rival alert', when: 'Rival showdown face-off and rival storyline chapters', seconds: '1.5', since: '1.5.36' },
  { id: 'sfx.drill_pass', label: 'Drill passed', when: 'Academy drill recorded as passed and module exam passed', seconds: '1', since: '1.5.36' },
  { id: 'sfx.mail_in', label: 'Mail in', when: 'New story, team or sponsor email arrives in the inbox', seconds: '0.5', subtle: true, since: '1.5.36' }
]
export const SFX_IDS: readonly SfxId[] = SFX_SLOTS.map((s) => s.id)
export const SUBTLE_SFX: ReadonlySet<SfxId> = new Set(SFX_SLOTS.filter((s) => s.subtle).map((s) => s.id))

/** App moments → effect slot (the renderer plays these through playSfxEvent; a slot with no file stays silent). */
export type SfxEvent = 'garage.door' | 'garage.repair' | 'car.delivered' | 'race.launch' | 'press.open' | 'press.answer' | 'damage.warning' | 'rival.showdown' | 'story.beat' | 'story.chapter' | 'academy.drill' | 'academy.exam' | 'inbox.mail' | 'standings.up' | 'standings.down' | 'licence.stamp' | 'sponsor.signed' | 'ui.confirm' | 'ui.back'
export const SFX_EVENTS: Record<SfxEvent, SfxId> = {
  'garage.door': 'sfx.garage_door', 'garage.repair': 'sfx.repair', 'car.delivered': 'sfx.engine_start', 'race.launch': 'sfx.engine_start',
  'press.open': 'sfx.press_camera', 'press.answer': 'sfx.press_camera', 'damage.warning': 'sfx.damage_warn', 'rival.showdown': 'sfx.rival_alert',
  'story.beat': 'sfx.rival_alert', 'story.chapter': 'sfx.invite', 'academy.drill': 'sfx.drill_pass', 'academy.exam': 'sfx.drill_pass', 'inbox.mail': 'sfx.mail_in',
  'standings.up': 'sfx.posgain', 'standings.down': 'sfx.poslose', 'licence.stamp': 'sfx.levelup', 'sponsor.signed': 'sfx.sponsor', 'ui.confirm': 'sfx.confirm', 'ui.back': 'sfx.back'
}
/** File name for a slot in resources/voiceover/sfx/ (any supported extension). */
export const sfxFileName = (id: SfxId, ext = 'mp3') => `${id}.${ext}`

/** The existing synthesised cues (lib/sfx.ts) and the recorded effect that replaces each one when present. */
export const CUE_TO_SFX: Record<string, SfxId | null> = { unlock: 'sfx.trophy', trophy: 'sfx.trophy', championship: 'sfx.championship', sign: 'sfx.sponsor', go: 'sfx.lightsout', light: null, install: null }

export interface Announcement { clips: string[]; sfx?: SfxId; /** played instead when the first slot has no file yet */ sfxFallback?: SfxId }

/**
 * Career screens that have no recording of their own. Each one plays the closest existing clip
 * with the same meaning. Liam can record the dedicated keys later; until then these stay silent
 * only if the fallback file itself is missing.
 */
export const CLIP_FALLBACK: Readonly<Record<string, string>> = {
  'career.tab.story': 'career.tab.hub',
  'career.tab.calendar': 'career.tab.season',
  'career.tab.feed': 'career.tab.hub',
  'career.tab.press': 'nar.press.intro.01',
  'career.tab.collectibles': 'career.tab.trophyroom',
  'career.tab.mods': 'career.tab.about',
  'career.tab.halloffame': 'career.tab.trophyroom'
}

/** Keys that still have no dedicated recording. The app plays CLIP_FALLBACK instead. */
export const UNRECORDED_SCREEN_KEYS: readonly string[] = Object.keys(CLIP_FALLBACK)

/** A screen inside Career: entry screen, the pre-garage start screen, the try-out gate, or a tab. */
export function careerScreenClip(o: { entry: boolean; gated: boolean; tryoutPending: boolean; tab: string; activeRound?: boolean }): string {
  if (o.entry) return 'career.entry'
  if (o.tab === 'saves') return 'career.tab.saves'
  if (o.gated) return o.tryoutPending ? 'tryout.intro' : o.tab === 'tryout' ? 'career.tab.tryout' : 'career.start'
  if (o.tab === 'weekend' && o.activeRound) return 'weekend.prerace'
  const id = `career.tab.${o.tab}`
  return CLIP_FALLBACK[id] ?? id
}

/** Prefer the requested clip; if it was never recorded, use the closest recorded line. */
export function resolveRecordedClip(id: string, has: (id: string) => boolean): string | null {
  if (has(id)) return id
  const fb = CLIP_FALLBACK[id]
  return fb && has(fb) ? fb : null
}

/** Celebration overlay → narration + effect. `position` comes with podium/result. */
export function celebrationAnnouncement(c: { kind: string; position?: number; title?: string; sponsorId?: string; fixture?: boolean }, o: { grid?: number | null } = {}): Announcement {
  switch (c.kind) {
    case 'podium': {
      const pos = c.position ?? 3
      return pos === 1 ? { clips: [...positionClips('frag.finished', 1), 'race.win'], sfx: 'sfx.win' } : { clips: [...positionClips('frag.finished', pos), 'race.podium'], sfx: 'sfx.podium' }
    }
    case 'result': {
      const pos = c.position ?? 0
      const gained = o.grid && pos ? (pos < o.grid ? 'sfx.posgain' : pos > o.grid ? 'sfx.poslose' : undefined) : undefined
      return { clips: [...positionClips('frag.finished', pos), pos && pos <= 10 ? 'race.points' : 'race.result'], sfx: gained }
    }
    case 'season': return { clips: ['season.end'], sfx: 'sfx.levelup' }
    case 'garage': return { clips: ['event.garage'], sfx: 'sfx.garage_door', sfxFallback: 'sfx.purchase' }
    case 'car': return { clips: ['event.car'], sfx: 'sfx.engine_start', sfxFallback: 'sfx.purchase' }
    case 'purchase': return { clips: ['event.purchase'], sfx: 'sfx.purchase' }
    case 'livery': return { clips: ['event.livery'], sfx: 'sfx.purchase' }
    case 'licence': return { clips: ['event.licence'], sfx: 'sfx.levelup' }
    case 'sponsor': {
      const id = c.sponsorId ?? sponsorIdFromTitle(c.title)
      const clip = id === 'rw-bosch' || id === 'gridlock' ? 'gridlock' : id === 'rw-brembo' || id === 'brakeline' ? 'brakeline' : id === 'rw-halfords' || id === 'kerbside' ? 'kerbside' : id === 'rw-pirelli' || id === 'dustdevil' ? 'dustdevil' : null
      return { clips: [clip ? `sponsor.${clip}` : 'sponsor.signed'], sfx: 'sfx.sponsor' }
    }
    case 'story': return { clips: [], sfx: 'sfx.rival_alert' }
    case 'rival': return { clips: [], sfx: 'sfx.rival_alert' }
    default: return { clips: [] }
  }
}

/** Sponsors with a recorded signing line (the v1.5.2 four). Newer sponsors use the generic "sponsor.signed" clip (no new recordings). */
export const VOICED_SPONSORS: ReadonlySet<string> = new Set(['gridlock', 'brakeline', 'kerbside', 'dustdevil', 'rw-bosch', 'rw-brembo', 'rw-halfords', 'rw-pirelli'])
const SPONSOR_NAMES: Record<string, string> = { 'Gridlock Insurance': 'gridlock', 'Brakeline Pads': 'brakeline', 'Kerbside Coffee': 'kerbside', 'Dust Devil Tyres': 'dustdevil', Bosch: 'gridlock', Brembo: 'brakeline', Halfords: 'kerbside', Pirelli: 'dustdevil' }
export function sponsorIdFromTitle(title?: string): string | undefined {
  if (!title) return undefined
  return Object.entries(SPONSOR_NAMES).find(([n]) => title.startsWith(n))?.[1]
}

/** Toasts that mark a real event (wording pinned in tests/voiceover.test.ts against the code that sets them). */
const TOAST_RULES: [RegExp, string][] = [
  [/^Saved to slot /, 'save.done'],
  [/^Save loaded\./, 'save.loaded'],
  [/^Save deleted\./, 'save.deleted'],
  [/^Restored to slot /, 'save.restored'],
  [/^Rookie loan of /, 'event.loan'],
  [/^Sponsor bailout received/, 'event.bailout'],
  [/^Entered — costs paid/, 'weekend.entered'],
  [/^Benchmark recorded\./, 'bench.done'],
  [/no benchmark was recorded/, 'bench.none'],
  [/^New challenge from /, 'event.challenge']
]
export function toastClip(text: string | null | undefined): string | null {
  if (!text) return null
  return TOAST_RULES.find(([re]) => re.test(text))?.[1] ?? null
}

/** Try-out band → result line (sponsor line follows from the sponsor celebration). */
export const tryoutResultClip = (band: string | undefined, reassess?: boolean) => (reassess ? 'tryout.reassess' : band ? `tryout.result.${band}` : 'tryout.reassess')

/**
 * Audio has to stay out of the way of the sim: nothing plays while a session launched from Apex is running in AC
 * (acLaunch set) or while live AC telemetry is arriving.
 */
export function simBusy(o: { acLaunch: unknown; lastFrameAt: number; now: number }): boolean {
  return !!o.acLaunch || (o.lastFrameAt > 0 && o.now - o.lastFrameAt < 4000)
}

/** Queue rule: identical announcement already waiting → drop the new one; queue never grows past `max`. */
export function enqueueAnnouncement<T extends { key: string }>(queue: T[], item: T, max = 6): T[] {
  if (queue.some((q) => q.key === item.key)) return queue
  const q = [...queue, item]
  return q.length > max ? q.slice(q.length - max) : q
}
