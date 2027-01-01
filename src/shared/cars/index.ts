// Car library: classes, validation and the built-in rosters for sims whose cars can't be read
// from disk (packed archives or console games). Scanned cars come from src/main/cars/scanner.ts.
import type { SimId } from '../types'
import { isEngineFolder } from '../tracklib/validate'
import type { AcCarSpecs } from './acData'

export type CarClass =
  | 'hypercar' | 'lmp2' | 'lmp3' | 'gte' | 'gt1' | 'gt3' | 'gt4' | 'gt2' | 'cup' | 'tcr' | 'touring' | 'stock-car'
  | 'formula' | 'formula-junior' | 'historic-formula' | 'indycar' | 'road' | 'road-sport' | 'drift' | 'kart' | 'other'

export type Drivetrain = 'RWD' | 'FWD' | 'AWD'

export interface CarEntry {
  key: string
  sim: SimId
  id: string
  name: string
  brand?: string
  class: CarClass
  drivetrain?: Drivetrain
  source: 'scanned' | 'list'
  isMod?: boolean
  bhp?: number
  weightKg?: number
  year?: number
  tags?: string[]
  path?: string
  /** v1.5.2 fair grids: the real numbers read from ui_car.json and (when unpacked) the car's data folder. */
  specs?: AcCarSpecs
}

export interface CarScanReport { sim: SimId; label: string; roots: string[]; found: number; mods: number; method: 'scanned' | 'list' | 'not-found'; note?: string }
export interface CarLibrary { cars: CarEntry[]; reports: CarScanReport[]; scannedAt: string | null }

export const CLASS_LABEL: Record<CarClass, string> = {
  hypercar: 'Hypercar / LMDh', lmp2: 'LMP2', lmp3: 'LMP3', gte: 'GTE', gt1: 'GT1', gt3: 'GT3', gt4: 'GT4', gt2: 'GT2', cup: 'One-make cup (GTC)', tcr: 'TCR',
  touring: 'Touring car', 'stock-car': 'Stock car', formula: 'Formula (modern, high downforce)', 'formula-junior': 'Junior formula (F4/F3/FF)',
  'historic-formula': 'Historic formula', indycar: 'IndyCar', road: 'Road car', 'road-sport': 'Track-day / sports road car', drift: 'Drift car', kart: 'Kart', other: 'Other'
}

export const carKey = (sim: SimId, id: string) => `${sim}:car:${id.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`

