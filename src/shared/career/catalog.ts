// Career mode catalogue: series, career cars and how they map to real drivable content, garages,
// upgrades, liveries, racewear, licences, staff, transport, sponsors, teams and rivals.
// Everything here is fictional career content priced in Apex Credits (AC¢ — no real money).
// Car availability claims are limited to what we could verify:
//   • Assetto Corsa stock folders: see acStock.ts (assetto-server-manager list).
//   • AMS2 cars: Traxion "Automobilista 2 complete car list" (6 Jul 2026), base vs DLC as listed there.
// A car with no verified stock version in a sim is marked "needs mod / other sim" and can be linked to a
// scanned mod car. Series names are editable placeholders (see SERIES[].editableName).
import type { SimId } from '../types'
import type { CarClass } from '../cars'
import { S_CLASS_CARS } from './sclass'
import { SPECIAL_SERIES_DEALER_CARS } from './specialSeriesCars'
import { DRIVE_DEALER_CARS } from './driveCars'
import { EVENT_DEALER_CARS } from './dealerExtras'
import { ROAD_LINEUP_CARS } from './roadLineup'
import { ROAD_MOD_CARS } from './roadMods'
import { LMP_FORMULA_MOD_CARS } from './lmpFormulaCars'
import { AW_PAGE1_CARS } from './awPage1'
import { applyCatalogueFacts } from './catalogueOverlay'
import { seriesForFolder } from './fourByFour'
import { MAKER_CLUBS, makerClubById, withClubs, type MakerClubId } from './makerClubs'

