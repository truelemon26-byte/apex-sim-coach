// Wheel & FFB: wheelbase catalogue, starting-point recommendations per sim and car type, AC
// controls.ini editing, and telemetry refinement (FFB clipping + steering use).
//
// Torque figures marked 'maker' are the manufacturer's published peak torque. Gear/belt wheels whose
// makers don't publish torque are marked 'approx' (commonly measured figures) and only used to scale
// advice, never shown as fact. All recommendations are STARTING POINTS.
import type { LearningLevel, Lap } from '../types'

export type DriveType = 'gear' | 'belt' | 'dd'
export interface WheelBase { id: string; brand: string; name: string; drive: DriveType; torqueNm: number; torqueSource: 'maker' | 'approx'; maxRotation: number | null; app: string }

const B = (id: string, brand: string, name: string, drive: DriveType, torqueNm: number, torqueSource: 'maker' | 'approx', maxRotation: number | null, app: string): WheelBase => ({ id, brand, name, drive, torqueNm, torqueSource, maxRotation, app })
export const WHEEL_BASES: WheelBase[] = [
  B('g29', 'Logitech', 'G29', 'gear', 2.2, 'approx', 900, 'Logitech G HUB'),
  B('g920', 'Logitech', 'G920', 'gear', 2.2, 'approx', 900, 'Logitech G HUB'),
  B('g923', 'Logitech', 'G923', 'gear', 2.2, 'approx', 900, 'Logitech G HUB'),
  B('t300', 'Thrustmaster', 'T300 RS', 'belt', 3.9, 'approx', 1080, 'Thrustmaster control panel'),
  B('tx', 'Thrustmaster', 'TX', 'belt', 3.9, 'approx', 900, 'Thrustmaster control panel'),
  B('tgt', 'Thrustmaster', 'T-GT / T-GT II', 'belt', 6, 'approx', 1080, 'Thrustmaster control panel'),
  B('csl-elite', 'Fanatec', 'CSL Elite', 'belt', 6, 'approx', 1080, 'Fanatec driver / FanaLab (or tuning menu)'),
  B('csl-dd', 'Fanatec', 'CSL DD (5 Nm)', 'dd', 5, 'maker', 2520, 'Fanatec tuning menu / FanaLab'),
  B('csl-dd-8', 'Fanatec', 'CSL DD with Boost Kit (8 Nm)', 'dd', 8, 'maker', 2520, 'Fanatec tuning menu / FanaLab'),
  B('gt-dd-pro', 'Fanatec', 'Gran Turismo DD Pro', 'dd', 5, 'maker', 2520, 'Fanatec tuning menu / FanaLab'),
  B('dd1', 'Fanatec', 'Podium DD1', 'dd', 20, 'maker', 2520, 'Fanatec tuning menu / FanaLab'),
  B('dd2', 'Fanatec', 'Podium DD2', 'dd', 25, 'maker', 2520, 'Fanatec tuning menu / FanaLab'),
  B('moza-r3', 'Moza', 'R3', 'dd', 3.9, 'maker', null, 'Moza Pit House'),
  B('moza-r5', 'Moza', 'R5', 'dd', 5.5, 'maker', null, 'Moza Pit House'),
  B('moza-r9', 'Moza', 'R9', 'dd', 9, 'maker', null, 'Moza Pit House'),
  B('moza-r12', 'Moza', 'R12', 'dd', 12, 'maker', null, 'Moza Pit House'),
  B('moza-r16', 'Moza', 'R16', 'dd', 16, 'maker', null, 'Moza Pit House'),
  B('moza-r21', 'Moza', 'R21', 'dd', 21, 'maker', null, 'Moza Pit House'),
  B('alpha-mini', 'Simagic', 'Alpha Mini', 'dd', 10, 'maker', null, 'Simagic SimPro Manager'),
  B('alpha', 'Simagic', 'Alpha', 'dd', 15, 'maker', null, 'Simagic SimPro Manager'),
  B('alpha-u', 'Simagic', 'Alpha U', 'dd', 23, 'maker', null, 'Simagic SimPro Manager'),
  B('sc2-sport', 'Simucube', 'Simucube 2 Sport', 'dd', 17, 'maker', null, 'Simucube Tuner'),
  B('sc2-pro', 'Simucube', 'Simucube 2 Pro', 'dd', 25, 'maker', null, 'Simucube Tuner'),
  B('sc2-ultimate', 'Simucube', 'Simucube 2 Ultimate', 'dd', 32, 'maker', null, 'Simucube Tuner'),
  B('t818', 'Thrustmaster', 'T818', 'dd', 10, 'maker', null, 'Thrustmaster control panel'),
  B('logi-pro', 'Logitech', 'PRO Racing Wheel', 'dd', 11, 'maker', 1080, 'Logitech G HUB'),
  B('la-prima', 'Asetek', 'La Prima', 'dd', 12, 'maker', null, 'Asetek RaceHub'),
  B('forte', 'Asetek', 'Forte', 'dd', 18, 'maker', null, 'Asetek RaceHub'),
  B('invicta', 'Asetek', 'Invicta', 'dd', 27, 'maker', null, 'Asetek RaceHub')
]
export const baseById = (id?: string) => WHEEL_BASES.find((b) => b.id === id)

