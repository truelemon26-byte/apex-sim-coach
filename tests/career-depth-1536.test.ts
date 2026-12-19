// v1.5.36 Phase 1 · career depth: A2 maker clubs (Audi / Hyundai / Opel / Lotus ≥ 3 cars), A4 sponsors (≥ 12 across 4
// tiers with archetypes and unlock rules), A3 team life (team-mate points + head-to-head, objectives, seat offers and
// negotiation), A1 tier profiles (GT4 / GT3 / Endurance / Formula). Career states below are FIXTURE data.
import { describe, expect, it } from 'vitest'
import {
  LATER_TIERS, MAKER_CLUBS, SERIES, SPONSORS, STORY_FLAG_LABEL, DILEMMAS, TEAMS, TIER_PROFILES, acceptSeat, allCareerCars, buildInbox, careerCarById, contractSalary,
  declineSeat, emptyCareer, negotiateSeat, negotiationChance, podiumBonusFor, seatOffers, signSponsor, sponsorArchetype, sponsorTier, sponsorUnlockText,
  teamObjectives, teammateView, tierPrizeScale, tierProfileFor, tierReputation, type CareerState, type Season
} from '../src/shared/career'

const AT = '2026-12-17T10:00:00.000Z'
const team = TEAMS.find((t) => t.minGrade <= 1) ?? TEAMS[0]
function leagueSeason(o: { done?: boolean; mePos?: number[]; matePos?: number[] } = {}): Season {
  const me = o.mePos ?? [2, 5, 1], mate = o.matePos ?? [4, 3, 6]
  return {
    id: 'S9', number: 1, series: 'gt4', carUid: 'c1', tier: 2, startDate: AT, done: !!o.done, points: 60, playerTeam: team.id,
    teams: [{ id: team.id, name: team.name, colour: team.colour }],
    rivals: [{ id: 'mate', name: 'FIXTURE Team-mate', points: 41, colour: '#0f0', teamId: team.id }, { id: 'x', name: 'FIXTURE Other', points: 70, colour: '#f00' }],
    rounds: me.map((p, i) => ({ id: 'r' + i, index: i + 1, status: 'done', date: AT, fallback: false, track: { key: 't', name: 'FIXTURE', folder: 't' },
      result: { position: p, points: 10, prize: 0, bonuses: [], costs: 0, basis: 'ac-result', clean: true }, rivalResults: [{ id: 'mate', quali: 1, race: 1, position: mate[i], points: 8 }] }))
  } as unknown as Season
}
const career = (extra: Partial<CareerState> = {}): CareerState => ({ ...emptyCareer(), started: true, startedAt: AT, credits: 5000, licences: ['novice'], ...extra })

describe('A2 maker clubs', () => {
  it('Audi, Hyundai, Opel and Lotus clubs each have at least three real cars and a real prize car', () => {
    const cars = allCareerCars([])
    for (const make of ['Audi', 'Hyundai', 'Opel', 'Lotus']) {
      const club = MAKER_CLUBS.find((c) => c.brand === make)!
      expect(club, make).toBeTruthy()
      expect(club.cars.length, make).toBeGreaterThanOrEqual(3)
      for (const id of [...club.cars, club.prizeCar]) expect(cars.some((c) => c.id === id) || !!careerCarById(id), make + ' ' + id).toBe(true)
    }
  })
})

describe('A4 sponsors', () => {
  it('at least 12 sponsors across 4 tiers with at least 4 archetypes', () => {
    expect(SPONSORS.length).toBeGreaterThanOrEqual(12)
    for (const t of [1, 2, 3, 4] as const) expect(SPONSORS.filter((s) => sponsorTier(s) === t).length, 'tier ' + t).toBeGreaterThanOrEqual(2)
    expect(new Set(SPONSORS.map(sponsorArchetype)).size).toBeGreaterThanOrEqual(4)
    expect(new Set(SPONSORS.map((s) => s.id)).size).toBe(SPONSORS.length)
    for (const s of SPONSORS) expect(sponsorUnlockText(s)).toMatch(/tier · licence grade/)
  })
  it('storyline sponsors name a real flag that a story choice can set', () => {
    const settable = new Set(DILEMMAS.flatMap((d) => d.choices.flatMap((c) => c.flags ?? [])))
    const story = SPONSORS.filter((s) => s.requiresFlag)
    expect(story.length).toBeGreaterThanOrEqual(3)
    for (const s of story) { expect(settable.has(s.requiresFlag!), s.id).toBe(true); expect(STORY_FLAG_LABEL[s.requiresFlag!], s.id).toBeTruthy() }
  })
  it('unlock rules: licence grade first, story flag second; locked storyline deals never appear in the inbox', () => {
    const tel = SPONSORS.find((s) => s.id === 'telemetrix')!
    expect(() => signSponsor(career(), tel.id)).toThrow(/storyline/)
    const top = SPONSORS.find((s) => sponsorTier(s) === 4 && !s.requiresFlag)!
    expect(() => signSponsor(career(), top.id)).toThrow(/licence/)
    expect(buildInbox(career()).some((e) => e.id === 'offer:sponsor:telemetrix')).toBe(false)
    const flagged = career({ story: { v: 1, act: 1, seen: [], pending: [], flags: { dataDriven: true }, meters: { teamTrust: 50, sponsorMorale: 50, rivalIntensity: 30, pressRep: 50 }, dilemmas: {} } })
    expect(signSponsor(flagged, tel.id).sponsors.some((s) => s.id === tel.id)).toBe(true)
  })
})

