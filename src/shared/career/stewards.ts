// @ts-nocheck
import { careerLapsFrom, oneMakeLaunch, rankByBest } from './acLaunch'
import { safeAiAggression } from './aiBraking'
import { freeRoamOnlyReason } from './branches'
import { calendarDate, roundConditions } from './calendar'
import { installedCarClass, legacyLicensedRestrictorFloor, licensedRaceClass } from './carClass'
import { SETUP_FILE, buildSetupIni, setupOf } from './carSetup'
import { EVENT_TIERS, pointsForPlace } from './catalog'
import { challengeTimeOfDay, conditionsFor } from './conditions'
import { DAMAGE_NOISE, damageOf, damageRestrictor, emptyZones } from './damage'
import { CareerError, mapRound, news, tx } from './engine'
import { ENGINE_PARTS, effectiveLevel, partsReliefPct } from './engineParts'
import { engineBallastKg, engineRestrictor, fittedEngine } from './engineTypes'
import { EVENT_SESSION_NAME, eventFormatFor, raceLapsForRound, raceSessionLabel, stageLabel } from './eventFormat'
import { activeRivalName, isAwayRegion } from './fieldSetup'
import { isFormulaSeason } from './formulaCalendar'
import { formulaDriverRole, resolveLoanedFormulaCar } from './formulaCareer'
import { buildGrid, buildOneMakeGrid } from './grid'
import { fitToPitboxes } from './gridSize'
import { carEligibleFor, isEnduranceTopCar } from './makerClubs'
import { allCareerCars, idForStage } from './mapping'
import { careerAggressionOffset, careerAiLevel, profileByName, rosterFor } from './rivals'
import { sessionMinutes } from './sessionClock'
import { stageNoteFor } from './stageNote'
import { stageRestrictorFor } from './stageSpec'
import { launchFromPlan, planTwoReal } from './twoReal'
import { upgradeLaunchFor } from './upgradeSystem'
export var CONTACT_KMH = 8;
export var WRECK_KMH = 28;
export var FINE = {
  contact: 250,
  place: 500,
  wreck: 1e3
};
export var LICENCE = {
  contact: 1,
  place: 2,
  wreck: 3
};
/** Rookie 1: warnings. Class D 2: place restored. Class C 3: time penalty. Class B 4: wreck to the back. Class A 5: grid drops. Pro 6: full rules. */
export function stewardStrictness(grade) {
  const g = Math.max(0, Math.min(6, Math.round(grade || 0)));
  if (g <= 1) return {
    grade: g,
    warnOnly: true,
    restore: false,
    dropPlaces: false,
    wreckToBack: false,
    fineScale: 0,
    licenceScale: 0,
    ban: false,
    gridDropAfter: 99
  };
  if (g === 2) return {
    grade: g,
    warnOnly: false,
    restore: true,
    dropPlaces: false,
    wreckToBack: false,
    fineScale: .4,
    licenceScale: .5,
    ban: false,
    gridDropAfter: 99
  };
  if (g === 3) return {
    grade: g,
    warnOnly: false,
    restore: true,
    dropPlaces: true,
    wreckToBack: false,
    fineScale: .6,
    licenceScale: .5,
    ban: false,
    gridDropAfter: 99
  };
  if (g === 4) return {
    grade: g,
    warnOnly: false,
    restore: true,
    dropPlaces: true,
    wreckToBack: true,
    fineScale: .75,
    licenceScale: 1,
    ban: false,
    gridDropAfter: 4
  };
  if (g === 5) return {
    grade: g,
    warnOnly: false,
    restore: true,
    dropPlaces: true,
    wreckToBack: true,
    fineScale: .9,
    licenceScale: 1,
    ban: false,
    gridDropAfter: 3
  };
  return {
    grade: 6,
    warnOnly: false,
    restore: true,
    dropPlaces: true,
    wreckToBack: true,
    fineScale: 1,
    licenceScale: 1,
    ban: true,
    gridDropAfter: 2
  };
}
export var emptyRecord = season => ({
  licencePoints: 0,
  offences: 0,
  gridDrop: 0,
  banNext: false,
  season
});
export function stewardRecord(st, season) {
  const cur = st.stewards;
  if (!cur || cur.season !== season) return emptyRecord(season);
  return {
    licencePoints: cur.licencePoints ?? 0,
    offences: cur.offences ?? 0,
    gridDrop: cur.gridDrop ?? 0,
    banNext: !!cur.banNext,
    season
  };
}
export function finishOf(rows, name, me = false) {
  if (me) return rows.find(r => r.me) ?? null;
  const want = name.trim().toLowerCase();
  return rows.find(r => !r.me && r.name.trim().toLowerCase() === want) ?? null;
}
/** Convert race_out.json COLLISION_WITH_CAR events into ContactEvent[] as a fallback when apex_incidents.ini is absent. */
export function contactsFromRaceOut(collisions, drivers = [], qualifying = []) {
  if (!collisions?.length) return [];
  const byIdx = new Map(drivers.map(d => [d.index, d]));
  const qOf = (idx, name) => {
    if (idx === 0) return qualifying.find(q => q.me)?.position ?? 0;
    const want = name.trim().toLowerCase();
    return qualifying.find(q => !q.me && q.name.trim().toLowerCase() === want)?.position ?? 0;
  };
  const out = [];
  for (const col of collisions) {
    if (!Number.isFinite(col.impactSpeed) || col.impactSpeed < CONTACT_KMH) continue;
    const v = byIdx.get(col.car);
    const o = byIdx.get(col.otherCar);
    const vName = v?.name ?? (col.car === 0 ? "You" : `Car ${col.car}`);
    const oName = o?.name ?? (col.otherCar === 0 ? "You" : `Car ${col.otherCar}`);
    const rp = col.relPosition;
    let zone = "rear";
    let otherBehind = false;
    if (rp) {
      const [rx,, rz] = rp;
      if (rz <= -.35) {
        zone = Math.abs(rx) > Math.abs(rz) * 1.2 ? rx < 0 ? "left" : "right" : "rear";
        otherBehind = true;
      } else if (rz >= .35) {
        zone = Math.abs(rx) > Math.abs(rz) * 1.2 ? rx < 0 ? "left" : "right" : "front";
        otherBehind = false;
      } else {
        zone = rx < 0 ? "left" : "right";
        otherBehind = rz < -.1;
      }
    }
    const vPos = qOf(col.car, vName) || v?.position || 0;
    const oPos = qOf(col.otherCar, oName) || o?.position || 0;
    if (!rp && oPos > 0 && vPos > 0) otherBehind = oPos > vPos;
    const cause = otherBehind && (zone === "left" || zone === "right") && col.impactSpeed >= 15 ? "pit" : !otherBehind && (zone === "left" || zone === "right") && col.impactSpeed >= WRECK_KMH ? "swerve" : void 0;
    out.push({
      victim: col.car,
      victimName: vName,
      zone,
      kmh: col.impactSpeed,
      other: col.otherCar,
      otherName: oName,
      dist: rp ? Math.hypot(rp[0], rp[1], rp[2]) : 2,
      victimPos: vPos,
      otherPos: oPos,
      otherBehind,
      lap: 0,
      ...(cause === "swerve" ? {
        otherSwerve: true
      } : {}),
      ...(cause ? {
        cause
      } : {})
    });
  }
  return out;
}
export function gainedPlace(atFaultFinish, victimFinish, atFaultPos, victimPos) {
  if (atFaultPos > 0 && victimPos > 0) return atFaultPos > victimPos && atFaultFinish < victimFinish;
  return atFaultFinish < victimFinish;
}
export var SEVERITY_RANK = {
  contact: 1,
  place: 2,
  wreck: 3
};
export var isDeliberateCause = c => c === "pit" || c === "swerve" || c === "brake-check";
export var isSevereOffence = off => off.kind === "wreck" || isDeliberateCause(off.cause);
export function isBrakeCheck(hit) {
  if (hit.cause === "brake-check") return hit.kmh >= CONTACT_KMH;
  if (hit.zone !== "front" || hit.otherBehind || hit.kmh < 12) return false;
  return (hit.otherBrake ?? 0) >= .75 && (hit.victimBrake ?? 0) <= .35;
}
export function offencesFromContacts(rows, contacts) {
  const out = [];
  const byPair = /* @__PURE__ */new Map();
  const brakeCheckedPairs = /* @__PURE__ */new Set();
  for (const hit of contacts) {
    if (hit.dist > 12 || !isBrakeCheck(hit)) continue;
    const victim = hit.victim === 0 ? finishOf(rows, "", true) : finishOf(rows, hit.victimName);
    const offender = hit.other === 0 ? finishOf(rows, "", true) : finishOf(rows, hit.otherName);
    if (victim && offender && victim.id !== offender.id) brakeCheckedPairs.add(`${victim.id}|${offender.id}|${hit.lap}`);
  }
  for (const hit of contacts) {
    if (hit.kmh < CONTACT_KMH || hit.dist > 12) continue;
    const victim = hit.victim === 0 ? finishOf(rows, "", true) : finishOf(rows, hit.victimName);
    const atFault = hit.other === 0 ? finishOf(rows, "", true) : finishOf(rows, hit.otherName);
    if (!victim || !atFault || victim.id === atFault.id) continue;
    const brakeCheck = isBrakeCheck(hit);
    const frontFromBehind = hit.zone === "front" && hit.otherBehind && hit.kmh >= 15;
    const sideOrRear = hit.zone === "rear" || hit.zone === "left" || hit.zone === "right";
    const behindOrTrailing = hit.otherBehind || hit.otherPos > 0 && hit.victimPos > 0 && hit.otherPos > hit.victimPos;
    const swerveOrPit = !!hit.otherSwerve || hit.cause === "pit" || hit.cause === "swerve";
    if (hit.zone === "front" && !brakeCheck && !frontFromBehind) continue;
    if (sideOrRear && !behindOrTrailing && !swerveOrPit) continue;
    if (!brakeCheck && brakeCheckedPairs.has(`${atFault.id}|${victim.id}|${hit.lap}`)) continue;
    const gained = gainedPlace(atFault.position, victim.position, hit.otherPos, hit.victimPos);
    const wreck = hit.kmh >= WRECK_KMH;
    const cause = brakeCheck ? "brake-check" : hit.cause === "pit" || hit.otherBehind && (hit.zone === "left" || hit.zone === "right") && (hit.kmh >= 15 || !!hit.otherSwerve) ? "pit" : hit.otherSwerve || hit.cause === "swerve" ? "swerve" : frontFromBehind ? "collision" : "rear";
    const kind = wreck ? "wreck" : gained ? "place" : "contact";
    const vLabel = victim.me ? "you" : victim.name;
    let reason;
    if (cause === "brake-check") reason = gained ? `Brake-checked ${vLabel} and kept/gained position.` : `Brake-checked ${vLabel}.`;else if (cause === "pit") reason = gained ? `PIT maneuver / rear-quarter contact on ${vLabel}, place gained.` : `PIT maneuver / rear-quarter contact on ${vLabel}.`;else if (cause === "swerve") reason = gained ? `Swerved into ${vLabel} and finished ahead.` : `Swerved into ${vLabel}.`;else if (cause === "collision") reason = `Heavy collision with ${vLabel}.`;else if (!gained) reason = wreck ? "Heavy contact from behind with " + vLabel + "." : "Contact from behind with " + vLabel + ".";else reason = wreck ? `Wrecking move on ${vLabel}: contact from behind, place gained.` : `Hit ${vLabel} from behind and finished ahead.`;
    const nextOff = {
      id: atFault.id,
      name: atFault.me ? "You" : atFault.name,
      kind,
      victim: victim.me ? "You" : victim.name,
      gained,
      cause,
      reason
    };
    const key = `${atFault.id}|${victim.id}`;
    const prevIdx = byPair.get(key);
    if (prevIdx !== void 0) {
      const prev = out[prevIdx];
      if (!(SEVERITY_RANK[nextOff.kind] > SEVERITY_RANK[prev.kind] || SEVERITY_RANK[nextOff.kind] === SEVERITY_RANK[prev.kind] && isDeliberateCause(nextOff.cause) && !isDeliberateCause(prev.cause))) continue;
      out[prevIdx] = nextOff;
      continue;
    }
    byPair.set(key, out.length);
    out.push(nextOff);
  }
  return out;
}
/** When the contact log is missing, pair rear damage on one car with front damage on a car that finished ahead. */
export function offencesFromDamage(rows, player, field, quali) {
  const out = [];
  const qualiOf = (name, me = false) => quali.find(q => me ? q.me : q.name === name)?.position ?? 0;
  if (!!player && ((player.rear ?? 0) >= 8 || (player.left ?? 0) >= 12 || (player.right ?? 0) >= 12)) {
    const me = finishOf(rows, "", true);
    const suspects = (field ?? []).filter(h => h.front >= 8).sort((a, b) => b.front - a.front);
    for (const hit of suspects) {
      const car = finishOf(rows, hit.name);
      if (!me || !car) continue;
      const qMe = qualiOf("", true);
      const qAi = qualiOf(hit.name);
      if (qAi > 0 && qMe > 0 && qAi > qMe && car.position < me.position) {
        out.push({
          id: car.id,
          name: car.name,
          kind: hit.crashed || hit.front >= WRECK_KMH ? "wreck" : "place",
          victim: "You",
          reason: `Rear or side contact with you, then finished ahead.`
        });
        break;
      }
    }
  }
  if ((player?.front ?? 0) >= 8) {
    const me = finishOf(rows, "", true);
    for (const hit of field ?? []) {
      if (hit.rear < 8) continue;
      const car = finishOf(rows, hit.name);
      if (!me || !car) continue;
      const qMe = qualiOf("", true);
      const qAi = qualiOf(hit.name);
      if (qMe > 0 && qAi > 0 && qMe > qAi && me.position < car.position) {
        out.push({
          id: "me",
          name: "You",
          kind: hit.crashed || (player?.front ?? 0) >= WRECK_KMH ? "wreck" : "place",
          victim: car.name,
          reason: `Rear contact with ${car.name}, then finished ahead.`
        });
        break;
      }
    }
  }
  return out;
}
export var isRealRaceTime = t => typeof t === "number" && Number.isFinite(t) && t >= 10;
export function reorder(rows, offences, rules = stewardStrictness(6)) {
  const next = rows.map(r => ({
    ...r
  }));
  const byId = () => new Map(next.map(r => [r.id, r]));
  const hasRealTimes = next.filter(r => isRealRaceTime(r.time)).length >= 2;
  const toBack = /* @__PURE__ */new Set();
  const restoredPairs = [];
  let usedTimePenalty = false;
  for (const off of offences) {
    const car = byId().get(off.id);
    const victim = next.find(r => off.victim === "You" ? r.me : r.name === off.victim);
    if (!car || !victim) continue;
    if (off.kind === "wreck" && rules.wreckToBack) {
      car.position = next.length;
      toBack.add(car.id);
      continue;
    }
    if (rules.restore && car.position < victim.position) {
      const held = victim.position;
      victim.position = car.position;
      car.position = held;
      restoredPairs.push({
        carId: car.id,
        victimId: victim.id
      });
    }
    if (rules.dropPlaces) {
      const penSec = off.kind === "contact" ? 5 : 10;
      if (hasRealTimes && isRealRaceTime(car.time)) {
        car.time = +(car.time + penSec).toFixed(3);
        if (rules.restore && victim.time > 0 && car.time <= victim.time) car.time = +(victim.time + .001).toFixed(3);
        usedTimePenalty = true;
      } else {
        const drop = off.kind === "contact" ? 1 : 2;
        car.position = Math.min(next.length, car.position + drop);
      }
    }
  }
  let ordered;
  if (usedTimePenalty) {
    const main = next.filter(r => !toBack.has(r.id)).sort((a, b) => {
      if (a.time > 0 && b.time > 0 && a.time !== b.time) return a.time - b.time;
      return a.position - b.position || (a.me === b.me ? 0 : a.me ? 1 : -1);
    });
    const back = next.filter(r => toBack.has(r.id)).sort((a, b) => a.time - b.time || a.position - b.position);
    ordered = [...main, ...back];
    for (const {
      carId,
      victimId
    } of restoredPairs) {
      const ci = ordered.findIndex(r => r.id === carId);
      const vi = ordered.findIndex(r => r.id === victimId);
      if (ci >= 0 && vi >= 0 && ci < vi) {
        const [carRow] = ordered.splice(ci, 1);
        const viNow = ordered.findIndex(r => r.id === victimId);
        ordered.splice(viNow + 1, 0, carRow);
      }
    }
    const leadTime = ordered.find(r => r.time > 0)?.time ?? 0;
    return ordered.map((r, i) => ({
      ...r,
      position: i + 1,
      ...(r.gap !== void 0 && r.time > 0 && leadTime > 0 ? {
        gap: Math.max(0, +(r.time - leadTime).toFixed(3))
      } : {})
    }));
  }
  next.sort((a, b) => a.position - b.position || a.time - b.time);
  ordered = [...next].sort((a, b) => a.position - b.position || (a.me === b.me ? 0 : a.me ? 1 : -1));
  const used = /* @__PURE__ */new Set();
  for (const row of ordered) {
    let p = Math.max(1, row.position);
    while (used.has(p)) p++;
    row.position = p;
    used.add(p);
  }
  ordered.sort((a, b) => a.position - b.position);
  return ordered.map((r, i) => ({
    ...r,
    position: i + 1
  }));
}
export function judgeRace(o) {
  const rules = stewardStrictness(o.licenceGrade ?? 6);
  const original = o.rows.map(r => ({
    ...r
  }));
  const contacts = o.contacts ?? [];
  const fromContacts = contacts.length ? offencesFromContacts(original, contacts) : [];
  const offences = fromContacts.length ? fromContacts : offencesFromDamage(original, o.playerDamage, o.fieldDamage, o.qualifying ?? []);
  const enforcedOffences = rules.warnOnly ? offences.filter(isSevereOffence) : offences;
  const enforcedRules = rules.warnOnly ? {
    ...rules,
    warnOnly: false,
    restore: true,
    dropPlaces: true,
    fineScale: Math.max(.4, rules.fineScale),
    licenceScale: Math.max(.5, rules.licenceScale)
  } : rules;
  const rows = enforcedOffences.length ? reorder(original, enforcedOffences, enforcedRules) : original.map((r, i) => ({
    ...r,
    position: r.position || i + 1
  }));
  const decisions = original.map(r => {
    const off = offences.find(x => x.id === r.id);
    const final = rows.find(x => x.id === r.id)?.position ?? r.position;
    const kind = off?.kind;
    const severe = !!off && isSevereOffence(off);
    const warning = !!off && rules.warnOnly && !severe;
    const eff = severe && rules.warnOnly ? enforcedRules : rules;
    const penalty = !off ? "—" : warning ? "Warning" : kind === "wreck" && eff.wreckToBack ? "Drop to the back" : off.gained && (kind === "place" || kind === "wreck") ? eff.dropPlaces ? "+10 s, place restored" : "Place restored" : kind === "wreck" ? "+10 s" : "+5 s";
    return {
      id: r.id,
      name: r.me ? "You" : r.name,
      original: r.position,
      penalty,
      final,
      points: pointsForPlace(final),
      fine: !off || warning ? 0 : Math.round(FINE[kind] * eff.fineScale),
      licencePoints: !off || warning ? 0 : Math.max(kind === "contact" ? 1 : 0, Math.round(LICENCE[kind] * eff.licenceScale)),
      reason: off ? warning ? `Warning: ${off.reason}` : off.reason : "No penalty",
      warning
    };
  });
  const player = rows.find(r => r.me);
  const punished = decisions.filter(d => d.penalty !== "—" || d.fine > 0 || d.warning || d.original !== d.final);
  return {
    decisions,
    rows,
    playerPosition: player?.position ?? original.find(r => r.me)?.position ?? 1,
    note: punished.length ? punished.map(d => `${d.name}: ${d.penalty}`).join(" · ") : "No driving penalties."
  };
}
export function punishRival(rv, hits, teamRace, rules = stewardStrictness(6)) {
  const hit = hits.get(rv.id);
  if (!hit) return rv;
  if (hit.warning) return {
    ...rv,
    caution: Math.min(40, (rv.caution ?? 0) + 6)
  };
  const offences = (rv.stewardOffences ?? 0) + 1;
  const licencePoints = (rv.licencePoints ?? 0) + hit.licencePoints;
  const teamFine = teamRace && rv.teamId ? Math.min(2, hit.licencePoints) : 0;
  return {
    ...rv,
    caution: Math.min(40, (rv.caution ?? 0) + 12),
    stewardOffences: offences,
    licencePoints,
    gridDrop: offences >= rules.gridDropAfter ? 3 : rv.gridDrop ?? 0,
    banNext: rules.ban && (offences >= 3 || licencePoints >= 12),
    points: Math.max(0, rv.points - teamFine)
  };
}
export function bumpRecord(rec, licence, rules = stewardStrictness(6)) {
  if (licence <= 0) return rec;
  const offences = rec.offences + 1;
  const licencePoints = rec.licencePoints + licence;
  return {
    ...rec,
    offences,
    licencePoints,
    gridDrop: offences >= rules.gridDropAfter ? Math.max(rec.gridDrop, 3) : rec.gridDrop,
    banNext: rules.ban && (offences >= 3 || licencePoints >= 12)
  };
}
/** Apply fines, licence points, caution and the next-round sanctions after the race is classified. */
export function applyStewards(st, roundId, report, at = (/* @__PURE__ */new Date()).toISOString(), licenceGrade = 6) {
  const rules = stewardStrictness(licenceGrade);
  const found = st.seasons.flatMap(s => s.rounds.map(r => ({
    season: s,
    round: r
  }))).find(x => x.round.id === roundId);
  const cupSeason = !found ? st.cup?.seasons.find(c => c.rounds.some(r => r.id === roundId)) ?? null : null;
  if (!found && !cupSeason) throw new CareerError("Round not found.");
  const season = found?.season ?? {
    id: cupSeason.id,
    number: cupSeason.number,
    rivals: cupSeason.rivals,
    teams: void 0
  };
  let s = found ? mapRound(st, roundId, r => ({
    ...r,
    stewards: report
  })) : {
    ...st,
    cup: {
      ...st.cup,
      seasons: st.cup.seasons.map(c => c.id !== cupSeason.id ? c : {
        ...c,
        rounds: c.rounds.map(r => r.id === roundId ? {
          ...r,
          stewards: report
        } : r)
      })
    }
  };
  let playerRec = stewardRecord(s, season.number);
  const rivalOffence = /* @__PURE__ */new Map();
  for (const d of report.decisions) {
    if (d.penalty === "—" && d.fine <= 0 && !d.warning && d.original === d.final) continue;
    if (d.id === "me") {
      playerRec = bumpRecord(playerRec, d.licencePoints, rules);
      const pay = Math.min(d.fine, s.credits);
      if (pay > 0) s = tx(s, -pay, "fine", `Stewards fine: ${d.reason}`, roundId, at);
    } else rivalOffence.set(d.id, d);
  }
  s = {
    ...s,
    stewards: playerRec,
    seasons: s.seasons.map(se => se.id !== season.id ? se : {
      ...se,
      rivals: se.rivals.map(rv => punishRival(rv, rivalOffence, !!("teams" in se && se.teams), rules))
    }),
    ...(s.cup ? {
      cup: {
        ...s.cup,
        seasons: s.cup.seasons.map(c => c.id !== season.id ? c : {
          ...c,
          rivals: c.rivals.map(rv => punishRival(rv, rivalOffence, false, rules))
        })
      }
    } : {})
  };
  const lines = report.decisions.filter(d => d.penalty !== "—" || d.fine > 0 || d.warning || d.original !== d.final).map(d => d.warning ? `${d.name}: ${d.reason}` : `${d.name} P${d.original}→P${d.final}, ${d.penalty} (${d.reason})`);
  if (lines.length) s = news(s, "result", `Stewards: ${lines.join(". ")}.`, roundId, at);
  return s;
}
/** Apply pending rival stewards grid drops by moving penalised drivers back in the AI starting order. */
export function applyRivalGridDrops(entries, rivals) {
  const drops = new Map(rivals.filter(r => (r.gridDrop ?? 0) > 0).map(r => [r.name, Math.round(r.gridDrop)]));
  if (!drops.size || entries.length <= 1) return entries;
  const out = [...entries];
  for (let i = out.length - 1; i >= 0; i--) {
    const drop = drops.get(out[i].driverName) ?? 0;
    if (drop <= 0) continue;
    const [item] = out.splice(i, 1);
    const target = Math.min(out.length, i + drop);
    out.splice(target, 0, item);
  }
  return out;
}
/** Clear a served ban or grid drop once that round has been entered (works for main and Clubman Cup seasons). */
export function consumeStewardSanction(st, season) {
  const rec = stewardRecord(st, season.number);
  const clearRivals = list => list.map(rv => rv.banNext || rv.gridDrop ? {
    ...rv,
    banNext: false,
    gridDrop: 0
  } : rv);
  return {
    ...st,
    stewards: {
      ...rec,
      banNext: false,
      gridDrop: 0
    },
    seasons: st.seasons.map(se => se.id === season.id ? {
      ...se,
      rivals: clearRivals(se.rivals)
    } : se),
    ...(st.cup ? {
      cup: {
        ...st.cup,
        seasons: st.cup.seasons.map(c => c.id === season.id ? {
          ...c,
          rivals: clearRivals(c.rivals)
        } : c)
      }
    } : {})
  };
}
export function playerGridDrop(st, season) {
  return stewardRecord(st, season.number).gridDrop;
}
export function playerRaceBan(st, season) {
  return stewardRecord(st, season.number).banNext;
}
export function rivalCaution(rv) {
  return Math.max(0, rv.caution ?? 0);
}
export var STEWARD_DAMAGE_FLOOR = DAMAGE_NOISE;
export var hash$2 = s => {
  let h = 0x811c9dc5;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
/** AC folder for a career car: a scanner/manual AC link wins, else the stock AC mapping for the stage. */
export function acModelFor(car, link, stage = "street") {
  if (link?.sim === "ac") return link.carId;
  const m = car.sims.find(s => s.sim === "ac" && s.ids.length);
  return m ? idForStage(m, stage) : null;
}
/** Pick an installed weather preset. 3_clear only if it's installed; otherwise a deterministic installed one. */
export function pickWeather(weathers, seed, varied = false) {
  if (!weathers.length) return null;
  if (!varied && weathers.includes("3_clear")) return "3_clear";
  const clearish = weathers.filter(w => /clear|few_clouds|mid_clear/i.test(w));
  const pool = clearish.length ? clearish : weathers;
  return pool[hash$2(seed) % pool.length];
}
export var teamOrder = (season, id) => id === season.playerTeam ? -1 : id ? Number(id.replace(/\D/g, "")) || 0 : 999;
export function weekendSessionKind(kind) {
  return kind === "stage" ? "stage" : kind;
}
/** v1.5.5: is `model` a real Kunos stage folder for this stage (its own tuned power)? */
export function isStageVariant(careerCars, model, stage) {
  if (stage === "street") return false;
  const m = model.toLowerCase();
  return careerCars.some(c => c.sims.some(s => s.sim === "ac" && Object.entries(s.variants ?? {}).some(([k, v]) => v && v.toLowerCase() === m && k !== "street")));
}
/** v1.5.5: AI car folder → the same family's folder for this stage (a Kunos stage variant), else unchanged. */
export function stageModelMapper(careerCars, stage) {
  const map = /* @__PURE__ */new Map();
  for (const c of careerCars) for (const s of c.sims) {
    if (s.sim !== "ac" || !s.variants || !Object.keys(s.variants).length) continue;
    const target = idForStage(s, stage);
    for (const id of [...s.ids, ...Object.values(s.variants)]) if (id) map.set(id.toLowerCase(), target);
  }
  return model => map.get(model.toLowerCase()) ?? model;
}
/**
* v1.5.5 upgrade stage spec for a launch: the RESTRICTOR every car runs (stageSpec.ts) and, when the player drives a real stage
* folder, the mapper that puts the AI in the same family's stage folder. AI strength is not part of it.
*/
export function stageSpecFor(st, stage, model, o = {}) {
  const cars = allCareerCars(st.modList);
  const variantUsed = isStageVariant(cars, model, stage);
  return {
    stage,
    variantUsed,
    stageRestrictorPct: stageRestrictorFor(stage, {
      variantUsed,
      oneMake: o.oneMake
    }),
    ...(variantUsed ? {
      stageModel: stageModelMapper(cars, stage)
    } : {})
  };
}
/** v1.5.2: what 2REAL traffic would do for this session (shown on the briefing and written into the launch). Pure. */
export function twoRealPlanFor(st, season, round, kind, o) {
  const stage = o.stage ?? round.stage ?? "street";
  `${season.id}${round.id}`;
  const cars = fitToPitboxes(season.rivals.length + 1, round.track.pitboxes, !!season.teams);
  return planTwoReal({
    enabled: o.enabled,
    status: o.status,
    kind,
    trackType: round.track.type,
    tier: season.tier,
    aiLevel: careerAiLevel(st, season.tier, stage, season.region, season.series),
    aiCars: kind === "stage" ? 0 : Math.max(0, cars - 1),
    maxAi: st.gridSize?.maxAi,
    hardcore: !!st.hardcore,
    timeMin: roundConditions(season, round, kind).startMin
  });
}
/**
* v1.5.42 field set-up for a career grid: style-matched cars in European / International seasons, the player's current
* rival (storyline nemesis) on boosted aggression, and the field's upgrade parity from the player's power parts.
*/
export function fieldSetupFor(st, season, stageRestrictorPct, fixture) {
  const own = st.cars.find(c => c.uid === season.carUid);
  const up = upgradeLaunchFor(st, season);
  return {
    styleCars: isAwayRegion(season.region),
    rivalName: activeRivalName(st.rivalRoster),
    playerReliefPct: fixture ? 0 : partsReliefPct(own, stageRestrictorPct),
    rdReliefPct: up.rdReliefPct,
    playerPhilosophy: up.philosophy,
    ...(up.pi ? {
      playerPi: up.pi.pi,
      piCap: up.pi.cap
    } : {})
  };
}
/** Launch spec for a weekend session or rally stage of a career round. */
/**
* Share of the player's promised upgrade power that AC can actually deliver.
* Power parts and engine swaps only add power by opening the stage RESTRICTOR.
* Race spec (and a real stage-variant folder) leaves that restrictor at 0, so the
* promised power never arrives. Ballast and class-cap BoP that exist to pay for
* that power must not be applied in that case, or the player is handicapped
* against AI cars that carry neither the upgrade penalty nor the missing power.
* AI_LEVEL is not changed.
*/
export function upgradePowerDeliveredShare(own, stageRestrictorPct, eng) {
  const stage = Math.max(0, Math.round(Number(stageRestrictorPct) || 0));
  if (stage <= 0) return 0;
  const promisedEngine = Math.max(0, -fittedEngine(own).restrictorPct);
  const rawParts = ENGINE_PARTS.reduce((a, part) => a + effectiveLevel(own, part.id) * part.reliefPerLevel, 0);
  const promised = promisedEngine + Math.max(0, Math.min(4, Math.floor(rawParts)));
  if (promised <= 0) return 1;
  const delivered = Math.max(0, eng.relief) + partsReliefPct(own, stage);
  return Math.max(0, Math.min(1, delivered / promised));
}
export function specForRound(st, season, round, kind, o) {
  if (round.track.sim !== "ac" || !round.track.folder) throw new Error("Career rounds run in Assetto Corsa — this round has no AC track.");
  const installedRefs = o.installed.map(c => ({
    id: c.id,
    name: c.name,
    brand: c.brand,
    skins: c.skins
  }));
  const loanedFormula = resolveLoanedFormulaCar(st, season.carUid, installedRefs);
  const formulaRace = isFormulaSeason(season.series);
  if (!loanedFormula) {
    const ownCar = st.cars.find(c => c.uid === season.carUid);
    const frOnly = freeRoamOnlyReason(st, ownCar ? allCareerCars(st.modList).find(c => c.id === ownCar.carId) : void 0);
    if (frOnly) throw new Error(frOnly);
  }
  if (season.series === "endurance") {
    const own = st.cars.find(c => c.uid === season.carUid);
    const careerCar = own ? allCareerCars(st.modList).find(c => c.id === own.carId) : void 0;
    const installedCar = o.installed.find(c => c.id.toLowerCase() === o.model.toLowerCase());
    const badCatalog = careerCar && !carEligibleFor("endurance", careerCar);
    const badInstalled = installedCar && !isEnduranceTopCar({
      series: "endurance",
      class: installedCar.cls
    });
    if (badCatalog || badInstalled) {
      const carName = careerCar?.name ?? installedCar?.name ?? o.model;
      throw new Error(`Endurance Prototype Cup is restricted to top-tier prototypes and hypercars (LMH, LMDh, LMP1, Group C). The ${carName} cannot be launched in Endurance; start a new Endurance season in an eligible top-tier prototype. Your car remains in your garage.`);
    }
  }
  const ev = EVENT_TIERS[season.tier - 1];
  const stage = round.stage ?? "street";
  const suggested = careerAiLevel(st, season.tier, stage, season.region, season.series);
  const eventId = `${season.id}-${round.id}`;
  const ordered = season.teams ? [...season.rivals].sort((a, b) => teamOrder(season, a.teamId) - teamOrder(season, b.teamId)) : season.rivals;
  const banned = new Set(season.rivals.filter(r => r.banNext).map(r => r.name));
  const paired = ordered.filter(r => !banned.has(r.name)).map(r => ({
    p: profileByName(st, season.series, r.name),
    teamId: r.teamId
  })).filter(x => !!x.p);
  const rivals = paired.map(x => ({
    ...x.p,
    caution: season.rivals.find(r => r.name === x.p.name)?.caution ?? 0
  }));
  const cars = fitToPitboxes(season.rivals.length + 1, round.track.pitboxes, !!season.teams);
  const maxAi = Math.max(0, cars - 1);
  const format = eventFormatFor(season.series, round.track);
  const solo = kind === "stage";
  const clubOneMake = isOneMakeSeries(season.series);
  const ss = formulaRace ? {
    stage,
    variantUsed: false,
    stageRestrictorPct: 0
  } : stageSpecFor(st, stage, o.model, {
    oneMake: clubOneMake
  });
  const grid = solo ? {
    entries: [],
    distinctModels: 0,
    duplicated: false,
    poolSize: o.pool.length
  } : formulaRace ? buildFormulaGrid({
    series: season.series,
    playerModel: o.model,
    playerSkin: o.skin,
    pool: o.pool,
    installed: o.installed,
    rivals,
    size: Math.min(maxAi, rivals.length),
    suggested,
    eventId,
    roundIndex: round.index,
    aggressionOffset: careerAggressionOffset(st),
    trackType: round.track.type,
    teamIds: season.teams ? paired.map(x => x.teamId) : void 0,
    playerTeam: season.playerTeam,
    driverRole: formulaDriverRole(st, season.series),
    rivalName: activeRivalName(st.rivalRoster)
  }) : clubOneMake ? buildOneMakeGrid({
    series: season.series,
    playerModel: o.model,
    playerSkin: o.skin,
    installed: o.installed,
    rivals,
    size: Math.min(maxAi, rivals.length),
    suggested,
    eventId,
    aggressionOffset: careerAggressionOffset(st),
    trackType: round.track.type
  }) : (() => {
    const ownC = st.cars.find(c => c.uid === season.carUid);
    const defC = ownC ? allCareerCars(st.modList).find(c => c.id === ownC.carId) : void 0;
    const instC = o.installed.find(c => c.id.toLowerCase() === o.model.toLowerCase());
    const targetClass = (ownC && defC ? licensedRaceClass(st, ownC, defC, instC) : void 0) ?? (instC ? installedCarClass(instC) : void 0);
    return buildGrid({
      series: season.series,
      playerModel: o.model,
      playerSkin: o.skin,
      pool: o.pool,
      installed: o.installed,
      rivals,
      size: Math.min(maxAi, rivals.length),
      suggested,
      eventId,
      aggressionOffset: careerAggressionOffset(st),
      trackType: round.track.type,
      balance: o.balance,
      teamIds: season.teams ? paired.map(x => x.teamId) : void 0,
      playerTeam: season.playerTeam,
      stageNote: stageNoteFor(st, season, stage, o.model),
      stageModel: ss.stageModel,
      targetClass,
      ...fieldSetupFor(st, season, ss.stageRestrictorPct, o.fixture)
    });
  })();
  if (kind === "race" && !solo) grid.entries = applyRivalGridDrops(grid.entries, season.rivals);
  const cond = roundConditions(season, round, kind, o.weathers);
  const weather = cond.weather.preset ?? pickWeather(o.weathers, eventId, season.series === "rally");
  if (!weather) throw new Error("No weather presets found in your AC content/weather folder.");
  const damagePenalty = o.fixture ? 0 : damageRestrictor(damageOf(st.cars.find(c => c.uid === season.carUid)));
  const oneMake = !solo && "balance" in grid && grid.balance?.mode === "one-make";
  const up = upgradeLaunchFor(st, season, {
    oneMake,
    fixture: o.fixture,
    trackType: round.track.type
  });
  const bopRaw = up.pi?.bop ?? {
    overPi: 0,
    ballastKg: 0,
    restrictorPct: 0
  };
  const wearPenalty = o.fixture || oneMake ? 0 : up.health?.wearRestrictorPct ?? 0;
  const mapAdd = Math.max(0, up.mapRestrictorPct),
    mapRelief = Math.max(0, -up.mapRestrictorPct);
  const ownCar = st.cars.find(c => c.uid === season.carUid);
  const skipEng = {
    fixture: o.fixture,
    oneMake
  };
  const eng = engineRestrictor(ownCar, ss.stageRestrictorPct, skipEng);
  const upgradePowerShare = upgradePowerDeliveredShare(ownCar, ss.stageRestrictorPct, eng);
  const engBallast = Math.round(engineBallastKg(ownCar, skipEng) * upgradePowerShare);
  const bop = {
    overPi: bopRaw.overPi,
    ballastKg: Math.round(bopRaw.ballastKg * upgradePowerShare),
    restrictorPct: Math.round(bopRaw.restrictorPct * upgradePowerShare)
  };
  const drop = kind === "race" ? Math.max(0, st.stewards?.season === season.number ? st.stewards.gridDrop ?? 0 : 0) : 0;
  const qualiPos = round.qualifying?.position ?? grid.entries.length + 1;
  const startingPosition = kind === "race" ? round.qualiForfeit ? grid.entries.length + 1 : Math.min(grid.entries.length + 1, qualiPos + drop) : void 0;
  const spec = {
    tag: {
      kind: solo ? "stage" : "weekend",
      id: `${round.id}:${kind}${solo ? `:${o.stageIndex ?? 0}` : ""}`,
      label: `${round.track.name} — ${solo ? stageLabel(o.stageIndex ?? 0) : kind === "race" ? raceSessionLabel(format) : kind}`,
      fixture: o.fixture
    },
    session: weekendSessionKind(kind),
    car: formulaRace && grid.playerModel ? {
      model: grid.playerModel,
      skin: grid.playerSkin ?? null
    } : {
      model: o.model,
      skin: o.skin
    },
    track: {
      folder: round.track.folder,
      layout: round.track.layout ?? null
    },
    driverName: o.driverName,
    grid: grid.entries,
    aiLevel: suggested,
    laps: kind === "race" ? raceLapsForRound(season, round, ev.raceLaps, loanedFormula?.careerCar ?? allCareerCars(st.modList).find(c => c.id === ownCar?.carId)) : void 0,
    sessionName: solo ? EVENT_SESSION_NAME.stage : kind === "race" ? EVENT_SESSION_NAME[format] : void 0,
    durationMin: kind === "practice" ? sessionMinutes(o.practiceMin, 25) : kind === "qualifying" ? sessionMinutes(o.qualifyingMin, 25) : solo ? 10 : void 0,
    weather,
    timeMin: cond.startMin,
    ...(cond.timeMult !== 1 ? {
      timeMult: cond.timeMult
    } : {}),
    ambientC: cond.ambientC,
    roadC: cond.roadC,
    conditions: cond,
    penalties: true,
    jumpStartPenalty: 1,
    fixedSetup: false,
    startingPosition,
    trackType: round.track.type,
    dropPorsche: !seriesKeepsPorsche(season.series),
    player: formulaRace ? {
      ballastKg: grid.balance?.player.applied.ballastKg ?? 0,
      restrictorPct: grid.balance?.player.applied.restrictorPct ?? 0
    } : {
      ballastKg: (grid.balance?.player.applied.ballastKg ?? 0) + bop.ballastKg + engBallast,
      restrictorPct: Math.min(12, Math.max((() => {
        const d = ownCar ? allCareerCars(st.modList).find(c => c.id === ownCar.carId) : void 0;
        return ownCar && d ? legacyLicensedRestrictorFloor(st, ownCar, d, o.installed.find(c => c.id.toLowerCase() === o.model.toLowerCase())) : 0;
      })(), (grid.balance?.player.applied.restrictorPct ?? 0) + damagePenalty + wearPenalty + bop.restrictorPct + mapAdd + eng.add))
    },
    ...(!formulaRace && damagePenalty ? {
      damagePenaltyPct: damagePenalty
    } : {}),
    ...(!formulaRace && up.pi ? {
      upgrade: {
        pi: up.pi.pi,
        cap: up.pi.cap,
        overPi: up.pi.bop.overPi,
        bopBallastKg: bop.ballastKg,
        bopRestrictorPct: bop.restrictorPct,
        philosophy: up.philosophy,
        wearPct: up.health?.wear ?? 0,
        wearPenaltyPct: wearPenalty,
        mapRestrictorPct: o.fixture || oneMake ? 0 : up.mapRestrictorPct,
        rdReliefPct: up.rdReliefPct,
        notes: upgradePowerShare < 1 ? up.notes.map(n => n.includes("BoP on your car") ? "Class-cap BoP is not applied: the upgrade power it offsets cannot be delivered in Assetto Corsa at this stage (stage RESTRICTOR already 0), so your car is not ballasted for it." : n) : up.notes
      }
    } : {}),
    stageRestrictorPct: formulaRace ? 0 : ss.stageRestrictorPct,
    ...(() => {
      if (formulaRace) return {};
      const relief = o.fixture ? 0 : Math.min(Math.max(0, Math.round(ss.stageRestrictorPct)), partsReliefPct(ownCar, ss.stageRestrictorPct) + mapRelief + eng.relief);
      return {
        ...(relief ? {
          playerPartsReliefPct: relief
        } : {}),
        ...(ownCar?.paddleShiftConverted ? {
          paddleShift: true
        } : {})
      };
    })(),
    ...(season.carUid && !loanedFormula ? {
      carDamage: {
        carUid: season.carUid,
        zones: o.fixture ? emptyZones() : damageOf(ownCar)
      }
    } : {}),
    ...(season.carUid && !clubOneMake && !loanedFormula ? {
      setupName: SETUP_FILE,
      setupIni: buildSetupIni(setupOf(ownCar))
    } : {})
  };
  const twoReal = o.twoReal ? twoRealPlanFor(st, season, round, kind, {
    ...o.twoReal,
    stage
  }) : void 0;
  const lt = twoReal ? launchFromPlan(twoReal) : void 0;
  if (lt) spec.twoReal = lt;
  return {
    spec: clubOneMake && !solo ? oneMakeLaunch(spec) : spec,
    grid,
    twoReal
  };
}
/** Spec for a programme test / challenge / hotlap from the Challenges page (solo hotlap or time attack). */
export function specForHotlap(o) {
  if (o.track.sim !== "ac" || !o.track.folder) throw new Error("Needs an Assetto Corsa track.");
  const weather = pickWeather(o.weathers, o.id);
  if (!weather) throw new Error("No weather presets found in your AC content/weather folder.");
  return {
    tag: {
      kind: o.kind,
      id: o.id,
      label: o.label,
      fixture: o.fixture
    },
    session: o.timeAttack ? "timeattack" : "hotlap",
    car: {
      model: o.model,
      skin: o.skin
    },
    track: {
      folder: o.track.folder,
      layout: o.track.layout ?? null
    },
    driverName: o.driverName,
    grid: [],
    aiLevel: 90,
    durationMin: o.durationMin ?? 15,
    weather,
    timeMin: 840,
    ambientC: 20,
    roadC: 26,
    penalties: true,
    jumpStartPenalty: 1,
    fixedSetup: false
  };
}
/** Rival challenge → AC session. Sprint/best-of-3/small grid = race; hotlap duel / stage time-off = a practice session with the rival on track (AC records both drivers' laps). */
export function specForChallenge(st, ch, o) {
  {
    const ownCar = st.cars.find(c => c.uid === ch.carUid);
    const frOnly = freeRoamOnlyReason(st, ownCar ? allCareerCars(st.modList).find(c => c.id === ownCar.carId) : void 0);
    if (frOnly) throw new Error(frOnly);
  }
  const p = (st.rivalRoster ?? []).find(x => x.id === ch.rivalId);
  const ss = stageSpecFor(st, st.cars.find(c => c.uid === ch.carUid)?.stage ?? "street", ch.carModel);
  const rival = {
    model: ch.rivalCar.model,
    skin: ch.rivalCar.skin,
    driverName: ch.rivalName,
    aiLevel: ch.aiLevel,
    aiAggression: safeAiAggression(ch.aggression, {
      trackType: ch.track.type,
      series: ch.series,
      car: o.installed.find(c => c.id === ch.rivalCar.model) ?? null,
      model: ch.rivalCar.model
    }),
    aiAggressionRaw: ch.aggression,
    rivalId: ch.rivalId,
    band: p?.band ?? "mid",
    duplicate: false
  };
  let grid = [rival];
  if (ch.format === "minigrid") {
    const others = rosterFor(st, ch.series).filter(x => x.id !== ch.rivalId).slice(0, 4);
    grid = [rival, ...buildGrid({
      series: ch.series,
      playerModel: ch.carModel,
      pool: o.pool,
      installed: o.installed,
      rivals: others,
      size: others.length,
      suggested: ch.aiLevel,
      eventId: ch.id,
      balance: o.balance,
      trackType: ch.track.type
    }).entries];
  }
  const race = ch.format === "sprint" || ch.format === "bo3" || ch.format === "minigrid";
  const cond = conditionsFor({
    date: calendarDate(st),
    country: ch.track.country,
    timeOfDay: challengeTimeOfDay(ch.id),
    eventName: challengeTimeOfDay(ch.id) === "day" ? null : "Night duel vs " + ch.rivalName,
    floodlit: challengeTimeOfDay(ch.id) === "night",
    session: race ? "race" : "other",
    seed: ch.id,
    weathers: o.weathers,
    dayStartMin: ch.conditions.timeMin
  });
  return {
    tag: {
      kind: "rival",
      id: `${ch.id}${ch.format === "bo3" ? `:h${o.heat ?? 1}` : ""}`,
      label: `Challenge vs ${ch.rivalName}`,
      fixture: o.fixture
    },
    session: race ? "race" : "practice",
    car: {
      model: ch.carModel,
      skin: o.skin
    },
    track: {
      folder: ch.track.folder,
      layout: ch.track.layout ?? null
    },
    driverName: o.driverName,
    grid,
    aiLevel: ch.aiLevel,
    laps: ch.format === "bo3" ? 2 : race ? ch.laps : void 0,
    durationMin: race ? void 0 : 10,
    weather: cond.weather.preset ?? ch.conditions.weather,
    timeMin: cond.startMin,
    ...(cond.timeMult !== 1 ? {
      timeMult: cond.timeMult
    } : {}),
    ambientC: cond.ambientC,
    roadC: cond.roadC,
    conditions: cond,
    penalties: true,
    jumpStartPenalty: 1,
    fixedSetup: false,
    startingPosition: race ? 2 : void 0,
    trackType: ch.track.type,
    stageRestrictorPct: ss.stageRestrictorPct,
    ...(ch.carUid ? {
      carDamage: {
        carUid: ch.carUid,
        zones: o.fixture ? emptyZones() : damageOf(st.cars.find(c => c.uid === ch.carUid))
      }
    } : {}),
    ...(ch.carUid ? {
      setupName: SETUP_FILE,
      setupIni: buildSetupIni(setupOf(st.cars.find(c => c.uid === ch.carUid)))
    } : {})
  };
}
/** Who won a challenge session, from AC's own result file. */
export function challengeResult(ch, r) {
  if (!r.ok) return null;
  const rivalIdx = r.drivers.findIndex(d => d.name === ch.rivalName);
  if (rivalIdx < 0) return null;
  if (ch.format === "hotlap" || ch.format === "stage") {
    const me = r.drivers[0]?.bestSec,
      them = r.drivers[rivalIdx]?.bestSec;
    if (me == null) return {
      won: false,
      detail: "No valid lap set."
    };
    if (them == null) return {
      won: true,
      detail: `${ch.rivalName} set no valid lap.`
    };
    return {
      won: me < them,
      detail: `Best lap ${me.toFixed(3)} vs ${them.toFixed(3)} (Assetto Corsa result)`
    };
  }
  const mine = r.drivers[0]?.position,
    theirs = r.drivers[rivalIdx]?.position;
  if (mine == null || theirs == null) return null;
  return {
    won: mine < theirs,
    detail: `Finished P${mine}, ${ch.rivalName} P${theirs} (Assetto Corsa result)`
  };
}
/** Weekend results from AC: qualifying position by best lap, race position from raceResult. */
export function roundPositionFromAc(kind, r) {
  if (!r.ok) return null;
  if (kind === "race") {
    const me = r.drivers.find(d => d.index === 0);
    if (me && me.classified === false) return null;
    return r.position;
  }
  if (kind === "qualifying") return rankByBest(r).find(x => x.index === 0)?.position ?? null;
  return null;
}
export function lapsFromAc(r, sessionId, fixture = false) {
  return careerLapsFrom(r, sessionId, fixture);
}
