// @vitest-environment jsdom
// v1.5 Trophy Room tab: 23 achievement trophies (earned lit, unearned as silhouettes with how to earn them and
// progress), the inspector (name, real trophy replicated, earned date, event), award and collectible shelves, the
// 2D fallback without WebGL, and the attire shop listing every helmet and every pair of gloves in the DOM.
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'

const appState = {
  profile: { name: 'Liam Gate', level: 'semipro', sims: ['ac'], country: 'GB' }, settings: { reducedMotion: false },
  library: { entries: [] }, carLibrary: { cars: [], reports: [], scannedAt: null }, sessions: [], sessionCache: {}, progress: { completedLessons: [], drillResults: [], achievements: [] },
  loadSession: async () => null, go: () => {}, setOnboarding: () => {}
}
vi.mock('../src/renderer/src/lib/store', () => {
  const useApp = Object.assign((sel?: (s: unknown) => unknown) => (sel ? sel(appState) : appState), { getState: () => appState, setState: () => {}, subscribe: () => () => {} })
  return { useApp }
})
vi.mock('../src/renderer/src/lib/api', () => ({ api: {
  career: { get: async () => ({}), set: async () => true, skins: async () => [], carMedia: async () => ({ skins: [] }), trackMedia: async () => ({}), pickDriverPhoto: async () => null, allowDriverPhoto: async () => null },
  ac: { env: async () => ({ acRoot: null, docs: '', cmExe: null, steamRunning: false, weathers: [], method: 'unavailable', notes: ['FIXTURE: no AC on the test box'] }), launch: async () => ({ ok: false, error: 'test' }), onResult: () => () => {} },
  challenges: { get: async () => ({}), set: async () => true }, telemetry: { onLap: () => () => {} }, screenshotMode: false
} }))
vi.mock('../src/renderer/src/lib/voice', () => ({ speak: () => {}, stopSpeaking: () => {}, onSpeaking: () => () => {} }))
vi.mock('../src/renderer/src/lib/sfx', () => ({ playCue: () => {} }))
// FIXTURE recorded sessions: Mazda at Brands Hatch improves in Feb 2027 → Car of the Month February 2027
vi.mock('../src/renderer/src/lib/profileData', () => ({ useProfileData: () => ({ driver: { components: { pace: 50, consistency: 50, racecraft: 50 }, sessionsUsed: 2 }, sessions: [
  { id: 'fx1', sim: 'ac', car: 'ks_mazda_mx5_cup', track: 'Brands Hatch (FIXTURE)', date: '2027-01-08T19:00:00Z', laps: [{ time: 90.5, valid: true }] },
  { id: 'fx2', sim: 'ac', car: 'ks_mazda_mx5_cup', track: 'Brands Hatch (FIXTURE)', date: '2027-02-08T19:00:00Z', laps: [{ time: 89.5, valid: true }] }
] }) }))

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const w = () => window as unknown as { __apexCareerTab: (t: string) => void }

