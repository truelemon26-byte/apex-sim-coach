// v1.5 credits for the track packs the installer handles (from each pack's ui_track.json, readme, CREDITS.txt and
// licence file, catalogued 11 Dec 2026) and for the archive readers. Apex doesn't ship these tracks; it installs the
// packs the driver downloaded, so the authors are credited here and in each track's own files.
export interface TrackCredit { tracks: string; ids: string[]; author: string; licence?: string; notes?: string }

export const TRACK_PACK_CREDITS: TrackCredit[] = [
  { tracks: 'Yorkshire Moors', ids: ['moor'], author: 'Author not named in the pack (ui_track.json has no author field)' },
  { tracks: 'Highlands large-grid layouts (short, drift, intermediate, long)', ids: ['ks_highlands'], author: '“Kunos+” (add-on layouts for Kunos Simulazioni’s Highlands)', notes: 'Installed into ks_highlands next to the stock layouts; stock files are never replaced.' },
  { tracks: 'London Circuit', ids: ['london_curcit'], author: 'GR31G REWORK (v1.22)', notes: 'London Redux, converted from Need for Speed: Shift / Shift 2 (Slightly Mad Studios); cameras and pit lane by Racealot (readme).' },
  { tracks: 'Thornton Park (Grade 1, Grade 2)', ids: ['thorntonpark'], author: 'John Harding (v1.1.0)', licence: 'GNU GPL (meshes and textures)', notes: 'Viaduct texture from Thornton Viaduct photographs by Tim Green, CC BY 2.0; some textures reused from Assetto Corsa.' },
  { tracks: 'Drift Maps roads — A592 to Ullswater, A686 Gamblesby, Death’s Hill (and Beehive Blast)', ids: ['dm_a592_to_ullswater_0a4d208b', 'dm_a686_gamblesby_c8b4eeae', 'dm_deaths_hill_aa1679f9', 'dm_beehive_blast_f0122a81'], author: 'Drift Maps (v0.1.0)' },
  { tracks: 'Street2Sim roads (s2s_* and Normanby Road, Burton)', ids: ['s2s_*', 'dm_normanby_road_burton_a75489b5'], author: 'Street2Sim (v0.1.0)',
    notes: 'Buildings: Microsoft Global ML Building Footprints (CDLA-Permissive-2.0). Signs: Mapillary (CC BY-SA 4.0). Terrain: GEDTM30 v1.2, Ho & Hengl, OpenGeoHub (CC BY 4.0); Mapzen/Tilezen terrain tiles; Copernicus EU-DEM and Sentinel data; UK terrain © Environment Agency; Scottish Public Sector LiDAR (Open Government Licence v3). Full text in each track’s CREDITS.txt.' },
  { tracks: 'Rivington Road (held back by default)', ids: ['rivington_full_alignment_17'], author: 'Rivington Road project (alignment-17.6, “Dusk Drive 17.6” compact pre-release)', notes: 'A development preview: the installer lists it unticked with a warning.' }
]

export interface ToolCredit { name: string; use: string; licence: string; url: string }
export const EXTRACTOR_CREDITS: ToolCredit[] = [
  { name: '7-Zip 16.02 (7za, via the 7zip-bin package)', use: 'Bundled reader for .zip and .7z track packs', licence: '7-Zip: GNU LGPL (Igor Pavlov); 7zip-bin wrapper: MIT (Vladimir Krivosheev)', url: 'https://www.7-zip.org/license.txt' },
  { name: 'UnRAR (from an installed WinRAR)', use: 'Reads .rar packs when WinRAR is installed; not bundled', licence: 'UnRAR freeware licence (Alexander Roshal)', url: 'https://www.rarlab.com/license.htm' },
  { name: 'Windows tar.exe (libarchive)', use: 'Fallback reader built into Windows 10/11; not bundled', licence: 'libarchive: BSD 2-clause', url: 'https://github.com/libarchive/libarchive/blob/master/COPYING' }
]
