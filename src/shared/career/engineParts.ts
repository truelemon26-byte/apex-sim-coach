// v1.5.7 Garage engine bay (request: "add this 3D engine model to the Garage when hovering over the 3d model on certain engine parts
// offer a repair or upgrade. increasing handling accelartion or top speed depending on part also offer an option to convert to a
// flappy panel gear box instead of stick shift for cars that only offer stick shift").
//
// The 3D model is Smokey's Meshy race engine (twin-turbo V8 on a stand), converted to assets/engine3d/race_engine.glb
// (tools/engine3d/README.md). Every hotspot below sits on that model's real geometry: positions are in the model's normalised space
// (bounding-box centre at the origin, longest side = 2 units; +Y up, +Z = front of the engine with the belt drive, -Z = the
// flywheel / bellhousing face, ±X = the two banks with a turbo and exhaust header each). The anchors were snapped to the outermost
// vertex along each part's viewing direction, and each part's glow region is a set of boxes measured on the point cloud
// (tools/engine3d/regions.json), so hovering highlights the actual turbos, heads, headers, block, flywheel face and accessory drive.
//
// Pure rules: part condition (from the car's recorded damage zones), upgrade levels and prices, the Acceleration / Top Speed /
// Handling stats, repairs (through damage.ts, so the 1.5.6 repair cap and sponsor cover apply), the paddle-shift conversion and the
// small player-only power relief written to race.ini. AI strength never changes with any of it (1.5.5 rule).
import type { CareerCar, Stage } from './catalog'
import { STAGES, fmtCr } from './catalog'
import { CareerError, news, tx, type CareerState, type OwnedCar } from './engine'
import { parcFermeBlock } from './parcFerme'
import { DAMAGE_NOISE, damageOf, performanceImpact, repairCar, repairQuote, type DamageZone, type Zones } from './damage'
import { enginePartDiscount, engineStatsOf } from './engineTypes'
import type { InstalledAcCar } from './grid'
import { isRallySeries } from './fourByFour'

export type EnginePartId = 'turbo' | 'head' | 'exhaust' | 'block' | 'gearbox' | 'ancillary'
export type PerfStat = 'acceleration' | 'topSpeed' | 'handling'
export const PERF_STAT_LABEL: Record<PerfStat, string> = { acceleration: 'Acceleration', topSpeed: 'Top speed', handling: 'Handling' }

export interface EnginePart {
  id: EnginePartId
  name: string
  short: string
  stat: PerfStat
  /** what the upgrade physically is at each level (index 1..3; 0 = stock) */
  tiers: [string, string, string, string]
  /** stat points per level (0..100 scale) */
  gainPerLevel: number
  /** player-only RESTRICTOR relief (%) per level; only the power parts have it */
  reliefPerLevel: number
  costFactor: number
  /** damage zones that hurt this part, with weights (condition = 100 - Σ zone% × weight) */
  zones: Partial<Record<DamageZone, number>>
  blurb: string
  /** hotspot pin on the model surface (normalised model space) and the outward direction */
  anchor: [number, number, number]
  normal: [number, number, number]
  /** glow / hover regions: [minX, minY, minZ, maxX, maxY, maxZ] boxes in normalised model space */
  boxes: [number, number, number, number, number, number][]
}

