// Common road, performance and classic cars added after a live Assetto World page check.
// A car is listed only when the page loaded, Encrypted was No, the engine was Combustion,
// and the page keywords did not mark a GT7 conversion. Folder ids are the last keyword on that page.
import type { CareerCar } from './catalog'

type ModLine = {
  id: string
  name: string
  manufacturer: string
  era: string
  folder: string
  url: string
  series: CareerCar['series']
  tier: CareerCar['tier']
  body: CareerCar['body']
  drivetrain?: CareerCar['drivetrain']
  klass: CareerCar['class']
}

const MODS: ModLine[] = [
  { id: 'road-audi-rs3-2022', name: 'Audi RS3 Sportback', manufacturer: 'Audi', era: '2022', folder: 'audi_rs3_2022', url: 'https://www.assettoworld.com/car/audi-rs3-sportback', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-audi-rs6-performance', name: 'Audi RS6 Avant Performance', manufacturer: 'Audi', era: '2016', folder: 'audi_rs6_stock', url: 'https://www.assettoworld.com/car/audi-rs6-c7-avant-stock', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-audi-rs2', name: 'Audi RS2 Avant', manufacturer: 'Audi', era: '1994', folder: 'audi_rs2avant', url: 'https://www.assettoworld.com/car/audi-rs2-avant-1', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-audi-s3-2008', name: 'Audi S3', manufacturer: 'Audi', era: '2008', folder: 'audi_s3_2008', url: 'https://www.assettoworld.com/car/audi-s3-2008', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-bmw-m3-e46', name: 'BMW M3 E46', manufacturer: 'BMW', era: '2001', folder: 'bmw_m3_e46_gt', url: 'https://www.assettoworld.com/car/bmw-m3-e46-gt', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-honda-civic-fk8', name: 'Honda Civic Type R FK8', manufacturer: 'Honda', era: '2018', folder: 'pc_civic', url: 'https://www.assettoworld.com/car/honda-civic-type-r-fk8-5', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-honda-civic-fl5', name: 'Honda Civic Type R FL5', manufacturer: 'Honda', era: '2022', folder: 'rvls_civic_typer_fl5', url: 'https://www.assettoworld.com/car/honda-civic-fl5-type-r-2022', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-honda-integra-dc2', name: 'Honda Integra Type R DC2', manufacturer: 'Honda', era: '1997', folder: 'sts_dc2_typer', url: 'https://www.assettoworld.com/car/honda-integra-type-r-dc2-3', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-honda-s2000', name: 'Honda S2000', manufacturer: 'Honda', era: '1999', folder: 'accr_honda_s2000', url: 'https://www.assettoworld.com/car/honda-s2000-1', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-honda-accord-2020', name: 'Honda Accord 2.0T Sport', manufacturer: 'Honda', era: '2020', folder: 'honda_acord_2020', url: 'https://www.assettoworld.com/car/honda-accord-20t-sport-2020-2', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-toyota-gr86', name: 'Toyota GR86', manufacturer: 'Toyota', era: '2022', folder: 'tbb_toyota_gr86_premium', url: 'https://www.assettoworld.com/car/toyota-gr86-premium', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-toyota-gr-supra', name: 'Toyota GR Supra', manufacturer: 'Toyota', era: '2019', folder: 'gd_toyota_supra_gr', url: 'https://www.assettoworld.com/car/2019-toyota-supra-gr', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-toyota-mr2-sw20', name: 'Toyota MR2 GT-S', manufacturer: 'Toyota', era: '1996', folder: 'vs_toyota_sw20_gts_96', url: 'https://www.assettoworld.com/car/toyota-mr2-gt-s-6', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-toyota-gr-corolla', name: 'Toyota GR Corolla RZ', manufacturer: 'Toyota', era: '2022', folder: 'bsk_toyota_gr_corolla_rz', url: 'https://www.assettoworld.com/car/toyota-gr-corolla-rz', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-subaru-brz', name: 'Subaru BRZ', manufacturer: 'Subaru', era: '2015', folder: 'os_subaru_brz_zc6', url: 'https://www.assettoworld.com/car/subaru-brz-s-2015', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-subaru-sti-spec-c', name: 'Subaru Impreza WRX STI Spec C', manufacturer: 'Subaru', era: '2007', folder: 'subaru_impreza_wrx_sti_c_mby_lhd', url: 'https://www.assettoworld.com/car/subaru-impreza-wrx-sti-spec-c-3', series: 'rally', tier: 2, body: 'hatch', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-nissan-350z', name: 'Nissan 350Z Roadster', manufacturer: 'Nissan', era: '2004', folder: 'mby_nissan_z_roadster', url: 'https://www.assettoworld.com/car/nissan-350z-roadster-1', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-nissan-s15', name: 'Nissan Silvia S15 Spec R', manufacturer: 'Nissan', era: '2000', folder: 'nissan_silvia_s15', url: 'https://www.assettoworld.com/car/nissan-silvia-s15-spec-r', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-nissan-r32-gtst', name: 'Nissan Skyline GTS-T R32', manufacturer: 'Nissan', era: '1992', folder: 'lm_nissan_skyline_r32_stc', url: 'https://www.assettoworld.com/car/nissan-skyline-gts-t-r32', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-mazda-rx8', name: 'Mazda RX-8', manufacturer: 'Mazda', era: '2004', folder: 'legend_mazda_rx8_type_s', url: 'https://www.assettoworld.com/car/mazda-rx-8-type-s-1', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-merc-c63-w204', name: 'Mercedes-Benz C63 AMG', manufacturer: 'Mercedes-Benz', era: '2012', folder: 'mercedes_c63_w204_wss', url: 'https://www.assettoworld.com/car/mercedes-c63-amg-w204-1', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-merc-e500-w212', name: 'Mercedes-Benz E500', manufacturer: 'Mercedes-Benz', era: '2015', folder: 'w212_e500_s1x', url: 'https://www.assettoworld.com/car/mercedes-w212-e500', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-merc-s500-w221', name: 'Mercedes-Benz S500', manufacturer: 'Mercedes-Benz', era: '2013', folder: 'faz_mercedes_s500_4matic', url: 'https://www.assettoworld.com/car/_mercedes-benz-w221-s500-4matic', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-merc-190e-cosworth', name: 'Mercedes-Benz 190E 2.5-16', manufacturer: 'Mercedes-Benz', era: '1988', folder: '06_ygt_53_mercedes_benz_190e_cosworth', url: 'https://www.assettoworld.com/car/mercedes-benz-190e-25-16-cosworth-3', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-vw-golf5-gti', name: 'Volkswagen Golf GTI Mk5', manufacturer: 'Volkswagen', era: '2005', folder: 'vw_golf_v_gti', url: 'https://www.assettoworld.com/car/volkswagen-golf-v-gti', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-vw-clubsport-s', name: 'Volkswagen Golf GTI Clubsport S', manufacturer: 'Volkswagen', era: '2016', folder: 'ukg_vw_golf_gti_mk7_css', url: 'https://www.assettoworld.com/car/volkswagen-golf-gti-clubsport-s-mk7-1', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-vw-passat-b8', name: 'Volkswagen Passat R-Line', manufacturer: 'Volkswagen', era: '2019', folder: '06_ygt_53_passat_b8', url: 'https://www.assettoworld.com/car/volkswagen-passat-2019-r-line-1', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-vw-tiguan-r', name: 'Volkswagen Tiguan R', manufacturer: 'Volkswagen', era: '2020', folder: 'mlgz_volkswagen_tiguan_r', url: 'https://www.assettoworld.com/car/volkswagen-tiguan-r-2020', series: 'suv', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-vw-scirocco-r', name: 'Volkswagen Scirocco R', manufacturer: 'Volkswagen', era: '2015', folder: '06_ygt_53_vw_scirocco_r', url: 'https://www.assettoworld.com/car/volkswagen-scirocco-r-20-tsi', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-ford-fiesta-st', name: 'Ford Fiesta ST', manufacturer: 'Ford', era: '2014', folder: 'for_fiestast_14', url: 'https://www.assettoworld.com/car/ford-fiesta-st-2014', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-ford-fiesta-st200', name: 'Ford Fiesta ST200', manufacturer: 'Ford', era: '2016', folder: 'ford_fiesta_st_200', url: 'https://www.assettoworld.com/car/ford-fiesta-st-200', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-ford-focus-st', name: 'Ford Focus ST', manufacturer: 'Ford', era: '2013', folder: 'oneweek_ford_focus_st', url: 'https://www.assettoworld.com/car/ford-focus-st-2', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-ford-escort-rs-turbo', name: 'Ford Escort RS Turbo', manufacturer: 'Ford', era: '1986', folder: 'ford_escort86', url: 'https://www.assettoworld.com/car/ford-escort-rs-turbo-1986', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-ford-sierra-xr4i', name: 'Ford Sierra XR4i', manufacturer: 'Ford', era: '1983', folder: 'hk_sierrastock', url: 'https://www.assettoworld.com/car/ford-sierra-20-xr4i', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-peugeot-206-rc', name: 'Peugeot 206 RC', manufacturer: 'Peugeot', era: '2004', folder: 'peugeot_206_rc_2004', url: 'https://www.assettoworld.com/car/peugeot-206-rc-2004-1', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-peugeot-207-rc', name: 'Peugeot 207 RC', manufacturer: 'Peugeot', era: '2007', folder: 'drks_peugeot_207_rc', url: 'https://www.assettoworld.com/car/peugeot-207-rc-3', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-renault-clio-iii-rs', name: 'Renault Clio III RS', manufacturer: 'Renault', era: '2009', folder: 'renault_clio_iii_rs', url: 'https://www.assettoworld.com/car/renault-clio-iii-rs', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-renault-megane-rs', name: 'Renault Megane RS', manufacturer: 'Renault', era: '2011', folder: 'sl_renault_megane_rs', url: 'https://www.assettoworld.com/car/renault-sport-megane-rs-11', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-alfa-147-gta', name: 'Alfa Romeo 147 GTA', manufacturer: 'Alfa Romeo', era: '2003', folder: 'alfa_romeo_147_gta', url: 'https://www.assettoworld.com/car/alfa-romeo-147-gta', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-hyundai-i30n', name: 'Hyundai i30 N', manufacturer: 'Hyundai', era: '2018', folder: 'hyundai_i30n', url: 'https://www.assettoworld.com/car/hyundai-i30-n-gray-rims', series: 'hothatch', tier: 2, body: 'hatch', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-volvo-s60r', name: 'Volvo S60 R', manufacturer: 'Volvo', era: '2004', folder: 'volvo_s60r_2004', url: 'https://www.assettoworld.com/car/volvo-s60-r', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-mitsubishi-evo-vi', name: 'Mitsubishi Lancer Evolution VI TME', manufacturer: 'Mitsubishi', era: '2000', folder: 'jvs_mitsubishi_evo6_tme', url: 'https://www.assettoworld.com/car/mitsubishi-lancer-evolution-vi', series: 'rally', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-mitsubishi-evo-ix', name: 'Mitsubishi Lancer Evolution IX MR', manufacturer: 'Mitsubishi', era: '2006', folder: 'cky_evo_ix_mr', url: 'https://www.assettoworld.com/car/mitsubishi-lancer-evolution-ix-mr-2006', series: 'rally', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-lexus-is-f', name: 'Lexus IS F', manufacturer: 'Lexus', era: '2008', folder: '2007_isf_lexus', url: 'https://www.assettoworld.com/car/lexus-is-f-5', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-lexus-lfa', name: 'Lexus LFA', manufacturer: 'Lexus', era: '2011', folder: 'jw_lexus_lfa', url: 'https://www.assettoworld.com/car/lexus-lfa-4', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-porsche-964-rs', name: 'Porsche 911 Carrera RS 964', manufacturer: 'Porsche', era: '1992', folder: 'porsche_964_carrera_rs', url: 'https://www.assettoworld.com/car/porsche-911-964-carrera-rs', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-porsche-993', name: 'Porsche 911 Carrera 993', manufacturer: 'Porsche', era: '1995', folder: 'a3dr_porsche_993_c2', url: 'https://www.assettoworld.com/car/porsche-911-993-carrera', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-porsche-boxster-s', name: 'Porsche Boxster S', manufacturer: 'Porsche', era: '2003', folder: 'boxster_s_03', url: 'https://www.assettoworld.com/car/porsche-boxster-2003', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-audi-rs4-b8', name: 'Audi RS4 Avant B8', manufacturer: 'Audi', era: '2013', folder: 'bm_audi_rs4_avant_b8', url: 'https://www.assettoworld.com/car/audi-rs4-avant-b8', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-audi-a4-b8', name: 'Audi A4 B8', manufacturer: 'Audi', era: '2010', folder: 'u2_audi_a4_2010', url: 'https://www.assettoworld.com/car/audi-a4-b8-2010-1', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'FWD', klass: 'road' },
  { id: 'road-audi-s4-b8', name: 'Audi S4 B8', manufacturer: 'Audi', era: '2009', folder: 'audi_s4_2010', url: 'https://www.assettoworld.com/car/audi-s4-b8', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'AWD', klass: 'road' },
  { id: 'road-bmw-m5-e60', name: 'BMW M5 E60', manufacturer: 'BMW', era: '2005', folder: 'faz_m5_e60', url: 'https://www.assettoworld.com/car/bmw-m5-e60', series: 'hothatch', tier: 2, body: 'coupe', drivetrain: 'RWD', klass: 'road' },
  { id: 'road-bentley-continental-gt', name: 'Bentley Continental GT', manufacturer: 'Bentley', era: '2003', folder: 'bentley_continental_gt', url: 'https://www.assettoworld.com/car/bentley-continental-gt', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'AWD', klass: 'road-sport' },
  { id: 'road-ferrari-f355', name: 'Ferrari F355', manufacturer: 'Ferrari', era: '1994', folder: 'ferrari_f355', url: 'https://www.assettoworld.com/car/ferrari-f355', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-mclaren-720s', name: 'McLaren 720S', manufacturer: 'McLaren', era: '2017', folder: 'mclaren_720s', url: 'https://www.assettoworld.com/car/mclaren-720s', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
  { id: 'road-dodge-viper', name: 'Dodge Viper', manufacturer: 'Dodge', era: '2008', folder: 'dodge_viper_oem_power', url: 'https://www.assettoworld.com/car/dodge-viper', series: 'hothatch', tier: 3, body: 'coupe', drivetrain: 'RWD', klass: 'road-sport' },
]

export const ROAD_MOD_CARS: CareerCar[] = MODS.map((line) => ({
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
  sims: [{ sim: 'ac', ids: [line.folder], ownership: 'mod' }],
  modUrl: line.url,
  downloadUrl: line.url,
  modNote: 'Free mod on Assetto World. The page loaded with Encrypted No and a combustion engine. Install it, then rescan cars.',
}))
