// @vitest-environment jsdom
// 2027-01-01 Career → Tracks tab: hero page of country flags for installed AC tracks, the country track information
// page (installed tracks with details, known tracks not installed with an Install link) and country normalisation.
// Track data: tests/fixtures/laptop-ac-career-tracks-2027-01-01.json, the laptop's current content/tracks scan of 1 Jan 2027
// with the scanner's lengths, tags, descriptions and AI-line data that decide which tracks career mode uses.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { buildTracksTab, installedAcTracks, missingKnownTracks, trackCountryCode } from '../src/shared/career/trackCountries'
import type { TrackEntry } from '../src/shared/tracklib/library'
import { fixedCareerTracks, type TracksCareer } from '../src/shared/career/careerTrackUsage'
import { findInstalledTrack } from '../src/shared/career/contentMatch'

type Scan = { folder: string; layouts: { layout: string | null; name?: string; pitboxes?: string; length?: string; author?: string | null; run?: string | null; country?: string | null }[] }[]
const scan = JSON.parse(readFileSync(join(__dirname, 'fixtures/laptop-ac-track-countries-2027-01-01.json'), 'utf8')) as Scan
const plain = JSON.parse(readFileSync(join(__dirname, 'fixtures/laptop-ac-tracks-2027-01-01.json'), 'utf8')) as Scan
const entries = JSON.parse(readFileSync(join(__dirname, 'fixtures/laptop-ac-career-tracks-2027-01-01.json'), 'utf8')) as TrackEntry[]
const EXCLUDED = ['s2s_a189_north_tyneside_abb84769', 's2s_a19_north_tyneside_a98e20e1', 'ks_drag', 'drift', 'horizon_life_florida_1.0', 'horizon_life_florida_1.1', 's2s_howdon_road_north_3d406fd3', 'horizon_life_les_adret', 'horizon_life_nevada_roads', 'pudsey_2.0_snow', 'horizon_life_singapore_project_extension', 'The Springs']
let built: ReturnType<typeof buildTracksTab> | undefined
const data = () => (built ??= buildTracksTab(entries))
const shown = (d: ReturnType<typeof buildTracksTab>) => [...d.countries.flatMap((c) => c.installed), ...d.unknown]

