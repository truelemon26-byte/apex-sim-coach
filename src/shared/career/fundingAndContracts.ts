// Funding, season budgets, scholarships, pay drivers, driver managers, manufacturer academies,
// multi-year contracts & release clauses, reserve/simulator/test roles, seat shootouts, and team orders.
// All real-world sources documented in tools/realism-sources.json.
import type { CareerState } from './engine'
import type { SeriesId } from './catalog'

export interface SeriesBudget {
  series: SeriesId
  seasonEntryFee: number
  perRoundRunningCost: number
  /** Reference note for the real-world cost basis. */
  realWorldRef: string
}

/**
 * Scaled Apex Credits season budgets (entry + per-round running costs).
 * Real-world reference: British F4 reg £27,500 / season £150k-£400k; George Russell £1m over 12 junior years (BBC Sport).
 */
export const SERIES_SEASON_BUDGET: Partial<Record<SeriesId, SeriesBudget>> = {
  kart: { series: 'kart', seasonEntryFee: 400, perRoundRunningCost: 80, realWorldRef: 'National/European karting £15k-£60k/yr (scaled)' },
  hothatch: { series: 'hothatch', seasonEntryFee: 750, perRoundRunningCost: 140, realWorldRef: 'One-make club championship (scaled)' },
  vwclub: { series: 'vwclub', seasonEntryFee: 750, perRoundRunningCost: 140, realWorldRef: 'One-make classic club championship (scaled)' },
  transit: { series: 'transit', seasonEntryFee: 600, perRoundRunningCost: 110, realWorldRef: 'Clubman commercial van trophy (scaled)' },
  offroad: { series: 'offroad', seasonEntryFee: 900, perRoundRunningCost: 160, realWorldRef: 'Club 4x4 trial & raid series (scaled)' },
  pickup: { series: 'pickup', seasonEntryFee: 1000, perRoundRunningCost: 180, realWorldRef: 'Pickup & utility truck trophy (scaled)' },
  suv: { series: 'suv', seasonEntryFee: 1200, perRoundRunningCost: 200, realWorldRef: 'Performance SUV club series (scaled)' },
  supercar: { series: 'supercar', seasonEntryFee: 3000, perRoundRunningCost: 400, realWorldRef: 'Supercar club track championship (scaled)' },
  hypercar: { series: 'hypercar', seasonEntryFee: 5500, perRoundRunningCost: 650, realWorldRef: 'Hypercar invitational track series (scaled)' },
  touring: { series: 'touring', seasonEntryFee: 1800, perRoundRunningCost: 260, realWorldRef: 'National TCR / BTCC budget (scaled)' },
  gt4: { series: 'gt4', seasonEntryFee: 2800, perRoundRunningCost: 380, realWorldRef: 'GT4 customer racing budget (scaled)' },
  gt3: { series: 'gt3', seasonEntryFee: 4500, perRoundRunningCost: 550, realWorldRef: 'GT3 Pro-Am / Pro budget (scaled)' },
  lmp3: { series: 'lmp3', seasonEntryFee: 3600, perRoundRunningCost: 480, realWorldRef: 'ELMS / Le Mans Cup LMP3 (scaled)' },
  lmp2: { series: 'lmp2', seasonEntryFee: 6000, perRoundRunningCost: 700, realWorldRef: 'ELMS / WEC LMP2 budget (scaled)' },
  endurance: { series: 'endurance', seasonEntryFee: 8500, perRoundRunningCost: 900, realWorldRef: 'WEC Hypercar / factory endurance (scaled)' },
  rally: { series: 'rally', seasonEntryFee: 1500, perRoundRunningCost: 250, realWorldRef: 'National to WRC rally budget (scaled)' },
  formula: { series: 'formula', seasonEntryFee: 3200, perRoundRunningCost: 350, realWorldRef: 'British F4 2026 reg £27,500; full season £150k-£400k (scaled)' },
  f3: { series: 'f3', seasonEntryFee: 6500, perRoundRunningCost: 600, realWorldRef: 'FIA F3 season budget ~€1m (scaled)' },
  f2: { series: 'f2', seasonEntryFee: 12000, perRoundRunningCost: 950, realWorldRef: 'FIA F2 season budget ~€2m-€2.5m (scaled)' },
  f1: { series: 'f1', seasonEntryFee: 0, perRoundRunningCost: 0, realWorldRef: 'F1 seats are team-funded (unless pay-driver contribution)' }
}

