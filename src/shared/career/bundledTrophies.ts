// Liam's 1st, 2nd and 3rd place podium trophies. Full-detail GLBs live in resources/trophies
// (served as apexaward://models/<file>.glb) and can also be installed into the trophy folder.
// Race and championship trophy cards use only these three models, chosen by finishing place.

export type PodiumPlace = 1 | 2 | 3
export interface BundledTrophyDef {
  id: string
  file: string
  still: string
  meshy: string
  name: string
  look: string
  credit: string
}
const CREDIT = (model: string) => `3D model made by Liam Gate in Meshy (${model}). Personal use only.`

export const PODIUM_TROPHIES: Record<PodiumPlace, BundledTrophyDef> = {
  1: { id: 'podium-1st', file: 'trophy_podium-1st.glb', still: 'trophy_podium-1st.webp', meshy: 'Meshy_AI_Golden_Victory_Trophy_20261217', name: '1st place trophy', look: 'Gold cup with a band of stars on a twisted gold-and-silver stem, white marble base', credit: CREDIT('Golden Victory Trophy, 1st place') },
  2: { id: 'podium-2nd', file: 'trophy_podium-2nd.glb', still: 'trophy_podium-2nd.webp', meshy: 'Meshy_AI_Golden_Victory_Trophy_20261217', name: '2nd place trophy', look: 'Pale-gold cup with scroll handles on a tall faceted column and square base', credit: CREDIT('Golden Victory Trophy, 2nd place') },
  3: { id: 'podium-3rd', file: 'trophy_podium-3rd.glb', still: 'trophy_podium-3rd.webp', meshy: 'Meshy_AI_Silver_Victory_Trophy_20261217', name: '3rd place trophy', look: 'Fluted silver cup with big loop handles on a black base', credit: CREDIT('Silver Victory Trophy, 3rd place') }
}
export const PODIUM_PLACES: PodiumPlace[] = [1, 2, 3]
export const isPodiumPlace = (p: number | undefined | null): p is PodiumPlace => p === 1 || p === 2 || p === 3
export const BUNDLED_TROPHY_FILES = PODIUM_PLACES.map((p) => PODIUM_TROPHIES[p].file)
export const bundledTrophyUrl = (file: string) => `apexaward://models/${file.replace(/\.glb$/i, '')}.glb`

/** Finishing place for a saved race or championship trophy. Wins and championship P1 use 1st. */
export function podiumPlaceForSavedTrophy(t: { title: string; tier: string }): PodiumPlace {
  if (/\bP2\b|2nd|runner-up/i.test(t.title) || t.tier === 'silver') return 2
  if (/\bP3\b|3rd/i.test(t.title) || t.tier === 'bronze') return 3
  return 1
}

export function podiumModelForSavedTrophy(t: { title: string; tier: string }): BundledTrophyDef {
  return PODIUM_TROPHIES[podiumPlaceForSavedTrophy(t)]
}
