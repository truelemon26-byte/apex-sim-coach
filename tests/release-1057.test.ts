import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allCareerCars } from '../src/shared/career'
import { APP_VERSION } from '../src/shared/appVersion'

describe('1.0.57 sourced prices and catalogue identity', () => {
  it('reports version 1.0.57', () => {
    expect(APP_VERSION).toBe('1.0.57')
    expect(JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8')).version).toBe('1.0.57')
  })

  it('prices every buyable car from a cited source or a recorded comparable estimate', () => {
    const cars = allCareerCars([]).filter((c) => !c.dealerHidden)
    expect(cars.length).toBeGreaterThan(150)
    for (const car of cars) {
      expect(car.price, car.id).toBeGreaterThan(0)
      expect(car.priceSourceUrl, car.id).toMatch(/^https:\/\//)
      expect(car.priceUnverified, car.id).toBeFalsy()
      if (car.priceBasis === 'estimate') {
        expect(car.priceEstimate, car.id).toBe(true)
        expect(car.priceNote, car.id).toMatch(/comparable|Comparable|Arithmetic/)
      }
    }
    const dealer = readFileSync(join(__dirname, '../src/renderer/src/pages/career/Dealer.tsx'), 'utf8')
    expect(dealer).toContain('fmtCr(c.price)')
    expect(dealer).not.toContain('Price unverified')
  })

  it('catalogue ids are unique', () => {
    const ids = allCareerCars([]).map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('page-1 Dodge cars are in the catalogue except the GT6 rip', () => {
    const cars = allCareerCars([])
    expect(cars.some((c) => c.id === 'road-dodge-viper')).toBe(true)
    expect(cars.some((c) => /Tomahawk|Tomahowk/i.test(c.name))).toBe(true)
    expect(cars.some((c) => /Hellcat Redeye/i.test(c.name) && /Dodge/i.test(c.name))).toBe(true)
    expect(cars.some((c) => /dodge-viper-srt-10-acr-zb-ii/i.test(c.downloadUrl ?? c.modUrl ?? ''))).toBe(false)
    expect(cars.some((c) => /volkswagen-golf-1-gti-1/i.test(c.downloadUrl ?? c.modUrl ?? ''))).toBe(false)
  })

  it('page-1 cars keep a cited or comparable price and only page drivetrain values', async () => {
    const { AW_PAGE1_CARS } = await import('../src/shared/career/awPage1')
    const live = new Map(allCareerCars([]).map((c) => [c.id, c]))
    expect(AW_PAGE1_CARS.length).toBeGreaterThan(900)
    const generated = readFileSync(join(__dirname, '../src/shared/career/awPage1.ts'), 'utf8')
    expect(generated).not.toMatch(/"price": 1/)
    expect(generated).toMatch(/"price": 0/)
    for (const raw of AW_PAGE1_CARS) {
      expect(raw.specs, raw.id).toBeUndefined()
      const car = live.get(raw.id)
      if (!car) continue
      expect(car.price, car.id).toBeGreaterThan(0)
      expect(car.priceSourceUrl, car.id).toMatch(/^https:\/\//)
      if (car.priceEstimate) expect(car.priceNote, car.id).toMatch(/Arithmetic/)
      if (raw.drivetrain) expect(car.drivetrain, car.id).toBe(raw.drivetrain)
    }
  })

  it('ships the delta updater and refuses any install other than the package from-version', () => {
    const updater = readFileSync(join(__dirname, '../scripts/Apply-ApexCareerSimUpdate.ps1'), 'utf8')
    expect(updater).toContain('Package SHA256 mismatch')
    expect(updater).toContain('ROLLBACK.ps1')
    expect(updater).toContain('DisplayVersion')
    expect(updater).toContain('APPDATA')
    expect(updater).toContain('RunAs')
    const builder = readFileSync(join(__dirname, '../scripts/build-delta-update.mjs'), 'utf8')
    expect(builder).toContain('Apex-Career-Sim-Update-')
    expect(builder).toContain('asarPatch')
    expect(updater).toContain('Write-AsarPatch')
  })
})