export const ENGINE_PARTS: EnginePart[] = [
  { id: 'turbo', name: 'Turbochargers & intake manifold', short: 'Turbo / intake', stat: 'acceleration', tiers: ['Stock turbos', 'Hybrid turbos + 3" intake', 'Ball-bearing turbos + big intercooler', 'Billet-wheel turbos + race plenum'], gainPerLevel: 4, reliefPerLevel: 0.5, costFactor: 1.2,
    zones: { front: 0.9 }, blurb: 'Boost and airflow: more torque out of slow corners. Fed by the intercooler behind the nose, so front damage hurts it.',
    anchor: [-0.874, 0.353, 0.522], normal: [-0.918, -0.069, 0.391], boxes: [[-1, 0.12, 0.1, -0.6, 0.6, 0.72], [0.6, 0.12, 0.1, 1, 0.6, 0.72], [-0.6, 0.38, 0.25, -0.25, 0.6, 0.6], [0.25, 0.38, 0.25, 0.6, 0.6, 0.6], [-0.2, 0.42, -0.6, 0.2, 0.72, 0.72]] },
  { id: 'head', name: 'Cylinder heads & valvetrain', short: 'Heads / valvetrain', stat: 'topSpeed', tiers: ['Stock heads', 'Ported heads + uprated springs', 'Fast-road cams + titanium retainers', 'CNC heads + race cams'], gainPerLevel: 4, reliefPerLevel: 0.5, costFactor: 1.1,
    zones: { front: 0.6, centre: 0.2 }, blurb: 'Breathing at high rpm: pulls harder to the limiter and down the straights. A damaged radiator cooks the heads.',
    anchor: [-0.452, 0.499, 0.037], normal: [-0.757, 0.581, 0.3], boxes: [[-0.6, 0.05, -0.55, -0.15, 0.5, 0.5], [0.15, 0.05, -0.55, 0.6, 0.5, 0.5]] },
  { id: 'exhaust', name: 'Exhaust headers', short: 'Exhaust headers', stat: 'topSpeed', tiers: ['Cast manifolds', 'Tubular headers', 'Equal-length stainless headers', 'Inconel race headers'], gainPerLevel: 3, reliefPerLevel: 0.5, costFactor: 0.9,
    zones: { rear: 0.8, centre: 0.3 }, blurb: 'Less back-pressure, more top-end power. The system runs under the floor to the rear, so rear and floor hits crush it.',
    anchor: [0.893, -0.159, -0.148], normal: [0.969, -0.189, 0.156], boxes: [[-1, -0.4, -0.5, -0.6, 0.12, 0.1], [0.6, -0.4, -0.5, 1, 0.12, 0.1]] },
  { id: 'block', name: 'Engine block & crankcase', short: 'Block / crank', stat: 'handling', tiers: ['Stock bottom end', 'Baffled sump', 'Lightened crank + dry sump', 'Dry sump + engine dropped 25 mm'], gainPerLevel: 3, reliefPerLevel: 0, costFactor: 1.0,
    zones: { centre: 0.8, front: 0.3 }, blurb: 'A dry sump lets the engine sit lower: lower centre of gravity and no oil surge in long corners. Floor damage dents the sump.',
    anchor: [0.446, -0.366, 0.182], normal: [0.938, -0.34, -0.062], boxes: [[-0.45, -0.58, -0.55, 0.45, 0.1, 0.55]] },
  { id: 'gearbox', name: 'Flywheel, clutch & gearbox', short: 'Flywheel / gearbox', stat: 'acceleration', tiers: ['Stock flywheel & clutch', 'Lightened flywheel', 'Paddle-ready twin-plate clutch', 'Close-ratio gears + plated diff'], gainPerLevel: 3, reliefPerLevel: 0, costFactor: 1.0,
    zones: { centre: 0.6, rear: 0.5 }, blurb: 'Less rotating mass and closer ratios: the revs climb quicker in every gear. Paddle-shift conversion lives here too.',
    anchor: [0.014, -0.221, -0.586], normal: [0.031, 0.105, -0.994], boxes: [[-0.35, -0.55, -0.72, 0.35, 0.1, -0.5]] },
  { id: 'ancillary', name: 'Engine mounts & ancillaries', short: 'Mounts / ancillaries', stat: 'handling', tiers: ['Rubber mounts', 'Uprated poly mounts', 'Solid mounts + lightweight alternator', 'Solid mounts + race ancillaries (−9 kg)'], gainPerLevel: 3, reliefPerLevel: 0, costFactor: 0.8,
    zones: { front: 0.7, left: 0.3, right: 0.3 }, blurb: 'Stiffer mounts keep the engine from rocking on turn-in; lighter ancillaries take weight off the nose. Torn by heavy front impacts.',
    anchor: [-0.503, -0.29, 0.658], normal: [-0.512, -0.074, 0.856], boxes: [[-0.62, -0.55, 0.5, 0.62, 0.3, 0.72], [-0.75, -0.72, -0.72, 0.75, -0.58, 0.72]] }
]
export const enginePart = (id: EnginePartId) => ENGINE_PARTS.find((p) => p.id === id)!
export const PART_MAX_LEVEL = 3
/** Total player-only RESTRICTOR relief from the power parts (and never more than the stage restrictor left to take off). */
export const PARTS_RELIEF_CAP = 4

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const r1 = (v: number) => Math.round(v * 10) / 10
const fail = (m: string): never => { throw new CareerError(m) }

