// v1.5.4 persistent car damage (request: "Record the damage to the car after each session … if not repaired damage persists
// through sessions. Damage breakdown must reflect real world issues related to where damage is present on the car.")
//
// Source: Assetto Corsa's shared memory physics page, carDamage[5] (SPageFilePhysics, offset 224: front, rear, left,
// right, centre), read by the telemetry adapter on every frame. AC keeps the value for the session (it only drops on a
// pit repair or a restart), so the session's damage is the peak seen per zone. AC publishes a raw amount per zone, not a
// percentage; Apex maps DAMAGE_FULL_SCALE raw units to 100% of a zone (a heavy wall hit) and clamps there.
//
// Career persistence: each session's damage is added to the owned car (OwnedCar.damage), capped at 100% per zone, and
// stays until it is repaired in the Garage for Apex Credits. Unrepaired damage costs performance on the next launch: the
// player's car gets a power restrictor sized from the damage (aero drag, misalignment, cooling), written to race.ini.
import { GARAGE_REPAIR_DISCOUNT } from './garageCapacity'
import type { CareerCar } from './catalog'
import { fmtCr, SPONSORS, licenceById, LOWEST_RACE_WIN, REPAIR_COST_CAP } from './catalog'
import { CareerError, mapRound, news, tx, type CareerState, type OwnedCar } from './engine'

export type DamageZone = 'front' | 'rear' | 'left' | 'right' | 'centre'
export const DAMAGE_ZONES: readonly DamageZone[] = ['front', 'rear', 'left', 'right', 'centre']
export const ZONE_LABEL: Record<DamageZone, string> = { front: 'Front', rear: 'Rear', left: 'Left side', right: 'Right side', centre: 'Floor / centre' }
/** Raw AC carDamage units treated as a fully damaged zone. */
export const DAMAGE_FULL_SCALE = 100
/** Below this (%) a zone counts as undamaged (paint scuffs). */
export const DAMAGE_NOISE = 0.5

export type Zones = Record<DamageZone, number>
export interface DamageLogEntry { at: string; label: string; added: Zones }
export interface CarDamage { zones: Zones; updatedAt: string; sessions: number; log: DamageLogEntry[] }

export const emptyZones = (): Zones => ({ front: 0, rear: 0, left: 0, right: 0, centre: 0 })
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const r1 = (v: number) => Math.round(v * 10) / 10

/**
 * AC carDamage[5] → % per zone (0..100). AC publishes a raw amount, not a percentage, and the
 * range differs by build: some sit in 0..1, some in 0..100. A value at or under 1.5 is treated
 * as a fraction of a wrecked zone; anything larger is already on a 0..100 scale. Nothing is
 * invented: 0 from AC stays 0.
 */
export function zonesFromAc(raw: ArrayLike<number> | null | undefined): Zones {
  const z = emptyZones()
  if (!raw) return z
  const vals = DAMAGE_ZONES.map((_, i) => { const v = Number(raw[i]); return Number.isFinite(v) && v > 0 ? v : 0 })
  const peak = Math.max(...vals)
  const scale = peak > 0 && peak <= 1.5 ? 1 : DAMAGE_FULL_SCALE
  DAMAGE_ZONES.forEach((k, i) => { z[k] = vals[i] > 0 ? r1(clamp((vals[i] / scale) * 100, 0, 100)) : 0 })
  return z
}

/** A drop of this much (%) in a zone between frames means AC reset it (return to pits / pit repair / restart), not noise. */
export const DAMAGE_RESET_DROP = 2

/**
 * Damage per zone over a session's frames. AC holds carDamage while the car is on track but zeroes it the moment the
 * player returns to the pits (Esc → Return to pits), takes a pit repair, restarts or leaves the session, so reading it at
 * the end gives [0,0,0,0,0]. v1.5.4 kept the running peak; v1.5.5 also banks each stint's peak when AC resets a zone, so
 * a crash, a return to the pits and a second crash in the same session are both counted (capped at 100% per zone).
 */
