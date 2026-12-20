// @vitest-environment jsdom
// v1.4.3 audit: renders the WHOLE app (App.tsx) with a stubbed preload API seeded with the app's own demo
// sessions (the same data a fresh install shows), visits every route and every Career tab, and asserts:
//  - no console.error / React warning and no uncaught error,
//  - the error boundary never shows,
//  - the main area is never empty (a real amount of text renders).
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
  app: { info: async () => ({ version: 'test', platform: 'test', dataDir: '/tmp' }), openData: async () => '' }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ROUTES = ['dashboard', 'profile', 'live', 'tracks', 'career', 'challenges', 'legends', 'sessions', 'analysis', 'coach', 'programme', 'tips', 'goals', 'mechanics', 'garage', 'settings'] as const

describe('every route renders without errors and with content', () => {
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

  it('visits all routes and all 14 career tabs', async () => {
    const { default: App } = await import('../src/renderer/src/App')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const root = createRoot(host)
    await act(async () => { root.render(<App />) })
    await act(async () => { await wait(300) })
    expect(useApp.getState().ready).toBe(true)
    const results: Record<string, number> = {}
    for (const r of ROUTES) {
      await act(async () => { useApp.getState().go(r) })
      await act(async () => { await wait(500) })
      const main = host.querySelector('.main') as HTMLElement
      expect(host.querySelector('[data-testid="error-boundary"]'), `${r}: error boundary`).toBeNull()
      results[r] = (main.textContent ?? '').trim().length
      expect(results[r], `${r}: main has content`).toBeGreaterThan(150)
      if (r === 'settings') {
        // 1.5.0-demo: every career option sits in one Settings → Career section, in Liam's order
        const sec = host.querySelector('[data-testid="settings-career"]') as HTMLElement
        expect(sec).toBeTruthy()
        const ids = [...sec.querySelectorAll('[data-career-section]')].map((e) => e.getAttribute('data-career-section'))
        expect(ids.sort()).toEqual(['audio', 'backups', 'balance', 'cup', 'freeroam', 'general', 'grid', 'performance', 'tracks', 'traffic', 'trophies', 'weather'])
        const navs = [...sec.querySelectorAll('[data-testid="career-settings-nav"] button')].map((b) => b.textContent)
        expect(navs).toEqual(['General & saves', 'Backups & transfer', 'Tracks', 'Grid & benchmark', 'Grid balance', 'Clubman Cup', 'Weather & time (Pure)', '2REAL traffic', 'Free roam', 'Trophies', 'Audio', 'Performance'])
        for (const t of ['Career · General & saves', 'Career · Hardcore mode', 'Career · Grid & benchmark', 'Career · Grid balance', 'Career · Clubman Cup', 'Career · Weather & time (Pure)', 'Career · 2REAL', 'Career · Free', 'Career · Trophies', 'Career · Audio', 'Career · Performance']) expect(sec.textContent, t).toContain(t)
        // nothing career-related is left outside the section
        const outside = (main.textContent ?? '').replace(sec.textContent ?? '', '')
        expect(outside).not.toContain('Career ·')
      }
    }
    // career: start, buy a garage and a car through the real engine, then every tab
    const careerMod = await import('../src/renderer/src/lib/career')
    const E = await import('../src/shared/career')
    await act(async () => { useApp.getState().go('career') })
    await act(async () => { await wait(300) })
    const S = careerMod.useCareer
    await act(async () => {
      let st = E.startCareer(S.getState().st)
      st = E.buyGarage(st, E.GARAGES[0].id)
      const car = E.CAREER_CARS.filter((c) => c.tier === 1).sort((a, b) => a.price - b.price)[0]
      st = E.buyCar(st, car)
      S.getState().save(st)
      S.setState({ unlockQueue: [], celebration: null })
    })
    await act(async () => { await wait(300) })
    for (const t of ['hub', 'dealer', 'garage', 'driver', 'licences', 'season', 'weekend', 'freeroam', 'rivals', 'trophies', 'team', 'ledger', 'calendar', 'about']) {
      const btn = host.querySelector(`.career-tab[data-tab="${t}"]`) as HTMLButtonElement
      expect(btn, `career tab ${t}`).toBeTruthy()
      await act(async () => { btn.click() })
      await act(async () => { await wait(450) })
      expect(host.querySelector('[data-testid="error-boundary"]'), `career ${t}: error boundary`).toBeNull()
      const len = (host.querySelector('.main')!.textContent ?? '').trim().length
      results[`career/${t}`] = len
      expect(len, `career ${t}: content`).toBeGreaterThan(600)
      if (t === 'about') {
        const txt = host.querySelector('.main')!.textContent ?? ''
        expect(host.querySelector('[data-testid="app-version"]')?.textContent).toContain('Apex Career Sim Beta 1.0')
        expect(host.querySelector('[data-testid="demo-badge"]')).toBeNull()
        expect(txt).not.toContain('Demo build')
        expect(txt).toContain('Music: Dj Ap3Xxx')
      }
    }
    process.stdout.write(`route text lengths: ${JSON.stringify(results)}\n`)
    await act(async () => { root.unmount() })
    const real = errors.filter((e) => !/Not implemented: (HTMLMediaElement|window\.scrollTo|HTMLCanvasElement)/.test(e))
    expect(real, real.join('\n')).toEqual([])
  }, 120000)
})
