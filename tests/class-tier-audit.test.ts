import { describe, expect, it } from 'vitest'
import {
  CAREER_CARS,
  SERIES,
  SERIES_PRIZE_FACTOR,
  SERIES_TRAVEL,
  championshipPrize,
  licenceById,
} from '../src/shared/career/catalog'
import {
  PRO_SERIES,
  RACING_CLASS_META,
  carPurchaseCheck,
  licenceNameForClass,
  licenceUnlocksClass,
  proBranchForSeries,
  seriesAllowedClasses,
  stockCarClass,
} from '../src/shared/career/carClass'
import { SUPER_LICENCE_POINTS_TABLE } from '../src/shared/career/branches'
import { tierKeyFor } from '../src/shared/career/tierProfiles'
import { CIRCUIT_ONLY_SERIES } from '../src/shared/career/suitability'
import { roundsFor } from '../src/shared/career/seasonLength'
import { isEnduranceSeriesCar } from '../src/shared/career/endurance'
import { SERIES_MIN_AGE } from '../src/shared/career/driverRealism'
import { SERIES_SEASON_BUDGET } from '../src/shared/career/fundingAndContracts'
import { isMakerClub } from '../src/shared/career/makerClubs'

const carById = (id: string) => CAREER_CARS.find((c) => c.id === id)

