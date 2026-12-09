// Legends Challenge catalogue: the stock (vanilla, incl. official DLC) layouts each sim ships, and
// which Wikipedia infobox layout each one corresponds to.
//
// `wiki` is the exact layout label as it appears in the venue's Wikipedia infobox (parsed by
// infobox.ts). It is set only when the sim layout and the documented layout are the same
// configuration *and era*; a historic or variant layout that isn't documented gets `null` and the
// UI shows "No verified record". `len` is the sim layout's length in metres where it is published
// (used by tests to check that the matched record is for a layout of the same length).
import type { SimId } from '../types'
import { AMS2_LAYOUTS } from '../tracklib/ams2'

export interface SimLayout {
  sim: SimId
  venue: string
  layout?: string
  /** Folder / file / track ids this layout is known by in the sim (for matching sessions). */
  ids: string[]
  wiki: string | null
  len?: number
}

type Row = [venue: string, layout: string | undefined, ids: string[], wiki: string | null, len?: number]
const rows = (sim: SimId, r: Row[]): SimLayout[] => r.map(([venue, layout, ids, wiki, len]) => ({ sim, venue, layout, ids, wiki, len }))

// Frequently used labels (exact infobox text)
const L = {
  brandsGP: 'Grand Prix Circuit (2003–present)', brandsIndy: 'Indy Circuit (2003–present)',
  silGP: 'Arena Grand Prix Circuit (2011–present)', silIntl: 'International Circuit (2010–present)', silNat: 'National Circuit (1997–present)',
  monza: 'Modern Grand Prix Circuit (2000–present)', monzaJr: 'Junior Course (1959–present)',
  monza71: 'Grand Prix Circuit (1955–1959, 1962–1971) Motorcycle Circuit (1955–1973)', monza10k: 'Combined Course (1955–1971)',
  spa: 'Grand Prix Circuit (2007–present)', imola: 'Grand Prix Circuit (2008–present)', mugello: 'Grand Prix Circuit (1974–present)',
  nords: 'Nordschleife (1983–present)', n24: '24 Hours Circuit – Combined GP Circuit without Mercedes-Arena (2002–present)',
  nGP: 'GP-Strecke (2001–present)', nSprint: 'Sprint Circuit (2002–present)',
  rbr1624: 'Red Bull Ring Grand Prix Circuit (August 2016–2024)', rbr25: 'Red Bull Ring Grand Prix Circuit (2025–present)', rbrNat: 'Südschleife National Circuit (1996–present)',
  laguna: 'Grand Prix Circuit (1996–present)', zand20: 'Grand Prix Circuit (2020–present)', zand99: 'Grand Prix Circuit (1999–2019)',
  bcn0720: 'Grand Prix Circuit (2007–2020) & Motorcycle Circuit (2016–2017)', bcnNoChic: 'Grand Prix Circuit without Chicane (2021–present)', bcnChic: 'Grand Prix Circuit with Chicane (2021–present)',
  hun: 'Grand Prix Circuit (2003–present)', kyalami: 'Grand Prix Circuit (2015–present)', bathurst: 'Full Circuit (1987–present)',
  suzuka: 'Grand Prix Circuit (2003–present)', oultonIntl: 'International Circuit (2003–present)', doningtonGP: 'Grand Prix Circuit (1986–present)',
  snet300: 'Snetterton 300 Circuit (2011–present)', cota: 'Grand Prix Circuit (2012–present)', indyRC: 'Grand Prix Road Course (2014–present)',
  wgInner: 'Grand Prix Circuit (with Inner Loop Chicane) (1992–present)', valencia: 'Grand Prix Circuit (1999–present)',
  misano: 'Grand Prix Circuit (2008–present)', zolder: 'Grand Prix Circuit (2002–present)', sebring: 'GP Road Course (8th variation) (1999–present)',
  roadAmerica: 'Grand Prix Course (1955–present)', roadAtlanta: 'Grand Prix Circuit (1998–present)', limeRock: 'Grand Prix Circuit (1957–present)',
  fuji: '4th and current configuration (2005–present)', interlagos: 'Grand Prix Circuit (5th Variation) (1999–present)',
  lemans: 'Circuit des 24 Heures du Mans (2018–present)', portimao: 'Grand Prix Circuit (2008–present)', bahrain: 'Grand Prix Circuit (2005–present)',
  lusail: 'Grand Prix Circuit (2023–present)', okayama: 'Grand Prix Circuit (1990–present)', montreal: 'Grand Prix Circuit (2002–present)',
  hockGP: 'Grand Prix Circuit (2002–present)', daytonaRC: 'Sports Car Course (1985–present)', vir: 'Full Course (1957–1974, 2000–present)',
  midohio: 'Second Road Course (1990–present)'
}

