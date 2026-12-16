// v1.5.5 persistent car colour (request: "My purchased car doesnt persist the color changes every time i enter a race in
// asseto corsa.")
//
// Root cause (Smokey's career.json, 12 Dec 2026): his Peugeot 106 Rallye had activeSkin null (only a career colourway,
// "lime-dub", which is a text label and never reaches the sim). Apex wrote SKIN= (empty) to race.ini [RACE] and [CAR_0];
// with no skin, Assetto Corsa / Content Manager pick one of the car's skins at random on every launch (his qualifying
// race_out.json came back with skin 04_red; the AI were given 01_white…04_red from the same folder).
//
// Fix: the player's car always has a pinned AC skin folder. It is chosen once (the colourway's colour if a skin of that
// colour exists, else the car's first skin alphabetically), stored on OwnedCar.activeSkin + skins (free: it's the car's
// factory paint) and written to SKIN= on every launch path until the player picks another skin in the Garage.

export type Rgb = [number, number, number]
/** Colour words in AC skin folder names (English + the Italian/French/German words common in mod skins). */
export const SKIN_COLOUR_WORDS: Record<string, Rgb> = {
  white: [240, 240, 240], bianco: [240, 240, 240], blanc: [240, 240, 240], weiss: [240, 240, 240], pearl: [235, 232, 222],
  black: [20, 20, 20], nero: [20, 20, 20], noir: [20, 20, 20], schwarz: [20, 20, 20],
  silver: [190, 190, 195], argento: [190, 190, 195], grey: [128, 128, 128], gray: [128, 128, 128], grigio: [128, 128, 128], gris: [128, 128, 128],
  red: [200, 30, 30], rosso: [200, 30, 30], rouge: [200, 30, 30], rot: [200, 30, 30],
  blue: [30, 70, 200], blu: [30, 70, 200], bleu: [30, 70, 200], blau: [30, 70, 200], navy: [20, 30, 90],
  green: [40, 160, 60], verde: [40, 160, 60], vert: [40, 160, 60], gruen: [40, 160, 60], lime: [150, 220, 40],
  yellow: [240, 210, 30], giallo: [240, 210, 30], jaune: [240, 210, 30], gelb: [240, 210, 30], gold: [212, 175, 55],
  orange: [245, 130, 30], arancio: [245, 130, 30], purple: [120, 50, 160], viola: [120, 50, 160], pink: [240, 120, 170], brown: [110, 70, 40]
}

export function hexToRgb(hex: string | null | undefined): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? '').trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** The colour a skin folder name says it is, from its words ("03_blue" → blue). null when the name has no colour word. */
export function skinColour(skinId: string): Rgb | null {
  const words = skinId.toLowerCase().split(/[^a-z]+/).filter(Boolean)
  for (const w of words) if (SKIN_COLOUR_WORDS[w]) return SKIN_COLOUR_WORDS[w]
  return null
}

const dist = (a: Rgb, b: Rgb) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
/** Close enough to call the same colour (lime vs a "green" skin, navy vs "blue"). */
export const SKIN_COLOUR_MATCH = 140

export interface SkinChoice { skin: string | null; changed: boolean; reason: 'kept' | 'renamed' | 'colourway' | 'first' | 'unknown' }

/**
 * The AC skin the player's car runs. `available` = the skin folders of the car folder being launched (empty when unknown,
 * e.g. no desktop app). Never random: the same inputs always give the same skin.
 */
export function resolvePlayerSkin(o: { current: string | null | undefined; available: readonly string[]; colourHex?: string | null }): SkinChoice {
  const cur = o.current ?? null
  const avail = [...new Set(o.available.filter((s) => typeof s === 'string' && s))].sort((a, b) => a.localeCompare(b))
  if (!avail.length) return { skin: cur, changed: false, reason: cur ? 'kept' : 'unknown' }
  if (cur && avail.includes(cur)) return { skin: cur, changed: false, reason: 'kept' }
  if (cur) { const same = avail.find((s) => s.toLowerCase() === cur.toLowerCase()); if (same) return { skin: same, changed: true, reason: 'renamed' } }
  const want = hexToRgb(o.colourHex)
  if (want) {
    const scored = avail.map((s) => ({ s, c: skinColour(s) })).filter((x): x is { s: string; c: Rgb } => !!x.c).map((x) => ({ s: x.s, d: dist(x.c, want) })).sort((a, b) => a.d - b.d || a.s.localeCompare(b.s))
    if (scored.length && scored[0].d <= SKIN_COLOUR_MATCH) return { skin: scored[0].s, changed: true, reason: 'colourway' }
  }
  return { skin: avail[0], changed: true, reason: 'first' }
}
