// Garage themes change the room itself: walls, floor, lights, signage. Décor is placed as objects.
import type { CareerState } from './engine'

export interface GarageThemeLook {
  id: string
  name: string
  wall: string
  wallDeep: string
  floor: string
  light: string
  accent: string
  sign: string
  anim: 'sweep' | 'flicker' | 'pulse'
}

export const GARAGE_THEME_LOOKS: Record<string, GarageThemeLook> = {
  'th-midnight': { id: 'th-midnight', name: 'Midnight garage', wall: '#10243f', wallDeep: '#07111f', floor: '#0c1624', light: '#22d3ee', accent: '#67e8f9', sign: 'MIDNIGHT BAY', anim: 'sweep' },
  'th-paddock': { id: 'th-paddock', name: 'Paddock red', wall: '#4a1820', wallDeep: '#1c0b10', floor: '#241014', light: '#ff8a4c', accent: '#ff2d55', sign: 'PADDOCK', anim: 'flicker' },
  'th-gold': { id: 'th-gold', name: 'Champion gold', wall: '#2a2414', wallDeep: '#12100a', floor: '#1a160c', light: '#e0b84a', accent: '#f5d76e', sign: 'CHAMPION', anim: 'pulse' }
}

export const GARAGE_DECOR_IDS = ['dc-trophy-shelf', 'dc-neon', 'dc-tool-wall', 'dc-chequer-floor'] as const
export type GarageDecorId = (typeof GARAGE_DECOR_IDS)[number]

export function garageLook(st: Pick<CareerState, 'cosmetics'>): { theme: GarageThemeLook | null; decor: GarageDecorId[] } {
  const themeId = st.cosmetics?.theme ?? null
  const theme = themeId && GARAGE_THEME_LOOKS[themeId] ? GARAGE_THEME_LOOKS[themeId] : null
  const placed = Array.isArray(st.cosmetics?.decor) ? st.cosmetics.decor : []
  return { theme, decor: GARAGE_DECOR_IDS.filter((id) => placed.includes(id)) }
}