export function seasonBudgetFor(series: SeriesId, rounds: number, academySupportPct = 0, scholarshipCredit = 0): {
  grossEntry: number
  grossRunning: number
  grossTotal: number
  academyDiscount: number
  scholarshipApplied: number
  netSeasonCost: number
} {
  const b = SERIES_SEASON_BUDGET[series] ?? { series, seasonEntryFee: 500, perRoundRunningCost: 100, realWorldRef: 'Clubman estimate' }
  const grossEntry = b.seasonEntryFee
  const grossRunning = b.perRoundRunningCost * Math.max(1, rounds)
  const grossTotal = grossEntry + grossRunning
  const academyDiscount = Math.round(grossTotal * Math.min(0.8, Math.max(0, academySupportPct)))
  const afterAcademy = Math.max(0, grossTotal - academyDiscount)
  const scholarshipApplied = Math.min(afterAcademy, Math.max(0, scholarshipCredit))
  return {
    grossEntry,
    grossRunning,
    grossTotal,
    academyDiscount,
    scholarshipApplied,
    netSeasonCost: Math.max(0, afterAcademy - scholarshipApplied)
  }
}

export interface ScholarshipAward {
  id: string
  name: string
  body: string
  amount: number
  includesF1Test: boolean
  reason: string
  awardedAt: string
  claimed: boolean
}

export interface DriverManagerDef {
  id: 'junior-agent' | 'paddock-manager' | 'super-agent'
  name: string
  role: string
  hiringFee: number
  commissionPct: number
  negotiationBonus: number
  sponsorLeadBonus: number
  description: string
}

export const DRIVER_MANAGERS: DriverManagerDef[] = [
  {
    id: 'junior-agent',
    name: 'Callum Reid Management',
    role: 'Junior Driver Agent',
    hiringFee: 1500,
    commissionPct: 0.05,
    negotiationBonus: 0.1,
    sponsorLeadBonus: 0.08,
    description: 'Finds junior funded seats, negotiates basic retainers, and handles club/national team introductions.'
  },
  {
    id: 'paddock-manager',
    name: 'Vanguard Motorsport Management',
    role: 'Paddock Driver Manager',
    hiringFee: 5000,
    commissionPct: 0.1,
    negotiationBonus: 0.2,
    sponsorLeadBonus: 0.15,
    description: 'Experienced European/GT/F3-F2 management. Unlocks academy shootouts, multi-year terms and better pay-seat rates.'
  },
  {
    id: 'super-agent',
    name: 'All-Road Grand Prix Management',
    role: 'FIA Paddock Super-Agent',
    hiringFee: 14000,
    commissionPct: 0.15,
    negotiationBonus: 0.3,
    sponsorLeadBonus: 0.25,
    description: 'Top-tier F1/WEC representation. Maximises salary, negotiates favourable release clauses, and opens factory doors.'
  }
]

export interface ManufacturerAcademyDef {
  id: string
  name: string
  parentTeam: string
  logoKey: string
  budgetSupportPct: number
  prioritySeries: SeriesId[]
  description: string
}

export const MANUFACTURER_ACADEMIES: ManufacturerAcademyDef[] = [
  {
    id: 'ferrari-fda',
    name: 'Ferrari Driver Academy',
    parentTeam: 'Scuderia Ferrari',
    logoKey: 'ferrari',
    budgetSupportPct: 0.55,
    prioritySeries: ['formula', 'f3', 'f2', 'f1', 'gt3', 'endurance'],
    description: 'Maranello junior programme founded in 2009. Funds junior seasons and provides simulator & Fiorano test days.'
  },
  {
    id: 'redbull-junior',
    name: 'Red Bull Junior Team',
    parentTeam: 'Oracle Red Bull Racing',
    logoKey: 'redbull',
    budgetSupportPct: 0.65,
    prioritySeries: ['formula', 'f3', 'f2', 'f1'],
    description: 'High-support, high-expectation junior programme with direct pathway to F1 seats.'
  },
  {
    id: 'mercedes-junior',
    name: 'Mercedes-AMG Junior Programme',
    parentTeam: 'Mercedes-AMG Petronas F1 Team',
    logoKey: 'mercedes',
    budgetSupportPct: 0.55,
    prioritySeries: ['kart', 'formula', 'f3', 'f2', 'f1', 'gt3'],
    description: 'Brackley driver development covering karting through F1 with simulator duties.'
  },
  {
    id: 'mclaren-ddp',
    name: 'McLaren Driver Development Programme',
    parentTeam: 'McLaren Formula 1 Team',
    logoKey: 'mclaren',
    budgetSupportPct: 0.5,
    prioritySeries: ['formula', 'f3', 'f2', 'f1', 'gt3'],
    description: 'Woking talent pipeline offering simulator sessions, TPC tests and seat pathways.'
  },
  {
    id: 'alpine-academy',
    name: 'Alpine Academy',
    parentTeam: 'BWT Alpine F1 Team',
    logoKey: 'alpine',
    budgetSupportPct: 0.45,
    prioritySeries: ['formula', 'f3', 'f2', 'f1', 'endurance'],
    description: 'Enstone junior academy linking single-seaters and FIA WEC Hypercar.'
  },
  {
    id: 'williams-academy',
    name: 'Williams Racing Driver Academy',
    parentTeam: 'Atlassian Williams Racing',
    logoKey: 'williams',
    budgetSupportPct: 0.45,
    prioritySeries: ['kart', 'formula', 'f3', 'f2', 'f1'],
    description: 'Grove development programme with FP1 outing opportunities.'
  }
]

