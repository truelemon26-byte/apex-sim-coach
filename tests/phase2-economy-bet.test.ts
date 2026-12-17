// Phase 2 · B3 economy / reliability balance for 6–8, 12 and 16–24 round seasons, and the nemesis private bet.
// Career states are FIXTURE data (tests/helpers/fixtureCareer.ts).
import { describe, expect, it } from 'vitest'
import { EVENT_TIERS } from '../src/shared/career/catalog'
import { championshipLengthScale, entryLengthScale, hardshipEligible, prizeLengthScale, projectSeason, wearBand, wearFactor } from '../src/shared/career/seasonEconomy'
import { BET_STAKE, betHeadline, betStatus, settleNemesisBet } from '../src/shared/career/nemesisBet'
import { storyOf } from '../src/shared/career/storyline'
import { buildInbox } from '../src/shared/career/inbox'
import { AT, betCareer, fixtureRound, fixtureSeason } from './helpers/fixtureCareer'

const LENGTHS = [6, 8, 12, 16, 20, 24]
const project = (rounds: number, tier = 2, position = 5, finalPosition = position) => {
  const t = EVENT_TIERS.find((x) => x.tier === tier)!
  return projectSeason({ rounds, prizeTable: t.prize, entry: t.entry, runningCost: t.entry * 0.6, position, champPrize: t.prize[0], finalPosition })
}

describe('B3 season-length economy', () => {
  it('12 rounds is the neutral reference; 14 stays neutral for prize money', () => {
    expect(prizeLengthScale(12)).toBe(1); expect(prizeLengthScale(14)).toBe(1); expect(championshipLengthScale(12)).toBe(1); expect(entryLengthScale(12)).toBe(1)
  })
  it('short seasons (6–8) pay a little more per round; long seasons less per round, floored', () => {
    expect(prizeLengthScale(6)).toBeGreaterThan(1); expect(prizeLengthScale(8)).toBeGreaterThan(1)
    expect(prizeLengthScale(16)).toBeLessThan(1); expect(prizeLengthScale(24)).toBeGreaterThanOrEqual(0.85)
    for (let i = 1; i < LENGTHS.length; i++) expect(prizeLengthScale(LENGTHS[i])).toBeLessThanOrEqual(prizeLengthScale(LENGTHS[i - 1]))
  })
  it('the title pays more in longer seasons (capped) and entry fees get a season-ticket discount', () => {
    for (let i = 1; i < LENGTHS.length; i++) expect(championshipLengthScale(LENGTHS[i])).toBeGreaterThanOrEqual(championshipLengthScale(LENGTHS[i - 1]))
    expect(championshipLengthScale(60)).toBe(1.6); expect(championshipLengthScale(1)).toBe(0.75)
    expect(entryLengthScale(16)).toBe(0.9); expect(entryLengthScale(24)).toBe(0.85)
  })
  it('reliability: upkeep rises after the 12th event and is capped at +35%', () => {
    expect(wearFactor(0)).toBe(1); expect(wearFactor(12)).toBe(1); expect(wearFactor(20)).toBeCloseTo(1.1, 6); expect(wearFactor(200)).toBe(1.35)
    expect(wearBand(3).tone).toBe('good'); expect(wearBand(20).tone).toBe('warn'); expect(wearBand(100).tone).toBe('bad')
  })
  it('a midfield driver earns a similar amount per round whatever the length (within 25%)', () => {
    for (const tier of [1, 2, 3]) {
      const ref = project(12, tier).perRound
      for (const n of LENGTHS) { const p = project(n, tier).perRound; expect(Math.abs(p - ref) / Math.abs(ref), `tier ${tier} · ${n} rounds`).toBeLessThanOrEqual(0.25) }
    }
  })
  it('a long season is worth more in total than a short one, but never runaway (24 rounds < 2.4× 12 rounds)', () => {
    const s = project(6, 2, 3), m = project(12, 2, 3), l = project(24, 2, 3)
    expect(m.net).toBeGreaterThan(s.net); expect(l.net).toBeGreaterThan(m.net); expect(l.net).toBeLessThan(m.net * 2.4)
  })
  it('season length never costs a back-marker more than a quarter of the entry fee per round versus 12 rounds', () => {
    for (const tier of [1, 2, 3]) {
      const entry = EVENT_TIERS.find((x) => x.tier === tier)!.entry
      const ref = project(12, tier, 12).perRound
      for (const n of LENGTHS) expect(project(n, tier, 12).perRound, `tier ${tier} · ${n} rounds`).toBeGreaterThanOrEqual(ref - 0.25 * entry)
    }
  })
  it('hardship waiver: only when broke, already helped this season, and once per season', () => {
    const base = { credits: 100, total: 900, seasonNo: 2, loanSeason: 2, bailoutSeasons: [], used: [] }
    expect(hardshipEligible(base)).toBe(true)
    expect(hardshipEligible({ ...base, credits: 2000 })).toBe(false)
    expect(hardshipEligible({ ...base, loanSeason: 1 })).toBe(false)
    expect(hardshipEligible({ ...base, loanSeason: null, bailoutSeasons: [2] })).toBe(true)
    expect(hardshipEligible({ ...base, used: [{ season: 2, roundId: 'FIXTURE', at: AT, waived: 500 }] })).toBe(false)
  })
})

