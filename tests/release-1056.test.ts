import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allCareerCars, buyCar, buyGarage, carsForBrand, DEALER_BRANDS, emptyCareer, findInstalledCar, newSeason, plannerNextRound, simulateCalendar, startCareer, STOCK_TRACKS, syncCalendar, tx, calendarDate } from '../src/shared/career'
const brandHero = readFileSync(join(__dirname, '../src/renderer/src/components/career/BrandHero.tsx'), 'utf8')

const text = readFileSync(join(__dirname, 'fixtures/ac_inventory.txt'), 'utf8')
const cars: { id: string; name: string; sim: string; year?: number }[] = []
let section = ''
for (const line of text.split(/\r?\n/)) {
  if (line === 'CARS' || line === 'TRACKS') { section = line; continue }
  if (!line.includes('|') || section !== 'CARS') continue
  const [id, ...rest] = line.split('|').map((s) => s.trim())
  cars.push({ id, name: rest[0] ?? '', sim: 'ac' })
}

describe('1.0.56 dealership, matching and planner', () => {
  it('every brand hero has a car, and every brand has a logo', () => {
    const catalog = allCareerCars([]).filter((c) => !c.dealerHidden)
    for (const brand of DEALER_BRANDS) {
      expect(carsForBrand(catalog, brand.brand).length, brand.brand).toBeGreaterThan(0)
      expect(brandHero, brand.id).toContain(`'${brand.id}'`)
    }
    expect(brandHero).toContain('../../assets/logos/motorsport-uk.png')
    expect(brandHero).toContain('../../assets/logos/fia-karting.svg')
    expect(carsForBrand(catalog, 'Lola').some((c) => c.id === 'vin-lola-t70-mk2')).toBe(true)
    expect(catalog.find((c) => c.id === 'vin-lola-t70-mk2')?.manufacturer).toBe('Lola')
  })

  it('Fangio Cup classics do not resolve to modern cars in the inventory fixture', () => {
    const catalog = allCareerCars([])
    const want = (id: string) => catalog.find((c) => c.id === id)!
    expect(findInstalledCar(want('vin-mercedes-w196'), cars)).toBeUndefined()
    expect(findInstalledCar(want('vin-merc-300sl'), cars)).toBeUndefined()
    expect(findInstalledCar(want('vin-aston-db3s'), cars)).toBeUndefined()
    expect(findInstalledCar(want('vin-aston-dbr1'), cars)).toBeUndefined()
    expect(findInstalledCar(want('vin-chevy-corvette-c1'), cars)).toBeUndefined()
    expect(findInstalledCar(want('vin-jaguar-dtype'), cars)).toBeUndefined()
    expect(findInstalledCar(want('vin-maserati-250f'), cars)?.id).toMatch(/250f/)
    expect(cars.some((c) => c.id === 'fazxgey_mercedes_g63_4x4')).toBe(true)
    expect(cars.some((c) => c.id === 'ks_corvette_c7r')).toBe(true)
  })

  it('a modern car with a known year cannot satisfy a 1950s catalogue entry', () => {
    const w196 = allCareerCars([]).find((c) => c.id === 'vin-mercedes-w196')!
    expect(findInstalledCar(w196, [{ id: 'merc_w196', name: 'Mercedes-Benz W196', year: 2018 }])).toBeUndefined()
    expect(findInstalledCar(w196, [{ id: 'merc_w196', name: 'Mercedes-Benz W196', year: 1955 }])?.id).toBe('merc_w196')
  })

  it('the Cortina Lotus Mk2 is a road car at its auction price, and the dealership hides price labels', () => {
    const cortina = allCareerCars([]).find((c) => c.id === 'vin-ford-cortina-lotus')!
    expect(cortina.category).toBe('road')
    expect(cortina.price).toBe(26333)
    expect(cortina.price).not.toBe(236000)
    expect(cortina.priceBasis).toBe('auction')
    expect(cortina.priceSourceUrl).toMatch(/^https:\/\//)
    const dealer = readFileSync(join(__dirname, '../src/renderer/src/pages/career/Dealer.tsx'), 'utf8')
    expect(dealer).not.toContain('priceTypeLabel')
    expect(dealer).not.toContain('priceNote')
    expect(dealer).toContain('dealer-actions')
    expect(dealer).toContain('View in dealership')
    expect(dealer).toContain('Link car')
  })

  it('road cars that used to inherit the BTCC estimate are no longer priced at 236000', () => {
    const catalog = allCareerCars([])
    for (const id of ['vin-jaguar-xk120', 'vin-bmw-507', 'vin-mini-cooper-s-66', 'vin-chevy-camaro-69-z28', 'vin-merc-300sel-63', 'vin-mazda-rx7-fc3s', 'vin-opel-astra-gsi', 'rec-touring-alfa-romeo-155-ti-v6-1993']) {
      const car = catalog.find((c) => c.id === id)!
      expect(car.price, id).not.toBe(236000)
      expect(['road', 'luxury', 'super', 'hyper'], id).toContain(car.category)
    }
    expect(catalog.find((c) => c.id === 'rec-touring-ford-mondeo-btcc')?.category).toBe('btcc')
  })
})

describe('planner date stays with the next race', () => {
  it('after simulate to next race, date, next round and race-weekend target agree', () => {
    let st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false })
    st = buyGarage(st, 'lockup')
    const car = allCareerCars([]).find((c) => c.tier === 1 && !c.dealerHidden && !c.priceUnverified)!
    st = buyCar(tx(st, 200000, 'bonus', 'test'), car)
    const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club').slice(0, 8)
    st = newSeason(st, { series: car.series, car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-01-10T10:00:00Z', seed: 'planner-1056' })
    st = syncCalendar(st, '2027-01-04')
    const before = plannerNextRound(st)!
    const sim = simulateCalendar(st, { kind: 'nextRace' }, { today: '2027-01-04' })
    st = syncCalendar(sim.state, '2027-01-04')
    const next = plannerNextRound(st)!
    expect(next.id).toBe(before.id)
    expect(calendarDate(st)).toBe(next.date.slice(0, 10))
    expect(sim.report.stoppedOn?.roundId).toBe(next.id)
    expect(sim.report.to).toBe(calendarDate(st))
    const drifted = syncCalendar({ ...st, calendar: { ...st.calendar!, date: '2027-12-26', reports: [{ id: 'old', mode: 'nextRace', from: '2027-01-16', to: '2027-01-18', days: 2, reason: 'race', stoppedOn: null, arrived: [], message: 'stale' }] } }, '2027-01-04')
    expect(calendarDate(drifted)).toBe(next.date.slice(0, 10))
    expect(plannerNextRound(drifted)?.id).toBe(next.id)
    expect(drifted.calendar?.reports.some((r) => r.message === 'stale')).toBe(false)
  })
})
