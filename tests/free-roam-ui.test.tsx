// @vitest-environment jsdom
// v1.5.3 Free Roam screen: empty states say what to do next and give a button; with an owned car and the open map it lists
// the map with its credit and reason, previews the traffic plan, and launches the right race.ini spec. FIXTURE career.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import nevada from './fixtures/horizon-life-nevada.json'
import { parseTrackLength } from '../src/shared/tracklib/length'
import { trackKey } from '../src/shared/tracklib/library'
import { buyCar, buyGarage, careerCarById, emptyCareer, startCareer } from '../src/shared/career'
import { DEFAULT_SETTINGS } from '../src/shared/types'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('../src/renderer/src/lib/voice', () => ({ currentEngine: () => 'system', onSpeaking: () => () => {}, speak: () => {}, say: () => {}, narrate: () => {}, narrateRoute: () => {}, stopSpeaking: () => {}, installNarration: () => () => {}, NAV: {} }))

const entry = (lay: string) => {
  const l = nevada.layouts.find((x) => x.layout === lay)!
  return { key: trackKey('ac', nevada.folder, lay), sim: 'ac', name: l.ui_track.name, folder: nevada.folder, layout: lay, source: 'mod', isMod: true, author: l.ui_track.author, lengthM: parseTrackLength(l.ui_track.length).m, country: l.ui_track.country,
    description: l.ui_track.description, tags: l.ui_track.tags, pitboxes: parseInt(l.ui_track.pitboxes, 10), trafficRoute: true, hrlLods: false, routeMarkers: { start: false, timing: false, ab: false, hotlap: false, pits: l.pitNodesInKn5, complete: true }, aliases: [] }
}
const launch = vi.fn(async () => ({ ok: true, method: 'cm', twoReal: true }))
const carMedia = vi.fn(async (_id?: string, _skin?: string | null) => ({ skins: [] as { id: string; preview: string }[], preview: 'C:/ac/content/cars/abarth500/skins/red/preview.jpg' }))
const READY = { installed: true, version: '2.2.1', modeInstalled: true, csp: { present: true, build: 3465 }, trackTraffic: true }

