// @vitest-environment jsdom
// v1.4.8 Dashboard: empty state = zeros + "More Driver Data Needed" on every tab; per-sim filtering; simulated data never counts;
// reduced motion shows values instantly.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { generateSession } from '../src/shared/sim/synth'
import { summarise } from '../src/shared/analysis/laps'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, type Session, type SimId } from '../src/shared/types'
import { EMPTY_STATE } from '../src/shared/challenges/engine'
import { SIM_TABS } from '../src/shared/profile/simOverview'

vi.mock('../src/renderer/src/lib/voice', () => ({ currentEngine: () => 'system', onSpeaking: () => () => {}, speak: () => {}, say: () => {}, narrate: () => {}, narrateRoute: () => {}, stopSpeaking: () => {}, installNarration: () => () => {}, NAV: {} }))

const off = () => () => {}
const apex = {
  settings: { get: async () => DEFAULT_SETTINGS, set: async (s: unknown) => s }, sessions: { list: async () => [], get: async () => null, onChanged: off }, progress: { get: async () => ({}), set: async () => true, onChanged: off },
  telemetry: { status: async () => [], detected: async () => null, onFrame: off, onStatus: off, onDetected: off, onCallout: off, onLap: off }, profile: { get: async () => DEFAULT_PROFILE, set: async () => true },
  tracks: { list: async () => ({ entries: [], reports: [], scannedAt: null }), rescan: async () => ({ entries: [], reports: [], scannedAt: null }), onChanged: off },
  cars: { list: async () => ({ cars: [], reports: [], scannedAt: null }), rescan: async () => ({ cars: [], reports: [], scannedAt: null }), onChanged: off },
  ac: { env: async () => ({ acRoot: null, docs: '', cmExe: null, steamRunning: false, weathers: [], method: 'unavailable', notes: ['Assetto Corsa was not found.'] }), launch: async () => ({ ok: false, error: 'no' }), cancelWatch: async () => true, onResult: off },
  challenges: { get: async () => EMPTY_STATE, set: async () => true }, career: { get: async () => null, set: async () => true }, screenshotMode: false, fixtureData: false
}
// FIXTURE sessions built from the app's own simulator, relabelled as real AC / iRacing / demo records for the test
const fx = (id: string, sim: SimId, demo: boolean, daysAgo: number, track = 'brands-indy', laps = 6): Session => ({ ...generateSession({ id, trackId: track, profile: { name: 'T', skill: 0.4, inconsistency: 0.3, seed: id.length * 7 }, laps, date: new Date(Date.now() - daysAgo * 86400000) }), sim, demo })
const acA = fx('fx_ac_1', 'ac', false, 3), acB = fx('fx_ac_2', 'ac', false, 1), ir = fx('fx_ir_1', 'iracing', false, 2, 'monza', 4), demo = fx('fx_demo', 'demo', true, 1, 'brands-indy', 14)

let host: HTMLDivElement, root: Root
let useApp: typeof import('../src/renderer/src/lib/store').useApp
let Dashboard: typeof import('../src/renderer/src/pages/Dashboard').default
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const text = () => host.textContent ?? ''
const q = (id: string) => host.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
async function show(list: Session[], settings = DEFAULT_SETTINGS) {
  await act(async () => {
    useApp.setState({ settings, profile: { ...DEFAULT_PROFILE, onboarded: true, name: 'Test Driver' }, sessions: list.map((s) => summarise(s)).sort((a, b) => b.date.localeCompare(a.date)), sessionCache: Object.fromEntries(list.map((s) => [s.id, s])), progress: { completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] } })
    root.render(<Dashboard />)
  })
  await act(async () => { await wait(50) })
}
const click = async (id: string) => { await act(async () => { q(id)!.click() }); await act(async () => { await wait(80) }) }

