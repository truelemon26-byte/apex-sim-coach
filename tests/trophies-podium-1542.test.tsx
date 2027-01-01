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
const root = join(__dirname, '..')

describe('bundled trophy files (resources/trophies)', () => {
  it('four full-detail meshopt GLBs match the manifest; stills ship in the renderer assets', async () => {
    const E = await import('../src/shared/career')
    const man = JSON.parse(readFileSync(join(root, 'resources', 'trophies', 'manifest.json'), 'utf8')) as { models: Record<string, { bytes: number; sha256: string; triangles: number; sourceTriangles: number }> }
    const shipped = ['trophy_lights-out.glb', 'trophy_podium-1st.glb', 'trophy_podium-2nd.glb', 'trophy_podium-3rd.glb']
    expect(E.BUNDLED_TROPHY_FILES).toEqual(expect.arrayContaining(shipped))
    for (const file of shipped) {
      const p = join(root, 'resources', 'trophies', file)
      const b = readFileSync(p)
      const m = man.models[file]
      expect(b.length, file).toBe(m.bytes)
      expect(createHash('sha256').update(b).digest('hex')).toBe(m.sha256)
      expect(m.triangles).toBe(m.sourceTriangles)
      const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { extensionsRequired?: string[] }
      expect(j.extensionsRequired).toContain('EXT_meshopt_compression')
    }
    for (const t of E.BUNDLED_TROPHIES) {
      const still = join(root, 'src', 'renderer', 'src', 'assets', 'trophies', t.still)
      expect(existsSync(still) && statSync(still).size > 5000, t.still).toBe(true)
      expect(E.bundledTrophyUrl(t.file)).toBe('apexaward://models/' + t.file)
    }
    expect(existsSync(join(root, 'src', 'renderer', 'src', 'assets', 'trophies', 'replica_tr-first-race.webp'))).toBe(false)
  })
  it('Lights Out uses the bundled model, credited as Liam’s own design (no replica claimed), and is not in the Trophy Pack install', async () => {
    const E = await import('../src/shared/career')
    const m = E.ACHIEVEMENT_TROPHY_MODELS.find((x) => x.id === 'tr-first-race')!
    expect(m.file).toBe('trophy_lights-out.glb'); expect(m.bundled).toBe(true); expect(m.replicaOf).toBeNull()
    expect(E.isBundledTrophy(m.file)).toBe(true)
    expect(E.TROPHY_SOURCES.some((s) => s.file === 'trophy_lights-out.glb')).toBe(false)
  })
})

describe('podium trophies (FIXTURE career)', () => {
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
    // FIXTURE: round 1 won, round 2 third, round 3 P5 (no trophy)
    const pos = [1, 3, 5]
    const rounds = s.rounds.map((r, i) => (i < 3 ? { ...r, status: 'done' as const, race: { at: `2027-01-1${i}T15:00:00Z` } as unknown as typeof r.race, result: { position: pos[i], points: [25, 15, 10][i], prize: 1000, bonuses: [], costs: 0, basis: 'ac-result' as const } } : r))
    st = { ...st, seasons: [{ ...s, rounds }], unlocked: [{ id: 'tr-first-race', at: '2027-01-10T15:05:00Z' }] }
    useCareer.setState({ st, loaded: true })
    host = document.createElement('div'); document.body.appendChild(host)
    const Career = (await import('../src/renderer/src/pages/Career')).default
    await act(async () => { createRoot(host).render(createElement(Career)) })
    await act(async () => { await wait(50) })
    await act(async () => { w().__apexCareerTab('trophyroom'); await wait(80) })
  }, 60000)
  afterAll(() => { host?.remove(); vi.useRealTimers() })

  it('podiumAwards counts real settled podiums per place', async () => {
    const E = await import('../src/shared/career')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const a = E.podiumAwards(useCareer.getState().st)
    expect(a.map((x) => x.id)).toEqual(['aw-podium-1', 'aw-podium-3'])
  })
  it('Lights Out shows the new trophy still (not the old 2D replica) and the inspector credits Liam’s own design', async () => {
    const card = host.querySelector('[data-testid="room-item-tr-first-race"]')!
    expect(card.getAttribute('data-earned')).toBe('1')
    expect(card.querySelector('[data-testid="trophy-still"]')!.getAttribute('data-still')).toBe('trophy_lights-out.webp')
    await act(async () => { (card as HTMLButtonElement).click(); await wait(30) })
    const d = document.querySelector('[data-testid="trophy-inspector"]')!
    expect(d.querySelector('[data-testid="inspector-replica"]')!.textContent).toMatch(/^Liam’s own design/)
    expect(d.querySelector('[data-testid="inspector-credit"]')!.textContent).toMatch(/Meshy_AI_Silver_Victory_Cup_20261217/)
    expect(d.querySelector('[data-testid="inspector-credit"]')!.textContent).not.toMatch(/personal use/i)
    await act(async () => { (d.querySelector('[data-testid="inspector-close"]') as HTMLButtonElement).click(); await wait(30) })
  })
  it('awards: the podium shelf shows 1st and 3rd earned, 2nd still to win', async () => {
    await act(async () => { (host.querySelector('[data-testid="room-tab-awards"]') as HTMLButtonElement).click(); await wait(50) })
    const shelf = host.querySelector('[data-testid="room-shelf-podium"]')!
    expect(shelf).not.toBeNull()
    expect(shelf.querySelector('[data-testid="room-item-aw-podium-1"]')!.getAttribute('data-earned')).toBe('1')
    expect(shelf.querySelector('[data-testid="room-item-aw-podium-2"]')!.getAttribute('data-earned')).toBe('0')
    expect(shelf.querySelector('[data-testid="room-item-aw-podium-3"]')!.getAttribute('data-earned')).toBe('1')
  })
  it('podium celebration: the 3D trophy for your place sits in the podium display; dragging it does not dismiss', async () => {
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { CelebrationLayer } = await import('../src/renderer/src/components/career/parts')
    const h2 = document.createElement('div'); document.body.appendChild(h2)
    w().__apexHold = true
    await act(async () => { createRoot(h2).render(createElement(CelebrationLayer)) })
    for (const [p, file, name] of [[1, 'trophy_podium-1st', '1st place trophy'], [2, 'trophy_podium-2nd', '2nd place trophy'], [3, 'trophy_podium-3rd', '3rd place trophy']] as const) {
      await act(async () => { useCareer.setState({ celebration: { kind: 'podium', position: p, title: `P${p} — podium!` } as never }); await wait(30) })
      const disp = h2.querySelector('[data-testid="podium-display"]')!
      const t = disp.querySelector('[data-testid="podium-trophy"]')!
      expect(t.getAttribute('data-place')).toBe(String(p))
      expect(t.getAttribute('data-model')).toBe(`apexaward://models/${file}.glb`)
      expect(t.querySelector('[data-testid="podium-trophy-name"]')!.textContent).toBe(name)
      await act(async () => { (t as HTMLElement).click(); await wait(10) })
      expect(useCareer.getState().celebration).not.toBeNull()
      await act(async () => { useCareer.setState({ celebration: null }); await wait(30) })
    }
    await act(async () => { useCareer.setState({ celebration: { kind: 'result', position: 5, title: 'P5' } as never }); await wait(30) })
    expect(h2.querySelector('[data-testid="podium-trophy"]')).toBeNull()
    await act(async () => { useCareer.setState({ celebration: null }); await wait(30) })
    w().__apexHold = false
    h2.remove()
  })
})
