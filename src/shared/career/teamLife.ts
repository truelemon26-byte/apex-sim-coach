// v1.5.36 (A3) teams, teammates and seat negotiations.
//
// Teammates: every contract team (catalog.ts TEAMS) has a named teammate. When the season runs team entries (v1.5.1 team
// leagues: season.playerTeam), the teammate is the real AI driver in the other car of the player's team, so the season
// points and the head-to-head come from real results (round.rivalResults vs the player's result). Without team entries the
// teammate is shown by name only: no points are invented.
// Team objectives: the team's clause plus "beat your teammate" and a championship target, checked against real results.
// Seat offers: when a season ends, the current team offers a renewal and other teams that rate you make offers. You can
// accept, negotiate salary or podium bonus once (success depends on your finish, team trust from the storyline and
// reputation; a failed ask makes the offer final), decline, or switch teams. A signed deal sets st.team and st.contract;
// the engine pays the negotiated salary per round and the podium bonus per podium.
import { TEAMS, fmtCr, type TeamDef } from './catalog'
import type { CareerState, Season } from './engine'
import { storyOf } from './storyline'
import { attitudePayFactor, currentAttitude, teamAttitude } from './driverAttitude'

export interface TeammateDef { name: string; bio: string }
export const TEAMMATES: Record<string, TeammateDef> = {
  'rw-dynamics': { name: 'Gordon Shedden', bio: 'Team Dynamics driver. Knows every kerb and every mechanic by name.' },
  'rw-wsr': { name: 'Colin Turkington', bio: 'West Surrey Racing. Ruthless on the brakes.' },
  'rw-msport': { name: 'Elfyn Evans', bio: 'M-Sport. Forestry-stage specialist who would rather be sideways.' },
  'rw-motorbase': { name: 'Ash Sutton', bio: 'Motorbase benchmark. Beat him and people notice.' },
  'rw-wrt': { name: 'Dries Vanthoor', bio: 'Team WRT. Fast over one lap, relentless in traffic.' },
  'rw-prema': { name: 'Oliver Bearman', bio: 'PREMA Racing. Junior-formula pace with plenty to prove.' },
  'rw-manthey': { name: 'Kevin Estre', bio: 'Manthey Racing. Double stints at night are his speciality.' },
  'rw-mercedes-f1': { name: 'George Russell', bio: 'Mercedes-AMG Petronas. The team is built around the result.' }
}
export const teammateFor = (teamId: string | null | undefined): TeammateDef | null => (teamId ? TEAMMATES[teamId] ?? null : null)
const teamDef = (id: string | null | undefined): TeamDef | undefined => TEAMS.find((t) => t.id === id)

export interface TeammateView { name: string; bio: string; source: 'league' | 'contract'; points: number | null; myPoints: number; h2h: { me: number; them: number } | null; rounds: number; teamName: string | null }
const realRounds = (se: Season) => se.rounds.filter((r) => r.status === 'done' && r.result && !r.result.fixture)
/** The player's teammate this season: the real AI in the other team car, or the contract team's named driver (no invented points). */
export function teammateView(st: CareerState, season?: Season | null): TeammateView | null {
  const se = season ?? st.seasons.find((s) => !s.done) ?? st.seasons.at(-1) ?? null
  const contract = teamDef(st.team?.id)
  const mate = se?.playerTeam ? se.rivals.find((r) => r.teamId === se.playerTeam) : undefined
  if (se && mate) {
    let me = 0, them = 0
    for (const r of realRounds(se)) {
      const rr = r.rivalResults?.find((x) => x.id === mate.id)
      if (!rr || !r.result) continue
      if (r.result.position < rr.position) me++; else if (rr.position < r.result.position) them++
    }
    const teamName = se.teams?.find((t) => t.id === se.playerTeam)?.name ?? contract?.name ?? null
    return { name: mate.name, bio: contract ? teammateFor(contract.id)?.bio ?? 'Your team-mate in the other car.' : 'Your team-mate in the other car.', source: 'league', points: mate.points, myPoints: se.points, h2h: { me, them }, rounds: realRounds(se).length, teamName }
  }
  if (contract) { const t = teammateFor(contract.id)!; return { name: t.name, bio: t.bio, source: 'contract', points: null, myPoints: se?.points ?? 0, h2h: null, rounds: se ? realRounds(se).length : 0, teamName: contract.name } }
  return null
}