export interface AcademyMembership {
  academyId: string
  name: string
  joinedAt: string
  budgetSupportPct: number
  poorSeasonsInRow: number
  status: 'active' | 'warning' | 'dropped'
}

export interface ReserveContract {
  teamId: string
  teamName: string
  series: SeriesId
  retainerPerRound: number
  simSessionsCompleted: number
  fp1SessionsCompleted: number
  standInRaces: number
  signedAt: string
}

export interface ShootoutInvite {
  id: string
  title: string
  organiser: string
  targetSeries: SeriesId
  academyId?: string
  scholarshipAmount?: number
  referenceLapMs: number
  lapsRequired: number
  status: 'pending' | 'passed' | 'failed'
  score?: number
  issuedAt: string
}

export type TeamOrderKind = 'hold_position' | 'swap_positions' | 'let_teammate_pass'

export interface ActiveTeamOrder {
  id: string
  roundId: string
  kind: TeamOrderKind
  teammateName: string
  briefing: string
  /** Explicit disclosure: AC AI cannot be scripted; compliance is judged post-race from finishing order. */
  simNote: string
  resolved?: { obeyed: boolean; trustDelta: number; summary: string }
}

export interface FundingContractsState {
  managerId: DriverManagerDef['id'] | null
  academy: AcademyMembership | null
  scholarships: ScholarshipAward[]
  reserveRole: ReserveContract | null
  shootouts: ShootoutInvite[]
  activeOrder: ActiveTeamOrder | null
  teamTrust: number
  payDriverSeatActive?: { teamName: string; series: SeriesId; seasonFeePaid: number } | null
}

export const defaultFundingState = (): FundingContractsState => ({
  managerId: null,
  academy: null,
  scholarships: [],
  reserveRole: null,
  shootouts: [],
  activeOrder: null,
  teamTrust: 50,
  payDriverSeatActive: null
})

export const managerById = (id: string | null | undefined): DriverManagerDef | null =>
  DRIVER_MANAGERS.find(m => m.id === id) ?? null

export const academyById = (id: string | null | undefined): ManufacturerAcademyDef | null =>
  MANUFACTURER_ACADEMIES.find(a => a.id === id) ?? null

/** Evaluate whether the driver earned a scholarship (BRDC Award / junior bursary) after a season or shootout. */
export function evaluateScholarshipOffer(st: CareerState, at: string): ScholarshipAward | null {
  const existing = st.funding?.scholarships ?? []
  const last = st.seasons.filter(s => s.done).at(-1)
  if (!last) return null
  const pos = last.finalPosition ?? 99
  if (pos > 3) return null

  if ((last.series === 'formula' || last.series === 'f3') && !existing.some(s => s.id === 'brdc-award')) {
    return {
      id: 'brdc-award',
      name: 'Silverstone Autosport BRDC Young Driver Award',
      body: 'British Racing Drivers’ Club',
      amount: 25000,
      includesF1Test: true,
      reason: `Top-3 finish (P${pos}) in ${last.series.toUpperCase()} — funded next-season grant plus an F1 evaluation test day.`,
      awardedAt: at,
      claimed: false
    }
  }
  if (last.series === 'kart' && !existing.some(s => s.id === 'kart-bursary')) {
    return {
      id: 'kart-bursary',
      name: 'National Motorsport Academy Karting Bursary',
      body: 'Motorsport UK Academy',
      amount: 4500,
      includesF1Test: false,
      reason: `P${pos} finish in Karting — contributes toward your step up to Junior Formula (F4) or Touring.`,
      awardedAt: at,
      claimed: false
    }
  }
  if ((last.series === 'gt4' || last.series === 'touring') && !existing.some(s => s.id === 'gt-grant')) {
    return {
      id: 'gt-grant',
      name: 'Manufacturer GT Young Driver Grant',
      body: 'SRO Motorsport Group',
      amount: 14000,
      includesF1Test: false,
      reason: `P${pos} finish in ${last.series.toUpperCase()} — funding support for GT3 / Endurance progression.`,
      awardedAt: at,
      claimed: false
    }
  }
  return null
}

