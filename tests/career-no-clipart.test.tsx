// @vitest-environment jsdom
// v1.4.2: career mode shows no illustrations. (1) Source scan: no drawn SVG art or illustration
// components anywhere in career code. (2) Render: every career tab, with a populated FIXTURE career,
// renders only lucide UI icons as SVG, and every <img> is a real AC preview (apeximg://) or a bundled
// Commons photo listed in credits.json.
import { readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createElement } from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'

const R = join(__dirname, '..', 'src', 'renderer', 'src')
const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [] })
const CAREER = [...files(join(R, 'components', 'career')), ...files(join(R, 'pages', 'career')), join(R, 'pages', 'Career.tsx')]

describe('no illustration code in career mode (source scan)', () => {
  const BANNED = [/<svg\b/, /<path\b/, /<circle\b/, /<ellipse\b/, /<polygon\b/, /<rect\b/, /<line\b/, /\bCarArt\b/, /\bDriverAvatar\b/, /\bTrackArt\b/, /\bGarageScene\b/, /\bTrophyArt\b/, /\bUnlockArt\b/, /\bRoundel\b/, /\bDecorArt\b/, /career\/art['"]/, /clipPath: ?'polygon\(/]
  it('career component/page files exist', () => expect(CAREER.length).toBeGreaterThan(15))
  for (const f of CAREER) {
    it(f.replace(R, ''), () => {
      const src = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
      for (const b of BANNED) expect(src, `${b} in ${f}`).not.toMatch(b)
    })
  }
})

// ───────────────────────────── render
const appState = {
  profile: { name: 'Liam Gate', level: 'semipro', sims: ['ac'], country: 'GB' },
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
vi.mock('../src/renderer/src/lib/profileData', () => ({ useProfileData: () => ({ driver: { components: { pace: 22.97380760909486, consistency: 69.72322755097511, racecraft: 71.86851577393428 }, sessionsUsed: 1 }, sessions: [] }) }))

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('career tabs render only real images (FIXTURE career)', () => {
  let host: HTMLDivElement
  let photoUrls: string[] = []
  beforeAll(async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
    window.scrollTo = (() => {}) as typeof window.scrollTo
    const E = await import('../src/shared/career')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const photos = await import('../src/renderer/src/components/career/photos')
    photoUrls = photos.PHOTO_CREDITS.map((c) => photos.photoUrl(c)!).filter(Boolean)
    const hm = await import('../src/renderer/src/components/career/helmet')
    photoUrls.push(...E.HELMET_LIVERIES.flatMap((h) => E.HELMET_VIEWS.map((v) => hm.helmetUrl(h.key, v)!)).filter(Boolean)) // v1.4.6: bundled helmet renders
    const dv = await import('../src/renderer/src/components/career/DriverViewer')
    photoUrls.push(...E.DRIVER_MODELS.map((d) => dv.driverAsset(d.still)!).filter(Boolean)) // v1.4.9: bundled renders of Liam's Meshy driver models
    const tr = await import('../src/renderer/src/components/career/trophies')
    photoUrls.push(...tr.ALL_TROPHY_STILL_URLS()) // v1.5: studio stills of Liam's Meshy trophy replicas
    photoUrls.push(...E.RACEWEAR.filter((w) => w.still).map((w) => photos.attireStillUrl(w.still)!).filter(Boolean)) // race-attire baseline: renders of the 3D pieces
    let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = E.buyCar(st, E.careerCarById('hh-abarth500')!)
    const tracks = E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && ['club', 'gp'].includes(t.type))
    st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
    st = { ...st, trophies: [{ id: 'tr1', at: '2027-01-10T10:00:00Z', title: 'Win — FIXTURE', detail: 'FIXTURE', tier: 'gold' as const }], unlocked: [{ id: 'tr-first-race', at: '2027-01-10T10:00:00Z' }], stats: { ...st.stats, races: 3 } }
    st = E.generateChallenges(st, { now: new Date('2027-02-01T09:00:00Z'), tracks, installedCars: [{ id: 'abarth500', skins: ['a', 'b'] }], acModelFor: () => 'abarth500', seriesFor: () => 'hothatch', classPool: () => ['abarth500'], suggested: 87, weathers: ['3_clear'] })
    for (let d = 2; d < 30 && !st.challenges.length; d++) st = E.generateChallenges(st, { now: new Date(Date.UTC(2027, 1, d, 9)), tracks, installedCars: [{ id: 'abarth500', skins: ['a', 'b'] }], acModelFor: () => 'abarth500', seriesFor: () => 'hothatch', classPool: () => ['abarth500'], suggested: 87, weathers: ['3_clear'] })
    useCareer.setState({ st, loaded: true })
    host = document.createElement('div'); document.body.appendChild(host)
    const Career = (await import('../src/renderer/src/pages/Career')).default
    await act(async () => { createRoot(host).render(createElement(Career)) })
    await act(async () => { await wait(50) })
  }, 60000)
  afterAll(() => host?.remove())

  const TABS = ['hub', 'dealer', 'garage', 'driver', 'helmets', 'licences', 'season', 'weekend', 'rivals', 'feed', 'press', 'trophyroom', 'trophies', 'team', 'ledger', 'about']
  for (const tab of TABS) {
    it(`${tab}: only lucide icons as SVG; images are AC previews or credited photos`, async () => {
      const w = window as unknown as { __apexCareerTab: (t: string) => void }
      await act(async () => { w.__apexCareerTab(tab); await wait(80) })
      const svgs = [...host.querySelectorAll('svg')]
      for (const s of svgs) expect(s.getAttribute('class') ?? '', `non-icon <svg> on ${tab}`).toMatch(/lucide|ui-ring|ui-chart/)
      for (const img of [...host.querySelectorAll('img')]) {
        const src = img.getAttribute('src') ?? ''
        const realLogo = src.includes('/logos/') || src.includes('/brands/') || src.startsWith('data:image/')
        expect(src.startsWith('apeximg://') || photoUrls.includes(src) || realLogo, `${tab}: unexpected image ${src}`).toBe(true)
      }
      expect(host.textContent!.length).toBeGreaterThan(50)
    })
  }
  it('v1.4.6 helmets tab: six liveries with renders, locked ones say what unlocks them, view flipper works, equipped helmet shows on the driver card', async () => {
    const w = window as unknown as { __apexCareerTab: (t: string) => void }
    await act(async () => { w.__apexCareerTab('helmets'); await wait(80) })
    expect(host.querySelectorAll('[data-testid^="helmet-card-"]').length).toBe(11)
    expect(host.querySelector('[data-testid="helmet-card-hl-rookie"]')!.getAttribute('data-status')).toBe('equipped')
    const pro = host.querySelector('[data-testid="helmet-card-hl-pro"]')!
    expect(pro.getAttribute('data-status')).toBe('locked')
    expect(pro.textContent).toMatch(/Locked · Hold the Apex International Licence/)
    expect((host.querySelector('[data-testid="helmet-locked-hl-pro"]') as HTMLButtonElement).disabled).toBe(true)
    for (const v of ['side', 'rear', 'hero']) {
      await act(async () => { (host.querySelector(`[data-testid="helmet-view-${v}"]`) as HTMLButtonElement).click(); await wait(60) })
      expect(host.querySelector('[data-testid="helmet-shop"] [data-testid="helmet-image"]')!.getAttribute('data-view')).toBe(v)
    }
    expect(host.querySelectorAll('[data-testid="helmet-missing"]').length).toBe(0)
    await act(async () => { w.__apexCareerTab('driver'); await wait(80) })
    expect(host.querySelector('[data-testid="kit-helmet-livery"]')!.textContent).toMatch(/Grid Start · Rookie livery/)
    await act(async () => { w.__apexCareerTab('hub'); await wait(80) })
    expect(host.querySelector('[data-testid="helmet-badge"]')).not.toBeNull()
  })
  it('trophies use real photos; driver shows initials (no photo) and kit photos; garage shows text tiles when nothing is installed', async () => {
    const w = window as unknown as { __apexCareerTab: (t: string) => void }
    await act(async () => { w.__apexCareerTab('trophies'); await wait(80) })
    expect(host.querySelectorAll('[data-testid="trophy-still"]').length).toBeGreaterThanOrEqual(23) // v1.5: achievement trophies show the Meshy replica stills
    expect(host.querySelectorAll('[data-testid="race-trophy-model"]').length).toBeGreaterThanOrEqual(1) // race and championship trophies are the 3D podium models
    expect(host.querySelectorAll('[data-testid="trophy-photo"]').length).toBe(0)
    await act(async () => { w.__apexCareerTab('driver'); await wait(80) })
    expect(host.querySelector('[data-testid="driver-photo"]')!.textContent).toContain('LG')
    // v1.4.7: attributes are whole numbers, never raw floats
    expect(host.textContent!.replace(/\d+:\d{2}\.\d{3}/g, '')).not.toMatch(/\d\.\d{3,}/) // lap times (m:ss.sss, v1.4.9 driver unlock hint) are fine
    expect(host.textContent).toMatch(/pace\s*23/); expect(host.textContent).toMatch(/consistency\s*70/); expect(host.textContent).toMatch(/racecraft\s*72/)
    // one helmet system: the Helmets sub-tab of the racewear shop is the livery shop, no photo helmets
    expect(host.querySelector('[data-testid="racewear-helmets"]')).not.toBeNull() // v1.5: all 11 helmets are in the attire shop itself
    expect(host.querySelectorAll('[data-testid^="shop-helmet-"]').length).toBe(11)
    expect(host.textContent).not.toMatch(/photo helmets|Open-face helmet|Full-face helmet/)
    expect(host.querySelectorAll('[data-testid="kit-still"]').length).toBeGreaterThanOrEqual(3) // v1.5.8: the starter kit shows its 3D renders
    // race-attire baseline: the suits tab shows the 3D pieces (render still, 3D chip); licence-locked ones link to Licences
    const suitsBtn = [...host.querySelectorAll('button')].find((x) => x.textContent === 'Overalls')!
    await act(async () => { suitsBtn.click(); await wait(50) })
    expect(host.querySelector('[data-testid="wear-3d-s-sodi"]')).toBeNull() // v1.5.9: Helmets-style cards, no 3D pill
    expect(host.querySelector('[data-testid="wear-s-sodi"] [data-testid="kit-still"]')).not.toBeNull()
    expect(host.querySelector('[data-testid="kit-still"][data-wear="s-sodi"]')).not.toBeNull()
    expect(host.querySelector('[data-testid="wear-locked-s-navy-team"]')!.textContent).toMatch(/Hold the Apex International Licence/)
    expect(host.querySelector('[data-testid="wear-licence-link-s-navy-team"]')).not.toBeNull()
    for (const img of [...host.querySelectorAll('img')]) expect(photoUrls.includes(img.getAttribute('src') ?? '') || (img.getAttribute('src') ?? '').startsWith('apeximg://'), img.getAttribute('src') ?? '').toBe(true)
    const helmetsBtn = [...host.querySelectorAll('button')].find((x) => x.textContent === 'Helmets')!
    await act(async () => { helmetsBtn.click(); await wait(30) })
    await act(async () => { w.__apexCareerTab('about'); await wait(50) })
    const cr = host.querySelector('[data-testid="attire-credits"]')!
    expect(cr.querySelectorAll("li").length).toBe(5 + (await import("../src/shared/career")).RACEWEAR.filter((w) => w.credit).length) // 5 Meshy helmets + every 3D racewear piece (v1.5.8)
    expect(cr.textContent).not.toMatch(/personal use only/i); expect(cr.textContent).toMatch(/Red Bull/)
    await act(async () => { w.__apexCareerTab('driver'); await wait(50) })
    await act(async () => { w.__apexCareerTab('garage'); await wait(80) })
    expect(host.querySelector('[data-testid="no-image-tile"]')!.textContent).toMatch(/Install in Content Manager to see preview/)
    await act(async () => { w.__apexCareerTab('rivals'); await wait(80) })
    expect(host.querySelectorAll('[data-testid="challenge-card"]').length).toBeGreaterThan(0)
  })
})