beforeAll(async () => {
  ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  MotionGlobalConfig.skipAnimations = true
  ;(window as unknown as { apex: unknown }).apex = apex
  window.matchMedia ??= ((qq: string) => ({ matches: false, media: qq, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
  ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  ;({ useApp } = await import('../src/renderer/src/lib/store'))
  Dashboard = (await import('../src/renderer/src/pages/Dashboard')).default
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
})
afterAll(() => { MotionGlobalConfig.skipAnimations = false })

describe('Dashboard empty state', () => {
  it('All sims with no recorded laps: zeros, dashes, 0% and the exact heading', async () => {
    await show([])
    expect(q('dashboard-panel')!.getAttribute('data-empty')).toBe('1')
    expect(q('dashboard-empty-heading')!.textContent).toBe('More Driver Data Needed')
    expect(q('stat-best-value')!.textContent).toBe('—')
    for (const id of ['stat-rating-value', 'stat-streak-value', 'stat-laps-value']) expect(q(id)!.textContent).toBe('0')
    expect(q('stat-laps-sub')!.textContent).toBe('0 sessions · 0 achievements')
    expect(text()).toContain('0% of the way to pro')
    expect(text()).not.toMatch(/record more laps/i)
    expect(q('best-laps')).toBeNull(); expect(q('score-card')).toBeNull() // no charts, radar or gauges with made-up values
    expect(host.querySelector('svg polygon')).toBeNull()
    expect(q('ac-quick-launch')).not.toBeNull() // a working action: launch AC
  })
  it('every sim tab shows the same heading, zeros and an action when that sim has no laps', async () => {
    await show([])
    expect(host.querySelectorAll('[role=tab]').length).toBe(1 + SIM_TABS.length)
    for (const t of SIM_TABS) {
      await click(`sim-tab-${t.id}`)
      expect(q('dashboard-panel')!.getAttribute('data-tab')).toBe(t.id)
      expect(q('dashboard-empty-heading')!.textContent).toBe('More Driver Data Needed')
      expect(q('stat-laps-value')!.textContent).toBe('0'); expect(q('stat-best-value')!.textContent).toBe('—'); expect(q('stat-rating-value')!.textContent).toBe('0')
      if (t.id === 'ac') expect(q('ac-quick-launch')).not.toBeNull()
      else { expect(q('dashboard-empty-setup')).not.toBeNull(); expect(q('dashboard-empty-setup')!.textContent).toContain(t.label) } // sims without a launcher point to setup
      expect(q('dashboard-empty-live')).not.toBeNull()
    }
    await click('sim-tab-all')
  })
  it('simulated (demo) sessions never count: All sims stays empty', async () => {
    await show([demo])
    expect(q('dashboard-panel')!.getAttribute('data-empty')).toBe('1')
    expect(q('stat-laps-value')!.textContent).toBe('0')
    expect(q('dashboard-empty-heading')).not.toBeNull()
  })
})

describe('Dashboard with recorded sessions', () => {
  it('filters per sim: AC tab = AC only, iRacing tab = iRacing only, ACC (never driven) = empty', async () => {
    await show([acA, acB, ir, demo])
    const laps = (s: Session[]) => s.reduce((a, x) => a + x.laps.length, 0)
    expect(q('dashboard-panel')!.getAttribute('data-empty')).toBe('0')
    expect(q('stat-laps-value')!.textContent).toBe(String(laps([acA, acB, ir]))) // demo's 14 laps excluded
    await click('sim-tab-ac')
    expect(q('dashboard-panel')!.getAttribute('data-empty')).toBe('0')
    expect(q('stat-laps-value')!.textContent).toBe(String(laps([acA, acB])))
    expect(q('stat-laps-sub')!.textContent).toMatch(/^2 sessions · /)
    expect(q('best-laps')).not.toBeNull(); expect(host.querySelector('svg polygon')).not.toBeNull() // radar from real laps
    await click('sim-tab-iracing')
    expect(q('stat-laps-value')!.textContent).toBe(String(laps([ir])))
    await click('sim-tab-acc')
    expect(q('dashboard-panel')!.getAttribute('data-empty')).toBe('1')
    expect(q('stat-laps-value')!.textContent).toBe('0')
    expect(q('dashboard-empty-heading')!.textContent).toBe('More Driver Data Needed')
    await click('sim-tab-all')
    expect(q('sim-tab-ac')!.getAttribute('data-has-data')).toBe('1'); expect(q('sim-tab-acc')!.getAttribute('data-has-data')).toBe('0')
  })
  it('reduced motion: values appear instantly (no count-up) and tabs have no sliding indicator', async () => {
    MotionGlobalConfig.skipAnimations = false // real animation engine: only the Reduce motion path may show the final value at once
    try {
      await act(async () => { useApp.setState({ sessions: [], sessionCache: {} }) })
      await act(async () => {
        useApp.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: true }, sessions: [acA, acB].map((s) => summarise(s)), sessionCache: Object.fromEntries([acA, acB].map((s) => [s.id, s])) })
        root.render(<Dashboard />)
      })
      const total = acA.laps.length + acB.laps.length
      expect(q('stat-laps-value')!.textContent).toBe(String(total)) // straight away, no counting animation
    } finally { MotionGlobalConfig.skipAnimations = true }
    expect(q('sim-tab-all')!.querySelector('span[style*="gradient"], span.tab-bg')).not.toBeNull()
  })
})