export const partLevel = (own: Pick<OwnedCar, 'parts'> | null | undefined, id: EnginePartId) => clamp(Math.round(own?.parts?.[id] ?? 0), 0, PART_MAX_LEVEL)

// v1.5.43 practice calibration (upgradeSystem.ts): a newly fitted level starts raw and gives part of its gain until calibrated.
/** Share of the newest level's gain a raw (0%) part gives. */
export const CALIB_RAW_SHARE = 0.5
/** Calibration of a fitted part, 0..100. Legacy saves and stock parts are 100 (fully calibrated). */
export function partCalibration(own: Pick<OwnedCar, 'parts' | 'calibration'> | null | undefined, id: EnginePartId): number {
  if (!own || partLevel(own, id) <= 0) return 100
  const v = own.calibration?.[id]
  return v == null || !Number.isFinite(v) ? 100 : clamp(Math.round(v), 0, 100)
}
/** Level-equivalent of a part after calibration: a raw new level counts as half a level. */
export function effectiveLevel(own: Pick<OwnedCar, 'parts' | 'calibration'> | null | undefined, id: EnginePartId): number {
  const lvl = partLevel(own, id)
  if (!lvl) return 0
  return lvl - (1 - partCalibration(own, id) / 100) * CALIB_RAW_SHARE
}

/** Part levels need the car's upgrade stage: level 1 on any car, level 2 from Stage 1, level 3 from Stage 2. */
export function partLevelAllowed(stage: Stage, level: number): boolean { return level <= STAGES.indexOf(stage) + 1 }
const LEVEL_PRICE = [0, 0.05, 0.08, 0.12]
export function partUpgradeCost(def: Pick<CareerCar, 'price'>, id: EnginePartId, level: number): number {
  return Math.max(150, Math.round((def.price * enginePart(id).costFactor * (LEVEL_PRICE[clamp(level, 1, 3)] ?? 0.12)) / 10) * 10)
}
/** Part price after the fitted engine's workshop discount. Base price if no engine discount applies. */
export function discountedPartCost(def: Pick<CareerCar, 'price'>, own: Pick<OwnedCar, 'engineType'> | null | undefined, id: EnginePartId, level: number): number {
  const base = partUpgradeCost(def, id, level)
  const d = enginePartDiscount(own, enginePart(id).stat)
  if (!d) return base
  return Math.max(100, Math.round(base * (1 - d) / 10) * 10)
}

/** Condition of a part (0..100) from the damage the car carries in the zones that feed it. */
export function partCondition(z: Zones, id: EnginePartId): number {
  const w = enginePart(id).zones
  let loss = 0
  for (const [k, f] of Object.entries(w) as [DamageZone, number][]) loss += (z[k] ?? 0) * f
  return r1(clamp(100 - loss, 0, 100))
}
export const partDamagedZones = (z: Zones, id: EnginePartId): DamageZone[] => (Object.keys(enginePart(id).zones) as DamageZone[]).filter((k) => (z[k] ?? 0) >= DAMAGE_NOISE)

// ───────────────────────── gearbox type / paddle-shift conversion

export type GearboxKind = 'h-pattern' | 'sequential' | 'paddle' | 'none' | 'unknown'
export const GEARBOX_LABEL: Record<GearboxKind, string> = { 'h-pattern': 'H-pattern manual (stick shift)', sequential: 'Sequential', paddle: 'Paddle shift', none: 'Direct drive (no gearbox)', unknown: 'Unknown' }
const PADDLE_RE = /\b(paddles?|semi-?auto(matic)?|dct|tct|dsg|pdk|smg|e-?gear|f1[ -]?(gearbox|transmission)|automatic)\b/i
const SEQ_RE = /\b(sequential|dog-?box|sadev|hewland|xtrac)\b/i
const MANUAL_RE = /\b(manual|h-?pattern|h-?shifter|stick ?shift|[56]mt|[56]-speed manual)\b/i
/**
 * What gearbox the car has: the installed AC car's ui_car.json tags / name first, then the career catalogue. Clubman hot hatches,
 * VW Club cars and entry rally cars are H-pattern manuals; karts have no gearbox; GT/touring/formula/endurance cars shift on paddles
 * or a sequential lever.
 */