export class DamageTracker {
  /** damage banked from earlier stints of this session (AC reset the zone since) */
  banked: Zones = emptyZones()
  /** the current stint's peak */
  peak: Zones = emptyZones()
  private last: Zones = emptyZones()
  frames = 0
  resets = 0
  push(raw: ArrayLike<number> | null | undefined) {
    if (!raw || raw.length < 5) return
    this.frames++
    const z = zonesFromAc(raw)
    let reset = false
    for (const k of DAMAGE_ZONES) {
      if (this.peak[k] >= DAMAGE_NOISE && z[k] < this.last[k] - DAMAGE_RESET_DROP) { this.banked[k] = r1(clamp(this.banked[k] + this.peak[k], 0, 100)); this.peak[k] = 0; reset = true }
      this.peak[k] = Math.max(this.peak[k], z[k])
      this.last[k] = z[k]
    }
    if (reset) this.resets++
  }
  reset() { this.banked = emptyZones(); this.peak = emptyZones(); this.last = emptyZones(); this.frames = 0; this.resets = 0 }
  /** null when no frame carried damage data (no AC telemetry this session) */
  result(): Zones | null {
    if (!this.frames) return null
    const z = emptyZones()
    for (const k of DAMAGE_ZONES) z[k] = r1(clamp(this.banked[k] + this.peak[k], 0, 100))
    return z
  }
}

/** v1.5.5: two sources for the same session (main-process tracker, renderer tracker): the larger value per zone. */
export function mergeZones(a: Zones | null | undefined, b: Zones | null | undefined): Zones | null {
  if (!a && !b) return null
  const z = emptyZones()
  for (const k of DAMAGE_ZONES) z[k] = Math.max(a?.[k] ?? 0, b?.[k] ?? 0)
  return z
}

/** One car in the session, player (index 0) or AI. Body is % of a 100 km/h hit. `crashed` is new damage this session, not Garage damage loaded at the start. */
export interface FieldHit { index: number; model: string; name: string; front: number; rear: number; left: number; right: number; crashed: boolean }

/**
 * Practice, qualifying and race all keep the player's damage (including a DNF or an early quit) and the AI cars' crashes.
 * A fixture records nothing. Player damage is added to the owned car; AI crashes are stored on the round so a wrecked
 * rival's lap is not treated as their pace.
 */
export function recordSessionHits(st: CareerState, o: { roundId: string; carUid: string; key: string; label: string; player?: Zones | null; field?: FieldHit[] | null; fixture?: boolean; at?: string }): CareerState {
  if (o.fixture) return st
  const at = o.at ?? new Date().toISOString()
  let s = st
  if (o.player && hasDamage(o.player)) {
    s = recordCarDamage(s, o.carUid, o.player, o.label, at)
    const zones = o.player
    s = mapRound(s, o.roundId, (r) => ({ ...r, sessionDamage: [...(r.sessionDamage ?? []).filter((x) => x.key !== o.key), { key: o.key, zones }] }))
  }
  const field = (o.field ?? []).filter((h) => h && h.index !== 0 && (h.crashed || h.front + h.rear + h.left + h.right >= DAMAGE_NOISE))
  if (field.length) s = mapRound(s, o.roundId, (r) => ({ ...r, fieldDamage: field }))
  return s
}

export const totalDamage = (z: Zones) => DAMAGE_ZONES.reduce((a, k) => a + z[k], 0)
export const hasDamage = (z: Zones | null | undefined) => !!z && DAMAGE_ZONES.some((k) => z[k] >= DAMAGE_NOISE)
export const damageOf = (car: Pick<OwnedCar, 'damage'> | undefined | null): Zones => ({ ...emptyZones(), ...(car?.damage?.zones ?? {}) })

/** Add a session's damage to what the car already carries (per zone, capped at 100%). */
export function accumulate(prev: Zones, add: Zones): Zones {
  const z = emptyZones()
  for (const k of DAMAGE_ZONES) z[k] = r1(clamp((prev[k] ?? 0) + (add[k] >= DAMAGE_NOISE ? add[k] : 0), 0, 100))
  return z
}

