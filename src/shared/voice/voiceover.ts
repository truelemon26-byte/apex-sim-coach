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

export const DEFAULT_VOICEOVER: VoiceoverSettings = { enabled: true, volume: 0.9, subtitles: true, voiceId: DEFAULT_VOICE_ID, sfx: true, sfxVolume: 0.6 }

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

export type SfxId = 'sfx.win' | 'sfx.podium' | 'sfx.trophy' | 'sfx.championship' | 'sfx.sponsor' | 'sfx.purchase' | 'sfx.levelup' | 'sfx.posgain' | 'sfx.poslose' | 'sfx.tryout' | 'sfx.invite' | 'sfx.confirm' | 'sfx.back' | 'sfx.lightsout'

/** The existing synthesised cues (lib/sfx.ts) and the recorded effect that replaces each one when present. */
export const CUE_TO_SFX: Record<string, SfxId | null> = { unlock: 'sfx.trophy', trophy: 'sfx.trophy', championship: 'sfx.championship', sign: 'sfx.sponsor', go: 'sfx.lightsout', light: null, install: null }

export interface Announcement { clips: string[]; sfx?: SfxId }

/** A screen inside Career: entry screen, the pre-garage start screen, the try-out gate, or a tab. */
export function careerScreenClip(o: { entry: boolean; gated: boolean; tryoutPending: boolean; tab: string; activeRound?: boolean }): string {
  if (o.entry) return 'career.entry'
  if (o.tab === 'saves') return 'career.tab.saves'
  if (o.gated) return o.tryoutPending ? 'tryout.intro' : o.tab === 'tryout' ? 'career.tab.tryout' : 'career.start'
  if (o.tab === 'weekend' && o.activeRound) return 'weekend.prerace'
  return `career.tab.${o.tab}`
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
    case 'garage': return { clips: ['event.garage'], sfx: 'sfx.purchase' }
    case 'car': return { clips: ['event.car'], sfx: 'sfx.purchase' }
    case 'purchase': return { clips: ['event.purchase'], sfx: 'sfx.purchase' }
    case 'livery': return { clips: ['event.livery'], sfx: 'sfx.purchase' }
    case 'licence': return { clips: ['event.licence'], sfx: 'sfx.levelup' }
    case 'sponsor': {
      const id = c.sponsorId ?? sponsorIdFromTitle(c.title)
      return { clips: [id ? `sponsor.${id}` : 'sponsor.signed'], sfx: 'sfx.sponsor' }
    }
    default: return { clips: [] }
  }
}

const SPONSOR_NAMES: Record<string, string> = { 'Gridlock Insurance': 'gridlock', 'Brakeline Pads': 'brakeline', 'Kerbside Coffee': 'kerbside', 'Dust Devil Tyres': 'dustdevil' }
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
