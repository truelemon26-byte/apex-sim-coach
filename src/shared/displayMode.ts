// @ts-nocheck
export var DISPLAY_MODES = ["windowed", "borderless", "fullscreen"];
/** Missing / invalid = the app's long-standing behaviour: borderless windowed fullscreen filling the display. */
export var DEFAULT_DISPLAY_MODE = "borderless";
export function isDisplayMode(v) {
  return typeof v === "string" && DISPLAY_MODES.includes(v);
}
export function normaliseDisplayMode(v) {
  return isDisplayMode(v) ? v : DEFAULT_DISPLAY_MODE;
}
/** A saved normal (windowed) window rectangle, or null when missing / malformed. */
export function normaliseWindowedBounds(v) {
  if (!v || typeof v !== "object") return null;
  const r = v;
  const n = k => typeof r[k] === "number" && Number.isFinite(r[k]) ? Math.round(r[k]) : null;
  const x = n("x"),
    y = n("y"),
    width = n("width"),
    height = n("height");
  if (x == null || y == null || width == null || height == null || width < 200 || height < 150) return null;
  return {
    x,
    y,
    width,
    height
  };
}
