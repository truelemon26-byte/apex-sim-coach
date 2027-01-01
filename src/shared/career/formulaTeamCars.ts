// @ts-nocheck
import { FORMULA_TEAMS, formulaTeamById, formulaTeamsFor, isF12026SpModFolder } from './formulaTeams'
export var rx = p => new RegExp(p, "i");
export var haystack = c => [c.id, c.name ?? "", c.brand ?? ""].join(" ");
/** Index of the first pattern that matches, or -1. Lower index = more preferred pattern. */
export function patternRank(patterns, text) {
  for (let i = 0; i < patterns.length; i++) if (rx(patterns[i]).test(text)) return i;
  return -1;
}
export function bestModel(team, installed, exclude) {
  let best = null;
  for (const c of installed) {
    if (exclude.has(c.id.toLowerCase())) continue;
    const rank = patternRank(team.car.modelPatterns, haystack(c));
    if (rank < 0) continue;
    if (!best || rank < best.rank || rank === best.rank && c.id.localeCompare(best.car.id) < 0) best = {
      car: c,
      rank
    };
  }
  return best;
}
export function bestSkin(patterns, skins) {
  if (!skins?.length) return null;
  let best = null;
  for (const s of skins) {
    const rank = patternRank(patterns, s);
    if (rank < 0) continue;
    if (!best || rank < best.rank) best = {
      skin: s,
      rank
    };
  }
  return best?.skin ?? null;
}
/**
* Resolve the car a team offers.
*  - F1 team car: the best installed model matching the team's patterns. If none is installed the car is reported as not
*    installed (model null) and keeps its matcher, so installing it later resolves it.
*  - F2 / F3 spec car: the installed spec model if present, otherwise the first available catalogue fallback. The skin is the
*    first skin of that model matching the team's skin patterns.
*/
/** Equal-performance pace split when F2 and F3 share the same spec car: F2 runs unrestricted, F3 is slowed equally across the field. */
export var FORMULA_SERIES_PACE = {
  f1: {
    restrictorPct: 0,
    ballastKg: 0
  },
  f2: {
    restrictorPct: 0,
    ballastKg: 0
  },
  f3: {
    restrictorPct: 18,
    ballastKg: 35
  }
};
/** Pick a deterministic livery for each team in a series so every team gets its own skin and all available skins appear on the field. */
export function pickTeamSkin(team, skins) {
  if (!skins?.length) return null;
  const direct = bestSkin(team.car.skinPatterns, skins);
  if (direct) return direct;
  const peers = formulaTeamsFor(team.series);
  const claimed = /* @__PURE__ */new Set();
  for (const p of peers) {
    if (p.id === team.id) continue;
    const s = bestSkin(p.car.skinPatterns, skins);
    if (s) claimed.add(s);
  }
  const unclaimed = skins.filter(s => !claimed.has(s));
  const pool = unclaimed.length ? unclaimed : [...skins];
  return pool[Math.max(0, peers.findIndex(p => p.id === team.id)) % pool.length] ?? null;
}
/** Patterns matching all F2 / F3 car folders from Desktop\Asseto\Cars\F2 and F3 (including the two .rar cars). */
export var F2_F3_CAR_PATTERNS = ["f2_2024_ths", "f2_2024", "dallara224", "reg_f3metro", "ks_formula_3", "formula_argentina_2_0", "idm_crespi_tulia_27_fnacional", "formula.?3.*metro|f3.*metro|metropolitana", "ths.*f2|f2.*ths", "dallara.*f2.*20(2[4-9])", "f2.*2024", "dallara.*f3", "f3.*2025", "dallara_f2", "formula.?3.*dallara"];
/** All installed AC cars belonging to the shared F2 / F3 car pool. */
export function f2f3InstalledCars(installed) {
  return installed.filter(c => patternRank(F2_F3_CAR_PATTERNS, haystack(c)) >= 0).sort((a, b) => patternRank(F2_F3_CAR_PATTERNS, haystack(a)) - patternRank(F2_F3_CAR_PATTERNS, haystack(b)) || a.id.localeCompare(b.id));
}
/**
* F2 / F3: each round uses ONE of the shared six cars for the whole field (mixing them left a 9-10% spread and pulled the
* field down to the slowest car). The cars rotate across the season by round index, so every car is used.
*/
export function f2f3RoundCar(installed, roundIndex = 1) {
  const cars = f2f3InstalledCars(installed);
  if (!cars.length) return null;
  return cars[((Math.max(1, Math.floor(roundIndex)) - 1) % cars.length + cars.length) % cars.length] ?? null;
}
/** Rotate a livery list deterministically by roundIndex so every available livery gets used across rounds. */
export function rotateLiveries(skins, roundIndex = 1) {
  if (skins.length <= 1) return [...skins];
  const shift = ((Math.max(1, Math.floor(roundIndex)) - 1) % skins.length + skins.length) % skins.length;
  return shift === 0 ? [...skins] : [...skins.slice(shift), ...skins.slice(0, shift)];
}
/** Distribute all available liveries across a formula grid so every available skin appears on the field. */
export function distributeFieldLiveries(skins, slotCount, reserved = [], roundIndex = 1) {
  if (!skins.length || slotCount <= 0) return [];
  const used = new Set(reserved);
  const rest = rotateLiveries(skins.filter(s => !used.has(s)), roundIndex);
  const order = [...reserved.filter(s => skins.includes(s)), ...rest];
  const pool = order.length ? order : [...skins];
  return Array.from({
    length: slotCount
  }, (_, i) => pool[i % pool.length]);
}
export function resolveTeamCar(team: any, installed: readonly { id: string; name?: string; brand?: string; skins?: string[] }[] = [], o: any = {}): { teamId: string; series: string; kind: string; name: string; model: string | null; skin: string | null; installed: boolean; fallback: boolean; fallbackCarId: string | null; author?: string | null; note: string } {
  const base = {
    teamId: team.id,
    series: team.series,
    kind: team.car.kind,
    name: team.car.name
  };
  if (team.car.kind === "team") {
    const exclude = /* @__PURE__ */new Set();
    if (team.id === "f1-racingbulls") {
      for (const c of installed) if (patternRank(formulaTeamById("f1-redbull").car.modelPatterns, haystack(c)) >= 0 && !/racing.?bulls|vcarb/i.test(haystack(c))) exclude.add(c.id.toLowerCase());
    }
    const hit = bestModel(team, installed, exclude);
    if (hit) {
      const spMod = isF12026SpModFolder(hit.car.id);
      const author = spMod ? "SP Mod" : team.car.author ?? null;
      return {
        ...base,
        model: hit.car.id,
        skin: bestSkin(team.car.skinPatterns, hit.car.skins),
        installed: true,
        fallback: false,
        fallbackCarId: null,
        ...(author ? { author } : {}),
        note: team.brand + " team car: " + (spMod ? team.car.name + " (SP Mod)" : (hit.car.name ?? hit.car.id)) + "."
      };
    }
    const archive = team.car.archives[0];
    return {
      ...base,
      model: null,
      skin: null,
      installed: false,
      fallback: false,
      fallbackCarId: null,
      note: team.car.name + " is not installed yet." + (archive ? " Downloaded archive: " + archive + "." : "") + " It will be picked up automatically once installed."
    };
  }
  const hit = bestModel(team, installed, /* @__PURE__ */new Set());
  if (hit) {
    const skin = pickTeamSkin(team, hit.car.skins);
    return {
      ...base,
      model: hit.car.id,
      skin,
      installed: true,
      fallback: false,
      fallbackCarId: null,
      note: "Series spec car with " + team.shortName + " identity" + (skin ? " (" + skin + ")." : " (no team skin found yet).")
    };
  }
  const avail = o.availableCatalogueIds;
  const fb = team.car.fallbackCarIds.find(id => !avail || avail.includes(id)) ?? null;
  return {
    ...base,
    model: null,
    skin: null,
    installed: false,
    fallback: !!fb,
    fallbackCarId: fb,
    note: team.car.name + " is not installed; " + (fb ? "using " + fb + " as the spec car." : "no spec car available.")
  };
}
/** Resolve every team car in a series (or all formula teams). */
export function resolveFormulaTeamCars(installed: readonly { id: string; name?: string; brand?: string; skins?: string[] }[] = [], series?: string, o: any = {}) {
  return (series ? formulaTeamsFor(series) : [...FORMULA_TEAMS]).map(t => resolveTeamCar(t, installed, o));
}
/** Re-resolve a previously stored car (e.g. on a contract) so a car installed later is picked up. */
export function refreshResolvedCar(prev, installed, o = {}) {
  const team = formulaTeamById(prev.teamId);
  return team ? resolveTeamCar(team, installed, o) : prev;
}
