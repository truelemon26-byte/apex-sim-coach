// v1.5.6 CSP damage persistence (request: "can we turn pit repair off only allowing tyre changes and refuelling?" and "load your
// unrepaired Garage damage straight onto the car at the start of each session until you repair it in Apex").
//
// Apex installs the ApexDamagePersist CSP Lua app (resources/csp-lua/ApexDamagePersist) into <AC>\apps\lua and, before AC starts a
// career session, writes the state file below. The app (LAZY = NONE, runs every frame with its window closed) applies this damage to
// car 0 at session start when ENABLED=1 and CAR_MODEL matches, keeps the Quick Pit repair spinners at their minimum and puts the
// pre-pit damage straight back whenever AC repairs or resets the car. Tyres and fuel are never touched.
//
// Units, from CSP's Lua SDK (extension/internal/lua-sdk/ac_apps/lib.lua, CSP 0.3.2-preview2 build 4305 on Liam's PC):
//   ac.StateCar.damage[0..3]            km/h of collision, front / rear / left / right (a fifth "centre" value is "not really used")
//   ac.StateCar.suspensionDamage[0..3]  0..1, FL / FR / RL / RR
//   ac.StateCar.engineLifeLeft          1000 = new engine, 0 = broken
//   physics.setCarBodyDamage(car, vec4) km/h, physics.setSuspensionDamage(car, wheel, km/h hit speed), physics.setCarEngineLife(car, life)
// Apex's zones are AC's raw shared-memory carDamage (the same km/h values) mapped DAMAGE_FULL_SCALE → 100% (damage.ts), so
// BODY_FULL_KMH = DAMAGE_FULL_SCALE turns a zone % back into the km/h the app sets. Suspension and engine are derived here.
import { DAMAGE_FULL_SCALE, DAMAGE_NOISE, DAMAGE_ZONES, emptyZones, type Zones } from './damage'

export const CSP_DAMAGE_APP_ID = 'ApexDamagePersist'
export const CSP_DAMAGE_STATE_FILE = 'apex_damage.ini'
export const CSP_DAMAGE_SECTION = 'APEX_DAMAGE'
/** CSP build the app needs (Quick Pit spinners API arrived in 0.2.7; physics.* for apps in offline sessions). */
export const CSP_DAMAGE_MIN_BUILD = 2651

export interface CspDamageState {
  enabled: boolean
  pitRepairDisabled: boolean
  carModel: string
  carUid: string
  zones: Zones
  susp: { fl: number; fr: number; rl: number; rr: number }
  engineLife: number
  updatedAt: string
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const r1 = (v: number) => Math.round(v * 10) / 10
const r3 = (v: number) => Math.round(v * 1000) / 1000
const pct = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= DAMAGE_NOISE ? clamp(n, 0, 100) / 100 : 0 }

/**
 * Suspension damage per wheel (0..1) from body damage: each corner takes most of the hit on its end of the car, some from its side
 * and a little from the floor. A fully destroyed corner (100% end + side + floor) is capped at 0.9 so a carried-over car can still drive.
 */
export function derivedSuspension(z: Zones): CspDamageState['susp'] {
  const f = pct(z.front), r = pct(z.rear), l = pct(z.left), rt = pct(z.right), c = pct(z.centre)
  const w = (end: number, side: number) => r3(clamp(0.55 * end + 0.3 * side + 0.15 * c, 0, 0.9))
  return { fl: w(f, l), fr: w(f, rt), rl: w(r, l), rr: w(r, rt) }
}

/** Engine life (1000 new) from body damage: front hits (radiator, intake, mounts) wear it most, the floor (sump) a little. Never below 150. */
export function derivedEngineLife(z: Zones): number {
  const f = pct(z.front), c = pct(z.centre), r = pct(z.rear)
  return Math.round(clamp(1000 * (1 - 0.6 * f ** 1.5 - 0.15 * c - 0.05 * r), 150, 1000))
}

export function cspDamageState(o: { carModel: string; carUid: string; zones: Zones | null | undefined; enabled?: boolean; pitRepairDisabled?: boolean; at?: string }): CspDamageState {
  const zones = emptyZones()
  for (const k of DAMAGE_ZONES) { const v = Number(o.zones?.[k]); zones[k] = Number.isFinite(v) && v >= DAMAGE_NOISE ? r1(clamp(v, 0, 100)) : 0 }
  return { enabled: o.enabled !== false, pitRepairDisabled: o.pitRepairDisabled !== false, carModel: o.carModel.toLowerCase(), carUid: o.carUid, zones, susp: derivedSuspension(zones), engineLife: derivedEngineLife(zones), updatedAt: o.at ?? new Date().toISOString() }
}

/** After a Garage repair: same car, zero damage, new engine. Pit repairs stay disabled. */
export function clearedCspDamageState(prev: CspDamageState, at = new Date().toISOString()): CspDamageState {
  return cspDamageState({ carModel: prev.carModel, carUid: prev.carUid, zones: emptyZones(), enabled: prev.enabled, pitRepairDisabled: prev.pitRepairDisabled, at })
}