// Assetto Corsa — Kunos content (base game + official DLC). Lengths from the game's ui_track.json
// where they match the published circuit length.
const AC: Row[] = [
  ['barcelona', 'GP', ['ks_barcelona/layout_gp'], L.bcn0720, 4655],
  ['barcelona', 'Moto', ['ks_barcelona/layout_moto'], 'Motorcycle Circuit (1995–2016) & Grand Prix Circuit (1995–2003)'],
  ['brands', 'GP', ['ks_brands_hatch/gp'], L.brandsGP, 3908],
  ['brands', 'Indy', ['ks_brands_hatch/indy'], L.brandsIndy, 1929],
  ['imola', undefined, ['imola'], L.imola, 4909],
  ['laguna', undefined, ['ks_laguna_seca'], L.laguna, 3602],
  ['magione', undefined, ['magione'], 'Full Circuit (1994–present)', 2507],
  ['monza', undefined, ['monza'], L.monza, 5793],
  ['monza', '1966 Road', ['ks_monza66/road'], L.monza71],
  ['monza', '1966 Full (10 km)', ['ks_monza66/full'], L.monza10k],
  ['monza', '1966 Junior', ['ks_monza66/junior'], L.monzaJr],
  ['mugello', undefined, ['mugello'], L.mugello, 5245],
  ['nurburgring', 'Nordschleife', ['ks_nordschleife/nordschleife'], L.nords, 20832],
  ['nurburgring', 'Nordschleife Endurance (24h)', ['ks_nordschleife/endurance'], L.n24],
  ['nurburgring', 'Nordschleife Endurance Cup', ['ks_nordschleife/endurance_cup'], null],
  ['nurburgring', 'Nordschleife Touristenfahrten', ['ks_nordschleife/touristenfahrten'], null],
  ['nurburgring', 'GP A', ['ks_nurburgring/layout_gp_a'], L.nGP, 5148],
  ['nurburgring', 'GP B', ['ks_nurburgring/layout_gp_b'], null],
  ['nurburgring', 'Sprint A', ['ks_nurburgring/layout_sprint_a'], L.nSprint],
  ['nurburgring', 'Sprint B', ['ks_nurburgring/layout_sprint_b'], null],
  ['redbullring', 'GP', ['ks_red_bull_ring/layout_gp'], L.rbr1624, 4318],
  ['redbullring', 'National', ['ks_red_bull_ring/layout_national'], L.rbrNat],
  ['silverstone', 'GP', ['ks_silverstone/gp'], L.silGP, 5891],
  ['silverstone', 'International', ['ks_silverstone/international'], L.silIntl],
  ['silverstone', 'National', ['ks_silverstone/national'], L.silNat],
  ['silverstone', '1967', ['ks_silverstone1967'], 'Grand Prix Circuit (1952–1974) Motorcycling Circuit (1952–1986)'],
  ['spa', undefined, ['spa'], L.spa, 7004],
  ['vallelunga', 'Extended', ['ks_vallelunga/extended_circuit'], 'International Circuit (2005–present)', 4085],
  ['vallelunga', 'Club', ['ks_vallelunga/club_circuit'], 'Club Circuit (1971–present)'],
  ['vallelunga', 'Classic', ['ks_vallelunga/classic_circuit'], 'Historic International Circuit (2005–present) International Circuit (1971–2004)'],
  ['zandvoort', undefined, ['ks_zandvoort'], L.zand99],
  ['trento', 'Hillclimb', ['trento-bondone'], null],
  ['highlands', 'Long', ['ks_highlands/layout_long'], null],
  ['highlands', 'Short', ['ks_highlands/layout_short'], null],
  ['highlands', 'Int', ['ks_highlands/layout_int'], null],
  ['blackcat', 'Long', ['ks_black_cat_county/layout_long'], null],
  ['blackcat', 'Short', ['ks_black_cat_county/layout_short'], null],
  ['acdrift', undefined, ['drift'], null]
]