export type FfbSim = 'ac' | 'acc' | 'iracing' | 'ams2' | 'lmu'
export const FFB_SIMS: { id: FfbSim; label: string }[] = [{ id: 'ac', label: 'Assetto Corsa' }, { id: 'acc', label: 'ACC' }, { id: 'iracing', label: 'iRacing' }, { id: 'ams2', label: 'AMS2' }, { id: 'lmu', label: 'LMU / rFactor 2' }]

export interface WheelRefinement {
  id: string
  date: string
  sessionId: string
  sim: string
  car: string
  track: string
  laps: number
  clipPct: number
  perLap: { lap: number; clipPct: number }[]
  perCorner: { corner: string; clipPct: number }[]
  peakFfb: number | null
  lockPct: number
  reversalsPerMin: number
  /** suggested changes, in % points of the sim's own gain/min-force/damping sliders */
  change: { gainPct?: number; minForcePct?: number; dampingPct?: number; rotationDeg?: number }
  lines: string[]
  accepted?: boolean
}

export interface WheelProfile {
  baseId: string | 'custom'
  custom?: { name: string; drive: DriveType; torqueNm: number; maxRotation: number | null }
  ageYears: number
  driverAge?: number
  yearsDriving: number
  /** user adjustments on top of the recommendation, per sim and setting key */
  adjust: Partial<Record<FfbSim, Record<string, number>>>
  /** rotation per car-type row (degrees), user adjusted */
  rotation: Record<string, number>
  refinements: WheelRefinement[]
  /** v1.4.3: when the direct-drive safety notes were acknowledged (first DD use) */
  ddSafetyAck?: string
}
export const DEFAULT_WHEEL: WheelProfile = { baseId: 'g29', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] }

/** v1.4.3: a typed custom torque/rotation can't produce NaN, Infinity or absurd values downstream. */
export const sanitiseTorque = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(50, Math.max(0.5, n)) : 2 }
export const sanitiseRotation = (v: unknown): number | null => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(Math.min(2520, Math.max(180, n))) : null }
/** Lock-to-lock rotation per car type is kept to what real cars and wheelbases use. */
export const clampRotation = (deg: number, baseMax: number | null) => Math.round(Math.min(baseMax ?? 2520, 2520, Math.max(180, Number.isFinite(deg) ? deg : 900)))

export function resolveBase(w: WheelProfile): WheelBase {
  if (w.baseId === 'custom' && w.custom) return { id: 'custom', brand: 'Custom', name: w.custom.name || 'Custom wheel', drive: w.custom.drive, torqueNm: sanitiseTorque(w.custom.torqueNm), torqueSource: 'maker', maxRotation: sanitiseRotation(w.custom.maxRotation), app: 'your wheel’s software' }
  return baseById(w.baseId) ?? WHEEL_BASES[0]
}

// ---------------------------------------------------------------- car types / rotation

