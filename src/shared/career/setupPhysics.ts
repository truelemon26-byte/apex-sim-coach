// @ts-nocheck
import { TYRE_PRESETS, normaliseCarSetup } from './carSetup'
export var clamp$1 = (n, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
export function snapStep(value, min, max, step) {
  const clamped = clamp$1(value, min, max);
  if (!Number.isFinite(step) || step <= 0) return clamped;
  const snapped = min + Math.round((clamped - min) / step) * step;
  return clamp$1(Number(snapped.toFixed(4)), min, max);
}
/** Parse Assetto Corsa data/setup.ini text into structured parameter ranges. */
export function parseAcSetupIni(iniText) {
  const params = {};
  if (!iniText) return params;
  let section = "";
  let tab = "";
  let name = "";
  let min = null;
  let max = null;
  let step = null;
  const flush = () => {
    if (section && min !== null && max !== null && Number.isFinite(min) && Number.isFinite(max) && max >= min) params[section] = {
      key: section,
      tab: tab.toUpperCase(),
      name: name || section,
      min,
      max,
      step: step !== null && Number.isFinite(step) && step > 0 ? step : 1
    };
    section = "";
    tab = "";
    name = "";
    min = null;
    max = null;
    step = null;
  };
  for (const rawLine of iniText.split(/\r?\n/)) {
    const line = rawLine.replace(/;.*$/, "").replace(/\/\/.*$/, "").trim();
    if (!line) continue;
    const secMatch = line.match(/^\[([A-Za-z0-9_]+)\]$/);
    if (secMatch) {
      flush();
      section = secMatch[1].toUpperCase();
      continue;
    }
    if (!section) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim().toUpperCase();
    const v = line.slice(eq + 1).trim();
    if (k === "TAB") tab = v;else if (k === "NAME") name = v;else if (k === "MIN") min = Number(v);else if (k === "MAX") max = Number(v);else if (k === "STEP") step = Number(v);
  }
  flush();
  return params;
}
/** Parse Assetto Corsa data/tyres.ini into ordered tyre compounds. */
export function parseAcTyreCompounds(tyresIniText) {
  if (!tyresIniText) return [];
  const byIdx = /* @__PURE__ */new Map();
  let curIdx = null;
  for (const rawLine of tyresIniText.split(/\r?\n/)) {
    const line = rawLine.replace(/;.*$/, "").replace(/\/\/.*$/, "").trim();
    if (!line) continue;
    const m = line.match(/^\[FRONT(?:_(\d+))?\]$/i);
    if (m) {
      curIdx = m[1] ? Number(m[1]) : 0;
      if (!byIdx.has(curIdx)) byIdx.set(curIdx, {
        index: curIdx,
        name: "",
        shortName: ""
      });
      continue;
    }
    if (line.startsWith("[")) {
      curIdx = null;
      continue;
    }
    if (curIdx === null) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim().toUpperCase();
    const v = line.slice(eq + 1).trim();
    const entry = byIdx.get(curIdx);
    if (k === "NAME" && !entry.name) entry.name = v;else if (k === "SHORT_NAME" && !entry.shortName) entry.shortName = v;
  }
  return [...byIdx.values()].sort((a, b) => a.index - b.index);
}
export var normTyre = s => s.trim().toLowerCase();
/** Saved exact compound (compoundIndex / compoundName) if the car still has it, otherwise null. */
export function exactCompound(s, tyres) {
  if (!s) return null;
  const idx = s.compoundIndex;
  const name = typeof s.compoundName === "string" ? normTyre(s.compoundName) : "";
  if (idx === void 0 || idx === null || !Number.isFinite(Number(idx))) {
    if (!name || !tyres.length) return null;
  }
  if (!tyres.length) return idx !== void 0 && idx !== null && Number.isFinite(Number(idx)) ? Math.round(Number(idx)) : null;
  const byIndex = idx !== void 0 && idx !== null ? tyres.find(t => t.index === Math.round(Number(idx))) : void 0;
  if (byIndex && (!name || normTyre(byIndex.name) === name || !byIndex.name)) return byIndex.index;
  if (name) {
    const byName = tyres.find(t => normTyre(t.name) === name);
    if (byName) return byName.index;
  }
  return byIndex ? byIndex.index : null;
}
export function isWetCompound(t) {
  const name = normTyre(t.name);
  const short = normTyre(t.shortName);
  return /\bwet\b|rain|intermediate|\binter\b/.test(name) || /^(wet|w|rain|inter)$/.test(short);
}
/**
* How well a real compound matches a career UI choice. Higher is better; 0 = no match.
* Exact short-name / name matches outrank keyword matches, so "cup" cannot beat an actual Semislicks compound.
*/
export function tyreMatchScore(id, t) {
  const name = normTyre(t.name);
  const short = normTyre(t.shortName);
  const wet = isWetCompound(t);
  if (id !== "WET" && wet) return 0;
  switch (id) {
    case "SM":
      if (short === "sm") return 100;
      if (/^semi[\s-]*slicks?$/.test(name)) return 95;
      if (/semi[\s-]*slick/.test(name)) return 90;
      if (/\bcup\b/.test(name) || /cup/.test(short)) return 40;
      if (/trofeo|r888/.test(name) || /trofeo|r888/.test(short)) return 35;
      if (/slick\s*soft|soft\s*slick/.test(name)) return 30;
      if (/\bsoft\b/.test(name)) return 20;
      if (short === "s") return 15;
      return 0;
    case "ST":
      if (short === "st") return 100;
      if (name === "street") return 95;
      if (/street|road/.test(name)) return 80;
      if (/sport\s*4|ps4|eco|touring/.test(name)) return 60;
      if (/vintage|classic/.test(name) || short === "sv" || short === "v") return 40;
      return 0;
    case "M":
      if (short === "m") return 100;
      if (/\bmedium\b/.test(name)) return 90;
      if (/\bsport\b/.test(name) && !/cup|semi/.test(name)) return 30;
      return 0;
    case "H":
      if (short === "h") return 100;
      if (/\bhard\b/.test(name)) return 90;
      if (/endurance/.test(name)) return 50;
      return 0;
    case "WET":
      if (short === "wet" || short === "w") return 100;
      if (wet) return 90;
      return 0;
  }
  return 0;
}
/** Match a career TyrePresetId (ST/SM/M/H/WET) to the car's closest real tyre compound index. */
export function resolveTyreCompoundIndex(compound, tyres) {
  const preset = TYRE_PRESETS.find(t => t.id === compound) ?? TYRE_PRESETS[1];
  if (!tyres.length) return preset.index;
  if (tyres.length === 1) return tyres[0].index;
  let best = null;
  let bestScore = 0;
  for (const t of tyres) {
    const score = tyreMatchScore(compound, t);
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  if (best) return best.index;
  return tyres[clamp$1(preset.index, 0, tyres.length - 1)]?.index ?? 0;
}
export var NON_AERO_WING_RE = /soft\s*top|hard\s*top|roof|convertible|wiper|headlight|door|hood|bonnet|trunk|light\s*bar|mud\s*flap|camera|display|not\s*used/i;
export function findAeroWings(params) {
  const wings = Object.values(params).filter(p => /^WING_\d+$/.test(p.key) && !NON_AERO_WING_RE.test(p.name)).sort((a, b) => Number(a.key.slice(5)) - Number(b.key.slice(5)));
  if (!wings.length) return {};
  if (wings.length === 1) {
    const only = wings[0];
    if (/front|splitter|dive|canard/i.test(only.name)) return {
      front: only
    };
    return {
      rear: only
    };
  }
  const front = wings.find(w => /front|splitter|dive|canard/i.test(w.name)) ?? wings[0];
  const rear = wings.find(w => w.key !== front.key && /rear|wing|spoiler|tail/i.test(w.name)) ?? wings[wings.length - 1];
  return {
    front,
    rear: rear.key === front.key ? void 0 : rear
  };
}
export var CORNERS = ["LF", "RF", "LR", "RR"];
/** Genuine ride-height item for a corner. PACKER_RANGE_* is bump-stop travel, not ride height. */
export function rideParamForCorner(params, corner) {
  const direct = params["ROD_LENGTH_" + corner] || params["HEIGHT_" + corner];
  if (direct) return direct;
  if (corner === "LF" || corner === "RF") return params.ROD_LENGTH_HF || params.HEIGHT_HF || params.ROD_LENGTH_FRONT || params.HEIGHT_FRONT;
  return params.ROD_LENGTH_HR || params.HEIGHT_HR || params.ROD_LENGTH_REAR || params.HEIGHT_REAR;
}
export function camberIsTenths(p) {
  return Math.abs(p.min) > 10 || Math.abs(p.max) > 10;
}
/**
* Camber STEP in setup.ini is in tenths of a degree (STEP=1 means 0.1°), unless the step is
* already written as a fraction of a degree (STEP=0.1).
* Returns the snap step in the same units as the section's MIN/MAX.
*/
export function camberSnapStep(p) {
  if (camberIsTenths(p)) return p.step >= 1 ? p.step : p.step * 10;
  if (p.step >= 1) return p.step / 10;
  return p.step;
}
export function camberStepDegrees(p) {
  const step = camberSnapStep(p);
  return Number((camberIsTenths(p) ? step / 10 : step).toFixed(3));
}
export function camberDegreesBounds(p) {
  return camberIsTenths(p) ? {
    min: p.min / 10,
    max: p.max / 10
  } : {
    min: p.min,
    max: p.max
  };
}
export function applyCamber(deg, p) {
  const tenths = camberIsTenths(p);
  const snapped = snapStep(tenths ? deg * 10 : deg, p.min, p.max, camberSnapStep(p));
  const acInt = tenths ? Math.round(snapped) : Math.round(snapped * 10);
  const degrees = tenths ? snapped / 10 : snapped;
  return {
    acInt,
    degrees: Number(degrees.toFixed(2))
  };
}
export function mapRide(saved, p) {
  const t = clamp$1((saved - 20) / 100, 0, 1);
  return snapStep(p.min + t * (p.max - p.min), p.min, p.max, p.step);
}
export function mapWing(saved, p) {
  const t = clamp$1(saved / 20, 0, 1);
  return snapStep(p.min + t * (p.max - p.min), p.min, p.max, p.step);
}
export function sliderFromMapped(written, p, savedMin, savedMax) {
  if (p.max === p.min) return savedMin;
  return savedMin + clamp$1((written - p.min) / (p.max - p.min), 0, 1) * (savedMax - savedMin);
}
export var iniRow = (key, value) => `[${key}]\r\nVALUE=${value}\r\n`;
export var unavailableAxis = unit => ({
  available: false,
  min: null,
  max: null,
  step: null,
  unit,
  keys: []
});
export function axisFromParams(list, unit, toDisplay) {
  if (!list.length) return unavailableAxis(unit);
  const d = toDisplay(list[0]);
  return {
    available: true,
    min: d.min,
    max: d.max,
    step: d.step,
    unit,
    keys: [...new Set(list.map(p => p.key))]
  };
}
/**
* Pure description of what a car's setup.ini / tyres.ini allow and what a saved showroom setup
* will actually write. Saved format is unchanged: ride 20..120 and wings 0..20 map proportionally
* onto the car's real min..max; camber is in degrees.
*/
export function describeCarSetup(profile, savedSetup) {
  const s = normaliseCarSetup(savedSetup);
  const num = k => s[k];
  const params = profile?.params ?? {};
  const tyres = profile?.tyres ?? [];
  const hasParams = Object.keys(params).length > 0;
  const compoundMap = {};
  for (const preset of TYRE_PRESETS) compoundMap[preset.id] = resolveTyreCompoundIndex(preset.id, tyres);
  const tyreChoices = tyres.map(t => ({
    index: t.index,
    name: t.name,
    shortName: t.shortName,
    uiChoices: TYRE_PRESETS.filter(p => compoundMap[p.id] === t.index).map(p => p.id)
  }));
  let tyreIndex = resolveTyreCompoundIndex(s.compound, tyres);
  const exact = exactCompound(s, tyres);
  if (exact !== null) tyreIndex = exact;
  const tyreName = tyres.find(t => t.index === tyreIndex)?.name ?? (TYRE_PRESETS.find(t => t.id === s.compound) ?? TYRE_PRESETS[1]).name;
  const written = {
    TYRES: tyreIndex
  };
  const applied = {
    camberFrontDeg: null,
    camberRearDeg: null,
    camberLF: null,
    camberRF: null,
    camberLR: null,
    camberRR: null,
    rideLF: null,
    rideRF: null,
    rideLR: null,
    rideRR: null,
    rideSlider: null,
    frontWing: null,
    rearWing: null,
    wingFrontSlider: null,
    wingRearSlider: null,
    tyreIndex,
    tyreName,
    compound: s.compound,
    written
  };
  const camberOf = corner => params["CAMBER_" + corner];
  const frontCamber = ["LF", "RF"].map(camberOf).filter(p => !!p);
  const rearCamber = ["LR", "RR"].map(camberOf).filter(p => !!p);
  const camberDisplay = p => ({
    ...camberDegreesBounds(p),
    step: camberStepDegrees(p)
  });
  const rideByCorner = {};
  for (const c of CORNERS) rideByCorner[c] = hasParams ? rideParamForCorner(params, c) : void 0;
  const rideParams = CORNERS.map(c => rideByCorner[c]).filter(p => !!p);
  const wings = hasParams ? findAeroWings(params) : {};
  if (!hasParams) {
    for (const c of CORNERS) written["CAMBER_" + c] = Math.round(num("camber" + c) * 10);
    for (const c of CORNERS) written["ROD_LENGTH_" + c] = Math.round(num("ride" + c));
    written.WING_1 = Math.round(s.wingFront);
    written.WING_2 = Math.round(s.wingRear);
    applied.camberLF = s.camberLF;
    applied.camberRF = s.camberRF;
    applied.camberLR = s.camberLR;
    applied.camberRR = s.camberRR;
    applied.camberFrontDeg = Number(((s.camberLF + s.camberRF) / 2).toFixed(2));
    applied.camberRearDeg = Number(((s.camberLR + s.camberRR) / 2).toFixed(2));
  }
  const camberApplied = {};
  if (hasParams) {
    for (const c of CORNERS) {
      const p = camberOf(c);
      if (!p) continue;
      const r = applyCamber(num("camber" + c), p);
      written[p.key] = r.acInt;
      camberApplied[c] = r.degrees;
      applied["camber" + c] = r.degrees;
    }
    const avg = (a, b) => a === void 0 && b === void 0 ? null : Number((((a ?? b) + (b ?? a)) / 2).toFixed(2));
    applied.camberFrontDeg = avg(camberApplied.LF, camberApplied.RF);
    applied.camberRearDeg = avg(camberApplied.LR, camberApplied.RR);
    const rideSliders = [];
    const writtenRide = /* @__PURE__ */new Set();
    for (const c of CORNERS) {
      const p = rideByCorner[c];
      if (!p) continue;
      const mapped = mapRide(num("ride" + c), p);
      const value = Math.round(mapped);
      if (!writtenRide.has(p.key)) {
        written[p.key] = value;
        writtenRide.add(p.key);
      }
      applied["ride" + c] = value;
      rideSliders.push(sliderFromMapped(mapped, p, 20, 120));
    }
    if (rideSliders.length) applied.rideSlider = Number((rideSliders.reduce((a, b) => a + b, 0) / rideSliders.length).toFixed(2));
    if (wings.front) {
      const mapped = mapWing(s.wingFront, wings.front);
      written[wings.front.key] = Math.round(mapped);
      applied.frontWing = Math.round(mapped);
      applied.wingFrontSlider = Number(sliderFromMapped(mapped, wings.front, 0, 20).toFixed(2));
    }
    if (wings.rear) {
      const mapped = mapWing(s.wingRear, wings.rear);
      written[wings.rear.key] = Math.round(mapped);
      applied.rearWing = Math.round(mapped);
      applied.wingRearSlider = Number(sliderFromMapped(mapped, wings.rear, 0, 20).toFixed(2));
    }
    if (rideParams.length) for (const c of CORNERS) {
      const p = params["PRESSURE_" + c];
      if (!p) continue;
      written[p.key] = Math.round(snapStep(num("pressure" + c), p.min, p.max, p.step));
    }
  }
  return {
    camberFront: axisFromParams(frontCamber, "deg", camberDisplay),
    camberRear: axisFromParams(rearCamber, "deg", camberDisplay),
    rideHeight: axisFromParams(rideParams, "clicks", p => ({
      min: p.min,
      max: p.max,
      step: p.step
    })),
    frontWing: axisFromParams(wings.front ? [wings.front] : [], "clicks", p => ({
      min: p.min,
      max: p.max,
      step: p.step
    })),
    rearWing: axisFromParams(wings.rear ? [wings.rear] : [], "clicks", p => ({
      min: p.min,
      max: p.max,
      step: p.step
    })),
    tyres: tyreChoices,
    compoundMap,
    applied
  };
}
/**
* Build an Assetto Corsa setup .ini tailored to the car's actual data/setup.ini & tyres.ini.
* Strictly clamps every value inside the car's real AC min/max/step limits and uses AC's
* tenths-of-a-degree integer format for CAMBER_*.
* Missing ride height or wings write nothing: no pressure, anti-roll bar or toe substitutions.
*/
export function buildCarPhysicsSetupIni(rawSetup, profile, model) {
  const described = describeCarSetup(profile, rawSetup);
  const lines = [];
  if (model) lines.push(`[CAR]\r\nMODEL=${model}\r\n`);
  const order = Object.keys(described.applied.written);
  const rank = k => k === "TYRES" ? 0 : k.startsWith("CAMBER_") ? 1 : /^(ROD_LENGTH_|HEIGHT_)/.test(k) ? 2 : k.startsWith("WING_") ? 3 : 4;
  order.sort((a, b) => rank(a) - rank(b));
  for (const key of order) lines.push(iniRow(key, described.applied.written[key]));
  return lines.join("\r\n");
}
