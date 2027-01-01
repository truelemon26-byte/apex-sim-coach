// @ts-nocheck
import { allCareerCars } from './mapping'
import { canEnterTournamentAlongsideFormula } from './formulaCalendar'
import { tx } from './engine'
export var ENDURANCE_CUPS = [{
  id: "24",
  name: "24 Hour Endurance",
  hours: 24,
  raceHours: 2.4,
  raceMinutes: 144,
  rounds: 10,
  pitIntervalMin: 60,
  entryFee: 2800,
  winPrize: 22e3,
  seasonPrize: 8e4,
  colour: "#c084fc",
  trackName: "Spa"
}, {
  id: "48",
  name: "48 Hour Endurance",
  hours: 48,
  raceHours: 4.8,
  raceMinutes: 288,
  rounds: 10,
  pitIntervalMin: 60,
  entryFee: 4800,
  winPrize: 4e4,
  seasonPrize: 15e4,
  colour: "#818cf8",
  trackName: "Spa"
}, {
  id: "72",
  name: "72 Hour Endurance",
  hours: 72,
  raceHours: 7.2,
  raceMinutes: 432,
  rounds: 10,
  pitIntervalMin: 60,
  entryFee: 7200,
  winPrize: 65e3,
  seasonPrize: 24e4,
  colour: "#f472b6",
  trackName: "Spa"
}];
export var enduranceCupById = id => ENDURANCE_CUPS.find(c => c.id === id);
export var enduranceOf = st => st.endurance ?? {
  seasons: []
};
export var activeEndurance = st => enduranceOf(st).seasons.find(s => !s.done) ?? null;
/** BTCC touring cars and GT4 / GT3 cars may enter the Endurance Series. */
export function isEnduranceSeriesCar(car) {
  return car.series === "touring" || car.series === "gt4" || car.series === "gt3" || car.series === "lmp3" || car.series === "lmp2" || car.series === "endurance" || car.class === "gt3" || car.class === "gt4" || car.class === "gte" || car.class === "gt2" || car.class === "gt1" || car.class === "touring" || car.class === "lmp3" || car.class === "lmp2" || car.class === "lmp1" || car.class === "lmh" || car.class === "lmdh";
}
export function ownedEnduranceCars(st) {
  const catalog = allCareerCars(st.modList);
  return st.cars.map(c => catalog.find(x => x.id === c.carId)).filter(c => !!c && isEnduranceSeriesCar(c));
}
export function enduranceEligible(st, cupId, at) {
  const cup = enduranceCupById(cupId);
  if (!cup) return {
    ok: false,
    reason: "Unknown endurance cup."
  };
  if (!ownedEnduranceCars(st).length) return {
    ok: false,
    reason: "Own a BTCC or GT car before entering the Endurance Series."
  };
  if (activeEndurance(st)) return {
    ok: false,
    reason: "An endurance cup is already running."
  };
  const checkDate = st.calendar?.date ?? at;
  if (checkDate) {
    const clash = canEnterTournamentAlongsideFormula(st.seasons, [{
      date: checkDate,
      name: cup.name
    }]);
    if (!clash.ok) return {
      ok: false,
      reason: clash.reason
    };
  }
  if (st.credits < cup.entryFee) return {
    ok: false,
    reason: `Entry is ${cup.entryFee.toLocaleString("en-GB")} AC¢.`
  };
  return {
    ok: true,
    reason: `${cup.raceHours} hour races · pit every hour`
  };
}
export function startEndurance(st, cupId, at = (/* @__PURE__ */new Date()).toISOString()) {
  const gate = enduranceEligible(st, cupId, at);
  if (!gate.ok) throw new Error(gate.reason);
  const cup = enduranceCupById(cupId);
  const car = ownedEnduranceCars(st)[0];
  const rounds = Array.from({
    length: cup.rounds
  }, (_, i) => ({
    id: `e-${cupId}-${i + 1}`,
    index: i + 1,
    status: "upcoming"
  }));
  const season = {
    id: `endurance-${cupId}-${enduranceOf(st).seasons.length + 1}`,
    cup: cupId,
    carId: car.id,
    startedAt: at,
    rounds,
    done: false
  };
  return {
    ...tx(st, -cup.entryFee, "entry", `${cup.name} entry`, season.id, at),
    endurance: {
      seasons: [...enduranceOf(st).seasons, season]
    }
  };
}
export var POINTS = [0, 10, 8, 6, 5, 4, 3, 2, 1];
export function enduranceSeasonPoints(season) {
  return season.rounds.reduce((n, r) => n + (r.position && r.position <= 8 ? POINTS[r.position] : 0), 0);
}
/** Record an endurance finish. A win pays the race prize. Winning the season pays the large championship prize. */
export function settleEnduranceRound(st, roundId, position, at = (/* @__PURE__ */new Date()).toISOString()) {
  if (!Number.isInteger(position) || position < 1) throw new Error("An endurance result needs a finishing position.");
  const seasons = enduranceOf(st).seasons.map(s => ({
    ...s,
    rounds: s.rounds.map(r => ({
      ...r
    }))
  }));
  const season = seasons.find(s => s.rounds.some(r => r.id === roundId));
  const round = season?.rounds.find(r => r.id === roundId);
  if (!season || !round) throw new Error("That endurance round is not on the calendar.");
  if (round.status === "done") throw new Error("That endurance round is already settled.");
  if (season.rounds.find(r => r.status !== "done")?.id !== round.id) throw new Error("Settle the next endurance round first.");
  const cup = enduranceCupById(season.cup);
  round.status = "done";
  round.position = position;
  round.at = at;
  let nextState = st;
  const trophies = [...st.trophies];
  if (position === 1) {
    nextState = tx(nextState, cup.winPrize, "prize", `${cup.name} race win`, round.id, at);
    trophies.push({
      id: `tr-end-${round.id}`,
      at,
      title: `Win — ${cup.name}`,
      detail: `Round ${round.index} · ${cup.raceHours} hour race`,
      tier: "gold",
      seasonId: season.id,
      award: `endurance/${cup.id}/win`
    });
  }
  if (season.rounds.every(r => r.status === "done")) {
    season.done = true;
    season.champion = enduranceSeasonPoints(season) >= season.rounds.length * 8;
    if (season.champion) {
      nextState = tx(nextState, cup.seasonPrize, "prize", `${cup.name} champion`, season.id, at);
      trophies.push({
        id: `tr-end-season-${season.id}`,
        at,
        title: `${cup.name} champion`,
        detail: `${cup.hours} hour series · Endurance Series trophy`,
        tier: "championship",
        seasonId: season.id,
        award: `endurance/${cup.id}/champion`
      });
    }
  }
  return {
    ...nextState,
    trophies,
    endurance: {
      seasons
    }
  };
}
/** Pit windows for one endurance race: a stop every hour of racing, shared by the player and the AI. */
export function endurancePitWindows(raceMinutes, intervalMin = 60) {
  const out = [];
  for (let t = intervalMin; t < raceMinutes; t += intervalMin) out.push(t);
  return out;
}
