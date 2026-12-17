// @vitest-environment jsdom
// v1.5.2 recorded narration player + Settings card: queues without overlap, screen lines replace each other,
// events cut short a screen line, ducks on race launch, never plays while AC runs, missing audio is silent.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.setConfig({ testTimeout: 30000 }) // v1.5.36: renderer modules import cold under a full parallel run
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const played: string[] = []
class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src; played.push(src) } play() { return Promise.resolve() } pause() {} }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio

const vo = await import('../src/renderer/src/lib/voiceover')
const { SFX_IDS: V1537_IDS } = await import('../src/shared/voice/voiceover')
const { useApp } = await import('../src/renderer/src/lib/store')
const { DEFAULT_SETTINGS } = await import('../src/shared/types')
const setVo = (p: Record<string, unknown>) => useApp.setState({ settings: { ...DEFAULT_SETTINGS, voiceover: p } })

describe('narration player', () => {
  beforeEach(() => { vo.stopVoiceover(); vo.setLaunchProbe(() => null); played.length = 0; setVo({}) })

  it('finds the bundled clips for the default voice, with subtitles from the manifest', () => {
    expect(vo.hasClip('career.tab.hub')).toBe(true)
    expect(vo.clipText('race.win')).toMatch(/Chequered flag/)
    expect(vo.recordedVoices()).toEqual(['WrjxnKxK0m1uiaH0uteU'])
  })
  it('plays fragments in order, one at a time, and shows the joined subtitle', () => {
    expect(vo.narrateEvent('frag.finished', 'pos.4', 'race.points')).toBe(true)
    expect(played.length).toBe(1)
    expect(vo.useSubtitle.getState().text).toBe('You finished P4. Points on the board. Let’s look at the debrief.')
    vo.finishCurrent()
    expect(vo.voBusy()).toBe(false)
  })
  // 67e6a0a / cdcbebf: a screen line never stacks on another (no overlap), and a screen is explained once
  it('a screen line never interrupts another; events queue behind events and cut short a screen line', () => {
    try { localStorage.removeItem('apex.explainedScreens') } catch { /* jsdom */ }
    vo.narrateScreen('career.tab.hub')
    const hub = vo.useSubtitle.getState().text
    expect(hub).toMatch(/Hub/)
    expect(vo.narrateScreen('career.tab.dealer')).toBe(false)
    expect(vo.useSubtitle.getState().text).toBe(hub)
    vo.narrateEvent('event.car')
    expect(vo.useSubtitle.getState().text).toMatch(/Delivered/)
    vo.narrateEvent('save.done'); vo.narrateEvent('save.done')
    expect(vo.narrateScreen('career.tab.garage')).toBe(false) // never interrupts or stacks on an event
    expect(vo.useSubtitle.getState().text).toMatch(/Delivered/)
    vo.finishCurrent(); expect(vo.useSubtitle.getState().text).toBe('Career saved.')
    vo.finishCurrent(); expect(vo.voBusy()).toBe(false)
  })
  it('ducks and clears the queue when a race launches, and stays silent while AC runs', () => {
    vo.narrateEvent('event.car'); vo.narrateEvent('save.done')
    let launch: unknown = null
    vo.setLaunchProbe(() => launch)
    launch = { tagId: 'round-1' }; vo.duck()
    expect(vo.voBusy()).toBe(false)
    expect(vo.useSubtitle.getState().text).toBeNull()
    expect(vo.narrateEvent('event.car')).toBe(false)
    expect(vo.playSfx('sfx.win')).toBe(false)
    expect(vo.cueViaSlot('trophy')).toBe(true) // the synth cue is silenced too while AC runs
    launch = null
    expect(vo.narrateEvent('event.car')).toBe(true)
  })
  it('respects the switches; another voice without recordings falls back silently', () => {
    setVo({ enabled: false }); expect(vo.narrateEvent('event.car')).toBe(false)
    setVo({ subtitles: false }); vo.narrateEvent('event.car'); expect(vo.useSubtitle.getState().text).toBeNull(); vo.stopVoiceover()
    setVo({ voiceId: 'SomeOtherVoice' }); expect(vo.narrateEvent('event.car')).toBe(false)
    setVo({ sfx: false }); expect(vo.playSfx('sfx.win')).toBe(false)
    expect(played.length).toBe(1)
  })
})

