// @vitest-environment jsdom
// v1.5.38 Phase 1 audit · UI regression tests: no "new story email" announcement on launch, Escape closes the chapter card,
// chapter vs rival-chapter sounds, once-per-event ceremony sounds, and a loaded save catching its storyline up at once.
// Careers are built through the real engine from FIXTURE inputs.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.setConfig({ testTimeout: 30000 })
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
;(window as unknown as { __apexMute: boolean }).__apexMute = true
;(window as unknown as { apex: unknown }).apex = { career: { set: async () => true, get: async () => ({}), skins: async () => [], slots: { autosave: async () => null } }, telemetry: {}, ac: {}, voice: { speak: async () => null } }
class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio
HTMLMediaElement.prototype.play = function () { return Promise.resolve() }

const sfx = vi.hoisted(() => ({ events: [] as string[] }))
vi.mock('../src/renderer/src/lib/voiceover', async (orig) => {
  const real = await orig<typeof import('../src/renderer/src/lib/voiceover')>()
  return { ...real, playSfxEvent: (ev: string) => { sfx.events.push(ev); return true } }
})

const build = async (races: number) => {
  const E = await import('../src/shared/career')
  const tracks = [...E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')]
  let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  const car = E.careerCarById('hh-abarth500')!
  st = E.buyCar(E.tx(st, 100000, 'bonus', 'FIXTURE test credits'), car)
  st = E.newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-01-05T10:00:00Z', seed: 'audit-ui' })
  for (let i = 0; i < races; i++) { const r = st.seasons[0].rounds[i]; st = E.enterRound(st, r.id, car, 'pro', new Date(Date.UTC(2027, 0, 5 + i * 7))); st = E.settleRound(st, r.id, { position: 3, cleanLaps: 3, spreadOk: false, incidents: 0, cleanRun: 3, spread: 1 }, car) }
  return { E, st: E.advanceStory(st, '2027-02-01T10:00:00Z') }
}
const mount = async (el: React.ReactElement) => {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(el) })
  await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  return { host, root }
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)) })

beforeEach(() => { sfx.events.length = 0 })

describe('StoryBeatLayer audit fixes', () => {
  it('does not announce story emails that were already waiting when the save loads', async () => {
    const { E, st } = await build(1)
    expect(E.storySummary(st).open.length).toBeGreaterThan(0)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const quiet = { ...st, story: { ...E.storyOf(st), pending: [] } }
    useCareer.setState({ st: E.emptyCareer(), loaded: false, toast: null, celebration: null, acLaunch: null } as never)
    const { StoryBeatLayer } = await import('../src/renderer/src/components/career/Storyline')
    const { root } = await mount(<StoryBeatLayer />)
    await act(async () => { useCareer.setState({ st: quiet as never, loaded: true }) })
    await settle()
    expect(useCareer.getState().toast).toBeNull()
    expect(sfx.events).not.toContain('inbox.mail')
    // a story email that really arrives now is announced
    const more = { ...quiet, story: { ...quiet.story, dilemmas: { ...quiet.story.dilemmas, 'd2-promo': { at: '2027-02-02T10:00:00Z' } } } }
    await act(async () => { useCareer.setState({ st: more as never }) })
    await settle()
    expect(useCareer.getState().toast?.text).toMatch(/New story email/)
    expect(sfx.events).toContain('inbox.mail')
    await act(async () => root.unmount())
  })
  it('Escape closes the chapter card like Continue', async () => {
    const { E, st } = await build(1)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    useCareer.setState({ st: { ...st, active: null } as never, loaded: true, celebration: null, acLaunch: null, toast: null } as never)
    const pending = E.storyOf(st).pending[0]
    expect(pending).toBeTruthy()
    const { StoryBeatLayer } = await import('../src/renderer/src/components/career/Storyline')
    const { root } = await mount(<StoryBeatLayer />)
    expect(document.body.querySelector('[data-testid="story-beat-card"]')).toBeTruthy()
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) })
    await settle()
    expect(E.storyOf(useCareer.getState().st).pending).not.toContain(pending)
    await act(async () => root.unmount())
  })
  it('a non-rival chapter plays the chapter chime, not the rival alert', async () => {
    const { E, st } = await build(1)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const pending = E.storyOf(st).pending[0]
    expect(E.beatById(pending)?.rival).toBeFalsy()
    useCareer.setState({ st: { ...st, active: null } as never, loaded: true, celebration: null, acLaunch: null, toast: null } as never)
    const { StoryBeatLayer } = await import('../src/renderer/src/components/career/Storyline')
    const { root } = await mount(<StoryBeatLayer />)
    expect(sfx.events).toContain('story.chapter')
    expect(sfx.events).not.toContain('story.beat')
    await act(async () => root.unmount())
  })
})

describe('ceremony sounds play once per event, not on every visit', () => {
  it('StandingsJump with the same round key ticks once across remounts', async () => {
    const C = await import('../src/renderer/src/components/career/ceremonies')
    C._resetSoundKeys()
    const rows = [
      { id: 'me', name: 'You', colour: '#fff', points: 40, gained: 25, pos: 1, prev: 2, delta: 1, me: true },
      { id: 'p1', name: 'FIXTURE Rival', colour: '#f00', points: 30, gained: 10, pos: 2, prev: 1, delta: -1, me: false }
    ]
    for (let i = 0; i < 3; i++) { const { root } = await mount(<C.StandingsJump rows={rows} calm soundKey="S1:2" />); await act(async () => root.unmount()) }
    expect(sfx.events.filter((e) => e === 'standings.up')).toHaveLength(1)
    const { root } = await mount(<C.StandingsJump rows={rows} calm soundKey="S1:3" />)
    expect(sfx.events.filter((e) => e === 'standings.up')).toHaveLength(2)
    await act(async () => root.unmount())
  })
  it('the Rivals face-off alert plays once per challenge', async () => {
    const C = await import('../src/renderer/src/components/career/ceremonies')
    C._resetSoundKeys()
    for (let i = 0; i < 2; i++) { const { root } = await mount(<C.RivalFaceOff me={{ name: 'You', colour: '#fff' }} rival={{ name: 'FIXTURE Rival', colour: '#f00' }} calm soundKey="ch1" />); await act(async () => root.unmount()) }
    expect(sfx.events.filter((e) => e === 'rival.showdown')).toHaveLength(1)
  })
})

describe('career store', () => {
  it('replace() (slot load) catches the storyline up straight away', async () => {
    const { E, st } = await build(1)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const old = { ...st, story: undefined }
    await act(async () => { await useCareer.getState().replace(old as never) })
    const now = useCareer.getState().st
    expect(now.story).toBeTruthy()
    expect(E.storyOf(now).seen.length).toBeGreaterThan(0)
  })
})
