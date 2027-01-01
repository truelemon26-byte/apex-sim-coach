import { describe, expect, it } from 'vitest'
import {
  buildPayDriverOffer,
  buyCar,
  buyGarage,
  buyOutContractReleaseClause,
  claimScholarship,
  createTeamOrder,
  emptyCareer,
  evaluateScholarshipOffer,
  evaluateShootoutRun,
  hireDriverManager,
  joinManufacturerAcademy,
  seasonBudgetFor,
  settleActiveTeamOrder,
  signReserveDriverRole,
  startCareer,
  type CareerCar
} from '../src/shared/career'
import { signTeamOffer } from '../src/shared/career/formulaContract'

const F1_CAR: CareerCar = {
  id: 'f1-test',
  name: 'Formula Hybrid 2026',
  brand: 'Ferrari',
  series: 'f1',
  price: 100000,
  acId: 'f1_2026'
} as unknown as CareerCar

const GT_CAR: CareerCar = {
  id: 'gt-test',
  name: 'Porsche 911 GT3 R',
  brand: 'Porsche',
  series: 'gt3',
  price: 1000,
  acId: 'ks_porsche_911_gt3_r_2016'
} as unknown as CareerCar

describe('Funding, managers, academies, pay drivers, multi-year contracts, shootouts, team orders & formula purchase rule', () => {
  it('blocks buying modern Formula cars in regular dealership but allows auction private acquisition', () => {
    let st = startCareer(emptyCareer(), '2026-03-01T10:00:00Z', { nationality: 'GB' })
    st = { ...st, credits: 250000 }
    st = buyGarage(st, 'lockup')
    expect(() => buyCar(st, F1_CAR)).toThrow(/Formula/i)
    // Auction private acquisition stays allowed (never grants a Formula seat)
    const afterAuction = buyCar(st, F1_CAR, undefined, { fromAuction: true })
    expect(afterAuction.cars.some(c => c.carId === F1_CAR.id)).toBe(true)
    // Normal GT car still purchasable
    const afterGt = buyCar(st, GT_CAR)
    expect(afterGt.cars.some(c => c.carId === GT_CAR.id)).toBe(true)
  })

  it('computes season budgets with academy support and scholarship grants', () => {
    const budget = seasonBudgetFor('formula', 10, 0.55, 2000)
    expect(budget.grossTotal).toBe(3200 + 3500)
    expect(budget.academyDiscount).toBe(Math.round(6700 * 0.55))
    expect(budget.netSeasonCost).toBe(6700 - budget.academyDiscount - 2000)
  })

  it('supports hiring a driver manager, joining an academy, claiming a scholarship, and signing a reserve role', () => {
    let st = startCareer(emptyCareer(), '2026-03-01T10:00:00Z', { nationality: 'GB' })
    st = { ...st, credits: 20000 }
    st = hireDriverManager(st, 'junior-agent')
    expect(st.funding?.managerId).toBe('junior-agent')
    st = joinManufacturerAcademy(st, 'ferrari-fda')
    expect(st.funding?.academy?.academyId).toBe('ferrari-fda')

    // Simulate top-3 F4 season -> BRDC Award scholarship
    st = { ...st, seasons: [{ id: 's1', series: 'formula', done: true, finalPosition: 2, rounds: [] } as any] }
    const award = evaluateScholarshipOffer(st, '2026-11-01')
    expect(award?.id).toBe('brdc-award')
    st = { ...st, funding: { ...st.funding!, scholarships: [award!] } }
    const beforeCr = st.credits
    st = claimScholarship(st, 'brdc-award')
    expect(st.credits).toBe(beforeCr + 25000)

    st = signReserveDriverRole(st, 'williams', 'Williams Racing', 'f1', 1200)
    expect(st.funding?.reserveRole?.teamId).toBe('williams')
  })

  it('scores seat shootouts, pay-driver offers, multi-year contracts, release clauses, and team orders', () => {
    const good = evaluateShootoutRun([80100, 80250, 80180, 80300, 80200], 80000, 0)
    expect(good.passed).toBe(true)
    const bad = evaluateShootoutRun([92000, 96000, 90000], 80000, 3)
    expect(bad.passed).toBe(false)

    const pay = buildPayDriverOffer({ series: 'f2', teamId: 'trident', teamName: 'Trident', seasonContribution: 10000, managerBonus: 0.2 })
    expect(pay.seasonContribution).toBe(8000)
    expect(pay.salary).toBe(0)

    const signed = signTeamOffer({
      id: 'off-1', status: 'pending', expiresAt: '2099-01-01T00:00:00Z',
      ladder: 'formula', series: 'f3', teamId: 'prema-f3', teamName: 'Prema Racing',
      salary: 3000, bonuses: {}, target: {}, offeredStatus: 'number-2',
      car: { id: 'f3-car', series: 'f3', name: 'F3' }
    })
    expect(signed.contract.lengthSeasons).toBe(2)
    expect(signed.contract.releaseClauseFee).toBeGreaterThan(0)

    let st = startCareer(emptyCareer(), '2026-03-01T10:00:00Z', { nationality: 'GB' })
    st = { ...st, credits: 50000 }
    const buyout = buyOutContractReleaseClause(st, signed.contract, false)
    expect(buyout.fee).toBe(signed.contract.releaseClauseFee)
    expect(buyout.state.credits).toBe(50000 - buyout.fee)

    const order = createTeamOrder('r1', 'hold_position', 'L. Norris')
    st = { ...st, funding: { ...(st.funding ?? { managerId: null, academy: null, scholarships: [], reserveRole: null, shootouts: [], activeOrder: null, teamTrust: 50 }), activeOrder: order } }
    const obeyed = settleActiveTeamOrder(st, 3, 2)
    expect(obeyed.funding?.teamTrust).toBe(58)
    const ignored = settleActiveTeamOrder(st, 1, 2)
    expect(ignored.funding?.teamTrust).toBe(38)
  })
})
