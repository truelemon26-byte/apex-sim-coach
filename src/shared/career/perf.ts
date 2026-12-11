// v1.5.2 fair grids: the performance index (PI) of an installed Assetto Corsa car, computed only from real
// installed data. Nothing is invented: a missing figure leaves the car flagged, and a flagged car is never used
// to build a strict (tight-band) grid unless nothing else is installed.
//
//   pw    = power (bhp) ÷ mass (kg) × 1000                         bhp per tonne
//   PI    = 100 × √(pw ÷ 150) × traction × grip
//   traction  RWD 1.00 · FWD 0.99 · AWD 1.02   (launch and exit: a modelling assumption, shown in the formula text)
//   grip      clamp((tyre DY_REF ÷ 1.25)^0.25, 0.97, 1.03)  only when the car's tyres.ini is readable, else 1.00
//
// √ because lap time responds to power-to-weight with a diminishing return: +8% pw ≈ +4% PI. PI is an index for
// ranking like-for-like cars, not a lap-time prediction (aero and tyre compounds beyond DY_REF are not modelled).
//
// Sources, best first:
//   mass   data/car.ini TOTALMASS → ui_car.json specs.weight
//   power  ui_car.json specs.bhp (kW/PS converted) → data/power.lut peak (rpm × torque; only for a car with no
//          turbo, because boost isn't in power.lut). On a non-turbo car where ui_car.json and power.lut differ by
//          more than 15%, power.lut (the physics) wins and the car is flagged.
import type { CarClass } from '../cars'
import type { AcCarSpecs } from '../cars/acData'
import { KW_TO_BHP } from '../cars/acData'

export const PERF = { pwRef: 150, traction: { RWD: 1, FWD: 0.99, AWD: 1.02 } as Record<string, number>, gripRef: 1.25, gripExp: 0.25, gripMin: 0.97, gripMax: 1.03, lutMismatch: 0.15, massMismatch: 0.10, pwRatioMismatch: 0.05, minClosedMassKg: 700 }
export const INDEX_FORMULA = 'PI = 100 × √(bhp per tonne ÷ 150) × traction (RWD 1.00, FWD 0.99, AWD 1.02) × tyre grip (DY_REF ÷ 1.25)^¼ clamped 0.97–1.03'

export type RatingQuality = 'measured' | 'estimate' | 'unrated'
export interface RatingFlag { code: 'no-power' | 'no-mass' | 'whp' | 'power-mismatch' | 'mass-mismatch' | 'pw-ratio' | 'light-mass' | 'packed' | 'turbo-lut' | 'class-estimate' | 'no-grip' | 'no-drivetrain'; text: string; severity: 'info' | 'warn' }
export interface CarRating {
  id: string
  cls?: CarClass
  /** the index, or null when nothing at all can be said */
  index: number | null
  quality: RatingQuality
  bhp: number | null
  massKg: number | null
  /** bhp per tonne */
  pw: number | null
  drivetrain?: 'FWD' | 'RWD' | 'AWD'
  tyreDy?: number
  sources: { power: string | null; mass: string | null }
  flags: RatingFlag[]
}

export interface RatableCar { id: string; cls?: CarClass; name?: string; year?: number; tags?: string[]; bhp?: number; weightKg?: number; drivetrain?: 'FWD' | 'RWD' | 'AWD'; specs?: AcCarSpecs }

const CLOSED_CLASSES: CarClass[] = ['road', 'road-sport', 'touring', 'tcr', 'gt3', 'gt4', 'cup']
const r1 = (n: number) => Math.round(n * 10) / 10
export const pwOf = (bhp: number, massKg: number) => (bhp / massKg) * 1000

/** Index from known bhp, mass and the optional modifiers. */
export function indexFor(pw: number, drivetrain?: string, tyreDy?: number): number {
  const trac = (drivetrain && PERF.traction[drivetrain]) || 1
  const grip = tyreDy ? Math.max(PERF.gripMin, Math.min(PERF.gripMax, Math.pow(tyreDy / PERF.gripRef, PERF.gripExp))) : 1
  return r1(100 * Math.sqrt(pw / PERF.pwRef) * trac * grip)
}

/** Index of a rated car after ballast (kg) and restrictor (% power) are applied. */
export function indexAfter(r: CarRating, ballastKg: number, restrictorPct: number): number | null {
  if (r.index == null || !r.massKg) return r.index
  return r1(r.index * Math.sqrt(((1 - restrictorPct / 100) * r.massKg) / (r.massKg + ballastKg)))
}