// Assetto Corsa Competizione — official track list (base + DLC); single layouts.
const ACC: Row[] = [
  ['monza', undefined, ['monza'], L.monza, 5793], ['zolder', undefined, ['zolder'], L.zolder, 4011], ['brands', 'GP', ['brands_hatch'], L.brandsGP, 3908],
  ['silverstone', 'GP', ['silverstone'], L.silGP, 5891], ['paulricard', undefined, ['paul_ricard'], null], ['misano', undefined, ['misano'], L.misano, 4226],
  ['spa', undefined, ['spa'], L.spa, 7004], ['nurburgring', 'GP', ['nurburgring'], L.nGP, 5148], ['barcelona', 'GP', ['barcelona'], L.bcn0720, 4655],
  ['hungaroring', undefined, ['hungaroring'], L.hun, 4381], ['zandvoort', undefined, ['zandvoort'], L.zand99], ['kyalami', undefined, ['kyalami'], L.kyalami],
  ['bathurst', undefined, ['mount_panorama'], L.bathurst, 6213], ['suzuka', 'GP', ['suzuka'], L.suzuka, 5807], ['laguna', undefined, ['laguna_seca'], L.laguna, 3602],
  ['imola', undefined, ['imola'], L.imola, 4909], ['oulton', 'International', ['oulton_park'], L.oultonIntl, 4307], ['donington', 'GP', ['donington'], L.doningtonGP, 4020],
  ['snetterton', '300', ['snetterton'], L.snet300, 4779], ['cota', 'GP', ['cota'], L.cota, 5513], ['indianapolis', 'Road course', ['indianapolis'], L.indyRC],
  ['watkins', 'GP (Inner Loop)', ['watkins_glen'], L.wgInner, 5552], ['valencia', undefined, ['valencia'], L.valencia, 4005], ['redbullring', 'GP', ['red_bull_ring'], L.rbr1624, 4318],
  ['nurburgring', '24h (Nordschleife + GP)', ['nurburgring_24h'], L.n24]
]

