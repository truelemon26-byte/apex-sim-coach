// Track length parsing for AC ui_track.json "length" values, which mod authors write in many styles:
// "5793m", "5.793 km", "3.6 mi", "4,3 km", "3.602" (km, no unit), "5.880 m" (European thousands separator),
// "1/4 mile" (oval), "50km", and occasionally nonsense ("752000m" for a 6 km loop). Values that cannot be a real
// racing venue are flagged as suspect so the career leaves them out of length rules until the driver sets a length.

/** Shortest plausible track (m). Below this it is a drag strip, a car park or a typo. */
export const MIN_PLAUSIBLE_M = 150
/** Longest plausible track (m). The longest real venues (Isle of Man TT 60.7 km, Nordschleife combined 25 km) sit under it. */
export const MAX_PLAUSIBLE_M = 75_000

const MILE_M = 1609.34

export interface ParsedLength {
  /** Metres, when the value is usable. */
  m?: number
  /** The value as written by the author, trimmed. */
  raw?: string
  /** Why the value was not used, or how it was read (e.g. thousands separator). */
  note?: string
  /** True when the written value is not a believable track length. */
  suspect?: boolean
}

function plausible(m: number, raw: string, note?: string): ParsedLength {
  if (m < MIN_PLAUSIBLE_M) return { raw, suspect: true, note: `"${raw}" reads as ${Math.round(m)} m — too short for a racing venue` }
  if (m > MAX_PLAUSIBLE_M) return { raw, suspect: true, note: `"${raw}" reads as ${(m / 1000).toFixed(0)} km — longer than any real venue` }
  return { m: Math.round(m), raw, note }
}

/** Parses an AC ui_track.json length into metres, with heuristics for the common author mistakes. */
export function parseTrackLength(v: unknown): ParsedLength {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v <= 0) return {}
    return v > 100 ? plausible(v, String(v)) : plausible(v * 1000, String(v), 'Read as kilometres')
  }
  if (typeof v !== 'string') return {}
  const raw = v.trim()
  if (!raw) return {}
  // Fractions of a mile: "1/4 mile", "1/2 mi".
  const frac = raw.match(/(\d+)\s*\/\s*(\d+)\s*(mile|miles|mi)\b/i)
  if (frac && +frac[2] > 0) return plausible((+frac[1] / +frac[2]) * MILE_M, raw, 'Fraction of a mile')
  const m = raw.match(/(\d[\d.,\s]*\d|\d)\s*(km|kilomet(?:er|re)s?|mi|miles?|m|met(?:er|re)s?)?(?![a-z])/i)
  if (!m) return { raw, suspect: true, note: `"${raw}" has no number in it` }
  const numText = m[1].replace(/\s+/g, '')
  const unit = (m[2] || '').toLowerCase()
  const metresOrNone = unit === '' || unit === 'm' || unit.startsWith('met')
  let n: number
  let note: string | undefined
  // "5.880 m" / "24.766 m" / "4,655" — one or more groups of exactly three digits after a separator, with a
  // metre (or no) unit, is a thousands separator.
  if (metresOrNone && /^\d{1,3}([.,]\d{3})+$/.test(numText)) {
    n = parseFloat(numText.replace(/[.,]/g, ''))
    note = /[.,]/.test(numText) ? 'Thousands separator' : undefined
    if (unit === '' && n < 100) n *= 1000
  } else {
    n = parseFloat(numText.replace(/,(?=\d+$)/, '.').replace(/,/g, ''))
  }
  if (!Number.isFinite(n) || n <= 0) return { raw, suspect: true, note: `"${raw}" is not a length` }
  if (unit === 'km' || unit.startsWith('kilomet')) return plausible(n * 1000, raw, note)
  if (unit === 'mi' || unit.startsWith('mile')) return plausible(n * MILE_M, raw, note)
  if (unit === 'm' || unit.startsWith('met')) return plausible(n, raw, note)
  return n > 100 ? plausible(n, raw, note) : plausible(n * 1000, raw, note ?? 'No unit — read as kilometres')
}
