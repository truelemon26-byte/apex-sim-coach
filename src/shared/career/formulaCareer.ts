// @ts-nocheck
import { seriesWinsByLevel } from './branches'
import { SERIES, careerCarById } from './catalog'
import { CareerError, newSeason, news, standings, tx } from './engine'
import { isFormulaSeason } from './formulaCalendar'
import { declineTeamOffer, endTeamContract, raceBonuses, signTeamOffer, titleBonus } from './formulaContract'
import { attitudeFromPress, blendStyle, drivingStyleFromTelemetry } from './formulaDriverProfile'
import { teamStrategyFavour, updateDriverStatus } from './formulaDriverStatus'
import { addDaysIso, expireTeamOffers, generateTeamOffers } from './formulaOffers'
import { formulaOfferSeriesEarned, formulaStepEligibility } from './formulaProgression'
import { refreshResolvedCar } from './formulaTeamCars'
import { formulaTeamsFor } from './formulaTeams'
import { allCareerCars } from './mapping'
import { storyOf } from './storyline'
export var EMPTY_FORMULA_CAREER = {
  offers: [],
  contracts: [],
  pressTones: []
};
export var NEUTRAL_STYLE = {
  aggression: 50,
  smoothness: 50,
  braking: 50,
  trailBraking: 50,
  consistency: 50,
  racecraft: 50
};
export function formulaCareerOf(st) {
  const fc = st.formulaCareer;
  if (!fc) return {
    offers: [],
    contracts: [],
    pressTones: []
  };
  return {
    offers: Array.isArray(fc.offers) ? fc.offers : [],
    contracts: Array.isArray(fc.contracts) ? fc.contracts : [],
    ...(fc.status ? {
      status: fc.status
    } : {}),
    ...(fc.style ? {
      style: fc.style
    } : {}),
    pressTones: Array.isArray(fc.pressTones) ? fc.pressTones : [],
    ...(Array.isArray(fc.telemetrySessionIds) ? {
      telemetrySessionIds: fc.telemetrySessionIds
    } : {})
  };
}
export function formulaWinsOf(st) {
  return {
    kart: seriesWinsByLevel(st, "kart"),
    formula: seriesWinsByLevel(st, "formula"),
    f3: seriesWinsByLevel(st, "f3"),
    f2: seriesWinsByLevel(st, "f2")
  };
}
export function activeFormulaContract(st, series) {
  const active = [...formulaCareerOf(st).contracts].reverse().filter(c => c.status === "active");
  if (!series) return active[0] ?? null;
  const norm = series === "formula" ? "f3" : series;
  return active.find(c => c.series === norm || c.series === series) ?? null;
}
/** True when an active signed formula contract covers this series, which lets the player start that series without its licence. */
export function formulaContractCoversSeries(st, series) {
  const norm = series === "formula" ? "f3" : series;
  if (norm !== "f3" && norm !== "f2" && norm !== "f1") return false;
  return formulaCareerOf(st).contracts.some(c => c.status === "active" && (c.series === norm || norm === "f3" && c.series === "formula"));
}
export function hasSignedFormulaSeries(st, series) {
  const norm = series === "formula" ? "f3" : series;
  return formulaCareerOf(st).contracts.some(c => c.series === norm || c.series === series);
}
export function pendingFormulaOffers(st, series) {
  const offers = formulaCareerOf(st).offers.filter(o => o.status === "pending");
  if (!series) return offers;
  const norm = series === "formula" ? "f3" : series;
  return offers.filter(o => o.series === norm || o.series === series);
}
/** Convert a stored telemetry Session (from src/shared/types.ts) into a StyleSessionInput for drivingStyleFromTelemetry. */
export function styleSessionFromStored(session) {
  const laps = (session.laps ?? []).map(l => ({
    time: l.time,
    valid: l.valid,
    kind: l.kind,
    trace: l.trace ? {
      d: l.trace.d,
      speed: l.trace.speed,
      throttle: l.trace.throttle,
      brake: l.trace.brake,
      steer: l.trace.steer,
      lockup: l.trace.lockup,
      wheelspin: l.trace.wheelspin,
      slipAngle: l.trace.slipAngle
    } : void 0,
    stats: l.stats ? {
      fullThrottlePct: l.stats.fullThrottlePct,
      brakingPct: l.stats.brakingPct,
      coastingPct: l.stats.coastingPct,
      maxBrakeG: l.stats.maxBrakeG,
      wheelsOutSamples: l.stats.wheelsOutSamples,
      samples: l.stats.samples,
      positionStart: l.stats.positionStart,
      positionEnd: l.stats.positionEnd
    } : void 0
  }));
  return {
    kind: session.kind ?? "race",
    laps,
    position: session.position,
    gridPosition: session.gridPosition,
    clean: session.clean,
    incidents: session.incidents
  };
}
/** Blend real telemetry sessions into st.formulaCareer.style. */
export function recordTelemetryStyle(st, sessions, weight = .35) {
  if (!sessions.length) return st;
  const res = drivingStyleFromTelemetry(sessions);
  if (res.lapsUsed <= 0) return st;
  const fc = formulaCareerOf(st);
  const w = res.confidence > 0 ? weight : Math.min(weight, .2);
  const nextStyle = blendStyle(fc.style, res.style, w);
  return {
    ...st,
    formulaCareer: {
      ...fc,
      style: nextStyle
    }
  };
}
/** Feed stored Session objects (src/shared/types.ts) into st.formulaCareer.style. */
export function recordStoredSessionsTelemetry(st, sessions, weight = .35) {
  return recordTelemetryStyle(st, sessions.map(styleSessionFromStored), weight);
}
/**
* Blend stored telemetry sessions (src/shared/types.ts Session) into st.formulaCareer.style once each.
* Demo sessions are skipped. Called when career sessions complete, on career load and before a season is finished
* (which is when formula team offers are generated).
*/
export function ingestStoredTelemetrySessions(st, sessions, weight = .35) {
  const fc = formulaCareerOf(st);
  const seen = new Set(fc.telemetrySessionIds ?? []);
  const fresh = sessions.filter(s => !!s && Array.isArray(s.laps) && s.laps.length > 0 && !s.demo && s.sim !== "demo" && (!s.id || !seen.has(s.id)));
  if (!fresh.length) return st;
  const next = recordStoredSessionsTelemetry(st, fresh.map(s => ({
    ...s,
    kind: s.kind ?? s.type ?? "race"
  })), weight);
  const ids = [...(fc.telemetrySessionIds ?? []), ...fresh.map(s => s.id).filter(x => !!x)].slice(-400);
  return {
    ...next,
    formulaCareer: {
      ...formulaCareerOf(next),
      telemetrySessionIds: ids
    }
  };
}
/** Derive telemetry style from a settled career round's recorded laps & outcome when no raw trace was fed separately. */
export function recordRoundTelemetryStyle(st, round, outcome) {
  const sessions = [];
  for (const kind of ["practice", "qualifying", "race"]) {
    const sr = round[kind];
    if (!sr?.laps?.length) continue;
    sessions.push({
      kind,
      laps: sr.laps.map(l => ({
        time: l.time,
        valid: l.valid,
        cuts: l.cuts
      })),
      spread: sr.spread,
      best: sr.best,
      ...(kind === "race" ? {
        position: outcome.position,
        clean: outcome.incidents === 0,
        incidents: outcome.incidents
      } : {})
    });
  }
  if (!sessions.length) sessions.push({
    kind: "race",
    laps: Array.from({
      length: Math.max(1, outcome.cleanLaps)
    }, () => ({
      valid: true
    })),
    spread: outcome.spread,
    position: outcome.position,
    clean: outcome.incidents === 0,
    incidents: outcome.incidents
  });
  return recordTelemetryStyle(st, sessions, .25);
}
/** Record answered press conference tones so attitudeFromPress has data for team offers. */
export function recordPressTones(st, tones) {
  const clean = tones.filter(t => typeof t === "string" && t.length > 0);
  if (!clean.length) return st;
  const fc = formulaCareerOf(st);
  const pressTones = [...(fc.pressTones ?? []), ...clean].slice(-50);
  return {
    ...st,
    formulaCareer: {
      ...fc,
      pressTones
    }
  };
}
/** Build an OfferDriverRecord from the player's career state and the qualifying/completed season. */
export function buildOfferDriverRecord(st, season, finalPos) {
  const doneSeasons = st.seasons.filter(s => s.done && !s.closedEarly);
  const pos = finalPos ?? season?.finalPosition ?? (season ? standings(season).findIndex(x => x.id === "me") + 1 : 1);
  const fieldSize = season ? Math.max(2, season.rivals.length + 1) : 20;
  const seasonRounds = season ? season.rounds.filter(r => r.status === "done" && r.result && !r.result.fixture) : [];
  const wins = seasonRounds.length ? seasonRounds.filter(r => r.result.position === 1).length : st.stats.wins;
  const podiums = seasonRounds.length ? seasonRounds.filter(r => r.result.position <= 3).length : st.stats.podiums;
  const races = seasonRounds.length || st.stats.races;
  return {
    championshipPosition: Math.max(1, pos),
    fieldSize,
    wins,
    podiums,
    races,
    seasonsCompleted: Math.max(1, doneSeasons.length)
  };
}
/** Generate formula team offers for a series and store them in st.formulaCareer.offers. */
export function issueFormulaOffers(st, series, o = {}) {
  let s = o.storedSessions?.length ? recordStoredSessionsTelemetry(st, o.storedSessions) : st;
  const fc = formulaCareerOf(s);
  const at = o.offeredAt ?? (/* @__PURE__ */new Date()).toISOString();
  const generated = generateTeamOffers({
    series,
    record: buildOfferDriverRecord(s, o.season, o.finalPosition),
    style: fc.style ?? NEUTRAL_STYLE,
    attitude: attitudeFromPress({
      tones: fc.pressTones ?? [],
      reputation: s.reputation ?? 0,
      meters: storyOf(s).meters
    }),
    reputation: s.reputation ?? 0,
    offeredAt: at,
    installedCars: o.installedCars,
    excludeTeamIds: o.excludeTeamIds,
    maxOffers: o.maxOffers ?? 4
  });
  const kept = fc.offers.filter(x => x.series !== series || x.status === "accepted");
  return {
    ...s,
    formulaCareer: {
      ...fc,
      offers: [...kept, ...generated]
    }
  };
}
/** Resolve a loaned formula car uid (loan:series:teamId) into its contract, loan and fallback/catalogue CareerCar. */
export function resolveLoanedFormulaCar(st, carUid, installedCars) {
  if (!carUid || !carUid.startsWith("loan:")) return null;
  const contract = [...formulaCareerOf(st).contracts].reverse().find(c => c.car.loanId === carUid);
  if (!contract) return null;
  const catalog = allCareerCars(st.modList);
  const seriesId = contract.series === "f3" || contract.series === "f2" || contract.series === "f1" ? contract.series : "f3";
  const resolvedCar = installedCars?.length ? refreshResolvedCar(contract.car.car, installedCars) : contract.car.car;
  const loan = resolvedCar === contract.car.car ? contract.car : {
    ...contract.car,
    car: resolvedCar
  };
  const fbId = resolvedCar.fallbackCarId;
  const found = (fbId ? catalog.find(c => c.id === fbId) ?? careerCarById(fbId) : null) ?? catalog.find(c => c.series === seriesId) ?? catalog.find(c => c.series === "formula");
  return {
    contract,
    loan,
    careerCar: found ? {
      ...found,
      name: resolvedCar.name,
      series: seriesId,
      ...(seriesId === "f1" ? { era: "2026", dealerHidden: true } : {}),
      ...(resolvedCar.author ? { credit: { ...(found.credit ?? {}), author: resolvedCar.author } } : {})
    } : {
      id: resolvedCar.model ?? loan.loanId,
      name: resolvedCar.name,
      series: seriesId,
      tier: seriesId === "f1" ? 4 : seriesId === "f2" ? 3 : 2,
      era: seriesId === "f1" ? "2026" : "2025",
      class: "formula",
      body: "formula",
      sims: [],
      price: 0,
      drivetrain: "RWD",
      ...(seriesId === "f1" ? { dealerHidden: true } : {}),
      ...(resolvedCar.author ? { credit: { author: resolvedCar.author } } : {})
    },
    model: resolvedCar.model,
    skin: resolvedCar.skin
  };
}
/** Current number 1 / number 2 role for the player's active formula contract. */
export function formulaDriverRole(st, series) {
  const contract = activeFormulaContract(st, series);
  if (!contract) return null;
  const fc = formulaCareerOf(st);
  if (fc.status && fc.status.teamId === contract.teamId) return fc.status.role;
  return contract.role;
}
/** Team strategy favour for the player's active formula contract (or null if not in a formula contract). */
export function formulaStrategyFor(st, series) {
  const role = formulaDriverRole(st, series);
  return role ? teamStrategyFavour(role) : null;
}
/**
* Accept a pending formula team offer:
*  - Signs the contract and records initial number 1 / 2 status
*  - Unlocks the target formula series and grants its required licences
*  - Never calls provideTeamCar and never adds the car to st.cars (loaned team car only)
*  - Starts the formula season with the loaned team car when startSeason options are provided
*/
export function acceptFormulaOffer(st, offerId, o = {}) {
  const at = o.at ?? (/* @__PURE__ */new Date()).toISOString();
  const fc = formulaCareerOf(st);
  const offer = fc.offers.find(x => x.id === offerId);
  if (!offer) throw new CareerError("Unknown formula team offer.");
  let signed;
  try {
    signed = signTeamOffer(offer, fc.offers, {
      at
    });
  } catch (e) {
    throw new CareerError(e.message);
  }
  let contract = signed.contract;
  if (o.installedCars?.length) {
    const refreshed = refreshResolvedCar(contract.car.car, o.installedCars);
    contract = {
      ...contract,
      car: {
        ...contract.car,
        car: refreshed
      }
    };
  }
  const contracts = [...fc.contracts.map(c => c.status === "active" ? endTeamContract(c) : c), contract];
  const ib = st.inbox ?? {
    read: [],
    starred: [],
    archived: [],
    replies: {},
    offers: {}
  };
  const emailId = "team-offer:" + offer.id;
  let next = {
    ...st,
    inbox: {
      ...ib,
      read: ib.read.includes(emailId) ? ib.read : [...ib.read, emailId]
    },
    formulaCareer: {
      ...fc,
      offers: signed.offers,
      contracts,
      status: signed.status
    }
  };
  const seriesName = SERIES.find(x => x.id === offer.series)?.name ?? offer.series.toUpperCase();
  next = news(next, "contract", `Signed with ${offer.teamName} for ${seriesName} (${offer.offeredStatus === "number-1" ? "Number 1" : "Number 2"} driver, ${offer.car.name} supplied by team).`, void 0, at);
  if (o.startSeason && !next.seasons.some(s => !s.done)) {
    const resolved = resolveLoanedFormulaCar(next, contract.car.loanId);
    const seriesId = offer.series === "f3" || offer.series === "f2" || offer.series === "f1" ? offer.series : "f3";
    const defaultTier = seriesId === "f1" ? 4 : seriesId === "f2" ? 3 : 2;
    next = newSeason(next, {
      series: seriesId,
      car: resolved.careerCar,
      carUid: contract.car.loanId,
      tier: o.startSeason.tier ?? defaultTier,
      tracks: o.startSeason.tracks,
      fallback: o.startSeason.fallback ?? false,
      level: o.startSeason.level ?? "semipro",
      startDate: o.startSeason.startDate ?? at.slice(0, 10),
      region: o.startSeason.region,
      seed: o.startSeason.seed
    });
    const started = next.seasons[next.seasons.length - 1];
    if (started) {
      const updatedContracts = formulaCareerOf(next).contracts.map(c => c.id === contract.id ? {
        ...c,
        seasonId: started.id
      } : c);
      next = {
        ...next,
        formulaCareer: {
          ...formulaCareerOf(next),
          contracts: updatedContracts
        }
      };
    }
  }
  return next;
}
/** Decline a pending formula team offer and archive its inbox email. */
export function declineFormulaOffer(st, offerId, at = (/* @__PURE__ */new Date()).toISOString()) {
  const fc = formulaCareerOf(st);
  const offer = fc.offers.find(x => x.id === offerId);
  if (!offer) throw new CareerError("Unknown formula team offer.");
  const offers = declineTeamOffer(fc.offers, offerId);
  const ib = st.inbox ?? {
    read: [],
    starred: [],
    archived: [],
    replies: {},
    offers: {}
  };
  const emailId = "team-offer:" + offerId;
  return news({
    ...st,
    inbox: {
      ...ib,
      read: ib.read.includes(emailId) ? ib.read : [...ib.read, emailId],
      archived: ib.archived.includes(emailId) ? ib.archived : [...ib.archived, emailId]
    },
    formulaCareer: {
      ...fc,
      offers
    }
  }, "info", `Declined ${offer.teamName} formula offer.`, void 0, at);
}
/**
* Expire lapsed formula team offers against a calendar date.
* Never strands the player: if expiring offers would leave an earned (or previously raced) formula series with zero
* pending offers while the player has no active formula contract or season, keeps the most accessible offer open
* (renewed as a development seat with a fresh expiry window) so the ladder can always continue.
*/
export function expireFormulaOffersOnState(st, now) {
  const fc = st.formulaCareer;
  if (!fc?.offers?.length) return st;
  let offers = expireTeamOffers(fc.offers, now);
  const hasActiveContract = fc.contracts.some(c => c.status === "active");
  const hasActiveFormulaSeason = st.seasons.some(s => !s.done && isFormulaSeason(s.series));
  if (!hasActiveContract && !hasActiveFormulaSeason) {
    const earned = new Set(formulaOfferSeriesEarned(formulaWinsOf(st)));
    for (const c of fc.contracts) earned.add(c.series);
    for (const o of fc.offers) earned.add(o.series);
    for (const series of earned) {
      if (series !== "f3" && series !== "f2" && series !== "f1") continue;
      if (offers.some(o => o.series === series && o.status === "pending")) continue;
      const candidates = offers.map((o, idx) => ({
        o,
        idx
      })).filter(({
        o
      }) => o.series === series && (o.status === "expired" || o.status === "declined"));
      if (!candidates.length) continue;
      candidates.sort((a, b) => b.o.tier - a.o.tier || a.o.salary - b.o.salary);
      const keep = candidates[0];
      const freshExpiry = addDaysIso(now, 21);
      offers = offers.map((o, idx) => idx === keep.idx ? {
        ...o,
        status: "pending",
        developmentSeat: true,
        expiresAt: freshExpiry
      } : o);
    }
  }
  if (offers.every((o, i) => o.status === fc.offers[i].status && o.expiresAt === fc.offers[i].expiresAt)) return st;
  return {
    ...st,
    formulaCareer: {
      ...fc,
      offers
    }
  };
}
/**
* Pay formula contract salary & race bonuses and update number 1 / 2 driver status against the teammate
* when a formula round is settled.
*/
export function settleFormulaRound(st, season, round, pos, rivalOrder, at) {
  if (!isFormulaSeason(season.series)) return st;
  const contract = activeFormulaContract(st, season.series);
  if (!contract) return st;
  let s = st;
  if (contract.salary > 0) s = tx(s, contract.salary, "salary", `${contract.teamName} salary (R${round.index})`, round.id, at);
  for (const b of raceBonuses(contract, pos)) if (b.amount > 0) s = tx(s, b.amount, "bonus", `${contract.teamName} ${b.label.toLowerCase()} (R${round.index})`, round.id, at);
  const teammate = season.rivals.find(rv => rv.teamId && rv.teamId === season.playerTeam) ?? season.rivals[0];
  const teammateRace = teammate ? rivalOrder.find(x => x.id === teammate.id)?.position ?? round.rivalResults?.find(x => x.id === teammate.id)?.position ?? null : null;
  const fc = formulaCareerOf(s);
  const prevStatus = fc.status && fc.status.teamId === contract.teamId ? fc.status : {
    teamId: contract.teamId,
    role: contract.role,
    credit: contract.role === "number-1" ? 3 : 0,
    roundsInRole: 0,
    history: []
  };
  const nextStatus = updateDriverStatus(prevStatus, {
    round: round.index,
    playerRace: pos,
    teammateRace,
    teamTrust: storyOf(s).meters.teamTrust
  });
  const updatedContracts = fc.contracts.map(c => c.id === contract.id ? {
    ...c,
    role: nextStatus.role
  } : c);
  s = {
    ...s,
    formulaCareer: {
      ...fc,
      status: nextStatus,
      contracts: updatedContracts
    }
  };
  if (nextStatus.role !== prevStatus.role) s = news(s, "contract", nextStatus.role === "number-1" ? `${contract.teamName} promoted you to Number 1 driver! Strategy and pit priority now favour you.` : `${contract.teamName} moved you to Number 2 driver behind your teammate. Beat them on track to reclaim priority.`, round.id, at);
  return s;
}
/**
* Called at the end of every season (endSeason):
*  - For formula seasons: pays championship title bonus if P1, ends the season's contract, and generates same-series
*    renewal / transfer offers based on performance.
*  - For any qualifying season (kart international win -> F3; F3 all 3 -> F2; F2 all 3 -> F1): generates promotion
*    team offers when earned.
*/
export function handleFormulaSeasonEnd(st, season, pos, completed, at, o = {}) {
  let s = st;
  const offeredSeries = [];
  if (isFormulaSeason(season.series)) {
    const contract = activeFormulaContract(s, season.series);
    const seriesId = season.series === "f3" || season.series === "f2" || season.series === "f1" ? season.series : "f3";
    if (contract) {
      if (completed && pos === 1) {
        const tb = titleBonus(contract, pos);
        if (tb > 0) s = tx(s, tb, "bonus", `${contract.teamName} championship title bonus`, season.id, at);
      }
      const fc = formulaCareerOf(s);
      s = {
        ...s,
        formulaCareer: {
          ...fc,
          contracts: fc.contracts.map(c => c.id === contract.id ? endTeamContract(c) : c)
        }
      };
      const missedBadly = completed && pos > contract.target.championshipPosition + 4;
      s = issueFormulaOffers(s, seriesId, {
        ...o,
        offeredAt: at,
        season,
        finalPosition: pos,
        excludeTeamIds: missedBadly ? [contract.teamId] : o.excludeTeamIds
      });
      offeredSeries.push(seriesId);
    } else if (completed) {
      s = issueFormulaOffers(s, seriesId, {
        ...o,
        offeredAt: at,
        season,
        finalPosition: pos
      });
      offeredSeries.push(seriesId);
    }
  }
  if (completed) {
    const earned = formulaOfferSeriesEarned(formulaWinsOf(s));
    for (const target of earned) {
      if (target !== "f3" && target !== "f2" && target !== "f1") continue;
      const targetSeries = target;
      if (offeredSeries.includes(targetSeries)) continue;
      if (activeFormulaContract(s, targetSeries)) continue;
      if (pendingFormulaOffers(s, targetSeries).length > 0) continue;
      if (hasSignedFormulaSeries(s, targetSeries)) continue;
      s = issueFormulaOffers(s, targetSeries, {
        ...o,
        offeredAt: at,
        season,
        finalPosition: pos
      });
      offeredSeries.push(targetSeries);
    }
  }
  if (offeredSeries.length) {
    const labels = offeredSeries.map(x => x.toUpperCase()).join(" & ");
    s = news(s, "contract", `Formula team offers (${labels}) have arrived in your inbox and Sponsors & Teams tab.`, season.id, at);
  }
  return s;
}
/** Build the formula team roster (10-11 teams, 2 drivers each) so the player has a real teammate on the grid. */
export function formulaSeasonTeams(series, contract) {
  const list = formulaTeamsFor(series === "formula" ? "f3" : series);
  const teams = list.map(t => ({
    id: t.id,
    name: t.name,
    colour: t.colour
  }));
  const teammateName = list.find(t => t.id === contract.teamId)?.drivers[0] ?? `${contract.teamName} Teammate`;
  return {
    teams,
    playerTeam: contract.teamId,
    teammateName
  };
}
/** Map a formula BranchOfferId to its progression step and target series. */
export var FORMULA_BRANCH_STEP = {
  "kart-formula": {
    step: "kart-formula",
    series: "formula"
  },
  "formula-f3": {
    step: "formula-f3",
    series: "f3"
  },
  "kart-f3": {
    step: "kart-f3",
    series: "f3"
  },
  "f3-f2": {
    step: "f3-f2",
    series: "f2"
  },
  "f2-f1": {
    step: "f2-f1",
    series: "f1"
  }
};
export function formulaStepEligible(st, step) {
  return formulaStepEligibility(formulaWinsOf(st))[step].eligible;
}