describe('Class and tier realism audit', () => {
  it('never crashes carPurchaseCheck across any car or valid licence tier', () => {
    const tiers = [
      ['novice'],
      ['novice', 'club'],
      ['novice', 'club', 'national'],
      ['novice', 'club', 'national', 'international'],
    ]
    for (const licences of tiers) {
      const st: any = { licences, branchOffers: [], seasons: [], cars: [], credits: 1e9 }
      for (const car of CAREER_CARS) {
        expect(() => carPurchaseCheck(st, car, undefined)).not.toThrow()
      }
    }
    // Every RACING_CLASS_META.requiredLicence resolves to a real LICENCES entry
    for (const meta of Object.values(RACING_CLASS_META)) {
      expect(licenceById(meta.requiredLicence)).toBeDefined()
      expect(licenceNameForClass(meta.id, undefined)).toBeTruthy()
    }
    // National licence unlocks Class B (Supercars), International unlocks Class A (Hypercars)
    expect(licenceUnlocksClass({ licences: ['national'] }, 'B', undefined)).toBe(true)
    expect(licenceUnlocksClass({ licences: ['national'] }, 'A', undefined)).toBe(false)
    expect(licenceUnlocksClass({ licences: ['international'] }, 'A', undefined)).toBe(true)
    // Legacy save compatibility
    expect(licenceUnlocksClass({ licences: ['class-b'] }, 'B', undefined)).toBe(true)
    expect(licenceUnlocksClass({ licences: ['class-a'] }, 'A', undefined)).toBe(true)
  })

  it('wires LMP3 and LMP2 consistently across all prototype, tier, track and season systems', () => {
    expect(PRO_SERIES.has('lmp3')).toBe(true)
    expect(PRO_SERIES.has('lmp2')).toBe(true)
    expect(seriesAllowedClasses('lmp3')).toEqual(['Pro'])
    expect(seriesAllowedClasses('lmp2')).toEqual(['Pro'])
    expect(proBranchForSeries('lmp3')).toBe('hothatch')
    expect(proBranchForSeries('lmp2')).toBe('hothatch')
    expect(tierKeyFor('lmp3')).toBe('endurance')
    expect(tierKeyFor('lmp2')).toBe('endurance')
    expect(CIRCUIT_ONLY_SERIES.lmp3).toBe('lemans')
    expect(CIRCUIT_ONLY_SERIES.lmp2).toBe('lemans')
    expect(roundsFor('lmp3', 3, 'semipro')).toBe(roundsFor('endurance', 3, 'semipro'))
    expect(roundsFor('lmp2', 3, 'semipro')).toBe(roundsFor('endurance', 3, 'semipro'))

    const ligierP3 = carById('lmp3-ligier-js-p320')!
    const ginettaP3 = carById('lmp3-ginetta-g61-lt-p3')!
    const dallaraP2 = carById('lmp2-dallara-p217')!
    expect(isEnduranceSeriesCar(ligierP3)).toBe(true)
    expect(isEnduranceSeriesCar(dallaraP2)).toBe(true)
    expect((ginettaP3 as any).category).toBe('endurance')
    expect((dallaraP2 as any).category).toBe('endurance')
    expect(ginettaP3.price).toBeGreaterThan(100000)
    expect(dallaraP2.price).toBeGreaterThan(200000)
  })

  it('scales prize factors and travel progressively across all base series', () => {
    const baseSeries = SERIES.filter((s) => !isMakerClub(s.id))
    for (const s of baseSeries) {
      expect(SERIES_PRIZE_FACTOR[s.id], `missing prize factor for ${s.id}`).toBeGreaterThan(0)
      expect(SERIES_MIN_AGE[s.id], `missing min age for ${s.id}`).toBeGreaterThanOrEqual(14)
      expect(SERIES_SEASON_BUDGET[s.id], `missing season budget for ${s.id}`).toBeDefined()
    }
    expect(championshipPrize('f1', 4, 1)).toBeGreaterThan(championshipPrize('f2', 4, 1))
    expect(championshipPrize('f2', 4, 1)).toBeGreaterThan(championshipPrize('f3', 4, 1))
    expect(championshipPrize('f3', 4, 1)).toBeGreaterThan(championshipPrize('formula', 4, 1))
    expect(championshipPrize('endurance', 4, 1)).toBeGreaterThan(championshipPrize('lmp2', 4, 1))
    expect(championshipPrize('lmp2', 4, 1)).toBeGreaterThan(championshipPrize('lmp3', 4, 1))
    expect(championshipPrize('lmp3', 4, 1)).toBeGreaterThan(championshipPrize('gt4', 4, 1))
    expect(SERIES_TRAVEL.f3).toBeGreaterThan(SERIES_TRAVEL.formula)
    expect(SERIES_TRAVEL.f2).toBeGreaterThan(SERIES_TRAVEL.f3)
    expect(SERIES_TRAVEL.f1).toBeGreaterThan(SERIES_TRAVEL.f2)
  })

  it('matches 2027 FIA Appendix L WEC Hypercar Super Licence points', () => {
    expect(SUPER_LICENCE_POINTS_TABLE.endurance).toEqual([30, 25, 20, 15, 12, 9, 7, 5, 3, 2])
  })

  it('eliminates cross-class leaks across formula, GT, prototype, road, vintage and 4x4 series', () => {
    // Formula ladder
    expect(carById('f1-mercedes-w16')?.series).toBe('f1')
    expect(carById('f1-audi-r26')?.series).toBe('f1')
    expect(carById('f1-cadillac-mac26')?.series).toBe('f1')
    expect(carById('f2-lotus-98t')?.series).toBe('f1')
    expect(carById('f3-lotus-exos-125')?.series).toBe('f2')
    expect(carById('f3-tatuus-fa01')?.series).toBe('formula')

    // GT & Prototypes
    expect(carById('road-praga-r1')?.class).toBe('cup')
    expect(carById('gt-maserati-mc12')?.series).toBe('gt3')
    expect(carById('gt-maserati-mc12')?.class).toBe('gt1')
    expect(carById('road-glickenhaus-scg003')?.series).toBe('gt3')
    expect(carById('gt4-aston-vantage-gt4')?.class).toBe('gt4')
    expect(carById('gt-ferrari-458-gt2')?.class).toBe('gte')
    expect(carById('gt-chevrolet-c7r')?.class).toBe('gte')
    expect((carById('vin-mclaren-f1-gtr') as any)?.category).toBe('endurance')

    // Road hypercars / supercars out of hothatch; vintage Le Mans out of touring
    expect(carById('road-bugatti-chiron')?.series).toBe('hypercar')
    expect(carById('road-bugatti-veyron')?.series).toBe('hypercar')
    expect(carById('road-koenigsegg-agera')?.series).toBe('hypercar')
    expect(carById('road-lamborghini-huracan')?.series).toBe('supercar')
    expect(carById('road-maserati-mc20')?.series).toBe('supercar')
    expect(carById('road-rolls-cullinan')?.series).toBe('suv')
    expect(carById('vin-ferrari-f40')?.series).toBe('supercar')

    // 4x4 / Pickup / SUV separation
    expect(carById('offroad-merc-g63')?.series).toBe('suv')
    expect(carById('offroad-toyota-hilux-revo')?.series).toBe('pickup')
    expect(carById('offroad-nissan-patrol')?.series).toBe('offroad')
    expect(carById('offroad-jeep-wrangler-rubicon')?.series).toBe('offroad')
    expect(seriesAllowedClasses('transit')).toEqual(['D', 'C'])
    expect(seriesAllowedClasses('offroad')).toEqual(['D', 'C'])
    expect(seriesAllowedClasses('pickup')).toEqual(['D', 'C'])
    expect(seriesAllowedClasses('suv')).toEqual(['D', 'C', 'B'])

    // Every non-club base series has at least 1 non-hidden eligible car matching its allowed class
    for (const s of SERIES.filter((x) => !isMakerClub(x.id))) {
      const allowed = seriesAllowedClasses(s.id)
      const eligible = CAREER_CARS.filter((c) => !c.dealerHidden && c.series === s.id && allowed.includes(stockCarClass(c, undefined)))
      expect(eligible.length, `series ${s.id} has no eligible cars`).toBeGreaterThan(0)
    }
  })
})
