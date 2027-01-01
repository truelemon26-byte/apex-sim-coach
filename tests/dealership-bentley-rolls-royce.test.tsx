// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
vi.mock('electron', () => ({}))
import { allCareerCars, autoLinks, DEALER_BRANDS, emptyCareer, startCareer, fmtCr, stockCarClass } from '../src/shared/career'
import { carsForBrand } from '../src/shared/career/dealerBrands'
import { MOD_DOWNLOADS } from '../src/shared/career/modDownloadFolders'
import { DEFAULT_SETTINGS } from '../src/shared/types'

type Added = {
  id: string; brand: string; name: string; era: string; eraBand: string; price: number
  priceBasis: string; priceSourceUrl?: string; category: string; drivetrain: string
  folder: string; original: string; slug: string
}
const added: Added[] = [
  {
    "id": "road-bentley-continental-gt3-r-2014",
    "brand": "Bentley",
    "name": "Bentley Continental GT3-R (2014)",
    "era": "2014",
    "eraBand": "2010s",
    "price": 237500,
    "priceBasis": "list",
    "priceSourceUrl": "https://www.evo.co.uk/bentley/continental-gt/14863/bentley-continental-gt3-r-review-price-specs-and-0-60-time",
    "category": "super",
    "drivetrain": "AWD",
    "folder": "jw_bentley_continental_gt3r",
    "original": "Bentley Continental GT3-R '14",
    "slug": "bentley-continental-gt3-r-14"
  },
  {
    "id": "road-bentley-mulliner-bacalar-2021",
    "brand": "Bentley",
    "name": "Bentley Mulliner Bacalar (2021)",
    "era": "2021",
    "eraBand": "2020s",
    "price": 1500000,
    "priceBasis": "list",
    "priceSourceUrl": "https://www.carthrottle.com/news/bentley-bacalar-coachbuilt-roofless-beauty-ps15m-pricetag",
    "category": "hyper",
    "drivetrain": "AWD",
    "folder": "bentley_mulliner_bacalar",
    "original": "Bentley Mulliner Bacalar 2021",
    "slug": "bentley-mulliner-bacalar-2021-3"
  },
  {
    "id": "road-bentley-mulliner-batur-2024",
    "brand": "Bentley",
    "name": "Bentley Mulliner Batur (2024)",
    "era": "2024",
    "eraBand": "2020s",
    "price": 1650000,
    "priceBasis": "list",
    "priceSourceUrl": "https://www.evo.co.uk/bentley/205970/new-bentley-batur-2023-review",
    "category": "hyper",
    "drivetrain": "AWD",
    "folder": "exmods_bentley_batur_24",
    "original": "Bentley Mulliner Batur",
    "slug": "bentley-mulliner-batur"
  },
  {
    "id": "road-bentley-hunaudieres-1999",
    "brand": "Bentley",
    "name": "Bentley Hunaudières Concept (1999)",
    "era": "1999",
    "eraBand": "1990s",
    "price": 900000,
    "priceBasis": "estimate",
    "category": "hyper",
    "drivetrain": "AWD",
    "folder": "exmods_bent_hunaudieres",
    "original": "Bentley Hunaudières",
    "slug": "bentley-hunaudieres"
  },
  {
    "id": "road-bentley-speed-8-2003",
    "brand": "Bentley",
    "name": "Bentley Speed 8 LMP (2003)",
    "era": "2003",
    "eraBand": "2000s",
    "price": 403054,
    "priceBasis": "estimate",
    "category": "endurance",
    "drivetrain": "RWD",
    "folder": "ag_bentley_speed8",
    "original": "Bentley Speed 8 LMP",
    "slug": "bentley-speed-8-lmp"
  },
  {
    "id": "road-rolls-wraith-2014",
    "brand": "Rolls-Royce",
    "name": "Rolls-Royce Wraith (2014)",
    "era": "2014",
    "eraBand": "2010s",
    "price": 235000,
    "priceBasis": "list",
    "priceSourceUrl": "https://www.autocar.co.uk/car-news/new-cars/best-cars-2014-%E2%80%93-rolls-royce-wraith",
    "category": "luxury",
    "drivetrain": "AWD",
    "folder": "gk_rr_wraith",
    "original": "Rolls-Royce Wraith",
    "slug": "rolls-royce-wraith"
  },
  {
    "id": "road-rolls-phantom-2019",
    "brand": "Rolls-Royce",
    "name": "Rolls-Royce Phantom (2019)",
    "era": "2019",
    "eraBand": "2010s",
    "price": 300000,
    "priceBasis": "list",
    "priceSourceUrl": "https://www.autoexpress.co.uk/rolls-royce/101203/2017-rolls-royce-phantom-pictures",
    "category": "luxury",
    "drivetrain": "RWD",
    "folder": "rr_phantom",
    "original": "Rolls-Royce Phantom",
    "slug": "rolls-royce-phantom"
  }
]

const old = [
  { id: 'road-bentley-continental-gt', brand: 'Bentley', name: 'Bentley Continental GT', era: '2003', eraBand: '2000s', price: 110000, folder: 'bentley_continental_gt', original: 'Bentley Continental GT', drivetrain: 'AWD' },
  { id: 'road-rolls-cullinan', brand: 'Rolls-Royce', name: 'Rolls-Royce Cullinan', era: '2019', eraBand: '2010s', price: 250000, folder: 'rr_cullinan', original: 'Rolls-Royce Cullinan', drivetrain: 'AWD' },
]
const catalog = allCareerCars([]) as any[]
const scanned = (id: string, name: string, brand: string, era: string) =>
  ({ id, name, brand, year: Number(era), sim: 'ac', source: 'scanned', isMod: true }) as any