export interface TeamObjective { id: string; label: string; status: string; ok: boolean | null }
/** The team's objectives for the current season, checked against real results (null = not decided yet). */
export function teamObjectives(st: CareerState): TeamObjective[] {
  const t = teamDef(st.team?.id)
  if (!t) return []
  const se = st.seasons.find((s) => !s.done) ?? st.seasons.at(-1)
  const rounds = se ? realRounds(se) : []
  const done = !!se?.done
  const pos = se ? 1 + se.rivals.filter((r) => r.points > se.points).length : 0
  const target = t.minGrade >= 4 ? 3 : t.minGrade >= 3 ? 5 : 8
  const incidents = rounds.filter((r) => r.result && !r.result.clean).length
  const dnfs = rounds.filter((r) => r.result?.dnf).length
  const mate = teammateView(st, se)
  const out: TeamObjective[] = [
    { id: 'championship', label: `Finish the championship in the top ${target}`, status: se ? `Currently P${pos}` : 'No season yet', ok: se ? (done ? pos <= target : null) : null },
    { id: 'clean', label: 'No more than 2 races with incidents', status: `${incidents} so far`, ok: incidents > 2 ? false : done ? true : null },
    { id: 'reliability', label: 'Bring the car home: no more than 1 DNF', status: `${dnfs} DNF${dnfs === 1 ? '' : 's'}`, ok: dnfs > 1 ? false : done ? true : null }
  ]
  if (mate?.source === 'league' && mate.points != null) out.unshift({ id: 'teammate', label: `Beat ${mate.name} in the standings`, status: `${mate.myPoints} pts vs ${mate.points} pts`, ok: done ? mate.myPoints > mate.points : null })
  return out
}

// ───────────────────────────── seat offers at season end

export interface SeatOffer { id: string; teamId: string; teamName: string; colour: string; kind: 'renewal' | 'new'; salary: number; podiumBonus: number; status: 'open' | 'negotiated' | 'firm' | 'accepted' | 'declined'; note: string }
export interface SeatTalks { seasonId: string; offers: Record<string, { status: SeatOffer['status']; salary: number; podiumBonus: number; at: string }> }
export interface Contract { teamId: string; salary: number; podiumBonus: number; since: string; seasonId: string }
export class SeatError extends Error {}
const fail = (m: string): never => { throw new SeatError(m) }
const grade = (st: CareerState) => Math.max(0, ...st.licences.map((id) => ({ novice: 1, club: 2, national: 3, international: 4, 'rally-novice': 1, 'rally-club': 2, 'rally-national': 3 } as Record<string, number>)[id] ?? 0))
function hashUnit(s: string): number { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return ((h >>> 0) % 10000) / 10000 }

