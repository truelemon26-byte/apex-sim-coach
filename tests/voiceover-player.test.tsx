// @vitest-environment jsdom
// v1.5.2 recorded narration player + Settings card: queues without overlap, screen lines replace each other,
// events cut short a screen line, ducks on race launch, never plays while AC runs, missing audio is silent.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it } from 'vitest'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const played: string[] = []
class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src; played.push(src) } play() { return Promise.resolve() } pause() {} }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio

const vo = await import('../src/renderer/src/lib/voiceover')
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
  it('screen lines replace each other; events queue behind events and cut short a screen line', () => {
    vo.narrateScreen('career.tab.hub'); vo.narrateScreen('career.tab.dealer')
    expect(vo.useSubtitle.getState().text).toMatch(/dealership/)
    vo.narrateEvent('event.car')
    expect(vo.useSubtitle.getState().text).toMatch(/Delivered/)
    vo.narrateEvent('save.done'); vo.narrateEvent('save.done')
    vo.narrateScreen('career.tab.garage') // waits: never interrupts an event
    expect(vo.useSubtitle.getState().text).toMatch(/Delivered/)
    vo.finishCurrent(); expect(vo.useSubtitle.getState().text).toBe('Career saved.')
    vo.finishCurrent(); expect(vo.useSubtitle.getState().text).toMatch(/Your garage/)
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
    expect(vo.useSubtitle.getState().text).toBe('You finished P1. Chequered flag. That’s a win!')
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
    for (const t of ['Narration', 'Narration volume · 90%', 'Subtitles', 'Sound effects', 'Effects volume · 60%', 'Voice ID', 're-recorded at build time', 'ElevenLabs']) expect(text).toContain(t)
    const input = host.querySelector('input[aria-label="Voice ID"]') as HTMLInputElement
    expect(input.value).toBe('WrjxnKxK0m1uiaH0uteU')
    const toggles = host.querySelectorAll('button.toggle')
    expect(toggles.length).toBe(3)
    await act(async () => { (toggles[0] as HTMLButtonElement).click() })
    expect(saved).toMatchObject({ enabled: false, voiceId: 'WrjxnKxK0m1uiaH0uteU' })
    root.unmount()
  })
})

describe('effect slots without Liam\'s files', () => {
  beforeEach(() => { vo.stopVoiceover(); vo.setLaunchProbe(() => null); played.length = 0; setVo({}) })
  it('report that there is no file, so callers fall back to the earlier synthesised cue', () => {
    expect(vo.sfxFiles()).toEqual([])
    expect(vo.playSfx('sfx.win')).toBe(false)
    expect(vo.cueViaSlot('trophy')).toBe(false) // → earlier synth cue
    expect(vo.cueViaSlot('light')).toBe(false) // grid lights never had a slot: earlier synth cue
    setVo({ sfx: false }); expect(vo.cueViaSlot('light')).toBe(true) // effects off: silent
  })
  it('accept mp3, wav, ogg and the other common formats by slot name', () => {
    for (const e of ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'webm', 'opus']) expect(vo.SFX_EXTENSIONS).toContain(e)
  })
})