// Automobilista 2 — mapped from the built-in pak catalogue (ams2.ts). Key = pak file stem.
const AMS2_MAP: Record<string, [venue: string, wiki: string | null]> = {
  adelaide_historic: ['adelaide', 'Formula One Grand Prix Circuit (1985–1995, 2000)'], adelaide_modern: ['adelaide', 'Supercars Circuit (1999–2026)'],
  ascurra_dirt: ['ascurra', null], ascurra_rx: ['ascurra', null], azure_circuit: ['azure', null], azure_circuit_2021: ['azure', null],
  barcelona_1991: ['barcelona', 'Original Layout (1991–1993)'], barcelona_gp: ['barcelona', L.bcnChic], barcelona_gp_nc: ['barcelona', L.bcnNoChic],
  barcelona_natl_nc: ['barcelona', null], barcelona_rx: ['barcelona', null],
  bathurst_1983: ['bathurst', 'Original Circuit (1938–1986)'], bathurst_2020: ['bathurst', L.bathurst],
  brandshatch_gp: ['brands', L.brandsGP], brandshatch_indy: ['brands', L.brandsIndy],
  brasilia: ['brasilia', 'Original Full Circuit (1974–2014)'], brasilia_outer: ['brasilia', 'Original Outer Circuit (1974–2014)'],
  buenos_aires_6: ['buenosaires', 'No. 6 circuit (1972–present)'], buenos_aires_6t: ['buenosaires', null], buenos_aires_7: ['buenosaires', 'No. 7 circuit (1972–present)'],
  buenos_aires_8: ['buenosaires', 'No. 8 circuit (1972–present)'], buenos_aires_9: ['buenosaires', 'No. 9 circuit (1972–present)'],
  buenos_aires_12: ['buenosaires', 'No. 12 circuit (1972–present)'], buenos_aires_15: ['buenosaires', 'No. 15 circuit (1972–present)'],
  buskerud_long: ['buskerud', null], buskerud_short: ['buskerud', null], cadwellpark: ['cadwell', 'Full Circuit (1961–present)'],
  campogrande: ['campogrande', 'Full Circuit (2009–present)'], cascavel: ['cascavel', null], cleveland_gp: ['cleveland', null],
  cordoba: ['cordoba', null], cordoba_gp: ['cordoba', null], cordoba_natl: ['cordoba', null],
  curitiba: ['curitiba', 'Full Circuit (1988–2022)'], curitiba_outer: ['curitiba', 'Outer Circuit (1988–2022)'],
  curvelo: ['curvelo', 'Full Circuit (2016–present)'], curvelob: ['curvelo', null],
  daytona: ['daytona', 'NASCAR Tri-Oval (1959–present)'], daytona_circuit: ['daytona', L.daytonaRC], daytona_nascar_road: ['daytona', 'NASCAR Road Course (2020–2021)'],
  donington_gp: ['donington', L.doningtonGP], donington_nat: ['donington', 'National Circuit with realigned Goddards Chicane (2010–present)'],
  estoril_1988: ['estoril', 'Grand Prix Circuit (1972–1993)'], estoril_2019: ['estoril', 'Grand Prix Circuit (2000–present)'], estoril_2019_t: ['estoril', 'Tanque Circuit (2018–present)'],
  fontana_oval: ['fontana', 'D-shaped oval (1997–2023)'], fontana_scc: ['fontana', 'Sports Car Course (2001–2023)'], foz_rx: ['foz', null], galeao_airport: ['galeao', null],
  gateway_oval: ['gateway', 'Oval (1997–present)'], gateway_rc1: ['gateway', 'Infield Road Course 1 (1997–present)'], gateway_rc2: ['gateway', 'Infield Road Course 2 (2019–present)'],
  goiania: ['goiania', 'Mixed Grand Prix Circuit (1974–present)'], goianiaouter: ['goiania', 'External Circuit (1974–present)'], goianiashort: ['goiania', 'Short Circuit (1974–present)'],
  granja_viana_csp2: ['granjaviana', null], granja_viana_kgv101: ['granjaviana', null], granja_viana_kgv102: ['granjaviana', null], granja_viana_kgv121: ['granjaviana', null],
  guapore: ['guapore', 'Vitacir Paludo Circuit (1976–present)'],
  hockenheim_1977: ['hockenheim', 'Hockenheimring (1970–1981)'], hockenheim_1988: ['hockenheim', 'Hockenheimring (1982–1991)'], hockenheim_1988_short: ['hockenheim', 'Short Circuit (1966–2001)'],
  hockenheim_2001: ['hockenheim', 'Hockenheimring (1994–2001)'], hockenheim_gp: ['hockenheim', L.hockGP], hockenheim_national: ['hockenheim', 'National Circuit (2002–present)'],
  hockenheim_rx: ['hockenheim', null], hockenheim_shorta: ['hockenheim', null], hockenheim_shortb: ['hockenheim', null],
  ibarra: ['ibarra', 'Current Circuit (1983–present)'], ibarra_r: ['ibarra', null],
  imola: ['imola', L.imola], imola_01: ['imola', 'Grand Prix Circuit (1995–2006)'], imola_72: ['imola', 'Original Grand Prix Circuit (1953–1972)'], imola_88: ['imola', 'Grand Prix Circuit (1980–1994)'],
  indianapolis_2022_oval: ['indianapolis', 'Rectangular Oval Track (1909–present)'], indianapolis_2022_rc: ['indianapolis', L.indyRC],
  interlagos: ['interlagos', L.interlagos], interlagos_1991: ['interlagos', 'Grand Prix Circuit (3rd Variation) (1990–1995)'], interlagos_1993: ['interlagos', 'Grand Prix Circuit (3rd Variation) (1990–1995)'],
  interlagos_historic: ['interlagos', 'Original Grand Prix Circuit (1940–1979)'], interlagos_historic_outer: ['interlagos', null], interlagos_scb: ['interlagos', 'Stock Car Circuit with Chicane (2011–2017)'],
  interlagoskart1: ['interlagoskart', null], interlagoskart2: ['interlagoskart', null], interlagoskart3: ['interlagoskart', null],
  jacarepagua2005: ['jacarepagua', 'Modified Grand Prix Circuit (1996–2005)'], jacarepagua_historic: ['jacarepagua', 'Original Grand Prix Circuit (1978–1995)'],
  jacarepaguaoval: ['jacarepagua', 'Emerson Fittipaldi Speedway (1996–2005)'], jacarepaguascb: ['jacarepagua', null], jacarepaguashort: ['jacarepagua', 'Short Circuit (1996–2012)'],
  jerez_1988: ['jerez', 'Grand Prix Circuit (1985–1991)'], jerez_2019: ['jerez', 'Grand Prix Circuit (1994–present)'], jerez_standard: ['jerez', null],
  kansai_classic: ['kansai', null], kansai_east: ['kansai', null], kansai_gp: ['kansai', null], kansai_west: ['kansai', null],
  kyalami_2019: ['kyalami', L.kyalami], kyalami_historic: ['kyalami', 'Grand Prix Circuit (1968–1988)'],
  laguna_seca_2020: ['laguna', L.laguna], le_mans_24h: ['lemans', L.lemans], le_mans_bugatti: ['bugatti', null],
  londrina: ['londrina', null], londrina_long: ['londrina', null], londrinakart1: ['londrinakart', null], londrinakart2: ['londrinakart', null], long_beach: ['longbeach', 'Grand Prix Circuit (2000–present)'],
  montrealhistoric: ['montreal', 'Grand Prix Circuit (1988–1993)'], montrealhistoric_1991: ['montreal', 'Grand Prix Circuit (1988–1993)'], montrealmodern: ['montreal', L.montreal],
  monza_1971: ['monza', L.monza71], monza_1971_10k: ['monza', L.monza10k], monza_1971_10knc: ['monza', null], monza_1971_junior: ['monza', L.monzaJr],
  monza_1991: ['monza', 'Grand Prix Circuit (1976–1993)'], monza_2020: ['monza', L.monza], monza_2020_junior: ['monza', L.monzaJr],
  mosport: ['mosport', 'Clockwise Grand Prix Circuit (1961–present)'],
  nordschleife_2020: ['nurburgring', L.nords], nordschleife_2020_24hr: ['nurburgring', L.n24],
  nurb_1971_beton: ['nurburgring', null], nurb_1971_gesamt: ['nurburgring', 'Gesamtstrecke (1927–1982)'], nurb_1971_nords: ['nurburgring', 'Nordschleife (1971–1982)'],
  nurb_1971_suds: ['nurburgring', 'Südschleife (1927–1982)'], nurb_2020_rx: ['nurburgring', null], nurb_gp_2020: ['nurburgring', L.nGP],
  nurb_gp_2020_sprint: ['nurburgring', L.nSprint], nurb_gp_2020_sprint_s: ['nurburgring', null], nurb_gp_2020_veedol: ['nurburgring', null],
  ortona: ['ortona', null], ortona2: ['ortona', null], ortona3: ['ortona', null], ortona4: ['ortona', null],
  oultonpark: ['oulton', L.oultonIntl], oultonparkclassic: ['oulton', null], oultonparkfosters: ['oulton', 'Fosters Circuit (1975–present)'], oultonparkisland: ['oulton', 'Island Circuit (2003–present)'],
  road_america: ['roadamerica', L.roadAmerica], road_america_rcb: ['roadamerica', null], road_atlanta: ['roadatlanta', L.roadAtlanta], road_atlanta_moto: ['roadatlanta', 'Motorcycle Circuit (2008–present)'],
  salvador: ['salvador', null], santacruz: ['santacruz', 'Full Circuit (2005–present)'],
  sebring: ['sebring', L.sebring], sebring_club: ['sebring', 'Johnson Club Circuit (1998–present)'], sebring_school: ['sebring', 'School Circuit (1998–present)'],
  silverstone_1975: ['silverstone', 'Grand Prix Circuit (1975–1986)'], silverstone_1975nc: ['silverstone', null], silverstone_1991: ['silverstone', 'Bridge Grand Prix Circuit (1991–1994)'],
  silverstone_2001: ['silverstone', 'Bridge Grand Prix Circuit (1997–2010)'], silverstone_2001_intl: ['silverstone', null], silverstone_2001_nat: ['silverstone', L.silNat],
  silverstone_2019: ['silverstone', L.silGP], silverstone_intl_2019: ['silverstone', L.silIntl], silverstone_natl_2019: ['silverstone', L.silNat],
  snetterton2019_100: ['snetterton', 'Snetterton 100 Circuit (2011–present)'], snetterton2019_200: ['snetterton', 'Snetterton 200 Circuit (2011–present)'], snetterton2019_300: ['snetterton', L.snet300],
  'spa-francorchamps_1970': ['spa', 'Old Circuit (1940–1978)'], 'spa-francorchamps_1970_nc': ['spa', null], 'spa-francorchamps_1993': ['spa', 'Grand Prix Circuit (1981–1993)'],
  'spa-francorchamps_2020': ['spa', L.spa], 'spa-francorchamps_2022': ['spa', L.spa], 'spa-francorchamps_2022_rx': ['spa', null],
  speedland1: ['speedland', null], speedland2: ['speedland', null], speedland3: ['speedland', null], speedland4: ['speedland', null],
  spielberg_gp: ['redbullring', L.rbr1624], spielberg_historic: ['redbullring', 'Österreichring (with Hella Licht chicane) (1977–1987)'], spielberg_short: ['redbullring', null],
  spielberg_vintage: ['redbullring', 'Österreichring (Original Circuit) (1969–1976)'],
  taruma: ['taruma', 'Full Circuit (1970–present)'], tarumac: ['taruma', null], termas_rio_hondo: ['termas', 'Grand Prix Circuit (2013–present)'],
  tykki_dirt1: ['tykki', null], tykki_dirt2: ['tykki', null], tykki_rx: ['tykki', null], tykki_tarmac: ['tykki', null],
  velocitta: ['velocitta', null], velocittacd: ['velocitta', null], velocittatd: ['velocitta', null], velopark: ['velopark', 'Full Circuit (2010–present)'], velopark2: ['velopark', null],
  virginiafull: ['vir', L.vir], virginiagrand: ['vir', null], virginianorth: ['vir', 'North Course (2000–present)'], virginiapatriot: ['vir', 'Patriot Course (2003–present)'], virginiasouth: ['vir', 'South Course (2000–present)'],
  watkins_glen: ['watkins', null], watkins_glen_gpil: ['watkins', L.wgInner], watkins_glen_s: ['watkins', null], watkins_glen_sil: ['watkins', 'Short Circuit (with Inner Loop Chicane) (1992–present)']
}
const AMS2: SimLayout[] = AMS2_LAYOUTS.map((l) => {
  const m = AMS2_MAP[l.file]
  return { sim: 'ams2' as SimId, venue: m?.[0] ?? 'unknown', layout: l.layout, ids: [l.file], wiki: m?.[1] ?? null }
})

