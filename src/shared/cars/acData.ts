// Fair grids: parsers for the real numbers an installed Assetto Corsa car carries.
//   ui/ui_car.json  specs.{bhp,torque,weight,pwratio} — display text written by the car author (units and typos vary)
//   data/ (only when the car is NOT packed in data.acd; most mods and some stock cars are):
//     power.lut        "rpm|torque Nm" pairs of the crank torque curve (AC's file holds torque, not power)
//     car.ini          [BASIC] TOTALMASS (kg)
//     drivetrain.ini   [TRACTION] TYPE = FWD | RWD | AWD
//     tyres.ini        [FRONT] DY_REF (lateral grip coefficient of the default compound)
//     engine.ini       [TURBO_n] sections (boost is NOT in power.lut, so a turbo car's lut under-reads)
// Nothing is guessed here: a field that can't be read stays undefined and the rating says so.
export const KW_TO_BHP = 1.34102
export type AcDrivetrain = 'FWD' | 'RWD' | 'AWD'

export interface AcCarSpecs {
  /** ui_car.json, parsed from its display text */
  ui?: { bhp?: number; bhpUnit?: 'bhp' | 'whp' | 'kw' | 'ps'; torqueNm?: number; weightKg?: number; pwKgPerHp?: number }
  /** the car's own data folder, only when it is readable (unpacked) */
  data?: { peakKw?: number; peakKwRpm?: number; massKg?: number; drivetrain?: AcDrivetrain; tyreDy?: number; turbo?: boolean }
  /** true when data.acd packs the physics (so only ui_car.json could be read) */
  packed?: boolean
}

/** The first number in a display string ("1,140 kg", "168bhp", "1058kg (curb)"). Undefined for text such as "PUT IT ON THE DYNO". */
export function firstNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : undefined
  const m = String(v ?? '').replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(',', '.').match(/\d+(?:\.\d+)?/)
  const n = m ? parseFloat(m[0]) : NaN
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/** Power as stated, converted to bhp only where the conversion is a unit change (kW, PS). "whp" is wheel power: kept as stated and flagged by the rating. */
export function parseUiPower(v: unknown): { bhp?: number; unit?: 'bhp' | 'whp' | 'kw' | 'ps' } {
  const n = firstNumber(v)
  if (n == null) return {}
  const t = String(v).toLowerCase()
  if (/whp/.test(t)) return { bhp: n, unit: 'whp' }
  if (/kw/.test(t)) return { bhp: +(n * KW_TO_BHP).toFixed(1), unit: 'kw' }
  if (/\b(ps|cv)\b|\d(ps|cv)\b/.test(t)) return { bhp: +(n * 0.98632).toFixed(1), unit: 'ps' }
  return { bhp: n, unit: 'bhp' }
}

export function parseUiSpecs(specs: unknown): AcCarSpecs['ui'] | undefined {
  if (!specs || typeof specs !== 'object') return undefined
  const s = specs as Record<string, unknown>
  const p = parseUiPower(s.bhp)
  const out: NonNullable<AcCarSpecs['ui']> = {}
  if (p.bhp != null) { out.bhp = p.bhp; out.bhpUnit = p.unit }
  const t = firstNumber(s.torque); if (t != null) out.torqueNm = t
  const w = firstNumber(s.weight); if (w != null) out.weightKg = w
  const pw = firstNumber(s.pwratio); if (pw != null) out.pwKgPerHp = pw
  return Object.keys(out).length ? out : undefined
}

/** [section]→{KEY: value}; ';' and '//' comments stripped, keys upper-cased, repeated sections keep the first. */
export function iniSections(text: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {}
  let cur = ''
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.replace(/(;|\/\/).*$/, '').trim()
    if (!line) continue
    const m = /^\[(.+)\]$/.exec(line)
    if (m) { cur = m[1].trim().toUpperCase(); out[cur] ??= {}; continue }
    const i = line.indexOf('=')
    if (i > 0 && cur && !(line.slice(0, i).trim().toUpperCase() in out[cur])) out[cur][line.slice(0, i).trim().toUpperCase()] = line.slice(i + 1).trim()
  }
  return out
}

/** Peak crank power from power.lut (rpm|torque Nm): P = T × ω. Returns undefined for an empty or unreadable file. */
export function parsePowerLut(text: string): { peakKw: number; rpm: number } | undefined {
  let best: { peakKw: number; rpm: number } | undefined
  for (const l of text.split(/\r?\n/)) {
    const [a, b] = l.replace(/[;].*$/, '').split('|').map((x) => parseFloat(x))
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) continue
    const kw = (b * a * 2 * Math.PI) / 60 / 1000
    if (!best || kw > best.peakKw) best = { peakKw: +kw.toFixed(1), rpm: a }
  }
  return best
}

/** Reads what the unpacked data files give. Any file may be missing. */
export function parseCarData(files: { powerLut?: string; carIni?: string; drivetrainIni?: string; tyresIni?: string; engineIni?: string }): AcCarSpecs['data'] | undefined {
  const out: NonNullable<AcCarSpecs['data']> = {}
  const lut = files.powerLut ? parsePowerLut(files.powerLut) : undefined
  if (lut) { out.peakKw = lut.peakKw; out.peakKwRpm = lut.rpm }
  const mass = files.carIni ? firstNumber(iniSections(files.carIni).BASIC?.TOTALMASS) : undefined
  if (mass != null) out.massKg = mass
  const dt = files.drivetrainIni ? iniSections(files.drivetrainIni).TRACTION?.TYPE?.toUpperCase() : undefined
  if (dt === 'FWD' || dt === 'RWD' || dt === 'AWD') out.drivetrain = dt
  else if (dt === '4WD') out.drivetrain = 'AWD'
  const dy = files.tyresIni ? firstNumber(iniSections(files.tyresIni).FRONT?.DY_REF) : undefined
  if (dy != null) out.tyreDy = dy
  if (files.engineIni) out.turbo = Object.keys(iniSections(files.engineIni)).some((k) => /^TURBO_\d+$/.test(k))
  return Object.keys(out).length ? out : undefined
}