describe('A3 team life', () => {
  it('team-mate points and head-to-head come from the real league rounds', () => {
    const v = teammateView(career({ team: { id: team.id, since: AT }, seasons: [leagueSeason()] }))!
    expect(v.source).toBe('league')
    expect(v.name).toBe('FIXTURE Team-mate')
    expect(v.points).toBe(41)
    expect(v.myPoints).toBe(60)
    expect(v.h2h).toEqual({ me: 2, them: 1 })
  })
  it('without a league season the team-mate has a name but no invented points', () => {
    const v = teammateView(career({ team: { id: team.id, since: AT } }))!
    expect(v.source).toBe('contract')
    expect(v.points).toBeNull()
    expect(v.h2h).toBeNull()
  })
  it('team objectives exist for a contracted driver', () => {
    const o = teamObjectives(career({ team: { id: team.id, since: AT }, seasons: [leagueSeason()] }))
    expect(o.length).toBeGreaterThanOrEqual(3)
    expect(o.some((x) => x.id === 'teammate')).toBe(true)
    expect(teamObjectives(career())).toEqual([])
  })
  it('end-of-season offers: renewal + bids, deterministic negotiation, accept switches team and contract', () => {
    const st = career({ team: { id: team.id, since: AT }, seasons: [leagueSeason({ done: true })] })
    const offers = seatOffers(st)
    expect(offers[0]).toMatchObject({ teamId: team.id, kind: 'renewal', status: 'open' })
    expect(seatOffers(career({ team: { id: team.id, since: AT }, seasons: [leagueSeason()] }))).toEqual([])
    const chance = negotiationChance(st, offers[0])
    expect(chance).toBeGreaterThan(0); expect(chance).toBeLessThan(1)
    const a = negotiateSeat(st, team.id, 'salary', AT), b = negotiateSeat(st, team.id, 'salary', AT)
    expect(a.success).toBe(b.success)
    const after = seatOffers(a.state).find((o) => o.teamId === team.id)!
    expect(after.status).toBe(a.success ? 'negotiated' : 'firm')
    if (a.success) expect(after.salary).toBeGreaterThan(offers[0].salary)
    expect(() => negotiateSeat(a.state, team.id, 'bonus', AT)).toThrow()
    const signed = acceptSeat(a.state, team.id, AT)
    expect(signed.contract).toMatchObject({ teamId: team.id, salary: after.salary })
    expect(contractSalary(signed)).toBe(after.salary)
    expect(podiumBonusFor(signed, 2)).toBe(after.podiumBonus)
    expect(podiumBonusFor(signed, 4)).toBe(0)
    expect(() => declineSeat(signed, team.id, AT)).toThrow(/Already signed/)
  })
})

describe('A1 tier profiles', () => {
  it('GT4, GT3, Endurance and Formula each have a calendar, weekend format, scaling and flavour', () => {
    expect(LATER_TIERS).toEqual(['gt4', 'gt3', 'endurance', 'formula'])
    for (const k of LATER_TIERS) {
      const p = TIER_PROFILES[k]
      expect(SERIES.some((s) => s.id === k), k).toBe(true)
      expect(p.regions.length).toBeGreaterThan(0)
      expect(p.signatureVenues.length).toBeGreaterThanOrEqual(3)
      expect(p.weekend.sessions.length).toBeGreaterThanOrEqual(3)
      expect(p.prizeScale).toBeGreaterThan(1)
      expect(p.repPerPodium).toBeGreaterThan(0)
      expect(p.teamFlavour.length).toBeGreaterThan(10)
      expect(tierProfileFor(k).key).toBe(k)
    }
    expect(TIER_PROFILES.endurance.weekend.pitWindow).toBeTruthy()
    expect(tierPrizeScale('hothatch')).toBe(1)
    expect(tierPrizeScale('gt3')).toBe(TIER_PROFILES.gt3.prizeScale)
    expect(tierReputation('gt3', 1)).toBeGreaterThan(tierReputation('gt3', 3))
    expect(tierReputation('gt3', 8)).toBe(0)
    expect(tierReputation('hothatch', 1)).toBe(0)
  })
})