const appState = {
  profile: { name: 'Liam Gate', level: 'semipro', sims: ['ac'], country: 'GB' }, settings: { reducedMotion: true },
  library: { entries }, carLibrary: { cars: [], reports: [], scannedAt: null }, sessions: [], sessionCache: {}, progress: { completedLessons: [], drillResults: [], achievements: [] },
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
const qa = (s: string) => [...document.querySelectorAll(s)] as HTMLElement[]

describe('country normalisation', () => {
  it('maps the spellings authors write to one code', () => {
    for (const s of ['UK', 'Great Britain', 'United Kingdom', 'united kingdom', 'England', 'Scotland', 'Wales']) expect(trackCountryCode(s), s).toBe('GB')
    for (const s of ['USA', 'usa', 'U.S.A.', 'United States']) expect(trackCountryCode(s), s).toBe('US')
    expect(trackCountryCode('España')).toBe('ES')
    expect(trackCountryCode(' Canada')).toBe('CA')
    expect(trackCountryCode('Monaco')).toBe('MC')
  })
  it('returns nothing for missing or unknown countries', () => {
    for (const s of [undefined, null, '', '   ', ' European', 'YourCountry', 'ZZ']) expect(trackCountryCode(s), String(s)).toBeUndefined()
  })
})

describe('Tracks tab data from the laptop scan', () => {
  it('uses the same folders and layouts as the track-recognition fixture', () => {
    expect(scan.map((t) => t.folder)).toEqual(plain.map((t) => t.folder))
    for (const t of plain) {
      const b = scan.find((x) => x.folder === t.folder)!
      expect(b.layouts.map((l) => [l.layout, l.name]), t.folder).toEqual(t.layouts.map((l) => [l.layout, l.name]))
    }
  })
  it('groups installed career tracks by country and counts the unknown ones', () => {
    const d = data()
    const counts = Object.fromEntries(d.countries.map((c) => [c.code, c.installed.length]))
    expect(counts).toEqual({ AU: 3, AT: 1, BE: 3, BR: 2, CA: 1, CZ: 1, FR: 9, DE: 7, HU: 2, IT: 9, JP: 1, LV: 1, LT: 1, MY: 1, MX: 2, MC: 2, NL: 1, NO: 1, PT: 1, RO: 2, ZA: 1, ES: 5, SE: 1, GB: 23, US: 8 })
    expect(d.unknown.map((u) => u.folder).sort()).toEqual(['Karting_Genk', 'forestrallystage2'])
    expect(d.installedFolders).toBe(91)
    // Every scanned folder is either shown as a career track or is one of the installed tracks career mode does not use.
    const all = installedAcTracks(entries).map((t) => t.folder)
    expect(all.length).toBe(91 + EXCLUDED.length)
    expect([...shown(d).map((t) => t.folder), ...EXCLUDED].sort()).toEqual([...all].sort())
    for (const f of EXCLUDED) expect(shown(d).some((t) => t.folder === f), f).toBe(false)
  })
  it('includes every installed vintage, special series, endurance and sponsor track', () => {
    const visible = shown(data())
    let checked = 0
    for (const t of fixedCareerTracks()) {
      const hit = findInstalledTrack(t, entries)
      if (!hit) continue
      checked++
      const track = visible.find((v) => v.folder === hit.folder)
      expect(track, t.source + ': ' + t.name).toBeTruthy()
      expect(track!.layouts.some((l) => l.layout === hit.layout), t.source + ': ' + t.name).toBe(true)
    }
    expect(checked).toBe(94)
  })
  it('shows only the layouts career mode uses', () => {
    const visible = shown(data())
    const layouts = (f: string) => visible.find((t) => t.folder === f)!.layouts.map((l) => l.layout)
    expect(layouts('cadwell_park_2022')).toEqual(['fullcircuit', 'woodlandscircuit'])
    expect(layouts('gravel-o3-oval')).toEqual(['cross', 'infield'])
    expect(layouts('simtraxx_puy')).toEqual(['l10_raceloop1', 'l1_rally1', 'l2_rally2'])
    expect(layouts('blackwood')).toEqual(['cross', 'gp', 'gp_nochicane'])
    expect(layouts('simtraxx_transfagarasan_cl')).toEqual(['hc_short', 'tn-th'])
    expect(data().unspecifiedLayouts).toEqual(['avus', 'rj_lemans_1967', 'rj_spa_1938'])
    for (const f of data().unspecifiedLayouts) {
      expect(layouts(f)).toEqual(entries.filter((e) => e.folder === f).map((e) => e.layout))
    }
  })
  it('shows no flag for a country whose only installed tracks are not career tracks', () => {
    const drift = entries.filter((e) => e.folder === 'drift' || e.folder === 'ks_drag')
    expect(buildTracksTab(drift).countries).toEqual([])
    const both = buildTracksTab([...drift, ...entries.filter((e) => e.folder === 'imola' || e.folder === 'monza')])
    expect(both.countries.map((c) => [c.code, c.installed.map((t) => t.folder)])).toEqual([['IT', ['imola', 'monza']]])
    const italy = both.countries[0]!
    expect(italy.missing.some((m) => m.url?.startsWith('https://'))).toBe(true)
    expect(italy.missing.every((m) => m.code === 'IT')).toBe(true)
    expect(buildTracksTab([]).countries).toEqual([])
  })
  it('keeps tracks and layouts that a saved career calendar already uses', () => {
    const hidden = entries.find((e) => e.folder === 'The Springs')!
    const layout = entries.find((e) => e.folder === 'cadwell_park_2022' && e.layout === 'mgpcircuit')!
    const career = { seasons: [{ rounds: [{ track: { name: hidden.name, folder: hidden.folder, layout: hidden.layout, sim: 'ac' } }, { track: { name: layout.name, folder: layout.folder, layout: layout.layout, sim: 'ac' } }] }] } as unknown as TracksCareer
    const small = entries.filter((e) => ['The Springs', 'cadwell_park_2022'].includes(e.folder!))
    expect(shown(buildTracksTab(small)).some((t) => t.folder === 'The Springs')).toBe(false)
    const d = shown(buildTracksTab(small, career))
    expect(d.some((t) => t.folder === 'The Springs')).toBe(true)
    expect(d.find((t) => t.folder === 'cadwell_park_2022')!.layouts.map((l) => l.layout)).toContain('mgpcircuit')
  })
  it('lists missing known tracks only where their country is known', () => {
    const m = missingKnownTracks(entries)
    expect(m.missing.every((x) => !!x.code)).toBe(true)
    expect(m.unknownCountry.every((x) => x.source === 'vintage')).toBe(true)
    for (const c of data().countries) {
      const country = c.code
      expect(c.installed.length, country).toBeGreaterThan(0)
      for (const t of c.installed) expect(t.code, t.folder).toBe(country)
      for (const x of c.missing) expect(x.code, x.name).toBe(country)
    }
    const d = data()
    const installedFolders = new Set(entries.map((e) => e.folder))
    for (const c of d.countries) for (const x of c.missing) expect(installedFolders.has(x.name)).toBe(false)
  })
})

describe('Tracks tab UI', () => {
  let host: HTMLDivElement
  beforeAll(async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((qq: string) => ({ matches: false, media: qq, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
    window.scrollTo = (() => {}) as typeof window.scrollTo
    const E = await import('../src/shared/career')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = E.buyCar(st, E.careerCarById('hh-abarth500')!)
    useCareer.setState({ st, loaded: true })
    host = document.createElement('div'); document.body.appendChild(host)
    const Career = (await import('../src/renderer/src/pages/Career')).default
    await act(async () => { createRoot(host).render(createElement(Career)) })
    await act(async () => { await wait(50) })
  }, 60000)
  afterAll(() => { host?.remove() })

  it('adds a Tracks tab to the career navigation without bringing back Paddock Feed or Press Room', () => {
    const tabs = qa('.career-tab')
    const tracks = tabs.find((b) => b.getAttribute('data-tab') === 'tracks')
    expect(tracks?.textContent).toBe('Tracks')
    const ids = tabs.map((b) => b.getAttribute('data-tab'))
    expect(ids).not.toContain('feed')
    expect(ids).not.toContain('press')
  })

  it('hero page shows only flag images, one per country with an installed career track', async () => {
    await act(async () => { w().__apexCareerTab('tracks'); await wait(50) })
    const hero = q('[data-testid="tracks-hero-page"]')
    expect(hero).toBeTruthy()
    const flags = qa('[data-testid="tracks-flag"]')
    expect(flags.map((f) => f.getAttribute('data-country')).sort()).toEqual(['AT', 'AU', 'BE', 'BR', 'CA', 'CZ', 'DE', 'ES', 'FR', 'GB', 'HU', 'IT', 'JP', 'LT', 'LV', 'MC', 'MX', 'MY', 'NL', 'NO', 'PT', 'RO', 'SE', 'US', 'ZA'])
    for (const f of flags) {
      const imgs = f.querySelectorAll('img')
      expect(imgs).toHaveLength(1)
      expect(imgs[0]!.getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
      expect((f.textContent ?? '').trim()).toBe('')
    }
    const visible = [...hero!.childNodes].filter((n) => !(n instanceof HTMLStyleElement)).map((n) => n.textContent ?? '').join('')
    expect(visible.trim()).toBe('')
  })

  it('clicking a flag opens the country page with installed and not-installed tracks, and Back returns', async () => {
    const gb = q('[data-testid="tracks-flag"][data-country="GB"]')!
    await act(async () => { gb.click(); await wait(50) })
    const page = q('[data-testid="tracks-country-page"]')
    expect(page?.getAttribute('data-country')).toBe('GB')
    expect(page!.textContent).toContain('United Kingdom')
    const installed = qa('[data-testid="tracks-installed"]')
    expect(installed).toHaveLength(23)
    for (const f of EXCLUDED) expect(installed.some((c) => c.getAttribute('data-folder') === f), f).toBe(false)
    expect(installed.some((c) => /pudsey/i.test(c.getAttribute('data-folder') ?? ''))).toBe(false)
    expect(installed.every((c) => (c.textContent ?? '').includes('Installed'))).toBe(true)
    expect(installed.some((c) => c.getAttribute('data-folder') === 'montjuich1975')).toBe(false)
    const brooklands = installed.find((c) => c.getAttribute('data-folder') === 'brooklands')!
    expect(brooklands.querySelectorAll('[data-testid="tracks-layout"]')).toHaveLength(2)
    const missing = qa('[data-testid="tracks-missing"]')
    expect(missing.length).toBeGreaterThan(0)
    expect(missing.every((m) => (m.textContent ?? '').includes('Not installed'))).toBe(true)
    const links = qa('[data-testid="tracks-install-link"]') as HTMLAnchorElement[]
    expect(links.length).toBeGreaterThan(0)
    for (const a of links) { expect(a.getAttribute('href')).toMatch(/^https:\/\//); expect(a.getAttribute('target')).toBe('_blank') }
    await act(async () => { (q('[data-testid="tracks-back"]') as HTMLButtonElement).click(); await wait(50) })
    expect(q('[data-testid="tracks-hero-page"]')).toBeTruthy()
    expect(q('[data-testid="tracks-country-page"]')).toBeNull()
  })

  it('a country page lists a track with several layouts and its details', async () => {
    await act(async () => { (q('[data-testid="tracks-flag"][data-country="ES"]') as HTMLButtonElement).click(); await wait(50) })
    const folders = qa('[data-testid="tracks-installed"]').map((c) => c.getAttribute('data-folder'))
    expect(folders).toContain('montjuich1975')
    const barcelona = qa('[data-testid="tracks-installed"]').find((c) => c.getAttribute('data-folder') === 'ks_barcelona')!
    expect(barcelona.querySelectorAll('[data-testid="tracks-layout"]')).toHaveLength(2)
    expect(barcelona.textContent).toContain('Pit boxes')
    await act(async () => { (q('[data-testid="tracks-back"]') as HTMLButtonElement).click(); await wait(50) })
    await act(async () => { (q('[data-testid="tracks-flag"][data-country="GB"]') as HTMLButtonElement).click(); await wait(50) })
    const cadwell = qa('[data-testid="tracks-installed"]').find((c) => c.getAttribute('data-folder') === 'cadwell_park_2022')!
    const cadwellLayouts = [...cadwell.querySelectorAll('[data-testid="tracks-layout"]')].map((l) => l.textContent ?? '')
    expect(cadwellLayouts).toHaveLength(2)
    expect(cadwellLayouts.some((l) => l.includes('Layout id: fullcircuit'))).toBe(true)
    expect(cadwellLayouts.some((l) => l.includes('Layout id: woodlandscircuit'))).toBe(true)
    expect(cadwell.textContent).not.toContain('mgpcircuit')
  })
})