export function gearboxOf(def: Pick<CareerCar, 'series' | 'name' | 'tier'>, installed?: Pick<InstalledAcCar, 'tags' | 'name'> | null): { kind: GearboxKind; source: string } {
  const tags = (installed?.tags ?? []).map((t) => String(t).toLowerCase())
  if (tags.some((t) => PADDLE_RE.test(t))) return { kind: 'paddle', source: 'AC car tags (ui_car.json)' }
  if (tags.some((t) => SEQ_RE.test(t))) return { kind: 'sequential', source: 'AC car tags (ui_car.json)' }
  if (tags.some((t) => MANUAL_RE.test(t))) return { kind: 'h-pattern', source: 'AC car tags (ui_car.json)' }
  if (PADDLE_RE.test(`${installed?.name ?? ''} ${def.name}`)) return { kind: 'paddle', source: 'car name' }
  if (def.series === 'kart') return { kind: 'none', source: 'karts are direct drive' }
  if (def.series === 'hothatch' || def.series === 'vwclub') return { kind: 'h-pattern', source: 'Clubman road cars keep their road H-pattern gearbox' }
  if (isRallySeries(def.series)) return def.tier <= 2 ? { kind: 'h-pattern', source: 'entry rally cars keep the H-pattern box' } : { kind: 'sequential', source: 'top rally cars run a sequential box' }
  return { kind: 'paddle', source: 'race cars in this class shift on paddles' }
}
/** Only cars that offer nothing but a stick shift can be converted. */
export const paddleEligible = (kind: GearboxKind) => kind === 'h-pattern'
export function paddleConversionCost(def: Pick<CareerCar, 'price'>): number { return Math.max(900, Math.round((def.price * 0.12) / 10) * 10) }
/** Shift times (ms): a good human H-pattern shift vs an actuated paddle shift (automated-manual conversion). */
export const SHIFT_MS = { 'h-pattern': 420, paddle: 140 } as const
export const PADDLE_ACCEL_GAIN = 3

export function convertToPaddle(st: CareerState, uid: string, def: CareerCar, kind: GearboxKind, at = new Date().toISOString()): CareerState {
  const locked = parcFermeBlock(st, 'upgrade')
  if (locked) fail(locked)
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  if (own.paddleShiftConverted) fail('This car already has the paddle-shift conversion.')
  if (!paddleEligible(kind)) fail('Only cars with nothing but a stick shift can be converted; this car already shifts on paddles or has no gearbox.')
  const cost = paddleConversionCost(def)
  if (st.credits < cost) fail(`The paddle-shift conversion costs ${fmtCr(cost)} and you have ${fmtCr(st.credits)}.`)
  let s = tx(st, -cost, 'upgrade', `${def.name}: paddle-shift conversion (actuated clutch + steering-wheel paddles)`, `paddle:${uid}`, at)
  s = { ...s, cars: s.cars.map((c) => (c.uid === uid ? { ...c, paddleShiftConverted: true, spent: c.spent + cost } : c)) }
  return news(s, 'purchase', `${def.name} converted to paddle shift: shifts drop from about ${SHIFT_MS['h-pattern']} ms to ${SHIFT_MS.paddle} ms. In Assetto Corsa use your wheel paddles (Gear up / Gear down) with Auto clutch on.`, undefined, at)
}

// ───────────────────────── upgrades & repairs

export function upgradeEnginePart(st: CareerState, uid: string, def: CareerCar, id: EnginePartId, at = new Date().toISOString()): CareerState {
  const locked = parcFermeBlock(st, 'upgrade')
  if (locked) fail(locked)
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  const lvl = partLevel(own, id)
  const p = enginePart(id)
  if (lvl >= PART_MAX_LEVEL) fail(`${p.short} is already at the top level.`)
  const next = lvl + 1
  if (!partLevelAllowed(own.stage, next)) fail(`Level ${next} parts need the car at ${next === 2 ? 'Stage 1' : 'Stage 2'} or higher first.`)
  if (partCondition(damageOf(own), id) < 60) fail(`Repair the ${p.short.toLowerCase()} first: it is below 60% condition.`)
  const list = partUpgradeCost(def, id, next)
  const cost = discountedPartCost(def, own, id, next)
  if (st.credits < cost) fail(`${p.tiers[next]} costs ${fmtCr(cost)} and you have ${fmtCr(st.credits)}.`)
  const deal = list > cost ? ` (${Math.round((1 - cost / list) * 100)}% engine discount)` : ''
  let s = tx(st, -cost, 'upgrade', `${def.name}: ${p.short} L${next} (${p.tiers[next]})${deal}`, `part:${uid}:${id}:${next}`, at)
  // v1.5.43: the new level starts uncalibrated (practice laps, race laps or a dyno session calibrate it)
  s = { ...s, cars: s.cars.map((c) => (c.uid === uid ? { ...c, parts: { ...(c.parts ?? {}), [id]: next }, calibration: { ...(c.calibration ?? {}), [id]: 0 }, spent: c.spent + cost } : c)) }
  return news(s, 'purchase', `${def.name}: ${p.tiers[next]} fitted (${PERF_STAT_LABEL[p.stat]} +${p.gainPerLevel} once calibrated: clean practice laps bring it to 100%).`, undefined, at)
}