describe('career events → narration', () => {
  it('a purchase, a race result, a launch and a save each map to the right recorded line', async () => {
    vo.stopVoiceover(); played.length = 0; setVo({})
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { installCareerNarration } = await import('../src/renderer/src/lib/careerNarration')
    useCareer.setState({ loaded: true })
    const off = installCareerNarration()
    useCareer.setState({ celebration: { kind: 'purchase', title: 'Suit', sub: 'Looking sharp' } })
    expect(vo.useSubtitle.getState().text).toBe('New kit. Looking the part.')
    vo.stopVoiceover()
    useCareer.setState({ celebration: { kind: 'podium', position: 1, title: 'P1 — podium!' } })
    // v1.5.34: the result is followed by one of the pre-recorded race.win variants (non-repeating) instead of the single legacy line
    const sub = vo.useSubtitle.getState().text ?? ''
    expect(sub.startsWith('You finished P1.')).toBe(true)
    const { NARRATOR_LINES } = await import('../src/shared/voice/narratorLines')
    expect(NARRATOR_LINES['race.win'].some((l) => sub.includes(l))).toBe(true)
    useCareer.setState({ toast: { text: 'Saved to slot 1: Liam', tone: 'ok' } })
    useCareer.setState({ acLaunch: { tagId: 'r1', label: 'Race', at: '' } })
    expect(vo.voBusy()).toBe(false)
    useCareer.setState({ toast: { text: 'Save loaded.', tone: 'ok' } })
    expect(vo.voBusy()).toBe(false) // AC running: nothing plays
    useCareer.setState({ acLaunch: null })
    off()
  })
})

describe('Settings → Career · Audio card', () => {
  it('shows narration, volume, subtitles, effects, effects volume and the voice ID with its re-record note', async () => {
    const { VoiceoverCard } = await import('../src/renderer/src/components/VoiceoverSettings')
    let saved: Record<string, unknown> | null = null
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(<VoiceoverCard settings={DEFAULT_SETTINGS} save={(s) => { saved = s.voiceover as Record<string, unknown> }} />) })
    const text = host.textContent ?? ''
    for (const t of ['Narration', 'Narrator volume · 100%', 'Subtitles', 'Sound effects', 'Effects volume · 60%', 'Music volume · 65%', 'Music while the narrator speaks · 5%', 'Voice ID', 're-recorded at build time', 'ElevenLabs']) expect(text).toContain(t)
    const input = host.querySelector('input[aria-label="Voice ID"]') as HTMLInputElement
    expect(input.value).toBe('WrjxnKxK0m1uiaH0uteU')
    const toggles = host.querySelectorAll('button.toggle')
    expect(toggles.length).toBe(6) // narration, subtitles, effects, paddock ambience (Phase 2) + soundtrack, shuffle (1.5.0-demo)
    await act(async () => { (toggles[0] as HTMLButtonElement).click() })
    expect(saved).toMatchObject({ enabled: false, voiceId: 'WrjxnKxK0m1uiaH0uteU' })
    root.unmount()
  })
})

