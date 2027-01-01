// @ts-nocheck
export var allThree = w => w.national && w.european && w.international;
export var anyPromotedLevel = w => !!(w.european || w.international);
export var anyLevel = w => !!(w.national || w.european || w.international);
export var missingThree = (w, series) => ["national", "european", "international"].filter(lv => !w[lv]).map(lv => series + " " + lv + " championship");

/**
 * Realistic single-seater progression speed:
 * Real drivers do not win National, European AND International titles at every single tier.
 * Clearing European or International Karting unlocks F4; a Top-3/title in F4 unlocks F3;
 * European/International F3 unlocks F2; European/International F2 (+ 40 FIA Super Licence pts) unlocks F1.
 */
export function formulaStepEligibility(wins) {
  const f4 = wins.formula ?? NO_LEVEL_WINS;
  const kartOk = !!(wins.kart?.international || wins.kart?.european);
  const f4Ok = anyLevel(f4);
  const f3Ok = anyPromotedLevel(wins.f3 ?? NO_LEVEL_WINS);
  const f2Ok = anyPromotedLevel(wins.f2 ?? NO_LEVEL_WINS);
  return {
    "kart-formula": {
      step: "kart-formula",
      offersFor: "formula",
      eligible: kartOk,
      missing: kartOk ? [] : ["European or International kart championship (Top 3 / title)"]
    },
    "formula-f3": {
      step: "formula-f3",
      offersFor: "f3",
      eligible: f4Ok,
      missing: f4Ok ? [] : ["Junior Formula (F4/FR) championship Top 3"]
    },
    // Legacy alias kept for save/caller compatibility
    "kart-f3": {
      step: "kart-f3",
      offersFor: "f3",
      eligible: kartOk,
      missing: kartOk ? [] : ["European or International kart championship (Top 3 / title)"]
    },
    "f3-f2": {
      step: "f3-f2",
      offersFor: "f2",
      eligible: f3Ok,
      missing: f3Ok ? [] : ["European or International F3 championship Top 3"]
    },
    "f2-f1": {
      step: "f2-f1",
      offersFor: "f1",
      eligible: f2Ok,
      missing: f2Ok ? [] : ["European or International F2 championship Top 3 (+ 40 FIA Super Licence points)"]
    }
  };
}

/** Series for which team offers are currently earned. */
export function formulaOfferSeriesEarned(wins) {
  const e = formulaStepEligibility(wins);
  return [...new Set(Object.values(e).filter(x => x.eligible).map(x => x.offersFor))];
}

export var NO_LEVEL_WINS = {
  national: false,
  european: false,
  international: false
};