/** Record a session's damage on an owned car. No damage data = no change. */
export function recordCarDamage(st: CareerState, carUid: string, session: Zones | null | undefined, label: string, at = new Date().toISOString()): CareerState {
  if (!session || !hasDamage(session)) return st
  const car = st.cars.find((c) => c.uid === carUid)
  if (!car) return st
  const prev = car.damage ?? { zones: emptyZones(), updatedAt: at, sessions: 0, log: [] }
  const added = emptyZones()
  for (const k of DAMAGE_ZONES) added[k] = session[k] >= DAMAGE_NOISE ? r1(session[k]) : 0
  const zones = accumulate(prev.zones, added)
  const damage: CarDamage = { zones, updatedAt: at, sessions: prev.sessions + 1, log: [{ at, label, added }, ...prev.log].slice(0, 30) }
  const s = { ...st, cars: st.cars.map((c) => (c.uid === carUid ? { ...c, damage } : c)) }
  const worst = DAMAGE_ZONES.filter((k) => added[k] >= DAMAGE_NOISE).sort((a, b) => added[b] - added[a])
  return news(s, 'info', `Damage recorded after ${label}: ${worst.map((k) => `${ZONE_LABEL[k].toLowerCase()} +${Math.round(added[k])}%`).join(', ')}. Repair it in the Garage or it carries into the next session.`, undefined, at)
}

// ───────────────────────── real-world diagnosis

export type Severity = 'none' | 'light' | 'moderate' | 'heavy' | 'critical'
export const severityOf = (pct: number): Severity => (pct < DAMAGE_NOISE ? 'none' : pct < 15 ? 'light' : pct < 40 ? 'moderate' : pct < 75 ? 'heavy' : 'critical')
export const SEVERITY_COLOUR: Record<Severity, string> = { none: '#35f29a', light: '#facc15', moderate: '#ffb020', heavy: '#ff6f3c', critical: '#ff2d55' }
export const SEVERITY_LABEL: Record<Severity, string> = { none: 'OK', light: 'Light', moderate: 'Moderate', heavy: 'Heavy', critical: 'Critical' }

export interface Fault { zone: DamageZone; part: string; issue: string; effect: string; severity: Severity }

/** The components a hit in each zone actually damages on a road / club race car, from the outside in. */
const PARTS: Record<DamageZone, { from: number; part: string; issue: string; effect: string }[]> = {
  front: [
    { from: 0, part: 'Front bumper & splitter', issue: 'Splitter edge cracked, bumper scuffed and pushed in', effect: 'Front downforce down: more understeer in fast corners' },
    { from: 15, part: 'Radiator & intercooler', issue: 'Core fins crushed, airflow through the nose partly blocked', effect: 'Cooling efficiency down: water and oil temperatures climb on long runs' },
    { from: 15, part: 'Track rods (steering)', issue: 'Toe knocked out of alignment', effect: 'Car pulls under braking and the front tyres scrub and overheat' },
    { from: 40, part: 'Steering rack & front crash structure', issue: 'Rack mounting bent, crash beam deformed', effect: 'Vague, off-centre steering; braking stability reduced' },
    { from: 40, part: 'Headlights & front sensors', issue: 'Headlight units broken', effect: 'No lights for dusk or night sessions' },
    { from: 75, part: 'Front subframe & engine mounts', issue: 'Subframe displaced, engine mounts torn', effect: 'High risk of a cooling or drivetrain failure in the next session' }
  ],
  rear: [
    { from: 0, part: 'Rear bumper & valance', issue: 'Valance cracked, bumper pushed in', effect: 'Small drag increase' },
    { from: 15, part: 'Diffuser & rear wing mounts', issue: 'Diffuser strakes broken, wing mount loose', effect: 'Rear downforce down: the rear steps out on turn-in and under braking' },
    { from: 15, part: 'Exhaust system', issue: 'Tailpipe and rear silencer crushed', effect: 'Back-pressure up: a little top-end power lost' },
    { from: 40, part: 'Rear toe links & camber', issue: 'Rear toe / camber bent', effect: 'Snap oversteer on the brakes, uneven rear tyre wear' },
    { from: 75, part: 'Rear subframe & hubs', issue: 'Hub carrier and subframe bent', effect: 'Rear end unstable at speed; wheel-bearing failure risk' }
  ],
  left: [
    { from: 0, part: 'Left doors & sill', issue: 'Panels dented, mirror cracked', effect: 'Small aero drag increase' },
    { from: 15, part: 'Left wheel alignment', issue: 'Camber and toe out on the left side', effect: 'Car pulls left; left tyres wear and overheat faster' },
    { from: 40, part: 'Left wishbones & track rod', issue: 'Lower wishbone / track rod bent', effect: 'Grip lost in right-hand corners (loaded left side), braking pulls left' },
    { from: 75, part: 'Left damper, hub & wheel bearing', issue: 'Damper bent, wheel bearing damaged', effect: 'Wheel can fail under load; car unsafe at full race pace' }
  ],
  right: [
    { from: 0, part: 'Right doors & sill', issue: 'Panels dented, mirror cracked', effect: 'Small aero drag increase' },
    { from: 15, part: 'Right wheel alignment', issue: 'Camber and toe out on the right side', effect: 'Car pulls right; right tyres wear and overheat faster' },
    { from: 40, part: 'Right wishbones & track rod', issue: 'Lower wishbone / track rod bent', effect: 'Grip lost in left-hand corners (loaded right side), braking pulls right' },
    { from: 75, part: 'Right damper, hub & wheel bearing', issue: 'Damper bent, wheel bearing damaged', effect: 'Wheel can fail under load; car unsafe at full race pace' }
  ],
  centre: [
    { from: 0, part: 'Undertray & floor', issue: 'Floor scraped, undertray fixings torn', effect: 'Underbody airflow disturbed: a little less grip and more drag' },
    { from: 15, part: 'Sump guard & floor pan', issue: 'Floor pan dented, sump guard bent', effect: 'Ride height changed: car bottoms out over kerbs and crests' },
    { from: 40, part: 'Chassis rails & roll-cage mounts', issue: 'Chassis twisted, cage mount points stressed', effect: 'Torsional stiffness down: weight transfer slow and unpredictable, set-up no longer balanced' },
    { from: 75, part: 'Fuel & brake lines', issue: 'Lines along the floor crushed', effect: 'Fuel starvation or brake fluid loss risk' }
  ]
}