// iRacing — the base/popular list built into the app (venue level, default road layout).
const IRACING: Row[] = [
  ['limerock', undefined, ['limerock'], L.limeRock, 2462], ['laguna', undefined, ['lagunaseca'], L.laguna, 3602], ['okayama', 'Full', ['okayama'], L.okayama, 3703],
  ['summitpoint', undefined, ['summit'], 'Summit Point Main Circuit (1970–present)'], ['charlotte', 'Oval', ['charlotte'], 'Quad Oval (1960–present)'],
  ['daytona', 'Oval', ['daytona'], 'NASCAR Tri-Oval (1959–present)'], ['oranpark', 'Grand Prix', ['oranpark'], 'Grand Prix Circuit (1985–2010)'],
  ['tsukuba', '2000 Full', ['tsukuba'], 'Car Circuit (1970–present)'], ['roadatlanta', 'Full', ['roadatlanta'], L.roadAtlanta, 4088],
  ['vir', 'Full', ['virginia'], L.vir], ['snm', 'Oval', ['southernnational'], 'Oval (1993–present)'], ['concord', 'Oval', ['concord'], 'Half-mile oval'],
  ['rudskogen', undefined, ['rudskogen'], 'Full Circuit (2012–present)'], ['spa', 'Grand Prix', ['spa'], L.spa, 7004], ['monza', 'Grand Prix', ['monza'], L.monza, 5793],
  ['silverstone', 'Grand Prix', ['silverstone'], L.silGP, 5891], ['brands', 'Grand Prix', ['brandshatch'], L.brandsGP, 3908], ['donington', 'Grand Prix', ['donington'], L.doningtonGP, 4020],
  ['oulton', 'International', ['oultonpark'], L.oultonIntl, 4307], ['snetterton', '300', ['snetterton'], L.snet300, 4779], ['suzuka', 'Grand Prix', ['suzuka'], L.suzuka, 5807],
  ['nurburgring', 'Nordschleife', ['nurburgring nordschleife'], L.nords, 20832], ['nurburgring', 'Grand-Prix-Strecke', ['nurburgring gp'], L.nGP, 5148],
  ['watkins', 'Boot (Inner Loop)', ['watkinsglen'], null], ['roadamerica', 'Full', ['roadamerica'], L.roadAmerica, 6515], ['sebring', 'International', ['sebring'], L.sebring, 6019],
  ['bathurst', undefined, ['bathurst'], L.bathurst, 6213], ['zandvoort', 'Grand Prix', ['zandvoort'], L.zand20, 4259], ['imola', 'Grand Prix', ['imola'], L.imola, 4909],
  ['redbullring', 'Grand Prix', ['redbullring'], L.rbr1624, 4318], ['barcelona', 'Grand Prix', ['barcelona'], null], ['fuji', 'Grand Prix', ['fuji'], L.fuji, 4563]
]

