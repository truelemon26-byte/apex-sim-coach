// @vitest-environment jsdom
// v1.5.36 Phase 1 · Storyline UI (tab, hub card, beat card layer, dilemma choice with consequences) and the Team tab
// (sponsors by tier with archetype / lock state). The career is built through the real engine from FIXTURE inputs.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
vi.setConfig({ testTimeout: 30000 })
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
;(window as unknown as { __apexMute: boolean }).__apexMute = true
;(window as unknown as { apex: unknown }).apex = { career: { set: async () => true, get: async () => ({}), skins: async () => [], slots: { autosave: async () => null } }, telemetry: {}, ac: {}, voice: { speak: async () => null } }
class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio
HTMLMediaElement.prototype.play = function () { return Promise.resolve() }

const build = async (races: number) => {
  const E = await import('../src/shared/career')
  const tracks = [...E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')]
  let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  const car = E.careerCarById('hh-abarth500')!
  st = E.buyCar(E.tx(st, 100000, 'bonus', 'FIXTURE test credits'), car)
  st = E.newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-01-05T10:00:00Z', seed: 'story-ui' })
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

describe('Storyline UI', () => {
  it('the tab shows the act, chapters, cast and story emails; a choice applies its consequences', async () => {
    const { E, st } = await build(1)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    useCareer.setState({ st, loaded: true, celebration: null })
    const { Storyline } = await import('../src/renderer/src/components/career/Storyline')
    const { host, root } = await mount(<Storyline />)
    expect(host.querySelector('[data-testid="story-act-title"]')?.textContent).toBe(E.ACTS[0].title)
    expect(host.textContent).toContain('Sam Hollis')
    expect(host.querySelector('[data-testid="story-act-1"]')?.getAttribute('data-reached')).toBe('true')
    const card = host.querySelector('[data-testid="dilemma-d1-approach"]')!
    expect(card.getAttribute('data-answered')).toBe('false')
    await act(async () => { (host.querySelector('[data-testid="choice-data"]') as HTMLButtonElement).click() })
    await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    const after = useCareer.getState().st
    expect(E.hasStoryFlag(after, 'dataDriven')).toBe(true)
    expect(host.querySelector('[data-testid="dilemma-d1-approach"]')?.getAttribute('data-answered')).toBe('true')
    expect(host.querySelector('[data-testid="story-flags"]')?.textContent).toBeTruthy()
    await act(async () => root.unmount())
  })
  it('the beat layer shows the pending chapter card and Continue dismisses it', async () => {
    const { E, st } = await build(1)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    useCareer.setState({ st: { ...st, active: null } as never, loaded: true, celebration: null, acLaunch: null } as never)
    const pending = E.storyOf(st).pending[0]
    expect(pending).toBeTruthy()
    const { StoryBeatLayer } = await import('../src/renderer/src/components/career/Storyline')
    const { host, root } = await mount(<StoryBeatLayer />)
    expect(document.body.querySelector('[data-testid="story-beat-card"]')).toBeTruthy()
    await act(async () => { (document.body.querySelector('[data-testid="story-beat-continue"]') as HTMLButtonElement).click() })
    await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    expect(E.storyOf(useCareer.getState().st).pending).not.toContain(pending)
    void host
    await act(async () => root.unmount())
  })
  it('the beat card never covers a celebration', async () => {
    const { st } = await build(1)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    useCareer.setState({ st, loaded: true, celebration: { kind: 'purchase', title: 'FIXTURE' }, acLaunch: null } as never)
    const { StoryBeatLayer } = await import('../src/renderer/src/components/career/Storyline')
    document.body.innerHTML = ''
    const { root } = await mount(<StoryBeatLayer />)
    expect(document.body.querySelector('[data-testid="story-beat-card"]')).toBeNull()
    await act(async () => root.unmount())
    useCareer.setState({ celebration: null })
  })
})

describe('Team tab', () => {
  it('lists sponsors in four tiers with archetypes; storyline and licence-locked deals are disabled', async () => {
    const { st } = await build(1)
    const { useCareer } = await import('../src/renderer/src/lib/career')
    useCareer.setState({ st, loaded: true, celebration: null })
    const { Team } = await import('../src/renderer/src/pages/career/Team')
    const { host, root } = await mount(<Team />)
    for (const t of [1, 2, 3, 4]) expect(host.querySelector('[data-testid="sponsor-tier-' + t + '"]'), 'tier ' + t).toBeTruthy()
    expect(host.querySelector('[data-testid="sponsor-telemetrix"]')?.getAttribute('data-locked')).toBe('true')
    expect(host.querySelector('[data-testid="sponsor-vantage"]')?.getAttribute('data-locked')).toBe('true')
    expect(host.querySelector('[data-testid="sponsor-btn-telemetrix"]')).toBeNull()
    expect(host.textContent).toMatch(/Storyline deal: unlocked by a story choice/)
    expect(host.textContent).toMatch(/offers arrive in the inbox/)
    await act(async () => root.unmount())
  })
})
