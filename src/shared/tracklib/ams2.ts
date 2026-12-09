// Automobilista 2 / Project CARS 2 track catalogue.
//
// AMS2 (Madness engine) has no per-track folders: every track layout is a .bff pak in
// <install>/Pakfiles/TRACKS/, together with a matching <layout>_Physics.bff. Seasonal variants add a
// prefix (SPR_/SUM_/AUT_/WIN_), "[Group]" paks bundle a venue, and livegrass/ and Textures/ hold
// shared assets. The layout file names below were taken from a full AMS2 v1.6.3 file listing (194
// layouts). Display names and layout names are Apex's own mapping of those file names; unknown
// files (future DLC, mods) get a readable name generated from the file name.

export interface Ams2Layout {
  /** File stem, lower-case, e.g. "brandshatch_indy". */
  file: string
  name: string
  layout?: string
  country?: string
  circuit?: string
}

type Row = [file: string, name: string, layout?: string, country?: string, circuit?: string]

const ROWS: Row[] = [
  ['adelaide_historic', 'Adelaide Street Circuit', 'Historic', 'AU'],
  ['adelaide_modern', 'Adelaide Street Circuit', 'Modern', 'AU'],
  ['ascurra_dirt', 'Ascurra', 'Dirt', 'BR'],
  ['ascurra_rx', 'Ascurra', 'Rallycross', 'BR'],
  ['azure_circuit', 'Azure Circuit', undefined, undefined],
  ['azure_circuit_2021', 'Azure Circuit', '2021'],
  ['barcelona_1991', 'Barcelona-Catalunya', '1991', 'ES', 'barcelona'],
  ['barcelona_gp', 'Barcelona-Catalunya', 'GP', 'ES', 'barcelona'],
  ['barcelona_gp_nc', 'Barcelona-Catalunya', 'GP (no chicane)', 'ES', 'barcelona'],
  ['barcelona_natl_nc', 'Barcelona-Catalunya', 'National (no chicane)', 'ES', 'barcelona'],
  ['barcelona_rx', 'Barcelona-Catalunya', 'Rallycross', 'ES', 'barcelona'],
  ['bathurst_1983', 'Mount Panorama (Bathurst)', '1983', 'AU', 'bathurst'],
  ['bathurst_2020', 'Mount Panorama (Bathurst)', '2020', 'AU', 'bathurst'],
  ['brandshatch_gp', 'Brands Hatch', 'GP', 'GB', 'brands-gp'],
  ['brandshatch_indy', 'Brands Hatch', 'Indy', 'GB', 'brands-indy'],
  ['brasilia', 'Brasília', undefined, 'BR'],
  ['brasilia_outer', 'Brasília', 'Outer', 'BR'],
  ...['6', '6T', '7', '8', '9', '12', '15'].map((n) => [`buenos_aires_${n.toLowerCase()}`, 'Autódromo Oscar y Juan Gálvez (Buenos Aires)', `No. ${n}`, 'AR'] as Row),
  ['buskerud_long', 'Buskerud', 'Long', 'NO'],
  ['buskerud_short', 'Buskerud', 'Short', 'NO'],
  ['cadwellpark', 'Cadwell Park', undefined, 'GB', 'cadwell'],
  ['campogrande', 'Campo Grande', undefined, 'BR'],
  ['cascavel', 'Cascavel', undefined, 'BR'],
  ['cleveland_gp', 'Cleveland', 'GP', 'US'],
  ['cordoba', 'Córdoba', undefined, 'AR'],
  ['cordoba_gp', 'Córdoba', 'GP', 'AR'],
  ['cordoba_natl', 'Córdoba', 'National', 'AR'],
  ['curitiba', 'Curitiba', undefined, 'BR'],
  ['curitiba_outer', 'Curitiba', 'Outer', 'BR'],
  ['curvelo', 'Curvelo', undefined, 'BR'],
  ['curvelob', 'Curvelo', 'Layout B', 'BR'],
  ['daytona', 'Daytona International Speedway', 'Oval', 'US'],
  ['daytona_circuit', 'Daytona International Speedway', 'Road course', 'US', 'daytona-road'],
  ['daytona_nascar_road', 'Daytona International Speedway', 'NASCAR road course', 'US', 'daytona-road'],
  ['donington_gp', 'Donington Park', 'GP', 'GB', 'donington'],
  ['donington_nat', 'Donington Park', 'National', 'GB', 'donington'],
  ['estoril_1988', 'Estoril', '1988', 'PT'],
  ['estoril_2019', 'Estoril', '2019', 'PT'],
  ['estoril_2019_t', 'Estoril', '2019 (T)', 'PT'],
  ['fontana_oval', 'Auto Club Speedway (Fontana)', 'Oval', 'US'],
  ['fontana_scc', 'Auto Club Speedway (Fontana)', 'Road course', 'US'],
  ['foz_rx', 'Foz do Iguaçu', 'Rallycross', 'BR'],
  ['galeao_airport', 'Galeão Airport', undefined, 'BR'],
  ['gateway_oval', 'World Wide Technology Raceway (Gateway)', 'Oval', 'US'],
  ['gateway_rc1', 'World Wide Technology Raceway (Gateway)', 'Road course 1', 'US'],
  ['gateway_rc2', 'World Wide Technology Raceway (Gateway)', 'Road course 2', 'US'],
  ['goiania', 'Goiânia', undefined, 'BR'],
  ['goianiaouter', 'Goiânia', 'Outer', 'BR'],
  ['goianiashort', 'Goiânia', 'Short', 'BR'],
  ['granja_viana_csp2', 'Granja Viana (kart)', 'CSP2', 'BR'],
  ['granja_viana_kgv101', 'Granja Viana (kart)', 'KGV 101', 'BR'],
  ['granja_viana_kgv102', 'Granja Viana (kart)', 'KGV 102', 'BR'],
  ['granja_viana_kgv121', 'Granja Viana (kart)', 'KGV 121', 'BR'],
  ['guapore', 'Guaporé', undefined, 'BR'],
  ['hockenheim_1977', 'Hockenheimring', '1977', 'DE', 'hockenheim'],
  ['hockenheim_1988', 'Hockenheimring', '1988', 'DE', 'hockenheim'],
  ['hockenheim_1988_short', 'Hockenheimring', '1988 short', 'DE', 'hockenheim'],
  ['hockenheim_2001', 'Hockenheimring', '2001', 'DE', 'hockenheim'],
  ['hockenheim_gp', 'Hockenheimring', 'GP', 'DE', 'hockenheim'],
  ['hockenheim_national', 'Hockenheimring', 'National', 'DE', 'hockenheim'],
  ['hockenheim_rx', 'Hockenheimring', 'Rallycross', 'DE', 'hockenheim'],
  ['hockenheim_shorta', 'Hockenheimring', 'Short A', 'DE', 'hockenheim'],
  ['hockenheim_shortb', 'Hockenheimring', 'Short B', 'DE', 'hockenheim'],
  ['ibarra', 'Yahuarcocha (Ibarra)', undefined, 'EC'],
  ['ibarra_r', 'Yahuarcocha (Ibarra)', 'Reverse', 'EC'],
  ['imola', 'Imola', undefined, 'IT', 'imola'],
  ['imola_01', 'Imola', '2001', 'IT', 'imola'],
  ['imola_72', 'Imola', '1972', 'IT', 'imola'],
  ['imola_88', 'Imola', '1988', 'IT', 'imola'],
  ['indianapolis_2022_oval', 'Indianapolis Motor Speedway', 'Oval', 'US'],
  ['indianapolis_2022_rc', 'Indianapolis Motor Speedway', 'Road course', 'US', 'indianapolis'],
  ['interlagos', 'Interlagos', undefined, 'BR', 'interlagos'],
  ['interlagos_1991', 'Interlagos', '1991', 'BR', 'interlagos'],
  ['interlagos_1993', 'Interlagos', '1993', 'BR', 'interlagos'],
  ['interlagos_historic', 'Interlagos', 'Historic', 'BR', 'interlagos'],
  ['interlagos_historic_outer', 'Interlagos', 'Historic outer', 'BR', 'interlagos'],
  ['interlagos_scb', 'Interlagos', 'SCB', 'BR', 'interlagos'],
  ['interlagoskart1', 'Interlagos (kart)', 'Kart 1', 'BR'],
  ['interlagoskart2', 'Interlagos (kart)', 'Kart 2', 'BR'],
  ['interlagoskart3', 'Interlagos (kart)', 'Kart 3', 'BR'],
  ['jacarepagua2005', 'Jacarepaguá', '2005', 'BR'],
  ['jacarepagua_historic', 'Jacarepaguá', 'Historic', 'BR'],
  ['jacarepaguaoval', 'Jacarepaguá', 'Oval', 'BR'],
  ['jacarepaguascb', 'Jacarepaguá', 'SCB', 'BR'],
  ['jacarepaguashort', 'Jacarepaguá', 'Short', 'BR'],
  ['jerez_1988', 'Jerez', '1988', 'ES'],
  ['jerez_2019', 'Jerez', '2019', 'ES'],
  ['jerez_standard', 'Jerez', 'Standard', 'ES'],
  ['kansai_classic', 'Kansai', 'Classic', 'JP'],
  ['kansai_east', 'Kansai', 'East', 'JP'],
  ['kansai_gp', 'Kansai', 'GP', 'JP'],
  ['kansai_west', 'Kansai', 'West', 'JP'],
  ['kyalami_2019', 'Kyalami', '2019', 'ZA', 'kyalami'],
  ['kyalami_historic', 'Kyalami', 'Historic', 'ZA', 'kyalami'],
  ['laguna_seca_2020', 'Laguna Seca', '2020', 'US', 'laguna-seca'],
  ['le_mans_24h', 'Circuit de la Sarthe (Le Mans)', '24h', 'FR', 'le-mans'],
  ['le_mans_bugatti', 'Circuit de la Sarthe (Le Mans)', 'Bugatti', 'FR'],
  ['londrina', 'Londrina', undefined, 'BR'],
  ['londrina_long', 'Londrina', 'Long', 'BR'],
  ['londrinakart1', 'Londrina (kart)', 'Kart 1', 'BR'],
  ['londrinakart2', 'Londrina (kart)', 'Kart 2', 'BR'],
  ['long_beach', 'Long Beach', undefined, 'US'],
  ['montrealhistoric', 'Circuit Gilles Villeneuve (Montreal)', 'Historic', 'CA', 'montreal'],
  ['montrealhistoric_1991', 'Circuit Gilles Villeneuve (Montreal)', 'Historic 1991', 'CA', 'montreal'],
  ['montrealmodern', 'Circuit Gilles Villeneuve (Montreal)', 'Modern', 'CA', 'montreal'],
  ['monza_1971', 'Monza', '1971', 'IT', 'monza'],
  ['monza_1971_10k', 'Monza', '1971 10 km', 'IT', 'monza'],
  ['monza_1971_10knc', 'Monza', '1971 10 km (no chicane)', 'IT', 'monza'],
  ['monza_1971_junior', 'Monza', '1971 junior', 'IT', 'monza'],
  ['monza_1991', 'Monza', '1991', 'IT', 'monza'],
  ['monza_2020', 'Monza', '2020', 'IT', 'monza'],
  ['monza_2020_junior', 'Monza', '2020 junior', 'IT', 'monza'],
  ['mosport', 'Canadian Tire Motorsport Park (Mosport)', undefined, 'CA'],
  ['nordschleife_2020', 'Nürburgring Nordschleife', '2020', 'DE', 'nordschleife'],
  ['nordschleife_2020_24hr', 'Nürburgring Nordschleife', '2020 24h', 'DE', 'nordschleife'],
  ['nurb_1971_beton', 'Nürburgring', '1971 Gesamtstrecke (Beton)', 'DE', 'nordschleife'],
  ['nurb_1971_gesamt', 'Nürburgring', '1971 Gesamtstrecke', 'DE', 'nordschleife'],
  ['nurb_1971_nords', 'Nürburgring Nordschleife', '1971', 'DE', 'nordschleife'],
  ['nurb_1971_suds', 'Nürburgring Südschleife', '1971', 'DE'],
  ['nurb_2020_rx', 'Nürburgring', '2020 rallycross', 'DE', 'nurburgring-gp'],
  ['nurb_gp_2020', 'Nürburgring GP', '2020', 'DE', 'nurburgring-gp'],
  ['nurb_gp_2020_sprint', 'Nürburgring GP', '2020 sprint', 'DE', 'nurburgring-gp'],
  ['nurb_gp_2020_sprint_s', 'Nürburgring GP', '2020 sprint (S)', 'DE', 'nurburgring-gp'],
  ['nurb_gp_2020_veedol', 'Nürburgring GP', '2020 Veedol', 'DE', 'nurburgring-gp'],
  ['ortona', 'Ortona', 'Kart 1', 'BR'],
  ['ortona2', 'Ortona', 'Kart 2', 'BR'],
  ['ortona3', 'Ortona', 'Kart 3', 'BR'],
  ['ortona4', 'Ortona', 'Kart 4', 'BR'],
  ['oultonpark', 'Oulton Park', 'International', 'GB', 'oulton'],
  ['oultonparkclassic', 'Oulton Park', 'Classic', 'GB', 'oulton'],
  ['oultonparkfosters', 'Oulton Park', 'Fosters', 'GB', 'oulton'],
  ['oultonparkisland', 'Oulton Park', 'Island', 'GB', 'oulton'],
  ['road_america', 'Road America', undefined, 'US', 'road-america'],
  ['road_america_rcb', 'Road America', 'RCB', 'US', 'road-america'],
  ['road_atlanta', 'Road Atlanta', undefined, 'US', 'road-atlanta'],
  ['road_atlanta_moto', 'Road Atlanta', 'Motorcycle', 'US', 'road-atlanta'],
  ['salvador', 'Salvador Street Circuit', undefined, 'BR'],
  ['santacruz', 'Santa Cruz do Sul', undefined, 'BR'],
  ['sebring', 'Sebring', undefined, 'US', 'sebring'],
  ['sebring_club', 'Sebring', 'Club', 'US', 'sebring'],
  ['sebring_school', 'Sebring', 'School', 'US', 'sebring'],
  ['silverstone_1975', 'Silverstone', '1975', 'GB', 'silverstone'],
  ['silverstone_1975nc', 'Silverstone', '1975 (no chicane)', 'GB', 'silverstone'],
  ['silverstone_1991', 'Silverstone', '1991', 'GB', 'silverstone'],
  ['silverstone_2001', 'Silverstone', '2001 GP', 'GB', 'silverstone'],
  ['silverstone_2001_intl', 'Silverstone', '2001 International', 'GB', 'silverstone'],
  ['silverstone_2001_nat', 'Silverstone', '2001 National', 'GB', 'silverstone'],
  ['silverstone_2019', 'Silverstone', '2019 GP', 'GB', 'silverstone'],
  ['silverstone_intl_2019', 'Silverstone', '2019 International', 'GB', 'silverstone'],
  ['silverstone_natl_2019', 'Silverstone', '2019 National', 'GB', 'silverstone'],
  ['snetterton2019_100', 'Snetterton', '100', 'GB', 'snetterton'],
  ['snetterton2019_200', 'Snetterton', '200', 'GB', 'snetterton'],
  ['snetterton2019_300', 'Snetterton', '300', 'GB', 'snetterton'],
  ['spa-francorchamps_1970', 'Spa-Francorchamps', '1970', 'BE', 'spa'],
  ['spa-francorchamps_1970_nc', 'Spa-Francorchamps', '1970 (no chicane)', 'BE', 'spa'],
  ['spa-francorchamps_1993', 'Spa-Francorchamps', '1993', 'BE', 'spa'],
  ['spa-francorchamps_2020', 'Spa-Francorchamps', '2020', 'BE', 'spa'],
  ['spa-francorchamps_2022', 'Spa-Francorchamps', '2022', 'BE', 'spa'],
  ['spa-francorchamps_2022_rx', 'Spa-Francorchamps', '2022 rallycross', 'BE', 'spa'],
  ['speedland1', 'Speedland', 'Layout 1'],
  ['speedland2', 'Speedland', 'Layout 2'],
  ['speedland3', 'Speedland', 'Layout 3'],
  ['speedland4', 'Speedland', 'Layout 4'],
  ['spielberg_gp', 'Red Bull Ring (Spielberg)', 'GP', 'AT', 'red-bull-ring'],
  ['spielberg_historic', 'Red Bull Ring (Spielberg)', 'Historic', 'AT', 'red-bull-ring'],
  ['spielberg_short', 'Red Bull Ring (Spielberg)', 'Short', 'AT', 'red-bull-ring'],
  ['spielberg_vintage', 'Red Bull Ring (Spielberg)', 'Vintage', 'AT', 'red-bull-ring'],
  ['taruma', 'Tarumã', undefined, 'BR'],
  ['tarumac', 'Tarumã', 'Layout C', 'BR'],
  ['termas_rio_hondo', 'Termas de Río Hondo', undefined, 'AR'],
  ['tykki_dirt1', 'Tykki', 'Dirt 1', 'FI'],
  ['tykki_dirt2', 'Tykki', 'Dirt 2', 'FI'],
  ['tykki_rx', 'Tykki', 'Rallycross', 'FI'],
  ['tykki_tarmac', 'Tykki', 'Tarmac', 'FI'],
  ['velocitta', 'Velocitta', undefined, 'BR'],
  ['velocittacd', 'Velocitta', 'CD', 'BR'],
  ['velocittatd', 'Velocitta', 'TD', 'BR'],
  ['velopark', 'Velopark', undefined, 'BR'],
  ['velopark2', 'Velopark', 'Layout 2', 'BR'],
  ['virginiafull', 'Virginia International Raceway', 'Full', 'US'],
  ['virginiagrand', 'Virginia International Raceway', 'Grand', 'US'],
  ['virginianorth', 'Virginia International Raceway', 'North', 'US'],
  ['virginiapatriot', 'Virginia International Raceway', 'Patriot', 'US'],
  ['virginiasouth', 'Virginia International Raceway', 'South', 'US'],
  ['watkins_glen', 'Watkins Glen', 'GP', 'US', 'watkins-glen'],
  ['watkins_glen_gpil', 'Watkins Glen', 'GP inner loop', 'US', 'watkins-glen'],
  ['watkins_glen_s', 'Watkins Glen', 'Short', 'US', 'watkins-glen'],
  ['watkins_glen_sil', 'Watkins Glen', 'Short inner loop', 'US', 'watkins-glen']
]