// F1 games (current F1 calendar layouts).
const F1: Row[] = [
  ['melbourne', undefined, ['melbourne'], 'Grand Prix Circuit (2021–present)', 5278], ['paulricard', undefined, ['paul ricard'], 'Current layout with Mistral chicane (1C-V2) (2005–present)', 5842],
  ['shanghai', undefined, ['shanghai'], 'Grand Prix Circuit (2004–present)', 5451], ['bahrain', undefined, ['sakhir'], L.bahrain, 5412], ['barcelona', undefined, ['catalunya'], L.bcnNoChic, 4657],
  ['monaco', undefined, ['monaco'], 'Grand Prix Circuit (2015–present) (Tabac slightly moved)', 3337], ['montreal', undefined, ['montreal'], L.montreal, 4361],
  ['silverstone', 'GP', ['silverstone'], L.silGP, 5891], ['hockenheim', undefined, ['hockenheim'], L.hockGP, 4574], ['hungaroring', undefined, ['hungaroring'], L.hun, 4381],
  ['spa', undefined, ['spa'], L.spa, 7004], ['monza', undefined, ['monza'], L.monza, 5793], ['singapore', undefined, ['singapore'], 'Grand Prix Circuit (2025–present)'],
  ['suzuka', 'GP', ['suzuka'], L.suzuka, 5807], ['yasmarina', undefined, ['abu dhabi'], 'Grand Prix Circuit (2021–present)', 5281], ['cota', 'GP', ['texas'], L.cota, 5513],
  ['interlagos', undefined, ['brazil'], L.interlagos, 4309], ['redbullring', 'GP', ['austria'], L.rbr25], ['mexico', undefined, ['mexico'], 'Grand Prix Circuit (2015–present)', 4304],
  ['baku', undefined, ['baku'], 'Grand Prix Circuit (2016–present)', 6003], ['zandvoort', undefined, ['zandvoort'], L.zand20, 4259], ['imola', undefined, ['imola'], L.imola, 4909],
  ['portimao', undefined, ['portimao'], L.portimao, 4653], ['jeddah', undefined, ['jeddah'], 'Grand Prix Circuit (2021–present)', 6174], ['miami', undefined, ['miami'], 'Grand Prix Circuit (2022–present)', 5412],
  ['lasvegas', undefined, ['las vegas'], 'Grand Prix Circuit (2023–present)', 6201], ['lusail', undefined, ['losail'], L.lusail, 5419]
]