export interface CarTypeRow { id: string; label: string; min: number; max: number; note: string }
export const CAR_TYPES: CarTypeRow[] = [
  { id: 'formula', label: 'Formula / single-seaters', min: 360, max: 380, note: 'Quick, direct racks.' },
  { id: 'gt', label: 'GT3 / GT4 / LMP', min: 480, max: 540, note: 'Most sims know each car’s lock.' },
  { id: 'road', label: 'Road cars / cups (MX-5, Porsche Cup)', min: 540, max: 900, note: 'MX-5 Cup is ~540°; road cars up to 900°.' },
  { id: 'rally', label: 'Rally', min: 540, max: 720, note: 'Quick racks are common.' },
  { id: 'drift', label: 'Drift / trucks', min: 900, max: 1080, note: 'Lots of lock needed.' }
]

/** Soft lock: which sims match each car's real lock automatically when the base is set high enough. */
export const SOFT_LOCK: Record<FfbSim, string> = {
  ac: 'Set LOCK to the same degrees as your wheelbase. Vanilla AC then uses each car’s own steering lock (Content Manager / CSP can add a hard soft-lock stop).',
  acc: 'ACC sets steer lock per car automatically — set "Steer lock" to your wheelbase rotation (or use the base’s Auto/game mode).',
  iracing: 'iRacing matches each car’s lock when the wheel is calibrated at your base’s full rotation — re-run calibration after changing rotation.',
  ams2: 'AMS2 uses soft lock per car — set the in-game rotation to your base’s rotation (or use the base’s Auto mode).',
  lmu: 'LMU/rF2 set lock per car (steering lock in the garage); set the controller rotation to match your base.'
}

/** Rotation to set in the wheelbase software: 900° on gear wheels; 1080° where supported; DD 1080° (or the base's game/auto mode). */
export function baseRotation(b: WheelBase): number {
  if (b.drive === 'gear') return Math.min(900, b.maxRotation ?? 900)
  return Math.min(1080, b.maxRotation ?? 1080)
}

// ---------------------------------------------------------------- recommendations

