// Tracks Liam asked Apex to stop using. Nothing here deletes files from an Assetto Corsa install:
// the scanner, the saved library, the track-pack list and the career pools simply ignore these ids.
//
// Catalogue (tests/fixtures/laptop-ac-tracks.json and horizon-life-free-roam-maps.json), matched
// case-insensitively on folder, layout, name and key:
//   Removed from the whole app: redhall_2, redhall_2_fixed, dm_beehive_blast_f0122a81, s2s_flookburgh_to_f21a00ca.
//   Off race calendars only (still a library entry): s2s_a19_north_tyneside_a98e20e1, s2s_howdon_road_north_3d406fd3.
//   Race replacement: horizon_life_paris_idf_1.0 layouts arc_triomphe, exelmans, la_courneuve, la_plaine, peripherique, tour_eiffel.

const blob = (t: { folder?: string | null; layout?: string | null; name?: string | null; key?: string | null }) =>
  [t.folder, t.layout, t.name, t.key].filter(Boolean).join(' ').toLowerCase().replace(/[_./-]+/g, ' ')

/** Redhall, Beehive Blast and Flookburgh: gone from seasons, free roam, catalogues and lists. */
export function isRetiredTrack(t: { folder?: string | null; layout?: string | null; name?: string | null; key?: string | null }): boolean {
  const s = blob(t)
  if (!s) return false
  if (s.includes('redhall')) return true
  if (s.includes('beehive')) return true
  if (s.includes('flookburgh')) return true
  if (s.includes('ipswich')) return true  // too small, broken entrance
  return false
}

/** North Tyneside roads: too bugged to race. They stay in the library; they are not calendar venues. */
export function isNorthTynesideTrack(t: { folder?: string | null; layout?: string | null; name?: string | null; key?: string | null }): boolean {
  const s = blob(t)
  if (!s || isRetiredTrack(t)) return false
  if (s.includes('north tyneside')) return true
  if (s.includes('a19') && s.includes('tyneside')) return true
  if (s.includes('howdon') && s.includes('tyneside')) return true
  if (s.includes('s2s a19 north tyneside') || s.includes('s2s howdon road north')) return true
  return false
}

/** Horizon Life Paris Île-de-France. The six layout ids come from the supplied map catalogue, not from a guess. */
export const PARIS_RACE_FOLDER = 'horizon_life_paris_idf_1.0'
export const PARIS_RACE_LAYOUTS = ['arc_triomphe', 'exelmans', 'la_courneuve', 'la_plaine', 'peripherique', 'tour_eiffel'] as const

export function isParisRaceRoute(t: { folder?: string | null }): boolean {
  return (t.folder ?? '').toLowerCase() === PARIS_RACE_FOLDER
}