/** Class from a name plus optional tags / AC "class" field. Order matters: specific before generic. */
export function classifyCar(name: string, tags: string[] = [], acClass?: string): CarClass {
  const t = ` ${[name, ...tags, acClass ?? ''].join(' ').toLowerCase()} `
  if (/\b(drift)\b/.test(t)) return 'drift'
  if (/\b(kart|karting)\b/.test(t)) return 'kart'
  if (/\b(hypercar|lmh|lmdh|gtp|963|499p|gr010|ts050|9x8|v-series\.r|m hybrid v8|a424|sc63|tipo ?6|arx-06|r18|919)\b/.test(t)) return 'hypercar'
  if (/\b(lmp2|oreca 07|p217|ligier js p2)\b/.test(t)) return 'lmp2'
  if (/\b(lmp3|js p3\d*|p320|p325)\b/.test(t)) return 'lmp3'
  if (/\b(gte|rsr|gtlm|488 gte|c8\.r|c7\.r)\b/.test(t)) return 'gte'
  if (/\b(gt4)\b/.test(t)) return 'gt4'
  if (/\b(gt3|lmgt3|gt3\.r)\b/.test(t) && !/\bcup\b/.test(t)) return 'gt3'
  if (/\b(gt2|935)\b/.test(t)) return 'gt2'
  if (/\b(cup|challenge|super trofeo|gtc|st evo2?|huracan st)\b/.test(t)) return 'cup'
  if (/\b(tcr)\b/.test(t)) return 'tcr'
  if (/\b(stock car|nascar|cruze|corolla stock|copa truck)\b/.test(t)) return 'stock-car'
  if (/\b(dallara ir|indycar|ir-?18|ir18|dw12)\b/.test(t)) return 'indycar'
  if (/\b(f4|f3|formula 3|formula ford|ff1600|formula vee|f-trainer|formula trainer|tatuus|formula renault|fr2\.0|abarth formula)\b/.test(t)) return 'formula-junior'
  if (/\b(lotus 49|lotus 72|lotus 98|historic|classic gen|f1 19[5-9]\d|1967|1972|1975|1985|ferrari 312)\b/.test(t)) return 'historic-formula'
  if (/\b(formula|f1|open ?wheel|open-wheel|single seater|super formula|sf23|ultimate|v10|v12 gen|reiza|f2|ks_ferrari_sf\d+|sf15|sf70|sf\d\d-?t?)\b/.test(t)) return 'formula'
  if (/\b(dtm|btcc|touring|supertouring|group a|m3 e30 gr ?a|super touring)\b/.test(t)) return 'touring'
  if (/\b(race|racing|gt1|group c|group 5|can-?am|prototype)\b/.test(t)) return 'other'
  if (/\b(track day|trackday|clubsport|cs|gt3 rs|gt2 rs|caterham|seven|ariel|atom|ktm x-?bow r|radical|exige|elise|m3 gts|zonda r|semi ?slick)\b/.test(t)) return 'road-sport'
  if (/\b(street|road)\b/.test(t) || acClass === 'street') return 'road'
  return 'road'
}

export function drivetrainOf(name: string, tags: string[] = [], spec?: string): Drivetrain | undefined {
  const t = [name, ...tags, spec ?? ''].join(' ').toLowerCase()
  if (/\b(awd|4wd|all-?wheel)\b/.test(t)) return 'AWD'
  if (/\bfwd\b|front-?wheel/.test(t)) return 'FWD'
  if (/\brwd\b|rear-?wheel/.test(t)) return 'RWD'
  return undefined
}

/**
 * Assetto Corsa car folder check: must have ui/ui_car.json plus car data (data.acd or a data/ folder)
 * or a .kn5 model — a folder that only *looks* like a car (engine/system names, empty) is skipped.
 */
export function acCarLooksReal(folder: string, rootFiles: string[], rootDirs: string[], hasUiCarJson: boolean): boolean {
  if (isEngineFolder(folder) || /^(_|\.)/.test(folder)) return false
  const data = rootFiles.some((f) => /^data\.acd$/i.test(f)) || rootDirs.some((d) => /^data$/i.test(d))
  const model = rootFiles.some((f) => /\.kn5$/i.test(f))
  return hasUiCarJson && (data || model)
}

/** rF2 / LMU vehicle folder (Installed/Vehicles/<car>): packed .mas/.mft content. */
export function rf2VehicleLooksReal(folder: string, fileNames: string[], subFolderFiles: string[][]): boolean {
  if (isEngineFolder(folder) || /^(_|\.)/.test(folder)) return false
  return fileNames.some((f) => /\.(mas|mft)$/i.test(f)) || subFolderFiles.some((fs) => fs.some((f) => /\.(mas|mft)$/i.test(f)))
}

/** iRacing cars folder (<install>/cars/<car>): car content is stored as .dat/.skn/.cbd files. */
export function iracingCarLooksReal(folder: string, fileNames: string[]): boolean {
  if (isEngineFolder(folder) || /^(_|\.)/.test(folder)) return false
  return fileNames.some((f) => /\.(dat|cbd|skn|tga|sts)$/i.test(f))
}

type B = [name: string, cls?: CarClass, dt?: Drivetrain]
const list = (sim: SimId, rows: B[]): CarEntry[] => rows.map(([name, cls, dt]) => ({ key: carKey(sim, name), sim, id: name, name, class: cls ?? classifyCar(name), drivetrain: dt, source: 'list' }))

