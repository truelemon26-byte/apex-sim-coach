// Phase 2 · B3 economy & reliability balance for 6–24 round seasons.
//
// Seasons now run from short club seasons (6–8 rounds, older saves and custom calendars) through the standard 12 up to
// full 16–24 round championships (seasonLength.ts). Before this pass every round paid the same prize whatever the season
// length, so a 24-round Masters season paid twice what a 12-round one did and long seasons ended with runaway bankrolls,
// while a car that raced every weekend cost no more to keep running in round 24 than in round 1. The rules below:
//
//   · Prize per round tapers on long seasons (≤ 14 rounds: unchanged; 16: ×0.94; 20: ×0.82; 21+: ×0.80 floor) and
//     short seasons (≤ 8 rounds) pay ×1.10 so they are still worth entering.
//   · The championship bonus grows with the season instead (12 rounds = ×1, 24 = ×1.6, 6 = ×0.75): the money of a long
//     season is paid for the title fight at the end, which keeps the last rounds financially meaningful.
//   · Long seasons get a season-ticket entry discount (16+ rounds ×0.9, 20+ rounds ×0.85).
//   · Mechanical wear: maintenance rises 1.25% per event after a car's 12th (capped at +35%), so an old car costs more
//     to keep reliable. Upgrading or buying a new car resets the curve (it counts the car's own events).
//   · Hardship waiver: a driver who cannot afford a weekend after already using the season's rookie loan or sponsor
//     bailout gets the entry fee and travel waived once per season by the organisers instead of being locked out of the
//     championship (no unfair bankruptcy mid-season). The waiver is in the ledger like everything else.
//
// All pure: engine.ts applies these to eventCosts, settleRound, endSeason and enterRound.

export const REFERENCE_ROUNDS = 12
export const SHORT_SEASON_MAX = 8
export const NEUTRAL_MAX = 14
export const SHORT_PRIZE_BONUS = 1.1
export const LONG_PRIZE_FLOOR = 0.85
export const WEAR = { freeEvents: 12, perEvent: 0.0125, cap: 0.35 } as const

const rounds = (n: number) => (Number.isFinite(n) && n > 0 ? Math.round(n) : REFERENCE_ROUNDS)

/** Per-round prize multiplier for a season of n rounds. */
export function prizeLengthScale(n: number): number {
  const r = rounds(n)
  if (r <= SHORT_SEASON_MAX) return SHORT_PRIZE_BONUS
  if (r <= NEUTRAL_MAX) return 1
  return +Math.max(LONG_PRIZE_FLOOR, 1 - (r - NEUTRAL_MAX) * 0.015).toFixed(3)
}

/** Championship bonus multiplier: longer seasons pay more for the title. */
export function championshipLengthScale(n: number): number {
  const r = rounds(n)
  return +Math.max(0.75, Math.min(1.6, 1 + (r - REFERENCE_ROUNDS) * 0.05)).toFixed(3)
}

/** Entry fee multiplier (season-ticket discount on long seasons). */
export function entryLengthScale(n: number): number {
  const r = rounds(n)
  return r >= 20 ? 0.85 : r >= 16 ? 0.9 : 1
}

/** Maintenance multiplier from the car's mechanical wear (events raced in it). */
export function wearFactor(events: number): number {
  const e = Number.isFinite(events) ? Math.max(0, events) : 0
  return +(1 + Math.min(WEAR.cap, Math.max(0, e - WEAR.freeEvents) * WEAR.perEvent)).toFixed(4)
}
/** Plain-English wear band for the garage / weekend costs line. */
export function wearBand(events: number): { label: string; tone: 'good' | 'warn' | 'bad' } {
  const f = wearFactor(events)
  return f <= 1 ? { label: 'Fresh', tone: 'good' } : f < 1 + WEAR.cap ? { label: `Worn (+${Math.round((f - 1) * 100)}% upkeep)`, tone: 'warn' } : { label: `Tired (+${Math.round(WEAR.cap * 100)}% upkeep)`, tone: 'bad' }
}

export interface HardshipRecord { season: number; roundId: string; at: string; waived: number }
/** True when the organisers waive this weekend's entry and travel: can't afford it, already used the loan or bailout this season, no waiver yet this season. */
export function hardshipEligible(o: { credits: number; total: number; seasonNo: number; loanSeason: number | null; bailoutSeasons: number[]; used: HardshipRecord[] }): boolean {
  if (o.credits >= o.total) return false
  const helped = o.loanSeason === o.seasonNo || o.bailoutSeasons.includes(o.seasonNo)
  if (!helped) return false
  return !o.used.some((h) => h.season === o.seasonNo)
}

export interface SeasonProjection { rounds: number; prize: number; costs: number; champBonus: number; net: number; perRound: number }
/**
 * Season cash projection for balance checks and the season planner: a driver finishing `position` every round, with the
 * tier's prize table, entry fee and the given per-round running costs (travel, tyres, fuel, maintenance before wear).
 */
export function projectSeason(o: { rounds: number; prizeTable: number[]; entry: number; runningCost: number; position: number; startEvents?: number; champPrize: number; finalPosition?: number }): SeasonProjection {
  const n = rounds(o.rounds)
  const p = o.prizeTable[Math.max(0, Math.min(o.prizeTable.length - 1, o.position - 1))] ?? 0
  let prize = 0, costs = 0
  for (let i = 0; i < n; i++) {
    prize += p * prizeLengthScale(n)
    costs += o.entry * entryLengthScale(n) + o.runningCost * wearFactor((o.startEvents ?? 0) + i)
  }
  const fp = o.finalPosition ?? o.position
  const champBonus = fp <= 3 ? Math.round(o.champPrize * [2, 1.2, 0.8][fp - 1] * championshipLengthScale(n)) : 0
  const net = Math.round(prize - costs + champBonus)
  return { rounds: n, prize: Math.round(prize), costs: Math.round(costs), champBonus, net, perRound: Math.round(net / n) }
}
