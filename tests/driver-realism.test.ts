import { describe, expect, it } from 'vitest'
import {
  SUPER_LICENCE_THEORY_QUESTIONS,
  annualLicenceRenewalDue,
  buyGarage,
  checkSeriesAge,
  completeArdsAssessment,
  driverAge,
  emptyCareer,
  enduranceCrewFor,
  fiaDriverCategory,
  gradeSuperLicenceTheory,
  logFp1Running,
  renewAnnualLicences,
  retirementAdvisory,
  startCareer,
  submitSuperLicenceTheory,
  superLicenceReadiness,
  totalSuperLicencePoints,
  type CareerState
} from '../src/shared/career'
import { formulaStepEligibility } from '../src/shared/career/formulaProgression'

describe('Driver Realism: age, categorisation, licences, Super Licence, retirement & promotion speed', () => {
  it('ages the driver with the in-game calendar and enforces real series age limits', () => {
    let st = startCareer(emptyCareer(), { driver: 'Alex', team: 'Apex', nationality: 'GB', startingAge: 16 }, '2026-03-01T10:00:00Z')
    st = { ...st, calendar: { date: '2026-03-01', published: [], arrived: [] } as CareerState['calendar'] }
    expect(driverAge(st)).toBe(16)
    expect(checkSeriesAge(st, 'kart').ok).toBe(true)
    expect(checkSeriesAge(st, 'formula').ok).toBe(true)
    expect(checkSeriesAge(st, 'f3').ok).toBe(true)
    expect(checkSeriesAge(st, 'f2').ok).toBe(false)
    expect(checkSeriesAge(st, 'f1').ok).toBe(false)

    st = { ...st, calendar: { date: '2028-04-01', published: [], arrived: [] } as CareerState['calendar'] }
    expect(driverAge(st)).toBe(18)
    expect(checkSeriesAge(st, 'f2').ok).toBe(true)
    expect(checkSeriesAge(st, 'f1').ok).toBe(true)
  })

  it('allows F1 age-17 FIA exemption when holding 40+ Super Licence points', () => {
    let st = startCareer(emptyCareer(), { driver: 'Kimi', team: 'Apex', nationality: 'IT', startingAge: 17 }, '2026-03-01T10:00:00Z')
    st = { ...st, calendar: { date: '2026-03-01', published: [], arrived: [] } as CareerState['calendar'] }
    expect(checkSeriesAge(st, 'f1').ok).toBe(false)
    st = { ...st, seasons: [{ id: 's1', series: 'f2', done: true, finalPosition: 1, region: 'international', rounds: [{ id: 'r1', status: 'done', result: { position: 1 } }] } as any] }
    const chk = checkSeriesAge(st, 'f1')
    expect(chk.ok).toBe(true)
    expect(chk.exemptionUsed).toBe(true)
  })

  it('computes FIA Driver Categorisation and enforces WEC Hypercar vs LMGT3 crew rules', () => {
    let st = startCareer(emptyCareer(), { driver: 'Sam', team: 'Apex', nationality: 'GB', startingAge: 20 }, '2026-03-01T10:00:00Z')
    expect(fiaDriverCategory(st).category).toBe('Bronze')
    expect(enduranceCrewFor(st, 'hypercar').eligible).toBe(false)
    const lmgt3 = enduranceCrewFor(st, 'lmgt3')
    expect(lmgt3.eligible).toBe(true)
    expect(lmgt3.crew.some(m => m.category === 'Bronze')).toBe(true)

    st = { ...st, licences: ['novice', 'club', 'national'], stats: { ...st.stats, races: 10, wins: 3, podiums: 6 } }
    expect(fiaDriverCategory(st).category).toBe('Silver')
    expect(enduranceCrewFor(st, 'hypercar').eligible).toBe(true)
  })

  it('handles ARDS assessment, annual Jan-Dec licence renewal, FP1 SL points and theory quiz', () => {
    let st = startCareer(emptyCareer(), { driver: 'Sam', team: 'Apex', nationality: 'GB', startingAge: 18 }, '2026-03-01T10:00:00Z')
    st = { ...st, calendar: { date: '2026-03-01', published: [], arrived: [] } as CareerState['calendar'] }
    st = buyGarage(st, 'lockup')
    st = completeArdsAssessment(st, 82450)
    expect(st.realism?.ards.passed).toBe(true)

    st = { ...st, calendar: { date: '2027-01-02', published: [], arrived: [] } as CareerState['calendar'] }
    const due = annualLicenceRenewalDue(st)
    expect(due.due).toBe(true)
    expect(due.totalFee).toBeGreaterThan(0)
    st = renewAnnualLicences(st)
    expect(annualLicenceRenewalDue(st).due).toBe(false)
    expect(st.realism?.medical.validYear).toBe(2027)

    const fp1 = logFp1Running(st, 220, 'Silverstone GP')
    expect(fp1.pointsAdded).toBe(2)
    expect(totalSuperLicencePoints(fp1.state).fp1Points).toBe(2)

    const correctAnswers = SUPER_LICENCE_THEORY_QUESTIONS.map(q => q.correctIndex)
    const graded = gradeSuperLicenceTheory(correctAnswers)
    expect(graded.passed).toBe(true)
    const sub = submitSuperLicenceTheory(fp1.state, correctAnswers)
    expect(sub.state.realism?.superLicenceTheory?.passed).toBe(true)
    expect(superLicenceReadiness(sub.state).theoryPassed).toBe(true)
  })

  it('enforces realistic formula promotion speed without requiring all 3 regional championships at F4 and F3', () => {
    const elig = formulaStepEligibility({
      kart: { national: false, european: true, international: false },
      formula: { national: true, european: false, international: false },
      f3: { national: false, european: true, international: false },
      f2: { national: false, european: false, international: true }
    })
    expect(elig['kart-formula'].eligible).toBe(true)
    expect(elig['formula-f3'].eligible).toBe(true)
    expect(elig['f3-f2'].eligible).toBe(true)
    expect(elig['f2-f1'].eligible).toBe(true)
  })

  it('gives age-aware retirement advisory for veteran drivers', () => {
    let st = startCareer(emptyCareer(), { driver: 'Vet', team: 'Apex', nationality: 'GB', startingAge: 46 }, '2026-03-01T10:00:00Z')
    st = { ...st, calendar: { date: '2026-03-01', published: [], arrived: [] } as CareerState['calendar'] }
    const adv = retirementAdvisory(st)
    expect(adv.advisory).toBe(true)
    expect(adv.age).toBe(46)
  })
})