/** ACC: full official roster (base game + DLC). */
export const ACC_CARS: CarEntry[] = list('acc', [
  ['Aston Martin V8 Vantage GT3 2019', 'gt3', 'RWD'], ['Aston Martin V12 Vantage GT3 2013', 'gt3', 'RWD'], ['Audi R8 LMS 2015', 'gt3', 'RWD'], ['Audi R8 LMS Evo 2019', 'gt3', 'RWD'],
  ['Audi R8 LMS GT3 evo II 2022', 'gt3', 'RWD'], ['Bentley Continental GT3 2015', 'gt3', 'RWD'], ['Bentley Continental GT3 2018', 'gt3', 'RWD'], ['BMW M6 GT3 2017', 'gt3', 'RWD'],
  ['BMW M4 GT3 2022', 'gt3', 'RWD'], ['Emil Frey Jaguar G3 2012', 'gt3', 'RWD'], ['Ferrari 488 GT3 2018', 'gt3', 'RWD'], ['Ferrari 488 GT3 Evo 2020', 'gt3', 'RWD'],
  ['Ferrari 296 GT3 2023', 'gt3', 'RWD'], ['Ford Mustang GT3 2024', 'gt3', 'RWD'], ['Honda NSX GT3 2017', 'gt3', 'RWD'], ['Honda NSX GT3 Evo 2019', 'gt3', 'RWD'],
  ['Lamborghini Huracán GT3 2015', 'gt3', 'RWD'], ['Lamborghini Huracán GT3 Evo 2019', 'gt3', 'RWD'], ['Lamborghini Huracán GT3 EVO2 2023', 'gt3', 'RWD'], ['Lexus RC F GT3 2016', 'gt3', 'RWD'],
  ['McLaren 650S GT3 2015', 'gt3', 'RWD'], ['McLaren 720S GT3 2019', 'gt3', 'RWD'], ['McLaren 720S GT3 Evo 2023', 'gt3', 'RWD'], ['Mercedes-AMG GT3 2015', 'gt3', 'RWD'],
  ['Mercedes-AMG GT3 2020', 'gt3', 'RWD'], ['Nissan GT-R Nismo GT3 2015', 'gt3', 'RWD'], ['Nissan GT-R Nismo GT3 2018', 'gt3', 'RWD'], ['Porsche 991 GT3 R 2018', 'gt3', 'RWD'],
  ['Porsche 991 II GT3 R 2019', 'gt3', 'RWD'], ['Porsche 992 GT3 R 2023', 'gt3', 'RWD'], ['Reiter Engineering R-EX GT3 2017', 'gt3', 'RWD'],
  ['Alpine A110 GT4 2018', 'gt4', 'RWD'], ['Aston Martin Vantage AMR GT4 2018', 'gt4', 'RWD'], ['Audi R8 LMS GT4 2018', 'gt4', 'RWD'], ['BMW M4 GT4 2018', 'gt4', 'RWD'],
  ['Chevrolet Camaro GT4.R 2017', 'gt4', 'RWD'], ['Ginetta G55 GT4 2012', 'gt4', 'RWD'], ['KTM X-Bow GT4 2016', 'gt4', 'RWD'], ['Maserati MC GT4 2016', 'gt4', 'RWD'],
  ['McLaren 570S GT4 2016', 'gt4', 'RWD'], ['Mercedes-AMG GT4 2016', 'gt4', 'RWD'], ['Porsche 718 Cayman GT4 Clubsport 2019', 'gt4', 'RWD'],
  ['Porsche 991 II GT3 Cup 2017', 'cup', 'RWD'], ['Porsche 992 GT3 Cup 2021', 'cup', 'RWD'], ['Ferrari 488 Challenge Evo 2020', 'cup', 'RWD'], ['Lamborghini Huracán ST 2015', 'cup', 'RWD'],
  ['Lamborghini Huracán ST Evo2 2021', 'cup', 'RWD'], ['BMW M2 CS Racing 2020', 'touring', 'RWD'],
  ['Audi R8 LMS GT2 2021', 'gt2', 'RWD'], ['KTM X-Bow GT2 2021', 'gt2', 'RWD'], ['Maserati MC20 GT2 2023', 'gt2', 'RWD'], ['Mercedes-AMG GT2 2023', 'gt2', 'RWD'],
  ['Porsche 935 2019', 'gt2', 'RWD'], ['Porsche 911 GT2 RS CS Evo 2023', 'gt2', 'RWD']
])