/** Score a 5-lap evaluation shootout (BRDC / Academy style) on pace & consistency. */
export function evaluateShootoutRun(
  lapsMs: number[],
  referenceLapMs: number,
  invalidLaps = 0
): { passed: boolean; score: number; bestMs: number; avgMs: number; spreadMs: number; verdict: string } {
  const valid = lapsMs.filter(x => Number.isFinite(x) && x > 0)
  if (valid.length < 3) {
    return { passed: false, score: 0, bestMs: 0, avgMs: 0, spreadMs: 0, verdict: 'Incomplete shootout: at least 3 valid timed laps are required.' }
  }
  const bestMs = Math.min(...valid)
  const avgMs = valid.reduce((a, b) => a + b, 0) / valid.length
  const variance = valid.reduce((acc, x) => acc + (x - avgMs) ** 2, 0) / valid.length
  const spreadMs = Math.sqrt(variance)

  const paceRatio = referenceLapMs / bestMs // >= 1.0 means at or faster than benchmark
  const paceScore = Math.max(0, Math.min(60, Math.round(paceRatio * 55)))
  const consistencyScore = Math.max(0, Math.min(30, Math.round(30 - (spreadMs / referenceLapMs) * 600)))
  const disciplineScore = Math.max(0, 10 - invalidLaps * 5)
  const score = Math.min(100, paceScore + consistencyScore + disciplineScore)
  const passed = score >= 70
  return {
    passed,
    score,
    bestMs: Math.round(bestMs),
    avgMs: Math.round(avgMs),
    spreadMs: Math.round(spreadMs),
    verdict: passed
      ? `Evaluation passed (${score}/100): pace and lap-to-lap consistency met team benchmark.`
      : `Evaluation short of benchmark (${score}/100): improve best lap or reduce spread.`
  }
}

/** Build a realistic pay-driver (funded seat) offer for a team when merit criteria aren't fully met. */
export function buildPayDriverOffer(params: {
  series: SeriesId
  teamId: string
  teamName: string
  seasonContribution: number
  lengthSeasons?: number
  managerBonus?: number
}) {
  const discount = Math.min(0.25, params.managerBonus ?? 0)
  const netContribution = Math.round(params.seasonContribution * (1 - discount))
  return {
    id: `pay-seat:${params.series}:${params.teamId}`,
    series: params.series,
    teamId: params.teamId,
    teamName: params.teamName,
    seatType: 'pay' as const,
    salary: 0,
    seasonContribution: netContribution,
    lengthSeasons: params.lengthSeasons ?? 1,
    optionYear: false,
    releaseClauseFee: Math.round(netContribution * 0.35),
    initialTrustPenalty: -15,
    note: `Funded seat: bring ${netContribution.toLocaleString()} Cr from credits, sponsors, or scholarship. Lower initial team trust until results prove pace.`
  }
}

/** Create a pre-race team order when contracted with a teammate. */
export function createTeamOrder(roundId: string, kind: TeamOrderKind, teammateName: string): ActiveTeamOrder {
  const briefings: Record<TeamOrderKind, string> = {
    hold_position: `Team Order: Hold station behind ${teammateName} if running nose-to-tail in the final stint. Do not risk team contact.`,
    swap_positions: `Team Order: ${teammateName} is leading the team's championship push. Finish behind ${teammateName} if on the same strategy.`,
    let_teammate_pass: `Team Order: Give ${teammateName} priority on track and avoid defending aggressively against your teammate.`
  }
  return {
    id: `order:${roundId}`,
    roundId,
    kind,
    teammateName,
    briefing: briefings[kind],
    simNote: 'Note: Assetto Corsa AI cannot be scripted to obey team orders. Your compliance is judged post-race from the finishing order in race_out.json.'
  }
}

/** Evaluate compliance with a team order post-race using finishing positions. */
export function resolveTeamOrder(order: ActiveTeamOrder, playerPos: number, teammatePos: number): {
  obeyed: boolean
  trustDelta: number
  summary: string
} {
  // If player finished behind teammate (or teammate DNF'd/far behind >4 places away), order is satisfied
  const obeyed = playerPos > teammatePos || (teammatePos - playerPos > 4)
  if (obeyed) {
    return {
      obeyed: true,
      trustDelta: 8,
      summary: `Team order respected (P${playerPos} vs ${order.teammateName} P${teammatePos}). Team trust +8.`
    }
  }
  return {
    obeyed: false,
    trustDelta: -12,
    summary: `Team order ignored (finished P${playerPos} ahead of ${order.teammateName} P${teammatePos}). Team trust -12.`
  }
}

/** Calculate release clause buyout cost to exit a multi-year contract early. */
export function releaseClauseCost(contract: { salary?: number; lengthSeasons?: number; seasonsCompleted?: number; releaseClauseFee?: number } | null | undefined): number {
  if (!contract) return 0
  if (typeof contract.releaseClauseFee === 'number' && contract.releaseClauseFee >= 0) return contract.releaseClauseFee
  const remaining = Math.max(1, (contract.lengthSeasons ?? 1) - (contract.seasonsCompleted ?? 0))
  return Math.max(1000, Math.round(Math.abs(contract.salary ?? 1500) * remaining * 3))
}