export function serialiseCspDamageState(s: CspDamageState): string {
  const line = (k: string, v: string | number) => `${k}=${v}`
  return [
    '; Written by Apex Sim Coach for the ApexDamagePersist CSP app (apps\\lua\\ApexDamagePersist). Rewritten before every career session.',
    '; Zones are % of a fully damaged zone (BODY_FULL_KMH km/h of collision); SUSP_* 0..1; ENGINE_LIFE 1000 = new.',
    `[${CSP_DAMAGE_SECTION}]`,
    line('ENABLED', s.enabled ? 1 : 0),
    line('PIT_REPAIR_DISABLED', s.pitRepairDisabled ? 1 : 0),
    line('CAR_MODEL', s.carModel),
    line('CAR_UID', s.carUid),
    line('FRONT', s.zones.front), line('REAR', s.zones.rear), line('LEFT', s.zones.left), line('RIGHT', s.zones.right), line('CENTRE', s.zones.centre),
    line('BODY_FULL_KMH', DAMAGE_FULL_SCALE),
    line('SUSP_FL', s.susp.fl), line('SUSP_FR', s.susp.fr), line('SUSP_RL', s.susp.rl), line('SUSP_RR', s.susp.rr),
    line('ENGINE_LIFE', s.engineLife),
    line('UPDATED_AT', s.updatedAt),
    ''
  ].join('\r\n')
}

export function parseCspDamageState(ini: string | null | undefined): CspDamageState | null {
  if (!ini) return null
  const kv = new Map<string, string>()
  let inSection = false
  for (const raw of ini.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith(';')) continue
    const sec = /^\[(.+)\]$/.exec(line)
    if (sec) { inSection = sec[1].trim().toUpperCase() === CSP_DAMAGE_SECTION; continue }
    const m = /^([A-Z_]+)\s*=\s*(.*)$/i.exec(line)
    if (inSection && m) kv.set(m[1].toUpperCase(), m[2].trim())
  }
  if (!kv.has('CAR_MODEL')) return null
  const n = (k: string, d: number) => { const v = Number(kv.get(k)); return Number.isFinite(v) ? v : d }
  const zones = emptyZones()
  for (const k of DAMAGE_ZONES) zones[k] = clamp(n(k.toUpperCase(), 0), 0, 100)
  return {
    enabled: n('ENABLED', 0) === 1, pitRepairDisabled: n('PIT_REPAIR_DISABLED', 1) === 1, carModel: (kv.get('CAR_MODEL') ?? '').toLowerCase(), carUid: kv.get('CAR_UID') ?? '', zones,
    susp: { fl: clamp(n('SUSP_FL', 0), 0, 1), fr: clamp(n('SUSP_FR', 0), 0, 1), rl: clamp(n('SUSP_RL', 0), 0, 1), rr: clamp(n('SUSP_RR', 0), 0, 1) },
    engineLife: clamp(n('ENGINE_LIFE', 1000), 0, 1000), updatedAt: kv.get('UPDATED_AT') ?? ''
  }
}

/** Launch kinds that are career sessions with the player's own car (damage carries over, pit repairs are off). */
export const CSP_DAMAGE_KINDS = ['weekend', 'stage', 'cup', 'rival'] as const
export const cspDamageApplies = (kind: string) => (CSP_DAMAGE_KINDS as readonly string[]).includes(kind)
/** Short line for the Garage / Briefing. */
export const CSP_DAMAGE_NOTE = 'Pit repairs are disabled in Assetto Corsa (tyres & fuel only): unrepaired Garage damage is loaded onto your car at the start of every career session until you repair it here.'

/** Written by ApexDamagePersist for every car in Practice, Qualifying and Race. Separate from the player state file so a rewrite of that file cannot drop the field. */
export const CSP_FIELD_DAMAGE_FILE = 'apex_field_damage.ini'

export interface FieldDamageCar { index: number; model: string; name: string; front: number; rear: number; left: number; right: number; crashed: boolean }

/** Parse the field file the Lua app writes. Empty when the file is missing or has no cars. */
export function parseFieldDamage(ini: string | null | undefined): FieldDamageCar[] {
  if (!ini) return []
  const cars = new Map<number, FieldDamageCar>()
  let inField = false
  for (const raw of ini.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith(';')) continue
    const sec = /^\[(.+)\]$/.exec(line)
    if (sec) { inField = sec[1].trim().toUpperCase() === 'FIELD'; continue }
    if (!inField) continue
    const m = /^(\d+)_(INDEX|MODEL|NAME|FRONT|REAR|LEFT|RIGHT|CRASH)\s*=\s*(.*)$/i.exec(line)
    if (!m) continue
    const i = Number(m[1])
    const cur = cars.get(i) ?? { index: i, model: '', name: '', front: 0, rear: 0, left: 0, right: 0, crashed: false }
    const key = m[2].toUpperCase()
    const val = m[3].trim()
    if (key === 'INDEX') cur.index = Number(val) || i
    else if (key === 'MODEL') cur.model = val
    else if (key === 'NAME') cur.name = val
    else if (key === 'FRONT') cur.front = Number(val) || 0
    else if (key === 'REAR') cur.rear = Number(val) || 0
    else if (key === 'LEFT') cur.left = Number(val) || 0
    else if (key === 'RIGHT') cur.right = Number(val) || 0
    else if (key === 'CRASH') cur.crashed = val === '1'
    cars.set(i, cur)
  }
  return [...cars.values()].filter((c) => c.index > 0).sort((a, b) => a.index - b.index)
}
