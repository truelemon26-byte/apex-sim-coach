// @ts-nocheck
export var allThree = w => w.national && w.european && w.international;
export var missingThree = (w, series) => ["national", "european", "international"].filter(lv => !w[lv]).map(lv => series + " " + lv + " championship");
export function formulaStepEligibility(wins) {
  const f4 = wins.formula ?? NO_LEVEL_WINS;
  return {
    "kart-formula": {
      step: "kart-formula",
      offersFor: "formula",
      eligible: !!wins.kart.international,
      missing: wins.kart.international ? [] : ["International kart championship"]
    },
    "formula-f3": {
      step: "formula-f3",
      offersFor: "f3",
      eligible: allThree(f4),
      missing: missingThree(f4, "Junior Formula (F4/FR)")
    },
    // Legacy alias kept for save/caller compatibility
    "kart-f3": {
      step: "kart-f3",
      offersFor: "f3",
      eligible: !!wins.kart.international,
      missing: wins.kart.international ? [] : ["International kart championship"]
    },
    "f3-f2": {
      step: "f3-f2",
      offersFor: "f2",
      eligible: allThree(wins.f3),
      missing: missingThree(wins.f3, "F3")
    },
    "f2-f1": {
      step: "f2-f1",
      offersFor: "f1",
      eligible: allThree(wins.f2),
      missing: missingThree(wins.f2, "F2")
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