// Gran Turismo 7 (real circuits; original GT circuits are fictional).
const GT7: Row[] = [
  ['brands', 'GP', ['brands hatch'], L.brandsGP, 3908], ['spa', undefined, ['spa'], L.spa, 7004], ['nurburgring', 'Nordschleife', ['nordschleife'], L.nords, 20832],
  ['nurburgring', 'GP', ['nurburgring gp'], L.nGP, 5148], ['monza', undefined, ['monza'], L.monza, 5793], ['suzuka', 'GP', ['suzuka'], L.suzuka, 5807], ['fuji', undefined, ['fuji'], L.fuji, 4563],
  ['tsukuba', undefined, ['tsukuba'], 'Car Circuit (1970–present)', 2045], ['autopolis', undefined, ['autopolis'], 'Full Circuit (1990–present)', 4674], ['laguna', undefined, ['laguna seca'], L.laguna, 3602],
  ['watkins', undefined, ['watkins glen'], null], ['roadatlanta', undefined, ['road atlanta'], L.roadAtlanta, 4088], ['daytona', 'Road course', ['daytona'], L.daytonaRC, 5729],
  ['lemans', undefined, ['le mans'], L.lemans, 13626], ['interlagos', undefined, ['interlagos'], L.interlagos, 4309], ['bathurst', undefined, ['mount panorama'], L.bathurst, 6213],
  ['redbullring', undefined, ['red bull ring'], L.rbr1624, 4318], ['barcelona', undefined, ['barcelona'], null], ['yasmarina', undefined, ['yas marina'], null],
  ['montreal', undefined, ['gilles villeneuve'], L.montreal, 4361],
  ...['Deep Forest Raceway', 'Trial Mountain', 'Dragon Trail', 'High Speed Ring', 'Grand Valley', 'Kyoto Driving Park', 'Lake Maggiore', 'Alsace', 'Sardegna Road Track', 'Tokyo Expressway', 'Broad Bean Raceway', 'Blue Moon Bay Speedway']
    .map((n): Row => ['gt7-fictional', n, [n.toLowerCase()], null])
]

// Forza Motorsport (2023).
const FORZA: Row[] = [
  ['suzuka', 'GP', ['suzuka'], L.suzuka, 5807], ['mugello', undefined, ['mugello'], L.mugello, 5245], ['kyalami', undefined, ['kyalami'], L.kyalami], ['laguna', undefined, ['laguna seca'], L.laguna, 3602],
  ['silverstone', 'GP', ['silverstone'], L.silGP, 5891], ['spa', undefined, ['spa'], L.spa, 7004], ['nurburgring', 'GP', ['nurburgring'], L.nGP, 5148], ['roadamerica', undefined, ['road america'], L.roadAmerica, 6515],
  ['roadatlanta', undefined, ['road atlanta'], L.roadAtlanta, 4088], ['watkins', undefined, ['watkins glen'], null], ['lemans', undefined, ['le mans'], L.lemans, 13626], ['limerock', undefined, ['lime rock'], L.limeRock, 2462],
  ['indianapolis', 'Road course', ['indianapolis'], L.indyRC], ['sebring', undefined, ['sebring'], L.sebring, 6019], ['midohio', undefined, ['mid ohio'], L.midohio],
  ['yasmarina', undefined, ['yas marina'], null], ['barcelona', undefined, ['barcelona'], null], ['brands', 'GP', ['brands hatch'], L.brandsGP, 3908], ['daytona', 'Road course', ['daytona'], L.daytonaRC, 5729],
  ['hockenheim', undefined, ['hockenheim'], L.hockGP, 4574], ['bathurst', undefined, ['mount panorama'], L.bathurst, 6213], ['vir', 'Full', ['virginia international raceway'], L.vir],
  ...['Maple Valley', 'Hakone', 'Grand Oak Raceway', 'Eaglerock Speedway'].map((n): Row => ['forza-fictional', n, [n.toLowerCase()], null])
]

