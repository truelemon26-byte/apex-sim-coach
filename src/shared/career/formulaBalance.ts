// @ts-nocheck
import { FORMULA_SERIES_PACE } from './formulaTeamCars'
import { indexAfter, rateAll } from './perf'
export /** Return a copy of the grid where every entry has the same ballast and restrictor. AI level and aggression are untouched. */
function equaliseFormulaGrid(entries, o = {}) {
  const ballastKg = o.ballastKg ?? 0;
  const restrictorPct = o.restrictorPct ?? 0;
  return entries.map(e => ({
    ...e,
    ballastKg,
    restrictorPct
  }));
}
/** Player-side launch balance for a formula round: no upgrade, BoP, engine or map ballast / restrictor. */
export function equalFormulaPlayerBalance(o = {}) {
  return {
    ballastKg: o.ballastKg ?? 0,
    restrictorPct: o.restrictorPct ?? 0
  };
}
export function checkEqualFormulaPerformance(entries, player) {
  const problems = [];
  const all = [...entries.map((e, i) => ({
    who: "car " + (i + 1),
    ballastKg: e.ballastKg ?? 0,
    restrictorPct: e.restrictorPct ?? 0
  })), ...(player ? [{
    who: "player",
    ballastKg: player.ballastKg ?? 0,
    restrictorPct: player.restrictorPct ?? 0
  }] : [])];
  if (!all.length) return {
    ok: true,
    problems
  };
  const b = all[0].ballastKg;
  const r = all[0].restrictorPct;
  for (const x of all) {
    if (x.ballastKg !== b) problems.push(x.who + " has " + x.ballastKg + " kg ballast, expected " + b + " kg.");
    if (x.restrictorPct !== r) problems.push(x.who + " has " + x.restrictorPct + "% restrictor, expected " + r + "%.");
  }
  return {
    ok: problems.length === 0,
    problems
  };
}
/** Wider caps for equalising different formula mods (e.g. different F1 team mods or mixed F2/F3 cars). */
export var FORMULA_BALANCE_CAPS = {
  ballastKg: 180,
  ballastFrac: .22,
  ballastStep: 5,
  restrictorPct: 45,
  restrictorStep: 1,
  maxTotalBallastKg: 250,
  maxTotalRestrictorPct: 50,
  minGapPct: .5
};
export var median = xs => {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n ? n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 : NaN;
};
export var spreadPct = xs => {
  const v = xs.filter(x => x != null && Number.isFinite(x));
  if (v.length < 2) return null;
  const med = median(v);
  return med > 0 ? +((Math.max(...v) - Math.min(...v)) / med * 100).toFixed(1) : null;
};
export function formulaBallastCap(massKg) {
  return Math.floor(Math.min(FORMULA_BALANCE_CAPS.ballastKg, FORMULA_BALANCE_CAPS.ballastFrac * massKg) / FORMULA_BALANCE_CAPS.ballastStep) * FORMULA_BALANCE_CAPS.ballastStep;
}
export function trimFormulaCar(r, target, pace, ref) {
  const paceB = Math.max(0, Math.round(pace.ballastKg));
  const paceR = Math.max(0, Math.round(pace.restrictorPct));
  if (!r || r.index == null || r.quality !== "measured" || !r.massKg || target == null) {
    const b = Math.min(FORMULA_BALANCE_CAPS.maxTotalBallastKg, paceB);
    const x = Math.min(FORMULA_BALANCE_CAPS.maxTotalRestrictorPct, paceR);
    return {
      ballastKg: b,
      restrictorPct: x,
      eqBallastKg: 0,
      eqRestrictorPct: 0,
      index: r?.index ?? null,
      indexAfter: r ? indexAfter(r, b, x) : null,
      quality: r?.quality ?? "none"
    };
  }
  const paceIdx = bopIndex(r, ref) ?? r.index;
  let eqB = 0;
  let eqR = 0;
  if (paceIdx > target * (1 + FORMULA_BALANCE_CAPS.minGapPct / 100)) {
    const need = 2 * Math.log(paceIdx / target);
    const bMax = formulaBallastCap(r.massKg);
    const xMax = FORMULA_BALANCE_CAPS.restrictorPct;
    const lbMax = Math.log((r.massKg + bMax) / r.massKg);
    const lrMax = -Math.log(1 - xMax / 100);
    let lr = Math.min(need * .65, lrMax);
    let lb = Math.min(need - lr, lbMax);
    lr = Math.min(need - lb, lrMax);
    eqB = Math.max(0, Math.min(bMax, Math.round(r.massKg * (Math.exp(lb) - 1) / FORMULA_BALANCE_CAPS.ballastStep) * FORMULA_BALANCE_CAPS.ballastStep));
    eqR = Math.max(0, Math.min(xMax, Math.round((1 - Math.exp(-lr)) * 100 / FORMULA_BALANCE_CAPS.restrictorStep) * FORMULA_BALANCE_CAPS.restrictorStep));
  }
  const totalB = Math.min(FORMULA_BALANCE_CAPS.maxTotalBallastKg, eqB + paceB);
  const totalR = Math.min(FORMULA_BALANCE_CAPS.maxTotalRestrictorPct, eqR + paceR);
  return {
    ballastKg: totalB,
    restrictorPct: totalR,
    eqBallastKg: eqB,
    eqRestrictorPct: eqR,
    index: r.index,
    indexAfter: indexAfter(r, totalB, totalR),
    quality: r.quality
  };
}
/**
* Equalise actual performance across all cars in a formula grid (player + AI) using measured bhp, weight and grip,
* then apply FORMULA_SERIES_PACE on top (so F3 runs slower than F2 while every car in the race stays equal).
*/
export function equaliseFormulaField(o) {
  const normSeries = o.series === "f1" ? "f1" : o.series === "f2" ? "f2" : "f3";
  const pace = FORMULA_SERIES_PACE[normSeries];
  const ratings = o.ratings ?? rateAll([...o.installed]);
  const ratingOf = id => ratings.get(id.toLowerCase());
  const playerRating = ratingOf(o.playerModel);
  const aiRatings = o.aiModels.map(ratingOf);
  const measured = r => !!r && r.quality === "measured" && r.index != null && !!r.massKg;
  const allRatings = [playerRating, ...aiRatings].filter(measured);
  let target = null;
  let refCar;
  if (allRatings.length >= 2) {
    let minCar = allRatings[0];
    let minIdx = minCar.index;
    for (const r of allRatings) if (r.index < minIdx) {
      minIdx = r.index;
      minCar = r;
    }
    refCar = minCar;
    const paces = allRatings.map(r => bopIndex(r, refCar) ?? r.index);
    const floor = Math.max(...paces) * Math.sqrt(1 / (1 + FORMULA_BALANCE_CAPS.ballastFrac) * (1 - FORMULA_BALANCE_CAPS.restrictorPct / 100));
    target = Math.max(Math.min(...paces), floor);
  } else if (allRatings.length === 1) {
    refCar = allRatings[0];
    target = refCar.index;
  }
  const player = trimFormulaCar(playerRating, target, pace, refCar);
  const ai = aiRatings.map(r => trimFormulaCar(r, target, pace, refCar));
  const before = [playerRating, ...aiRatings].filter(measured).map(r => r.index);
  const after = [player, ...ai].filter(a => a.quality === "measured").map(a => a.indexAfter);
  const notes = ["Formula equal-performance grid: every car (yours included) is equalised on bhp, weight and grip."];
  if (pace.restrictorPct > 0 || pace.ballastKg > 0) notes.push(normSeries.toUpperCase() + " series pace applied equally across the field (+" + pace.restrictorPct + "% restrictor, +" + pace.ballastKg + " kg ballast).");
  return {
    target: target != null ? +target.toFixed(1) : null,
    pace: {
      ...pace
    },
    player,
    ai,
    spreadBeforePct: spreadPct(before),
    spreadAfterPct: spreadPct(after),
    notes
  };
}
