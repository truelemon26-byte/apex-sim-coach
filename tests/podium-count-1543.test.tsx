// @vitest-environment jsdom
// v1.5.42 bundled trophies: the 1st / 2nd / 3rd place podium trophies (3D on the podium celebration, own shelf in the
// Trophy Room) and the Lights Out trophy (3D model instead of the old 2D replica image). Real files from resources/trophies.
import { readFileSync, existsSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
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

const w = () => window as unknown as { __apexCareerTab: (t: string) => void; __apexHold?: boolean }
describe('v1.5.43 podium trophy counts per tier (t571u)', () => {
  // Build a career with seasons at given tiers, each with given finishing positions (real settled rounds).
  async function careerWith(seasons: { tier: 1 | 2 | 3 | 4; pos: number[]; fixture?: boolean[] }[]) {
    const E = await import('../src/shared/career')
    let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = E.buyCar(st, E.careerCarById('hh-abarth500')!)
    const tracks = E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && ['club', 'gp'].includes(t.type))
    const built: typeof st.seasons = []
    let n = 0
    for (const sp of seasons) {
      n++
      const tmp = E.newSeason({ ...st, seasons: [], currentSeason: null }, { series: 'hothatch', car: E.careerCarById('hh-abarth500')!, carUid: st.cars[0]!.uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
      const s = tmp.seasons[0]!
      const rounds = s.rounds.map((r, i) => (i < sp.pos.length ? { ...r, id: 's' + n + '-' + r.id, status: 'done' as const, race: { at: '2027-0' + n + '-1' + (i % 9) + 'T15:00:00Z' } as unknown as typeof r.race, result: { position: sp.pos[i]!, points: 10, prize: 500, bonuses: [], costs: 0, basis: 'ac-result' as const, ...(sp.fixture?.[i] ? { fixture: true } : {}) } } : r))
      built.push({ ...s, id: 'season-' + n, number: n, tier: sp.tier, rounds, done: true })
    }
    return { E, st: { ...st, seasons: built, currentSeason: null } }
  }

  it('counts each place per event tier; FIXTURE results never count; badge only from ×2', async () => {
    const { E, st } = await careerWith([
      { tier: 1, pos: [1, 1, 2, 1] },           // tier 1: three 1st, one 2nd
      { tier: 1, pos: [1, 3] },                 // tier 1 again: fourth 1st, one 3rd
      { tier: 2, pos: [1, 2, 2] },              // tier 2: one 1st, two 2nd
      { tier: 3, pos: [1, 1], fixture: [true, true] } // FIXTURE: ignored
    ])
    expect(E.podiumTierCounts(st, 1).map((t) => [t.key, t.count])).toEqual([['tier-1', 4], ['tier-2', 1]])
    expect(E.podiumTierCounts(st, 2).map((t) => [t.key, t.count])).toEqual([['tier-1', 1], ['tier-2', 2]])
    expect(E.podiumTierCounts(st, 3).map((t) => [t.key, t.count])).toEqual([['tier-1', 1]])
    const t1win = st.seasons[0]!.rounds[0]!.id, t2win = st.seasons[2]!.rounds[0]!.id
    expect(E.podiumTierCountFor(st, 1, t1win)).toMatchObject({ count: 4, total: 5 })
    expect(E.podiumTierCountFor(st, 1, t1win).tier).toMatch(/^Tier 1/)
    expect(E.podiumTierCountFor(st, 1, t2win)).toMatchObject({ count: 1, total: 5 })
    // no round given: the tier of the latest real finish in that place (season 3 = tier 2)
    expect(E.podiumTierCountFor(st, 1).count).toBe(1)
    expect([1, 2, 3, 4, 5].map((n) => E.podiumCountBadge(n))).toEqual([null, '×2', '×3', '×4', '×5'])
    expect(E.podiumCountBadge(0)).toBeNull()
    // Trophy Room shelf count stays the overall count across tiers
    expect(E.podiumAwards(st).find((a) => a.id === 'aw-podium-1')!.count).toBe(5)
  })

  it('legacy v1.5.42 saves (no new fields) count the same way', async () => {
    const { E, st } = await careerWith([{ tier: 1, pos: [2, 2, 2] }])
    const legacy = E.migrateCareer(JSON.parse(JSON.stringify(st)))
    expect(E.podiumTierCountFor(legacy, 2).count).toBe(3)
    expect(E.podiumCountBadge(E.podiumTierCountFor(legacy, 2).count)).toBe('×3')
  })
})

describe('v1.5.43 podium count badge UI (FIXTURE career)', () => {
  let host: HTMLDivElement
  let h2: HTMLDivElement
  let tier1Round = ''
  let tier2Round = ''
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
    const mk = (n: number, tier: 1 | 2, pos: number[]) => {
      const tmp = E.newSeason({ ...st, seasons: [], currentSeason: null }, { series: 'hothatch', car: E.careerCarById('hh-abarth500')!, carUid: st.cars[0]!.uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
      const s = tmp.seasons[0]!
      const rounds = s.rounds.map((r, i) => (i < pos.length ? { ...r, id: 'fx' + n + '-r' + i, status: 'done' as const, race: { at: '2027-0' + n + '-1' + i + 'T15:00:00Z' } as unknown as typeof r.race, result: { position: pos[i]!, points: 10, prize: 500, bonuses: [], costs: 0, basis: 'ac-result' as const } } : { ...r, id: 'fx' + n + '-' + r.id }))
      return { ...s, id: 'fx-season-' + n, number: n, tier, rounds, done: n < 3 }
    }
    // tier 1: 1st ×3, 2nd ×1, 3rd ×2 ; tier 2: 1st ×1, 2nd ×5, 3rd ×4
    const seasons = [mk(1, 1, [1, 2, 1, 3, 3, 1]), mk(2, 2, [2, 2, 1, 3, 2, 3, 2, 3, 2, 3]), mk(3, 1, [])]
    tier1Round = 'fx1-r5'; tier2Round = 'fx2-r2'
    st = { ...st, seasons, currentSeason: 'fx-season-3' }
    useCareer.setState({ st, loaded: true })
    host = document.createElement('div'); document.body.appendChild(host)
    const Career = (await import('../src/renderer/src/pages/Career')).default
    await act(async () => { createRoot(host).render(createElement(Career)) })
    await act(async () => { await wait(50) })
    h2 = document.createElement('div'); document.body.appendChild(h2)
    w().__apexHold = true
    const { CelebrationLayer } = await import('../src/renderer/src/components/career/parts')
    await act(async () => { createRoot(h2).render(createElement(CelebrationLayer)) })
  }, 60000)
  afterAll(() => { host?.remove(); h2?.remove(); vi.useRealTimers() })

  async function celebrate(position: number, roundId?: string) {
    const { useCareer } = await import('../src/renderer/src/lib/career')
    await act(async () => { useCareer.setState({ celebration: { kind: 'podium', position, roundId, title: 'P' + position } as never }); await wait(30) })
    const t = h2.querySelector('[data-testid="podium-trophy"]')!
    const badge = t.querySelector('[data-testid="podium-trophy-count"]')?.textContent ?? null
    const tier = t.querySelector('[data-testid="podium-trophy-tier"]')?.textContent ?? null
    await act(async () => { useCareer.setState({ celebration: null }); await wait(20) })
    return { badge, tier }
  }

  it('podium celebration: ×3 for a 3rd tier-1 win, ×2 and ×4 and ×5 for other places, nothing for a first win in that tier', async () => {
    expect((await celebrate(1, tier1Round)).badge).toBe('×3')
    expect((await celebrate(1, tier1Round)).tier).toMatch(/^Tier 1/)
    expect((await celebrate(1, tier2Round)).badge).toBeNull() // tier 2: first 1st place, even though tier 1 has three
    expect((await celebrate(2, 'fx1-r1')).badge).toBeNull()
    expect((await celebrate(3, 'fx1-r4')).badge).toBe('×2')
    expect((await celebrate(3, 'fx2-r8')).badge).toBe('×4')
    expect((await celebrate(2, 'fx2-r9')).badge).toBe('×5')
    expect((await celebrate(2, 'fx2-r9')).tier).toMatch(/^Tier 2/)
  })

  it('Trophy Room: shelf shows the overall ×N (all tiers), inspector lists the count per tier', async () => {
    await act(async () => { w().__apexCareerTab('trophyroom'); await wait(80) })
    await act(async () => { (host.querySelector('[data-testid="room-tab-awards"]') as HTMLButtonElement).click(); await wait(50) })
    const shelf = host.querySelector('[data-testid="room-shelf-podium"]')!
    const txt = (id: string) => shelf.querySelector('[data-testid="room-item-' + id + '"]')!.textContent ?? ''
    expect(txt('aw-podium-1')).toContain('×4')
    expect(txt('aw-podium-2')).toContain('×6')
    expect(txt('aw-podium-3')).toContain('×6')
    await act(async () => { (shelf.querySelector('[data-testid="room-item-aw-podium-3"]') as HTMLButtonElement).click(); await wait(40) })
    const d = document.querySelector('[data-testid="trophy-inspector"]')!
    const box = d.querySelector('[data-testid="inspector-podium-tiers"]')!
    expect(box).not.toBeNull()
    expect(box.textContent).toContain('All tiers ×6')
    expect(d.querySelector('[data-testid="inspector-podium-tier-1"]')!.textContent).toContain('×2')
    expect(d.querySelector('[data-testid="inspector-podium-tier-2"]')!.textContent).toContain('×4')
    await act(async () => { (d.querySelector('[data-testid="inspector-close"]') as HTMLButtonElement).click(); await wait(30) })
  })
})
