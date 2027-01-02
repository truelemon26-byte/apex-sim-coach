// @ts-nocheck
import { FORMULA_SERIES } from './alloyEligibility'
import { SERIES_GROUP } from './suitability'
export var DAY = 864e5;
export var dayNum = iso => Math.floor((/* @__PURE__ */new Date(iso.slice(0, 10) + "T00:00:00.000Z")).getTime() / DAY);
export function isFormulaSeason(series) {
  return !!series && (FORMULA_SERIES as Set<string>).has(series);
}
/** The active (not finished) formula season, if any. */
export function activeFormulaSeason(seasons) {
  return [...seasons].reverse().find(s => isFormulaSeason(s.series) && !s.done) ?? null;
}
export function tournamentClashCheck(formulaRounds, events, o = {}) {
  const before = o.daysBefore ?? 1;
  const after = o.daysAfter ?? 0;
  const clashes = [];
  for (const ev of events) {
    const a = dayNum(ev.date);
    const b = dayNum(ev.endDate ?? ev.date);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    for (const r of formulaRounds) {
      if (r.status === "done") continue;
      const d = dayNum(r.date);
      if (!Number.isFinite(d)) continue;
      if (a <= d + after && b >= d - before) clashes.push({
        formulaRound: r.index ?? null,
        formulaDate: r.date,
        track: r.track?.name ?? null,
        tournamentDate: ev.date
      });
    }
  }
  if (!clashes.length) return {
    ok: true,
    reason: null,
    clashes
  };
  const c = clashes[0];
  return {
    ok: false,
    reason: "Clashes with " + (c.formulaRound ? "formula round " + c.formulaRound : "a formula round") + (c.track ? " at " + c.track : "") + " on " + c.formulaDate.slice(0, 10) + ". Your team expects you at the formula weekend.",
    clashes
  };
}
/** Convenience: check a tournament against the active formula season in a list of seasons. */
export function canEnterTournamentAlongsideFormula(seasons, events, o = {}) {
  const season = activeFormulaSeason(seasons);
  if (!season) return {
    ok: true,
    reason: null,
    clashes: []
  };
  return tournamentClashCheck(season.rounds, events, o);
}
/** Track types that count as "rally and street circuits" for the event format. */
export var ROAD_EVENT_TYPES = ["street", "rally", "hillclimb"];
export var EVENT_FORMAT_LABEL = {
  stage: "Timed stage",
  sprint: "Sprint",
  race: "Race"
};
/** The [SESSION_0] NAME written to race.ini, so Content Manager and AC show the format. */
export var EVENT_SESSION_NAME = {
  stage: "Timed Stage",
  sprint: "Sprint",
  race: "Race"
};
/** Map a car or Vintage discipline onto the same lap bands as the career series table. */
export function vehicleLapBand(v) {
  const series = (v.series ?? "").toLowerCase();
  const cls = (v.class ?? "").toLowerCase();
  const body = (v.body ?? "").toLowerCase();
  const d = (v.discipline ?? "").toLowerCase();
  if (series === "endurance" || body === "proto" || cls === "lmp2" || cls === "lmp3" || d.includes("endurance")) return "endurance";
  if (series === "gt3" || series === "formula" || cls === "gt3" || cls === "gte" || cls === "gt2" || cls === "formula" || cls === "historic-formula" || cls === "formula-junior" || d.includes("grand prix")) return "gt";
  if (series === "gt4" || cls === "gt4" || cls === "cup" || d.includes("sports car")) return "gt4";
  return "club";
}
export function noviceBaseForBand(band) {
  if (band === "endurance") return 80;
  if (band === "gt") return 50;
  if (band === "gt4") return 25;
  return 10;
}
export var isRoadEventTrack = t => ROAD_EVENT_TYPES.includes(t.type);
/** Format of a round: rally cars always run timed stages; Clubman cars run a sprint on rally and street roads. */
export function eventFormatFor(series, track) {
  const group = SERIES_GROUP[series];
  if (group === "rally") return "stage";
  if (group === "clubman" && isRoadEventTrack(track)) return "sprint";
  return "race";
}
/** Novice base for a circuit race: 10 for Clubman and karts, 25 for GT4, 50 for F1 and GT, 80 for Endurance (min 75 laps). */
export function noviceBaseLaps(series, vehicle) {
  if (vehicle) return noviceBaseForBand(vehicleLapBand({
    series,
    ...vehicle
  }));
  if (series === "endurance") return 80;
  if (series === "formula" || series === "gt3") return 50;
  if (series === "gt4") return 25;
  return 10;
}
/** Five more laps at each licence step above novice. */
export function licenceLapBonus(tier) {
  return (Math.min(4, Math.max(1, Math.round(tier))) - 1) * 5;
}
/** Short circuits keep the full count; longer ones give up to 5 fewer. Unknown length keeps the full count. */
export function lengthLapAdjust(lengthM) {
  if (!lengthM || lengthM <= 0) return 0;
  if (lengthM <= 2500) return 0;
  if (lengthM >= 6500) return -5;
  return -Math.min(5, Math.round((lengthM - 2500) / 800));
}
/** Circuit race laps: novice base + 5 per licence step, then up to 5 fewer on a long circuit.
* F1 and GT at the international licence are 65 on a short circuit. */
export function circuitRaceLaps(series, tier, lengthM, vehicle) {
  const band = vehicle ? vehicleLapBand({
    series,
    ...vehicle
  }) : null;
  return Math.max(series === "endurance" || band === "endurance" ? 75 : 5, noviceBaseLaps(series, vehicle) + licenceLapBonus(tier) + lengthLapAdjust(lengthM));
}
/** Clubman-tier race: vehicle type sets the base, then the usual long-circuit trim. Road rounds stay a 1-lap sprint. */
export function clubmanRaceLaps(series, track, vehicle) {
  if (eventFormatFor(series, track) === "sprint") return 1;
  return circuitRaceLaps(series, 1, track.lengthM, vehicle ?? {
    series
  });
}
/** Vintage race laps from the car or discipline, at Clubman distance, with the same long-circuit trim. */
export function vintageRaceLaps(vehicle, track = {}) {
  const band = vehicleLapBand(vehicle);
  if (band === "club" && track.type && isRoadEventTrack({
    type: track.type
  })) return 1;
  return circuitRaceLaps(band === "endurance" ? "endurance" : band === "gt" ? "gt3" : band === "gt4" ? "gt4" : "hothatch", 1, track.lengthM, vehicle);
}
/** Laps of the race session of a round: 1 full lap for a sprint, the series ladder for a circuit (Endurance always >= 75 laps). */
export function raceLapsForRound(season, round, _tierRaceLaps, vehicle) {
  if (season.tier === 1 && (season.series === "hothatch" || season.series === "vwclub" || season.series === "touring" || String(season.series).startsWith("club-"))) return clubmanRaceLaps(season.series, round.track, vehicle);
  if (season.series === "endurance") return Math.max(75, circuitRaceLaps(season.series, season.tier, round.track.lengthM));
  return eventFormatFor(season.series, round.track) === "sprint" ? 1 : circuitRaceLaps(season.series, season.tier, round.track.lengthM);
}
/** What the race-type session of a round is called in the app ("Sprint" or "Race"); stages are "Timed stage N". */
export function raceSessionLabel(format) {
  return format === "sprint" ? "Sprint" : "Race";
}
export function stageLabel(index) {
  return `Timed stage ${index + 1}`;
}
/** Layout names that mean a cut-down part of a venue rather than its full route. */
export var PARTIAL_LAYOUT = /\b(short|shortcut|section|sector|part|partial|half|mini|cut|split|segment)\b/;
export var words$1 = t => ` ${[t.layout, t.name].filter(Boolean).join(" ").toLowerCase().replace(/[_\-./]+/g, " ")} `;
export var isPartialLayout = t => PARTIAL_LAYOUT.test(words$1(t));
/**
* Full-length layouts only, for sprint venues. A road layout is dropped when its name says it is a part of the venue
* ("Short", "Section", "Half"…) and the same venue (sim + folder) has a full layout in the list. If a venue only has
* part layouts, the longest one is kept (it is the most of the road there is). Circuits and other tracks pass untouched.
*/
export function fullLengthOnly(tracks) {
  const venue = t => `${t.sim}|${t.folder.toLowerCase()}`;
  const roads = /* @__PURE__ */new Map();
  for (const t of tracks) if (isRoadEventTrack(t)) roads.set(venue(t), [...(roads.get(venue(t)) ?? []), t]);
  return tracks.filter(t => {
    if (!isRoadEventTrack(t) || !isPartialLayout(t)) return true;
    const siblings = roads.get(venue(t)) ?? [];
    if (siblings.some(s => !isPartialLayout(s))) return false;
    return [...siblings].sort((a, b) => (b.lengthM ?? 0) - (a.lengthM ?? 0) || a.key.localeCompare(b.key))[0]?.key === t.key;
  });
}