export function faultsFor(z: Zones): Fault[] {
  const out: Fault[] = []
  for (const k of DAMAGE_ZONES) {
    const pct = z[k] ?? 0
    if (pct < DAMAGE_NOISE) continue
    for (const p of PARTS[k]) if (pct >= p.from) out.push({ zone: k, part: p.part, issue: p.issue, effect: p.effect, severity: severityOf(Math.max(pct, p.from)) })
  }
  return out
}

export interface PerformanceImpact { topSpeedPct: number; corneringGripPct: number; brakingStabilityPct: number; coolingPct: number; pullSide: 'left' | 'right' | null; pullDeg: number; reliabilityRiskPct: number; conditionPct: number }

/** Performance cost of the damage the car carries (percent lost vs a healthy car). Engineering estimates, monotonic in damage. */
export function performanceImpact(z: Zones): PerformanceImpact {
  const f = z.front / 100, r = z.rear / 100, l = z.left / 100, rt = z.right / 100, c = z.centre / 100
  const topSpeedPct = r1(3.0 * f + 2.0 * r + 1.2 * (l + rt) + 1.5 * c)
  const corneringGripPct = r1(4.0 * Math.max(l, rt) + 2.5 * f + 2.5 * r + 3.0 * c)
  const brakingStabilityPct = r1(3.5 * f + 4.0 * r + 2.0 * (l + rt) + 1.5 * c)
  const coolingPct = r1(clamp(f * 60, 0, 60))
  const side = l - rt
  const pullSide = Math.abs(side) < 0.05 ? null : side > 0 ? 'left' : 'right'
  const pullDeg = r1(Math.abs(side) * 1.5)
  const reliabilityRiskPct = r1(clamp(100 * (1 - (1 - 0.35 * f * f) * (1 - 0.25 * r * r) * (1 - 0.3 * l * l) * (1 - 0.3 * rt * rt) * (1 - 0.4 * c * c)), 0, 100))
  const weights: Zones = { front: 0.27, rear: 0.2, left: 0.17, right: 0.17, centre: 0.19 }
  const conditionPct = r1(clamp(100 - DAMAGE_ZONES.reduce((a, k) => a + z[k] * weights[k], 0), 0, 100))
  return { topSpeedPct, corneringGripPct, brakingStabilityPct, coolingPct, pullSide, pullDeg, reliabilityRiskPct, conditionPct }
}