describe('Trophy Room (FIXTURE career)', () => {
  let host: HTMLDivElement
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-10T12:00:00Z') })
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
    window.scrollTo = (() => {}) as typeof window.scrollTo
    const E = await import('../src/shared/career')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = E.buyCar(st, E.careerCarById('hh-abarth500')!)
    const tracks = E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && ['club', 'gp'].includes(t.type))
    st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500')!, carUid: st.cars[0]!.uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
    const s = st.seasons[0]!
    const rounds = s.rounds.map((r, i) => (i === 0 ? { ...r, status: 'done' as const, race: { at: '2027-01-10T15:00:00Z' } as unknown as typeof r.race, result: { position: 1, points: 25, prize: 1000, bonuses: [], costs: 0, basis: 'ac-result' as const } } : r))
    st = { ...st, seasons: [{ ...s, rounds }], unlocked: [{ id: 'tr-first-race', at: '2027-01-10T15:05:00Z' }, { id: 'tr-first-win', at: '2027-01-10T15:05:00Z' }] }
    useCareer.setState({ st, loaded: true })
    host = document.createElement('div'); document.body.appendChild(host)
    const Career = (await import('../src/renderer/src/pages/Career')).default
    await act(async () => { createRoot(host).render(createElement(Career)) })
    await act(async () => { await wait(50) })
    await act(async () => { w().__apexCareerTab('trophyroom'); await wait(80) })
  }, 60000)
  afterAll(() => { host?.remove(); vi.useRealTimers() })

  it('shows all 23 achievement trophies; earned lit, unearned as silhouettes with hint and progress; 2D note without WebGL', () => {
    expect(host.querySelector('[data-testid="trophy-room"]')).not.toBeNull()
    expect(host.querySelector('[data-testid="trophy-room-2d-note"]')).not.toBeNull() // jsdom has no WebGL
    const items = [...host.querySelectorAll('[data-testid^="room-item-tr-"]')]
    expect(items.length).toBe(23)
    expect(items.filter((i) => i.getAttribute('data-earned') === '1').length).toBe(2)
    const title = host.querySelector('[data-testid="room-item-tr-title"]')!
    expect(title.querySelector('[data-testid="trophy-still"]')!.getAttribute('data-locked')).toBe('1')
    expect(title.textContent).toMatch(/Finish a season P1/)
    expect(title.textContent).toMatch(/\d+ \/ \d+/)
    expect(host.querySelector('[data-testid="room-item-tr-first-win"] [data-testid="trophy-still"]')!.getAttribute('data-locked')).toBe('0')
    expect(host.querySelector('[data-testid="trophy-room-stats"]')!.textContent).toMatch(/2 \/ 23/)
  })
  it('has an Install trophy models button in the header', () => {
    expect(host.querySelector('[data-testid="trophy-install-open"]')!.textContent).toContain('Install trophy models')
  })
  it('inspecting an earned trophy shows name, the real trophy, earned date and event', async () => {
    await act(async () => { (host.querySelector('[data-testid="room-item-tr-first-win"]') as HTMLButtonElement).click(); await wait(30) })
    const d = document.querySelector('[data-testid="trophy-inspector"]')!
    expect(d.getAttribute('role')).toBe('dialog')
    expect(d.querySelector('[data-testid="inspector-replica"]')!.textContent).toMatch(/^1977 Austrian Grand Prix winner/)
    expect(d.querySelector('[data-testid="inspector-earned"]')!.textContent).toBe('10 Jan 2027')
    expect(d.querySelector('[data-testid="inspector-event"]')!.textContent).toMatch(/^Season 1, round 1 at .+ \(P1\)$/)
    expect(d.querySelector('[data-testid="inspector-credit"]')!.textContent).toMatch(/Personal use only/)
    await act(async () => { (d.querySelector('[data-testid="inspector-close"]') as HTMLButtonElement).click(); await wait(30) })
    expect(document.querySelector('[data-testid="trophy-inspector"]')).toBeNull()
  })
  it('inspecting an unearned trophy shows how to earn it; Escape closes', async () => {
    await act(async () => { (host.querySelector('[data-testid="room-item-tr-title"]') as HTMLButtonElement).click(); await wait(30) })
    expect(document.querySelector('[data-testid="inspector-earned"]')!.textContent).toBe('Not yet')
    expect(document.querySelector('[data-testid="inspector-hint"]')!.textContent!.length).toBeGreaterThan(10)
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await wait(30) })
    expect(document.querySelector('[data-testid="trophy-inspector"]')).toBeNull()
  })
  it('awards shelf: the circuit win earned a cup, February’s Car of the Month from recorded laps, regional titles still to win', async () => {
    await act(async () => { (host.querySelector('[data-testid="room-tab-awards"]') as HTMLButtonElement).click(); await wait(50) })
    const circ = host.querySelector('[data-testid="room-shelf-circuit"]')!
    expect(circ.querySelectorAll('[data-earned="1"]').length).toBe(1)
    const mon = host.querySelector('[data-testid="room-shelf-month"]')!
    expect(mon.textContent).toMatch(/Car of the Month — February 2027/)
    expect(mon.textContent).toMatch(/Mazda MX5 Cup at Brands Hatch \(FIXTURE\)/)
    const reg = host.querySelector('[data-testid="room-shelf-region"]')!
    expect(reg.querySelectorAll('[data-earned="0"]').length).toBe(3)
    await act(async () => { (host.querySelector('[data-testid="room-item-aw-region-british"]') as HTMLButtonElement).click(); await wait(30) })
    expect(document.querySelector('[data-testid="inspector-hint"]')!.textContent).toMatch(/Win a season/)
    await act(async () => { (document.querySelector('[data-testid="inspector-close"]') as HTMLButtonElement).click(); await wait(30) })
  })
  it('v1.5.40: collectibles moved to their own room; the Trophy Room keeps achievements + awards and offers a quick jump', async () => {
    await act(async () => { w().__apexCareerTab('trophyroom'); await wait(80) })
    expect(host.querySelector('[data-testid="room-tab-collectibles"]')).toBeNull()
    expect(host.querySelectorAll('[data-testid^="room-item-co-"]').length).toBe(0)
    const jump = host.querySelector('[data-testid="room-to-collectibles"]') as HTMLButtonElement
    expect(jump.textContent).toMatch(/Collectibles Room · 0 \/ 10/)
    await act(async () => { jump.click(); await wait(80) })
    expect(host.querySelector('[data-testid="collectibles-room"]')).not.toBeNull()
    await act(async () => { w().__apexCareerTab('trophyroom'); await wait(80) })
  })
  it('attire shop (Driver & kit): every helmet and every v1.5.11 glove is listed, and mix-and-match is gone', async () => {
    const E = await import('../src/shared/career')
    await act(async () => { w().__apexCareerTab('driver'); await wait(80) })
    const helmets = [...host.querySelectorAll('[data-testid^="shop-helmet-"]')]
    expect(helmets.map((h) => h.getAttribute('data-testid')!.replace('shop-helmet-', ''))).toEqual(E.HELMET_LIVERIES.map((h) => h.id))
    expect(host.querySelector('[data-testid="shop-helmet-hl-pro"]')!.textContent).toMatch(/Hold the Apex International Licence/)
    expect(host.querySelector('[data-testid="attire-prototype"]')).toBeNull()
    const glovesBtn = [...host.querySelectorAll('button')].find((x) => x.textContent === 'Gloves')!
    await act(async () => { glovesBtn.click(); await wait(50) })
    const grid = host.querySelector('[data-testid="racewear-gloves"]')!
    for (const g of E.RACEWEAR.filter((x) => x.slot === 'gloves')) expect(grid.textContent, g.id).toContain(g.name)
    expect(host.querySelector('[data-testid="wear-bare-gloves"]')).toBeNull()
  })
})