describe('Bentley and Rolls-Royce dealership additions', () => {
  it('lists distinct cars under the right brands and keeps the original two cards', () => {
    for (const brand of ['Bentley', 'Rolls-Royce']) {
      const visible = carsForBrand(catalog.filter((c) => !c.dealerHidden), brand)
      const expected = [...old, ...added].filter((c) => c.brand === brand)
      expect(visible.map((c: any) => c.id).sort()).toEqual(expected.map((c) => c.id).sort())
      expect(new Set(visible.map((c: any) => c.name)).size).toBe(visible.length)
      expect(new Set(visible.map((c: any) => c.price)).size).toBe(visible.length)
    }
    for (const e of old) {
      expect(catalog.find((c) => c.id === e.id)).toMatchObject({ name: e.name, era: e.era, price: e.price, manufacturer: e.brand })
      expect(MOD_DOWNLOADS[e.id]?.folder).toBe(e.folder)
    }
  })

  it.each(added)('shows verified details for $name', (e) => {
    const c = catalog.find((x) => x.id === e.id)
    const url = 'https://www.assettoworld.com/car/' + e.slug
    expect(c).toMatchObject({
      name: e.name, manufacturer: e.brand, era: e.era, eraBand: e.eraBand, price: e.price,
      priceBasis: e.priceBasis, category: e.category, drivetrain: e.drivetrain, downloadUrl: url, modUrl: url,
    })
    expect(c.dealerHidden).toBeFalsy()
    expect(Boolean(c.priceEstimate)).toBe(e.priceBasis === 'estimate')
    if (e.priceSourceUrl) expect(c.priceSourceUrl).toBe(e.priceSourceUrl)
    expect(c.sims).toEqual([{ sim: 'ac', ids: [e.folder], ownership: 'mod' }])
    expect(MOD_DOWNLOADS[e.id]).toEqual({ folder: e.folder, name: e.name, brand: e.brand, year: e.era, linkName: e.original })
    const others = catalog.filter((x) => x.id !== e.id)
    expect(others.filter((x) => x.name.toLowerCase() === e.name.toLowerCase() || x.downloadUrl === url ||
      MOD_DOWNLOADS[x.id]?.folder.toLowerCase() === e.folder.toLowerCase() ||
      x.sims.some((s: any) => s.sim === 'ac' && s.ids.includes(e.folder))).map((x) => x.id)).toEqual([])
  })

  it('treats the Speed 8 as a race prototype and the GT3-R as a road car', () => {
    const speed = catalog.find((c) => c.id === 'road-bentley-speed-8-2003')
    expect(speed.body).toBe('proto')
    expect(stockCarClass(speed, null as any)).toBe('Pro')
    const road = catalog.find((c) => c.id === 'road-bentley-continental-gt3-r-2014')
    expect(stockCarClass(road, null as any)).not.toBe('Pro')
  })

  it('links each installed mod to its own card by folder and by original name', () => {
    const all = [...old, ...added]
    for (const renamed of [false, true]) {
      const lib = all.map((e) => scanned(renamed ? 'renamed_' + e.folder : e.folder, e.original, e.brand, MOD_DOWNLOADS[e.id].year))
      const links = autoLinks(catalog, lib, {})
      for (const e of all) {
        expect(links[e.id]?.carId, e.id + (renamed ? ' renamed' : ' folder')).toBe(renamed ? 'renamed_' + e.folder : e.folder)
        const claimants = Object.keys(links).filter((id) => links[id]?.carId === (renamed ? 'renamed_' + e.folder : e.folder))
        expect(claimants, e.id).toEqual([e.id])
      }
    }
  })

  it('renders every added card on its brand page with its decade, drivetrain and price', async () => {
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
      const back = get('dealer-back')
        if (back) {
          await act(async () => { back.click() })
          await settle()
        }
        const brand = DEALER_BRANDS.find((b) => b.brand === name)!
      await act(async () => { get('dealer-brand-' + brand.id)!.click() })
      await settle()
    }
    try {
      await act(async () => { r.render(createElement(Dealer)) })
      await settle()
      for (const brand of ['Bentley', 'Rolls-Royce']) {
        await open(brand)
        for (const e of [...old, ...added].filter((x) => x.brand === brand)) {
          const card = host.querySelector<HTMLElement>('[data-testid="series-car"][data-car="' + e.id + '"]')!
          expect(card, e.id).toBeTruthy()
          expect(card.textContent).toContain(e.name)
          expect(card.querySelector('[data-testid="dealer-car-class"]')?.parentElement?.textContent).toContain(' · ' + e.eraBand + ' · ' + e.drivetrain)
          expect(card.textContent).not.toContain('Era not stated')
          expect(card.querySelector('[data-testid="dealer-price"]')?.textContent).toBe(fmtCr(e.price))
        }
        const expected = [...old, ...added].filter((x) => x.brand === brand).map((x) => x.id).sort()
        expect([...host.querySelectorAll<HTMLElement>('[data-testid="series-car"]')].map((x) => x.dataset.car).sort()).toEqual(expected)
      }
    } finally {
      await act(async () => { r.unmount() })
      host.remove()
      MotionGlobalConfig.skipAnimations = false
    }
  })
})
