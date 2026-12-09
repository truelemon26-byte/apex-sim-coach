// Challenge definitions are data: every stage and programme test is one of these objects, validated by
// validateChallenge() (tests run it over the whole ladder).
import type { SimId } from '../types'
import type { CarClass } from '../cars'
import { LEGENDS } from '../legends'

export type Tier = 'rookie' | 'bronze' | 'silver' | 'gold' | 'pro'
export const TIERS: { id: Tier; label: string; colour: string; blurb: string }[] = [
  { id: 'rookie', label: 'Rookie', colour: '#22d3ee', blurb: 'Road cars on flowing circuits. Clean, dry sprints.' },
  { id: 'bronze', label: 'Bronze', colour: '#ff9f43', blurb: 'GT4 pace, technical corners, 10-lap runs.' },
  { id: 'silver', label: 'Silver', colour: '#c9d1dc', blurb: 'GT3 cars, 30-minute stints, changing weather (ACC).' },
  { id: 'gold', label: 'Gold', colour: '#ffc83d', blurb: 'Narrow and street-style tracks, wet running, 1-hour races.' },
  { id: 'pro', label: 'Pro', colour: '#ff2d55', blurb: 'Formula cars and the Nordschleife.' }
]

/** dry/wet/changing are verified only where the sim publishes weather (ACC, AMS2, rF2/LMU). */
export type WeatherReq = 'any' | 'dry' | 'wet' | 'changing'
export type TrackType = 'flowing' | 'technical' | 'street' | 'nordschleife'

export interface TargetSpec {
  /** 'record' = verified Legends record × class factor × tier factor; 'baseline' = your own best × factor; 'none' = no time target. */
  method: 'record' | 'baseline' | 'none'
  /** What the target applies to: a lap time, or the total of the counted laps. */
  appliesTo: 'lap' | 'total' | 'none'
  /** For lap targets: every counted lap, the best counted lap, or the average. */
  lapMode?: 'every' | 'best' | 'average'
}

export interface Challenge {
  id: string
  kind: 'stage' | 'gate'
  title: string
  brief: string
  tier: Tier
  /** Programme month for gate tests. */
  month?: number
  sims: SimId[]
  /** Legends card id (layout identity + verified record). */
  track: { card: string; type: TrackType }
  car: { classes: CarClass[]; label: string }
  laps: { count: number; consecutive: boolean; mustBeValid: boolean }
  target: TargetSpec
  /** Max − min lap time over the counted laps, seconds. */
  consistencyS?: number
  weather: WeatherReq
  endurance?: { minDurationMin?: number; minDistanceKm?: number; maxInvalid?: number }
  /** fuelSavePct: after 2 calibration laps, every counted lap must use this % less fuel than their average (needs the sim's fuel level). */
  rules?: { noPitStop?: boolean; mandatoryPitStop?: boolean; fuelSavePct?: number }
  prerequisites: string[]
  reward: { xp: number; badge?: string; title?: string; unlocks?: string[] }
}

export const SIMS_WITH_WEATHER: SimId[] = ['acc', 'ams2', 'pcars2', 'rf2', 'lmu']
export const weatherVerifiable = (sim: SimId) => SIMS_WITH_WEATHER.includes(sim)

export function validateChallenge(c: Challenge, all: Challenge[] = []): string[] {
  const e: string[] = []
  if (!/^[a-z0-9-]+$/.test(c.id)) e.push('id must be kebab-case')
  if (!c.title || !c.brief) e.push('title and brief required')
  if (!c.sims.length) e.push('at least one sim')
  const card = LEGENDS.cards.find((x) => x.id === c.track.card)
  if (!card) e.push(`unknown Legends card ${c.track.card}`)
  else for (const s of c.sims) if (!card.sims.some((x) => x.sim === s || (s === 'lmu' && x.sim === 'rf2'))) e.push(`${s} does not have ${card.venueName} ${card.layoutName}`)
  if (!c.car.classes.length) e.push('car classes required')
  if (!(c.laps.count >= 1)) e.push('lap count ≥ 1')
  if (c.target.method === 'record' && !card?.record) e.push('record method needs a verified record on the card')
  if (c.target.method === 'none' && c.target.appliesTo !== 'none') e.push('no-target challenge must apply to none')
  if (c.target.method !== 'none' && c.target.appliesTo === 'none') e.push('a target must apply to lap or total')
  if (c.target.appliesTo === 'lap' && !c.target.lapMode) e.push('lap targets need a lapMode')
  if (c.target.appliesTo === 'total' && !c.laps.consecutive) e.push('total-time limits need consecutive laps')
  if (c.consistencyS !== undefined && (c.consistencyS <= 0 || c.laps.count < 2)) e.push('consistency band needs ≥2 laps and > 0 s')
  if (c.endurance && !c.endurance.minDurationMin && !c.endurance.minDistanceKm) e.push('endurance needs duration or distance')
  if (c.rules?.noPitStop && c.rules.mandatoryPitStop) e.push('noPitStop and mandatoryPitStop conflict')
  if (c.kind === 'gate' && !c.month) e.push('gate tests need a month')
  for (const p of c.prerequisites) if (all.length && !all.some((x) => x.id === p)) e.push(`unknown prerequisite ${p}`)
  if (c.prerequisites.includes(c.id)) e.push('cannot require itself')
  if (c.reward.xp <= 0) e.push('xp reward > 0')
  return e
}