export interface DamageReport { zones: { zone: DamageZone; label: string; pct: number; severity: Severity }[]; faults: Fault[]; impact: PerformanceImpact; damaged: boolean; summary: string }
export function damageReport(z: Zones): DamageReport {
  const zones = DAMAGE_ZONES.map((k) => ({ zone: k, label: ZONE_LABEL[k], pct: r1(z[k] ?? 0), severity: severityOf(z[k] ?? 0) }))
  const faults = faultsFor(z)
  const impact = performanceImpact(z)
  const damaged = hasDamage(z)
  const worst = [...zones].sort((a, b) => b.pct - a.pct)[0]
  const summary = !damaged ? 'No damage: the car is in full race condition.' : `Condition ${impact.conditionPct}%. Worst: ${worst.label.toLowerCase()} (${SEVERITY_LABEL[worst.severity].toLowerCase()}, ${Math.round(worst.pct)}%). ${faults.length} fault${faults.length === 1 ? '' : 's'} found.`
  return { zones, faults, impact, damaged, summary }
}

// ───────────────────────── repair

/** Share of the car's price to rebuild a zone from 100% damaged (parts + labour). */
export const ZONE_REPAIR_RATE: Zones = { front: 0.06, rear: 0.05, left: 0.04, right: 0.04, centre: 0.07 }
/** Minimum labour charge for any damaged zone. */
export const REPAIR_MIN_ZONE = 60

/** Re-exported for the Garage and tests: the smallest race-win prize in the career and the cap on any repair bill (catalog.ts). */
export { LOWEST_RACE_WIN, REPAIR_COST_CAP }
/**
 * v1.5.6: gross repair cost per zone (credits, before discounts and sponsor cover) for the damage the car carries. Uncapped each
 * damaged zone costs max(REPAIR_MIN_ZONE, price × rate × damage); when the whole car would cost more than REPAIR_COST_CAP, every
 * zone is scaled down by the same factor (rounded down) so the total stays at or under the cap, i.e. always below a race win.
 */
export function zoneRepairCosts(z: Zones, price: number): Zones {
  const raw = emptyZones()
  for (const k of DAMAGE_ZONES) raw[k] = z[k] >= DAMAGE_NOISE ? Math.max(REPAIR_MIN_ZONE, Math.round(price * ZONE_REPAIR_RATE[k] * (Math.min(100, z[k]) / 100))) : 0
  const sum = DAMAGE_ZONES.reduce((a, k) => a + raw[k], 0)
  if (sum <= REPAIR_COST_CAP) return raw
  const f = REPAIR_COST_CAP / sum
  const out = emptyZones()
  for (const k of DAMAGE_ZONES) out[k] = raw[k] ? Math.max(1, Math.floor(raw[k] * f)) : 0
  // the 1-credit floor on tiny zones can't push the total over the cap: take any excess off the dearest zone
  const over = DAMAGE_ZONES.reduce((a, k) => a + out[k], 0) - REPAIR_COST_CAP
  if (over > 0) { const top = DAMAGE_ZONES.reduce((a, k) => (out[k] > out[a] ? k : a), DAMAGE_ZONES[0]); out[top] -= over }
  return out
}

// ───────────────────────── v1.5.4 sponsor repair cover: sponsors pay 50% of every repair bill at checkout, the player
// pays the rest; the share rises towards 100% as sponsor opportunities get better (more / premium sponsors, team, licence).

