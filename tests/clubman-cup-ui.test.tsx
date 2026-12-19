// @vitest-environment jsdom
// v1.5.2 Clubman Cup UI: broadcast invitation card in the hub (accept / decline / missing car), the Cup tab briefing with the
// fair-grid guarantee, interleaved calendar, no-invite explainer with progress, and the Settings → Career options.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
// heavy renderer modules import cold under a full parallel run: give the mounts room
vi.setConfig({ testTimeout: 30000 })
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

;(window as unknown as { __apexMute: boolean }).__apexMute = true
;(window as unknown as { apex: unknown }).apex = { career: { set: async () => true, get: async () => ({}), skins: async () => [], slots: { autosave: async () => null } }, telemetry: {}, ac: {}, voice: { speak: async () => null } }
const base = async () => {
  const E = await import('../src/shared/career')
  const tracks = [...E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')]
  let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = E.buyCar(E.tx(st, 100000, 'bonus', 'test'), E.careerCarById('hh-abarth500')!)
  // release-demo: season length by tier → a pro tier-1 season has 8 rounds, so 5 remain for the cup after the invite
  st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-01-05T10:00:00Z', seed: 'ui' })
  st = { ...st, seasons: st.seasons.map((s) => ({ ...s, rounds: s.rounds.slice(0, 8) })) } // v1.5.33: keep the pre-day/night 8-round parent season
  const play = (s: typeof st, i: number) => { const r = s.seasons[0].rounds[i]; const car = E.careerCarById('hh-abarth500')!; s = E.enterRound(s, r.id, car, 'pro', new Date(Date.UTC(2027, 0, 5 + i * 7))); return E.settleRound(s, r.id, { position: 3, cleanLaps: 3, spreadOk: false, incidents: 0, cleanRun: 3, spread: 1 }, car) }
  return { E, tracks, st, play }
}
const mount = async (el: React.ReactElement) => {
  const { createElement } = await import('react')
  void createElement
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(el) })
  await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  return { host, root }
}

