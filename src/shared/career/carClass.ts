// @ts-nocheck
import { branchOfferStatus, seriesGate } from './branches'
import { SERIES, licenceById } from './catalog'
import { ENGINE_PARTS, effectiveLevel, partsReliefPct } from './engineParts'
import { engineBallastKg, engineRestrictor, fittedEngine } from './engineTypes'
import { canOwn, canUpgrade } from './formulaContract'
import { isMakerClub, makerClubById } from './makerClubs'
import { rateAll } from './perf'
import { STAGE_RESTRICTOR } from './stageSpec'
import { engineMapOf } from './upgradeSystem'
export var RACING_CLASSES = ["D", "C", "B", "A", "Pro"];
export var RACING_CLASS_RANK = {
  D: 1,
  C: 2,
  B: 3,
  A: 4,
  Pro: 5
};
export var CLASS_PI_THRESHOLDS = {
  D_MAX: 114,
  C_MIN: 115,
  C_MAX: 144,
  B_MIN: 145,
  B_MAX: 184,
  A_MIN: 185
};
export var RACING_CLASS_META = {
  D: {
    id: "D",
    label: "Class D",
    short: "D",
    colour: "#38bdf8",
    tagline: "Standard spec hatches, everyday road cars, classic club & starter karts/rally",
    piRange: "PI < 115",
    requiredLicence: "club",
    licenceLabel: "Class D Road Licence (or Rookie starter)"
  },
  C: {
    id: "C",
    label: "Class C",
    short: "C",
    colour: "#34d399",
    tagline: "Rally-spec hatches, S-class hot hatches, sporty coupes & shifter karts",
    piRange: "PI 115–144",
    requiredLicence: "national",
    licenceLabel: "Class C Road Licence"
  },
  B: {
    id: "B",
    label: "Class B",
    short: "B",
    colour: "#fb923c",
    tagline: "Supercars & track-bred sports cars",
    piRange: "PI 145–184",
    requiredLicence: "national",
    licenceLabel: "Apex National Licence (FIA Grade B)"
  },
  A: {
    id: "A",
    label: "Class A",
    short: "A",
    colour: "#f43f5e",
    tagline: "Hypercars & flagship road/track monsters",
    piRange: "PI 185+",
    requiredLicence: "international",
    licenceLabel: "Apex International Licence (FIA Grade A)"
  },
  Pro: {
    id: "Pro",
    label: "Pro",
    short: "Pro",
    colour: "#c084fc",
    tagline: "GT, Formula / F1, Touring & Endurance race machinery (career ladder)",
    piRange: "Race Spec",
    requiredLicence: "international",
    licenceLabel: "Pro Road Licence (+ Career Ladder)"
  }
};
export var PRO_SERIES = /* @__PURE__ */new Set(["gt4", "gt3", "touring", "lmp3", "lmp2", "endurance", "f3", "f2", "f1", "formula"]);
export var PRO_SCANNER_CLASSES = /* @__PURE__ */new Set(["gt4", "gt3", "gte", "gt2", "gt1", "cup", "touring", "tcr", "formula", "formula-junior", "historic-formula", "indycar", "lmp1", "lmp2", "lmp3", "lmh", "lmdh", "stock-car"]);
export var PROTO_REGEX = /\blmp[123]?\b|\blmh\b|\blmdh\b|group\s*c\b|\b919\b|\b962c?\b|\b787b\b|\bts040\b|\bgr010\b|\br18\b|\b9x8\b|\bmercedes[-\s_]*benz[-\s_]*c9\b|\bc9\b|\bprototype\b|\bdaytona\s*proto|\bgt1\b|\bgt3\b|\bgt4\b|\bgte\b|\bgt2\b|\bbtcc\b|\btcr\b|\bdtm\b|\bf1\b|\bf2\b|\bf3\b|\bf4\b|\bformula\b/i;
export var ROAD_HYPERCAR_REGEX = /laferrari|mclaren\s*p1|\bp1\b|918\s*spyder|huayra|zonda|valkyrie|jesko|chiron|veyron|regera|agera|senna|centenario|veneno|sian|revuelto|sf90|fxx|vulcan|battista|nevera|gemera|speedtail|elva|valour|utopia|bolide|solus/i;
export var ROAD_SUPERCAR_REGEX = /458|488|f8\s*tributo|812|f12|f40|f50|enzo|gallardo|huracan|huracán|aventador|murcielago|diablo|countach|mp4[-\s]?12c|570s|650s|720s|765lt|artura|r8\b|sls\s*amg|amg\s*gt(?!3|4)|gt[-\s]?r\s*nismo|911\s*gt[23]\s*rs|911\s*turbo|carrera\s*gt|viper|corvette\s*z06|corvette\s*zr1|ford\s*gt|nsx\b|evora|emira|vantage|db11|dbs\b|mc20|murci/i;
/** Fallback stock PI when neither installed physics nor catalogue specs exist. */
export function fallbackSeriesPi(car) {
  if (car.grade === "S") return 128;
  const tier = car.tier ?? 1;
  switch (car.series) {
    case "hothatch":
      return tier >= 3 ? 122 : tier === 2 ? 105 : 92;
    case "vwclub":
      return tier >= 2 ? 104 : 88;
    case "kart":
      return tier >= 3 ? 132 : tier === 2 ? 118 : 90;
    case "rally":
      return tier >= 3 ? 136 : tier === 2 ? 122 : 98;
    case "supercar":
      return tier >= 3 ? 174 : tier === 2 ? 162 : 152;
    case "hypercar":
      return tier >= 3 ? 215 : tier === 2 ? 200 : 190;
    case "touring":
      return 146;
    case "gt4":
      return 148;
    case "gt3":
      return 168;
    case "lmp3":
      return 182;
    case "lmp2":
      return 205;
    case "f3":
    case "formula":
      return 165;
    case "f2":
      return 192;
    case "f1":
      return 245;
    case "endurance":
      return 230;
    default:
      if (car.class === "hypercar") return 200;
      if (car.class === "road-sport") return 155;
      if (PRO_SCANNER_CLASSES.has(car.class)) return 165;
      return tier >= 3 ? 125 : tier === 2 ? 108 : 94;
  }
}
/** Clamp obviously corrupted mod physics PI (e.g. missing decimal in weight giving 5820 PI). */
export function sanitizePi(pi) {
  if (pi == null || !Number.isFinite(pi) || pi < 30 || pi > 420) return null;
  return Math.round(pi);
}
/** Compute stock perf.ts-based PI for an installed AC car. */
export function installedCarPi(car) {
  const clean = sanitizePi(rateAll([car]).get(car.id.toLowerCase())?.index);
  if (clean != null) return clean;
  const bhp = car.bhp ?? car.specs?.ui?.bhp;
  const mass = car.weightKg ?? car.specs?.ui?.weightKg ?? car.specs?.data?.massKg;
  if (bhp && mass && bhp > 15 && bhp < 3e3 && mass > 120 && mass < 4e3) {
    const pw = bhp / mass * 1e3;
    const tr = car.drivetrain === "AWD" ? 1.02 : car.drivetrain === "FWD" ? .99 : 1;
    return sanitizePi(100 * Math.sqrt(pw / 150) * tr);
  }
  return null;
}
/** Compute stock perf.ts-based PI for a CareerCar (using linked installed physics when available). */
export function carPerfIndex(car, installed) {
  if (installed) {
    const instPi = installedCarPi(installed);
    if (instPi != null) return instPi;
  }
  const bhp = car.specs?.bhp;
  const mass = car.specs?.weightKg;
  if (bhp && mass && bhp > 15 && bhp < 3e3 && mass > 120 && mass < 4e3) {
    const pw = bhp / mass * 1e3;
    const tr = car.drivetrain === "AWD" ? 1.02 : car.drivetrain === "FWD" ? .99 : 1;
    const pi = sanitizePi(100 * Math.sqrt(pw / 150) * tr);
    if (pi != null) return pi;
  }
  return fallbackSeriesPi(car);
}
/** Map a numeric PI onto non-Pro classes D / C / B / A. */
export function nonProClassFromPi(pi) {
  if (pi >= CLASS_PI_THRESHOLDS.A_MIN) return "A";
  if (pi >= CLASS_PI_THRESHOLDS.B_MIN) return "B";
  if (pi >= CLASS_PI_THRESHOLDS.C_MIN) return "C";
  return "D";
}
/** Deterministic RacingClass for any installed AC car. */
export function installedCarClass(car) {
  const cls = (car.cls ?? "").toLowerCase();
  const text = [car.id, car.name ?? "", ...(car.tags ?? [])].join(" ");
  if (PRO_SCANNER_CLASSES.has(cls)) return "Pro";
  if (cls === "hypercar") {
    if (PROTO_REGEX.test(text) && !ROAD_HYPERCAR_REGEX.test(text)) return "Pro";
    return "A";
  }
  if (cls === "kart") {
    const pi = installedCarPi(car);
    if (pi != null) return pi >= CLASS_PI_THRESHOLDS.C_MIN ? "C" : "D";
    return /shifter|125|250|superkart|kz/i.test(text) ? "C" : "D";
  }
  if (PROTO_REGEX.test(text) && !/street|road|hot ?hatch/i.test(text)) return "Pro";
  const pi = installedCarPi(car);
  if (pi != null) return nonProClassFromPi(pi);
  if (ROAD_HYPERCAR_REGEX.test(text)) return "A";
  if (ROAD_SUPERCAR_REGEX.test(text)) return "B";
  if (/rally|wrc|r5|gr\.?a|track|type\s*r|sti|evo|quattro|amg|gti|rs\b/i.test(text)) return "C";
  return "D";
}
/** Deterministic stock RacingClass for any catalogue CareerCar. */
export function stockCarClass(car, installed) {
  if (PRO_SERIES.has(car.series)) return "Pro";
  if (PRO_SCANNER_CLASSES.has(car.class) && !["hothatch", "vwclub", "kart", "rally"].includes(car.series)) return "Pro";
  if (car.series === "hypercar") {
    if (PROTO_REGEX.test(car.name) && !ROAD_HYPERCAR_REGEX.test(car.name)) return "Pro";
    return "A";
  }
  const pi = carPerfIndex(car, installed);
  if (car.series === "supercar") return pi >= CLASS_PI_THRESHOLDS.A_MIN ? "A" : "B";
  if (car.grade === "S") {
    const byPi = nonProClassFromPi(pi);
    return RACING_CLASS_RANK[byPi] < RACING_CLASS_RANK.C ? "C" : byPi;
  }
  if (car.series === "rally") {
    const byPi = nonProClassFromPi(pi);
    if (car.tier >= 2 && RACING_CLASS_RANK[byPi] < RACING_CLASS_RANK.C) return "C";
    return byPi;
  }
  if (car.series === "kart") return car.tier >= 2 || pi >= CLASS_PI_THRESHOLDS.C_MIN ? "C" : "D";
  return nonProClassFromPi(pi);
}
/**
* Real AC-delivered PI multiplier from all installed performance upgrades (>= 1.0).
* Reflects the actual power (1 - effectiveRestrictor) and delivered engine ballast applied in AC
* relative to the car's Street-spec baseline (12% restrictor).
*/
export function upgradePiMultiplier(own, o = {}) {
  if (!own) return 1;
  const stageRestrictor = STAGE_RESTRICTOR[own.stage ?? "street"] ?? STAGE_RESTRICTOR.street;
  const eng = engineRestrictor(own, stageRestrictor);
  const partsRelief = partsReliefPct(own, stageRestrictor);
  const mapRelief = engineMapOf(own) === "aggressive" ? 2 : 0;
  const totalRelief = Math.min(stageRestrictor, partsRelief + mapRelief + eng.relief);
  const effectiveRestrictor = Math.max(0, stageRestrictor - totalRelief) + eng.add;
  const streetPower = 1 - STAGE_RESTRICTOR.street / 100;
  const powerRatio = Math.max(.5, 1 - effectiveRestrictor / 100) / streetPower;
  let share = 0;
  if (stageRestrictor > 0) {
    const promisedEngine = Math.max(0, -fittedEngine(own).restrictorPct);
    const rawParts = ENGINE_PARTS.reduce((a, part) => a + effectiveLevel(own, part.id) * part.reliefPerLevel, 0);
    const promised = promisedEngine + Math.max(0, Math.min(4, Math.floor(rawParts)));
    share = promised <= 0 ? 1 : Math.max(0, Math.min(1, (Math.max(0, eng.relief) + partsRelief) / promised));
  }
  const deliveredBallast = Math.round(engineBallastKg(own) * share);
  const baseMass = o.massKg && o.massKg > 120 ? o.massKg : 1200;
  const massRatio = (baseMass + deliveredBallast) / baseMass;
  let mult = Math.sqrt(powerRatio / massRatio);
  if (own.paddleShiftConverted) mult += .005;
  return +Math.max(1, mult).toFixed(4);
}
/** Current upgraded perf.ts-based PI of an owned car. */
export function upgradedPerfIndex(own, def, installed) {
  const base = carPerfIndex(def, installed);
  const massKg = installed?.specs?.data?.massKg ?? installed?.weightKg ?? def.specs?.weightKg ?? null;
  return Math.round(base * upgradePiMultiplier(own, {
    massKg
  }));
}
/**
* Current RacingClass of an owned car, accounting for stage, engine swap, engine-bay parts,
* paddle shift and aggressive engine map as actually delivered in Assetto Corsa.
* Never lowers a car below its stock class; Pro stays Pro.
*/
export function ownedCarClass(own, def, installed) {
  const baseClass = stockCarClass(def, installed);
  if (baseClass === "Pro") return "Pro";
  const upClass = nonProClassFromPi(upgradedPerfIndex(own, def, installed));
  return RACING_CLASS_RANK[upClass] >= RACING_CLASS_RANK[baseClass] ? upClass : baseClass;
}
/**
* Preview whether a candidate upgrade (next stage, engine swap, or engine part) promotes the car
* into a higher class, and whether it rises above an active in-progress season's class.
*/
export function previewUpgradeClass(own, def, patch, o = {}) {
  const next = {
    stage: patch.stage ?? own.stage,
    parts: patch.parts ? {
      ...(own.parts ?? {}),
      ...patch.parts
    } : own.parts,
    calibration: patch.calibration ?? own.calibration,
    paddleShiftConverted: patch.paddleShiftConverted ?? own.paddleShiftConverted,
    engineMap: patch.engineMap ?? own.engineMap,
    engineType: patch.engineType ?? own.engineType
  };
  const beforePi = upgradedPerfIndex(own, def, o.installed);
  const afterPi = upgradedPerfIndex(next, def, o.installed);
  const beforeClass = ownedCarClass(own, def, o.installed);
  const afterClass = ownedCarClass(next, def, o.installed);
  const promoted = RACING_CLASS_RANK[afterClass] > RACING_CLASS_RANK[beforeClass];
  let seasonWarning = null;
  const season = o.activeSeason;
  if (promoted && season && !season.done && season.carUid === own.uid) {
    if (!seriesAllowedClasses(season.series).includes(afterClass)) seasonWarning = `Moves this car from ${RACING_CLASS_META[beforeClass].label} to ${RACING_CLASS_META[afterClass].label} (above your active ${SERIES.find(s => s.id === season.series)?.short ?? season.series} season). You can still finish this season; future seasons will use ${RACING_CLASS_META[afterClass].label}.`;
  }
  return {
    beforeClass,
    afterClass,
    promoted,
    beforePi,
    afterPi,
    seasonWarning
  };
}
/** Which career ladder branch governs a Pro series or Pro car. */
export function proBranchForSeries(seriesId) {
  if (seriesId === "touring" || seriesId === "gt4" || seriesId === "gt3" || seriesId === "lmp3" || seriesId === "lmp2" || seriesId === "supercar" || seriesId === "hypercar" || seriesId === "endurance") return "hothatch";
  if (seriesId === "f3" || seriesId === "f2" || seriesId === "f1" || seriesId === "formula") return "kart";
  if (seriesId === "rally") return "rally";
  if (isMakerClub(seriesId)) {
    const club = makerClubById(seriesId);
    return club ? proBranchForSeries(club.parent) : null;
  }
  return null;
}
export function proBranchForCar(car) {
  const bySer = proBranchForSeries(car.series);
  if (bySer) return bySer;
  if (["touring", "tcr", "gt4", "gt3", "gte", "gt2", "lmp2", "lmp3", "stock-car"].includes(car.class)) return "hothatch";
  if (["formula", "formula-junior", "historic-formula", "indycar"].includes(car.class)) return "kart";
  return null;
}
export var PRO_BRANCH_LABEL = {
  hothatch: "Hot Hatch → Supercar → Touring → GT → Endurance (Le Mans) ladder",
  kart: "Karting → F4/FR → F3 → F2 → F1 (FIA Global Pathway)",
  rally: "FIA Rally Pyramid (Rally5/4 → Rally3 → WRC Rally1)"
};
/** Which Pro branches the player has unlocked via accepted career-ladder offers. */
export function unlockedProBranches(st) {
  const out = [];
  if (branchOfferStatus(st, "hothatch-supercar") === "accepted" || branchOfferStatus(st, "supercar-touring") === "accepted" || branchOfferStatus(st, "hothatch-touring") === "accepted" || branchOfferStatus(st, "touring-gt4") === "accepted" || branchOfferStatus(st, "gt4-gt3") === "accepted" || branchOfferStatus(st, "gt3-lmp3") === "accepted" || branchOfferStatus(st, "lmp3-lmp2") === "accepted" || branchOfferStatus(st, "lmp2-endurance") === "accepted" || branchOfferStatus(st, "gt3-endurance") === "accepted" || branchOfferStatus(st, "hothatch-pro") === "accepted") out.push("hothatch");
  if (branchOfferStatus(st, "kart-formula") === "accepted" || branchOfferStatus(st, "formula-f3") === "accepted" || branchOfferStatus(st, "kart-f3") === "accepted" || branchOfferStatus(st, "f3-f2") === "accepted" || branchOfferStatus(st, "f2-f1") === "accepted") out.push("kart");
  if (branchOfferStatus(st, "rally-wrc") === "accepted" || branchOfferStatus(st, "rally-touring") === "accepted" || branchOfferStatus(st, "touring-endurance") === "accepted") out.push("rally");
  return out;
}
/** Highest road/circuit car class unlocked by the player's licences (Pro still checks career ladder). */
export function highestLicenceClass(st) {
  const held = new Set(st.licences);
  if (held.has("international")) return "Pro";
  if (held.has("class-a")) return "A";
  if (held.has("class-b")) return "B";
  if (held.has("national")) return "C";
  if (held.has("club") || held.has("novice") || held.has("rally-novice")) return "D";
  return null;
}
/** Whether the player's held licences unlock a given non-Pro class (or Rally Class C via rally-club). */
export function licenceUnlocksClass(st, cls, series) {
  const held = new Set(st.licences);
  if (cls === "D") return held.has("novice") || held.has("club") || held.has("rally-novice") || held.has("national") || held.has("class-b") || held.has("class-a") || held.has("international");
  if (cls === "C") {
    if (series === "rally" && (held.has("rally-club") || held.has("rally-national"))) return true;
    return held.has("national") || held.has("class-b") || held.has("class-a") || held.has("international");
  }
  if (cls === "B") return held.has("national") || held.has("class-b") || held.has("class-a") || held.has("international");
  if (cls === "A") return held.has("international") || held.has("class-a");
  return held.has("international");
}
/**
* Check whether the player can purchase a catalogue car in the Dealership.
* Each licence unlocks its class and all lower classes:
*   Rookie / Class D -> D; Class C -> C & D; Class B -> B, C, D; Class A -> A..D;
*   Pro -> Pro cars of the career ladder(s) the player followed (Hot Hatch -> GT, Karting -> Formula/F1, Rally -> Touring/Endurance).
* Feeder ladder offers (e.g. Karting -> F3, Rally -> Touring) also unlock purchasing cars for that accepted step.
*/
export function carPurchaseCheck(st, car, installed) {
  const cls = stockCarClass(car, installed);
  const meta = RACING_CLASS_META[cls];
  const ownVerdict = canOwn({
    carId: car.id,
    series: car.series
  });
  if (!ownVerdict.ok) return {
    ok: false,
    carClass: cls,
    requiredLicence: meta.requiredLicence,
    requiredLabel: meta.licenceLabel,
    branchRequired: "kart",
    reason: ownVerdict.reason ?? "Formula cars are only offered by teams and cannot be bought."
  };
  if (cls !== "Pro") return licenceUnlocksClass(st, cls, car.series) ? {
    ok: true,
    carClass: cls,
    requiredLicence: meta.requiredLicence,
    requiredLabel: meta.licenceLabel
  } : {
    ok: false,
    carClass: cls,
    requiredLicence: meta.requiredLicence,
    requiredLabel: meta.licenceLabel,
    reason: `${meta.label} car — requires the ${licenceById(meta.requiredLicence)?.name ?? meta.licenceLabel} to purchase.`
  };
  const branch = proBranchForCar(car);
  const gate = seriesGate(st, car.series);
  const hasProLicence = st.licences.includes("international");
  const ser = SERIES.find(s => s.id === car.series);
  const hasSeriesLic = !ser?.minLicence || st.licences.includes(ser.minLicence);
  if (gate.open && (hasProLicence || hasSeriesLic)) return {
    ok: true,
    carClass: "Pro",
    requiredLicence: "international",
    requiredLabel: meta.licenceLabel,
    branchRequired: branch
  };
  if (hasProLicence && !gate.open) {
    const bLabel = branch ? PRO_BRANCH_LABEL[branch] : "its career ladder";
    return {
      ok: false,
      carClass: "Pro",
      requiredLicence: "international",
      requiredLabel: `Pro Licence · ${bLabel}`,
      branchRequired: branch,
      reason: `Pro car (${ser?.short ?? car.series}) — unlock via the ${bLabel} and accept the works offer.`
    };
  }
  const bLabel = branch ? ` (${PRO_BRANCH_LABEL[branch]})` : "";
  return {
    ok: false,
    carClass: "Pro",
    requiredLicence: "international",
    requiredLabel: `Pro Road Licence${bLabel}`,
    branchRequired: branch,
    reason: `Pro car — requires the Pro Road Licence${bLabel}.`
  };
}
/** Allowed racing classes for entering a series. */
export function seriesAllowedClasses(seriesId) {
  if (isMakerClub(seriesId)) {
    const club = makerClubById(seriesId);
    return club ? seriesAllowedClasses(club.parent) : ["D", "C", "B", "A", "Pro"];
  }
  switch (seriesId) {
    case "hothatch":
      return ["D", "C"];
    case "vwclub":
      return ["D", "C"];
    case "kart":
      return ["D", "C"];
    case "rally":
      return ["D", "C"];
    case "supercar":
      return ["B"];
    case "hypercar":
      return ["A"];
    case "transit":
    case "offroad":
    case "pickup":
      return ["D", "C"];
    case "suv":
      return ["D", "C", "B"];
    case "gt4":
    case "gt3":
    case "touring":
    case "lmp3":
    case "lmp2":
    case "endurance":
    case "f3":
    case "f2":
    case "f1":
    case "formula":
      return ["Pro"];
    default:
      return ["D", "C", "B", "A", "Pro"];
  }
}
/** Primary display class for a series (or for a specific entered car when the series runs D & C classes). */
export function seriesRacingClass(seriesId, carClass) {
  const allowed = seriesAllowedClasses(seriesId);
  if (carClass && allowed.includes(carClass)) return carClass;
  return allowed[0] ?? "D";
}
/** Human-readable class badge text for a series (e.g. "Class D / C", "Class B", "Class A", "Pro"). */
export function seriesClassBadge(seriesId, carClass) {
  if (carClass) return RACING_CLASS_META[carClass].label;
  const allowed = seriesAllowedClasses(seriesId);
  if (allowed.length === 1) return RACING_CLASS_META[allowed[0]].label;
  return "Class " + allowed.join(" / ");
}
/**
* Check whether an owned car (at its current upgraded class) is class-eligible to start a NEW season in seriesId.
* Returns null if eligible, or an explanatory error message if its upgraded class does not match.
*/
export function seasonClassMismatch(own, def, seriesId, installed, st) {
  if (isMakerClub(seriesId)) return null;
  const curClass = st ? licensedRaceClass(st, own, def, installed) : ownedCarClass(own, def, installed);
  const allowed = seriesAllowedClasses(seriesId);
  if (allowed.includes(curClass)) return null;
  const serName = SERIES.find(s => s.id === seriesId)?.short ?? seriesId;
  const allowedLabel = allowed.map(c => RACING_CLASS_META[c].label).join(" / ");
  const stockCls = stockCarClass(def, installed);
  const upgradedNote = stockCls !== curClass ? ` (upgraded from ${RACING_CLASS_META[stockCls].label})` : "";
  return `Your ${def.name} is currently ${RACING_CLASS_META[curClass].label}${upgradedNote}, but ${serName} is for ${allowedLabel} cars.`;
}
/** Label showing which car class a LicenceDef unlocks in the Licence Centre. */
export function licenceCarClassSummary(id) {
  switch (id) {
    case "novice":
      return "Unlocks Class D starter cars (standard hatches, club VWs, entry karts)";
    case "club":
      return "Full Class D Road Licence · Tier 2 club events";
    case "national":
      return "Unlocks Class C cars (rally-spec hatches, S-class hatches, sporty coupes)";
    case "class-b":
      return "Unlocks Class B cars (Supercars & track-bred sports cars)";
    case "class-a":
      return "Unlocks Class A cars (Hypercars & flagship road/track cars)";
    case "international":
      return "Unlocks Pro cars for your career ladder (Hot Hatch → GT · Karting → F1 · Rally → Touring/Endurance)";
    case "rally-novice":
      return "Unlocks Class D starter rally cars (tarmac & R2)";
    case "rally-club":
      return "Unlocks Class C rally cars (Rally3/R5/WRC) & gravel stages";
    case "rally-national":
      return "Full National Rally Licence · Tier 3–4 rally events";
  }
}
export var STAGE_REQUIRED_CLASS = {
  street: "D",
  stage1: "D",
  stage2: "C",
  race: "B"
};
export var PART_LEVEL_REQUIRED_CLASS = {
  1: "D",
  2: "C",
  3: "B"
};
export var ENGINE_REQUIRED_CLASS = {
  stock: "D",
  "v8-42": "C",
  "crimson-v8": "C",
  "red-block-v8": "B",
  "supercharged-v8": "B",
  v12: "A"
};
export function licenceNameForClass(cls, series) {
  if (cls === "C" && series === "rally") return licenceById("rally-club").name + " or " + licenceById("national").name;
  return licenceById(RACING_CLASS_META[cls].requiredLicence)?.name ?? RACING_CLASS_META[cls].licenceLabel;
}
export function checkClassCeiling(st, own, def, next, installed) {
  const beforeClass = ownedCarClass(own, def, installed);
  const afterClass = ownedCarClass(next, def, installed);
  if (afterClass === "Pro") return null;
  if (RACING_CLASS_RANK[afterClass] > RACING_CLASS_RANK[beforeClass] && !licenceUnlocksClass(st, afterClass, def.series)) {
    const reqLic = RACING_CLASS_META[afterClass].requiredLicence;
    const reqName = licenceNameForClass(afterClass, def.series);
    return {
      ok: false,
      requiredClass: afterClass,
      requiredLicence: reqLic,
      requiredLicenceName: reqName,
      blockedByCeiling: true,
      reason: "This upgrade would move your " + def.name + " into " + RACING_CLASS_META[afterClass].label + " — requires the " + reqName + " first."
    };
  }
  return null;
}
export function stageUpgradeCheck(st, own, def, targetStage, installed) {
  const reqClass = STAGE_REQUIRED_CLASS[targetStage] ?? "D";
  const reqLic = RACING_CLASS_META[reqClass].requiredLicence;
  const reqName = licenceNameForClass(reqClass, def.series);
  const upgVerdict = canUpgrade({
    carId: def.id,
    series: def.series
  });
  if (!upgVerdict.ok) return {
    ok: false,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName,
    reason: upgVerdict.reason
  };
  if (!licenceUnlocksClass(st, reqClass, def.series)) return {
    ok: false,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName,
    reason: (targetStage === "race" ? "Race (Stage 3)" : targetStage === "stage2" ? "Stage 2" : targetStage === "stage1" ? "Stage 1" : "Street") + " upgrade requires the " + reqName + "."
  };
  const ceiling = checkClassCeiling(st, own, def, {
    ...own,
    stage: targetStage
  }, installed);
  if (ceiling) return ceiling;
  return {
    ok: true,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName
  };
}
export function partUpgradeCheck(st, own, def, partId, nextLevel, installed) {
  const lvl = nextLevel >= 3 ? 3 : nextLevel === 2 ? 2 : 1;
  const reqClass = PART_LEVEL_REQUIRED_CLASS[lvl];
  const reqLic = RACING_CLASS_META[reqClass].requiredLicence;
  const reqName = licenceNameForClass(reqClass, def.series);
  const upgVerdict = canUpgrade({
    carId: def.id,
    series: def.series
  });
  if (!upgVerdict.ok) return {
    ok: false,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName,
    reason: upgVerdict.reason
  };
  if (!licenceUnlocksClass(st, reqClass, def.series)) return {
    ok: false,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName,
    reason: "Level " + lvl + " engine parts require the " + reqName + "."
  };
  const nextParts = {
    ...(own.parts ?? {}),
    [partId]: lvl
  };
  const ceiling = checkClassCeiling(st, own, def, {
    ...own,
    parts: nextParts
  }, installed);
  if (ceiling) return ceiling;
  return {
    ok: true,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName
  };
}
export function engineSwapCheck(st, own, def, engineId, installed) {
  const reqClass = ENGINE_REQUIRED_CLASS[engineId] ?? "D";
  const reqLic = RACING_CLASS_META[reqClass].requiredLicence;
  const series = "series" in def ? def.series : void 0;
  const reqName = licenceNameForClass(reqClass, series);
  const upgVerdict = canUpgrade({
    carId: "id" in def ? def.id : void 0,
    series
  });
  if (!upgVerdict.ok) return {
    ok: false,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName,
    reason: upgVerdict.reason
  };
  if (engineId === "stock") return {
    ok: true,
    requiredClass: "D",
    requiredLicence: "club",
    requiredLicenceName: reqName
  };
  if (!licenceUnlocksClass(st, reqClass, series)) return {
    ok: false,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName,
    reason: "This engine swap requires the " + reqName + "."
  };
  if ("series" in def && "id" in def) {
    const ceiling = checkClassCeiling(st, own, def, {
      ...own,
      engineType: engineId,
      parts: {},
      calibration: {}
    }, installed);
    if (ceiling) return ceiling;
  }
  return {
    ok: true,
    requiredClass: reqClass,
    requiredLicence: reqLic,
    requiredLicenceName: reqName
  };
}
export function licensedRaceClass(st, own, def, installed) {
  const actual = ownedCarClass(own, def, installed);
  if (actual === "Pro") return "Pro";
  const stock = stockCarClass(def, installed);
  const maxLic = highestLicenceClass(st);
  if (!maxLic || maxLic === "Pro") return actual;
  if (RACING_CLASS_RANK[actual] > RACING_CLASS_RANK[stock] && RACING_CLASS_RANK[actual] > RACING_CLASS_RANK[maxLic]) return RACING_CLASS_RANK[maxLic] >= RACING_CLASS_RANK[stock] ? maxLic : stock;
  return actual;
}
export function legacyLicensedRestrictorFloor(st, own, def, installed) {
  const actual = ownedCarClass(own, def, installed);
  const raced = licensedRaceClass(st, own, def, installed);
  if (actual === raced) return 0;
  if (raced === "D") return STAGE_RESTRICTOR.stage1;
  if (raced === "C") return STAGE_RESTRICTOR.stage2;
  return 0;
}
