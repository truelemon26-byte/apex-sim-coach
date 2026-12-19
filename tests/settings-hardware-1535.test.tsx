// @vitest-environment jsdom
// v1.5.35: the rig / sim-hardware page ("Garage & Setup") moved into Settings -> Wheel & Hardware.
// Renders the whole app with the same stubbed preload API as routes-render (FIXTURE demo sessions) and checks the
// sidebar, the Settings section, every hardware sub-tab, the legacy garage-route redirect and that nothing dead-ends.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { demoHistory } from '../src/shared/sim/synth'
import { summarise } from '../src/shared/analysis/laps'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../src/shared/types'
import { EMPTY_STATE } from '../src/shared/challenges/engine'
import { migrateCareer } from '../src/shared/career/engine'

vi.mock('../src/renderer/src/lib/voice', () => ({
  currentEngine: () => 'system', onSpeaking: () => () => {}, speak: () => {}, say: () => {}, narrate: () => {}, narrateRoute: () => {}, stopSpeaking: () => {}, installNarration: () => () => {}, NAV: {}
}))

const sessions = demoHistory(new Date('2026-12-09T12:00:00Z'))
const index = sessions.map((s) => summarise(s)).sort((a, b) => b.date.localeCompare(a.date))
const profile = { ...DEFAULT_PROFILE, onboarded: true, name: 'Test Driver', nickname: 'Test', created: '2026-10-01T00:00:00.000Z', sims: ['ac'] }
const settings = { ...DEFAULT_SETTINGS, programmeStart: '2026-10-20T00:00:00.000Z', voice: { ...DEFAULT_SETTINGS.voice, menuNarration: false, coachVoice: false, nudges: false } }
let career = migrateCareer(null)
const off = () => () => {}
const api = {
  settings: { get: async () => settings, set: async (s: unknown) => s },
  sessions: { list: async () => index, get: async (id: string) => sessions.find((s) => s.id === id) ?? null, all: async () => sessions, remove: async () => true, save: async () => true, importIbt: async () => [], removeDemo: async () => true, restoreDemo: async () => true, onChanged: off },
  progress: { get: async () => ({ completedLessons: ['m1w1-lesson'], drillResults: [], goals: [], achievements: [], plan: [] }), set: async () => true, onChanged: off },
  telemetry: { status: async () => [], startDemo: async () => true, stopDemo: async () => true, detected: async () => null, onFrame: off, onLap: off, onCallout: off, onStatus: off, onDetected: off },
  coach: { chat: async () => ({ ok: false }) },
  voice: { status: async () => ({ piper: {}, kokoro: {}, kokoroVoices: [], voices: [], packs: [], packsDir: '' }), install: async () => null, speak: async () => null, clearCache: async () => true, openPacks: async () => '', installKokoro: async () => null, ensurePiper: async () => ({ ok: true }), onProgress: off, onDownload: off },
  profile: { get: async () => profile, set: async (p: unknown) => p },
  tracks: { list: async () => ({ entries: [], reports: [], scannedAt: null }), rescan: async () => ({ entries: [], reports: [], scannedAt: null }), aiLine: async () => null, outline: async () => null, rename: async () => null, pickFolder: async () => null, onChanged: off },
  screenshotMode: false,
  career: { get: async () => career, set: async (c: typeof career) => { career = c; return true }, skins: async () => [], carMedia: async () => ({ skins: [] }), trackMedia: async () => ({}), pickDriverPhoto: async () => null, allowDriverPhoto: async () => null },
  ac: { env: async () => ({ acRoot: null, docs: '', cmExe: null, steamRunning: false, weathers: [], method: 'unavailable', notes: ['test'] }), launch: async () => ({ ok: false, error: 'test' }), cancelWatch: async () => true, onResult: off, onJump: off, claimFreeRoamOrphan: async () => null },
  crewchief: { status: async () => ({ exe: null, configs: [] }), calibrate: async () => ({ ok: false, wrote: [], note: 'test' }) },
  challenges: { get: async () => EMPTY_STATE, set: async () => true },
  wheel: { acPreview: async () => ({ path: '', exists: false, changes: [], running: [] }), acApply: async () => ({ ok: false }) },
  cars: { list: async () => ({ cars: [], reports: [], scannedAt: null }), rescan: async () => ({ cars: [], reports: [], scannedAt: null }), onChanged: off },
  simhub: { test: async () => ({ ok: false, status: 'test' }) },
  t300: { status: async () => ({ detected: false, name: null, fans: 'off' }), setFans: async () => ({ ok: false }) },
  app: { info: async () => ({ version: 'test', platform: 'test', dataDir: '/tmp' }), openData: async () => '' }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('v1.5.35: Wheel & Hardware lives in Settings; one Garage in the app', () => {
  const errors: string[] = []
  let host: HTMLDivElement
  beforeAll(() => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    ;(window as unknown as { apex: unknown }).apex = api
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
    ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } }
    HTMLCanvasElement.prototype.getContext = (() => null) as never
    window.scrollTo = (() => {}) as never
    Element.prototype.scrollIntoView ??= function () {}
    const orig = console.error
    vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { errors.push(a.map(String).join(' ').slice(0, 300)); void orig })
    window.addEventListener('error', (e) => errors.push(`uncaught: ${e.message}`))
    host = document.createElement('div'); document.body.appendChild(host)
  })
  afterAll(() => { MotionGlobalConfig.skipAnimations = false; vi.restoreAllMocks() })

  it('sidebar has no wheel/hardware "Garage" link; Settings -> Wheel & Hardware renders every sub-tab cleanly', async () => {
    const { default: App } = await import('../src/renderer/src/App')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const root = createRoot(host)
    await act(async () => { root.render(<App />) })
    await act(async () => { await wait(300) })
    expect(useApp.getState().ready).toBe(true)

    // 1. Sidebar: no "Garage" item at all (the only Garage is Career -> Garage), Settings still there.
    const navLabels = [...host.querySelectorAll('.nav-item')].map((b) => (b.textContent ?? '').trim())
    expect(navLabels.length).toBeGreaterThan(10)
    expect(navLabels.filter((t) => /garage/i.test(t))).toEqual([])
    expect(navLabels.some((t) => /Settings/.test(t))).toBe(true)
    expect(navLabels.some((t) => /Career Mode/.test(t))).toBe(true)

    // 2. Settings opens on General, with a Wheel & Hardware section tab.
    await act(async () => { useApp.getState().go('settings') })
    await act(async () => { await wait(400) })
    const sections = host.querySelector('[data-testid="settings-sections"]') as HTMLElement
    expect(sections).toBeTruthy()
    expect([...sections.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['General', 'Wheel & Hardware'])
    expect(host.querySelector('[data-testid="settings-career"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="settings-hardware"]')).toBeNull()

    const hwBtn = [...sections.querySelectorAll('button')].find((b) => b.textContent === 'Wheel & Hardware') as HTMLButtonElement
    await act(async () => { hwBtn.click() })
    await act(async () => { await wait(400) })
    const hw = host.querySelector('[data-testid="settings-hardware"]') as HTMLElement
    expect(hw).toBeTruthy()
    expect(host.querySelector('[data-testid="settings-career"]')).toBeNull()
    const subTabs = [...hw.querySelectorAll('.tabs')[0].querySelectorAll('button')]
    expect(subTabs.map((b) => b.textContent)).toEqual(['Sim connections', 'SimHub', 'FOV calculator', 'Wheel & pedals', 'Car setup basics'])
    for (const label of ['Sim connections', 'SimHub', 'FOV calculator', 'Wheel & pedals', 'Car setup basics']) {
      const b = [...(host.querySelector('[data-testid="settings-hardware"] .tabs') as HTMLElement).querySelectorAll('button')].find((x) => x.textContent === label) as HTMLButtonElement
      await act(async () => { b.click() })
      await act(async () => { await wait(450) })
      expect(host.querySelector('[data-testid="error-boundary"]'), label + ': error boundary').toBeNull()
      const len = ((host.querySelector('[data-testid="settings-hardware"]') as HTMLElement).textContent ?? '').trim().length
      expect(len, label + ': content').toBeGreaterThan(200)
    }

    // 3. The retired 'garage' route redirects to Settings -> Wheel & Hardware (no dead end).
    await act(async () => { useApp.getState().go('dashboard') })
    await act(async () => { await wait(200) })
    await act(async () => { useApp.getState().go('garage') })
    await act(async () => { await wait(400) })
    expect(useApp.getState().route).toBe('settings')
    expect(useApp.getState().settingsTab).toBe('hardware')
    expect(host.querySelector('[data-testid="settings-hardware"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="error-boundary"]')).toBeNull()

    // 4. Deep links (Settings SimHub "Setup guide", Dashboard "Sim setup") land on the right sub-tab.
    await act(async () => { useApp.getState().go('settings') })
    await act(async () => { await wait(300) })
    expect(useApp.getState().settingsTab).toBe('general')
    const guide = host.querySelector('[data-narrate="SimHub setup guide"]') as HTMLButtonElement
    expect(guide).toBeTruthy()
    await act(async () => { guide.click() })
    await act(async () => { await wait(400) })
    expect(useApp.getState().route).toBe('settings')
    expect(useApp.getState().hardwareTab).toBe('simhub')
    expect((host.querySelector('[data-testid="settings-hardware"] .tabs .tab.active') as HTMLElement)?.textContent).toBe('SimHub')
    await act(async () => { useApp.getState().openHardware('wheel') })
    await act(async () => { await wait(400) })
    expect((host.querySelector('[data-testid="settings-hardware"] .tabs .tab.active') as HTMLElement)?.textContent).toBe('Wheel & pedals')

    // 5. Sidebar Settings button always opens the General section first.
    const settingsBtn = [...host.querySelectorAll('.nav-item')].find((b) => /Settings/.test(b.textContent ?? '')) as HTMLButtonElement
    await act(async () => { settingsBtn.click() })
    await act(async () => { await wait(300) })
    expect(useApp.getState().settingsTab).toBe('general')
    expect(host.querySelector('[data-testid="settings-career"]')).toBeTruthy()

    await act(async () => { root.unmount() })
    const real = errors.filter((e) => !/Not implemented: (HTMLMediaElement|window\.scrollTo|HTMLCanvasElement)/.test(e))
    expect(real, real.join('\n')).toEqual([])
  }, 60000)

  it('resolves stored/tray routes: legacy garage -> Settings -> Wheel & Hardware; unknown -> dashboard', async () => {
    const { resolveRoute, ROUTE_IDS } = await import('../src/renderer/src/lib/store')
    const { landingFor } = await import('../src/shared/trayMode')
    expect(resolveRoute('garage')).toEqual({ route: 'settings', settingsTab: 'hardware' })
    expect(resolveRoute('career')).toEqual({ route: 'career' })
    expect(resolveRoute('nonsense')).toEqual({ route: 'dashboard' })
    expect(resolveRoute(null)).toEqual({ route: 'dashboard' })
    expect((ROUTE_IDS as readonly string[]).includes('garage')).toBe(false)
    const snap = { route: 'garage', trackKey: null, selectedSessionId: null, careerTab: null, careerSel: null, careerEntered: false, acLaunch: null, gridPlans: {}, cupLaunch: null }
    expect(landingFor(snap as never, 'practice', 'closed-early').route).toBe('settings')
  })

  it('no source links to the retired garage route; Career -> Garage is untouched', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const root = path.resolve(__dirname, '../src')
    const files: string[] = []
    const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(tsx?|mts)$/.test(e.name)) files.push(p) } }
    walk(root)
    const offenders: string[] = []
    for (const f of files) {
      const s = fs.readFileSync(f, 'utf8')
      // Career's own go('garage', uid) is its internal Career -> Garage tab, so career folders are skipped for that check.
      const career = /[\\/]career[\\/]/.test(f)
      if ((!career && /\bgo\(\s*['"]garage['"]/.test(s)) || /\bopenGarage\b/.test(s) || /route:\s*['"]garage['"]/.test(s) || /pages\/Garage['"]/.test(s) || /label:\s*['"]Garage & Setup/.test(s)) offenders.push(path.relative(root, f))
    }
    expect(offenders).toEqual([])
    expect(fs.existsSync(path.join(root, 'renderer/src/pages/Garage.tsx'))).toBe(false)
    expect(fs.existsSync(path.join(root, 'renderer/src/pages/HardwareSetup.tsx'))).toBe(true)
    expect(fs.existsSync(path.join(root, 'renderer/src/pages/career/GarageTab.tsx'))).toBe(true)
  })
})
