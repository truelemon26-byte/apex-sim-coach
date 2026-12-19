// v1.5.42: Liam's four new full-detail trophies, bundled with the app (resources/trophies, served as apexaward://models/<file>.glb)
// so they show in 3D without the Trophy Pack install:
//  · the 1st, 2nd and 3rd place podium trophies (awarded on a podium finish; shown in 3D on the podium celebration and on
//    their own Trophy Room shelf), and
//  · the Lights Out trophy (the "Lights Out" achievement, finish your first career race), which replaces the 2D replica image.
// Converted like the v1.5.40 collectibles: every Meshy triangle kept, EXT_meshopt_compression (FILTER, float attributes),
// 2048² maps (tools/collectibles pipeline). Stills: assets/trophies/<file>.webp (720×960). Manifest: resources/trophies/manifest.json.
// Models made by Liam Gate in Meshy.

export type PodiumPlace = 1 | 2 | 3
export interface BundledTrophyDef {
  id: string
  /** full-detail GLB in resources/trophies */
  file: string
  /** studio still in assets/trophies */
  still: string
  /** Liam's Meshy model name */
  meshy: string
  name: string
  look: string
  credit: string
}
const CREDIT = (model: string) => `3D model made by Liam Gate in Meshy (${model}).`

export const PODIUM_TROPHIES: Record<PodiumPlace, BundledTrophyDef> = {
  1: { id: 'podium-1st', file: 'trophy_podium-1st.glb', still: 'trophy_podium-1st.webp', meshy: 'Meshy_AI_Golden_Victory_Trophy_20261217', name: '1st place trophy', look: 'Gold cup with a band of stars on a twisted gold-and-silver stem, white marble base', credit: CREDIT('Golden Victory Trophy, 1st place') },
  2: { id: 'podium-2nd', file: 'trophy_podium-2nd.glb', still: 'trophy_podium-2nd.webp', meshy: 'Meshy_AI_Golden_Victory_Trophy_20261217', name: '2nd place trophy', look: 'Pale-gold cup with scroll handles on a tall faceted column and square base', credit: CREDIT('Golden Victory Trophy, 2nd place') },
  3: { id: 'podium-3rd', file: 'trophy_podium-3rd.glb', still: 'trophy_podium-3rd.webp', meshy: 'Meshy_AI_Silver_Victory_Trophy_20261217', name: '3rd place trophy', look: 'Fluted silver cup with big loop handles on a black base', credit: CREDIT('Silver Victory Trophy, 3rd place') }
}
export const PODIUM_PLACES: PodiumPlace[] = [1, 2, 3]
export const isPodiumPlace = (p: number | undefined | null): p is PodiumPlace => p === 1 || p === 2 || p === 3

export const LIGHTS_OUT_TROPHY: BundledTrophyDef = { id: 'tr-first-race', file: 'trophy_lights-out.glb', still: 'trophy_lights-out.webp', meshy: 'Meshy_AI_Silver_Victory_Cup_20261217', name: 'Lights Out trophy', look: 'Flared silver cup wrapped in spiral ribbons, on a wooden plinth', credit: CREDIT('Silver Victory Cup, Lights Out') }

export const BUNDLED_TROPHIES: BundledTrophyDef[] = [...PODIUM_PLACES.map((p) => PODIUM_TROPHIES[p]), LIGHTS_OUT_TROPHY]
export const BUNDLED_TROPHY_FILES = BUNDLED_TROPHIES.map((t) => t.file)
export const isBundledTrophy = (file?: string | null): boolean => !!file && BUNDLED_TROPHY_FILES.includes(file)
/** apexaward://models/<file>.glb (the main process serves only these four names from resources/trophies). */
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