export interface FfbSetting { key: string; label: string; value: number; unit: string; min: number; max: number; step: number; where: string; hint?: string }
export interface FfbRecommendation {
  sim: FfbSim
  settings: FfbSetting[]
  rotation: { base: number; inGame: string; softLock: string }
  vendor: { app: string; rotation: number; strengthPct: number; note: string }
  notes: string[]
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const r = (v: number, step = 1) => Math.round(v / step) * step

export interface DriverInfo { level: LearningLevel; yearsDriving: number; driverAge?: number }

/** Target real torque (Nm) for a DD base by experience; beginners start lower for safety and fatigue. */
export function ddTargetNm(d: DriverInfo): number {
  let t = d.level === 'casual' ? 6 : d.level === 'semipro' ? 9 : 13
  if (d.yearsDriving < 1) t = Math.min(t, 6)
  else if (d.yearsDriving < 2) t = Math.min(t, 9) // v1.4.3: a second-year driver isn't moved straight to pro torque
  if (d.driverAge !== undefined && (d.driverAge < 16 || d.driverAge >= 65)) t = Math.min(t, 6)
  return Math.min(t, DD_CEILING_NM)
}

/**
 * v1.4.3 physical safety. Apex never recommends more than DD_CEILING_NM of real wheel torque, whatever the
 * base can do. Above DD_WARN_NM a direct-drive base can injure thumbs and wrists in a crash or a snap of
 * oversteer, so every DD recommendation carries these warnings and the first DD use asks for acknowledgement.
 */
export const DD_CEILING_NM = 15
export const DD_WARN_NM = 10
export function ddSafetyNotes(b: WheelBase): string[] {
  if (b.drive !== 'dd') return []
  const out = [
    'Direct-drive bases can spin with enough force to injure thumbs and wrists. Keep thumbs on top of the rim, not hooked round the spokes, especially in crashes and big slides.',
    'Know where the emergency stop or power switch is, and turn the base off or pause the game before reaching into the rig or letting anyone else near the wheel.',
    `Apex never recommends more than ${DD_CEILING_NM} Nm of real torque. Set a strength limit in ${b.app} as a hard ceiling, and only raise it in small steps.`
  ]
  if (b.torqueNm > DD_WARN_NM) out.push(`Your base can produce ${b.torqueNm} Nm. Above about ${DD_WARN_NM} Nm, set the base's own torque or strength limit so a game bug or a crash can't deliver full peak torque.`)
  return out
}

export function recommendFfb(w: WheelProfile, d: DriverInfo, sim: FfbSim): FfbRecommendation {
  const b = resolveBase(w)
  const notes: string[] = []
  const worn = b.drive !== 'dd' ? (w.ageYears >= 6 ? 2 : w.ageYears >= 3 ? 1 : 0) : 0
  const newDriver = d.level === 'casual' || d.yearsDriving < 1
  // vendor strength: gear/belt run 100%; DD scaled to a target real torque
  // v1.4.3: rounded DOWN to 5% and never above the ceiling in real Nm (the old 20% floor could exceed it on huge custom bases)
  const strengthPct = b.drive === 'dd' ? clamp(Math.floor(((Math.min(ddTargetNm(d), DD_CEILING_NM) / b.torqueNm) * 100) / 5) * 5, 5, 100) : 100
  const effNm = b.drive === 'dd' ? (b.torqueNm * strengthPct) / 100 : b.torqueNm
  // game gain: weaker wheels need more gain; stronger set-ups less (avoid clipping)
  const baseGain = b.drive === 'gear' ? 90 : b.drive === 'belt' ? 78 : effNm <= 6 ? 70 : effNm <= 10 ? 60 : 50
  const gain = clamp(baseGain - worn * 5 - (newDriver && b.drive === 'dd' ? 5 : 0), 30, 100)
  const minForce = b.drive === 'gear' ? 5 + worn * 1.5 : b.drive === 'belt' ? 2 + worn : 0
  const damping = b.drive === 'gear' ? 0 : b.drive === 'belt' ? 0 : 5
  const filter = b.drive === 'gear' ? 5 + worn * 2 : b.drive === 'belt' ? 3 : 0
  if (worn) notes.push(`A ${w.ageYears}-year-old ${b.drive}-driven wheel usually has more internal friction and notchiness: a little more minimum force and a little less gain hides the dead spot without clipping.`)
  notes.push(...ddSafetyNotes(b))
  if (b.drive === 'dd' && newDriver) notes.push('Direct drive safety: start with the lower strength above, keep thumbs outside the spokes in a crash, and know where the base’s emergency stop is. Raise strength gradually as your wrists and forearms adapt — long sessions on high torque are tiring.')
  if (d.driverAge !== undefined && d.driverAge >= 65) notes.push('Long stints at high torque are fatiguing — the strength is capped lower; raise it only if it feels comfortable.')
  if (d.driverAge !== undefined && d.driverAge < 16) notes.push('Younger driver: torque capped for safety; an adult should set the base’s strength limit.')
  if (b.torqueSource === 'approx') notes.push(`${b.brand} doesn’t publish the ${b.name}’s torque; advice is scaled from typical measured output.`)

  const S = (key: string, label: string, value: number, unit: string, min: number, max: number, step: number, where: string, hint?: string): FfbSetting => {
    const adj = w.adjust[sim]?.[key]
    return { key, label, value: adj ?? r(value, step), unit, min, max, step, where, hint }
  }
  let settings: FfbSetting[] = []
  if (sim === 'ac') settings = [
    S('gain', 'Gain', gain, '%', 0, 200, 1, 'Options → Controls → Advanced → Force feedback: Gain (controls.ini [STEER] FF_GAIN)', 'Then adjust per car with the in-car FFB slider (aim for little/no clipping).'),
    S('filter', 'Filter', filter, '%', 0, 100, 1, 'Force feedback: Filter (controls.ini [STEER] FILTER_FF)', 'Smooths spikes but hides detail — keep low.'),
    S('minForce', 'Minimum force', minForce, '%', 0, 20, 0.5, 'Force feedback: Minimum force (controls.ini [FF_TWEAKS] MIN_FF)', 'Removes the centre dead spot on gear/belt wheels.'),
    S('damping', 'Damper gain', damping, '%', 0, 100, 5, 'assetto_corsa.ini [FF_EXPERIMENTAL] DAMPER_GAIN in the AC install folder (Apex shows this value; it doesn’t edit install files)', 'Mostly affects the wheel at a standstill.')
  ]
  if (sim === 'acc') settings = [
    S('gain', 'Gain', gain - 5, '%', 0, 100, 1, 'Options → Controls → Steering: Gain', 'ACC clips easily — lower until fast corners still have detail.'),
    S('minForce', 'Minimum force', minForce + (b.drive === 'gear' ? 3 : 0), '%', 0, 20, 0.5, 'Steering: Minimum force'),
    S('damping', 'Dynamic damping', b.drive === 'dd' ? 80 : 100, '%', 0, 100, 5, 'Steering: Dynamic damping', 'Damping the car’s physics adds — lower it if the wheel feels heavy and slow.'),
    S('roadEffects', 'Road effects', b.drive === 'gear' ? 10 : 0, '%', 0, 100, 5, 'Steering: Road effects', 'Canned effect; keep low.')
  ]
  if (sim === 'iracing') settings = [
    S('maxForce', 'Max force', b.drive === 'gear' ? 9 : b.drive === 'belt' ? 12 : clamp(effNm * 1.5, 10, 45), 'Nm', 1, 100, 0.5, 'Options → Controls → Force feedback: Max force (or press "auto" after 3 clean laps)', 'Higher = weaker in iRacing. Use Auto per car after a few laps, then nudge.'),
    S('minForce', 'Min force', minForce, '%', 0, 20, 0.5, 'Force feedback: Min force'),
    S('damping', 'Damping', b.drive === 'dd' ? 5 : 0, '%', 0, 100, 1, 'Force feedback: Damping')
  ]
  if (sim === 'ams2') settings = [
    S('gain', 'Gain', gain - 10, '%', 0, 100, 1, 'Options → Controls → Configuration → FFB: Gain'),
    S('minForce', 'Deadzone removal', minForce, '%', 0, 20, 0.5, 'FFB: Deadzone removal range'),
    S('damping', 'Damper saturation', b.drive === 'dd' ? 10 : 0, '%', 0, 100, 5, 'FFB: Damper saturation (if shown in your version)')
  ]
  if (sim === 'lmu') settings = [
    S('gain', 'FFB strength', gain - 5, '%', 0, 200, 1, 'Settings → Controls → Force feedback strength (LMU) / Controller: FFB strength (rF2)'),
    S('minForce', 'Minimum torque', minForce, '%', 0, 20, 0.5, 'Force feedback: Minimum torque'),
    S('smoothing', 'Smoothing', b.drive === 'gear' ? 2 : 0, '', 0, 10, 1, 'Force feedback: Smoothing', 'Higher smooths spikes on weaker wheels.')
  ]
  const rot = baseRotation(b)
  return {
    sim, settings,
    rotation: { base: rot, inGame: `${rot}°`, softLock: SOFT_LOCK[sim] },
    vendor: { app: b.app, rotation: rot, strengthPct, note: b.drive === 'dd' ? `≈ ${effNm.toFixed(1)} Nm of ${b.torqueNm} Nm peak. Set rotation to ${rot}° (or the base’s game/auto mode) and strength to ${strengthPct}% in ${b.app}.` : `Set rotation to ${rot}° and strength to 100% in ${b.app}; leave centring spring off and damper low.` },
    notes
  }
}

// ---------------------------------------------------------------- AC controls.ini

export interface IniChange { section: string; key: string; from: string | null; to: string }

/** Updates keys in an INI text, preserving everything else (order, comments, other sections). */
export function updateIni(text: string, set: { section: string; key: string; value: string }[]): { text: string; changes: IniChange[] } {
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(/\r?\n/)
  const changes: IniChange[] = []
  for (const s of set) {
    let sec = -1, end = lines.length
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^\s*\[([^\]]+)\]\s*$/)
      if (m) { if (sec >= 0) { end = i; break } if (m[1].trim().toUpperCase() === s.section.toUpperCase()) sec = i }
    }
    if (sec < 0) { if (lines.length && lines[lines.length - 1].trim() !== '') lines.push(''); lines.push(`[${s.section}]`, `${s.key}=${s.value}`); changes.push({ section: s.section, key: s.key, from: null, to: s.value }); continue }
    let hit = false
    for (let i = sec + 1; i < end; i++) {
      const m = lines[i].match(/^(\s*)([^=;\s]+)\s*=\s*(.*)$/)
      if (m && m[2].toUpperCase() === s.key.toUpperCase()) {
        hit = true
        const from = m[3].trim()
        if (from !== s.value) { lines[i] = `${m[1]}${m[2]}=${s.value}`; changes.push({ section: s.section, key: s.key, from, to: s.value }) }
        break
      }
    }
    if (!hit) { let at = end; while (at > sec + 1 && lines[at - 1].trim() === '') at--; lines.splice(at, 0, `${s.key}=${s.value}`); changes.push({ section: s.section, key: s.key, from: null, to: s.value }) }
  }
  return { text: lines.join(nl), changes }
}