function direct(c: RatableCar): CarRating {
  const flags: RatingFlag[] = []
  const ui = c.specs?.ui, d = c.specs?.data
  const tagSet = new Set((c.tags ?? []).map((t) => t.toLowerCase().replace(/^#/, '')))
  const turbo = d?.turbo ?? (tagSet.has('turbo') || undefined)
  // mass
  let massKg: number | null = null, massSrc: string | null = null
  const uiMass = ui?.weightKg ?? c.weightKg
  if (d?.massKg) { massKg = d.massKg; massSrc = 'data/car.ini TOTALMASS'; if (uiMass && Math.abs(uiMass / d.massKg - 1) > PERF.massMismatch) flags.push({ code: 'mass-mismatch', severity: 'info', text: `ui_car.json says ${uiMass} kg, car.ini has ${d.massKg} kg: using car.ini.` }) }
  else if (uiMass) { massKg = uiMass; massSrc = 'ui_car.json weight' }
  // power
  let bhp: number | null = null, powSrc: string | null = null
  const uiBhp = ui?.bhp ?? c.bhp
  const lutBhp = d?.peakKw ? d.peakKw * KW_TO_BHP : undefined
  let suspect = false
  if (uiBhp) { bhp = uiBhp; powSrc = 'ui_car.json bhp' }
  if (ui?.bhpUnit === 'whp') { suspect = true; flags.push({ code: 'whp', severity: 'warn', text: `ui_car.json gives ${uiBhp} whp (wheel power), not crank bhp: used as stated, flagged.` }) }
  if (lutBhp && !turbo) {
    if (!uiBhp) { bhp = r1(lutBhp); powSrc = 'data/power.lut peak' }
    else if (Math.abs(lutBhp / uiBhp - 1) > PERF.lutMismatch) { bhp = r1(lutBhp); powSrc = 'data/power.lut peak'; flags.push({ code: 'power-mismatch', severity: 'warn', text: `ui_car.json says ${uiBhp} bhp but power.lut peaks at ${r1(lutBhp)} bhp: using power.lut.` }) }
  } else if (lutBhp && turbo && !uiBhp) flags.push({ code: 'turbo-lut', severity: 'warn', text: 'Turbo car with no bhp in ui_car.json: power.lut has no boost, so it can’t be used.' })
  if (bhp == null) flags.push({ code: 'no-power', severity: 'warn', text: 'No readable power figure (ui_car.json bhp missing or not a number).' })
  if (massKg == null) flags.push({ code: 'no-mass', severity: 'warn', text: 'No readable weight (ui_car.json weight missing, no unpacked car.ini).' })
  if (!d && c.specs?.packed) flags.push({ code: 'packed', severity: 'info', text: 'Physics are packed in data.acd: rated from ui_car.json only (power, weight); tyre grip not read.' })
  if (!d?.tyreDy) flags.push({ code: 'no-grip', severity: 'info', text: 'Tyre grip not read: factor 1.00.' })
  // plausibility: a modern closed-wheel car under 700 kg is almost always a typo in ui_car.json
  if (massKg != null && !d?.massKg && c.cls && CLOSED_CLASSES.includes(c.cls) && massKg < PERF.minClosedMassKg && (c.year == null || c.year >= 1980) && !['vintage', 'historic', 'classic'].some((t) => tagSet.has(t))) {
    suspect = true
    flags.push({ code: 'light-mass', severity: 'warn', text: `${massKg} kg is implausibly light for a ${c.cls} car and can’t be checked (physics packed): flagged, not trusted.` })
  }
  if (ui?.pwKgPerHp && bhp && massKg && Math.abs(ui.pwKgPerHp / (massKg / bhp) - 1) > PERF.pwRatioMismatch) flags.push({ code: 'pw-ratio', severity: 'info', text: `ui_car.json power-to-weight (${ui.pwKgPerHp} kg/hp) disagrees with its own bhp and weight (${r1(massKg / bhp)} kg/hp): ignored, recomputed.` })
  const dt = d?.drivetrain ?? c.drivetrain
  if (!dt) flags.push({ code: 'no-drivetrain', severity: 'info', text: 'Drivetrain unknown: traction factor 1.00.' })
  const pw = bhp && massKg ? r1(pwOf(bhp, massKg)) : null
  const quality: RatingQuality = pw == null ? 'unrated' : suspect ? 'estimate' : 'measured'
  return { id: c.id.toLowerCase(), cls: c.cls, index: pw == null ? null : indexFor(pw, dt, d?.tyreDy), quality, bhp, massKg, pw, drivetrain: dt, tyreDy: d?.tyreDy, sources: { power: powSrc, mass: massSrc }, flags }
}

const quantile = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * q; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo) }

/**
 * Rates every car. A car with no usable power or weight gets a conservative ESTIMATE: the 75th-percentile
 * power-to-weight of the measured cars in its own class (so it is assumed quicker, never slower, than typical).
 * It is flagged, never ballasted and left out of strict grids. With fewer than 2 measured cars in its class
 * it stays unrated (index null).
 */
export function rateAll(cars: RatableCar[]): Map<string, CarRating> {
  const out = new Map<string, CarRating>()
  const pass1 = cars.map(direct)
  const byClass = new Map<string, number[]>()
  for (const r of pass1) if (r.quality === 'measured' && r.pw != null && r.cls) byClass.set(r.cls, [...(byClass.get(r.cls) ?? []), r.pw])
  for (const r of pass1) {
    if (r.quality === 'unrated' && r.cls) {
      const xs = byClass.get(r.cls) ?? []
      if (xs.length >= 2) {
        const pw = r1(quantile(xs, 0.75))
        out.set(r.id, { ...r, pw, index: indexFor(pw, r.drivetrain, r.tyreDy), quality: 'estimate', flags: [...r.flags, { code: 'class-estimate', severity: 'warn', text: `Estimated at the class 75th-percentile power-to-weight (${pw} bhp/t from ${xs.length} measured ${r.cls} cars): conservative, flagged, kept out of strict grids.` }] })
        continue
      }
    }
    out.set(r.id, r)
  }
  return out
}

export const rateOne = (c: RatableCar, all: RatableCar[] = []): CarRating => rateAll(all.some((a) => a.id.toLowerCase() === c.id.toLowerCase()) ? all : [...all, c]).get(c.id.toLowerCase())!

/** One-line description for the briefing: where the index came from. */
export function ratingSummary(r: CarRating | undefined): string {
  if (!r || r.index == null) return 'not rated'
  const w = r.flags.filter((f) => f.severity === 'warn').map((f) => f.text)
  return `${r.bhp ?? '?'} bhp · ${r.massKg ?? '?'} kg · ${r.pw ?? '?'} bhp/t${r.quality === 'measured' ? '' : ` · ${r.quality.toUpperCase()}`}${w.length ? ` · ${w[0]}` : ''}`
}