describe('effect slots: Liam\'s own files (win, podium, purchase), the rest fall back', () => {
  let clock = 1_000_000
  beforeEach(() => { vo.stopVoiceover(); vo.setLaunchProbe(() => null); played.length = 0; setVo({}); clock += 10_000; vi.spyOn(Date, 'now').mockImplementation(() => clock) })
  afterEach(() => { vi.restoreAllMocks() })
  it('bundles exactly Liam\'s three WAVs, unaltered, in their slots', async () => {
    // v1.5.37: all 22 slots now hold Liam's files (the three original WAVs stay unaltered)
    expect(vo.sfxFiles().sort()).toEqual([...V1537_IDS].sort())
    const { readFileSync } = await import('node:fs'); const { createHash } = await import('node:crypto'); const { join } = await import('node:path')
    const sha = (p: string) => createHash('sha256').update(readFileSync(join(__dirname, '..', 'resources/voiceover/sfx', p))).digest('hex')
    expect(sha('sfx.win.wav')).toBe('3c539590fd385c194569aa962d9f839c755f4a3419e0143aa8cc802ff7a3821a') // "massive sport.wav"
    expect(sha('sfx.podium.wav')).toBe('2ac72144e54b70690ecc60c48340d4983075df9e7cd9fafa6f30f3839a1f9174') // "sound of cheering.wav"
    expect(sha('sfx.purchase.wav')).toBe('b15866505b8498c5f1646a254a7fdf4d8a5710b53cf3bdd3925c9ce1931f104f') // "Ui alert.wav"
  })
  it('win → sfx.win, podium → sfx.podium, purchases → sfx.purchase, at the effects volume', async () => {
    const { celebrationAnnouncement } = await import('../src/shared/voice/voiceover')
    expect(celebrationAnnouncement({ kind: 'podium', position: 1 }).sfx).toBe('sfx.win')
    expect(celebrationAnnouncement({ kind: 'podium', position: 2 }).sfx).toBe('sfx.podium')
    expect(celebrationAnnouncement({ kind: 'podium', position: 3 }).sfx).toBe('sfx.podium')
    for (const k of ['purchase', 'livery']) expect(celebrationAnnouncement({ kind: k }).sfx).toBe('sfx.purchase')
    // v1.5.36: garage → garage door, car → engine start; Liam's purchase file plays until those slots have files
    expect(celebrationAnnouncement({ kind: 'garage' })).toMatchObject({ sfx: 'sfx.garage_door', sfxFallback: 'sfx.purchase' })
    expect(celebrationAnnouncement({ kind: 'car' })).toMatchObject({ sfx: 'sfx.engine_start', sfxFallback: 'sfx.purchase' })
    setVo({ sfxVolume: 0.4 })
    for (const id of ['sfx.win', 'sfx.podium', 'sfx.purchase'] as const) {
      clock += 5000; played.length = 0
      expect(vo.playSfx(id)).toBe(true)
      expect(played).toHaveLength(1); expect(played[0]).toMatch(new RegExp(`${id.replace('.', '\\.')}\\.wav`))
    }
  })
  it('respects the effects switch and volume, and never plays while AC runs', () => {
    setVo({ sfx: false }); expect(vo.playSfx('sfx.win')).toBe(false); expect(played).toHaveLength(0)
    setVo({ sfxVolume: 0 }); expect(vo.playSfx('sfx.podium')).toBe(false); expect(played).toHaveLength(0)
    setVo({}); vo.setLaunchProbe(() => ({ tagId: 'round-1' }))
    expect(vo.playSfx('sfx.purchase')).toBe(false); expect(played).toHaveLength(0)
    vo.setLaunchProbe(() => null); expect(vo.playSfx('sfx.purchase')).toBe(true); expect(played).toHaveLength(1)
  })
  it('slots without a file report it, so callers fall back to the earlier synthesised cue or stay silent', () => {
    expect(vo.playSfx('sfx.trophy')).toBe(true) // v1.5.37: Liam's trophy file
    expect(vo.playSfx('sfx.invite')).toBe(true) // v1.5.37: Liam's invite file
    expect(vo.cueViaSlot('trophy')).toBe(true) // v1.5.37: Liam's file replaces the earlier synth cue
    expect(vo.cueViaSlot('light')).toBe(false) // grid lights never had a slot: earlier synth cue
    setVo({ sfx: false }); expect(vo.cueViaSlot('light')).toBe(true) // effects off: silent
  })
  it('accept mp3, wav, ogg and the other common formats by slot name', () => {
    for (const e of ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'webm', 'opus']) expect(vo.SFX_EXTENSIONS).toContain(e)
  })
})