describe('B3 nemesis private bet (FIXTURE career)', () => {
  it('records the bet on acceptance (story state) even before any race', () => {
    const st = betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { done: false })])], { recorded: false })
    const out = settleNemesisBet(st, AT)
    expect(betStatus(out).state).toMatch(/open|none/)
  })

  it('a win pays the tier stake, raises reputation and rivalry, sets a flag and sends an email', () => {
    const st = betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { pos: 2, rivalPos: 4 })], { tier: 2 })])
    const out = settleNemesisBet(st, AT)
    const s = storyOf(out)
    expect(s.bet).toMatchObject({ outcome: 'won', myPos: 2, rivalPos: 4, amount: BET_STAKE[2], track: 'FIXTURE Ring 1' })
    expect(out.credits).toBe(5000 + BET_STAKE[2])
    expect(s.flags.nemesisBetWon).toBe(true)
    expect(out.reputation).toBe((st.reputation ?? 0) + 2)
    expect(out.ledger.some((l) => l.ref === 'story:bet:FIXTURE-rival' && l.amount === BET_STAKE[2])).toBe(true)
    expect(out.rivalRoster![0].rivalry).toBe(50)
    expect(buildInbox(out).some((e) => e.id === 'story:bet-outcome')).toBe(true)
    expect(betHeadline(s.bet!)).toMatch(/won/)
    expect(settleNemesisBet(out, AT)).toBe(out) // settled once, never paid twice
  })

  it('a loss (or a DNF) costs the stake, never more than you have', () => {
    const lost = settleNemesisBet(betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { pos: 6, rivalPos: 3 })], { tier: 3 })]), AT)
    expect(storyOf(lost).bet).toMatchObject({ outcome: 'lost', amount: BET_STAKE[3] })
    expect(lost.credits).toBe(5000 - BET_STAKE[3])
    expect(storyOf(lost).flags.nemesisBetLost).toBe(true)
    const dnf = settleNemesisBet(betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { pos: 1, rivalPos: 9, dnf: true })], { tier: 1 })], { credits: 100 }), AT)
    expect(storyOf(dnf).bet).toMatchObject({ outcome: 'lost', dnf: true, amount: 100 })
    expect(dnf.credits).toBe(0)
    expect(betHeadline(storyOf(dnf).bet!)).toMatch(/DNF/)
  })

  it('only races after the acceptance count, and fixture results never decide it', () => {
    const st = betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { pos: 9, rivalPos: 1 }), fixtureRound('FIXTURE-r2', 1, { pos: 1, rivalPos: 2, fixture: true }), fixtureRound('FIXTURE-r3', 2, { pos: 1, rivalPos: 5 })])], { racesAt: 1 })
    const out = settleNemesisBet(st, AT)
    expect(storyOf(out).bet).toMatchObject({ outcome: 'won', roundId: 'FIXTURE-r3' })
  })

  it('called off (no money) when the season ends without a meeting', () => {
    const st = betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { pos: 3, rivalPos: null })], { done: true })])
    const out = settleNemesisBet(st, AT)
    expect(storyOf(out).bet).toMatchObject({ outcome: 'off', amount: 0 })
    expect(out.credits).toBe(5000)
    expect(storyOf(out).flags.nemesisBetOff).toBe(true)
  })

  it('without an accepted bet nothing changes', () => {
    const st = betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { pos: 1, rivalPos: 2 })])])
    const declined = { ...st, story: { ...storyOf(st), dilemmas: { 'd5-wager': { at: AT, choice: 'decline' } }, bet: undefined } } as typeof st
    expect(settleNemesisBet(declined, AT)).toBe(declined)
  })
})