// Le Mans Ultimate — base WEC tracks and official DLC.
const LMU: Row[] = [
  ['lemans', undefined, ['le mans', 'sarthe'], L.lemans, 13626], ['spa', undefined, ['spa'], L.spa, 7004], ['monza', undefined, ['monza'], L.monza, 5793], ['sebring', undefined, ['sebring'], L.sebring, 6019],
  ['sebring', 'School', ['sebring school'], 'School Circuit (1998–present)'], ['portimao', undefined, ['portimao', 'algarve'], L.portimao, 4653], ['fuji', undefined, ['fuji'], L.fuji, 4563],
  ['bahrain', 'GP', ['bahrain'], L.bahrain, 5412], ['bahrain', 'Outer', ['bahrain outer'], 'Outer Circuit (2005–present)'], ['bahrain', 'Endurance', ['bahrain endurance'], 'Endurance Circuit (2005–present)'],
  ['bahrain', 'Paddock', ['bahrain paddock'], 'Paddock Circuit (2004–present)'], ['imola', undefined, ['imola'], L.imola, 4909], ['interlagos', undefined, ['interlagos'], L.interlagos, 4309],
  ['lusail', undefined, ['lusail', 'losail', 'qatar'], L.lusail, 5419], ['cota', 'GP', ['cota', 'americas'], L.cota, 5513], ['cota', 'National', ['cota national'], 'National Circuit (2012–present)']
]

// rFactor 2 — official Studio 397 content.
const RF2: Row[] = [
  ['silverstone', 'GP', ['silverstone'], L.silGP, 5891], ['silverstone', 'International', ['silverstone international'], L.silIntl], ['silverstone', 'National', ['silverstone national'], L.silNat],
  ['spa', undefined, ['spa'], L.spa, 7004], ['monza', undefined, ['monza'], L.monza, 5793], ['sebring', undefined, ['sebring'], L.sebring, 6019], ['portimao', undefined, ['portimao'], L.portimao, 4653],
  ['bathurst', undefined, ['bathurst'], L.bathurst, 6213], ['brands', 'GP', ['brands hatch'], L.brandsGP, 3908], ['brands', 'Indy', ['brands hatch indy'], L.brandsIndy, 1929],
  ['indianapolis', 'Road course', ['indianapolis'], L.indyRC], ['limerock', undefined, ['lime rock'], L.limeRock, 2462], ['midohio', undefined, ['mid ohio'], L.midohio],
  ['barcelona', undefined, ['barcelona'], null], ['redbullring', 'GP', ['red bull ring'], L.rbr1624, 4318], ['lemans', undefined, ['le mans'], L.lemans, 13626],
  ['interlagos', undefined, ['interlagos'], L.interlagos, 4309], ['imola', undefined, ['imola'], L.imola, 4909], ['nurburgring', 'Nordschleife', ['nordschleife'], L.nords, 20832],
  ['nurburgring', 'GP', ['nurburgring'], L.nGP, 5148]
]

export const SIM_LAYOUTS: SimLayout[] = [
  ...rows('ac', AC), ...rows('acc', ACC), ...AMS2, ...rows('iracing', IRACING), ...rows('lmu', LMU), ...rows('rf2', RF2),
  ...rows('f1', F1), ...rows('gt7', GT7), ...rows('forza', FORZA)
]

export const LEGEND_SIMS: { id: SimId; label: string }[] = [
  { id: 'ac', label: 'Assetto Corsa' }, { id: 'acc', label: 'ACC' }, { id: 'ams2', label: 'AMS2' }, { id: 'iracing', label: 'iRacing' },
  { id: 'lmu', label: 'Le Mans Ultimate' }, { id: 'rf2', label: 'rFactor 2' }, { id: 'f1', label: 'F1' }, { id: 'gt7', label: 'GT7' }, { id: 'forza', label: 'Forza Motorsport' }
]