/** Repair the damage feeding one engine part: the zones it shares go back to 0% (damage.ts quote: repair cap + sponsor cover). */
export function partRepairQuote(st: CareerState, own: OwnedCar, def: Pick<CareerCar, 'price'>, id: EnginePartId) {
  return repairQuote(st, own, def, partDamagedZones(damageOf(own), id))
}
export function repairEnginePart(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, id: EnginePartId, at = new Date().toISOString()): CareerState {
  const own = st.cars.find((c) => c.uid === uid) ?? fail('Car not found.')
  const zones = partDamagedZones(damageOf(own), id)
  if (!zones.length) fail(`The ${enginePart(id).short.toLowerCase()} is undamaged.`)
  return repairCar(st, uid, def, zones, at)
}

// ───────────────────────── stats

export interface CarStats { acceleration: number; topSpeed: number; handling: number }
export interface StatBreakdown { base: CarStats; stage: CarStats; parts: CarStats; engine: CarStats; paddle: CarStats; damage: CarStats; total: CarStats; shiftMs: number | null; reliefPct: number }
const ZERO = (): CarStats => ({ acceleration: 0, topSpeed: 0, handling: 0 })
export const PERF_STATS: PerfStat[] = ['acceleration', 'topSpeed', 'handling']

/** Baseline 0..100 ratings from the car's real specs (ui_car.json) when known, else from its tier. */
export function baseStats(def: Pick<CareerCar, 'tier' | 'specs' | 'drivetrain'>): CarStats {
  const s = def.specs
  const tierBase = 34 + (def.tier - 1) * 14
  if (!s) return { acceleration: tierBase, topSpeed: tierBase, handling: tierBase + 4 }
  const accel = s.accel0to100 ? clamp(100 - (s.accel0to100 - 2.5) * 9, 10, 95) : clamp(100 - (s.kgPerBhp - 1.5) * 7, 10, 95)
  const top = s.topSpeedKmh ? clamp((s.topSpeedKmh - 140) * 0.42, 10, 95) : clamp(20 + s.bhp / 8, 10, 95)
  const handling = clamp(80 - (s.weightKg - 900) / 22 + (def.drivetrain === 'AWD' ? 4 : def.drivetrain === 'RWD' ? 2 : 0) + (def.tier - 1) * 6, 10, 95)
  return { acceleration: Math.round(accel), topSpeed: Math.round(top), handling: Math.round(handling) }
}
const STAGE_GAIN: Record<Stage, CarStats> = { street: ZERO(), stage1: { acceleration: 3, topSpeed: 2, handling: 1 }, stage2: { acceleration: 6, topSpeed: 4, handling: 2 }, race: { acceleration: 9, topSpeed: 6, handling: 4 } }

export function partsGains(own: Pick<OwnedCar, 'parts' | 'calibration'>): CarStats {
  const g = ZERO()
  // v1.5.43: calibration-weighted (a raw new level gives half its gain); legacy saves are fully calibrated
  for (const p of ENGINE_PARTS) g[p.stat] += effectiveLevel(own, p.id) * p.gainPerLevel
  for (const k of PERF_STATS) g[k] = r1(g[k])
  return g
}
/** Player-only RESTRICTOR relief (%) from the power parts, capped at PARTS_RELIEF_CAP and at what the stage leaves to take off. */
export function partsReliefPct(own: Pick<OwnedCar, 'parts' | 'calibration'> | null | undefined, stageRestrictorPct: number): number {
  if (!own) return 0
  const raw = ENGINE_PARTS.reduce((a, p) => a + effectiveLevel(own, p.id) * p.reliefPerLevel, 0)
  return Math.max(0, Math.min(PARTS_RELIEF_CAP, Math.floor(raw), Math.max(0, Math.round(stageRestrictorPct))))
}