/** iRacing: popular base and paid cars, used when the cars folder isn't found. */
export const IRACING_CARS: CarEntry[] = list('iracing', [
  ['Global Mazda MX-5 Cup', 'cup', 'RWD'], ['Toyota GR86', 'cup', 'RWD'], ['Ray FF1600', 'formula-junior', 'RWD'], ['Formula Vee', 'formula-junior', 'RWD'], ['FIA F4', 'formula-junior', 'RWD'],
  ['Dallara F3', 'formula-junior', 'RWD'], ['Super Formula SF23', 'formula', 'RWD'], ['Dallara IR18', 'indycar', 'RWD'], ['Porsche 911 GT3 Cup (992)', 'cup', 'RWD'],
  ['BMW M4 GT3', 'gt3', 'RWD'], ['Ferrari 296 GT3', 'gt3', 'RWD'], ['Mercedes-AMG GT3 2020', 'gt3', 'RWD'], ['Audi R8 LMS EVO II GT3', 'gt3', 'RWD'], ['McLaren 720S GT3 EVO', 'gt3', 'RWD'],
  ['Porsche 911 GT3 R (992)', 'gt3', 'RWD'], ['Lamborghini Huracán GT3 EVO', 'gt3', 'RWD'], ['Ford Mustang GT3', 'gt3', 'RWD'], ['Chevrolet Corvette Z06 GT3.R', 'gt3', 'RWD'],
  ['BMW M4 G82 GT4', 'gt4', 'RWD'], ['Porsche 718 Cayman GT4 Clubsport MR', 'gt4', 'RWD'], ['Mercedes-AMG GT4', 'gt4', 'RWD'], ['McLaren 570S GT4', 'gt4', 'RWD'], ['Aston Martin Vantage GT4', 'gt4', 'RWD'],
  ['Dallara P217 LMP2', 'lmp2', 'RWD'], ['Ligier JS P320', 'lmp3', 'RWD'], ['Cadillac V-Series.R GTP', 'hypercar', 'RWD'], ['Porsche 963 GTP', 'hypercar', 'RWD'], ['BMW M Hybrid V8', 'hypercar', 'RWD'],
  ['Acura ARX-06 GTP', 'hypercar', 'RWD'], ['Hyundai Elantra N TCR', 'tcr', 'FWD'], ['Honda Civic Type R TCR', 'tcr', 'FWD'], ['Audi RS 3 LMS TCR', 'tcr', 'FWD']
])

