// Official Kunos road and race cars that were missing from the dealership.
// Folder ids are the Kunos ids in acStock.ts, and each one is present in tests/fixtures/ac_inventory.txt.
// Download source is the official Assetto Corsa Steam page: these cars ship with the base game or a paid DLC, not as a separate mod zip.
import type { CareerCar } from './catalog'

const AC = (ids: string[], ownership: 'base' | 'dlc'): CareerCar['sims'] => [{ sim: 'ac', ids, ownership }]

type Line = {
  id: string
  name: string
  manufacturer: string
  era: string
  folder: string
  ownership: 'base' | 'dlc'
  series: CareerCar['series']
  tier: CareerCar['tier']
  body: CareerCar['body']
  drivetrain?: CareerCar['drivetrain']
  klass: CareerCar['class']
}

const LINES: Line[] = [
  { id: 'road-alfa-giulia-qv', name: 'Alfa Romeo Giulia Quadrifoglio', manufacturer: 'Alfa Romeo', era: '2016', folder: 'ks_alfa_giulia_qv', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-alfa-4c', name: 'Alfa Romeo 4C', manufacturer: 'Alfa Romeo', era: '2013', folder: 'ks_alfa_romeo_4c', ownership: 'dlc', series: 'supercar', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-alfa-gta', name: 'Alfa Romeo GTA', manufacturer: 'Alfa Romeo', era: '1965', folder: 'ks_alfa_romeo_gta', ownership: 'dlc', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-bmw-m3-e92', name: 'BMW M3 E92', manufacturer: 'BMW', era: '2007', folder: 'bmw_m3_e92', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-bmw-z4', name: 'BMW Z4 E89', manufacturer: 'BMW', era: '2009', folder: 'bmw_z4', ownership: 'base', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-bmw-m4', name: 'BMW M4', manufacturer: 'BMW', era: '2014', folder: 'ks_bmw_m4', ownership: 'dlc', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'gt-bmw-m3-gt2', name: 'BMW M3 GT2', manufacturer: 'BMW', era: '2009', folder: 'bmw_m3_gt2', ownership: 'base', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'road-ford-mustang-2015', name: 'Ford Mustang 2015', manufacturer: 'Ford', era: '2015', folder: 'ks_ford_mustang_2015', ownership: 'base', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-chevrolet-c7', name: 'Chevrolet Corvette C7 Stingray', manufacturer: 'Chevrolet', era: '2014', folder: 'ks_corvette_c7_stingray', ownership: 'base', series: 'supercar', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'gt-chevrolet-c7r', name: 'Chevrolet Corvette C7.R', manufacturer: 'Chevrolet', era: '2014', folder: 'ks_corvette_c7r', ownership: 'dlc', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'road-mazda-mx5-na', name: 'Mazda MX-5 NA', manufacturer: 'Mazda', era: '1990', folder: 'ks_mazda_miata', ownership: 'base', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-mazda-mx5-nd', name: 'Mazda MX-5 ND', manufacturer: 'Mazda', era: '2015', folder: 'ks_mazda_mx5_nd', ownership: 'dlc', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'cup-mazda-mx5', name: 'Mazda MX-5 Cup', manufacturer: 'Mazda', era: '2016', folder: 'ks_mazda_mx5_cup', ownership: 'dlc', series: 'touring', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'cup' },
  { id: 'road-maserati-alfieri', name: 'Maserati Alfieri', manufacturer: 'Maserati', era: '2014', folder: 'ks_maserati_alfieri', ownership: 'base', series: 'supercar', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-maserati-quattroporte', name: 'Maserati Quattroporte GTS', manufacturer: 'Maserati', era: '2013', folder: 'ks_maserati_quattroporte', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'gt-maserati-mc12', name: 'Maserati MC12 GT1', manufacturer: 'Maserati', era: '2004', folder: 'ks_maserati_mc12_gt1', ownership: 'dlc', series: 'gt3', tier: 4, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'road-porsche-panamera', name: 'Porsche Panamera Turbo', manufacturer: 'Porsche', era: '2009', folder: 'ks_porsche_panamera', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-porsche-718-boxster', name: 'Porsche 718 Boxster S', manufacturer: 'Porsche', era: '2016', folder: 'ks_porsche_718_boxster_s', ownership: 'dlc', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-porsche-718-cayman', name: 'Porsche 718 Cayman S', manufacturer: 'Porsche', era: '2016', folder: 'ks_porsche_718_cayman_s', ownership: 'dlc', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-porsche-991-carrera', name: 'Porsche 911 Carrera S', manufacturer: 'Porsche', era: '2012', folder: 'ks_porsche_991_carrera_s', ownership: 'dlc', series: 'supercar', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-porsche-991-turbo', name: 'Porsche 911 Turbo S', manufacturer: 'Porsche', era: '2013', folder: 'ks_porsche_991_turbo_s', ownership: 'dlc', series: 'supercar', tier: 3, body: 'coupe', drivetrain: 'AWD', klass: 'road-sport' },
  { id: 'road-porsche-911-r', name: 'Porsche 911 R', manufacturer: 'Porsche', era: '2016', folder: 'ks_porsche_911_r', ownership: 'dlc', series: 'supercar', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'cup-porsche-gt3-2017', name: 'Porsche 911 GT3 Cup 2017', manufacturer: 'Porsche', era: '2017', folder: 'ks_porsche_911_gt3_cup_2017', ownership: 'dlc', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'cup' },
  { id: 'road-ferrari-812', name: 'Ferrari 812 Superfast', manufacturer: 'Ferrari', era: '2017', folder: 'ks_ferrari_812_superfast', ownership: 'dlc', series: 'supercar', tier: 4, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'gt-ferrari-458-gt2', name: 'Ferrari 458 GT2', manufacturer: 'Ferrari', era: '2011', folder: 'ferrari_458_gt2', ownership: 'base', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'road-lamborghini-gallardo', name: 'Lamborghini Gallardo SL', manufacturer: 'Lamborghini', era: '2007', folder: 'ks_lamborghini_gallardo_sl', ownership: 'dlc', series: 'supercar', tier: 3, body: 'coupe', drivetrain: 'AWD', klass: 'road-sport' },
  { id: 'road-nissan-370z', name: 'Nissan 370Z Nismo', manufacturer: 'Nissan', era: '2009', folder: 'ks_nissan_370z', ownership: 'dlc', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'gt-nissan-gtr-gt3', name: 'Nissan GT-R GT3', manufacturer: 'Nissan', era: '2012', folder: 'ks_nissan_gtr_gt3', ownership: 'dlc', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'road-toyota-gt86', name: 'Toyota GT86', manufacturer: 'Toyota', era: '2012', folder: 'ks_toyota_gt86', ownership: 'base', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-lotus-elise', name: 'Lotus Elise SC', manufacturer: 'Lotus', era: '2008', folder: 'lotus_elise_sc', ownership: 'base', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-lotus-evora-s', name: 'Lotus Evora S', manufacturer: 'Lotus', era: '2010', folder: 'lotus_evora_s', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-lotus-exige-s', name: 'Lotus Exige S', manufacturer: 'Lotus', era: '2006', folder: 'lotus_exige_s', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-lotus-exige-240', name: 'Lotus Exige 240R', manufacturer: 'Lotus', era: '2005', folder: 'lotus_exige_240', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-lotus-2-eleven', name: 'Lotus 2-Eleven', manufacturer: 'Lotus', era: '2007', folder: 'lotus_2_eleven', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-lotus-3-eleven', name: 'Lotus 3-Eleven', manufacturer: 'Lotus', era: '2015', folder: 'ks_lotus_3_eleven', ownership: 'dlc', series: 'supercar', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'gt-lotus-evora-gte', name: 'Lotus Evora GTE', manufacturer: 'Lotus', era: '2011', folder: 'lotus_evora_gte', ownership: 'base', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'gt-audi-r8-lms', name: 'Audi R8 LMS Ultra', manufacturer: 'Audi', era: '2014', folder: 'ks_audi_r8_lms', ownership: 'dlc', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'gt-audi-r8-lms-2016', name: 'Audi R8 LMS 2016', manufacturer: 'Audi', era: '2016', folder: 'ks_audi_r8_lms_2016', ownership: 'dlc', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'road-abarth-595', name: 'Abarth 595 SS', manufacturer: 'Abarth', era: '1964', folder: 'ks_abarth_595ss', ownership: 'base', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'RWD', klass: 'road' },
  { id: 'gt-mercedes-amg-gt3', name: 'Mercedes-AMG GT3', manufacturer: 'Mercedes-Benz', era: '2016', folder: 'ks_mercedes_amg_gt3', ownership: 'dlc', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'gt-mclaren-650-gt3', name: 'McLaren 650S GT3', manufacturer: 'McLaren', era: '2015', folder: 'ks_mclaren_650_gt3', ownership: 'dlc', series: 'gt3', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt3' },
  { id: 'road-ruf-rt12', name: 'RUF RT12 R', manufacturer: 'Ruf', era: '2004', folder: 'ks_ruf_rt12r', ownership: 'dlc', series: 'supercar', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-ktm-xbow', name: 'KTM X-Bow R', manufacturer: 'KTM', era: '2011', folder: 'ktm_xbow_r', ownership: 'base', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-praga-r1', name: 'Praga R1', manufacturer: 'Praga', era: '2013', folder: 'ks_praga_r1', ownership: 'base', series: 'gt4', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'gt4' },
  { id: 'road-glickenhaus-scg003', name: 'Glickenhaus SCG 003', manufacturer: 'Glickenhaus', era: '2015', folder: 'ks_glickenhaus_scg003', ownership: 'dlc', series: 'supercar', tier: 4, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
]

export const ROAD_LINEUP_CARS: CareerCar[] = LINES.map((line) => ({
  id: line.id,
  series: line.series,
  tier: line.tier,
  name: line.name,
  era: line.era,
  price: 1,
  manufacturer: line.manufacturer,
  drivetrain: line.drivetrain,
  class: line.klass,
  body: line.body,
  sims: AC([line.folder], line.ownership),
  downloadUrl: 'https://store.steampowered.com/app/244210/Assetto_Corsa/',
  modNote: line.ownership === 'dlc' ? 'Official Kunos paid DLC. Install Assetto Corsa and the matching pack, then rescan cars.' : 'Official Kunos base-game car. Install Assetto Corsa, then rescan cars.',
}))