export function carStats(own: OwnedCar, def: Pick<CareerCar, 'tier' | 'specs' | 'drivetrain'>, o: { gearbox?: GearboxKind; stageRestrictorPct?: number } = {}): StatBreakdown {
  const base = baseStats(def)
  const stage = STAGE_GAIN[own.stage] ?? ZERO()
  const parts = partsGains(own)
  const engine = engineStatsOf(own)
  const paddle = own.paddleShiftConverted ? { acceleration: PADDLE_ACCEL_GAIN, topSpeed: 0, handling: 1 } : ZERO()
  const imp = performanceImpact(damageOf(own))
  const damage = { acceleration: -Math.round(imp.topSpeedPct * 1.5 + imp.coolingPct / 12), topSpeed: -Math.round(imp.topSpeedPct * 3), handling: -Math.round(imp.corneringGripPct * 2.5 + imp.pullDeg * 2) }
  const total = ZERO()
  for (const k of PERF_STATS) total[k] = clamp(Math.round(base[k] + stage[k] + parts[k] + engine[k] + paddle[k] + damage[k]), 0, 100)
  const kind = o.gearbox ?? 'unknown'
  const shiftMs = kind === 'none' ? null : own.paddleShiftConverted || kind === 'paddle' || kind === 'sequential' ? SHIFT_MS.paddle : kind === 'h-pattern' ? SHIFT_MS['h-pattern'] : null
  return { base, stage, parts, engine, paddle, damage, total, shiftMs, reliefPct: partsReliefPct(own, o.stageRestrictorPct ?? 12) }
}

/**
 * v1.5.9 Garage green preview (request: "show a preview in green in the stat bars of what each upgrade does"): what the NEXT level of a
 * part (or the paddle-shift conversion) would add to each Performance stat, using the real carStats math (so the 0..100 clamp, stage,
 * damage and paddle gains are all respected). Null when there is nothing to preview: no part, part already at the top level, or the
 * paddle conversion already fitted / not possible on this gearbox.
 */
export function upgradePreview(own: OwnedCar, def: Pick<CareerCar, 'tier' | 'specs' | 'drivetrain'>, target: EnginePartId | 'paddle' | null | undefined, o: { gearbox?: GearboxKind; stageRestrictorPct?: number } = {}): { next: StatBreakdown; delta: Record<PerfStat, number>; level: number | null } | null {
  if (!target) return null
  let after: OwnedCar
  let level: number | null = null
  if (target === 'paddle') {
    if (own.paddleShiftConverted || !paddleEligible(o.gearbox ?? 'unknown')) return null
    after = { ...own, paddleShiftConverted: true }
  } else {
    const lvl = partLevel(own, target)
    if (lvl >= PART_MAX_LEVEL) return null
    level = lvl + 1
    after = { ...own, parts: { ...(own.parts ?? {}), [target]: level } }
  }
  const now = carStats(own, def, o)
  const next = carStats(after, def, o)
  const delta = ZERO()
  for (const k of PERF_STATS) delta[k] = Math.max(0, next.total[k] - now.total[k])
  return { next, delta, level }
}

/** Briefing / launch notes for the parts and gearbox. Honest about what race.ini can and can't change. */
export function enginePartsNotes(own: OwnedCar | null | undefined, stageRestrictorPct: number): string[] {
  if (!own) return []
  const out: string[] = []
  const relief = partsReliefPct(own, stageRestrictorPct)
  const lv = ENGINE_PARTS.filter((p) => partLevel(own, p.id) > 0)
  if (lv.length) out.push(`Engine parts: ${lv.map((p) => `${p.short} L${partLevel(own, p.id)}`).join(', ')}.${relief ? ` Power parts take ${relief}% off your car's RESTRICTOR (player only; the AI field keeps the stage spec).` : stageRestrictorPct <= 0 && lv.some((p) => p.reliefPerLevel) ? ' Stage 3 already runs the full stock engine, so the power parts count in your career ratings only.' : ''} Handling parts count in your career ratings and setup advice: Assetto Corsa can't change a packed car's suspension from race.ini.`)
  if (own.paddleShiftConverted) out.push('Paddle-shift conversion fitted: shift with your wheel paddles (AC controls: Gear up / Gear down) and keep Auto clutch on in AC\'s assists. AC lets any car shift sequentially on paddles; the car\'s packed drivetrain.ini only decides whether an H-shifter is allowed.')
  return out
}
