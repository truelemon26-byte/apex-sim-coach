import { describe, expect, it } from 'vitest'
import { allCareerCars, autoLinks } from '../src/shared/career'
import { DEALER_MODEL_REPLACEMENTS } from '../src/shared/career/catalogueOverlay'
import { MOD_DOWNLOADS } from '../src/shared/career/modDownloadFolders'
import { DUPLICATE_DEALER_CARS } from '../src/shared/career/catalogueOverlay'

const catalog = allCareerCars([]) as any[]
const byId = (id: string) => catalog.find((c) => c.id === id)
const scanned = (id: string, name: string, brand?: string, year?: number) => [{ id, name, brand, year, sim: 'ac', source: 'scanned', isMod: true }] as any

describe('dealership model replacements', () => {
  it('sells the Polo GTI 2014 on the old Polo GTS card, keeping the id, and no other card sells it', () => {
    const polo = byId('hh-polo-gts')
    expect(polo.name).toBe('Volkswagen Polo GTI 2014')
    expect(polo.era).toBe('2014')
    expect(polo.eraBand).toBe('2010s')
    expect(polo.downloadUrl).toBe('https://www.assettoworld.com/car/volkswagen-polo-gti-2014')
    expect(polo.dealerHidden).toBeUndefined()
    expect(catalog.filter((c) => c.id !== 'hh-polo-gts' && (/polo gti 2014/i.test(c.name) || /volkswagen-polo-gti-2014$/.test(c.downloadUrl ?? ''))).map((c) => c.id)).toEqual([])
  })

  it('replaces cards with no genuine page with a different verified car, without duplicating any id or name', () => {
    expect(Object.keys(DEALER_MODEL_REPLACEMENTS).sort()).toEqual(['hh-polo-gts', 'hh-s-scirocco-gts', 'offroad-jeep-wrangler-trail', 'vw-lupo'])
    for (const [id, r] of Object.entries(DEALER_MODEL_REPLACEMENTS)) {
      const c = byId(id)
      expect(c.name).toBe(r.name)
      expect(c.downloadUrl).toBe(r.downloadUrl)
      expect(c.dealerHidden).toBeUndefined()
      const sameName = catalog.filter((o) => o.id !== id && o.name.toLowerCase() === r.name.toLowerCase())
      expect(sameName.map((o) => o.id)).toEqual([])
      const sameLink = catalog.filter((o) => o.id !== id && !DUPLICATE_DEALER_CARS[o.id] && (o.downloadUrl ?? '').toLowerCase() === r.downloadUrl.toLowerCase())
      expect(sameLink.map((o) => o.id)).toEqual([])
    }
    expect(byId('hh-s-scirocco-gts').specs.bhp).toBe(245)
    expect(byId('hh-s-a45-amg-awd').downloadUrl).toBe('https://www.assettoworld.com/car/mercedes-benz-a45-amg-w176')
    expect(byId('hh-s-a45-amg-awd').name).toBe('Mercedes-Benz A45 AMG AWD')
  })
})

describe('dealership auto-link after install', () => {
  it('links the Polo card when the Polo GTI 2014 mod (vw_polo_gti_2014) is installed', () => {
    const links = autoLinks(catalog, scanned('vw_polo_gti_2014', 'Volkswagen Polo GTI 2014', 'Volkswagen', 2014), {}) as any
    expect(links['hh-polo-gts']?.carId).toBe('vw_polo_gti_2014')
  })

  it('links the Polo card by ui_car name when the folder was renamed', () => {
    const links = autoLinks(catalog, scanned('my_polo', 'Volkswagen Polo GTI 2014', 'Volkswagen', 2014), {}) as any
    expect(links['hh-polo-gts']?.carId).toBe('my_polo')
  })

  it('does not link the Polo card to a different Polo', () => {
    const links = autoLinks(catalog, scanned('polo6n', 'Volkswagen Polo 6N', 'Volkswagen', 1995), {}) as any
    expect(links['hh-polo-gts']).toBeUndefined()
  })

  it('links every visible mod card to the mod its download page installs', () => {
    const misses: string[] = []
    for (const c of catalog.filter((x) => !x.dealerHidden)) {
      const dl = MOD_DOWNLOADS[c.id]
      if (!dl) continue
      const links = autoLinks(catalog, scanned(dl.folder, dl.name, dl.brand, dl.year ? Number(dl.year) : undefined), {}) as any
      if (links[c.id]?.carId?.toLowerCase() !== dl.folder.toLowerCase()) misses.push(c.id)
    }
    expect(misses).toEqual([])
    expect(catalog.filter((c) => !c.dealerHidden && MOD_DOWNLOADS[c.id]).length).toBeGreaterThan(290)
  })

  it('keeps manual links', () => {
    const links = autoLinks(catalog, scanned('vw_polo_gti_2014', 'Volkswagen Polo GTI 2014'), { 'hh-polo-gts': { sim: 'ac', carId: 'other', name: 'Other', source: 'manual' } }) as any
    expect(links['hh-polo-gts'].carId).toBe('other')
  })
})
