// @ts-nocheck
export var EMPTY_CUSTOM_KIT = {
  wear: [],
  helmets: [],
  drivers: []
};
export var catalog$1 = {
  ...EMPTY_CUSTOM_KIT,
  wear: [],
  helmets: [],
  drivers: []
};
export function customKit() {
  return catalog$1;
}
export function setCustomKit(next) {
  catalog$1 = {
    wear: Array.isArray(next?.wear) ? next.wear.filter(isWear) : [],
    helmets: Array.isArray(next?.helmets) ? next.helmets.filter(isHelmet) : [],
    drivers: Array.isArray(next?.drivers) ? next.drivers.filter(isDriver) : []
  };
}
export var customWear = () => catalog$1.wear;
export var customHelmets = () => catalog$1.helmets;
export var customDrivers = () => catalog$1.drivers;
export var isCustomWearId = id => id.startsWith("cw-");
export var isCustomHelmetId = id => id.startsWith("hl-cw-");
export var isCustomDriverId = id => id.startsWith("drv-cw-");
export function slugName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "piece";
}
export function guessStudioSlot(fileName) {
  const n = fileName.toLowerCase();
  if (/helmet|lid|visor/.test(n)) return "helmet";
  if (/driver|character|charachter|body|avatar|mixamo/.test(n) && !/suit|overall|glove|boot|helmet/.test(n)) return "driver";
  if (/glove/.test(n) && /right|rh|r-hand|hand.?r/.test(n)) return "gloves-right";
  if (/glove/.test(n) && /left|lh|l-hand|hand.?l/.test(n)) return "gloves-left";
  if (/glove/.test(n)) return "gloves";
  if (/boot|shoe/.test(n) && /right|rf|r-foot/.test(n)) return "boots-right";
  if (/boot|shoe/.test(n) && /left|lf|l-foot/.test(n)) return "boots-left";
  if (/boot|shoe/.test(n)) return "boots";
  if (/suit|overall|racewear/.test(n)) return "suit";
  return "suit";
}
export function wearSlotOf(slot) {
  if (slot === "suit" || slot === "gloves" || slot === "boots") return slot;
  if (slot === "gloves-left" || slot === "gloves-right") return "gloves";
  if (slot === "boots-left" || slot === "boots-right") return "boots";
  return null;
}
export function isWear(w) {
  return !!w && typeof w.id === "string" && isCustomWearId(w.id) && (w.slot === "suit" || w.slot === "gloves" || w.slot === "boots") && typeof w.name === "string" && typeof w.model === "string";
}
export function isHelmet(h) {
  return !!h && typeof h.id === "string" && isCustomHelmetId(h.id) && typeof h.name === "string" && typeof h.model === "string" && !!h.fit;
}
export function isDriver(d) {
  return !!d && typeof d.id === "string" && isCustomDriverId(d.id) && typeof d.file === "string";
}
export function parseCustomKit(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  setCustomKit({
    wear: o.wear ?? [],
    helmets: o.helmets ?? [],
    drivers: o.drivers ?? []
  });
  return customKit();
}
