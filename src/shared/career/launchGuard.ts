// v1.5.34 pre-session damage check (Liam: "if i start a session with a damaged car i'm warned before launching the session the car
// is damaged and would i like to repair"). Every launch of an owned car (race weekend practice / qualifying / race / rally stage,
// Clubman Cup round in Liam's own car, rival challenge, Free Roam) asks this first. A damaged car stops the launch until the player
// picks Repair & Launch, Launch Damaged or Cancel. A clean car launches straight away. Pure: the renderer supplies the prompt.
import type { CareerCar } from './catalog'
import type { CareerState } from './engine'
import { DAMAGE_ZONES, ZONE_LABEL, damageOf, hasDamage, performanceImpact, repairCar, repairQuote, severityOf, type DamageZone, type RepairQuote, type Severity } from './damage'

export type DamageChoice = 'repair' | 'launch' | 'cancel'
export interface DamageLaunchInfo {
  carUid: string
  carName: string
  /** what is being launched, e.g. "Brands Hatch — Race" */
  session: string
  damaged: boolean
  /** overall race condition (100 = perfect) */
  conditionPct: number
  zones: { zone: DamageZone; label: string; pct: number; severity: Severity }[]
  quote: RepairQuote
  /** what the player pays after sponsor cover */
  cost: number
  credits: number
  affordable: boolean
  shortfall: number
}

/** Damage report for the car about to be launched; null when the car is not owned (loan cup car, try-out car). */
export function damageLaunchCheck(st: CareerState, carUid: string | null | undefined, def: Pick<CareerCar, 'price' | 'name'>, session = 'this session'): DamageLaunchInfo | null {
  const own = carUid ? st.cars.find((c) => c.uid === carUid) : undefined
  if (!own) return null
  const z = damageOf(own)
  const damaged = hasDamage(z)
  const quote = repairQuote(st, own, def)
  const cost = Math.max(0, quote.net)
  return {
    carUid: own.uid, carName: def.name, session, damaged,
    conditionPct: Math.round(performanceImpact(z).conditionPct),
    zones: DAMAGE_ZONES.filter((k) => z[k] >= 0.5).map((k) => ({ zone: k, label: ZONE_LABEL[k], pct: Math.round(z[k]), severity: severityOf(z[k]) })),
    quote, cost, credits: Math.round(st.credits), affordable: st.credits >= cost, shortfall: Math.max(0, Math.ceil(cost - st.credits))
  }
}

export interface DamageGateResult { proceed: boolean; choice: DamageChoice | null; state: CareerState; message: string | null }

/** Apply the player's choice: repair (pay and fix every zone, then launch), launch as-is, or cancel. */
export function applyDamageChoice(st: CareerState, info: DamageLaunchInfo, choice: DamageChoice, def: Pick<CareerCar, 'price' | 'name'>, at = new Date().toISOString()): DamageGateResult {
  if (choice === 'cancel') return { proceed: false, choice, state: st, message: 'Launch cancelled. The ' + info.carName + ' is still damaged: repair it in the Garage or pick another car.' }
  if (choice === 'launch') return { proceed: true, choice, state: st, message: 'Launching the ' + info.carName + ' damaged (' + info.conditionPct + '% condition): expect less speed and grip.' }
  if (!info.affordable) return { proceed: false, choice, state: st, message: 'Not enough credits to repair: the bill is ' + info.cost.toLocaleString('en-GB') + ' cr and you have ' + info.credits.toLocaleString('en-GB') + ' cr.' }
  const state = repairCar(st, info.carUid, def, DAMAGE_ZONES, at)
  return { proceed: true, choice, state, message: info.carName + ' repaired for ' + info.cost.toLocaleString('en-GB') + ' cr. Launching.' }
}

/**
 * The whole gate: a clean (or not owned) car launches without a question; a damaged car waits for ask().
 * Repair & Launch with too few credits does not launch (the prompt shows the shortfall and keeps the other two options).
 */
export async function gateDamagedLaunch(st: CareerState, carUid: string | null | undefined, def: Pick<CareerCar, 'price' | 'name'> | undefined, ask: (info: DamageLaunchInfo) => Promise<DamageChoice>, session?: string): Promise<DamageGateResult> {
  if (!def) return { proceed: true, choice: null, state: st, message: null }
  const info = damageLaunchCheck(st, carUid, def, session)
  if (!info || !info.damaged) return { proceed: true, choice: null, state: st, message: null }
  const choice = await ask(info)
  return applyDamageChoice(st, info, choice, def)
}