/** Sponsor share of every repair bill: 50% baseline, rising to 100% with better sponsor deals. */
export const SPONSOR_COVER_BASE = 50
export const SPONSOR_COVER_STEPS = { perSponsor: 10, premiumSponsor: 10, teamContract: 10, topLicence: 10 } as const
export interface SponsorCover { pct: number; reasons: string[]; sponsors: string[] }
export function sponsorRepairCover(st: Pick<CareerState, 'sponsors' | 'team' | 'licences'>): SponsorCover {
  const reasons = [`Baseline sponsor repair support ${SPONSOR_COVER_BASE}%`]
  const active = (st.sponsors ?? []).map((s) => SPONSORS.find((d) => d.id === s.id)).filter((d): d is NonNullable<typeof d> => !!d)
  let pct = SPONSOR_COVER_BASE
  const n = Math.min(5, active.length)
  if (n) { pct += n * SPONSOR_COVER_STEPS.perSponsor; reasons.push(`${n} active sponsor${n > 1 ? 's' : ''} +${n * SPONSOR_COVER_STEPS.perSponsor}%`) }
  if (active.some((d) => d.minLicenceGrade >= 2)) { pct += SPONSOR_COVER_STEPS.premiumSponsor; reasons.push(`Premium sponsor deal +${SPONSOR_COVER_STEPS.premiumSponsor}%`) }
  if (st.team) { pct += SPONSOR_COVER_STEPS.teamContract; reasons.push(`Team contract +${SPONSOR_COVER_STEPS.teamContract}%`) }
  const grade = Math.max(0, ...(st.licences ?? []).map((id) => licenceById(id)?.grade ?? 0))
  if (grade >= 3) { pct += SPONSOR_COVER_STEPS.topLicence; reasons.push(`Licence grade ${grade} (top sponsor tier) +${SPONSOR_COVER_STEPS.topLicence}%`) }
  return { pct: Math.min(100, pct), reasons, sponsors: active.map((d) => d.name) }
}

export interface RepairQuote { items: { zone: DamageZone; label: string; pct: number; cost: number }[]; total: number; discount: number; discountLabel: string | null; /** v1.5.4 sponsor cover at checkout */ sponsorPct: number; sponsorCovered: number; net: number; sponsorReasons: string[]; sponsors: string[] }
export function repairQuote(st: Pick<CareerState, 'garage' | 'staff'> & Partial<Pick<CareerState, 'sponsors' | 'team' | 'licences'>>, car: Pick<OwnedCar, 'damage'>, def: Pick<CareerCar, 'price'>, zones: readonly DamageZone[] = DAMAGE_ZONES): RepairQuote {
  const z = damageOf(car)
  const parts = st.garage?.facilities.includes('partsstore'), mech = st.staff.includes('mechanic')
  // v1.5.34: a bigger garage tier takes a further cut (GARAGE_REPAIR_DISCOUNT: unit 5%, workshop 10%, compound 15%)
  const tierCut = st.garage ? GARAGE_REPAIR_DISCOUNT[st.garage.tier] ?? 0 : 0
  const red = (parts ? 0.8 : 1) * (mech ? 0.85 : 1) * (1 - tierCut)
  // v1.5.6 repair cap: the gross bill for the whole car never reaches REPAIR_COST_CAP (below the lowest race win); every zone is
  // scaled by the same factor so a zone-by-zone repair can never add up to more than the full repair
  const gross = zoneRepairCosts(z, def.price)
  const items = zones.filter((k) => z[k] >= DAMAGE_NOISE).map((k) => ({ zone: k, label: ZONE_LABEL[k], pct: z[k], cost: Math.max(1, Math.floor(gross[k] * red)) }))
  const full = zones.filter((k) => z[k] >= DAMAGE_NOISE).reduce((a, k) => a + gross[k], 0)
  const total = items.reduce((a, i) => a + i.cost, 0)
  const cover = sponsorRepairCover({ sponsors: st.sponsors ?? [], team: st.team ?? null, licences: st.licences ?? [] })
  const sponsorCovered = Math.round((total * cover.pct) / 100)
  return { items, total, discount: Math.max(0, full - total), discountLabel: parts || mech || tierCut ? [tierCut && `garage tier −${Math.round(tierCut * 100)}%`, parts && 'parts store −20%', mech && 'mechanic −15%'].filter(Boolean).join(', ') : null, sponsorPct: cover.pct, sponsorCovered, net: total - sponsorCovered, sponsorReasons: cover.reasons, sponsors: cover.sponsors }
}

