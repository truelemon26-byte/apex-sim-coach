/**
 * v1.5.42 field set-up: European and International grids match each AI driver's car to their driving style, and the
 * field keeps pace with the player's engine-bay upgrades (similar, never identical). Nothing here changes AI_LEVEL:
 * driver skill comes from the tier/region (rivals.ts), car performance from the car, its trim and this file.
 */
import { personaOf, type DrivingStyle } from './driverPersona'
import type { RivalProfile } from './rivals'
import type { RegionId } from './regions'

/** What a driving style wants from a car: straight-line speed, acceleration, cornering, or an even all-rounder. */
export type CarBias = 'topSpeed' | 'acceleration' | 'handling' | 'balanced'
export const STYLE_CAR_BIAS: Record<DrivingStyle, CarBias> = {
  'slipstream-hunter': 'topSpeed',
  'late-braker': 'acceleration',
  'qualifier': 'acceleration',
  'smooth-apex': 'handling',
  'trail-braker': 'handling',
  'wet-specialist': 'handling',
  'tyre-whisperer': 'balanced'
}
export const CAR_BIAS_LABEL: Record<CarBias, string> = { topSpeed: 'top-speed car', acceleration: 'acceleration car', handling: 'cornering car', balanced: 'all-rounder' }

/** Regions whose seasons get style-matched cars and their own fresh driver pool. */
export const isAwayRegion = (region: RegionId | string | null | undefined): region is 'european' | 'international' => region === 'european' || region === 'international'

export const styleOf = (p: Pick<RivalProfile, 'name' | 'aggression' | 'delta' | 'dev' | 'band'>): DrivingStyle => personaOf(p).style
export const carBiasOf = (p: Pick<RivalProfile, 'name' | 'aggression' | 'delta' | 'dev' | 'band'>): CarBias => STYLE_CAR_BIAS[styleOf(p)]

export interface CarCharacter { model: string; bhp?: number; weightKg?: number }

/** Score a car for a bias from its own data (bhp, kg); null when the data is missing. Higher = better match. */
export function biasScore(c: CarCharacter, bias: CarBias): number | null {
  const bhp = Number(c.bhp), kg = Number(c.weightKg)
  if (!(bhp > 0) || !(kg > 0)) return null
  if (bias === 'topSpeed') return bhp
  if (bias === 'acceleration') return bhp / kg
  if (bias === 'handling') return -kg
  return 0
}

/**
 * Give each driver (in grid order) the pool car that best suits their style. Cars are spread first: a model is only
 * repeated once every model in the pool has a driver. Without bhp/kg data a driver keeps the plain rotation.
 */
export function assignStyleCars(biases: CarBias[], pool: CarCharacter[]): string[] {
  if (!pool.length) return []
  const uses = new Map<string, number>(pool.map((c) => [c.model, 0]))
  const out: string[] = []
  biases.forEach((bias, i) => {
    const least = Math.min(...uses.values())
    const free = pool.filter((c) => uses.get(c.model) === least)
    const scored = free.map((c) => ({ c, s: biasScore(c, bias) })).filter((x) => x.s !== null) as { c: CarCharacter; s: number }[]
    let pick: CarCharacter
    if (bias === 'balanced' && scored.length) {
      // the middle of the free cars by power-to-weight
      const byPw = [...scored].sort((a, b) => (Number(a.c.bhp) / Number(a.c.weightKg)) - (Number(b.c.bhp) / Number(b.c.weightKg)))
      pick = byPw[Math.floor((byPw.length - 1) / 2)].c
    } else if (scored.length) {
      pick = [...scored].sort((a, b) => b.s - a.s || a.c.model.localeCompare(b.c.model))[0].c
    } else {
      pick = free[i % free.length]
    }
    uses.set(pick.model, (uses.get(pick.model) ?? 0) + 1)
    out.push(pick.model)
  })
  return out
}

/** Share of the player's engine-bay RESTRICTOR relief each style's car gets (power-led styles track it fully). */
export const UPGRADE_PARITY: Record<CarBias, number> = { topSpeed: 1, acceleration: 1, balanced: 0.85, handling: 0.75 }

/**
 * v1.5.42 upgrade parity: RESTRICTOR % taken off an AI car's stage restrictor when the player has fitted power parts.
 * Close to the player's relief but not identical (rounded per style), never more than the player's, never negative.
 * This is car performance only: AI_LEVEL is never touched by upgrades.
 */
export function fieldReliefPct(playerReliefPct: number, bias: CarBias): number {
  const r = Math.max(0, Math.round(Number(playerReliefPct) || 0))
  if (!r) return 0
  const f = UPGRADE_PARITY[bias]
  const v = bias === 'handling' ? Math.floor(r * f) : Math.round(r * f)
  return Math.max(0, Math.min(r, v))
}

/** v1.5.42 rivals: raw AI_AGGRESSION added for the player's current rival (before the AI-braking ceiling). */
export const RIVAL_AGGRESSION_BOOST = 15
/** …and the rival always sits at least this far above the most aggressive other driver (raw scale). */
export const RIVAL_AGGRESSION_LEAD = 8

/** The player's current rival: the storyline nemesis (highest rivalry, met at least once). Null when there isn't one yet. */
export function activeRivalName(roster: Pick<RivalProfile, 'name' | 'rivalry' | 'meetings'>[] | undefined): string | null {
  const nem = [...(roster ?? [])].filter((p) => p && (p.meetings ?? 0) >= 1).sort((a, b) => b.rivalry - a.rivalry || b.meetings - a.meetings)[0]
  return nem && nem.rivalry > 0 ? nem.name : null
}

/** Boosted raw aggression for the active rival: own + boost, and clear of everyone else on the grid. */
export function rivalAggressionRaw(ownRaw: number, othersMaxRaw: number): number {
  return Math.max(0, Math.min(100, Math.round(Math.max(ownRaw + RIVAL_AGGRESSION_BOOST, othersMaxRaw + RIVAL_AGGRESSION_LEAD))))
}
