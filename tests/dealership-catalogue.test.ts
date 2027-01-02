import { describe, expect, it } from 'vitest'
import { allCareerCars, carBrand, carsForBrand, DEALER_BRANDS, referencedEventCars } from '../src/shared/career'

const catalog = allCareerCars([])

describe('dealership catalogue facts', () => {
  it('every dealership car has a manufacturer, category, download URL and a positive price with a cited source', () => {
    const buyable = catalog.filter((c) => !c.dealerHidden)
    expect(buyable.length).toBeGreaterThan(150)
    for (const car of buyable) {
      expect(car.manufacturer, car.id).toBeTruthy()
      expect(car.category, car.id).toBeTruthy()
      expect(car.downloadUrl, car.id).toMatch(/^https:\/\//)
      expect(car.price, car.id).toBeGreaterThan(0)
      expect(car.priceSourceUrl, car.id).toMatch(/^https:\/\//)
      expect(car.priceUnverified, car.id).toBeFalsy()
      if (car.priceEstimate) expect(car.priceNote, car.id).toMatch(/Estimate/)
      if (car.priceEstimate) expect(car.priceNote, car.id).toMatch(/Arithmetic|comparable|Comparable/)
    }
  })

  it('the Sierra RS500 BTCC source is the OverTake pack, not the mismatched Assetto World page', () => {
    const sierra = catalog.find((c) => c.id === 'rec-touring-ford-sierra-rs500-cosworth-btcc')
    expect(sierra?.downloadUrl).toBe('https://www.overtake.gg/downloads/ford-sierra-cosworth-rs500-pack.24027/')
    expect(sierra?.downloadUrl).not.toMatch(/assettoworld\.com\/car\/ford-sierra-rs500-cosworth-btcc/)
    expect(catalog.every((c) => !/assettoworld\.com\/car\/ford-sierra-rs500-cosworth-btcc/i.test(c.downloadUrl ?? '') && !/assettoworld\.com\/car\/ford-sierra-rs500-cosworth-btcc/i.test(c.modUrl ?? ''))).toBe(true)
  })

  it('a Formula 4 car is priced above £30,000', () => {
    const f4 = catalog.find((c) => c.id === 'rec-formula-tatuus-smp-formula-4')
    expect(f4?.price).toBe(81779)
    expect(f4?.priceBasis).toBe('published-cap')
    expect(f4?.priceSourceUrl).toMatch(/^https:\/\//)
  })

  it('championship prize, starting credits, and the Clubman win purse match the recorded economy figures', async () => {
    const { CHAMPIONSHIP_BASE, EVENT_TIERS, STARTING_CREDITS } = await import('../src/shared/career/catalog')
    expect(CHAMPIONSHIP_BASE).toBe(25000)
    expect(EVENT_TIERS[0].prize[0]).toBe(2000)
    expect(STARTING_CREDITS).toBe(78000)
  })

  it('every car referenced by a tournament, cup, prize, try-out or formula team is in the dealership', () => {
    const ids = new Set(catalog.filter((c) => !c.dealerHidden).map((c) => c.id))
    const missing = referencedEventCars().filter((row) => !ids.has(row.id))
    expect(missing, missing.map((m) => `${m.where} ${m.id} ${m.name}`).join('\n')).toEqual([])
  })

  it('Aston Martin tournament cars sit under the Aston Martin hero, and karts sit under Go Karts', () => {
    const aston = carsForBrand(catalog, 'Aston Martin')
    expect(aston.some((c) => /DB3S/i.test(c.name))).toBe(true)
    expect(aston.some((c) => /AMR25/i.test(c.name))).toBe(true)
    expect(DEALER_BRANDS.some((b) => b.brand === 'Go Karts')).toBe(true)
    expect(catalog.find((c) => c.id === 'road-alfa-giulia-qv')?.eraBand).toBe('2010s')
    expect(catalog.find((c) => c.id === 'road-alfa-gta')?.priceBasis).toBe('auction')
    expect(catalog.find((c) => c.id === 'road-mazda-mx5-na')?.priceTypeLabel).toBe('Auction sale')
    expect(catalog.find((c) => c.id === 'road-toyota-gt86')?.priceTypeLabel).toBe('New list price')
    expect(catalog.filter((c) => !c.dealerHidden).every((c) => Boolean(c.eraBand) && Boolean(c.priceTypeLabel))).toBe(true)
    expect(DEALER_BRANDS.some((b) => b.brand === 'Formula' || b.brand === 'Prototypes' || b.brand === 'Karting')).toBe(false)
    for (const car of catalog.filter((c) => c.series === 'kart' || c.body === 'kart')) expect(carBrand(car)).toBe('Go Karts')
    const subaruRally = catalog.find((c) => /subaru/i.test(c.name) && c.series === 'rally')
    expect(subaruRally && carBrand(subaruRally)).toBe('Subaru')
    const ferrariF1 = catalog.find((c) => c.id === 'f1-ferrari-sf70h' || /SF70H/i.test(c.name))
    expect(ferrariF1 && carBrand(ferrariF1)).toBe('Ferrari')
  })
})