/** The last finished season (offers are made for the season after it) or null. */
const lastDone = (st: CareerState) => [...st.seasons].reverse().find((s) => s.done && realRounds(s).length > 0) ?? null
/** Offers on the table after a finished season (renewal from the current team + up to 3 teams that rate you). */
export function seatOffers(st: CareerState): SeatOffer[] {
  const se = lastDone(st)
  if (!se || st.seasons.some((s) => !s.done)) return []
  const pos = se.finalPosition ?? 1 + se.rivals.filter((r) => r.points > se.points).length
  const talks = st.seatTalks?.seasonId === se.id ? st.seatTalks.offers : {}
  const g = grade(st)
  const perf = Math.max(0.85, Math.min(1.35, 1.25 - (pos - 1) * 0.05))
  const out: SeatOffer[] = []
  const cur = teamDef(st.team?.id)
  if (cur) {
    // v1.5.38 audit: the renewal is rated on your current pay but kept within 0.85×–2× the team's standard salary. It used
    // to compound (up to ×1.35 per season, plus +15% per negotiation) with no ceiling, so long careers inflated without limit.
    const prev = st.contract?.teamId === cur.id ? st.contract.salary : cur.salary
    const fit = attitudePayFactor(currentAttitude(st), teamAttitude(cur.id))
    const base = Math.round(clampSalary(cur, prev * perf * fit) / 50) * 50
    const tk = talks[cur.id]
    out.push({ id: cur.id, teamId: cur.id, teamName: cur.name, colour: cur.colour, kind: 'renewal', salary: tk?.salary ?? base, podiumBonus: tk?.podiumBonus ?? Math.round(cur.salary * 0.5 * fit / 50) * 50, status: tk?.status ?? 'open', note: `Renewal after P${pos} in Season ${se.number}` })
  }
  const rate = pos <= 3 ? 3 : pos <= 6 ? 2 : pos <= 9 ? 1 : 0
  const others = TEAMS.filter((t) => t.id !== cur?.id && g >= t.minGrade).sort((a, b) => b.salary - a.salary).slice(0, rate)
  for (const t of others) {
    const tk = talks[t.id]
    const fit = attitudePayFactor(currentAttitude(st), teamAttitude(t.id))
    out.push({ id: t.id, teamId: t.id, teamName: t.name, colour: t.colour, kind: 'new', salary: tk?.salary ?? Math.round(t.salary * perf * fit / 50) * 50, podiumBonus: tk?.podiumBonus ?? Math.round(t.salary * 0.4 * fit / 50) * 50, status: tk?.status ?? 'open', note: `${t.name} rate your P${pos} season` })
  }
  return out
}
function withTalk(st: CareerState, seasonId: string, teamId: string, v: SeatTalks['offers'][string]): CareerState {
  const prev = st.seatTalks?.seasonId === seasonId ? st.seatTalks.offers : {}
  return { ...st, seatTalks: { seasonId, offers: { ...prev, [teamId]: v } } }
}
/** Salary band for a team: 0.85× to 2× its standard salary (SALARY_BAND). */
export const SALARY_BAND = { min: 0.85, max: 2 } as const
export const clampSalary = (t: Pick<TeamDef, 'salary'>, salary: number) => Math.max(t.salary * SALARY_BAND.min, Math.min(t.salary * SALARY_BAND.max, salary))
/** Chance an ask succeeds: finish, team trust (storyline) and reputation. Deterministic per offer, so reloading cannot re-roll it. */
export function negotiationChance(st: CareerState, offer: SeatOffer): number {
  const se = lastDone(st)
  const pos = se ? se.finalPosition ?? 1 + se.rivals.filter((r) => r.points > se.points).length : 12
  const trust = storyOf(st).meters.teamTrust
  const p = 0.3 + (pos <= 3 ? 0.25 : pos <= 6 ? 0.1 : 0) + (offer.kind === 'renewal' ? (trust - 50) / 200 : 0) + Math.min(0.15, Math.max(-0.1, (st.reputation ?? 0) / 60))
  return Math.max(0.05, Math.min(0.9, p))
}
/** Ask for more: salary (+15%) or podium bonus (+50%). One ask per offer; a refusal makes the terms final. */
export function negotiateSeat(st: CareerState, teamId: string, ask: 'salary' | 'bonus', at = new Date().toISOString()): { state: CareerState; success: boolean } {
  const se = lastDone(st) ?? fail('Offers come when a season is finished.')
  const o = seatOffers(st).find((x) => x.teamId === teamId) ?? fail('No offer from that team.')
  if (o.status !== 'open') fail(o.status === 'firm' ? 'They will not move on these terms.' : 'You have already negotiated this offer.')
  const success = hashUnit(`${se.id}:${teamId}:${ask}`) < negotiationChance(st, o)
  const salary = success && ask === 'salary' ? Math.round(o.salary * 1.15 / 50) * 50 : o.salary
  const podiumBonus = success && ask === 'bonus' ? Math.round(o.podiumBonus * 1.5 / 50) * 50 : o.podiumBonus
  return { state: withTalk(st, se.id, teamId, { status: success ? 'negotiated' : 'firm', salary, podiumBonus, at }), success }
}
/** Sign an offer: renew or switch teams. Sets st.team + st.contract; the other offers lapse. */
export function acceptSeat(st: CareerState, teamId: string, at = new Date().toISOString()): CareerState {
  const se = lastDone(st) ?? fail('Offers come when a season is finished.')
  const o = seatOffers(st).find((x) => x.teamId === teamId) ?? fail('No offer from that team.')
  if (o.status === 'accepted') fail('Already signed.')
  if (o.status === 'declined') fail('You turned that offer down.')
  let s = withTalk(st, se.id, teamId, { status: 'accepted', salary: o.salary, podiumBonus: o.podiumBonus, at })
  for (const other of seatOffers(st)) if (other.teamId !== teamId && other.status !== 'declined') s = withTalk(s, se.id, other.teamId, { status: 'declined', salary: other.salary, podiumBonus: other.podiumBonus, at })
  const switched = st.team?.id !== teamId
  s = { ...s, team: switched ? { id: teamId, since: at } : st.team, contract: { teamId, salary: o.salary, podiumBonus: o.podiumBonus, since: at, seasonId: se.id } }
  const text = `${switched ? 'Signed for' : 'Contract renewed with'} ${o.teamName}: ${fmtCr(o.salary)} a round + ${fmtCr(o.podiumBonus)} per podium.`
  return { ...s, news: [{ id: `seat-${se.id}-${teamId}`, at, kind: 'contract' as const, text }, ...s.news].slice(0, 200) }
}
export function declineSeat(st: CareerState, teamId: string, at = new Date().toISOString()): CareerState {
  const se = lastDone(st) ?? fail('Offers come when a season is finished.')
  const o = seatOffers(st).find((x) => x.teamId === teamId) ?? fail('No offer from that team.')
  if (o.status === 'accepted') fail('Already signed.')
  return withTalk(st, se.id, teamId, { status: 'declined', salary: o.salary, podiumBonus: o.podiumBonus, at })
}
/** Salary per round for the current team (the negotiated contract when there is one). */
export function contractSalary(st: Pick<CareerState, 'team' | 'contract'>): number {
  const t = teamDef(st.team?.id)
  if (!t) return 0
  return st.contract?.teamId === t.id ? st.contract.salary : t.salary
}
export const podiumBonusFor = (st: Pick<CareerState, 'team' | 'contract'>, position: number) => (st.team && st.contract?.teamId === st.team.id && position >= 1 && position <= 3 ? st.contract.podiumBonus : 0)