/** Repair some zones (or all) for Apex Credits: the cost is deducted and those zones go back to 0%. */
export function repairCar(st: CareerState, uid: string, def: Pick<CareerCar, 'price' | 'name'>, zones: readonly DamageZone[] = DAMAGE_ZONES, at = new Date().toISOString()): CareerState {
  const car = st.cars.find((c) => c.uid === uid)
  if (!car) throw new CareerError('Car not found.')
  const q = repairQuote(st, car, def, zones)
  if (!q.items.length) throw new CareerError('Nothing to repair: that part of the car is undamaged.')
  if (st.credits < q.net) throw new CareerError(`Repairs cost you ${fmtCr(q.net)} after sponsor cover and you have ${fmtCr(st.credits)}.`)
  const full = DAMAGE_ZONES.every((k) => zones.includes(k) || damageOf(car)[k] < DAMAGE_NOISE)
  // sponsor share first (credited), then the full bill: the ledger shows gross, sponsor cover and what the player paid
  let s = q.sponsorCovered > 0 ? tx(st, q.sponsorCovered, 'sponsor', `Sponsor repair cover ${q.sponsorPct}% (${q.sponsors.length ? q.sponsors.join(' & ') : 'sponsor support'}): ${def.name}`, `repair-cover:${uid}`, at) : st
  s = tx(s, -q.total, 'repair', `${def.name}: ${full ? 'full repair' : 'repair'} (${q.items.map((i) => `${i.label.toLowerCase()} ${Math.round(i.pct)}%`).join(', ')})`, uid, at)
  const fixed = damageOf(car)
  for (const i of q.items) fixed[i.zone] = 0
  s = { ...s, cars: s.cars.map((c) => (c.uid === uid ? { ...c, damage: { zones: fixed, updatedAt: at, sessions: c.damage?.sessions ?? 0, log: c.damage?.log ?? [] } } : c)) }
  return news(s, 'purchase', `${def.name} repaired (${q.items.map((i) => i.label.toLowerCase()).join(', ')}) for ${fmtCr(q.net)} (bill ${fmtCr(q.total)}, sponsors covered ${q.sponsorPct}%: ${fmtCr(q.sponsorCovered)}).${hasDamage(fixed) ? '' : ' Back to full race condition.'}`, undefined, at)
}

/** Unrepaired damage on the next launch: a power restrictor (%) for the player's car, from drag, misalignment and cooling losses. 0..8. */
export function damageRestrictor(z: Zones): number {
  if (!hasDamage(z)) return 0
  const i = performanceImpact(z)
  return clamp(Math.round(i.topSpeedPct * 1.2 + i.coolingPct / 20 + i.pullDeg), 0, 8)
}

export interface MechanicFinding { zone: DamageZone; title: string; body: string; cost: number; severity: Severity }
export interface MechanicReport { headline: string; findings: MechanicFinding[]; carry: string; total: number }

/**
 * A full mechanic's report from the damage the car still carries. Written as one coherent note per
 * damaged area, with the real percentages and the repair cost. It is derived from the persisted
 * damage, so it stays word for word until that area is repaired.
 */
export function mechanicReport(z: Zones, quote: { items: { zone: DamageZone; label: string; cost: number; pct: number }[]; net: number }): MechanicReport {
  const impact = performanceImpact(z)
  const findings: MechanicFinding[] = []
  for (const k of DAMAGE_ZONES) {
    const pct = z[k] ?? 0
    if (pct < DAMAGE_NOISE) continue
    const faults = PARTS[k].filter((p) => pct >= p.from)
    const sev = severityOf(pct)
    const item = quote.items.find((i) => i.zone === k)
    const cost = item?.cost ?? 0
    const lines = faults.map((f) => `${f.part}: ${f.issue}. ${f.effect}.`)
    const body = `${ZONE_LABEL[k]} is at ${Math.round(pct)}% damage, which I am calling ${SEVERITY_LABEL[sev].toLowerCase()}. ${lines.join(' ')} This is on the car now and it stays on the car until you pay to have it repaired. I will not clear it from the sheet, and it will be on the car at the start of the next session if you leave it.`
    findings.push({ zone: k, title: `${ZONE_LABEL[k]} · ${Math.round(pct)}% · ${fmtCr(cost)}`, body, cost, severity: sev })
  }
  const headline = findings.length
    ? `Condition ${impact.conditionPct}%. ${findings.length} area${findings.length === 1 ? '' : 's'} need work. Top speed down about ${impact.topSpeedPct}%, cornering grip down ${impact.corneringGripPct}%, braking stability down ${impact.brakingStabilityPct}%${impact.pullSide ? `, and the car pulls ${impact.pullSide}` : ''}.`
    : 'Nothing on the sheet. The car is in full race condition.'
  const carry = findings.length
    ? 'Anything you do not repair here is applied to the next race. The same damage, the same loss of pace, until the garage clears it.'
    : ''
  return { headline, findings, carry, total: quote.net }
}
