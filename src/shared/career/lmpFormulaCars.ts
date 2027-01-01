// Verified Assetto World LMP3, LMP2, Formula 3 and Formula 2 mod cars.
// Every entry passed a live Assetto World page check (HTTP 200) with its exact install folder id
// taken from the Assetto World CDN preview path and real figures taken from the car's Assetto World page.
import type { CareerCar } from './catalog'

type ModSpecLine = {
  id: string
  name: string
  manufacturer: string
  era: string
  folder: string
  url: string
  series: CareerCar['series']
  tier: CareerCar['tier']
  price: number
  body: CareerCar['body']
  drivetrain: CareerCar['drivetrain']
  klass: CareerCar['class']
  modNote: string
}

const LMP_FORMULA_LINES: readonly ModSpecLine[] = [
  // ── LMP3 (ACO / ELMS / Asian LMS / IMSA VP Racing SportsCar Challenge)
  {
    id: 'lmp3-ligier-js-p320',
    name: 'Ligier JS P320 LMP3',
    manufacturer: 'Ligier',
    era: '2020',
    folder: 'fsr_ligier_jsp320',
    url: 'https://www.assettoworld.com/car/ligier-js-p320-lmp3',
    series: 'lmp3',
    tier: 1,
    price: 198000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp3',
    modNote: 'Assetto World LMP3 mod (First Studio Race, encrypted CSP). Specs on page: 471 bhp, 586 Nm, 950 kg, 285 km/h. Install folder: fsr_ligier_jsp320.'
  },
  {
    id: 'lmp3-duqueine-d08',
    name: 'Duqueine D08 LMP3',
    manufacturer: 'Duqueine',
    era: '2020',
    folder: 'acfsk_duqueine_d08_lmp3_2020',
    url: 'https://www.assettoworld.com/car/lmp-3-duqueine-d08',
    series: 'lmp3',
    tier: 1,
    price: 195000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp3',
    modNote: 'Assetto World LMP3 mod (AC Forum SK / First Studio Race, decrypted). Specs on page: 485 bhp, 499 Nm, 930 kg, 270 km/h. Install folder: acfsk_duqueine_d08_lmp3_2020.'
  },
  {
    id: 'lmp3-ginetta-g61-lt-p3',
    name: 'Ginetta G61-LT-P3',
    manufacturer: 'Ginetta',
    era: '2020',
    folder: 'ks_ginetta_g61_lt_p3',
    url: 'https://www.assettoworld.com/car/ginetta-g61-lt',
    series: 'lmp3',
    tier: 1,
    price: 192000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp3',
    modNote: 'Assetto World LMP3 mod (First Studio Race). Specs on page: 485 bhp, 499 Nm, 270 km/h. Install folder: ks_ginetta_g61_lt_p3.'
  },
  {
    id: 'lmp3-norma-m30',
    name: 'Norma M30 LMP3',
    manufacturer: 'Norma',
    era: '2017',
    folder: 'rollovers_norma_lmp3',
    url: 'https://www.assettoworld.com/car/lmp3-norma-m30',
    series: 'lmp3',
    tier: 1,
    price: 185000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp3',
    modNote: 'Assetto World LMP3 mod (Rollovers). Specs on page: 430 bhp, 900 kg. Install folder: rollovers_norma_lmp3.'
  },

  // ── LMP2 (ACO / ELMS / WEC 24h Le Mans / IMSA WeatherTech)
  {
    id: 'lmp2-ligier-js-p217',
    name: 'Ligier JS P217 LMP2',
    manufacturer: 'Ligier',
    era: '2017',
    folder: 'ac_friends_ligier_jsp217',
    url: 'https://www.assettoworld.com/car/ligier-js-p217-lmp2',
    series: 'lmp2',
    tier: 2,
    price: 225000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp2',
    modNote: 'Assetto World LMP2 mod (ACF / ACTK decrypted). Specs on page: 600 bhp, 555 Nm, 930 kg, 300 km/h. Install folder: ac_friends_ligier_jsp217.'
  },
  {
    id: 'lmp2-dallara-p217',
    name: 'Dallara P217 LMP2',
    manufacturer: 'Dallara',
    era: '2017',
    folder: 'ac_friends_dallara_p217',
    url: 'https://www.assettoworld.com/car/dallara-p217-lmp2',
    series: 'lmp2',
    tier: 2,
    price: 225000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp2',
    modNote: 'Assetto World LMP2 mod (ACF / ACTK decrypted). Specs on page: 600 bhp, 555 Nm, 930 kg, 300 km/h. Install folder: ac_friends_dallara_p217.'
  },
  {
    id: 'lmp2-oreca-03r-nissan',
    name: 'Oreca 03R Nissan LMP2',
    manufacturer: 'Oreca',
    era: '2015',
    folder: 'ag_oreca_03r_lmp2',
    url: 'https://www.assettoworld.com/car/lmp2-oreca-03r-nissan',
    series: 'lmp2',
    tier: 2,
    price: 210000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp2',
    modNote: 'Assetto World LMP2 mod (Assetto Garage / ACTK). Specs on page: 485 bhp, 499 Nm, 920 kg, 270 km/h. Install folder: ag_oreca_03r_lmp2.'
  },
  {
    id: 'lmp2-alpine-a450',
    name: 'Alpine A450 LMP2',
    manufacturer: 'Alpine',
    era: '2013',
    folder: 'rtm_alpine_a450',
    url: 'https://www.assettoworld.com/car/alpine-a450-lmp2',
    series: 'lmp2',
    tier: 2,
    price: 215000,
    body: 'proto',
    drivetrain: 'RWD',
    klass: 'lmp2',
    modNote: 'Assetto World LMP2 mod (ACTK). Specs on page: 493 bhp, 554 Nm, 900 kg, 270 km/h. Install folder: rtm_alpine_a450.'
  },

  // ── Formula 3 (FIA Formula 3 / European F3 / Regional F3)
  {
    id: 'f3-dallara-f317',
    name: 'Dallara F317',
    manufacturer: 'Dallara',
    era: '2017',
    folder: 'dallara_f317',
    url: 'https://www.assettoworld.com/car/dallara-f317',
    series: 'f3',
    tier: 2,
    price: 74000,
    body: 'formula',
    drivetrain: 'RWD',
    klass: 'formula-junior',
    modNote: 'Assetto World F3 mod. Specs on page: 246 bhp, 320 Nm, 550 kg, 230 km/h. Install folder: dallara_f317.'
  },
  {
    id: 'f3-dallara-f312',
    name: 'Dallara F312',
    manufacturer: 'Dallara',
    era: '2013',
    folder: 'dallara_f312',
    url: 'https://www.assettoworld.com/car/dallara-f312',
    series: 'f3',
    tier: 2,
    price: 66000,
    body: 'formula',
    drivetrain: 'RWD',
    klass: 'formula-junior',
    modNote: 'Assetto World F3 mod. Specs on page: 210 bhp, 272 Nm, 556 kg, 230 km/h. Install folder: dallara_f312.'
  },
  {
    id: 'f3-tatuus-ft60',
    name: 'Tatuus Toyota FT-60',
    manufacturer: 'Tatuus',
    era: '2020',
    folder: 'blckbox_tatuus_ft_60',
    url: 'https://www.assettoworld.com/car/blckbox-tatuus-toyota-ft-60',
    series: 'formula',
    tier: 2,
    price: 72000,
    body: 'formula',
    drivetrain: 'RWD',
    klass: 'formula-junior',
    modNote: 'Assetto World Formula Regional mod (WMR BLCKBOX); the FT-60 is the Formula Regional Oceania car. Specs on page: 268 bhp, 428 Nm, 590 kg. Install folder: blckbox_tatuus_ft_60.'
  },

  // ── Formula 2 (FIA Formula 2 Championship)
  {
    id: 'f2-dallara-224',
    name: 'Dallara 224 (F2 2024)',
    manufacturer: 'Dallara',
    era: '2024',
    folder: 'dallara224_',
    url: 'https://www.assettoworld.com/car/f2-2024-dallara-224',
    series: 'f2',
    tier: 3,
    price: 115000,
    body: 'formula',
    drivetrain: 'RWD',
    klass: 'formula',
    modNote: 'Assetto World FIA F2 2024 mod. Specs on page: 620 bhp, 570 Nm, 715 kg, 335 km/h. Install folder: dallara224_.'
  }
]

export const LMP_FORMULA_MOD_CARS: CareerCar[] = LMP_FORMULA_LINES.map((line) => ({
  id: line.id,
  series: line.series,
  tier: line.tier,
  name: line.name,
  era: line.era,
  price: line.price,
  manufacturer: line.manufacturer,
  drivetrain: line.drivetrain,
  class: line.klass,
  body: line.body,
  sims: [{ sim: 'ac', ids: [line.folder], ownership: 'mod' }],
  acFolderGuess: line.folder,
  modUrl: line.url,
  downloadUrl: line.url,
  modNote: line.modNote
}))