describe('Free Roam screen', () => {
  beforeAll(() => {
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
    ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } }
    let savedCareer: unknown = emptyCareer()
    ;(window as unknown as { apex: unknown }).apex = {
      career: { get: async () => savedCareer, set: async (s: unknown) => { savedCareer = s; return true }, skins: async () => [], carMedia, trackMedia: async () => ({}), slots: { autosave: async () => null } },
      ac: { env: async () => ({ acRoot: 'C:\\ac', docs: 'C:\\docs', cmExe: 'cm.exe', steamRunning: true, weathers: ['3_clear', '5_light_clouds'], method: 'cm', notes: [] }), launch, twoRealStatus: async () => READY, hrlApp: async () => ({ installed: false, version: null, id: 'HRL_Lods_Protect_V2' }), onResult: () => () => {} },
      tracks: { onChanged: () => () => {} }, cars: { onChanged: () => () => {} }
    }
  })
  afterAll(() => { MotionGlobalConfig.skipAnimations = false })

  it('no car: explains and offers the Dealership; no map: explains and offers the installer; then launches', async () => {
    const { FreeRoam } = await import('../src/renderer/src/pages/career/FreeRoam')
    const { Ctx } = await import('../src/renderer/src/pages/career/ctx')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const went: string[] = []
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    const mount = async () => { await act(async () => { root.render(<Ctx.Provider value={{ ask: () => {}, go: (t) => { went.push(t) }, sel: null }}><FreeRoam /></Ctx.Provider>) }); await act(async () => { await new Promise((r) => setTimeout(r, 60)) }) }
    useApp.setState({ settings: { ...DEFAULT_SETTINGS }, library: { entries: [], reports: [], scannedAt: null } })
    useCareer.setState({ st: startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), loaded: true })
    await mount()
    expect(host.querySelector('[data-testid="fr-empty"]')!.textContent).toMatch(/Dealership/)
    await act(async () => { (host.querySelector('[data-testid="fr-empty"] button') as HTMLButtonElement).click() })
    expect(went).toEqual(['dealer'])

    let st = buyCar(buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup'), careerCarById('hh-abarth500')!)
    st = { ...st, links: { 'hh-abarth500': { carId: 'abarth500', sim: 'ac' } as never }, gridSize: { teams: 6, drivers: 12, clubman: 12, source: 'manual', at: 'x', maxAi: 30 } }
    useCareer.setState({ st })
    await mount()
    expect(host.querySelector('[data-testid="fr-empty"]')!.textContent).toMatch(/No open maps installed yet/)
    await act(async () => { (host.querySelector('[data-testid="fr-empty"] button') as HTMLButtonElement).click() })
    expect(went).toEqual(['dealer', 'season'])

    useApp.setState({ library: { entries: [entry('north_nevada'), entry('south_nevada')] as never, reports: [], scannedAt: null } })
    await mount()
    expect(host.querySelectorAll('[data-testid="fr-map"]').length).toBe(1) // one map (Nevada Roads)…
    expect(host.querySelectorAll('[data-testid="fr-layout"]').length).toBe(2) // …with two layouts to start from
    expect(host.querySelectorAll('[data-testid="fr-car"]').length).toBe(0)
    expect(host.querySelector('[data-testid="fr-car-hero"] [data-testid="car-photo"] img')).toBeTruthy()
    // Dealership picture: the linked AC car, not the upgrade-stage folder and not the active skin
    expect(carMedia).toHaveBeenCalledWith('abarth500', undefined)
    const text = host.textContent ?? ''
    expect(text).toContain('Open map · no race route')
    expect(host.querySelector('[data-testid="fr-verdict"]')!.textContent).toMatch(/No AI line, no start grid, no timing line/)
    expect(host.querySelector('[data-testid="fr-credit"]')!.textContent).toMatch(/Horizon Life.*patreon\.com\/Horizon_Life/s)
    expect(host.querySelector('[data-testid="fr-hrl"]')!.textContent).toMatch(/doesn’t need the app/)
    expect(host.querySelector('[data-testid="fr-traffic-plan"]')!.textContent).toMatch(/\d+ traffic cars on the road/)
    const btn = host.querySelector('[data-testid="fr-launch"]') as HTMLButtonElement
    expect(btn.disabled).toBe(false)
    await act(async () => { btn.click() })
    await act(async () => { await new Promise((r) => setTimeout(r, 60)) })
    expect(launch).toHaveBeenCalledTimes(1)
    const spec = (launch.mock.calls[0] as unknown as [Record<string, any>])[0]
    expect(spec).toMatchObject({ session: 'freeroam', grid: [], car: { model: 'abarth500' }, track: { folder: nevada.folder }, tag: { kind: 'freeroam' } })
    expect(spec.twoReal.active).toBe(true)
    expect(useCareer.getState().acLaunch?.freeroam?.mapKey).toBe(spec.track.layout ? trackKey('ac', nevada.folder, spec.track.layout) : '')
    expect(useCareer.getState().st.freeRoam?.last?.traffic).toBe('light')
    await act(async () => { root.unmount() })
  }, 30000)

  it('a race-stage car with a chosen skin still uses the Dealership picture (street car, no skin)', async () => {
    const { FreeRoam } = await import('../src/renderer/src/pages/career/FreeRoam')
    const { Ctx } = await import('../src/renderer/src/pages/career/ctx')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const { acIdFor } = await import('../src/renderer/src/components/career/media')
    carMedia.mockClear()
    let st = buyCar(buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup'), careerCarById('rally-595')!)
    st = { ...st, cars: st.cars.map((c) => ({ ...c, stage: 'race' as const, activeSkin: 'black' })), links: {} }
    const car = careerCarById('rally-595')!
    expect(acIdFor(car, undefined, 'race')).toBe('ks_abarth_595ss_s2')
    expect(acIdFor(car)).toBe('ks_abarth_595ss')
    useApp.setState({ settings: { ...DEFAULT_SETTINGS }, library: { entries: [entry('north_nevada')] as never, reports: [], scannedAt: null } })
    useCareer.setState({ st, loaded: true, acLaunch: null })
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(<Ctx.Provider value={{ ask: () => {}, go: () => {}, sel: null }}><FreeRoam /></Ctx.Provider>) })
    await act(async () => { await new Promise((r) => setTimeout(r, 60)) })
    expect(carMedia).toHaveBeenCalledWith('ks_abarth_595ss', undefined)
    expect(carMedia.mock.calls.some((c) => c[0] === 'ks_abarth_595ss_s2' || c[1] === 'black')).toBe(false)
    await act(async () => { root.unmount() })
  })
})
