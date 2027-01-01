// @ts-nocheck
import { initialDriverStatus } from './formulaDriverStatus'
import { formulaTeamById } from './formulaTeams'
export var LOAN_PREFIX = "loan:";
export function loanedTeamCar(teamId, car) {
  return {
    loanId: LOAN_PREFIX + car.series + ":" + teamId,
    teamId,
    series: car.series,
    car,
    loaned: true,
    owned: false
  };
}
/** Sign a pending, unexpired offer. Throws when the offer is not open. */
export function signTeamOffer(offer, allOffers = [offer], o = {}) {
  const at = o.at ?? (/* @__PURE__ */new Date()).toISOString();
  if (offer.status !== "pending") throw new Error("That team offer is no longer open.");
  if (new Date(offer.expiresAt).getTime() <= new Date(at).getTime()) throw new Error("That team offer has expired.");
  formulaTeamById(offer.teamId);
  const role = o.role ?? offer.offeredStatus;
  const contract = {
    id: "team-contract:" + offer.teamId + ":" + at,
    ladder: offer.ladder,
    series: offer.series,
    teamId: offer.teamId,
    teamName: offer.teamName,
    salary: offer.salary,
    bonuses: {
      ...offer.bonuses
    },
    target: {
      ...offer.target
    },
    signedAt: at,
    seasonId: o.seasonId ?? null,
    status: "active",
    role,
    lengthSeasons: o.lengthSeasons ?? offer.lengthSeasons ?? 2,
    seasonsCompleted: 0,
    optionYear: o.optionYear ?? offer.optionYear ?? true,
    releaseClauseFee: o.releaseClauseFee ?? offer.releaseClauseFee ?? Math.max(2000, Math.round(Math.abs(offer.salary || 2000) * 4)),
    seatType: o.seatType ?? offer.seatType ?? "merit",
    car: loanedTeamCar(offer.teamId, offer.car)
  };
  const offers = allOffers.map(x => x.id === offer.id ? {
    ...x,
    status: "accepted"
  } : x.series === offer.series && x.status === "pending" ? {
    ...x,
    status: "declined"
  } : x);
  return {
    contract,
    status: initialDriverStatus(offer.teamId, role === "number-1"),
    offers
  };
}
export function declineTeamOffer(offers, offerId) {
  return offers.map(x => x.id === offerId && x.status === "pending" ? {
    ...x,
    status: "declined"
  } : x);
}
export var endTeamContract = c => ({
  ...c,
  status: "ended"
});
/** Bonuses earned for one race result. */
export function raceBonuses(c, position) {
  const out = [];
  if (position >= 1 && position <= 3) out.push({
    label: "Podium bonus",
    amount: c.bonuses.podium
  });
  if (position === 1) out.push({
    label: "Win bonus",
    amount: c.bonuses.win
  });
  return out;
}
export var titleBonus = (c, championshipPosition) => championshipPosition === 1 ? c.bonuses.title : 0;
export var FORMULA_SERIES = ["formula", "f3", "f2", "f1"];
export var ids = c => [c.uid, c.loanId, c.carId, c.id, c.model].filter(x => !!x);
export function contractFor(c, ctx) {
  const list = (ctx.contracts ?? []).filter(k => k.status === "active");
  const keys = ids(c).map(x => x.toLowerCase());
  return list.find(k => {
    const car = k.car.car;
    const owned = [k.car.loanId, car.model, car.fallbackCarId].filter(x => !!x).map(x => x.toLowerCase());
    return keys.some(x => owned.includes(x));
  });
}
/** True when the car is a team-supplied (loaned) formula car. */
export function isFormulaTeamCar(c, ctx = {}) {
  if (!c) return false;
  const car = typeof c === "string" ? {
    uid: c,
    carId: c,
    model: c
  } : c;
  if (ids(car).some(x => x.toLowerCase().startsWith("loan:"))) return true;
  if (car.loaned === true && car.owned === false) return true;
  return !!contractFor(car, ctx);
}
export function seriesOf(c, ctx) {
  if (c.series) return c.series;
  const id = c.carId ?? c.id;
  if (id && ctx.seriesOfCarId) return ctx.seriesOfCarId(id) ?? null;
  return null;
}
/** True for any formula-series car (team car or catalogue formula car). */
export function isFormulaSeriesCar(c, ctx = {}) {
  if (!c) return false;
  const car = typeof c === "string" ? {
    carId: c,
    uid: c
  } : c;
  if (isFormulaTeamCar(car, ctx)) return true;
  const s = seriesOf(car, ctx);
  return !!s && FORMULA_SERIES.includes(s);
}
/** Historic single-seaters raced in the Vintage cups. The player buys these himself, so the team-supplied rule does not apply. */
export function isTeamSuppliedOnly(c, ctx) {
  if (!isFormulaSeriesCar(c, ctx)) return false;
  if (isFormulaTeamCar(c, ctx)) return true;
  return !(typeof c === "string" ? c : c?.carId ?? c?.id ?? "").startsWith("vin-");
}
export var allow = {
  ok: true,
  reason: null
};
export var deny = reason => ({
  ok: false,
  reason
});
/** Formula cars can only be offered by teams, never owned. */
export function canOwn(c, ctx = {}) {
  return isTeamSuppliedOnly(c, ctx) ? deny("Formula cars are supplied by your team and cannot be owned.") : allow;
}
export function canUpgrade(c, ctx = {}) {
  return isTeamSuppliedOnly(c, ctx) ? deny("Formula cars have equal performance and cannot be upgraded.") : allow;
}
export function canCustomise(c, ctx = {}) {
  return isFormulaSeriesCar(c, ctx) ? deny("Formula team cars carry the team livery and cannot be customised.") : allow;
}
export function canFreeRoam(c, ctx = {}) {
  return isTeamSuppliedOnly(c, ctx) ? deny("Formula team cars cannot be used in Free Roam.") : allow;
}
export function canSell(c, ctx = {}) {
  return canOwn(c, ctx);
}
