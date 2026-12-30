// @ts-nocheck
import { attitudeMatch, clamp100$1, styleMatch } from './formulaDriverProfile'
import { isStrongSigning } from './formulaDriverStatus'
import { resolveTeamCar } from './formulaTeamCars'
import { formulaTeamsFor } from './formulaTeams'
export var OFFER_WEIGHTS = {
  results: .32,
  style: .2,
  attitude: .16,
  reputation: .17,
  experience: .15
};
export var round1 = n => Math.round(n * 10) / 10;
export function addDaysIso(iso, days) {
  const t = new Date(iso).getTime();
  return new Date((Number.isFinite(t) ? t : Date.now()) + days * 864e5).toISOString();
}
export function resultsScore(r) {
  const field = Math.max(2, r.fieldSize ?? 20);
  const pos = Math.max(1, Math.min(field, r.championshipPosition));
  let s = (field - pos) / (field - 1) * 85;
  if (r.races && r.races > 0) s += Math.min(15, ((r.wins ?? 0) * 2 + (r.podiums ?? 0)) / r.races * 15);else if (pos === 1) s += 15;
  return round1(clamp100$1(s));
}
export function experienceFromRecord(r, series) {
  return round1(clamp100$1((series === "f1" ? 45 : series === "f2" ? 25 : 5) + Math.min(6, r.seasonsCompleted ?? 1) * 8 + resultsScore(r) * .15));
}
export function scoreTeamOffer(team, input) {
  const results = resultsScore(input.record);
  const style = styleMatch(input.style, team.preferredStyle);
  const attitude = attitudeMatch(input.attitude, team.preferredAttitude);
  const reputation = round1(clamp100$1(input.reputation));
  const experience = round1(clamp100$1(input.experience ?? experienceFromRecord(input.record, input.series)));
  return {
    results,
    style,
    attitude,
    reputation,
    experience,
    total: round1(results * OFFER_WEIGHTS.results + style * OFFER_WEIGHTS.style + attitude * OFFER_WEIGHTS.attitude + reputation * OFFER_WEIGHTS.reputation + experience * OFFER_WEIGHTS.experience)
  };
}
export function teamMeetsRequirements(team, score) {
  return score.experience >= team.requirements.experience && score.reputation >= team.requirements.reputation;
}
export function salaryFor(team, total) {
  const f = Math.max(0, Math.min(1, (total - 35) / 55));
  return Math.round((team.salary.min + (team.salary.max - team.salary.min) * f) / 50) * 50;
}
export function reasonsFor(team, s, dev) {
  const out = [];
  if (dev) out.push(team.shortName + " offers a development seat to give you a way into " + team.series.toUpperCase() + ".");
  if (s.results >= 75) out.push("Your championship results stood out.");
  if (s.style >= 75) out.push("Your driving style suits " + team.shortName + ": " + team.philosophy);else if (s.style < 50) out.push("Your driving style differs from what " + team.shortName + " prefers.");
  if (s.attitude >= 75) out.push("Your attitude in the press fits the team.");else if (s.attitude < 50) out.push("The team has reservations about your attitude in the press.");
  if (s.reputation >= team.requirements.reputation + 15) out.push("Your reputation is well above what the team asks for.");
  return out;
}
/** Generate the team offers for a formula series. Always returns at least one offer (unless every team is excluded). */
export function generateTeamOffers(input) {
  const exclude = new Set(input.excludeTeamIds ?? []);
  const teams = formulaTeamsFor(input.series).filter(t => !exclude.has(t.id));
  if (!teams.length) return [];
  const scored = teams.map(team => ({
    team,
    score: scoreTeamOffer(team, input)
  }));
  const eligible = scored.filter(x => teamMeetsRequirements(x.team, x.score));
  let chosen;
  if (eligible.length) chosen = eligible.sort((a, b) => b.score.total - a.score.total || a.team.tier - b.team.tier || a.team.id.localeCompare(b.team.id)).slice(0, Math.max(1, input.maxOffers ?? 4)).map(x => ({
    ...x,
    dev: false
  }));else chosen = [{
    ...[...scored].sort((a, b) => a.team.requirements.experience + a.team.requirements.reputation - (b.team.requirements.experience + b.team.requirements.reputation) || b.team.tier - a.team.tier || b.score.total - a.score.total || a.team.id.localeCompare(b.team.id))[0],
    dev: true
  }];
  const expiresAt = addDaysIso(input.offeredAt, input.expiryDays ?? 21);
  return chosen.map(({
    team,
    score,
    dev
  }) => {
    const offeredStatus = !dev && isStrongSigning({
      team,
      score,
      championshipPosition: input.record.championshipPosition
    }) ? "number-1" : "number-2";
    return {
      id: "team-offer:" + input.series + ":" + team.id + ":" + input.offeredAt.slice(0, 10),
      ladder: team.ladder,
      series: team.series,
      teamId: team.id,
      teamName: team.name,
      tier: team.tier,
      salary: dev ? team.salary.min : salaryFor(team, score.total),
      bonuses: {
        ...team.bonuses
      },
      car: resolveTeamCar(team, input.installedCars ?? [], {
        availableCatalogueIds: input.availableCatalogueIds
      }),
      target: {
        ...team.target
      },
      offeredStatus,
      offeredAt: input.offeredAt,
      expiresAt,
      status: "pending",
      score,
      developmentSeat: dev,
      reasons: reasonsFor(team, score, dev)
    };
  });
}
/** Mark pending offers whose expiry has passed. */
export function expireTeamOffers(offers, now) {
  const t = new Date(now).getTime();
  return offers.map(o => o.status === "pending" && new Date(o.expiresAt).getTime() <= t ? {
    ...o,
    status: "expired"
  } : o);
}
export var isTeamOfferOpen = (o, now) => o.status === "pending" && new Date(o.expiresAt).getTime() > new Date(now).getTime();
