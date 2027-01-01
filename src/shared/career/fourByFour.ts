// Drive-19: 4x4 classes, the BoP table, and the rally-style series check.
// Classic 4x4 keeps the old `offroad` id so existing saves still open. Pickup and SUV are separate rungs.
import type { SeriesId } from './catalog'

export const FOUR_BY_FOUR_SERIES = ['offroad', 'pickup', 'suv'] as const
export type FourByFourSeries = (typeof FOUR_BY_FOUR_SERIES)[number]

export const isFourByFour = (series: string): series is FourByFourSeries =>
  series === 'offroad' || series === 'pickup' || series === 'suv'

/** Rally stages and every 4x4 class use the rally weekend format. */
export const isRallySeries = (series: string) => series === 'rally' || isFourByFour(series)

export interface BopCar {
  id: string
  series: FourByFourSeries
  name: string
  folder: string
  /** Power used for the BoP table. Installed cars use Liam's scan; others use the Assetto World page. */
  power: number
  powerUnit: 'bhp' | 'whp' | 'hp'
  massKg: number
  drivetrain: 'FWD' | 'RWD' | 'AWD'
  installed: boolean
  url: string
  author: string
}

/** Catalogue BoP inputs. A folder that is not on the PC is never gridded; the loading scan decides. */
export const FOUR_BY_FOUR_BOP: BopCar[] = [
  // Classic 4x4
  { id: 'offroad-land-rover-series-2a', series: 'offroad', name: 'Land Rover 109 Station Wagon Series IIa', folder: 'gd_land_series_2a_lwb', power: 94, powerUnit: 'bhp', massKg: 1647, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/land-rover-109-station-wagon-series-iia-1', author: 'GeroDa74' },
  { id: 'offroad-jeep-cherokee-1984', series: 'offroad', name: 'Jeep Cherokee 1984', folder: 'jeep_cherokee1984', power: 105, powerUnit: 'bhp', massKg: 1310, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/jeep-cherokee-1984-2', author: 'Jake Grafton' },
  { id: 'offroad-defender-90', series: 'offroad', name: 'Land Rover Defender 90', folder: 'pb_defender_97', power: 185, powerUnit: 'bhp', massKg: 1770, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/land-rover-defender-90', author: 'PedroBLR' },
  { id: 'offroad-jimny', series: 'offroad', name: 'Suzuki Jimny Sierra Allgrip', folder: 'ask_jimnys', power: 105, powerUnit: 'bhp', massKg: 1205, drivetrain: 'RWD', installed: false, url: 'https://www.assettoworld.com/car/suzuki-jimny-sierra-allgrip', author: 'ASKHD11' },
  { id: 'offroad-jeep-cj5', series: 'offroad', name: 'Jeep CJ-5', folder: 'oneweek_jeep_cj5', power: 150, powerUnit: 'bhp', massKg: 1210, drivetrain: 'RWD', installed: false, url: 'https://www.assettoworld.com/car/jeep-cj-5', author: 'Stereo' },
  { id: 'offroad-lada-niva', series: 'offroad', name: 'Lada Niva', folder: 'lada_niva', power: 204, powerUnit: 'bhp', massKg: 1200, drivetrain: 'RWD', installed: false, url: 'https://www.assettoworld.com/car/lada-niva', author: 'Unknown' },
  // Pickup / truck
  { id: 'offroad-gmc-sierra', series: 'pickup', name: 'GMC Sierra 2012', folder: 'mtn_sierra_12', power: 340, powerUnit: 'whp', massKg: 2026, drivetrain: 'RWD', installed: true, url: 'https://www.assettoworld.com/car/mtn-gmc-sierra-2012', author: 'MohdTN' },
  { id: 'offroad-gmc-sierra-4x4', series: 'pickup', name: 'GMC Sierra 2012 4x4', folder: 'mtn_sierra_12_4x4', power: 340, powerUnit: 'whp', massKg: 2026, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/mtn-gmc-sierra-2012-4x4', author: 'MohdTN' },
  { id: 'offroad-gmc-sierra-balloon', series: 'pickup', name: 'GMC Sierra 2012 Balloon Tyre', folder: 'mtn_sierra_12_balloon', power: 410, powerUnit: 'whp', massKg: 2026, drivetrain: 'RWD', installed: true, url: 'https://www.assettoworld.com/car/mtn-gmc-sierra-2012-balloon', author: 'MohdTN' },
  { id: 'offroad-nissan-patrol', series: 'offroad', name: 'Nissan Patrol 2020 4x4', folder: 'saifx_patrol', power: 340, powerUnit: 'whp', massKg: 2026, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/sai-nissan-patrol-2020-4x4', author: 'Task' },
  { id: 'offroad-ford-f450-4x4', series: 'pickup', name: 'Ford F-450 Platinum 4x4', folder: 'bk_for_f450_21', power: 445, powerUnit: 'whp', massKg: 3756, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/ford-f-450-platinum-4x4-2', author: 'Binary Motors / Bruce Kelt' },
  { id: 'offroad-toyota-pickup-sr5', series: 'pickup', name: 'Toyota Pick-up 4x4 Off-Road SR5', folder: 'MRN_Desings_Toyota_Pickup_Off_Road', power: 550, powerUnit: 'bhp', massKg: 1350, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/toyota-pick-up-4x4-offroad-sr5-mrn-desings', author: 'MrN designs' },
  { id: 'offroad-ford-ranger-raptor', series: 'pickup', name: 'Ford Ranger Raptor', folder: 'bk_ford_ranger_raptor_2019', power: 174, powerUnit: 'bhp', massKg: 2500, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/ford-ranger-raptor', author: 'Bruce Kelt' },
  { id: 'pickup-hilux-revo-2021', series: 'pickup', name: 'Toyota Hilux Revo 2021 MT', folder: 'toyota_hilux_revo_2021_mt', power: 199, powerUnit: 'bhp', massKg: 2030, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/toyota-hilux-revo-2021-mt', author: 'Armgarage' },
  { id: 'pickup-hilux-arctic', series: 'pickup', name: 'Toyota Hilux Arctic Truck', folder: 'gtsupreme_hilux_arctictruck', power: 241, powerUnit: 'bhp', massKg: 2210, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/toyota-hilux-arctic-truck', author: 'GTsupreme.com / TonyBarracuda' },
  { id: 'pickup-lc79', series: 'pickup', name: 'Toyota Land Cruiser J79 Pickup', folder: 'rtm_toy_landcru79_pickup', power: 350, powerUnit: 'bhp', massKg: 2140, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/toyota-land-cruiser-j79-pickup', author: 'Unknown' },
  { id: 'pickup-navara-dakar', series: 'pickup', name: 'Dakar T1 Nissan Navara', folder: 'rw_dakar_nissan_navara', power: 349, powerUnit: 'bhp', massKg: 1953, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/dakar-t1-nissan-navara', author: 'RallyWorld' },
  { id: 'offroad-chevy-silverado-87', series: 'pickup', name: 'Chevrolet Silverado 1987', folder: 'lm_chevy_silverado_1987', power: 608, powerUnit: 'bhp', massKg: 1324, drivetrain: 'RWD', installed: false, url: 'https://www.assettoworld.com/car/chevrolet-silverado-1987', author: 'Lucas Macedo' },
  { id: 'offroad-ford-f150-raptor-r', series: 'pickup', name: 'Ford F-150 Raptor R', folder: 'bk_for_f150_raptor_r_4x4', power: 720, powerUnit: 'bhp', massKg: 3756, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/ford-f-150-raptor-r', author: 'Bruce Kelt / Binary Motors' },
  { id: 'offroad-ford-f450-4x2', series: 'pickup', name: 'Ford F-450 Platinum 4x2', folder: 'bk_for_f450_21_4x2', power: 445, powerUnit: 'whp', massKg: 3756, drivetrain: 'RWD', installed: false, url: 'https://www.assettoworld.com/car/ford-f-450-platinum-4x2-2', author: 'Binary Motors / Bruce Kelt' },
  // Performance SUV
  { id: 'suv-porsche-cayenne', series: 'suv', name: 'Porsche Cayenne Turbo S', folder: 'ks_porsche_cayenne', power: 570, powerUnit: 'hp', massKg: 2235, drivetrain: 'AWD', installed: true, url: 'stock', author: 'Kunos' },
  { id: 'suv-porsche-macan', series: 'suv', name: 'Porsche Macan Turbo', folder: 'ks_porsche_macan', power: 400, powerUnit: 'hp', massKg: 1925, drivetrain: 'AWD', installed: true, url: 'stock', author: 'Kunos' },
  { id: 'suv-maserati-levante', series: 'suv', name: 'Maserati Levante', folder: 'ks_maserati_levante', power: 424, powerUnit: 'bhp', massKg: 2108, drivetrain: 'AWD', installed: true, url: 'stock', author: 'Kunos' },
  { id: 'offroad-range-rover-supercharged', series: 'suv', name: 'Land Rover Range Rover Supercharged', folder: 'lr_rr_sc', power: 396, powerUnit: 'hp', massKg: 2570, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/land-rover-range-rover-supercharged', author: 'vtsrrdf' },
  { id: 'offroad-bmw-x5-2004', series: 'suv', name: 'BMW X5 4.8 (2004)', folder: 'MRN_Designs_Bmw_x5_2004', power: 466, powerUnit: 'bhp', massKg: 2277, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/bmw-x5', author: 'MrN designs' },
  { id: 'offroad-defender-2021', series: 'suv', name: 'Land Rover Defender 2021', folder: 'rkm_landrover_def', power: 434, powerUnit: 'bhp', massKg: 2400, drivetrain: 'AWD', installed: true, url: 'https://www.assettoworld.com/car/land-rover-defender-2021-1', author: 'Rekumi' },
  { id: 'offroad-range-rover-svr', series: 'suv', name: 'Land Rover Range Rover Sport SVR', folder: 'tgn_range_rover_sport_svr', power: 572, powerUnit: 'bhp', massKg: 2235, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/tgn-range-rover-sport-svr', author: 'TGN Modding' },
  { id: 'offroad-land-rover-velar', series: 'suv', name: 'Land Rover Velar', folder: 'fb_land_rover_velar', power: 744, powerUnit: 'bhp', massKg: 2400, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/land-rover-velar', author: 'Flores Bruno' },
  { id: 'suv-evoque', series: 'suv', name: 'Range Rover Evoque Si4', folder: 'range_rover_evoque', power: 430, powerUnit: 'bhp', massKg: 1640, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/range-rover-evoque-si4', author: 'm.kass' },
  { id: 'suv-g63', series: 'suv', name: 'Mercedes-Benz G63 AMG', folder: 'mercedes_g63_amg', power: 454, powerUnit: 'bhp', massKg: 2550, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/mercedes-benz-g63-amg', author: 'rxnd' },
  { id: 'suv-lc300', series: 'suv', name: 'Toyota Land Cruiser 300', folder: 'lc300_davayte_jit_drujno', power: 415, powerUnit: 'bhp', massKg: 1925, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/toyota-land-cruiser-300', author: 'KIVZARENKO' },
  { id: 'suv-lc200', series: 'suv', name: 'Toyota Land Cruiser J200', folder: 'rtm_toyota_land_cru_j200', power: 400, powerUnit: 'bhp', massKg: 2585, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/toyota-land-cruiser-j200', author: 'Unknown' },
  { id: 'offroad-jeep-grand-cherokee-srt8', series: 'suv', name: 'Jeep Grand Cherokee SRT8 WK1', folder: 'duks_jeep_wk1_srt8', power: 475, powerUnit: 'bhp', massKg: 2200, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/jeep-grand-cherokee-srt8-wk1', author: 'Dukalius' },
  { id: 'offroad-bmw-x5m-f85', series: 'suv', name: 'BMW X5M F85', folder: 'bmw_x5m_f85', power: 575, powerUnit: 'bhp', massKg: 2350, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/bmw-x5m-f85-2', author: 'kaftik by.burk1nn' },
  { id: 'offroad-jeep-wrangler-rubicon', series: 'offroad', name: 'Jeep Wrangler Rubicon (2012)', folder: 'MRN_Designs_jeep_wrangler_rubicon', power: 406, powerUnit: 'bhp', massKg: 1266, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/jeep-wrangler-rubicon-1', author: 'MrN designs' },
  { id: 'suv-pajero-evo', series: 'suv', name: 'Mitsubishi Pajero Evolution s1', folder: 'luo_Mitsubishi_Pajero_Evolution_s1', power: 280, powerUnit: 'bhp', massKg: 1600, drivetrain: 'AWD', installed: false, url: 'https://www.assettoworld.com/car/mitsubishi-pajero-evolution-s1', author: 'Law' }
]

export const bopCarsFor = (series: string) => FOUR_BY_FOUR_BOP.filter((c) => c.series === series)

export function seriesForFolder(folder: string): SeriesId | null {
  const hit = FOUR_BY_FOUR_BOP.find((c) => c.folder.toLowerCase() === folder.toLowerCase())
  return hit?.series ?? null
}
