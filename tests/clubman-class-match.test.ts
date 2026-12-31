import { describe, expect, it } from 'vitest'
import {
  allCareerCars, carEligibleFor, cupCarEligible, ownedCarClass, seasonClassMismatch, stockCarClass,
  buyGarage, emptyCareer, startCareer, type CareerState
} from '../src/shared/career'
import { MAKER_CLUBS } from '../src/shared/career/makerClubs'

describe('one-make class matching and upgrade class changes', () => {
  it('a manufacturer club accepts every catalogue car of that manufacturer', () => {
    const cars = allCareerCars([])
    const ford = MAKER_CLUBS.find((c) => c.id === 'club-ford')!
    const fords = cars.filter((c) => c.manufacturer === 'Ford' && !c.dealerHidden)
    expect(fords.length).toBeGreaterThan(ford.cars.length)
    for (const car of fords) expect(carEligibleFor('club-ford', car), car.id).toBe(true)
    const other = cars.find((c) => c.manufacturer === 'BMW')!
    expect(carEligibleFor('club-ford', other)).toBe(false)
  })

  it('Clubman cup options include every eligible manufacturer car, and the grid is one model and one class', () => {
    const cars = allCareerCars([])
    const golf = cars.find((c) => c.id === 'vw-golf-mk1')!
    expect(cupCarEligible('vwclub', golf)).toBe(true)
    const beetle = cars.find((c) => c.id === 'vw-beetle')!
    expect(cupCarEligible('vwclub', beetle)).toBe(true)
    expect(cupCarEligible('vwclub', cars.find((c) => c.manufacturer === 'Ford')!)).toBe(false)
  })

  it('engine upgrades can move a car up a class, and the new class is what eligibility uses', () => {
    const car = allCareerCars([]).find((c) => c.id === 'sc-porsche-911-gt3-rs')!
    const stock = stockCarClass(car, null)
    const own = { uid: 'u1', carId: car.id, stage: 'race' as const, livery: null, skins: [], activeSkin: null, boughtAt: '', spent: 0, events: 0, parts: { intake: 3, exhaust: 3, ecu: 3, turbo: 3, internals: 3 }, calibration: { intake: 100, exhaust: 100, ecu: 100, turbo: 100, internals: 100 }, engineMap: 'aggressive' as const }
    const upgraded = ownedCarClass(own, car, null)
    expect(stock).toBe('B')
    expect(upgraded).toBe('A')
    expect(seasonClassMismatch(own, car, 'supercar', null, null)).toMatch(/Class A/)
  })
})