/** controls.ini values for AC (keys verified against AC's own log output: [STEER] LOCK, FF_GAIN, FILTER_FF; [FF_TWEAKS] MIN_FF). */
export function acControlsValues(rec: FfbRecommendation): { section: string; key: string; value: string }[] {
  const g = (k: string) => rec.settings.find((s) => s.key === k)?.value ?? 0
  const f = (v: number) => (Math.round(v * 1000) / 1000).toString()
  return [
    { section: 'STEER', key: 'LOCK', value: String(clampRotation(rec.rotation.base, null)) },
    { section: 'STEER', key: 'FF_GAIN', value: f(clamp(g('gain'), 0, 200) / 100) },
    { section: 'STEER', key: 'FILTER_FF', value: f(g('filter') / 100) },
    { section: 'FF_TWEAKS', key: 'MIN_FF', value: f(g('minForce') / 100) }
  ]
}

// ---------------------------------------------------------------- telemetry refinement

export interface CornerSpan { name: string; start: number; end: number }

const CLIP = 0.98

/** Analyses FFB clipping and steering use over laps (needs lap.trace.ffb for clipping; steer always). */
export function refineFromLaps(laps: Lap[], corners: CornerSpan[], meta: { sessionId: string; sim: string; car: string; track: string }, now = new Date()): WheelRefinement | null {
  const use = laps.filter((l) => l.kind !== 'out' && l.trace.d.length > 20)
  if (!use.length) return null
  let n = 0, clip = 0, peak = 0, hasFfb = false, moving = 0, lock = 0, reversals = 0, movingTime = 0
  const perLap: WheelRefinement['perLap'] = []
  const cornerAcc = new Map<string, { n: number; c: number }>()
  for (const l of use) {
    const tr = l.trace
    let ln = 0, lc = 0
    let lastSign = 0, lastExt = 0
    for (let i = 0; i < tr.d.length; i++) {
      const ff = tr.ffb?.[i]
      if (typeof ff === 'number' && Number.isFinite(ff)) {
        hasFfb = true; ln++; n++
        const a = Math.abs(ff)
        peak = Math.max(peak, a)
        if (a >= CLIP) { lc++; clip++ }
        const c = corners.find((z) => tr.d[i] >= z.start && tr.d[i] <= z.end)
        if (c) { const e = cornerAcc.get(c.name) ?? { n: 0, c: 0 }; e.n++; if (a >= CLIP) e.c++; cornerAcc.set(c.name, e) }
      }
      if (tr.speed[i] > 10) {
        moving++
        const s = tr.steer[i]
        if (Math.abs(s) >= 0.97) lock++
        if (i > 0) movingTime += Math.max(0, Math.min(0.5, tr.t[i] - tr.t[i - 1]))
        // steering reversals with a meaningful swing = sawing / over-correction
        const ds = i > 0 ? s - tr.steer[i - 1] : 0
        const sign = Math.sign(ds)
        if (sign && sign !== lastSign) { const turn = tr.steer[i - 1] ?? s; if (lastSign && Math.abs(turn - lastExt) > 0.04) reversals++; lastExt = turn; lastSign = sign }
      }
    }
    if (ln) perLap.push({ lap: l.number, clipPct: Math.round((lc / ln) * 1000) / 10 })
  }
  const clipPct = n ? Math.round((clip / n) * 1000) / 10 : 0
  const lockPct = moving ? Math.round((lock / moving) * 1000) / 10 : 0
  const reversalsPerMin = movingTime > 0 ? Math.round((reversals / movingTime) * 60 * 10) / 10 : 0
  const perCorner = [...cornerAcc.entries()].map(([corner, e]) => ({ corner, clipPct: Math.round((e.c / Math.max(1, e.n)) * 1000) / 10 })).filter((c) => c.clipPct >= 5).sort((a, b) => b.clipPct - a.clipPct)
  const change: WheelRefinement['change'] = {}
  const lines: string[] = []
  if (hasFfb) {
    if (clipPct >= 3) {
      change.gainPct = -clamp(r(clipPct * 0.6, 5), 5, 25)
      lines.push(`FFB clipping ${clipPct}% of the lap${perCorner.length ? ` (worst: ${perCorner.slice(0, 3).map((c) => `${c.corner} ${c.clipPct}%`).join(', ')})` : ''} — drop gain ${-change.gainPct}%.`)
    } else if (peak < 0.6) {
      change.gainPct = 10
      lines.push(`FFB peaks at only ${Math.round(peak * 100)}% of the available force — you can raise gain about 10% for more detail.`)
    } else lines.push(`FFB clipping ${clipPct}% — gain looks right (peak ${Math.round(peak * 100)}%).`)
  } else lines.push('This sim/session has no FFB output channel, so clipping can’t be measured (AC/ACC provide it; SimHub usually doesn’t).')
  if (lockPct >= 2) { change.rotationDeg = 90; lines.push(`You hit full steering lock on ${lockPct}% of moving samples — check the in-game rotation matches your wheelbase (and that the base isn’t set below the car’s lock).`) }
  if (reversalsPerMin > 40) { change.dampingPct = 5; lines.push(`Lots of quick steering reversals (${reversalsPerMin}/min) — signs of sawing or over-correcting. Try a touch more damping and smoother hands; if the wheel oscillates on straights, reduce gain.`) }
  else lines.push(`Steering corrections: ${reversalsPerMin}/min — ${reversalsPerMin > 25 ? 'a little busy; aim for fewer, smoother inputs.' : 'smooth.'}`)
  return {
    id: `wr_${now.getTime().toString(36)}`, date: now.toISOString(), sessionId: meta.sessionId, sim: meta.sim, car: meta.car, track: meta.track, laps: use.length,
    clipPct, perLap, perCorner, peakFfb: hasFfb ? Math.round(peak * 100) / 100 : null, lockPct, reversalsPerMin, change, lines
  }
}

