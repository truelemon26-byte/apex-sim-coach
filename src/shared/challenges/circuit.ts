// v1.4.4 circuit-only classes for time trials / challenges / the Coach's "Next challenge": GT and formula
// stages must be at recognised race circuits (never streets, roads, touge, drift, freeroam or rally maps).
import { circuitVerdict, restrictedClassOf, trackSuitable, type RestrictedClass } from '../career/suitability'
import type { Challenge } from './schema'

const CLASS_MAP: Record<string, RestrictedClass> = { gt3: 'gt', gt2: 'gt', gt1: 'gt', formula: 'formula', kart: 'kart', lmp: 'lemans', prototype: 'lemans', gte: 'lemans' }
export function challengeRestriction(ch: Pick<Challenge, 'car'>): RestrictedClass | null {
  for (const c of ch.car.classes) if (CLASS_MAP[c]) return CLASS_MAP[c]
  return restrictedClassOf({ name: ch.car.label })
}
/** Track identity for a Legends card id ("spa-grand-prix-circuit-2007-present"). */
export const cardTrack = (cardId: string) => ({ key: cardId, name: cardId.replace(/-/g, ' '), folder: cardId.split('-')[0], type: 'gp' as const, origin: 'mod' as const })
export function challengeTrackOk(ch: Pick<Challenge, 'car' | 'track'>): { ok: boolean; restricted: RestrictedClass | null; reason: string } {
  const restricted = challengeRestriction(ch)
  const card = (ch.track as { card?: string }).card ?? ''
  const r = trackSuitable(cardTrack(card), restricted)
  return { ok: r.ok, restricted, reason: r.reason || circuitVerdict(cardTrack(card)).reason }
}
