import { describe, expect, it } from 'vitest'
import {
  BEATS,
  DILEMMAS,
  advanceStory,
  buildContractDocument,
  buildLicenceDocument,
  buyGarage,
  emptyCareer,
  startCareer,
  storyOf,
  storySummary,
  type CareerState
} from '../src/shared/career'

describe('Storyline overhaul & Official FIA/Team Letterheads', () => {
  it('keeps only career progress/wins/podiums/titles/promotions/licences/key moments and removes dilemmas', () => {
    expect(DILEMMAS).toHaveLength(0)
    expect(BEATS.length).toBeGreaterThanOrEqual(10)
    expect(BEATS.every(b => !/paddock darling|under the microscope|sceptical principal/i.test(b.title))).toBe(true)

    let st = startCareer(emptyCareer(), '2026-03-01T10:00:00Z', { nationality: 'GB', startingAge: 17 })
    st = buyGarage(st, 'lockup')
    st = { ...st, stats: { ...st.stats, races: 3, podiums: 1, wins: 1 } }
    st = advanceStory(st, '2026-04-01T10:00:00Z')
    const sum = storySummary(st)
    expect(sum.seen.some(b => b.id === 'm-first-win')).toBe(true)
    expect(sum.seen.some(b => b.id === 'm-first-podium')).toBe(true)
    expect(sum.openDilemmas).toHaveLength(0)
  })

  it('loads legacy saves with old story dilemmas/social/interviews fields without errors', () => {
    const legacy = {
      ...startCareer(emptyCareer(), '2026-03-01T10:00:00Z', { nationality: 'GB' }),
      story: { v: 1, act: 3, seen: [{ id: 'a1-sam', at: '2026-01-01' }], pending: [], flags: { mediaStar: true }, meters: { teamTrust: 60, sponsorMorale: 80, rivalIntensity: 50, pressRep: 70 }, dilemmas: { 'old-d': { at: '2026-01-01', choice: 'a' } } },
      social: { likes: ['p1'] },
      interviews: { done: { i1: { tone: 'calm' } } }
    } as unknown as CareerState
    expect(storyOf(legacy).act).toBe(3)
    const sum = storySummary(legacy)
    expect(sum.openDilemmas).toHaveLength(0)
  })

  it('builds official FIA/Motorsport UK licence certificate and Team Contract letterhead with generic statutory footer', () => {
    let st = startCareer(emptyCareer(), '2026-03-01T10:00:00Z', { nationality: 'GB', startingAge: 19 })
    st = { ...st, calendar: { date: '2026-05-01', published: [], arrived: [] } as unknown as CareerState['calendar'] }
    st = buyGarage(st, 'lockup')

    const licDoc = buildLicenceDocument(st, 'Smokey Skunk')
    expect(licDoc.documentRef).toMatch(/^MSUK-2026-/)
    expect(licDoc.validFrom).toBe('01 JAN 2026')
    expect(licDoc.validTo).toBe('31 DEC 2026')
    expect(licDoc.penaltyLimit).toBe(12)
    expect(licDoc.fiaCategory).toBe('FIA Bronze')

    const ctrDoc = buildContractDocument({
      teamName: 'McLaren Formula 1 Team',
      driverName: 'Smokey Skunk',
      series: 'f1',
      seatType: 'merit',
      lengthSeasons: 2,
      optionYear: true,
      salaryPerRound: 12000,
      podiumBonus: 4000,
      winBonus: 10000,
      releaseClauseFee: 48000,
      issueDate: '2026-11-15'
    })
    expect(ctrDoc.logoKey).toBe('mclaren')
    expect(ctrDoc.clauses.length).toBe(5)
    expect(ctrDoc.statutoryFooter).toContain('[Generic Registered Motorsport Entity]')
    expect(ctrDoc.statutoryFooter).not.toMatch(/Company No.s*d{6,}/)
  })
})
