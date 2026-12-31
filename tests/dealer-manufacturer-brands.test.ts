import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { allCareerCars } from '../src/shared/career/mapping'
import { carBrand, carsForBrand, carsWithoutBrand, DEALER_BRANDS, dealerHeroes } from '../src/shared/career/dealerBrands'

describe('dealership grouped by manufacturer', () => {
  const cars = allCareerCars([])

  it('has no category tiles for karting, formula, prototypes, GT or endurance', () => {
    const labels = DEALER_BRANDS.map((b) => `${b.brand} ${b.title}`.toLowerCase())
    for (const banned of ['karting', 'formula', 'prototype', 'le mans', 'endurance', 'touring']) {
      expect(labels.some((label) => label.includes(banned)), banned).toBe(false)
    }
    expect(DEALER_BRANDS.some((b) => b.id === 'brand-kart' || b.id === 'brand-formula' || b.id === 'brand-prototype')).toBe(false)
  })

  it('puts GT, endurance and formula cars under the manufacturer in the car brand data', () => {
    const expectBrand = (name: string, brand: string) => {
      const car = cars.find((c) => c.name === name)
      expect(car, name).toBeTruthy()
      expect(carBrand(car!), name).toBe(brand)
    }
    expectBrand('Porsche 919 Hybrid 2015 / 2016', 'Porsche')
    expectBrand('Porsche 911 GT3 R 2016', 'Porsche')
    expectBrand('Ferrari 499P LMH 2023', 'Ferrari')
    expectBrand('Ferrari 488 GT3', 'Ferrari')
    expectBrand('Mercedes-Benz C9', 'Mercedes-Benz')
    expectBrand('Tatuus FA01', 'Tatuus')
    expectBrand('Dallara F2 2018', 'Dallara')
    expectBrand('Oreca 07 LMP2', 'Oreca')
    expectBrand('Adess Nissan 03 LMP3', 'Adess')
    expectBrand('Lotus 98T', 'Lotus')
    expectBrand('VW Beetle club racer', 'Volkswagen')
    expectBrand('VW Gol classic', 'Volkswagen')
    expectBrand('VW Lupo GTI', 'Volkswagen')
    expectBrand('VW Passat classic', 'Volkswagen')
    expectBrand('Volkswagen Polo GTS (TS Cup)', 'Volkswagen')
    expectBrand('Volkswagen Polo RX', 'Volkswagen')
    expectBrand('Mygale-21 Formule 4 GEN 2', 'Mygale')
    expect(carsForBrand(cars, 'Porsche').some((c) => c.name.includes('919'))).toBe(true)
    expect(dealerHeroes(cars).some((b) => b.brand === 'Dallara')).toBe(true)
    expect(dealerHeroes(cars).some((b) => b.brand === 'Lada')).toBe(true)
    expect(dealerHeroes(cars).some((b) => b.brand === 'Mygale')).toBe(true)
  })

  it('does not guess a manufacturer from the car name', () => {
    expect(carBrand({ name: 'Porsche 919 Hybrid 2015 / 2016' })).toBe(null)
    expect(carBrand({ name: 'Kart 125', brand: 'Tony Kart' })).toBe('Tony Kart')
    expect(carBrand({ name: 'Adess Nissan 03 LMP3', brand: 'Nissan' })).toBe('Nissan')
    expect(carBrand({ name: 'Mygale-21 Formule 4 GEN 2', brand: 'Other' })).toBe(null)
  })

  it('leaves cars with no manufacturer in their brand data unassigned', () => {
    const loose = carsWithoutBrand(cars).map((c) => c.name).sort()
    expect(loose).toEqual([
      '125cc direct-drive kart',
      '125cc shifter kart',
      '250cc Superkart',
      'Kart 125',
      'Kart 125 Shifter',
      'Modular Kart Class 3 - DD2',
      'Race 4-stroke kart',
      'Rental 4-stroke kart',
      'Rental Kart Outdoor',
      'Shifter Kart 125',
      'Skip Barber Formula 2000 (Regional)',
      'Superkart 250cc International'
    ])
  })

  it('the dealership page has no series tabs or category heroes', () => {
    const src = readFileSync(new URL('../src/renderer/src/pages/career/Dealer.tsx', import.meta.url), 'utf8')
    expect(src).toContain('dealer-brand-heroes')
    expect(src).not.toContain('brand-kart')
    expect(src).not.toContain('brand-formula')
    expect(src).not.toContain('brand-prototype')
    expect(src).not.toContain('series-tracks')
  })
})
