// @vitest-environment jsdom
// 2027-01-01 Career → Tracks tab: hero page of country flags for installed AC tracks, the country track information
// page (installed tracks with details, known tracks not installed with an Install link) and country normalisation.
// Track data: tests/fixtures/laptop-ac-track-countries-2027-01-01.json, the laptop's content/tracks scan of 1 Jan 2027
// (same 96 folders and layouts as laptop-ac-tracks-2027-01-01.json) with each ui_track.json's country, length, author and run.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { buildTracksTab, installedAcTracks, missingKnownTracks, trackCountryCode } from '../src/shared/career/trackCountries'
import { isRetiredTrack } from '../src/shared/tracklib/retired'
import type { TrackEntry } from '../src/shared/tracklib/library'

type Scan = { folder: string; layouts: { layout: string | null; name?: string; pitboxes?: string; length?: string; author?: string | null; run?: string | null; country?: string | null }[] }[]
const scan = JSON.parse(readFileSync(join(__dirname, 'fixtures/laptop-ac-track-countries-2027-01-01.json'), 'utf8')) as Scan
const plain = JSON.parse(readFileSync(join(__dirname, 'fixtures/laptop-ac-tracks-2027-01-01.json'), 'utf8')) as Scan
const KUNOS = new Set(['imola', 'magione', 'monza', 'mugello', 'spa', 'trento-bondone', 'drift', 'ks_barcelona', 'ks_black_cat_county', 'ks_brands_hatch', 'ks_drag', 'ks_highlands', 'ks_laguna_seca', 'ks_monza66', 'ks_nordschleife', 'ks_nurburgring', 'ks_red_bull_ring', 'ks_silverstone', 'ks_silverstone1967', 'ks_vallelunga', 'ks_zandvoort'])
// The scanner leaves retired tracks (Redhall, Beehive Blast, Flookburgh, Ipswich) out of the library.
const entries: TrackEntry[] = scan.filter((t) => !isRetiredTrack({ folder: t.folder })).flatMap((t) => t.layouts.map((l) => ({
  key: 'ac:' + t.folder + (l.layout ? ':' + l.layout : ''), sim: 'ac' as const, folder: t.folder, layout: l.layout ?? undefined,
  name: l.name ?? t.folder, layoutName: l.layout ? l.name : undefined, country: l.country ?? undefined, lengthRaw: l.length ?? undefined,
  author: l.author ?? undefined, run: l.run ?? undefined, pitboxes: l.pitboxes ? parseInt(l.pitboxes, 10) || undefined : undefined,
  source: KUNOS.has(t.folder) ? 'scanned' as const : 'mod' as const, isMod: !KUNOS.has(t.folder), aliases: []
})))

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
  it('groups installed tracks by country and counts the unknown ones', () => {
    const d = buildTracksTab(entries)
    const counts = Object.fromEntries(d.countries.map((c) => [c.code, c.installed.length]))
    expect(counts).toEqual({ AU: 1, AT: 1, BE: 3, BR: 1, CA: 1, CZ: 1, FR: 10, DE: 6, HU: 1, IT: 10, JP: 2, MY: 1, MX: 2, MC: 1, NL: 1, PT: 1, RO: 2, SG: 1, ZA: 1, ES: 5, GB: 27, US: 10 })
    expect(d.unknown.map((u) => u.folder).sort()).toEqual(['Karting_Genk', 'forestrallystage2'])
    expect(d.installedFolders).toBe(91)
    expect(installedAcTracks(entries).length).toBe(91)
  })
  it('lists missing known tracks only where their country is known', () => {
    const m = missingKnownTracks(entries)
    expect(m.missing.every((x) => !!x.code)).toBe(true)
    expect(m.unknownCountry.every((x) => x.source === 'vintage')).toBe(true)
    const d = buildTracksTab(entries)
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

  it('hero page shows only flag images, one per country with an installed track', async () => {
    await act(async () => { w().__apexCareerTab('tracks'); await wait(50) })
    const hero = q('[data-testid="tracks-hero-page"]')
    expect(hero).toBeTruthy()
    const flags = qa('[data-testid="tracks-flag"]')
    expect(flags.map((f) => f.getAttribute('data-country')).sort()).toEqual(['AT', 'AU', 'BE', 'BR', 'CA', 'CZ', 'DE', 'ES', 'FR', 'GB', 'HU', 'IT', 'JP', 'MC', 'MX', 'MY', 'NL', 'PT', 'RO', 'SG', 'US', 'ZA'])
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
    expect(installed).toHaveLength(27)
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
  })
})
