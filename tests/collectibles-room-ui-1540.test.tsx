// @vitest-environment jsdom
// v1.5.40 Career → Collectibles Room (beside the Trophy Room): tab navigation, earned vs total counter, rarity and
// Unlocked/Locked filters, lit cards vs dark silhouettes with the exact rule and real progress, the 3D inspector on the
// bundled full-detail model (apexcollectible://), the personal-use notice + credits link, and reduced motion.
// FIXTURE career: one Grand Slam round (pole + win + clean), three wet wins and a wet P2 (so no five-win streak).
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
vi.mock('../src/renderer/src/lib/profileData', () => ({ useProfileData: () => ({ driver: { components: { pace: 50, consistency: 50, racecraft: 50 }, sessionsUsed: 0 }, sessions: [] }) }))

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const w = () => window as unknown as { __apexCareerTab: (t: string) => void }
const q = (s: string) => document.querySelector(s) as HTMLElement | null

describe('Collectibles Room (FIXTURE career)', () => {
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
    const rounds = s.rounds.map((r, i) => {
      if (i > 4) return r
      const date = `2027-01-${String(10 + i).padStart(2, '0')}T15:00:00Z`
      return { ...r, date, status: 'done' as const, track: { ...r.track, name: `${r.track.name} (FIXTURE)` },
        result: { position: i === 4 ? 2 : 1, points: i === 4 ? 18 : 25, prize: 1000, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: i === 0 },
        ...(i === 0 ? { qualifying: { kind: 'qualifying' as const, laps: [], best: 80, avg: 81, spread: 1, invalid: 0, cleanRun: 3, total: null, position: 1, at: date } } : { raceConditions: { weather: 'rain', timeOfDay: 'day' as const, at: date } }) }
    })
    st = E.applyUnlocks({ ...st, seasons: [{ ...s, rounds }] }, '2027-01-14T16:00:00Z').state
    useCareer.setState({ st, loaded: true })
    host = document.createElement('div'); document.body.appendChild(host)
    const Career = (await import('../src/renderer/src/pages/Career')).default
    await act(async () => { createRoot(host).render(createElement(Career)) })
    await act(async () => { await wait(50) })
  }, 60000)
  afterAll(() => { host?.remove(); vi.useRealTimers() })

  it('has a Collectibles Room tab right beside the Trophy Room', async () => {
    const tabs = [...host.querySelectorAll('.career-tab')].map((b) => b.getAttribute('data-tab'))
    const i = tabs.indexOf('trophyroom')
    expect(i).toBeGreaterThanOrEqual(0)
    expect(tabs[i + 1]).toBe('collectibles')
    const btn = host.querySelector('.career-tab[data-tab="collectibles"]') as HTMLButtonElement
    expect(btn.textContent).toBe('Collectibles Room')
    await act(async () => { btn.click(); await wait(80) })
    expect(q('[data-testid="collectibles-room"]')).not.toBeNull()
    expect(q('[data-testid="collectibles-room"] h2')!.textContent).toBe('Collectibles Room')
  })
  it('counts earned vs total and lights the earned card, silhouettes the rest with rule + real progress', () => {
    expect(q('[data-testid="collectibles-counter"]')!.textContent).toMatch(/1 \/ 10/)
    expect(q('[data-testid="collectibles-count-rare"]')!.textContent).toMatch(/1 \/ 3/)
    const cards = [...document.querySelectorAll('[data-testid^="collectible-card-"]')]
    expect(cards).toHaveLength(10)
    const slam = q('[data-testid="collectible-card-co-red-driver"]')!
    expect(slam.getAttribute('data-earned')).toBe('1')
    expect(slam.querySelector('[data-testid="trophy-still"]')!.getAttribute('data-locked')).toBe('0')
    expect(q('[data-testid="collectible-earned-co-red-driver"]')!.textContent).toMatch(/Earned 14 Jan 2027/)
    const senna = q('[data-testid="collectible-card-co-senna"]')!
    expect(senna.getAttribute('data-earned')).toBe('0')
    expect(senna.querySelector('[data-testid="trophy-still"]')!.getAttribute('data-locked')).toBe('1')
    expect(q('[data-testid="collectible-rule-co-senna"]')!.textContent).toMatch(/Rain Master: win 5 rounds in wet conditions/)
    expect(q('[data-testid="collectible-readout-co-senna"]')!.textContent).toBe('Wet-weather wins: 3 / 5')
    expect(q('[data-testid="collectible-rarity-co-senna"]')!.textContent).toMatch(/Legendary/)
  })
  it('filters by Unlocked / Locked and by rarity', async () => {
    const click = async (id: string) => act(async () => { (q(`[data-testid="collectibles-filter-${id}"]`) as HTMLButtonElement).click(); await wait(30) })
    await click('unlocked'); expect(document.querySelectorAll('[data-testid^="collectible-card-"]')).toHaveLength(1)
    await click('locked'); expect(document.querySelectorAll('[data-testid^="collectible-card-"]')).toHaveLength(9)
    await click('legendary'); expect([...document.querySelectorAll('[data-testid^="collectible-card-"]')].every((c) => c.getAttribute('data-rarity') === 'legendary')).toBe(true)
    expect(document.querySelectorAll('[data-testid^="collectible-card-"]')).toHaveLength(3)
    await click('epic'); expect(document.querySelectorAll('[data-testid^="collectible-card-"]')).toHaveLength(4)
    await click('all'); expect(document.querySelectorAll('[data-testid^="collectible-card-"]')).toHaveLength(10)
  })
  it('opens the full-detail 3D inspector on the bundled model; a locked one shows a silhouette preview', async () => {
    await act(async () => { (q('[data-testid="collectible-card-co-red-driver"] button') as HTMLButtonElement).click(); await wait(30) })
    expect(q('[data-testid="collectible-inspector-name"]')!.textContent).toBe('Lotus-yellow racing driver figure')
    expect(q('[data-testid="collectible-viewer"]')!.getAttribute('data-model')).toBe('apexcollectible://models/collectible_funko-red-driver.glb')
    expect(q('[data-testid="collectible-inspector-credit"]')!.textContent).toMatch(/Liam Gate in Meshy.*Personal use only/)
    await act(async () => { (q('[data-testid="collectible-inspector-close"]') as HTMLButtonElement).click(); await wait(30) })
    expect(q('[data-testid="collectible-inspector"]')).toBeNull()
    await act(async () => { (q('[data-testid="collectible-preview-co-ferrari"]') as HTMLButtonElement).click(); await wait(30) })
    expect(q('[data-testid="collectible-inspector-status"]')!.textContent).toBe('Locked')
    expect(q('[data-testid="collectible-inspector"]')!.textContent).toMatch(/Locked · silhouette preview/)
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await wait(30) })
    expect(q('[data-testid="collectible-inspector"]')).toBeNull()
  })
  it('shows the personal-use notice and links to About & credits, which lists all ten', async () => {
    expect(q('[data-testid="collectibles-personal-use"]')!.textContent).toMatch(/Personal use only/)
    await act(async () => { (q('[data-testid="collectibles-credits"]') as HTMLButtonElement).click(); await wait(80) })
    const credits = q('[data-testid="collectible-credits"]')!
    expect(credits.querySelectorAll('li')).toHaveLength(10)
    expect(credits.textContent).toMatch(/Niki Lauda figure \(Epic collectible\)/)
  })
  it('honours Reduce motion', async () => {
    appState.settings.reducedMotion = true
    await act(async () => { w().__apexCareerTab('trophyroom'); await wait(50) })
    await act(async () => { w().__apexCareerTab('collectibles'); await wait(80) })
    expect(q('[data-testid="collectibles-room"]')!.getAttribute('data-reduced')).toBe('1')
    appState.settings.reducedMotion = false
  })
  it('the Trophy Room quick jump shows this career’s count and opens the room', async () => {
    await act(async () => { w().__apexCareerTab('trophyroom'); await wait(80) })
    const jump = q('[data-testid="room-to-collectibles"]') as HTMLButtonElement
    expect(jump.textContent).toMatch(/1 \/ 10/)
    await act(async () => { jump.click(); await wait(80) })
    expect(q('[data-testid="collectibles-room"]')).not.toBeNull()
  })
})
