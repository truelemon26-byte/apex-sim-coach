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

/** Vintage Series race podium trophies: one model each for 1st, 2nd and 3rd. */
export const VINTAGE_PODIUM_TROPHIES: Record<PodiumPlace, BundledTrophyDef> = {
  1: { id: 'vintage-podium-1st', file: 'trophy_vintage-podium-1st.glb', still: 'trophy_vintage-podium-1st.webp', meshy: 'Meshy_AI_Ornate_Gold_Cup_20261202', name: 'Vintage Series 1st place', look: 'Ornate gold cup with scroll handles on a black plinth and gold nameplate', credit: CREDIT('Ornate Gold Cup, Vintage Series 1st place') },
  2: { id: 'vintage-podium-2nd', file: 'trophy_vintage-podium-2nd.glb', still: 'trophy_vintage-podium-2nd.webp', meshy: 'Meshy_AI_Twisted_Silver_Trophy_20260611', name: 'Vintage Series 2nd place', look: 'Twisted silver cup on a stepped black-and-silver base', credit: CREDIT('Twisted Silver Trophy, Vintage Series 2nd place') },
  3: { id: 'vintage-podium-3rd', file: 'trophy_vintage-podium-3rd.glb', still: 'trophy_vintage-podium-3rd.webp', meshy: 'Meshy_AI_Realistic_Trophy_20261223', name: 'Vintage Series 3rd place', look: 'Crowned bronze cup with teal-and-white wing handles', credit: CREDIT('Realistic Trophy, Vintage Series 3rd place') }
}
export const VINTAGE_TROPHY_DECADES = ['1950', '1960', '1970', '1980', '1990'] as const
/** Decade cup season-winner trophies. */
export const VINTAGE_SEASON_TROPHIES: Record<(typeof VINTAGE_TROPHY_DECADES)[number], BundledTrophyDef> = {
  '1950': { id: 'vintage-1950', file: 'trophy_vintage-1950.glb', still: 'trophy_vintage-1950.webp', meshy: 'Meshy_AI_Ornate_Golden_Trophy_20261128', name: 'Fangio Cup winner', look: 'Silver cup with gold scroll handles on a stepped wooden plinth', credit: CREDIT('Ornate Golden Trophy, 1950s winner') },
  '1960': { id: 'vintage-1960', file: 'trophy_vintage-1960.glb', still: 'trophy_vintage-1960.webp', meshy: 'Meshy_AI_Golden_Crown_Trophy_20261202', name: 'Clark Cup winner', look: 'Tall gold crown cup on a red plinth', credit: CREDIT('Golden Crown Trophy, 1960s winner') },
  '1970': { id: 'vintage-1970', file: 'trophy_vintage-1970.glb', still: 'trophy_vintage-1970.webp', meshy: 'Meshy_AI_Golden_Trophy_20261128', name: 'Lauda Cup winner', look: 'Gold loving cup on a dark plinth', credit: CREDIT('Golden Trophy, 1970s winner') },
  '1980': { id: 'vintage-1980', file: 'trophy_vintage-1980.glb', still: 'trophy_vintage-1980.webp', meshy: 'Meshy_AI_Winged_Victory_Trophy_20261128', name: 'Senna Cup winner', look: 'Red-and-gold cup with winged handles on a panelled plinth', credit: CREDIT('Winged Victory Trophy, 1980s winner') },
  '1990': { id: 'vintage-1990', file: 'trophy_vintage-1990.glb', still: 'trophy_vintage-1990.webp', meshy: 'Meshy_AI_Royal_Champion_Trophy_20261006', name: 'Schumacher Cup winner', look: 'Gold champion cup under a crown, with a laurel “1” on the base', credit: CREDIT('Royal Champion Trophy, 1990s winner') }
}
export const VINTAGE_TROPHIES: BundledTrophyDef[] = [...PODIUM_PLACES.map((p) => VINTAGE_PODIUM_TROPHIES[p]), ...VINTAGE_TROPHY_DECADES.map((d) => VINTAGE_SEASON_TROPHIES[d])]
/** Endurance Series championship trophy: Liam's Global Crown model. */
export const ENDURANCE_TROPHY: BundledTrophyDef = { id: 'endurance', file: 'trophy_endurance.glb', still: 'trophy_endurance.webp', meshy: 'Meshy_AI_Global_Crown_Trophy_20261203', name: 'Endurance Series trophy', look: 'Gold winged cup under a crowned globe, on a black marble plinth with gold phoenix plates', credit: CREDIT('Global Crown Trophy, Endurance Series') }

export const BUNDLED_TROPHIES: BundledTrophyDef[] = [...PODIUM_PLACES.map((p) => PODIUM_TROPHIES[p]), LIGHTS_OUT_TROPHY, ...VINTAGE_TROPHIES, ENDURANCE_TROPHY]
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
/** Model for a saved trophy card, exactly as installer (3): Vintage awards use their own models, Endurance uses the Endurance trophy, everything else the career podium cups for 1st, 2nd and 3rd. */
export function savedTrophyModel(t: { title: string; tier: string; award?: string }): BundledTrophyDef {
  const award = t.award ?? ''
  const podium = /^vintage\/podium\/([123])$/.exec(award)
  if (podium) return VINTAGE_PODIUM_TROPHIES[Number(podium[1]) as PodiumPlace]
  const season = /^vintage\/season\/(1950|1960|1970|1980|1990)$/.exec(award)
  if (season) return VINTAGE_SEASON_TROPHIES[season[1] as (typeof VINTAGE_TROPHY_DECADES)[number]]
  if (/^endurance\//.test(award)) return ENDURANCE_TROPHY
  return podiumModelForSavedTrophy(t)
}