/** Le Mans Ultimate: base WEC classes and DLC cars. */
export const LMU_CARS: CarEntry[] = list('lmu', [
  ['Toyota GR010 Hybrid', 'hypercar', 'AWD'], ['Ferrari 499P', 'hypercar', 'AWD'], ['Porsche 963', 'hypercar', 'RWD'], ['Cadillac V-Series.R', 'hypercar', 'RWD'], ['Peugeot 9X8', 'hypercar', 'AWD'],
  ['Glickenhaus SCG 007', 'hypercar', 'RWD'], ['Vanwall Vandervell 680', 'hypercar', 'RWD'], ['BMW M Hybrid V8', 'hypercar', 'RWD'], ['Alpine A424', 'hypercar', 'RWD'], ['Lamborghini SC63', 'hypercar', 'RWD'],
  ['Isotta Fraschini Tipo6-C', 'hypercar', 'RWD'], ['Oreca 07 Gibson', 'lmp2', 'RWD'], ['Ferrari 488 GTE Evo', 'gte', 'RWD'], ['Porsche 911 RSR-19', 'gte', 'RWD'],
  ['Aston Martin Vantage AMR GTE', 'gte', 'RWD'], ['Chevrolet Corvette C8.R', 'gte', 'RWD'], ['Ferrari 296 LMGT3', 'gt3', 'RWD'], ['Porsche 911 GT3 R LMGT3', 'gt3', 'RWD'],
  ['Aston Martin Vantage AMR LMGT3', 'gt3', 'RWD'], ['BMW M4 LMGT3', 'gt3', 'RWD'], ['Chevrolet Corvette Z06 LMGT3.R', 'gt3', 'RWD'], ['Ford Mustang LMGT3', 'gt3', 'RWD'],
  ['Lamborghini Huracán LMGT3 Evo2', 'gt3', 'RWD'], ['Lexus RC F LMGT3', 'gt3', 'RWD'], ['McLaren 720S LMGT3 Evo', 'gt3', 'RWD']
])

/** Automobilista 2: cars live in packed archives, so a representative official roster is built in. */
export const AMS2_CARS: CarEntry[] = list('ams2', [
  ['Formula Ultimate Gen2', 'formula', 'RWD'], ['Formula V10 Gen2', 'formula', 'RWD'], ['Formula Reiza', 'formula', 'RWD'], ['F-Trainer', 'formula-junior', 'RWD'], ['Formula Vee', 'formula-junior', 'RWD'],
  ['Formula Inter MG-15', 'formula-junior', 'RWD'], ['Lotus 49C', 'historic-formula', 'RWD'], ['Lotus 72E', 'historic-formula', 'RWD'],
  ['Mercedes-AMG GT3 Evo', 'gt3', 'RWD'], ['McLaren 720S GT3 Evo', 'gt3', 'RWD'], ['Porsche 911 GT3 R (992)', 'gt3', 'RWD'], ['BMW M4 GT3', 'gt3', 'RWD'], ['Lamborghini Huracán GT3 EVO2', 'gt3', 'RWD'],
  ['Audi R8 LMS GT3 evo II', 'gt3', 'RWD'], ['Ginetta G55 GT4', 'gt4', 'RWD'], ['McLaren 570S GT4', 'gt4', 'RWD'], ['Mercedes-AMG GT4', 'gt4', 'RWD'], ['Porsche 718 Cayman GT4 Clubsport', 'gt4', 'RWD'],
  ['Porsche 963', 'hypercar', 'RWD'], ['BMW M Hybrid V8', 'hypercar', 'RWD'], ['Cadillac V-Series.R', 'hypercar', 'RWD'], ['Stock Car Pro 2022 (Chevrolet Cruze)', 'stock-car', 'RWD'],
  ['Stock Car Pro 2022 (Toyota Corolla)', 'stock-car', 'RWD'], ['Ginetta G40 Cup', 'cup', 'RWD'], ['Caterham Seven 620R', 'road-sport', 'RWD'], ['Mini Cooper S 1965', 'touring', 'FWD']
])

/** Built-in roster for a sim (used when the sim can't be scanned or the install isn't found). */
export function builtinCars(sim: SimId): CarEntry[] {
  return ({ acc: ACC_CARS, iracing: IRACING_CARS, lmu: LMU_CARS, ams2: AMS2_CARS } as Partial<Record<SimId, CarEntry[]>>)[sim] ?? []
}

/** Generic class entries for sims without any roster (console games), so the guide still works. */
export const GENERIC_CLASSES: CarClass[] = ['gt3', 'gt4', 'cup', 'formula', 'formula-junior', 'hypercar', 'lmp2', 'touring', 'road-sport', 'road']
export const genericCar = (sim: SimId, cls: CarClass): CarEntry => ({ key: `${sim}:class:${cls}`, sim, id: cls, name: `Any ${CLASS_LABEL[cls]}`, class: cls, source: 'list' })