/** Applies an accepted refinement to the per-sim adjustments. */
export function acceptRefinement(w: WheelProfile, ref: WheelRefinement, rec: FfbRecommendation): WheelProfile {
  const sim = rec.sim
  const cur = { ...(w.adjust[sim] ?? {}) }
  const val = (k: string) => cur[k] ?? rec.settings.find((s) => s.key === k)?.value
  const gainKey = rec.settings.some((s) => s.key === 'gain') ? 'gain' : rec.settings.some((s) => s.key === 'maxForce') ? 'maxForce' : null
  if (ref.change.gainPct && gainKey) {
    const v = val(gainKey)!
    // iRacing max force is inverse: higher = weaker
    // v1.4.3: accepted refinements stay inside the setting's own range (repeated "more gain" could pass 200%)
    const s = rec.settings.find((x) => x.key === gainKey)!
    const next = gainKey === 'maxForce' ? Math.round(v * (1 - ref.change.gainPct / 100) * 2) / 2 : Math.max(0, Math.round(v * (1 + ref.change.gainPct / 100)))
    cur[gainKey] = clamp(next, s.min, s.max)
  }
  if (ref.change.dampingPct && rec.settings.some((s) => s.key === 'damping')) cur.damping = clamp((val('damping') ?? 0) + ref.change.dampingPct, 0, rec.settings.find((s) => s.key === 'damping')!.max)
  return { ...w, adjust: { ...w.adjust, [sim]: cur }, refinements: w.refinements.map((x) => (x.id === ref.id ? { ...x, accepted: true } : x)) }
}