export const CURRENCY = 'Apex Credits'
export const CUR = 'AC¢'
export const fmtCr = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('en-GB')} ${CUR}`

export type BaseSeriesId = 'hothatch' | 'kart' | 'vwclub' | 'rally' | 'touring' | 'gt4' | 'gt3' | 'lmp3' | 'lmp2' | 'supercar' | 'hypercar' | 'endurance' | 'formula' | 'f3' | 'f2' | 'f1' | 'transit' | 'offroad' | 'pickup' | 'suv'
/** v1.5.9: the base series plus one manufacturer club per marque (makerClubs.ts). */
export type SeriesId = BaseSeriesId | MakerClubId
/** The three starter series plus rally — everything else is a later-career ladder step gated by licence. */
export const STARTER_SERIES: SeriesId[] = ['hothatch', 'kart', 'vwclub', 'rally', 'transit', 'offroad', 'pickup', 'suv']
export type TrackType = 'street' | 'club' | 'kart' | 'gp' | 'rally' | 'hillclimb' | 'rallycross'
export const TRACK_TYPE_LABEL: Record<TrackType, string> = { street: 'Street / town', club: 'Short club circuit', kart: 'Kart track', gp: 'GP circuit', rally: 'Rally stage', hillclimb: 'Hillclimb', rallycross: 'Rallycross' }

export interface Series {
  id: SeriesId
  name: string
  /** Liam's own wording kept as a fan name; editable in the app. Not an official/trademarked series. */
  editableName: true
  short: string
  blurb: string
  colour: string
  discipline: 'circuit' | 'rally'
  /** Track types the series races on, in order of preference. */
  trackTypes: TrackType[]
  /** Fallback track types used (and labelled) when no track of the preferred type is installed. */
  fallbackTypes: TrackType[]
  roundsPerSeason: { casual: number; semipro: number; pro: number }
  licencePath: 'circuit' | 'rally'
  /** Licence needed before a season can be entered (later-career series). */
  minLicence?: LicenceId
  /** Series label used in the recommended mod list (career-mods.json). */
  recSeries: string
}

export const SERIES: Series[] = [
  { id: 'hothatch', name: 'Hot Hatch Max Power Cup', editableName: true, short: 'Hot Hatch', colour: '#ff2d55', discipline: 'circuit',
    blurb: 'Modern and 90s–00s hot hatches on street roads and club circuits. Front-drive, kerb-hopping, door-to-door. Street and rally roads are full-length sprints.',
    trackTypes: ['street', 'club', 'gp', 'rally', 'hillclimb'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit', recSeries: 'Hot hatch street' },
  { id: 'kart', name: 'Apex Kart Championship', editableName: true, short: 'Karting', colour: '#22d3ee', discipline: 'circuit',
    blurb: 'Rental 4-strokes up to 125cc shifters and superkarts on kart tracks and short circuits (up to 2.7 km). The purest racecraft school.',
    trackTypes: ['kart', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit', recSeries: 'Karts' },
  { id: 'vwclub', name: 'Classic Dub Club Challenge', editableName: true, short: 'VW Club', colour: '#35f29a', discipline: 'circuit',
    blurb: 'Club racing for classic Volkswagens — Golf Mk1/Mk2 GTI, Polo, Scirocco, Beetle and Lupo GTI — on club circuits and street roads. Street and rally roads are full-length sprints.',
    trackTypes: ['club', 'street', 'gp', 'rally', 'hillclimb'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit', recSeries: 'VW Club Classic' },
  { id: 'rally', name: 'Gravel & Tarmac Rally Trophy', editableName: true, short: 'Rally', colour: '#ffb020', discipline: 'rally',
    blurb: 'Point-to-point rally stages and street roads against the clock, from a cheap classic on tarmac to gravel specials. Stage times vs targets.',
    trackTypes: ['rally', 'hillclimb', 'street'], fallbackTypes: ['rallycross'], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'rally', recSeries: 'Rally' },
  // Later-career ladder (cars and tracks come from the recommended list + stock Kunos content)
  { id: 'touring', name: 'British Touring Saloon Series', editableName: true, short: 'Touring', colour: '#60a5fa', discipline: 'circuit', minLicence: 'club', recSeries: 'Touring / BTCC',
    blurb: 'Super-touring and Group A saloons on British club and national circuits. Elbows out. Street and rally roads are full-length sprints.',
    trackTypes: ['club', 'gp', 'street', 'rally', 'hillclimb'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'gt4', name: 'GT4 Clubsport Trophy', editableName: true, short: 'GT4', colour: '#f472b6', discipline: 'circuit', minLicence: 'national', recSeries: 'GT4',
    blurb: 'Production-based GT4 cars on long circuits (3.8 km+): the step from club racing into sports-car racing.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'gt3', name: 'GT3 Sprint Masters', editableName: true, short: 'GT3', colour: '#fb923c', discipline: 'circuit', minLicence: 'national', recSeries: 'GT3',
    blurb: 'Full GT3 machinery on long Grand Prix circuits (3.8 km+).',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'lmp3', name: 'LMP3 Prototype Cup', editableName: true, short: 'LMP3', colour: '#a78bfa', discipline: 'circuit', minLicence: 'club', recSeries: 'LMP3',
    blurb: 'Entry-level ACO Le Mans Prototypes (ELMS / Asian LMS / IMSA VP LMP3) on full GP circuits — the real bridge from GT3 into prototype racing.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'lmp2', name: 'LMP2 Endurance Series', editableName: true, short: 'LMP2', colour: '#8b5cf6', discipline: 'circuit', minLicence: 'national', recSeries: 'LMP2',
    blurb: 'High-downforce Gibson-era and classic LMP2 prototypes (ELMS / 24h Le Mans / IMSA LMP2) — the final prototype step before WEC Hypercar.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'endurance', name: 'Endurance Prototype Cup', editableName: true, short: 'Endurance', colour: '#c084fc', discipline: 'circuit', minLicence: 'international', recSeries: 'Endurance / prototype',
    blurb: 'End-game 75+ lap endurance races in top-tier LMP1-H, LMH/LMDh and Group C prototypes on the great endurance venues.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'supercar', name: 'Clubman Supercar Series', editableName: true, short: 'Supercar', colour: '#f97316', discipline: 'circuit', minLicence: 'national', recSeries: 'Clubman Supercar',
    blurb: 'Road-legal and track-bred supercars (Ferrari 458, McLaren MP4-12C, Audi R8, Huracán Performante) on full circuits. Direct progression from Hot Hatch.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'hypercar', name: 'Clubman Hypercar Series', editableName: true, short: 'Hypercar', colour: '#ec4899', discipline: 'circuit', minLicence: 'international', recSeries: 'Clubman Hypercar',
    blurb: 'Flagship hypercars (LaFerrari, Pagani Huayra, McLaren P1, Porsche 918, Zonda R) on Grand Prix circuits. Unlocked at the LMP2 → Endurance pinnacle.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'formula', name: 'Single-Seater Ladder', editableName: true, short: 'Formula', colour: '#facc15', discipline: 'circuit', minLicence: 'club', recSeries: 'Formula ladder',
    blurb: 'Step one out of Karting on the FIA Global Pathway: FIA Formula 4 & Formula Regional single-seaters on full circuits.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'f3', name: 'Formula 3 Championship', editableName: true, short: 'F3', colour: '#facc15', discipline: 'circuit', minLicence: 'national', recSeries: 'Formula 3',
    blurb: 'Step two on the FIA Global Pathway: FIA Formula 3 single-seaters. Earned by graduating from Junior Formula (F4 / Regional).',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'f2', name: 'Formula 2 Championship', editableName: true, short: 'F2', colour: '#eab308', discipline: 'circuit', minLicence: 'national', recSeries: 'Formula 2',
    blurb: 'Final feeder step before Formula 1. Top 3 in F2 International awards 40 FIA Super Licence points.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'f1', name: 'Formula 1 World Championship', editableName: true, short: 'F1', colour: '#ef4444', discipline: 'circuit', minLicence: 'international', recSeries: 'Formula 1',
    blurb: 'The pinnacle of single-seater motorsport. Requires 40 FIA Super Licence points over 3 seasons, an F2 International campaign, and an F1 works offer.',
    trackTypes: ['gp', 'club'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit' },
  { id: 'transit', name: 'Transit Van Cup', editableName: true, short: 'Transit', colour: '#94a3b8', discipline: 'circuit',
    blurb: 'One-make Ford Transit races on street roads and club circuits. Every car on the grid is the same model as yours for that round. The model can change from round to round.',
    trackTypes: ['street', 'club', 'gp'], fallbackTypes: [], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'circuit', recSeries: 'Transit vans' },
  { id: 'offroad', name: 'Classic 4x4 Trophy', editableName: true, short: 'Classic 4x4', colour: '#a3e635', discipline: 'rally',
    blurb: 'Older, slower 4x4s: Series Land Rovers, classic Jeeps, the Defender 90 and small off-roaders. Ballast and restrictor keep the class within about 1.5% .',
    trackTypes: ['rally', 'hillclimb', 'street'], fallbackTypes: ['rallycross'], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'rally', recSeries: '4x4' },
  { id: 'pickup', name: 'Pickup and Truck Trophy', editableName: true, short: 'Pickup', colour: '#84cc16', discipline: 'rally',
    blurb: 'Pickups and work trucks on gravel and tarmac roads. Faster trucks carry ballast and a restrictor so the class stays within about 1.5%.',
    trackTypes: ['rally', 'hillclimb', 'street'], fallbackTypes: ['rallycross'], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'rally', recSeries: '4x4' },
  { id: 'suv', name: 'Performance SUV Trophy', editableName: true, short: 'SUV', colour: '#65a30d', discipline: 'rally',
    blurb: 'Performance SUVs: Cayenne, Macan, Levante, Range Rover, X5 and the modern Defender. Ballast and restrictor keep the class within about 1.5%.',
    trackTypes: ['rally', 'hillclimb', 'street'], fallbackTypes: ['rallycross'], roundsPerSeason: { casual: 6, semipro: 8, pro: 10 }, licencePath: 'rally', recSeries: '4x4' }
]
// v1.5.9 manufacturer clubs: a full series each, on its parent series' circuit types and season format (makerClubs.ts)
for (const c of MAKER_CLUBS) {
  const p = SERIES.find((s) => s.id === c.parent)!
  SERIES.push({ id: c.id, name: c.name, editableName: true, short: c.short, colour: c.colour, discipline: 'circuit', recSeries: p.recSeries,
    blurb: `One-make club racing for ${c.brand} owners, modelled on the VW Club: enter in a ${c.brand} from your garage and race other ${c.brand}s on ${p.short} circuits. The champion wins the ${c.brand} flagship.`,
    trackTypes: p.trackTypes.filter((t) => t !== 'rally' && t !== 'hillclimb'), fallbackTypes: [...p.fallbackTypes], roundsPerSeason: { ...p.roundsPerSeason }, licencePath: 'circuit' })
}
export const seriesById = (id: string) => SERIES.find((s) => s.id === id)

// ───────────────────────────── career cars and in-sim mappings

export type Stage = 'street' | 'stage1' | 'stage2' | 'race'
export const STAGES: Stage[] = ['street', 'stage1', 'stage2', 'race']
export const STAGE_LABEL: Record<Stage, string> = { street: 'Street', stage1: 'Stage 1', stage2: 'Stage 2', race: 'Stage 3 (Race)' }

export interface SimMapping {
  sim: SimId
  /** Exact folder ids (AC) or display names (AMS2) of the car in that sim. */
  ids: string[]
  /** For sims that report a car name rather than a folder: keywords that must all appear (normalised). */
  match?: string[][]
  ownership: 'base' | 'dlc' | 'mod'
  dlcName?: string
  /** Real in-sim tuned variants (AC "S1/S2/S3" step cars, or a race version) mapped to upgrade stages. */
  variants?: Partial<Record<Stage, string>>
  note?: string
}

/** Performance grade above the numbered tiers. 'S' = the S-class hot hatches (tier 4): 230+ bhp modern hot hatches. */
export type CarGrade = 'S'
export const GRADE_LABEL: Record<CarGrade, string> = { S: 'S-class' }
/** Real figures copied from the car's own ui_car.json "specs" block (numbers parsed from its strings; nothing estimated). */
export interface CarSpecs {
  bhp: number; torqueNm: number; weightKg: number; kgPerBhp: number
  topSpeedKmh?: number; accel0to100?: number
  /** Peak of the mod's own power/torque curves in ui_car.json (cross-check for the headline figures). */
  curvePeakBhp?: number; curvePeakNm?: number
  /** The exact strings the mod ships, so the source is never in doubt. */
  raw: { bhp: string; torque: string; weight: string; topspeed?: string; acceleration?: string; pwratio: string }
  source: 'ui_car.json'
}
/** Who made a mod car, taken from its own files, and whether its brand is trademarked (shown "personal use only"). */
export interface ModCredit { author: string; authorNote?: string; version?: string; url?: string; brand: string; country?: string; year?: number; folder: string; trademark: boolean }

export interface CareerCar {
  id: string
  series: SeriesId
  tier: 1 | 2 | 3 | 4
  /** Set on S-class cars: they only race (and are only gridded) against other S-class cars. */
  grade?: CarGrade
  specs?: CarSpecs
  credit?: ModCredit
  name: string
  era: string
  price: number
  /** Real manufacturer, used by the dealership heroes. */
  manufacturer?: string
  /** Road, luxury, super, hyper, GT, BTCC, endurance, rally, F1, junior formula, kart or 4x4. */
  category?: string
  /** Legitimate download or official store page for the Assetto Corsa car. */
  downloadUrl?: string
  priceSourceUrl?: string
  priceBasis?: 'list' | 'used' | 'auction' | 'published-cap' | 'estimate' | 'unverified'
  priceNote?: string
  /** True when no published price was found and the figure is a flagged estimate. */
  priceEstimate?: true
  /** True when no cited price exists. The dealership must not show or charge a made-up number. */
  priceUnverified?: true
  /** Hidden from the dealership when no legitimate download could be verified. Saves that own the id still resolve. */
  dealerHidden?: true
  /** Decade band used by the dealership era filter, derived from the model year. */
  eraBand?: string
  /** Plain-language price type shown in the dealership. */
  priceTypeLabel?: string
  /** Undefined when not known (recommended-list cars until linked to a scanned car). */
  drivetrain?: 'FWD' | 'RWD' | 'AWD'
  class: CarClass
  /** Silhouette used for the livery preview. */
  body: 'hatch' | 'kart' | 'beetle' | 'coupe' | 'rally' | 'formula' | 'proto'
  surfaces?: ('tarmac' | 'gravel')[]
  sims: SimMapping[]
  /** Shown when no stock version exists in any sim Liam owns. */
  modNote?: string
  /** From an external recommended mod list (JSON plug-in). */
  modUrl?: string
  acFolderGuess?: string
  /** True when the car is catalogued but must not be gridded until the content scan finds its folder. */
  needsInstall?: boolean
  /** Present for cars from the recommended list (career-mods.json). */
  rec?: RecInfo
}
export interface RecInfo { url: string; free: boolean; stock: boolean; csp: boolean; needsDlc?: string; notes: string; tierLabel: string; author?: string; thumbHint?: string; listName: string }

const AC = (ids: string[], ownership: 'base' | 'dlc', extra: Partial<SimMapping> = {}): SimMapping => ({ sim: 'ac', ids, ownership, ...extra })
const AMS2 = (name: string, match: string[][], ownership: 'base' | 'dlc' = 'base', extra: Partial<SimMapping> = {}): SimMapping => ({ sim: 'ams2', ids: [name], match, ownership, ...extra })

export const CAREER_CARS: CareerCar[] = [
  // Hot hatches
  { id: 'hh-abarth500', series: 'hothatch', tier: 1, name: 'Abarth 500 EsseEsse', era: '2008', price: 6400, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [AC(['abarth500'], 'base', { variants: { stage1: 'abarth500_s1', race: 'ks_abarth500_assetto_corse' }, note: 'Stage 1 = Kunos "EsseEsse Step1" (abarth500_s1). Race = Abarth 500 Assetto Corse (ks_abarth500_assetto_corse, paid DLC).' })] },
  { id: 'hh-mito', series: 'hothatch', tier: 1, name: 'Alfa Romeo MiTo QV', era: '2014', price: 7200, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [AC(['ks_alfa_mito_qv'], 'base')] },
  { id: 'hh-giulietta', series: 'hothatch', tier: 2, name: 'Alfa Romeo Giulietta QV', era: '2014', price: 15500, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [AC(['alfa_romeo_giulietta_qv', 'alfa_romeo_giulietta_qv_le'], 'base', { note: 'Launch Edition (alfa_romeo_giulietta_qv_le) also counts.' })] },
  { id: 'hh-mini-jcw', series: 'hothatch', tier: 2, name: 'MINI Cooper JCW', era: '2014', price: 14500, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [AMS2('MINI Cooper JCW', [['mini', 'jcw'], ['mini', 'john cooper']], 'base', { note: 'AMS2 "MINI JCW UK" class.' })],
    modNote: 'No stock MINI in Assetto Corsa — link a mod, or drive it in AMS2.' },
  { id: 'hh-polo-gts', series: 'hothatch', tier: 2, name: 'Volkswagen Polo GTS (TS Cup)', era: '2020', price: 16500, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [AMS2('VW Polo GTS', [['polo', 'gts']], 'base', { note: 'AMS2 "TS Cup" class.' })], modNote: 'Not stock in Assetto Corsa — link a mod, or drive it in AMS2.' },
  { id: 'hh-civic-ek9', series: 'hothatch', tier: 2, name: 'Honda Civic Type R (EK9)', era: '1997', price: 15000, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [], modNote: 'No stock version in AC or AMS2 — link an installed mod car.' },
  { id: 'hh-205', series: 'hothatch', tier: 1, name: 'Peugeot 205 GTI', era: '1988', price: 6600, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [], modNote: 'No stock version in AC or AMS2 — link an installed mod car.' },
  { id: 'hh-audi-s1', series: 'hothatch', tier: 3, name: 'Audi S1 quattro (A1)', era: '2015', price: 27000, drivetrain: 'AWD', class: 'road', body: 'hatch',
    sims: [AC(['ks_audi_a1s1'], 'dlc')] },
  // v1.5.36 (A2): more Kunos cars for the single-car manufacturer clubs (Audi, Lotus); folders from acStock.ts
  { id: 'tc-audi-tt-cup', series: 'touring', tier: 2, name: 'Audi TT Cup', era: 'Kunos stock', price: 30000, class: 'cup', body: 'coupe',
    sims: [AC(['ks_audi_tt_cup'], 'dlc')] },
  { id: 'tc-audi-tt-vln', series: 'touring', tier: 3, name: 'Audi TT RS VLN', era: 'Kunos stock', price: 34000, class: 'touring', body: 'coupe',
    sims: [AC(['ks_audi_tt_vln'], 'dlc')] },
  { id: 'gt4-lotus-exige-v6-cup', series: 'gt4', tier: 3, name: 'Lotus Exige V6 Cup', era: 'Kunos stock', price: 38000, drivetrain: 'RWD', class: 'cup', body: 'coupe',
    sims: [AC(['lotus_exige_v6_cup'], 'base')] },
  { id: 'gt4-lotus-evora-gtc', series: 'gt4', tier: 3, name: 'Lotus Evora GTC', era: 'Kunos stock', price: 48000, drivetrain: 'RWD', class: 'gt4', body: 'coupe',
    sims: [AC(['lotus_evora_gtc'], 'base')] },
  // v1.5.45 Clubman Supercar series (verified Kunos stock folders from acStock.ts)
  { id: 'sc-nissan-gtr', series: 'supercar', tier: 2, name: 'Nissan GT-R NISMO', era: 'Kunos stock', price: 72000, drivetrain: 'AWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ks_nissan_gtr'], 'base')] },
  { id: 'sc-mercedes-sls', series: 'supercar', tier: 2, name: 'Mercedes-Benz SLS AMG', era: 'Kunos stock', price: 74000, drivetrain: 'RWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['mercedes_sls'], 'base')] },
  { id: 'sc-mclaren-570s', series: 'supercar', tier: 2, name: 'McLaren 570S', era: 'Kunos stock', price: 76000, drivetrain: 'RWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ks_mclaren_570s'], 'dlc')] },
  { id: 'sc-audi-r8-plus', series: 'supercar', tier: 2, name: 'Audi R8 V10 Plus', era: 'Kunos stock', price: 78000, drivetrain: 'AWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ks_audi_r8_plus'], 'base')] },
  { id: 'sc-mclaren-mp412c', series: 'supercar', tier: 2, name: 'McLaren MP4-12C', era: 'Kunos stock', price: 82000, drivetrain: 'RWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['mclaren_mp412c'], 'base')] },
  { id: 'sc-ferrari-458', series: 'supercar', tier: 2, name: 'Ferrari 458 Italia', era: 'Kunos stock', price: 85000, drivetrain: 'RWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ferrari_458'], 'base')] },
  { id: 'sc-porsche-911-gt3-rs', series: 'supercar', tier: 3, name: 'Porsche 911 GT3 RS', era: 'Kunos stock', price: 92000, drivetrain: 'RWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ks_porsche_911_gt3_rs'], 'dlc')] },
  { id: 'sc-ferrari-488-gtb', series: 'supercar', tier: 3, name: 'Ferrari 488 GTB', era: 'Kunos stock', price: 94000, drivetrain: 'RWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ks_ferrari_488_gtb'], 'dlc')] },
  { id: 'sc-lamborghini-huracan-perf', series: 'supercar', tier: 3, name: 'Lamborghini Huracan Performante', era: 'Kunos stock', price: 96000, drivetrain: 'AWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ks_lamborghini_huracan_performante'], 'base')] },
  { id: 'sc-lamborghini-aventador-sv', series: 'supercar', tier: 3, name: 'Lamborghini Aventador SV', era: 'Kunos stock', price: 115000, drivetrain: 'AWD', class: 'road-sport', body: 'coupe',
    sims: [AC(['ks_lamborghini_aventador_sv'], 'dlc')] },
  // v1.5.45 Clubman Hypercar series (verified Kunos stock folders from acStock.ts)
  { id: 'hc-pagani-huayra', series: 'hypercar', tier: 3, name: 'Pagani Huayra', era: 'Kunos stock', price: 175000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['pagani_huayra'], 'base')] },
  { id: 'hc-ferrari-laferrari', series: 'hypercar', tier: 3, name: 'Ferrari LaFerrari', era: 'Kunos stock', price: 185000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ferrari_laferrari'], 'base')] },
  { id: 'hc-porsche-918-spyder', series: 'hypercar', tier: 3, name: 'Porsche 918 Spyder', era: 'Kunos stock', price: 185000, drivetrain: 'AWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ks_porsche_918_spyder'], 'dlc')] },
  { id: 'hc-ferrari-599xx-evo', series: 'hypercar', tier: 3, name: 'Ferrari 599XX Evo', era: 'Kunos stock', price: 188000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ferrari_599xxevo'], 'base')] },
  { id: 'hc-lamborghini-sesto', series: 'hypercar', tier: 3, name: 'Lamborghini Sesto Elemento', era: 'Kunos stock', price: 190000, drivetrain: 'AWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ks_lamborghini_sesto_elemento'], 'base')] },
  { id: 'hc-pagani-huayra-bc', series: 'hypercar', tier: 3, name: 'Pagani Huayra BC', era: 'Kunos stock', price: 195000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ks_pagani_huayra_bc'], 'base')] },
  { id: 'hc-mclaren-p1', series: 'hypercar', tier: 3, name: 'McLaren P1', era: 'Kunos stock', price: 195000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ks_mclaren_p1'], 'dlc')] },
  { id: 'hc-pagani-zonda-r', series: 'hypercar', tier: 3, name: 'Pagani Zonda R', era: 'Kunos stock', price: 210000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['pagani_zonda_r'], 'base')] },
  { id: 'hc-mclaren-p1-gtr', series: 'hypercar', tier: 3, name: 'McLaren P1 GTR', era: 'Kunos stock', price: 225000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ks_mclaren_p1_gtr'], 'dlc')] },
  { id: 'hc-ferrari-fxx-k', series: 'hypercar', tier: 3, name: 'Ferrari FXX K', era: 'Kunos stock', price: 230000, drivetrain: 'RWD', class: 'hypercar', body: 'coupe',
    sims: [AC(['ks_ferrari_fxx_k'], 'dlc')] },
  // v1.5.45 Single-Seater Karting → F3 → F2 → F1 ladder (verified Kunos stock folders from acStock.ts)
  { id: 'f3-tatuus-fa01', series: 'formula', tier: 2, name: 'Tatuus FA01', era: 'Kunos stock', price: 38000, drivetrain: 'RWD', class: 'formula-junior', body: 'formula',
    sims: [AC(['tatuusfa1'], 'base')] },
  { id: 'f3-lotus-exos-125', series: 'f2', tier: 3, name: 'Lotus Exos T125', era: 'Kunos stock', price: 58000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['lotus_exos_125'], 'base')] },
  { id: 'f2-lotus-exos-125-s1', series: 'f2', tier: 3, name: 'Lotus Exos T125 S1', era: 'Kunos stock', price: 95000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['lotus_exos_125_s1'], 'base')] },
  { id: 'f2-lotus-98t', series: 'f1', tier: 3, name: 'Lotus 98T', era: 'Kunos stock', price: 110000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['lotus_98t'], 'base')] },
  { id: 'f1-ferrari-312t', series: 'f1', tier: 3, name: 'Ferrari 312T', era: 'Kunos stock', price: 160000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['ferrari_312t'], 'base')] },
  { id: 'f1-ferrari-f138', series: 'f1', tier: 3, name: 'Ferrari F138', era: 'Kunos stock', price: 180000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['ks_ferrari_f138'], 'dlc')] },
  { id: 'f1-ferrari-sf15t', series: 'f1', tier: 3, name: 'Ferrari SF15-T', era: 'Kunos stock', price: 185000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['ks_ferrari_sf15t'], 'dlc')] },
  { id: 'f1-ferrari-f2004', series: 'f1', tier: 3, name: 'Ferrari F2004', era: 'Kunos stock', price: 195000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['ks_ferrari_f2004'], 'dlc')] },
  { id: 'f1-ferrari-sf70h', series: 'f1', tier: 3, name: 'Ferrari SF70H', era: 'Kunos stock', price: 210000, drivetrain: 'RWD', class: 'formula', body: 'formula',
    sims: [AC(['ks_ferrari_sf70h'], 'dlc')] },
  // v1.5.46 End-game Endurance Prototype cars (verified Kunos stock folders from acStock.ts; keeps rec-endurance-* IDs for MAKER_CLUBS & save compatibility)
  { id: 'rec-endurance-mazda-787b', series: 'endurance', tier: 3, name: 'Mazda 787B', era: 'Kunos stock', price: 210000, drivetrain: 'RWD', class: 'hypercar', body: 'proto',
    sims: [AC(['ks_mazda_787b'], 'base')] },
  { id: 'rec-endurance-mercedes-benz-c9', series: 'endurance', tier: 3, name: 'Mercedes-Benz C9', era: 'Kunos stock', price: 220000, drivetrain: 'RWD', class: 'hypercar', body: 'proto',
    sims: [AC(['ks_mercedes_c9'], 'dlc')] },
  { id: 'end-porsche-962c-lt', series: 'endurance', tier: 3, name: 'Porsche 962C Long Tail', era: 'Kunos stock', price: 225000, drivetrain: 'RWD', class: 'hypercar', body: 'proto',
    sims: [AC(['ks_porsche_962c_longtail'], 'dlc')] },
  { id: 'rec-endurance-audi-r18-e-tron-quattro', series: 'endurance', tier: 3, name: 'Audi R18 e-tron quattro', era: 'Kunos stock', price: 240000, drivetrain: 'AWD', class: 'hypercar', body: 'proto',
    sims: [AC(['ks_audi_r18_etron_quattro'], 'dlc')] },
  { id: 'rec-endurance-toyota-ts040-hybrid', series: 'endurance', tier: 3, name: 'Toyota TS040 Hybrid', era: 'Kunos stock', price: 245000, drivetrain: 'AWD', class: 'hypercar', body: 'proto',
    sims: [AC(['ks_toyota_ts040'], 'dlc')] },
  { id: 'rec-endurance-porsche-919-hybrid-2015-2016', series: 'endurance', tier: 3, name: 'Porsche 919 Hybrid 2015 / 2016', era: 'Kunos stock', price: 260000, drivetrain: 'AWD', class: 'hypercar', body: 'proto',
    sims: [AC(['ks_porsche_919_hybrid_2016', 'ks_porsche_919_hybrid_2015'], 'dlc')] },

  // Karts
  { id: 'kart-rental', series: 'kart', tier: 1, name: 'Rental 4-stroke kart', era: 'GX390', price: 6000, drivetrain: 'RWD', class: 'kart', body: 'kart',
    sims: [AMS2('Kart 4-Stroke Rental', [['kart', 'rental'], ['gx390', 'rental']])], modNote: 'No stock karts in Assetto Corsa — link a kart mod, or drive in AMS2.' },
  { id: 'kart-race4t', series: 'kart', tier: 1, name: 'Race 4-stroke kart', era: 'GX390', price: 8500, drivetrain: 'RWD', class: 'kart', body: 'kart',
    sims: [AMS2('Kart 4-Stroke Race', [['kart', '4', 'race'], ['gx390', 'race']])], modNote: 'No stock karts in Assetto Corsa — link a kart mod, or drive in AMS2.' },
  { id: 'kart-125', series: 'kart', tier: 2, name: '125cc direct-drive kart', era: '2-stroke', price: 15000, drivetrain: 'RWD', class: 'kart', body: 'kart',
    sims: [AMS2('Kart 2-Stroke 125cc Direct', [['kart', '125'], ['125cc']])], modNote: 'No stock karts in Assetto Corsa — link a kart mod, or drive in AMS2.' },
  { id: 'kart-shifter', series: 'kart', tier: 3, name: '125cc shifter kart', era: '2-stroke', price: 24000, drivetrain: 'RWD', class: 'kart', body: 'kart',
    sims: [AMS2('Kart 2-Stroke 125cc Shifter', [['kart', 'shifter'], ['125cc', 'shifter']])], modNote: 'No stock karts in Assetto Corsa — link a kart mod, or drive in AMS2.' },
  { id: 'kart-super', series: 'kart', tier: 3, name: '250cc Superkart', era: '2-stroke', price: 34000, drivetrain: 'RWD', class: 'kart', body: 'kart',
    sims: [AMS2('Superkart 250cc', [['superkart']])], modNote: 'No stock karts in Assetto Corsa — link a kart mod, or drive in AMS2.' },

  // Classic VW
  { id: 'vw-beetle', series: 'vwclub', tier: 1, name: 'Volkswagen New Beetle Cup', era: '1999–2000', price: 6200, drivetrain: 'FWD', class: 'touring', body: 'beetle',
    sims: [AMS2('Volkswagen Fusca', [['fusca']], 'base', { note: 'AMS2 "Copa Fusca", "Fusca Classic FL" or "Fusca Hot Cars" (the Brazilian Beetle).' })], modNote: 'No stock VW in Assetto Corsa — link a mod, or drive the Fusca in AMS2.' },
  { id: 'vw-gol', series: 'vwclub', tier: 1, name: 'VW Gol classic', era: '1980s', price: 6500, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [AMS2('Volkswagen Gol', [['gol']], 'base', { note: 'AMS2 "Gol Classic B/FL" or "Gol Hot Cars".' })], modNote: 'No stock VW in Assetto Corsa — link a mod, or drive in AMS2.' },
  { id: 'vw-polo-classic', series: 'vwclub', tier: 1, name: 'VW Polo (classic)', era: '1980s–90s', price: 6300, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [], modNote: 'No stock classic Polo in AC or AMS2 — link an installed mod car.' },
  { id: 'vw-lupo', series: 'vwclub', tier: 1, name: 'VW Lupo GTI', era: '2000s', price: 6800, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [], modNote: 'No stock Lupo in AC or AMS2 — link an installed mod car.' },
  { id: 'vw-golf-mk1', series: 'vwclub', tier: 2, name: 'VW Golf Mk1 GTI', era: '1976–83', price: 12500, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [], modNote: 'No stock Golf in AC or AMS2 — link an installed mod car.' },
  { id: 'vw-golf-mk2', series: 'vwclub', tier: 2, name: 'VW Golf Mk2 GTI 16V', era: '1985–91', price: 14000, drivetrain: 'FWD', class: 'road', body: 'hatch',
    sims: [], modNote: 'No stock Golf in AC or AMS2 — link an installed mod car.' },
  { id: 'vw-passat', series: 'vwclub', tier: 2, name: 'VW Passat classic', era: '1980s', price: 11000, drivetrain: 'FWD', class: 'road', body: 'coupe',
    sims: [AMS2('Volkswagen Passat Classic', [['passat']], 'base', { note: 'AMS2 "Passat Classic B/FL" or "Passat Hot Cars".' })], modNote: 'No stock VW in Assetto Corsa — link a mod, or drive in AMS2.' },
  { id: 'vw-scirocco', series: 'vwclub', tier: 3, name: 'VW Scirocco (Mk1/Mk2)', era: '1974–92', price: 19000, drivetrain: 'FWD', class: 'road', body: 'coupe',
    sims: [], modNote: 'No stock Scirocco in AC or AMS2 — link an installed mod car.' },

  // Rally
  { id: 'rally-595', series: 'rally', tier: 1, name: 'Fiat-Abarth 595 (classic tarmac)', era: '1960s', price: 6300, drivetrain: 'RWD', class: 'road', body: 'rally', surfaces: ['tarmac'],
    sims: [AC(['ks_abarth_595ss'], 'base', { variants: { stage1: 'ks_abarth_595ss_s1', stage2: 'ks_abarth_595ss_s2' }, note: 'A cheap tarmac / hillclimb starter. Stage 1/2 = Kunos 595 SS Step 1 / Step 2.' })] },
  { id: 'rally-205', series: 'rally', tier: 1, name: 'Peugeot 205 Rallye (gravel)', era: '1988', price: 6900, drivetrain: 'FWD', class: 'road', body: 'rally', surfaces: ['gravel', 'tarmac'],
    sims: [], modNote: 'No stock gravel rally car in AC or AMS2 — link an installed rally mod.' },
  { id: 'rally-escort', series: 'rally', tier: 2, name: 'Ford Escort RS1600 (Mk1)', era: '1970', price: 15500, drivetrain: 'RWD', class: 'road', body: 'rally', surfaces: ['tarmac'],
    sims: [AC(['ks_ford_escort_mk1'], 'dlc', { note: 'Kunos car (paid DLC) — tarmac only in stock AC.' })] },
  { id: 'rally-polo-rx', series: 'rally', tier: 3, name: 'Volkswagen Polo RX', era: '2018', price: 36000, drivetrain: 'AWD', class: 'other', body: 'rally', surfaces: ['gravel', 'tarmac'],
    sims: [AMS2('Volkswagen Polo RX', [['polo', 'rx']], 'dlc', { dlcName: 'Adrenaline Pack Pt 1', note: 'Rallycross car; races AMS2 rallycross layouts.' })], modNote: 'Not stock in Assetto Corsa.' },
  { id: 'rally-quattro', series: 'rally', tier: 3, name: 'Audi Sport quattro (rally)', era: '1985', price: 39000, drivetrain: 'AWD', class: 'other', body: 'rally', surfaces: ['tarmac'],
    sims: [AC(['ks_audi_sport_quattro_rally'], 'base', { note: 'Kunos base-game folder ks_audi_sport_quattro_rally. The car scanner shows its exact name once scanned.' })] }
]
// v1.5.2: S-class hot hatches (Liam's mod cars) join the dealership as tier 4 of the Hot Hatch series.
CAREER_CARS.push(...S_CLASS_CARS)
// Drive-19 Transit, Classic 4x4, Pickup and Performance SUV cars.
CAREER_CARS.push(...DRIVE_DEALER_CARS)
// Installer (3) tournament cars whose ids are not in the drive-19 list stay buyable, on the matching class.
{
  const have = new Set(CAREER_CARS.map((c) => c.id))
  for (const raw of SPECIAL_SERIES_DEALER_CARS as unknown as CareerCar[]) {
    if (have.has(raw.id)) continue
    const folder = raw.acFolderGuess ?? ''
    const series = raw.id.startsWith('transit-') ? 'transit' : raw.id === 'offroad-merc-g63' ? 'suv' : raw.id === 'offroad-toyota-hilux-revo' ? 'pickup' : (seriesForFolder(folder) ?? 'offroad')
    CAREER_CARS.push({ ...raw, series })
    have.add(raw.id)
  }
}
// Tournament, vintage-cup and formula-team cars that were missing from the dealership. Same ids as the events.
{
  const have = new Set(CAREER_CARS.map((c) => c.id))
  for (const car of EVENT_DEALER_CARS) {
    if (have.has(car.id)) continue
    CAREER_CARS.push(car)
    have.add(car.id)
  }
}
// Official Kunos road, GT and race cars that fill each manufacturer's line-up.
{
  const have = new Set(CAREER_CARS.map((c) => c.id))
  for (const car of ROAD_LINEUP_CARS) {
    if (have.has(car.id)) continue
    CAREER_CARS.push(car)
    have.add(car.id)
  }
}
// Common road mods that passed a live Assetto World page check.
{
  const have = new Set(CAREER_CARS.map((c) => c.id))
  for (const car of [...ROAD_MOD_CARS, ...LMP_FORMULA_MOD_CARS]) {
    if (have.has(car.id)) continue
    CAREER_CARS.push(car)
    have.add(car.id)
  }
}
// Page-1 highest-rated Assetto World cars for each dealership brand, after the page audit.
{
  const have = new Set(CAREER_CARS.map((c) => c.id))
  const folders = new Set(CAREER_CARS.flatMap((c) => c.sims.flatMap((s) => s.ids.map((id) => id.toLowerCase()))))
  for (const car of AW_PAGE1_CARS) {
    const ids = car.sims.flatMap((s) => s.ids.map((id) => id.toLowerCase()))
    if (have.has(car.id) || ids.some((id) => folders.has(id))) continue
    CAREER_CARS.push(car)
    have.add(car.id)
    for (const id of ids) folders.add(id)
  }
}
for (const car of CAREER_CARS) Object.assign(car, applyCatalogueFacts(car))
// Older club and cup ids that the one-category de-duplication folded into the vintage catalogue car.
for (const [alias, source] of [['rec-touring-bmw-m3-e30-group-a', 'vin-bmw-m3-gra'], ['rec-touring-mercedes-benz-190e-evo-ii', 'vin-merc-190e']] as const) {
  const car = CAREER_CARS.find((c) => c.id === source)
  if (car && !CAREER_CARS.some((c) => c.id === alias)) CAREER_CARS.push({ ...car, id: alias, dealerHidden: true })
}
export const careerCarById = (id: string) => CAREER_CARS.find((c) => c.id === id)

// ───────────────────────────── garages & facilities

export type GarageTier = 'lockup' | 'unit' | 'workshop' | 'compound'
export interface GarageDef { id: GarageTier; name: string; price: number; slots: number; maxSlots: number; slotPrice: number; blurb: string }
export const GARAGES: GarageDef[] = [
  { id: 'lockup', name: 'Lock-up garage', price: 12000, slots: 1, maxSlots: 2, slotPrice: 6000, blurb: 'A rented single lock-up behind a row of shops. Room for one car and a toolbox.' },
  { id: 'unit', name: 'Industrial unit', price: 45000, slots: 3, maxSlots: 5, slotPrice: 12000, blurb: 'A proper unit on a trading estate: three bays, a ramp and space to grow.' },
  { id: 'workshop', name: 'Race workshop', price: 140000, slots: 6, maxSlots: 10, slotPrice: 25000, blurb: 'A full race workshop with transporter parking, a data room and a parts store.' },
  { id: 'compound', name: 'Racing compound', price: 450000, slots: 20, maxSlots: 999, slotPrice: 0, blurb: 'Your own compound. Unlimited car slots at the final stage. Full team facilities.' }
]
export const garageById = (id: string) => GARAGES.find((g) => g.id === id)!

export type FacilityId = 'simroom' | 'partsstore' | 'paintbooth' | 'tyrebay'
export interface FacilityDef { id: FacilityId; name: string; price: number; minGarage: GarageTier; effect: string }
export const FACILITIES: FacilityDef[] = [
  { id: 'simroom', name: 'Sim & data room', price: 18000, minGarage: 'unit', effect: '+25% training XP from lessons, challenges and practice.' },
  { id: 'partsstore', name: 'Parts store', price: 15000, minGarage: 'unit', effect: '−20% maintenance and repair costs.' },
  { id: 'paintbooth', name: 'Paint booth', price: 9000, minGarage: 'lockup', effect: '−30% on Apex livery designs.' },
  { id: 'tyrebay', name: 'Tyre bay', price: 11000, minGarage: 'unit', effect: 'Store up to 12 tyre sets; bulk sets 15% cheaper.' }
]

// ───────────────────────────── upgrades

/** Cost of each stage as a fraction of the car's price (paid when moving to that stage). */
export const STAGE_COST: Record<Stage, number> = { street: 0, stage1: 0.35, stage2: 0.55, race: 0.9 }
/** Highest event tier a car at this stage may enter. */
export const STAGE_EVENT_TIER: Record<Stage, 1 | 2 | 3 | 4> = { street: 1, stage1: 2, stage2: 3, race: 4 }
/** In-sim AI strength (AC race.ini AI_LEVEL). v1.5.5: the same at every stage. Upgrades add power to the car (stageSpec.ts) and the AI field runs the same spec; an upgrade never raises AI skill. */
export const STAGE_AI: Record<Stage, number> = { street: 80, stage1: 80, stage2: 80, race: 80 }
/** Career-only pace-target factor per stage. v1.5.5: 1.0 everywhere: rivals run the same spec as the player, so an upgrade no longer makes the pace targets faster on its own. */
export const STAGE_RIVAL_PACE: Record<Stage, number> = { street: 1.0, stage1: 1.0, stage2: 1.0, race: 1.0 }
export const STAGE_SETUP_FOCUS: Record<Stage, { systems: string[]; circuit: string; rally: string }> = {
  street: { systems: ['tyre-pressures'], circuit: 'Stock setup. Only tyre pressures, to get into the window.', rally: 'Stock setup. Tyre pressures for the surface: lower on gravel, higher on tarmac.' },
  stage1: { systems: ['tyre-pressures', 'brake-bias', 'camber', 'ride-height'], circuit: 'Pressures, brake bias and camber for the track.', rally: 'Surface kit: gravel = raise ride height and soften springs/dampers; tarmac = lower and stiffen. Set brake bias for the surface.' },
  stage2: { systems: ['differential', 'gearing', 'arb', 'toe'], circuit: 'Differential, gearing and anti-roll bars for the corner mix.', rally: 'Differential locking (more preload on gravel for traction), gear ratios for the stage length, anti-roll bars.' },
  race: { systems: ['wing', 'dampers', 'springs', 'traction-control', 'fuel-load'], circuit: 'Full race setup: dampers, springs, and aero where the car has it.', rally: 'Full rally spec: dampers per surface, springs, final drive for the fastest section.' }
}
export const AI_LEVEL_FOR = (stage: Stage, level: 'casual' | 'semipro' | 'pro') => Math.min(100, STAGE_AI[stage] + (level === 'casual' ? -3 : level === 'pro' ? 3 : 0))

// ───────────────────────────── liveries

export interface LiveryDesign { id: string; name: string; price: number; base: string; stripe: string; accent: string; pattern: 'solid' | 'stripes' | 'halves' | 'chevron' | 'racing-number' | 'sponsor'; unlock?: true }
export const LIVERIES: LiveryDesign[] = [
  { id: 'apex-red', name: 'Apex Signature', price: 900, base: '#ff2d55', stripe: '#ffffff', accent: '#12151e', pattern: 'stripes' },
  { id: 'gulfish', name: 'Powder & Marigold', price: 1400, base: '#7fc3e6', stripe: '#ff8a1a', accent: '#1b1f2b', pattern: 'chevron' },
  { id: 'midnight', name: 'Midnight Run', price: 1100, base: '#141a2e', stripe: '#22d3ee', accent: '#a78bfa', pattern: 'halves' },
  { id: 'lime-dub', name: 'Lime Dub', price: 800, base: '#b9f227', stripe: '#111111', accent: '#ffffff', pattern: 'racing-number' },
  { id: 'heritage', name: 'Heritage Green', price: 1600, base: '#0f5132', stripe: '#f5e6b3', accent: '#c9a227', pattern: 'stripes' },
  { id: 'chequer', name: 'Chequered Past', price: 2200, base: '#f2f2f2', stripe: '#111111', accent: '#ff2d55', pattern: 'chevron' },
  { id: 'sunset', name: 'Sunset Strip', price: 1800, base: '#ff6a3d', stripe: '#ffd23f', accent: '#5b1e4f', pattern: 'halves' },
  { id: 'gravel-hero', name: 'Gravel Hero', price: 2000, base: '#ffffff', stripe: '#1d4ed8', accent: '#e11d48', pattern: 'sponsor' },
  // unlock-only (earned through career events, never sold)
  { id: 'lv-first-win', name: 'First Win Gold', price: 0, base: '#c9a227', stripe: '#12151e', accent: '#ffffff', pattern: 'stripes', unlock: true },
  { id: 'lv-clean-sheet', name: 'Clean Sheet', price: 0, base: '#f5f7fb', stripe: '#35f29a', accent: '#12151e', pattern: 'racing-number', unlock: true },
  { id: 'lv-champion', name: 'Champion Chequer', price: 0, base: '#12151e', stripe: '#c9a227', accent: '#ffffff', pattern: 'chevron', unlock: true },
  { id: 'lv-stage-master', name: 'Stage Master', price: 0, base: '#ffb020', stripe: '#12151e', accent: '#ff2d55', pattern: 'sponsor', unlock: true },
  { id: 'lv-fr-touring', name: 'Road Touring 100', price: 0, base: '#1e293b', stripe: '#38bdf8', accent: '#f8fafc', pattern: 'stripes', unlock: true },
  { id: 'lv-fr-grandtour', name: '1,000-Mile Club', price: 0, base: '#111827', stripe: '#fbbf24', accent: '#f59e0b', pattern: 'chevron', unlock: true }
]
export const SKIN_UNLOCK_PRICE = 300

// ───────────────────────────── racewear

export type WearSlot = 'suit' | 'gloves' | 'boots'
export interface WearItem {
  id: string; slot: WearSlot; name: string; price: number; primary: string; secondary: string; design: 'plain' | 'stripe' | 'halo' | 'chequer' | 'flame' | 'split'; unlock?: true
  /** Race-attire baseline (Meshy 3D piece): the attire GLB in assets/attire3d that this item puts on your 3D driver. */
  model?: string
  /** Licence grade needed before it can be bought (2 Club, 3 National, 4 International). */
  licence?: 2 | 3 | 4
  /** Studio render used for the shop card (assets/attire), instead of a kit photo. */
  still?: string
  /** Credit / trademark line shown on the card and in Credits. */
  credit?: string
  /** v1.5: comes with a 3D driver model's kit; can only be bought once that driver is unlocked (e.g. the Renault racer). */
  driver?: 'renault-blue'
  /** v1.5.8 shop description. */
  blurb?: string
}
const MESHY_CREDIT = (model: string, marks: string) => `3D model made by Liam Gate in Meshy (${model}, image-to-3D). Carries ${marks}; not affiliated with or endorsed by the mark owners.`
export const RACEWEAR: WearItem[] = [
  // v1.5.8: every item is a real 3D piece fitted in Blender to the finger-rigged driver, so helmets, overalls, gloves and boots
  // mix and match freely. The white kit is the free starter kit. Prices step up by licence; change them here.
  { id: 's-white-suit', slot: 'suit', name: 'Starter overalls — white/black/red', price: 0, primary: '#f2f2f2', secondary: '#d0202a', design: 'stripe', model: 'suit_white-suit.glb', still: 'suit_white-suit.webp', blurb: 'Your first race overalls: white with black and red panels. Issued free with your career.', credit: '3D overalls from the Racing Driver In White Suit model made by Liam Gate in Meshy.' },
  { id: 'g-white-suit', slot: 'gloves', name: 'Starter race gloves — black/red', price: 0, primary: '#16171b', secondary: '#d0202a', design: 'plain', model: 'gloves_white-suit.glb', still: 'gloves_white-suit.webp', blurb: 'Black gauntlet gloves with red trim, part of the free starter kit.', credit: '3D gloves from the Racing Driver In White Suit model made by Liam Gate in Meshy.' },
  { id: 'b-white-suit', slot: 'boots', name: 'Starter race boots — black', price: 0, primary: '#15161a', secondary: '#c8202a', design: 'plain', model: 'boots_white-suit.glb', still: 'boots_white-suit.webp', blurb: 'Lightweight black race boots, part of the free starter kit.', credit: '3D boots from the Racing Driver In White Suit model made by Liam Gate in Meshy.' },
  { id: 's-sodi', slot: 'suit', name: 'SODI kart overalls — black/orange', price: 1800, primary: '#0c0909', secondary: '#f9680b', design: 'stripe', model: 'suit_sodi-kart.glb', still: 'suit_sodi-kart.webp', blurb: 'Karting overalls in black with orange flashes.', credit: MESHY_CREDIT('SODI Racing Overalls', 'SODI, Rotax and sponsor marks') },
  { id: 's-white-team', slot: 'suit', name: 'Team overalls — white', price: 2800, primary: '#fafbfb', secondary: '#ed1e1c', design: 'stripe', licence: 2, model: 'suit_white-team.glb', still: 'suit_white-team.webp', blurb: 'White team overalls with red sponsor panels.', credit: MESHY_CREDIT('White Racing Overalls', 'Red Bull and sponsor marks') },
  { id: 's-sparco-black', slot: 'suit', name: 'Sparco overalls — black/orange', price: 3900, primary: '#121212', secondary: '#f26a1b', design: 'split', licence: 2, model: 'suit_sparco-black.glb', still: 'suit_sparco-black.webp', blurb: 'Black Sparco race overalls with orange and white side panels.', credit: MESHY_CREDIT('Sparco Racing Suit', 'Sparco marks') },
  { id: 's-petronas', slot: 'suit', name: 'Works overalls — black/teal', price: 4800, primary: '#101111', secondary: '#7feeec', design: 'split', licence: 3, model: 'suit_petronas-works.glb', still: 'suit_petronas-works.webp', blurb: 'Factory-team black overalls with teal accents.', credit: MESHY_CREDIT('Petronas Racing Overalls', 'Petronas and sponsor marks') },
  { id: 's-purple-sparco', slot: 'suit', name: 'Sparco Prime overalls — purple', price: 5400, primary: '#2a1d4f', secondary: '#7a4fd6', design: 'stripe', licence: 3, model: 'suit_purple-sparco.glb', still: 'suit_purple-sparco.webp', blurb: 'Deep purple and black Sparco overalls with white piping. Matches the purple Sparco boots.', credit: MESHY_CREDIT('Purple Sparco Racing Suit', 'Sparco marks') },
  { id: 's-martini-gt', slot: 'suit', name: 'GT heritage overalls — white/Martini stripes', price: 6000, primary: '#f4f4f4', secondary: '#c8102e', design: 'stripe', licence: 3, model: 'suit_martini-gt.glb', still: 'suit_martini-gt.webp', blurb: 'White endurance overalls with classic red and blue heritage stripes.', credit: MESHY_CREDIT('Racing Suit Model', 'Martini, Porsche and sponsor marks') },
  { id: 's-navy-team', slot: 'suit', name: 'Team overalls — navy/red', price: 6200, primary: '#050e30', secondary: '#e52018', design: 'split', licence: 4, model: 'suit_navy-team.glb', still: 'suit_navy-team.webp', blurb: 'Navy team overalls with red sponsor panels.', credit: MESHY_CREDIT('Racing Overalls', 'Red Bull and sponsor marks') },
  { id: 's-yokohama-teal', slot: 'suit', name: 'Yokohama works overalls — teal/black', price: 7200, primary: '#14181b', secondary: '#1fc2c2', design: 'split', licence: 4, model: 'suit_yokohama-teal.glb', still: 'suit_yokohama-teal.webp', blurb: 'Black works overalls with teal flashes and a full sponsor layout.', credit: MESHY_CREDIT('Refined Racing Suit', 'Yokohama and sponsor marks') },
  { id: 's-renault-blue', slot: 'suit', name: 'Works overalls — Renault blue/yellow', price: 3200, primary: '#2a7fd0', secondary: '#f2c200', design: 'split', model: 'suit_renault-blue.glb', still: 'suit_renault-blue.webp', blurb: 'Mid-2000s light-blue and yellow works overalls.', credit: '3D overalls from the Blue Renault Racer model made by Liam Gate in Meshy. Carries real sponsor marks.' },
  { id: 'g-trueforce', slot: 'gloves', name: 'TRUEFORCE strapped gloves — black/white', price: 1300, primary: '#141414', secondary: '#f0f0f0', design: 'plain', licence: 2, model: 'gloves_trueforce.glb', still: 'gloves_trueforce.webp', blurb: 'Strapped sim-racing gloves with a wrist strap, black with white detailing.', credit: MESHY_CREDIT('Glove With Strap', 'Logitech G marks') },
  { id: 'g-ferrari', slot: 'gloves', name: 'Gauntlet race gloves — red', price: 1100, primary: '#e00b0a', secondary: '#080606', design: 'plain', licence: 2, model: 'gloves_ferrari-red.glb', still: 'gloves_ferrari-red.webp', blurb: 'Red gauntlet race gloves.', credit: MESHY_CREDIT('Ferrari Left/Right Glove', 'Ferrari marks') },
  { id: 'g-renault', slot: 'gloves', name: 'Works race gloves — silver/blue', price: 900, primary: '#c9ced6', secondary: '#2a5db0', design: 'plain', model: 'gloves_renault-blue.glb', still: 'gloves_renault-blue.webp', blurb: 'Silver and blue works gloves.', credit: '3D gloves from the Blue Renault Racer model made by Liam Gate in Meshy.' },
  { id: 'b-purple-sparco', slot: 'boots', name: 'Sparco race boots — purple', price: 1400, primary: '#3a1f6e', secondary: '#f2f2f2', design: 'plain', licence: 2, model: 'boots_purple-sparco.glb', still: 'boots_purple-sparco.webp', blurb: 'Purple and white Sparco race boots with a thin, grippy sole.', credit: MESHY_CREDIT('Purple Sparco Racing Boots', 'Sparco marks') },
  { id: 'b-renault-blue', slot: 'boots', name: 'Works race boots — blue', price: 900, primary: '#2a5db0', secondary: '#c9ced6', design: 'plain', model: 'boots_renault-blue.glb', still: 'boots_renault-blue.webp', blurb: 'Blue works race boots.', credit: '3D boots from the Blue Renault Racer model made by Liam Gate in Meshy.' }
]
/** Licence grade name for racewear gates. */
export const WEAR_LICENCE_NAME: Record<2 | 3 | 4, string> = { 2: 'Apex Club Licence', 3: 'Apex National Licence', 4: 'Apex International Licence' }
export const wearById = (id: string) => RACEWEAR.find((w) => w.id === id)
/** v1.4.7: photo helmets retired. Prices people may have paid for them, refunded on save migration. */
export const RETIRED_PHOTO_HELMETS: { id: string; name: string; price: number }[] = [
  { id: 'h-stripe', name: 'Full-face helmet — red/silver', price: 1200 }, { id: 'h-halo', name: 'Full-face helmet — black', price: 1800 },
  { id: 'h-chequer', name: 'Full-face helmet — shark graphic', price: 3200 }, { id: 'h-flame', name: 'Full-face helmet — red/yellow', price: 2600 }
]
/** v1.5.8: racewear that only recoloured the old driver (no 3D model of its own) is gone from the shop. Paid ones are refunded
 *  on save migration; the free and earned ones are simply replaced by the 3D starter kit. */
export const RETIRED_FLAT_ATTIRE: { id: string; name: string; price: number }[] = [
  { id: 's-red', name: 'Race suit — red', price: 1500 }, { id: 's-cyan', name: 'Race suit — white', price: 1500 }, { id: 's-gold', name: 'Pro suit — yellow', price: 4200 },
  { id: 'g-red', name: 'Race gloves — black/red', price: 450 }, { id: 'g-white', name: 'Race gloves — white', price: 450 },
  { id: 'b-red', name: 'Race boots — red', price: 600 }, { id: 'b-gold', name: 'Race boots — white/green', price: 900 }
]
export const RETIRED_FLAT_ATTIRE_IDS = ['s-basic', 's-red', 's-cyan', 's-gold', 'g-basic', 'g-red', 'g-white', 'b-basic', 'b-red', 'b-gold', 's-podium', 'g-clean', 'b-veteran']
/** The free 3D starter kit every career owns and starts in. */
export const STARTER_KIT = { suit: 's-white-suit', gloves: 'g-white-suit', boots: 'b-white-suit' } as const
export const RETIRED_PHOTO_HELMET_IDS = ['h-basic', 'h-stripe', 'h-halo', 'h-chequer', 'h-flame', 'h-first-win', 'h-champion', 'h-rally']
export const SKIN_TONES = ['#f1d3bd', '#e0b394', '#c68a62', '#9a6440', '#6b4129', '#3f2617']

// ───────────────────────────── helmet liveries (v1.4.6)
// Six rendered liveries (Blender, GT3 helmet model, original graphics, no real brands), one per career tier, plus Liam's
// Meshy helmets (Signature tier; credit lines carry the personal-use note for any real marks).
// Separate from the photo helmets in RACEWEAR: these are bought and equipped through career.helmets.
export type HelmetLiveryId = 'hl-rookie' | 'hl-club' | 'hl-crimson' | 'hl-national' | 'hl-claw' | 'hl-iridium' | 'hl-spectrum' | 'hl-pro' | 'hl-redshadow' | 'hl-elite' | 'hl-champion'
export type HelmetRule = { kind: 'start' } | { kind: 'licence'; grade: 2 | 3 | 4 } | { kind: 'title'; topTier: boolean }
export interface HelmetLiveryDef { id: HelmetLiveryId; key: string; tier: string; name: string; price: number; rule: HelmetRule; blurb: string; accent: string; unlockText: string; /** v1.4.9: set for helmets that aren't the original Blender liveries (credit line shown in the shop). */ credit?: string }
export const HELMET_LIVERIES: HelmetLiveryDef[] = [
  { id: 'hl-rookie', key: 'rookie', tier: 'Rookie', name: 'Grid Start', price: 0, rule: { kind: 'start' }, accent: '#ff7a3d', unlockText: 'Issued with your career', blurb: 'Gloss white with twin orange-and-red centre stripes and a satin-black lower band. Clean, classic, quick.' },
  { id: 'hl-club', key: 'club', tier: 'Club', name: 'Chevron Club', price: 1800, rule: { kind: 'licence', grade: 2 }, accent: '#ff8a3d', unlockText: 'Hold the Apex Club Licence', blurb: 'Gunmetal metallic flake with orange chevrons over the crown and a white #27 number roundel.' },
  // Liam's Meshy helmets (image-to-3D), added as race-attire baselines. Each sits on the price ladder by licence; change them here.
  { id: 'hl-crimson', key: 'crimson', tier: 'Signature', name: 'Crimson Fury', price: 3200, rule: { kind: 'licence', grade: 2 }, accent: '#c8102e', unlockText: 'Hold the Apex Club Licence', blurb: 'Matte black shell with crimson skull graphics, a rear spoiler and an amber-to-red mirrored visor.', credit: 'Helmet 3D model made by Liam Gate in Meshy (Crimson Fury, image-to-3D). Carries Red Bull marks, not affiliated.' },
  { id: 'hl-national', key: 'national', tier: 'National', name: 'Heritage Green', price: 4500, rule: { kind: 'licence', grade: 3 }, accent: '#c9a24a', unlockText: 'Hold the Apex National Licence', blurb: 'Deep British racing green with an ivory centre band, gold pinstripes and a classic #7 roundel.' },
  // v1.4.9: Liam's own Meshy helmet (image-to-3D). Price/unlock chosen to sit between National and Pro; change them here.
  { id: 'hl-claw', key: 'claw', tier: 'Signature', name: 'Purple Claw', price: 5200, rule: { kind: 'licence', grade: 3 }, accent: '#7b3fe4', unlockText: 'Hold the Apex National Licence', blurb: 'Gloss black with a deep purple chrome sheen, sculpted crown vents and Monster Energy claw marks in the paint.', credit: 'Helmet 3D model made by Liam Gate in Meshy (Purple Monster Energy Racing Helmet, image-to-3D). Carries Monster Energy marks, not affiliated.' },
  { id: 'hl-iridium', key: 'iridium', tier: 'Signature', name: 'Iridium Charger', price: 6500, rule: { kind: 'licence', grade: 3 }, accent: '#e8412c', unlockText: 'Hold the Apex National Licence', blurb: 'Gloss white with red and navy flashes, twin crown fins and an iridium gold-to-red mirrored visor.', credit: 'Helmet 3D model made by Liam Gate in Meshy (image-to-3D). Its paint carries real sponsor marks.' },
  { id: 'hl-spectrum', key: 'spectrum', tier: 'Signature', name: 'Sponsor Spectrum', price: 7800, rule: { kind: 'licence', grade: 3 }, accent: '#e46fa8', unlockText: 'Hold the Apex National Licence', blurb: 'White crown splashed with pink, navy and sky-blue geometric graphics, a dark tinted visor and a sponsor-covered chin bar.', credit: 'Helmet 3D model made by Liam Gate in Meshy (Multicolored Racing Helmet With Sponsor, image-to-3D). Carries Binance and other sponsor marks, not affiliated.' },
  { id: 'hl-pro', key: 'pro', tier: 'Pro', name: 'Carbon Strike', price: 9000, rule: { kind: 'licence', grade: 4 }, accent: '#ff5a1f', unlockText: 'Hold the Apex International Licence', blurb: 'Exposed twill carbon over matte black, cut by a red-to-orange strike blade along each side. #44.' },
  { id: 'hl-redshadow', key: 'redshadow', tier: 'Signature', name: 'Red Shadow', price: 12000, rule: { kind: 'licence', grade: 4 }, accent: '#e0262b', unlockText: 'Hold the Apex International Licence', blurb: 'Arai full-face in gloss black and red-orange with a white star on each side and a clear visor.', credit: 'Helmet 3D model made by Liam Gate in Meshy (Arai Red And Black Racer Helmet, image-to-3D). Carries Arai marks, not affiliated.' },
  { id: 'hl-elite', key: 'elite', tier: 'Elite', name: 'Pearl Inferno', price: 16000, rule: { kind: 'title', topTier: false }, accent: '#d7261e', unlockText: 'Win a season championship', blurb: 'Pearl-white flake shell with swept flame blades burning from amber to deep red, outlined in gloss black.' },
  { id: 'hl-champion', key: 'champion', tier: 'Champion', name: 'Gold Leaf Champion', price: 28000, rule: { kind: 'title', topTier: true }, accent: '#f1c75b', unlockText: 'Win a Masters (tier 4) championship', blurb: 'Gold-leaf crown over piano black, tone-on-tone chequers down the side, and a #1 roundel.' }
]
export const HELMET_VIEWS = ['hero', 'side', 'rear'] as const
export type HelmetView = (typeof HELMET_VIEWS)[number]
export const helmetById = (id: string | null | undefined) => HELMET_LIVERIES.find((h) => h.id === id)
export const HELMET_DEFAULT_OWNED: HelmetLiveryId[] = ['hl-rookie']

// ───────────────────────────── licences (fictional)

export type LicenceId = 'novice' | 'club' | 'national' | 'international' | 'rally-novice' | 'rally-club' | 'rally-national'
export interface LicenceDef {
  id: LicenceId; path: 'circuit' | 'rally'; name: string; grade: number; price: number; eventTier: 1 | 2 | 3 | 4
  fiaGrade?: string
  req: { programmeTests?: number; challenges?: number; cleanRaces?: number; rallyStages?: number; challengeTier?: string }
  blurb: string
}
export const LICENCES: LicenceDef[] = [
  { id: 'novice', path: 'circuit', name: 'Apex Novice Permit', grade: 1, fiaGrade: 'FIA Grade D (National)', price: 0, eventTier: 1, req: {}, blurb: 'Free with your first garage. Grassroots club racing, Karting, Hot Hatch & One-Make Cups.' },
  { id: 'club', path: 'circuit', name: 'Apex Club Licence', grade: 2, fiaGrade: 'FIA Grade C (ITC-C)', price: 1500, eventTier: 2, req: { programmeTests: 1, challenges: 2, cleanRaces: 3 }, blurb: 'FIA International Grade C equivalent. Touring Cars (BTCC / TCR), Junior Formula (F4 / Regional) & LMP3.' },
  { id: 'national', path: 'circuit', name: 'Apex National Licence', grade: 3, fiaGrade: 'FIA Grade B (ITB)', price: 6000, eventTier: 3, req: { programmeTests: 3, challenges: 6, cleanRaces: 8 }, blurb: 'FIA International Grade B equivalent. GT4, GT3, LMP3, LMP2, Formula 3, Formula 2 & team contracts.' },
  { id: 'international', path: 'circuit', name: 'Apex International Licence', grade: 4, fiaGrade: 'FIA Grade A / Super Licence', price: 18000, eventTier: 4, req: { programmeTests: 6, challenges: 12, cleanRaces: 20, challengeTier: 'silver' }, blurb: 'FIA Grade A / Super Licence tier. Endurance Hypercar prototypes (24h Le Mans) & Formula 1 (40+ SL pts).' },
  { id: 'rally-novice', path: 'rally', name: 'Stage Rally Novice Card', grade: 1, fiaGrade: 'FIA Rally5 / Rally4', price: 0, eventTier: 1, req: {}, blurb: 'Free. Entry-level National 2WD tarmac & gravel rally stages (Rally5 / Rally4).' },
  { id: 'rally-club', path: 'rally', name: 'Stage Rally Club Licence', grade: 2, fiaGrade: 'FIA ITC-R (Rally3)', price: 1800, eventTier: 2, req: { programmeTests: 1, rallyStages: 6 }, blurb: 'European & regional 4WD rally stages (Rally3).' },
  { id: 'rally-national', path: 'rally', name: 'National Rally Licence', grade: 3, fiaGrade: 'FIA WRC2 / Rally1', price: 7000, eventTier: 4, req: { programmeTests: 3, rallyStages: 20, challenges: 4 }, blurb: 'International WRC2 & WRC Rally1 championship events.' }
]
export const licenceById = (id: string) => LICENCES.find((l) => l.id === id)!

// ───────────────────────────── staff, transport, sponsors, teams, rivals

export type StaffId = 'engineer' | 'mechanic' | 'codriver' | 'trainer'
export interface StaffDef { id: StaffId; role: string; name: string; hire: number; wage: number; effect: string; rallyOnly?: boolean }
export const STAFF: StaffDef[] = [
  { id: 'engineer', role: 'Race engineer', name: 'Sam Hollis', hire: 2500, wage: 260, effect: 'Full briefings and debriefs with setup changes from your telemetry. +5% prize money.' },
  { id: 'mechanic', role: 'Mechanic', name: 'Dee Okafor', hire: 1500, wage: 150, effect: '−15% maintenance and repairs.' },
  { id: 'codriver', role: 'Co-driver', name: 'Rhys Penhallow', hire: 1800, wage: 180, effect: 'Stage calls and pacenote-style flavour (spoken). +3% rally prize money.', rallyOnly: true },
  { id: 'trainer', role: 'Driver coach', name: 'Mara Lindqvist', hire: 2200, wage: 160, effect: '+15% training XP; fitness work between rounds.' }
]

export type TransportId = 'trailer' | 'van' | 'transporter'
export interface TransportDef { id: TransportId; name: string; price: number; travelFactor: number; tyreStock: number; blurb: string }
export const TRANSPORT: TransportDef[] = [
  { id: 'trailer', name: 'Borrowed trailer', price: 0, travelFactor: 1, tyreStock: 2, blurb: 'Free starter. Full travel costs on every weekend. Room for 2 spare tyre sets. Time is simulated but the cost hits your balance.' },
  { id: 'van', name: 'Race van', price: 9000, travelFactor: 0.85, tyreStock: 4, blurb: 'Cuts weekend travel costs by 15%. Carry 4 tyre sets. Less wear on the wallet between rounds.' },
  { id: 'transporter', name: 'Team transporter', price: 32000, travelFactor: 0.7, tyreStock: 8, blurb: 'Cuts weekend travel costs by 30%. Carry 8 tyre sets. Professional look and lower running costs.' }
]

/** v1.5.36 contract archetypes: steady retainer, high-risk podium / win bonus, clean-driver bonus, storyline-linked deal. */
export type SponsorArchetype = 'retainer' | 'podium-bonus' | 'clean-driver' | 'storyline'
export const SPONSOR_ARCHETYPE_LABEL: Record<SponsorArchetype, string> = { retainer: 'Steady retainer', 'podium-bonus': 'High-risk podium / win bonus', 'clean-driver': 'Clean-driver bonus', storyline: 'Storyline deal' }
/** Sponsor tiers follow the licence grades: Clubman (1), Intermediate (2), Expert (3), Masters (4). */
export type SponsorTier = 1 | 2 | 3 | 4
export const SPONSOR_TIER_LABEL: Record<SponsorTier, string> = { 1: 'Clubman', 2: 'Intermediate', 3: 'Expert', 4: 'Masters' }
export interface SponsorObjective { id: string; label: string; pay: number; kind: 'clean-run' | 'top-n' | 'spread' | 'all-rounds' | 'stage-target' | 'clean-race'; n: number }
export type SponsorLevel = 'grassroots' | 'club' | 'national' | 'international'
export interface SponsorDef {
  id: string; name: string; colour: string; retainer: number; objectives: SponsorObjective[]; minLicenceGrade: number
  /** v1.5.36 (absent on the original four = derived from minLicenceGrade / objectives, see sponsorTier / sponsorArchetype) */
  tier?: SponsorTier
  archetype?: SponsorArchetype
  /** storyline deals: the story flag (storyline.ts) that has to be set before the sponsor will talk to you */
  requiresFlag?: string
  /** short pitch shown on the Team tab */
  pitch?: string
  /** Contract band. Missing = club. */
  level?: SponsorLevel
  category?: string
  winBonus?: number
  podiumBonus?: number
  livery?: string
  exclusive?: boolean
  penalty?: string
  logo?: string
}
export const SPONSORS: SponsorDef[] = [
  { id: 'rw-halfords', name: 'Halfords', colour: '#f97316', retainer: 180, minLicenceGrade: 0, tier: 1, archetype: 'retainer', level: 'grassroots', category: 'retail', logo: 'halfords', winBonus: 80, podiumBonus: 40, livery: 'Halfords mark on the rear quarter', pitch: 'The high-street motor store. A small retainer for a car they can point at.',
    objectives: [{ id: 'finish', label: 'Finish the race', pay: 80, kind: 'top-n', n: 16 }] },
  { id: 'rw-demon', name: 'Demon Tweeks', colour: '#f97316', retainer: 400, minLicenceGrade: 1, tier: 1, archetype: 'clean-driver', level: 'club', category: 'parts', logo: 'demon', winBonus: 120, podiumBonus: 60, pitch: 'Race parts supplier. They pay when the car comes home clean.',
    objectives: [{ id: 'clean3', label: '3 clean laps in a row', pay: 120, kind: 'clean-run', n: 3 }] },
  { id: 'rw-motul', name: 'Motul', colour: '#d71920', retainer: 700, minLicenceGrade: 2, tier: 2, archetype: 'retainer', level: 'national', category: 'oil', logo: 'motul', winBonus: 400, podiumBonus: 200, pitch: 'Engine oil partner. Steady money for a full season of starts.',
    objectives: [{ id: 'all', label: 'Start every round this season', pay: 1600, kind: 'all-rounds', n: 0 }] },
  { id: 'rw-castrol', name: 'Castrol', colour: '#0b6b3a', retainer: 800, minLicenceGrade: 2, tier: 2, archetype: 'clean-driver', level: 'national', category: 'oil', logo: 'castrol', winBonus: 450, podiumBonus: 220, pitch: 'They want clean, tidy races and a car that finishes.',
    objectives: [{ id: 'cleanrace', label: 'Finish a race with no incidents', pay: 900, kind: 'clean-race', n: 0 }] },
  { id: 'rw-pirelli', name: 'Pirelli', colour: '#ffd100', retainer: 650, minLicenceGrade: 2, tier: 2, archetype: 'podium-bonus', level: 'national', category: 'tyres', logo: 'pirelli', exclusive: true, winBonus: 1400, podiumBonus: 700, livery: 'Pirelli mark on both front wings', penalty: 'No second tyre sponsor while this deal runs.', pitch: 'Tyre partner. Modest retainer, stronger money for a podium.',
    objectives: [{ id: 'podium', label: 'Podium finish', pay: 1400, kind: 'top-n', n: 3 }, { id: 'stage', label: 'Beat the stage target on every stage of a rally', pay: 600, kind: 'stage-target', n: 0 }] },
  { id: 'rw-brembo', name: 'Brembo', colour: '#c8102e', retainer: 1400, minLicenceGrade: 3, tier: 3, archetype: 'clean-driver', level: 'national', category: 'brakes', logo: 'brembo', winBonus: 800, podiumBonus: 400, pitch: 'Brake partner. Clean laps and incident-free finishes pay.',
    objectives: [{ id: 'clean10', label: '10 clean laps in a row in a race', pay: 1200, kind: 'clean-run', n: 10 }, { id: 'top5', label: 'Finish top 5', pay: 400, kind: 'top-n', n: 5 }] },
  { id: 'rw-sparco', name: 'Sparco', colour: '#e10600', retainer: 1100, minLicenceGrade: 3, tier: 3, archetype: 'storyline', level: 'national', category: 'kit', logo: 'sparco', requiresFlag: 'mediaStar', winBonus: 1500, podiumBonus: 900, pitch: 'Racewear partner. They want the driver who gives them headlines.',
    objectives: [{ id: 'all', label: 'Start every round this season', pay: 2400, kind: 'all-rounds', n: 0 }, { id: 'podium', label: 'Podium finish', pay: 900, kind: 'top-n', n: 3 }] },
  { id: 'rw-mobil1', name: 'Mobil 1', colour: '#0b1f4b', retainer: 1600, minLicenceGrade: 3, tier: 3, archetype: 'podium-bonus', level: 'international', category: 'oil', logo: 'mobil1', winBonus: 4000, podiumBonus: 2200, pitch: 'They pay properly when you stand on the podium.',
    objectives: [{ id: 'podium', label: 'Podium finish', pay: 2200, kind: 'top-n', n: 3 }, { id: 'win', label: 'Win the race', pay: 4000, kind: 'top-n', n: 1 }] },
  { id: 'rw-bosch', name: 'Bosch', colour: '#e20015', retainer: 1300, minLicenceGrade: 1, tier: 1, archetype: 'storyline', level: 'club', category: 'electronics', logo: 'bosch', requiresFlag: 'dataDriven', winBonus: 900, podiumBonus: 500, pitch: 'Electronics partner. They only back drivers who work the data.',
    objectives: [{ id: 'top5', label: 'Finish top 5', pay: 900, kind: 'top-n', n: 5 }, { id: 'spread', label: 'Race lap spread under 1.0 s', pay: 500, kind: 'spread', n: 1 }] },
  { id: 'rw-shell', name: 'Shell', colour: '#ffd500', retainer: 3200, minLicenceGrade: 4, tier: 4, archetype: 'retainer', level: 'international', category: 'fuel', logo: 'shell', winBonus: 2000, podiumBonus: 1000, pitch: 'Fuel partner at Masters level. A large retainer for a full season.',
    objectives: [{ id: 'all', label: 'Start every round this season', pay: 6000, kind: 'all-rounds', n: 0 }] },
  { id: 'rw-redbull', name: 'Red Bull', colour: '#1e3a8a', retainer: 1800, minLicenceGrade: 4, tier: 4, archetype: 'podium-bonus', level: 'international', category: 'energy', logo: 'redbull', winBonus: 9000, podiumBonus: 3500, pitch: 'Win bonus first. The retainer is secondary.',
    objectives: [{ id: 'win', label: 'Win the race', pay: 9000, kind: 'top-n', n: 1 }, { id: 'podium', label: 'Podium finish', pay: 3500, kind: 'top-n', n: 3 }] },
  { id: 'rw-michelin', name: 'Michelin', colour: '#003da5', retainer: 2800, minLicenceGrade: 4, tier: 4, archetype: 'storyline', level: 'international', category: 'tyres', logo: 'michelin', exclusive: true, requiresFlag: 'loyal', winBonus: 2500, podiumBonus: 1200, pitch: 'Endurance tyre partner. They back drivers who stayed loyal to their team.',
    objectives: [{ id: 'cleanrace', label: 'Finish a race with no incidents', pay: 2500, kind: 'clean-race', n: 0 }] },
  { id: 'rw-rolex', name: 'Rolex', colour: '#0b3d2e', retainer: 3600, minLicenceGrade: 4, tier: 4, archetype: 'storyline', level: 'international', category: 'watch', logo: 'rolex', requiresFlag: 'factorySeat', winBonus: 3000, podiumBonus: 1800, pitch: 'Timing partner. Masters money for a factory-seat season.',
    objectives: [{ id: 'all', label: 'Start every round this season', pay: 7000, kind: 'all-rounds', n: 0 }, { id: 'top5', label: 'Finish in the top 5', pay: 1800, kind: 'top-n', n: 5 }] },
  { id: 'rw-monster', name: 'Monster Energy', colour: '#84cc16', retainer: 1500, minLicenceGrade: 4, tier: 4, archetype: 'podium-bonus', level: 'international', category: 'energy', logo: 'monster', winBonus: 5000, podiumBonus: 2000, pitch: 'Tiny patience, big money if you stand on the podium.',
    objectives: [{ id: 'win', label: 'Win the race', pay: 5000, kind: 'top-n', n: 1 }, { id: 'podium', label: 'Podium finish', pay: 2000, kind: 'top-n', n: 3 }] }
]
/** Tier of a sponsor (the original four: their licence grade). */
export const sponsorTier = (d: SponsorDef): SponsorTier => (d.tier ?? (Math.max(1, Math.min(4, d.minLicenceGrade)) as SponsorTier))
/** Contract archetype (the original four are classified by their objectives). */
export function sponsorArchetype(d: SponsorDef): SponsorArchetype {
  if (d.archetype) return d.archetype
  if (d.objectives.some((o) => o.kind === 'all-rounds')) return 'retainer'
  if (d.objectives.some((o) => o.kind === 'top-n' && o.n <= 3)) return 'podium-bonus'
  return 'clean-driver'
}
/** How a sponsor is unlocked, in plain words. */
export function sponsorUnlockText(d: SponsorDef): string {
  const t = sponsorTier(d)
  return `${SPONSOR_TIER_LABEL[t]} tier · licence grade ${d.minLicenceGrade}+${d.requiresFlag ? ' · storyline deal (unlocked by a story choice)' : ''}`
}

export interface TeamDef { id: string; name: string; colour: string; series: SeriesId[]; minGrade: number; salary: number; coversEntry: boolean; clause: string; logo?: string; brand?: string }
export const TEAMS: TeamDef[] = [
  { id: 'rw-dynamics', name: 'Team Dynamics', colour: '#e10600', series: ['touring', 'hothatch'], minGrade: 2, salary: 900, coversEntry: true, clause: 'Average finish P6 or better in touring cars.', logo: 'dynamics', brand: 'honda' },
  { id: 'rw-wsr', name: 'West Surrey Racing', colour: '#1c69d4', series: ['touring'], minGrade: 2, salary: 950, coversEntry: true, clause: 'Podium in the touring championship.', logo: 'wsr', brand: 'bmw' },
  { id: 'rw-motorbase', name: 'Motorbase Performance', colour: '#1d4ed8', series: ['touring'], minGrade: 2, salary: 880, coversEntry: true, clause: 'Finish every touring round you start.', logo: 'motorbase', brand: 'ford' },
  { id: 'rw-msport', name: 'M-Sport', colour: '#1d4ed8', series: ['rally'], minGrade: 2, salary: 650, coversEntry: true, clause: 'Beat the stage target on half the stages.', logo: 'msport', brand: 'ford' },
  { id: 'rw-tgr', name: 'Toyota Gazoo Racing', colour: '#eb0a1e', series: ['rally'], minGrade: 3, salary: 1400, coversEntry: true, clause: 'Podium on a rally.', logo: 'tgr', brand: 'toyota' },
  { id: 'rw-hyundai', name: 'Hyundai Motorsport', colour: '#002c5f', series: ['rally'], minGrade: 3, salary: 1300, coversEntry: true, clause: 'Finish every stage you start.', logo: 'hyundai-motorsport', brand: 'hyundai' },
  { id: 'rw-akkodis', name: 'Akkodis ASP', colour: '#00a19c', series: ['gt3', 'endurance', 'gt4'], minGrade: 3, salary: 2800, coversEntry: true, clause: 'Average finish P5 or better in the Mercedes.', logo: 'akkodis', brand: 'mercedes' },
  { id: 'rw-craft', name: 'Craft-Bamboo Racing', colour: '#9ca3af', series: ['gt3', 'endurance'], minGrade: 3, salary: 2600, coversEntry: true, clause: 'Finish every GT race you start.', logo: 'craft', brand: 'mercedes' },
  { id: 'rw-afcorse', name: 'AF Corse', colour: '#f5d000', series: ['gt3', 'endurance', 'supercar'], minGrade: 3, salary: 3000, coversEntry: true, clause: 'Podium in the championship.', logo: 'afcorse', brand: 'ferrari' },
  { id: 'rw-manthey', name: 'Manthey Racing', colour: '#e5e7eb', series: ['gt3', 'endurance', 'gt4'], minGrade: 3, salary: 3100, coversEntry: true, clause: 'Beat your teammate in the championship.', logo: 'manthey', brand: 'porsche' },
  { id: 'rw-wrt', name: 'Team WRT', colour: '#1c69d4', series: ['gt3', 'gt4', 'endurance'], minGrade: 3, salary: 2900, coversEntry: true, clause: 'Average finish P5 or better.', logo: 'wrt', brand: 'bmw' },
  { id: 'rw-rowe', name: 'Walkenhorst Motorsport', colour: '#1c69d4', series: ['gt3', 'endurance'], minGrade: 3, salary: 2500, coversEntry: true, clause: 'No more than 1 DNF in the season.', logo: 'walkenhorst', brand: 'bmw' },
  { id: 'rw-ironlynx', name: 'Iron Lynx', colour: '#f5d000', series: ['gt3', 'endurance'], minGrade: 3, salary: 2700, coversEntry: true, clause: 'Finish every race: no DNFs.', logo: 'ironlynx', brand: 'lamborghini' },
  { id: 'rw-garage59', name: 'Garage 59', colour: '#ff8000', series: ['gt3', 'gt4'], minGrade: 3, salary: 2400, coversEntry: true, clause: 'Average finish P6 or better.', logo: 'garage59', brand: 'mclaren' },
  { id: 'rw-pfaff', name: 'Pfaff Motorsports', colour: '#d5001c', series: ['gt3', 'endurance'], minGrade: 3, salary: 2550, coversEntry: true, clause: 'Podium at least twice in the season.', logo: 'pfaff', brand: 'porsche' },
  { id: 'rw-prema', name: 'PREMA Racing', colour: '#e10600', series: ['f2', 'f3', 'formula'], minGrade: 3, salary: 2000, coversEntry: true, clause: 'Beat your teammate in the championship.', logo: 'prema', brand: 'prema' },
  { id: 'rw-art', name: 'ART Grand Prix', colour: '#e10600', series: ['f2', 'f3'], minGrade: 3, salary: 1900, coversEntry: true, clause: 'Score points in every round you start.', logo: 'art', brand: 'art' },
  { id: 'rw-hitech', name: 'Hitech', colour: '#00a3e0', series: ['f2', 'f3'], minGrade: 3, salary: 1850, coversEntry: true, clause: 'Beat your teammate in the championship.', logo: 'hitech', brand: 'hitech' },
  { id: 'rw-mp', name: 'MP Motorsport', colour: '#ff6a00', series: ['f2', 'f3'], minGrade: 3, salary: 1800, coversEntry: true, clause: 'Podium in the championship.', logo: 'mp', brand: 'mp' },
  { id: 'rw-trident', name: 'Trident', colour: '#1d4ed8', series: ['f2', 'f3'], minGrade: 3, salary: 1750, coversEntry: true, clause: 'Finish every round you start.', logo: 'trident', brand: 'trident' },
  { id: 'rw-ferrari-f1', name: 'Scuderia Ferrari', colour: '#dc0000', series: ['f1', 'formula'], minGrade: 4, salary: 7000, coversEntry: true, clause: 'Podium in the championship.', logo: 'ferrari', brand: 'ferrari' },
  { id: 'rw-mercedes-f1', name: 'Mercedes-AMG Petronas', colour: '#00d2be', series: ['f1', 'formula'], minGrade: 4, salary: 7200, coversEntry: true, clause: 'Beat your teammate in the championship.', logo: 'mercedes', brand: 'mercedes' },
  { id: 'rw-redbull-f1', name: 'Oracle Red Bull Racing', colour: '#1e3a8a', series: ['f1', 'formula'], minGrade: 4, salary: 7400, coversEntry: true, clause: 'Win the championship.', logo: 'redbullteam', brand: 'redbull' },
  { id: 'rw-mclaren-f1', name: 'McLaren Formula 1 Team', colour: '#ff8000', series: ['f1', 'formula'], minGrade: 4, salary: 7100, coversEntry: true, clause: 'Podium in the championship.', logo: 'mclaren', brand: 'mclaren' }
]

export const RIVAL_NAMES = ['Tommy Vance', 'Priya Halden', 'Jonah Krell', 'Ana Ruiz', 'Callum Reid', 'Niamh Doyle', 'Felix Brandt', 'Sofia Marchetti', 'Owen Pryce', 'Kenji Arai', 'Lena Vos', 'Marcus Hale', 'Isla Fenwick', 'Dario Conti', 'Freya Lund']
/** v1.5.1 extra fictional names for grids bigger than 16 cars (dealt from their own random stream so 12-car grids are unchanged). */
export const RIVAL_NAMES_EXTRA = ['Rory Calder', 'Mateo Silva', 'Hannah Okafor', 'Luca Bianchi', 'Elise Moreau', 'Ben Ashworth', 'Yuki Tanabe', 'Sam Whitlock', 'Clara Jensen', 'Aiden Brooks', 'Maya Patel', 'Viktor Novak', 'Grace Lindqvist', 'Theo Castell', 'Ruby Hargreaves']
/** v1.5.42: European and International seasons race their own fresh fields (fictional names, none shared with the British pool or each other); drivers promoted with the player still join first. */
export const RIVAL_NAMES_EUROPEAN = ['Henrik Aalto', 'Matteo Ferraro', 'Camille Durand', 'Jonas Weber', 'Lucía Navarro', 'Pieter de Graaf', 'Anouk Visser', 'Tomasz Kowal', 'Giulia Rinaldi', 'Sven Halvorsen', 'Marta Oliveira', 'Lukas Steiner', 'Inès Lambert', 'Nikolai Petrov', 'Eva Novotná', 'Adrien Faure', 'Katarina Horvat', 'Bruno Esteves', 'Ingrid Solberg', 'Florian Kessler', 'Chiara Lombardi', 'Mikkel Thorsen', 'Zofia Wiśniewska', 'Raphaël Girard', 'Jana Kraus', 'Diego Marín', 'Leonie Fischer', 'Oskar Lindgren', 'Alessio Moretti', 'Margot Leclerc']
export const RIVAL_NAMES_INTERNATIONAL = ['Kai Nakamura', 'Rafael Costa', 'Aisha Rahman', 'Jack Thornton', 'Mei Lin Zhao', 'Diego Alvarado', 'Priyanka Rao', 'Tane Walker', 'Omar Haddad', 'Sakura Ito', 'Lucas Fernandes', 'Zanele Dlamini', 'Ethan Cole', 'Valentina Ruiz', 'Arjun Mehta', 'Hiro Takeda', 'Isabela Souza', 'Malik Johnson', 'Chloe Martin', 'Ji-ho Park', 'Santiago Morales', 'Amara Nwosu', 'Declan O’Connell', 'Noor Al-Sayed', 'Kenta Mori', 'Gabriela Duarte', 'Tyler Brooks', 'Ayumi Kato', 'Mateus Lima', 'Nadia Karim']
/** The driver pool for a region: European / International have their own, every other region uses the home pool. */
export function rivalNamePool(region?: string | null): { main: string[]; extra: string[] } {
  const pool = region === 'european' ? RIVAL_NAMES_EUROPEAN : region === 'international' ? RIVAL_NAMES_INTERNATIONAL : null
  return pool ? { main: pool.slice(0, 15), extra: pool.slice(15) } : { main: RIVAL_NAMES, extra: RIVAL_NAMES_EXTRA }
}

// ───────────────────────────── events

export interface EventTierDef { tier: 1 | 2 | 3 | 4; name: string; entry: number; prize: number[]; raceLaps: number; qualiLaps: number; practiceLaps: number; stages: number }
/** prize[] = credits for P1..P12 vs pace targets. */
export const EVENT_TIERS: EventTierDef[] = [
  // Per-race purses and the Clubman/Intermediate/Expert/Masters entry fees below are flagged estimates.
  // Published figures that were verified are season fees or season awards, not these per-race purses:
  // British F4 2026 registration £27,500 per car (BARC 2026 sporting regulations).
  // GT4 European Series 2026 €34,000 full season and €6,200 per event, excluding VAT.
  // GT World Challenge Europe 2026 €95,000 full season for Pro/Gold/Silver.
  // BTCC 2024 driver registration £26,410 plus VAT.
  // British F4 2026 pays cup winners £25,000 toward the next season (https://fiaformula4.com/prizes/).
  // Race wins stay estimated so a club season can still fund the next real-priced car.
  { tier: 1, name: 'Clubman', entry: 150, prize: [2000, 1400, 1000, 800, 700, 600, 500, 400, 320, 260, 200, 150], raceLaps: 10, qualiLaps: 3, practiceLaps: 5, stages: 3 },
  { tier: 2, name: 'Intermediate', entry: 400, prize: [4000, 2800, 2000, 1600, 1400, 1200, 1000, 800, 640, 520, 400, 300], raceLaps: 15, qualiLaps: 3, practiceLaps: 6, stages: 4 },
  { tier: 3, name: 'Expert', entry: 900, prize: [8000, 5600, 4000, 3200, 2800, 2400, 2000, 1600, 1280, 1040, 800, 600], raceLaps: 20, qualiLaps: 3, practiceLaps: 6, stages: 5 },
  { tier: 4, name: 'Masters', entry: 1800, prize: [25000, 12000, 8000, 5000, 4000, 3000, 2500, 2000, 1500, 1000, 750, 500], raceLaps: 25, qualiLaps: 3, practiceLaps: 8, stages: 6 }
]
/** One-make cup prize money for P1..P12 (moved here from cup.ts in v1.5.6 so the repair cap can see it; cup.ts re-exports it). */
export const CUP_PRIZE = [1100, 850, 700, 580, 500, 430, 370, 320, 270, 230, 190, 160]
/** Season championship prize. Clubman hot hatch title is 16,000. P2 is 55% and P3 is 30%. Rounded to 100. */
/** Championship prize. Clubman title is the published British F4 2026 cup contribution of £25,000. Higher tiers scale from that figure. */
export const CHAMPIONSHIP_BASE = 25000
export const CHAMPIONSHIP_TIER = [1, 1.75, 3, 5.5] as const
export const CHAMPIONSHIP_PLACE = [1, 0.55, 0.3] as const
export const SERIES_PRIZE_FACTOR: Record<string, number> = {
  kart: 0.75, transit: 0.9, hothatch: 1, vwclub: 1, rally: 1.15, offroad: 1.2, pickup: 1.25, suv: 1.35, touring: 1.5, formula: 1.8, gt4: 2.2, supercar: 2.4, f3: 2.8, lmp3: 3.0, gt3: 3.6, lmp2: 3.9, f2: 4.0, hypercar: 4.2, endurance: 4.5, f1: 5.5
}
export function championshipPrize(series: string, tier: number, position: number): number {
  if (position < 1 || position > 3) return 0
  const club = makerClubById(series)
  const factor = SERIES_PRIZE_FACTOR[club?.parent ?? series] ?? 1
  const t = CHAMPIONSHIP_TIER[Math.max(0, Math.min(3, Math.round(tier) - 1))]
  return Math.round((CHAMPIONSHIP_BASE * factor * t * CHAMPIONSHIP_PLACE[position - 1]) / 100) * 100
}
/**
 * v1.5.6 (request: "make winning always be more than repairs cap repairs to less than the lowest race win amount"):
 * the smallest prize any race win pays across every career tier and the one-make cups (rally ×1.3 and staff bonuses only add).
 */
export const LOWEST_RACE_WIN = Math.min(...EVENT_TIERS.map((t) => t.prize[0]), CUP_PRIZE[0])
/** Share of the lowest race win a full repair (100% damage, all five zones, before any discount or sponsor cover) may cost at most. */
export const REPAIR_CAP_SHARE = 0.8
/** v1.5.6: the most any repair bill can be (gross, before parts-store / mechanic discounts and sponsor cover): always below a race win. */
export const REPAIR_COST_CAP = Math.floor(LOWEST_RACE_WIN * REPAIR_CAP_SHARE)
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0]
/** Championship points for a finishing place. P1 is index 0. Places past the table score 0. */
export const pointsForPlace = (position: number) => POINTS[position - 1] ?? 0
export const CLEAN_LAP_BONUS = 25
export const CONSISTENCY_BONUS = 200
/**
 * Per-event consumables. Touring, GT4, GT3 and endurance tyre sets use the Michelin
 * 24H Series 2026 price list, excluding VAT, four tyres, converted at 1 EUR = 0.83448 GBP:
 * touring 24/61-17 Pilot Sport GT S8M €408; GT4 30/68-18 Pilot Sport Cup GT H2 €601;
 * GT3 and endurance 31/71-18 Pilot Sport Cup GT H2 €652.
 * https://www.24hseries.com/gfx/TEAM%20INFO/05%20Michelin%20Tyres/Michelin_24H_SERIES_tyre_prices_2026.pdf
 * Fuel uses the DESNZ UK unleaded pump price of 148.3p/litre on 21 Dec 2026
 * (https://assets.publishing.service.gov.uk/media/6b2942e9151adcdc01d0cbb5/Weekly_Fuel_Prices_21-12-26.xlsx).
 * Litres per event, and tyre/fuel figures for series with no published set price, stay flagged estimates.
 * Published season entry fees, not used as the per-race club fee: British F4 2026 £27,500
 * (BARC sporting regulations); GT4 European Series 2026 €34,000 season / €6,200 event;
 * GT World Challenge Europe 2026 €95,000 season; BTCC 2024 driver registration £26,410 + VAT.
 */
export const CONSUMABLES: Record<SeriesId, { tyreSet: number; fuel: number }> = withClubs({
  hothatch: { tyreSet: 220, fuel: 60 }, kart: { tyreSet: 140, fuel: 20 }, vwclub: { tyreSet: 180, fuel: 50 }, rally: { tyreSet: 260, fuel: 70 }, transit: { tyreSet: 200, fuel: 80 }, offroad: { tyreSet: 280, fuel: 90 }, pickup: { tyreSet: 300, fuel: 100 }, suv: { tyreSet: 320, fuel: 100 },
  touring: { tyreSet: 1362, fuel: 120 }, gt4: { tyreSet: 2006, fuel: 180 }, gt3: { tyreSet: 2176, fuel: 300 }, lmp3: { tyreSet: 1950, fuel: 340 }, lmp2: { tyreSet: 2100, fuel: 420 }, supercar: { tyreSet: 1100, fuel: 240 }, hypercar: { tyreSet: 1900, fuel: 420 }, endurance: { tyreSet: 2176, fuel: 520 }, formula: { tyreSet: 900, fuel: 160 }, f3: { tyreSet: 750, fuel: 140 }, f2: { tyreSet: 1200, fuel: 220 }, f1: { tyreSet: 2400, fuel: 380 }
})
/** Sponsor retainers and team salaries remain flagged estimates. No published club retainer or driver salary was verified for these named deals.
 * Published club kart meeting fees, not used as the shared Clubman entry: Camberley Kart Club 2026 £65 members / £75 non-members;
 * Forest Edge Kart Club 2026 £65 / £75; Hunts Kart Racing Club 2026 £80 / £90; Dunkeswell Kart Club 2026 £85 / £95.
 * The career Clubman entry stays £150 because one fee covers kart, hatch, VW club and rally, and no single published figure covers all four.
 */
/** Wear per event as a fraction of car price (plus repairs per incident). */
export const MAINTENANCE_RATE = 0.012
export const REPAIR_PER_INCIDENT = 0.004

/** Travel bands from Liam's UK base. Venue regions come from the track's country; unknown/fictional = domestic (labelled nominal). */
export const TRAVEL = { domestic: { km: 250, cost: 90 }, europe: { km: 1300, cost: 380 }, far: { km: 9000, cost: 900 } }
export const EU = new Set(['IE', 'FR', 'BE', 'NL', 'DE', 'IT', 'ES', 'PT', 'AT', 'CH', 'DK', 'SE', 'NO', 'FI', 'PL', 'CZ', 'HU', 'SK', 'SI', 'HR', 'LU', 'MC', 'GR', 'EE', 'LV', 'LT'])

/**
 * Starting money. Garage lock-up is £12,000. The cheapest verified starter used for the opening buy
 * is a flagged kart estimate, so the grant covers the lock-up, that starter, and a small remainder.
 * Real road-car list prices are higher than the old fictional ladder; see catalogueOverlay.ts.
 */
export const STARTING_CREDITS = 78000
export const ROOKIE_LOAN = { amount: 5000, repayRate: 0.15, maxPerSeason: 1 }
export const SPONSOR_BAILOUT = { amount: 2500, threshold: 400 }
/** v1.5.5: cars sell for 50% of the purchase price and 50% of upgrades (engine.ts sellValue) */
export const RESALE = { car: 0.5, upgrades: 0.5 }
/** Travel multiplier by series: karts fit in a van with no trailer. */
export const SERIES_TRAVEL: Record<SeriesId, number> = withClubs({ hothatch: 1, kart: 0.5, vwclub: 1, rally: 1.1, transit: 1, offroad: 1.2, pickup: 1.25, suv: 1.3, touring: 1.2, gt4: 1.5, gt3: 2, lmp3: 2.1, lmp2: 2.3, supercar: 1.8, hypercar: 2.4, endurance: 2.5, formula: 1.4, f3: 1.8, f2: 2.1, f1: 2.8 })

/** Setup systems unlocked at a stage (cumulative: a Stage 2 car also gets Street and Stage 1 advice). */
export const unlockedSystems = (stage: Stage) => STAGES.slice(0, STAGES.indexOf(stage) + 1).flatMap((s) => STAGE_SETUP_FOCUS[s].systems)

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
export const BODY: Record<SeriesId, CareerCar['body']> = withClubs<CareerCar['body']>({ hothatch: 'hatch', kart: 'kart', vwclub: 'hatch', rally: 'rally', transit: 'hatch', offroad: 'rally', pickup: 'rally', suv: 'rally', touring: 'coupe', gt4: 'coupe', gt3: 'coupe', lmp3: 'proto', lmp2: 'proto', supercar: 'coupe', hypercar: 'coupe', endurance: 'proto', formula: 'formula', f3: 'formula', f2: 'formula', f1: 'formula' })
