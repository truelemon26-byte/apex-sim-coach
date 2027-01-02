// @vitest-environment jsdom
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
vi.mock('electron', () => ({}))
import { allCareerCars, DEALER_BRANDS, emptyCareer, startCareer, fmtCr } from '../src/shared/career'
import { factsFor } from '../src/shared/career/catalogueOverlay'
import { SPECIAL_SERIES_DEALER_CARS } from '../src/shared/career/specialSeriesCars'
import { carSalesBlurb } from '../src/shared/career/carSalesBlurbs'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import { carMedia } from '../src/main/cars/media'

const expected = [
  { id: 'offroad-gmc-sierra', folder: 'mtn_sierra_12', price: 48785, dt: 'RWD', chip: 'RWD', skin: 'black', facts: ['rear-wheel drive', '340 whp', '317 Nm', 'Street tyres 0.250 m wide'] },
  { id: 'offroad-gmc-sierra-4x4', folder: 'mtn_sierra_12_4x4', price: 48785, dt: 'AWD', chip: '4x4 · AWD', skin: 'red', facts: ['all-wheel drive', '30% of the torque to the front', '340 whp', '317 Nm'] },
  { id: 'offroad-gmc-sierra-balloon', folder: 'mtn_sierra_12_balloon', price: 48785, dt: 'RWD', chip: 'RWD · Balloon tyres', skin: 'skyblue', facts: ['rear-wheel drive', '410 whp', '347 Nm', '0.19 m wide', '0.44 m radius'] },
]

describe('GMC Sierra 2012 dealership variants', () => {
  const root = mkdtempSync(join(tmpdir(), 'apex-sierra-'))
  afterAll(() => rmSync(root, { recursive: true, force: true }))
  const scanned = expected.map((e) => {
    const dir = join(root, e.folder)
    const skins = ['black', 'dark_silver', 'red', 'silver', 'white', ...(e.skin === 'skyblue' ? ['skyblue'] : [])]
    for (const s of skins) { mkdirSync(join(dir, 'skins', s), { recursive: true }); writeFileSync(join(dir, 'skins', s, 'preview.jpg'), e.folder + s) }
    return { key: 'ac:car:' + e.folder, sim: 'ac' as const, id: e.folder, name: e.folder, class: 'road' as const, source: 'scanned' as const, path: dir }
  })
  const catalog = allCareerCars([])

  it('restores the original prices for these three cars only and keeps other offroad estimates', () => {
    for (const e of expected) {
      const car = catalog.find((c) => c.id === e.id)!
      const original = SPECIAL_SERIES_DEALER_CARS.find((c) => c.id === e.id)!
      expect(car.dealerHidden).toBeFalsy()
      expect(car.price).toBe(e.price)
      expect(original.price).toBeGreaterThan(0)
      expect(car.priceEstimate).toBe(true)
      expect(car.priceNote).toContain('Arithmetic:')
      expect(car.drivetrain).toBe(e.dt)
    }
    for (const c of catalog) if (c.category === 'offroad' && c.priceBasis === 'estimate' && c.priceNote === 'Estimate: no published list or sale price was verified for this exact vehicle.') expect(c.price, c.id).toBe(35000)
    for (const id of ['offroad-ford-f450-4x4', 'offroad-ford-f450-4x2', 'offroad-nissan-patrol']) {
      const c = catalog.find((x) => x.id === id)!
      expect(factsFor(c).price).toBe(48785)
      expect(factsFor(c).priceNote).toContain('Arithmetic:')
    }
  })

  it('gives each variant its own factual description', () => {
    const texts = expected.map((e) => carSalesBlurb(e.id)!)
    expect(new Set(texts).size).toBe(3)
    expected.forEach((e, i) => {
      expect(texts[i].length).toBeGreaterThanOrEqual(60)
      expect(texts[i].length).toBeLessThanOrEqual(400)
      for (const f of e.facts) expect(texts[i]).toContain(f)
    })
  })

  it('renders distinct prices, drivetrain chips, previews and descriptions on the GMC and Ford dealer cards', async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never
    ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } } as never
    const st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    for (const e of expected) st.links[e.id] = { sim: 'ac', carId: e.folder, name: e.folder }
    const request = vi.fn((id: string, skin?: string | null) => carMedia(id, scanned, skin))
    ;(window as unknown as { apex: unknown }).apex = {
      career: { get: async () => st, set: async () => true, skins: async () => [], carMedia: request, carBio: async () => ({ tags: [], specs: {}, torqueCurve: [], powerCurve: [] }), trackMedia: async () => ({}) },
      cars: { onChanged: () => () => {} }, tracks: { onChanged: () => () => {} }
    }
    const { Dealer } = await import('../src/renderer/src/pages/career/Dealer')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { useApp } = await import('../src/renderer/src/lib/store')
    useApp.setState({ settings: { ...DEFAULT_SETTINGS }, carLibrary: { cars: [], reports: [], scannedAt: null } as never })
    useCareer.setState({ st, loaded: true })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const r = createRoot(host)
    const get = (id: string) => host.querySelector<HTMLElement>('[data-testid="' + id + '"]')
    const settle = async () => { await act(async () => { await new Promise((res) => setTimeout(res, 120)) }) }
    const open = async (name: string) => {
      const brand = DEALER_BRANDS.find((b) => b.brand === name)!
      await act(async () => { get('dealer-brand-' + brand.id)!.click() })
      await settle()
    }
    try {
      await act(async () => { r.render(createElement(Dealer)) })
      await settle()
      await open('GMC')
      const previews = new Set<string>()
      for (const e of expected) {
        const card = host.querySelector<HTMLElement>('[data-testid="series-car"][data-car="' + e.id + '"]')!
        expect(card, e.id).toBeTruthy()
        expect(card.querySelector('[data-testid="dealer-price"]')?.textContent).toBe(fmtCr(e.price))
        expect(card.querySelector('[data-testid="dealer-drivetrain"]')?.textContent).toBe(e.chip)
        expect(card.querySelector('[data-testid="dealer-car-class"]')?.parentElement?.textContent).toContain(' · ' + e.dt)
        expect(card.querySelector('[data-testid="car-bio-desc"]')?.textContent).toBe(carSalesBlurb(e.id))
        expect(request).toHaveBeenCalledWith(e.folder, e.skin)
        const src = decodeURIComponent(card.querySelector('[data-testid="car-photo"] img')?.getAttribute('src') ?? '')
        expect(src).toContain(join(root, e.folder, 'skins', e.skin, 'preview.jpg'))
        previews.add(src)
        expect((await carMedia(e.folder, scanned)).preview).toBe(join(root, e.folder, 'skins', 'black', 'preview.jpg'))
      }
      expect(previews.size).toBe(3)
      await act(async () => { get('dealer-back')!.click() })
      await settle()
      await open('Ford')
      const ford = host.querySelectorAll('[data-testid="series-car"]')
      expect(ford.length).toBeGreaterThan(0)
      expect(host.querySelectorAll('[data-testid="dealer-drivetrain"]').length).toBe(0)
    } finally {
      await act(async () => { r.unmount() })
      host.remove()
      MotionGlobalConfig.skipAnimations = false
    }
  })
})