export const AMS2_LAYOUTS: Ams2Layout[] = ROWS.map(([file, name, layout, country, circuit]) => ({ file, name, layout, country, circuit }))
const BY_FILE = new Map(AMS2_LAYOUTS.map((l) => [l.file, l]))

const SEASON = /^(spr|sum|aut|win)_/
const NON_TRACK = new Set(['commontreetextures', 'livegrassmeshes'])

export interface Ams2FileClass {
  /** Lower-case stem with any seasonal prefix removed. */
  layout: string
  kind: 'layout' | 'physics' | 'group' | 'other'
  seasonal: boolean
}

/** Classifies one .bff file name from Pakfiles/TRACKS. */
export function classifyAms2File(fileName: string): Ams2FileClass | null {
  if (!/\.bff$/i.test(fileName)) return null
  let stem = fileName.replace(/\.bff$/i, '').toLowerCase()
  const seasonal = SEASON.test(stem)
  if (seasonal) stem = stem.replace(SEASON, '')
  if (NON_TRACK.has(stem)) return { layout: stem, kind: 'other', seasonal }
  if (/\[group\]$/.test(stem)) return { layout: stem.replace(/\[group\]$/, ''), kind: 'group', seasonal }
  if (/_physics$/.test(stem)) return { layout: stem.replace(/_physics$/, ''), kind: 'physics', seasonal }
  return { layout: stem, kind: 'layout', seasonal }
}

/** Display name for a layout file: catalogue entry, or a readable name generated from the file. */
export function ams2LayoutName(file: string): Ams2Layout {
  const known = BY_FILE.get(file.toLowerCase())
  if (known) return known
  const words = file.toLowerCase().replace(/-/g, ' ').split(/[_\s]+/).filter(Boolean)
  // split a trailing layout token (year / short word) when the leading part is known
  const name = words.map((w) => (/^\d+$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
  return { file: file.toLowerCase(), name }
}

export const ams2KnownLayout = (file: string) => BY_FILE.has(file.toLowerCase())
