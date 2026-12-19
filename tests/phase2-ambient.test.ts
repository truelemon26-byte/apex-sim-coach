// @vitest-environment jsdom
// Phase 2 · B2 ambient paddock bed: silent fallback, settings, pauses while AC runs / during the intro, never stacks.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'fs'
vi.setConfig({ testTimeout: 30000 })

const made: FakeAudio[] = []
class FakeAudio { src: string; volume = 1; loop = false; paused = true; constructor(src: string) { this.src = src; made.push(this) } play() { this.paused = false; return Promise.resolve() } pause() { this.paused = true } }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio

const amb = await import('../src/renderer/src/lib/paddockAmbient')
const shared = await import('../src/shared/voice/paddockAmbient')
const gate = await import('../src/renderer/src/lib/startupGate')
const vo = await import('../src/renderer/src/lib/voiceover')
const { useApp } = await import('../src/renderer/src/lib/store')
const { useCareer } = await import('../src/renderer/src/lib/career')
const { DEFAULT_SETTINGS } = await import('../src/shared/types')

const settings = (p?: Record<string, unknown>) => useApp.setState({ settings: { ...DEFAULT_SETTINGS, ...(p ? { paddockAmbient: p } : {}) } })

describe('B2 shared rules', () => {
  it('slot id, defaults and clamping', () => {
    expect(shared.PADDOCK_AMBIENT_SLOT).toBe('sfx.paddock_ambient')
    expect(shared.paddockAmbientSettings(null)).toEqual({ enabled: true, volume: 0.25 })
    expect(shared.paddockAmbientSettings({ paddockAmbient: { volume: 7 } }).volume).toBe(1)
    expect(shared.paddockAmbientSettings({ paddockAmbient: { volume: -1, enabled: false } })).toEqual({ enabled: false, volume: 0 })
  })
  it('plays only with a file, enabled, after the intro, while AC is not running and not stopped', () => {
    const base = { settings: { enabled: true, volume: 0.3 }, hasFile: true, simRunning: false, revealed: true, stopped: false }
    expect(shared.ambientTarget(base)).toBe(0.3)
    expect(shared.ambientTarget({ ...base, hasFile: false })).toBe(0)
    expect(shared.ambientTarget({ ...base, settings: { enabled: false, volume: 0.3 } })).toBe(0)
    expect(shared.ambientTarget({ ...base, simRunning: true })).toBe(0)
    expect(shared.ambientTarget({ ...base, revealed: false })).toBe(0)
    expect(shared.ambientTarget({ ...base, stopped: true })).toBe(0)
  })
  it('no file ships yet (silent fallback) and the slot is documented', () => {
    expect(readdirSync('resources/voiceover/sfx').some((f) => f.startsWith('sfx.paddock_ambient.'))).toBe(false)
    expect(readFileSync('resources/voiceover/sfx/README.txt', 'utf8')).toMatch(/sfx\.paddock_ambient/)
    expect(readFileSync('docs/VOICEOVER.md', 'utf8')).toMatch(/sfx\.paddock_ambient/)
  })
})

describe('B2 player (FIXTURE file url)', () => {
  beforeEach(() => { amb._resetAmbient(); made.length = 0; vo.setLaunchProbe(() => null); useCareer.setState({ acLaunch: null }); settings(); gate.markStartupRevealed() })
  afterEach(() => { amb._resetAmbient() })

  it('stays completely silent without a file: no audio element is created', () => {
    amb._setAmbientUrl(null)
    const off = amb.installPaddockAmbient()
    amb.tickAmbient(); amb.tickAmbient()
    expect(made.length).toBe(0)
    off()
  })

  it('one looping element at the set volume; ticks and setting changes never stack a second one', () => {
    amb._setAmbientUrl('blob:FIXTURE-paddock')
    const off = amb.installPaddockAmbient()
    amb.installPaddockAmbient() // a second install is a no-op
    for (let i = 0; i < 5; i++) amb.tickAmbient()
    settings({ enabled: true, volume: 0.5 })
    expect(made.length).toBe(1)
    expect(amb._ambientState()).toMatchObject({ loop: true, paused: false, volume: 0.5 })
    off()
    expect(amb._ambientState()).toBeNull()
  })

  it('pauses while Assetto Corsa runs and resumes after, on the same element', () => {
    amb._setAmbientUrl('blob:FIXTURE-paddock')
    const off = amb.installPaddockAmbient()
    expect(amb._ambientState()?.paused).toBe(false)
    useCareer.setState({ acLaunch: { tag: 'FIXTURE' } as never })
    expect(amb._ambientState()?.paused).toBe(true)
    useCareer.setState({ acLaunch: null })
    expect(amb._ambientState()?.paused).toBe(false)
    expect(made.length).toBe(1)
    off()
  })

  it('waits for the start-up intro to finish', () => {
    gate._resetStartupGate({ search: '?intro=1' })
    amb._setAmbientUrl('blob:FIXTURE-paddock')
    const off = amb.installPaddockAmbient()
    expect(gate.startupRevealed()).toBe(false)
    expect(made.length).toBe(0)
    gate.markStartupRevealed()
    expect(made.length).toBe(1)
    off()
  })

  it('the toggle pauses it and the race-tray audio stop releases it for good', () => {
    amb._setAmbientUrl('blob:FIXTURE-paddock')
    let stop: ((p: unknown) => void) | null = null
    const off = amb.installPaddockAmbient({ onAudioStop: (cb) => { stop = cb; return () => { stop = null } } })
    settings({ enabled: false, volume: 0.5 })
    expect(amb._ambientState()?.paused).toBe(true)
    settings({ enabled: true, volume: 0.5 })
    expect(amb._ambientState()?.paused).toBe(false)
    stop!({})
    expect(amb._ambientState()).toBeNull()
    amb.tickAmbient()
    expect(amb._ambientState()).toBeNull()
    expect(made.length).toBe(1)
    off()
  })
})
