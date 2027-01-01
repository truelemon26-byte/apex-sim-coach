import { describe, expect, it } from 'vitest'
import { allCareerCars, carBrand, type CareerCar } from '../src/shared/career'
import { DUPLICATE_DEALER_CARS, STEAM_AC } from '../src/shared/career/catalogueOverlay'

const catalog = allCareerCars([])
const shop = catalog.filter((c) => !c.dealerHidden)
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const url = (s: string) => s.trim().toLowerCase().replace(/^http:\/\//, 'https://').replace(/^https:\/\/www\./, 'https://').replace(/\/+$/, '')

function duplicates(cars: CareerCar[], keys: (c: CareerCar) => string[]): string[] {
  const seen = new Map<string, string[]>()
  for (const c of cars) for (const k of new Set(keys(c))) seen.set(k, [...(seen.get(k) ?? []), c.id])
  return [...seen].filter(([, ids]) => ids.length > 1).map(([k, ids]) => k + ': ' + ids.join(', '))
}

describe('dealership duplicate entries', () => {
  it('has unique car ids', () => {
    expect(duplicates(catalog, (c) => [c.id])).toEqual([])
  })

  it('has unique vehicle names', () => {
    expect(duplicates(shop, (c) => [normalize(c.name)])).toEqual([])
    expect(duplicates(shop, (c) => [normalize(carBrand(c)) + '|' + normalize(c.name) + '|' + c.era])).toEqual([])
    expect(duplicates(shop.filter((c) => c.series === 'kart'), (c) => [normalize(c.name).split(' ').sort().join(' ')])).toEqual([])
    expect(duplicates(shop, (c) => c.sims.filter((s) => s.sim === 'ac' && s.ids[0]).map((s) => s.ids[0].toLowerCase()))).toEqual([])
  })

  it('has unique vehicle download links, apart from the official store page shared by Assetto Corsa stock cars', () => {
    const links = (c: CareerCar) => [c.downloadUrl, c.modUrl, c.rec && !c.rec.stock ? c.rec.url : undefined]
      .filter((u): u is string => Boolean(u)).map(url)
    expect(duplicates(shop, (c) => links(c).filter((u) => u !== url(STEAM_AC)))).toEqual([])
    const invalidSteam = shop.filter((c) => links(c).includes(url(STEAM_AC)) &&
      !c.rec?.stock && !c.sims.some((s) => s.sim === 'ac' && (s.ownership === 'base' || s.ownership === 'dlc')))
    expect(invalidSteam.map((c) => c.id)).toEqual([])
  })

  it('keeps removed duplicate entries resolvable for existing saves', () => {
    for (const [id, kept] of Object.entries(DUPLICATE_DEALER_CARS)) {
      expect(catalog.find((c) => c.id === id), id).toBeTruthy()
      expect(shop.some((c) => c.id === kept), kept).toBe(true)
    }
  })
});
