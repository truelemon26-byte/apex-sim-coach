// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
vi.mock('electron', () => ({}))
import { allCareerCars, autoLinks, DEALER_BRANDS, emptyCareer, startCareer, fmtCr, findInstalledCar, stockCarClass } from '../src/shared/career'
import { MOD_DOWNLOADS } from '../src/shared/career/modDownloadFolders'
import { DEFAULT_SETTINGS } from '../src/shared/types'

const ID = 'road-aston-vanquish-v12'
const OLD = 'road-aston-vanquish'
const catalog = allCareerCars([]) as any[]
const car = catalog.find((c) => c.id === ID)
const original = catalog.find((c) => c.id === OLD)
const scanned = (...cars: { id: string; name: string; brand?: string; year?: number }[]) =>
  cars.map((c) => ({ ...c, sim: 'ac', source: 'scanned', isMod: true })) as any

describe('2012 Aston Martin Vanquish dealership card', () => {
  it('distinguishes the 2012 car and keeps its id, folder and download', () => {
    expect(car).toMatchObject({
      name: 'Aston Martin Vanquish (2012)', era: '2012', eraBand: '2010s',
      price: 189995, priceBasis: 'list', category: 'super', manufacturer: 'Aston Martin', drivetrain: 'RWD',
      priceSourceUrl: 'https://www.am-online.com/news/2012/6/20/aston-martin-reveals-new-vanquish-supercar/31153/',
      downloadUrl: 'https://www.assettoworld.com/car/aston-martin-vanquish-v12-1',
    })
    expect(car.priceEstimate).toBeFalsy()
    expect(car.dealerHidden).toBeFalsy()
    expect(car.sims).toEqual([{ sim: 'ac', ids: ['ad_am_vanquish_v12'], ownership: 'mod' }])
    expect(MOD_DOWNLOADS[ID]).toMatchObject({ folder: 'ad_am_vanquish_v12', name: 'Aston Martin Vanquish (2012)', brand: 'Aston Martin', year: '2012' })
    expect(stockCarClass(car, null)).toBe(stockCarClass(original, null))
  })

  it('leaves the 2001 Vanquish unchanged', () => {
    expect(original).toMatchObject({ name: 'Aston Martin V12 Vanquish', era: '2001', eraBand: '2000s', price: 180000, priceBasis: 'estimate', drivetrain: 'RWD' })
    expect(MOD_DOWNLOADS[OLD]).toEqual({ folder: 'pb_aston_vanquish_01', name: 'Aston Martin V12 Vanquish', brand: 'Aston Martin', year: '2001' })
    expect(car.price).not.toBe(original.price)
  })

  it('auto-links by folder, original mod name and new display name without mixing up the generations', () => {
    const first = { id: 'pb_aston_vanquish_01', name: 'Aston Martin V12 Vanquish', brand: 'Aston Martin', year: 2001 }
    for (const second of [
      { id: 'ad_am_vanquish_v12', name: 'Aston Martin Vanquish V12', brand: 'Aston Martin', year: 0 },
      { id: 'renamed_vanquish', name: 'Aston Martin Vanquish V12', brand: 'Aston Martin', year: 0 },
      { id: 'renamed_vanquish', name: 'Aston Martin Vanquish V12', brand: 'Aston Martin', year: 2012 },
      { id: 'renamed_vanquish', name: 'Aston Martin Vanquish (2012)', brand: 'Aston Martin', year: 2012 },
    ]) {
      const lib = scanned(first, second)
      const links = autoLinks(catalog, lib, {})
      expect(links[ID]?.carId).toBe(second.id)
      expect(links[OLD]?.carId).toBe(first.id)
      expect(findInstalledCar(car, lib)?.id).toBe(second.id)
    }
    const onlyFirst = scanned(first)
    expect(autoLinks(catalog, onlyFirst, {})[ID]).toBeUndefined()
    expect(findInstalledCar(car, onlyFirst)).toBeUndefined()
    expect(findInstalledCar(car, scanned({ ...first, id: 'renamed_original' }))).toBeUndefined()
    expect(autoLinks([car], scanned({ id: 'renamed_original', name: 'Aston Martin V12 Vanquish' }), {})[ID]).toBeUndefined()
  })

  it('keeps existing links and recognises the old name in a saved mod list', () => {
    const manual = { sim: 'ac' as const, carId: 'manual_vanquish', name: 'Manual', source: 'manual' as const }
    expect(autoLinks(catalog, scanned({ id: 'ad_am_vanquish_v12', name: 'Aston Martin Vanquish V12' }), { [ID]: manual })[ID]).toEqual(manual)
    for (const carName of ['Aston Martin Vanquish V12', 'Aston Martin Vanquish (2012)']) {
      const cars = allCareerCars([{ series: 'supercar', tier: 2, carName }])
      expect(cars.length).toBe(catalog.length)
    }
  })

  it('renders both Vanquish cards with their own names, eras and prices', async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never
    ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } } as never
    const st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
        const request = vi.fn(async () => ({}))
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
      await open('Aston Martin')
      for (const e of [
        { id: OLD, name: 'Aston Martin V12 Vanquish', era: '2000s', price: 180000 },
        { id: ID, name: 'Aston Martin Vanquish (2012)', era: '2010s', price: 189995 },
      ]) {
        const card = host.querySelector<HTMLElement>('[data-testid="series-car"][data-car="' + e.id + '"]')!
        expect(card, e.id).toBeTruthy()
        expect(card.textContent).toContain(e.name)
        expect(card.querySelector('[data-testid="dealer-car-class"]')?.parentElement?.textContent).toContain(' · ' + e.era + ' · RWD')
        expect(card.textContent).not.toContain('Era not stated')
        expect(card.querySelector('[data-testid="dealer-price"]')?.textContent).toBe(fmtCr(e.price))
      }
    } finally {
      await act(async () => { r.unmount() })
      host.remove()
      MotionGlobalConfig.skipAnimations = false
    }
  })
})