describe('Clubman Cup UI', () => {
  it('invitation card (pending) in broadcast style: accept builds the cup, decline defers it; fair-grid rows on the briefing', async () => {
    const { E, st, play } = await base()
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const { CupInviteCard } = await import('../src/renderer/src/components/career/cup')
    const { CupPage } = await import('../src/renderer/src/pages/career/Cup')
    const { Ctx } = await import('../src/renderer/src/pages/career/ctx')
    useApp.setState({ carLibrary: { cars: [{ id: 'abarth500', sim: 'ac', source: 'scanned', name: 'Abarth 500', class: 'road', isMod: false }] } as never, profile: { ...useApp.getState().profile, level: 'semipro', name: 'Liam' } })
    useApp.setState({ library: { ...useApp.getState().library, entries: E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club').map((t) => ({ key: t.key, sim: 'ac', name: t.name, layout: t.layout, folder: t.folder, source: 'scanned', country: t.country, lengthM: t.lengthM, aliases: [] })) } as never })
    let s = st
    for (let i = 0; i < 3; i++) s = play(s, i)
    useCareer.setState({ st: s, loaded: true })
    const go = vi.fn()
    const { createElement: h } = await import('react')
    const ui = (n: string) => h(Ctx.Provider, { value: { ask: () => {}, go, sel: null } }, n === 'card' ? h(CupInviteCard) : h(CupPage))
    const a = await mount(ui('card'))
    const card = a.host.querySelector('[data-testid="cup-invite"]')!
    expect(card.textContent).toContain('INVITATION'); expect(card.textContent).toContain('Hot Hatch Abarth 500 EsseEsse Cup'); expect(card.textContent).toContain('ballast 0, restrictor 0'); expect(card.textContent).toContain('your own car')
    await act(async () => { (a.host.querySelector('[data-testid="cup-accept"]') as HTMLButtonElement).click() })
    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
    const cup = E.activeCup(useCareer.getState().st)!
    expect(cup.rounds.length).toBe(5); expect(cup.car.model).toBe('abarth500'); expect(a.host.querySelector('[data-testid="cup-invite"]')).toBeNull()
    a.root.unmount()
    const b = await mount(ui('page'))
    const g = b.host.querySelector('[data-testid="cup-fair-grid"]')!.textContent!
    expect(g).toContain('Fair grid verified'); expect(g).toContain('0 kg'); expect(g).toContain('0 %'); expect(g).toContain('Fixed default setup'); expect(g).toContain('Stock spec for everyone')
    expect(b.host.querySelector('[data-testid="cup-briefing"]')!.textContent).toContain('Your own car')
    expect(b.host.querySelectorAll('[data-testid^="cup-round-"]').length).toBeGreaterThanOrEqual(5)
    expect(b.host.querySelector('[data-testid="cup-round-blocked"]')!.textContent).toMatch(/Opens once round 4/)
    expect(b.host.querySelector('[data-testid="cup-settings-link"]')).toBeTruthy()
    b.root.unmount()
    // decline path on a fresh career
    useCareer.setState({ st: s })
    const c = await mount(ui('card'))
    await act(async () => { (c.host.querySelector('[data-testid="cup-decline"]') as HTMLButtonElement).click() })
    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
    expect(E.cupInvite(useCareer.getState().st).state).toBe('declined'); expect(c.host.querySelector('[data-testid="cup-invite"]')).toBeNull()
    c.root.unmount()
  })
  it('no car installed: the card says what to install and Accept is disabled (never a dead end); Cup tab explains progress', async () => {
    const { st, play } = await base()
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const { CupInviteCard } = await import('../src/renderer/src/components/career/cup')
    const { CupPage } = await import('../src/renderer/src/pages/career/Cup')
    const { Ctx } = await import('../src/renderer/src/pages/career/ctx')
    const { createElement: h } = await import('react')
    useApp.setState({ carLibrary: { cars: [] } as never })
    useCareer.setState({ st: play(st, 0), loaded: true })
    const a = await mount(h(Ctx.Provider, { value: { ask: () => {}, go: () => {}, sel: null } }, h(CupPage)))
    expect(a.host.querySelector('[data-testid="cup-progress"]')!.textContent).toContain('1/3 races')
    expect(a.host.querySelectorAll('[data-testid^="cup-avail-"]').length).toBe(3)
    expect(a.host.querySelector('[data-testid="cup-avail-hothatch"]')!.textContent).toContain('invitation stays open')
    a.root.unmount()
    let s = st; for (let i = 0; i < 3; i++) s = play(s, i)
    useCareer.setState({ st: s })
    const b = await mount(h(Ctx.Provider, { value: { ask: () => {}, go: () => {}, sel: null } }, h(CupInviteCard)))
    expect(b.host.querySelector('[data-testid="cup-invite-missing"]')!.textContent).toContain('Install')
    expect((b.host.querySelector('[data-testid="cup-accept"]') as HTMLButtonElement).disabled).toBe(true)
    b.root.unmount()
  })
  it('Settings → Career holds the cup options (invitations, skins); the cup screens carry only a small link', async () => {
    const { ClubmanCupCard } = await import('../src/renderer/src/pages/Settings')
    const { createElement: h } = await import('react')
    const set = vi.fn()
    const a = await mount(h(ClubmanCupCard, { settings: { clubmanCup: { skins: 'identical' } } as never, set }))
    const t = a.host.querySelector('[data-testid="settings-clubman-cup"]')!.textContent!
    expect(t).toContain('Career · Clubman Cup'); expect(t).toContain('Cup invitations'); expect(t).toContain('Cup skins'); expect(t).toContain('ballast 0 and restrictor 0')
    await act(async () => { (a.host.querySelector('button.toggle') as HTMLElement).click() })
    expect(set).toHaveBeenCalledWith({ clubmanCup: { skins: 'identical', invites: false } })
    a.root.unmount()
  })
})
