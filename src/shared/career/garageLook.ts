// Garage theme and décor looks. The selected theme recolours the garage; placed décor items are listed for the garage view.
import type { CareerState } from './engine'

export interface GarageThemeLook {
  id: string
  name: string
  wall: string
  light: string
  wash: string
}

export const GARAGE_THEME_LOOKS: Record<string, GarageThemeLook> = {
  'th-midnight': { id: 'th-midnight', name: 'Midnight garage', wall: '#0b1c33', light: '#22d3ee', wash: 'rgba(8, 28, 58, 0.62)' },
  'th-paddock': { id: 'th-paddock', name: 'Paddock red', wall: '#3a1018', light: '#ff8a4c', wash: 'rgba(90, 16, 28, 0.58)' },
  'th-gold': { id: 'th-gold', name: 'Champion gold', wall: '#1a160c', light: '#e0b84a', wash: 'rgba(48, 36, 8, 0.55)' }
}

export const GARAGE_DECOR_IDS = ['dc-trophy-shelf', 'dc-neon', 'dc-tool-wall', 'dc-chequer-floor'] as const
export type GarageDecorId = (typeof GARAGE_DECOR_IDS)[number]

export interface GarageLook {
  theme: GarageThemeLook | null
  decor: GarageDecorId[]
}

/** Theme and placed décor from the save. Unknown ids are ignored. */
export function garageLook(st: Pick<CareerState, 'cosmetics'>): GarageLook {
  const themeId = st.cosmetics?.theme ?? null
  const theme = themeId && GARAGE_THEME_LOOKS[themeId] ? GARAGE_THEME_LOOKS[themeId] : null
  const placed = Array.isArray(st.cosmetics?.decor) ? st.cosmetics.decor : []
  const decor = GARAGE_DECOR_IDS.filter((id) => placed.includes(id))
  return { theme, decor }
}
