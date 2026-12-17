// v1.5.34 unlockable animated garage door styles (Liam: garage door unlocks / upgrades should change how the animated door looks).
// Each style is a pure CSS description rendered by the Garage hero shutter-up reveal (photos.tsx) and the celebration roller-door
// lift (parts.tsx). Styles unlock from existing career unlocks (garage themes, trophies, titles) or garage tiers; the choice is
// saved in CareerState.garageDoor and falls back to the starter door whenever it is missing, unknown or not unlocked.
import { GARAGES, type GarageTier } from './catalog'
import type { CareerState } from './engine'

export type DoorUnlock = { kind: 'default' } | { kind: 'unlock'; unlockId: string } | { kind: 'tier'; tier: GarageTier }
export interface DoorStyle {
  id: string; name: string; blurb: string; hint: string; unlock: DoorUnlock
  /** the slatted door face */
  face: string
  /** the bottom rail */
  rail: string
  /** optional light strip / trim drawn just above the rail */
  trim?: string
  /** optional overlay pattern over the slats (glass panels, carbon weave, chequers) */
  overlay?: string
  /** colour for chips and swatches */
  swatch: string
}

export const DEFAULT_DOOR = 'corrugated'
export const DOOR_STYLES: DoorStyle[] = [
  { id: 'corrugated', name: 'Starter corrugated steel', blurb: 'Grey galvanised shutter with a yellow safety rail. It rattles, but it is yours.', hint: 'Comes with every garage.', unlock: { kind: 'default' },
    face: 'repeating-linear-gradient(180deg, #4a5160 0 22px, #2f3541 22px 26px)', rail: '#ffb020', swatch: '#4a5160' },
  { id: 'apex-red', name: 'Apex Racing red & carbon', blurb: 'Team-red slats over a carbon-weave panel and a black rail.', hint: 'Unlock the "Paddock red" garage theme (3 round wins).', unlock: { kind: 'unlock', unlockId: 'th-paddock' },
    face: 'repeating-linear-gradient(180deg, #c8102e 0 22px, #7a0a1c 22px 26px)', overlay: 'repeating-linear-gradient(45deg, rgba(0,0,0,0.28) 0 6px, rgba(40,40,40,0.18) 6px 12px)', rail: '#111111', trim: '#ff2d55', swatch: '#c8102e' },
  { id: 'midnight-led', name: 'Midnight cyan LED strip', blurb: 'Deep navy slats with a glowing cyan LED strip along the base.', hint: 'Unlock the "Midnight garage" theme (move up to the Industrial unit).', unlock: { kind: 'unlock', unlockId: 'th-midnight' },
    face: 'repeating-linear-gradient(180deg, #0f1a33 0 20px, #070d1c 20px 24px)', rail: '#05080f', trim: '#22d3ee', swatch: '#22d3ee' },
  { id: 'chequered', name: 'Motorsport chequered flag', blurb: 'Black-and-white chequers that drop like the flag on a race win.', hint: 'Win a round ("Top Step" trophy).', unlock: { kind: 'unlock', unlockId: 'tr-first-win' },
    face: '#f2f2f2', overlay: 'conic-gradient(#111 0 25%, #f2f2f2 0 50%, #111 0 75%, #f2f2f2 0) 0 0 / 52px 52px', rail: '#111111', swatch: '#f2f2f2' },
  { id: 'racing-green', name: 'Racing green & silver pinstripe', blurb: 'British racing green with a fine silver pinstripe on every slat.', hint: 'Earn the "Clean Operator" title (10 incident-free races).', unlock: { kind: 'unlock', unlockId: 'ti-clean' },
    face: 'repeating-linear-gradient(180deg, #0b4d2c 0 21px, #c0c6d4 21px 22px, #06331d 22px 26px)', rail: '#c0c6d4', swatch: '#0b4d2c' },
  { id: 'factory-glass', name: 'Factory works glass & louvres', blurb: 'Frosted glass panels in an anodised frame with louvred vents, like a works race shop.', hint: 'Move up to the Race workshop.', unlock: { kind: 'tier', tier: 'workshop' },
    face: 'repeating-linear-gradient(180deg, #9aa7b8 0 30px, #5d6878 30px 34px)', overlay: 'repeating-linear-gradient(90deg, rgba(220,235,255,0.35) 0 90px, rgba(60,70,85,0.9) 90px 96px)', rail: '#2a313c', trim: '#e6f2ff', swatch: '#9aa7b8' },
  { id: 'champion-gold', name: 'Championship gold & gloss black', blurb: 'Gloss black slats edged in gold, with a gold rail for a champion\'s garage.', hint: 'Unlock the "Champion gold" theme (win a championship).', unlock: { kind: 'unlock', unlockId: 'th-gold' },
    face: 'repeating-linear-gradient(180deg, #121212 0 22px, #c9a227 22px 24px, #050505 24px 26px)', rail: '#c9a227', trim: '#ffd23f', swatch: '#c9a227' },
  { id: 'compound-carbon', name: 'Compound full carbon', blurb: 'A full-width carbon-fibre door with a white light bar, for your own racing compound.', hint: 'Move up to the Racing compound.', unlock: { kind: 'tier', tier: 'compound' },
    face: '#1a1c20', overlay: 'repeating-linear-gradient(45deg, #24272d 0 5px, #141619 5px 10px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.04) 0 5px, transparent 5px 10px)', rail: '#0a0a0a', trim: '#ffffff', swatch: '#24272d' }
]
export const doorById = (id: unknown): DoorStyle | undefined => DOOR_STYLES.find((d) => d.id === id)

type DoorState = Pick<CareerState, 'unlocked' | 'garage'> & { garageDoor?: string | null }
const tierIdx = (t: unknown) => GARAGES.findIndex((g) => g.id === t)

export function isDoorUnlocked(st: DoorState, id: string): boolean {
  const d = doorById(id)
  if (!d) return false
  switch (d.unlock.kind) {
    case 'default': return true
    case 'unlock': { const uid = d.unlock.unlockId; return (st.unlocked ?? []).some((u) => u.id === uid) }
    case 'tier': return !!st.garage && tierIdx(st.garage.tier) >= tierIdx(d.unlock.tier)
  }
}

/** Every style with whether it is unlocked and chosen. */
export function doorStyles(st: DoorState): (DoorStyle & { unlocked: boolean; active: boolean })[] {
  const active = activeDoor(st).id
  return DOOR_STYLES.map((d) => ({ ...d, unlocked: isDoorUnlocked(st, d.id), active: d.id === active }))
}

/** The door to draw: the saved choice if it still exists and is unlocked, else the starter door. */
export function activeDoor(st: Partial<DoorState> | null | undefined): DoorStyle {
  const id = st?.garageDoor
  if (st && id && doorById(id) && isDoorUnlocked({ unlocked: st.unlocked ?? [], garage: st.garage ?? null, garageDoor: id }, id)) return doorById(id)!
  return doorById(DEFAULT_DOOR)!
}

export class DoorError extends Error {}
/** Choose the garage door (persisted in the career save). Locked or unknown styles are refused with the unlock hint. */
export function setGarageDoor<T extends DoorState>(st: T, id: string): T {
  const d = doorById(id)
  if (!d) throw new DoorError('That garage door style does not exist.')
  if (!isDoorUnlocked(st, id)) throw new DoorError(d.name + ' is locked. ' + d.hint)
  return { ...st, garageDoor: id }
}
