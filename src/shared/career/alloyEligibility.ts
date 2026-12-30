// @ts-nocheck
import { recCars } from './recommended'
export var FORMULA_SERIES = /* @__PURE__ */new Set(["kart", "formula", "f1", "f2", "f3"]);
export var FORMULA_CLASS = /* @__PURE__ */new Set(["kart", "formula", "formula-junior"]);
/** Sports prototypes catalogued with a prototype body that Kunos itself files as Vintage GT. */
export var VINTAGE_GT_PROTO_IDS = /* @__PURE__ */new Set(["vin-porsche-917k", "vin-porsche-917-30", "vin-porsche-908"]);
export var normName = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export var folderOf = p => (p || "").split(/[\\/]/).filter(Boolean).pop()?.toLowerCase() || "";
export var folderIndex = null;
export var nameIndex = null;
export function indexes() {
  if (folderIndex && nameIndex) return {
    folderIndex,
    nameIndex
  };
  folderIndex = /* @__PURE__ */new Map();
  nameIndex = /* @__PURE__ */new Map();
  for (const c of recCars()) {
    for (const s of c.sims) {
      if (s.sim !== "ac") continue;
      for (const id of [...s.ids, ...Object.values(s.variants || {})]) if (id) folderIndex.set(id.toLowerCase(), c);
    }
    if (c.acFolderGuess) folderIndex.set(c.acFolderGuess.toLowerCase(), c);
    if (c.credit?.folder) folderIndex.set(c.credit.folder.toLowerCase(), c);
    folderIndex.set(c.id.toLowerCase(), c);
    const n = normName(c.name);
    if (n && !nameIndex.has(n)) nameIndex.set(n, c);
  }
  return {
    folderIndex,
    nameIndex
  };
}
/** Catalogue classification. Returns null when the catalogue entry is not decisive. */
export function classifyCatalogCar(c) {
  const blocked = reason => ({
    allowed: false,
    reason,
    source: "catalog"
  });
  if (c.series === "kart" || c.class === "kart" || c.body === "kart") return blocked("kart");
  if (FORMULA_SERIES.has(c.series) || c.body === "formula" || FORMULA_CLASS.has(c.class)) return blocked("formula");
  if (c.class === "historic-formula" && c.body !== "hatch" && c.body !== "coupe" && c.body !== "rally" && c.body !== "beetle") return blocked("formula");
  if (VINTAGE_GT_PROTO_IDS.has(c.id)) return {
    allowed: true,
    reason: "vintage GT",
    source: "catalog"
  };
  if (c.body === "proto" || c.class === "lmp2" || c.class === "lmp3" || c.class === "lmp1") return blocked("prototype");
  return {
    allowed: true,
    reason: "road / BTCC / GT",
    source: "catalog"
  };
}
export var KART_RE = /(^|[^a-z0-9])(kart|karts|karting|gokart|gokarts|go kart|superkart|superkarts|modkart)([^a-z0-9]|$)/i;
export var FORMULA_WORD_RE = /(^|[^a-z0-9])(formula|formule|formular|openwheel|open wheel|single seater|singleseater)([^a-z0-9]|$)/i;
export var FORMULA_NUM_RE = /(^|[^a-z0-9])(f1|f2|f3|f4|formula ?[1234e]|formule ?[1234])([^a-z0-9]|$)/i;
export var PROTO_RE = /(^|[^a-z0-9])(lmp ?[123]?|lmh|lmdh|prototype|prototypes|proto ?c|group c|dpi|can am|canam)([^a-z0-9]|$)/i;
export var CLOSED_RALLY_RE = /(^|[^a-z0-9])(rally|rallye|rally2|rally3|rally4|rally5|wrc|hillclimb|hill climb|pikes ?peak|pikespeak)([^a-z0-9]|$)/i;
export var ROAD_GT_RE = /(^|[^a-z0-9])(street|road|roadsport|roadsportcar|road car|road cars|trackday|street\/trackday|hatchback|hot hatchback|hot hatch|supercar|supercars|hypercar|hypercars|sportscars|sportscar|gt|gt1|gt2|gt3|gt4|gt5|gte|gtc|gtd|gtr|trrgt3|touring|btcc|wtcc|tcr|cup|clubsport|trackspec|track spec|rally|rallye|rally2|rally3|rally4|rally5|wrc|kitcar|vintage gt)([^a-z0-9]|$)/i;
export function tokensBlob(parts) {
  return parts.filter(Boolean).map(s => String(s).replace(/[_\-.]+/g, " ")).join(" | ");
}
/** ui_car.json classification. Returns null when ui metadata is absent or indecisive. */
export function classifyUiCar(info) {
  const uiClass = (info.uiClass || "").trim();
  const tags = (info.uiTags || []).map(t => String(t));
  if (!uiClass && !tags.length) return null;
  const tagBlob = tokensBlob([uiClass, ...tags]);
  const blocked = reason => ({
    allowed: false,
    reason,
    source: "ui"
  });
  if (KART_RE.test(tagBlob)) return blocked("kart");
  const tagList = tags.map(t => t.toLowerCase().replace(/^#/, "").trim());
  const single = tagList.includes("singleseater") || tagList.includes("single seater");
  const gp = tagList.includes("gp") || tagList.includes("formula");
  if (CLOSED_RALLY_RE.test(tokensBlob([folderOf(info.folder), info.name, info.uiName, uiClass, ...tags])) && !KART_RE.test(tagBlob)) return {
    allowed: true,
    reason: "rally / hillclimb",
    source: "ui"
  };
  if (single && (gp || !ROAD_GT_RE.test(tokensBlob(tags)))) return blocked("formula");
  if (gp && !ROAD_GT_RE.test(tokensBlob(tags))) return blocked("formula");
  if (PROTO_RE.test(tagBlob) && !/vintage gt/i.test(tagBlob)) return blocked("prototype");
  if (ROAD_GT_RE.test(tagBlob)) return {
    allowed: true,
    reason: "road / BTCC / GT",
    source: "ui"
  };
  return null;
}
/** Folder / name fallback with word boundaries. */
export function classifyByName(info) {
  const blob = tokensBlob([folderOf(info.folder), info.name, info.uiName]);
  if (!blob.trim()) return null;
  const blocked = reason => ({
    allowed: false,
    reason,
    source: "name"
  });
  if (KART_RE.test(blob)) return blocked("kart");
  if (PROTO_RE.test(blob)) return blocked("prototype");
  if (FORMULA_WORD_RE.test(blob)) return blocked("formula");
  if (FORMULA_NUM_RE.test(blob) && !ROAD_GT_RE.test(blob)) return blocked("formula");
  if (ROAD_GT_RE.test(blob)) return {
    allowed: true,
    reason: "road / BTCC / GT",
    source: "name"
  };
  return null;
}
export function catalogCarFor(info) {
  const {
    folderIndex,
    nameIndex
  } = indexes();
  if (info.carId && folderIndex.has(info.carId.toLowerCase())) return folderIndex.get(info.carId.toLowerCase());
  const folder = folderOf(info.folder);
  if (folder && folderIndex.has(folder)) return folderIndex.get(folder);
  for (const n of [info.uiName, info.name]) {
    const k = n ? normName(n) : "";
    if (k && nameIndex.has(k)) return nameIndex.get(k);
  }
  return null;
}
export function alloyEligibility(info) {
  if (info.series || info.carClass || info.body) {
    const direct = classifyCatalogCar({
      id: info.carId || "",
      series: info.series || "",
      class: info.carClass || "",
      body: info.body || "",
      name: info.name || ""
    });
    if (direct) return direct;
  }
  const cat = catalogCarFor(info);
  if (cat) {
    const r = classifyCatalogCar(cat);
    if (r) return r;
  }
  return classifyUiCar(info) ?? classifyByName(info) ?? {
    allowed: true,
    reason: "unclassified road car",
    source: "default"
  };
}
