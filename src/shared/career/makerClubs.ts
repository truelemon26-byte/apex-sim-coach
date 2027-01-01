// v1.5.9 manufacturer clubs (request: "create more creator series such like the VW club … do this for all manufacturers, entry
// requirement must own the vehicle required" + "the prize should be a luxury car from each brand"). One club per marque that has
// circuit cars in the career catalogue (stock career cars + the recommended list), modelled on the VW Club: same circuit rules
// as its parent series, AI grids drawn only from that brand's installed cars, and you can only enter in a car of that brand you
// own. The champion wins the brand's flagship: the most valuable car of that marque in the catalogue (karts / single-seaters
// excluded). VW keeps its own VW Club (it gets the VW flagship prize too). No runtime imports from catalog.ts (it imports this).
import type { BaseSeriesId } from './catalog'

export interface MakerClub {
  id: `club-${string}`
  brand: string
  name: string
  short: string
  colour: string
  /** Base series whose consumables, travel, class rules and payout ladder the club uses (series of its cheapest entry car). */
  parent: BaseSeriesId
  /** Career car ids that may be entered (you must own one of them). */
  cars: readonly string[]
  /** Championship prize: the marque's flagship career car id. */
  prizeCar: string
}

export const MAKER_CLUBS = [
{ id: 'club-alfa-romeo', brand: 'Alfa Romeo', name: 'Alfa Romeo Club Corsa', short: 'Alfa Club', colour: '#b5121b', parent: 'hothatch', cars: ['hh-mito', 'hh-giulietta'], prizeCar: 'road-alfa-gta' }, // prize: Alfa Romeo GTA · entry: Alfa Romeo MiTo QV; Alfa Romeo Giulietta QV. The 155 Ti V6 is a road car and is no longer priced as a BTCC racer.
  { id: 'club-honda', brand: 'Honda', name: 'Honda Type R Club Trophy', short: 'Honda Club', colour: '#e40521', parent: 'hothatch', cars: ['hh-civic-ek9', 'rec-touring-honda-civic-type-r'], prizeCar: 'rec-touring-honda-accord-btcc' }, // prize: Honda Accord BTCC · entry: Honda Civic Type R (EK9); Honda Civic Type R. v1.5.33: the FL5 and EP3 Track entries were merged into the touring Civic Type R by the one-category de-duplication (67e6a0a), so they are no longer listed here
  { id: 'club-peugeot', brand: 'Peugeot', name: 'Peugeot Sport Club Cup', short: 'Peugeot Club', colour: '#2b6cb0', parent: 'hothatch', cars: ['hh-205', 'rec-hothatch-peugeot-208-gti-by-peugeot-sport-2016', 'rec-hothatch-peugeot-106-rallye-s2', 'rec-hothatch-peugeot-206-gti-turbo'], prizeCar: 'rec-endurance-d-peugeot-9x8-2022-lmh' }, // prize: D_Peugeot 9X8 2022 LMH · entry: Peugeot 205 GTI; Peugeot 208 GTi by Peugeot Sport 2016; Peugeot 106 Rallye S2; Peugeot 206 GTI Turbo
  { id: 'club-audi', brand: 'Audi', name: 'Audi quattro Club Cup', short: 'Audi Club', colour: '#c0c0c8', parent: 'hothatch', cars: ['hh-audi-s1', 'tc-audi-tt-cup', 'tc-audi-tt-vln', 'sc-audi-r8-plus'], prizeCar: 'rec-endurance-audi-r18-e-tron-quattro' }, // prize: Audi R18 e-tron quattro · entry: Audi S1 quattro (A1)
  { id: 'club-ford', brand: 'Ford', name: 'Ford Performance Club Cup', short: 'Ford Club', colour: '#1d4ed8', parent: 'hothatch', cars: ['rec-hothatch-ford-focus-rs-mk2', 'rec-touring-ford-mondeo-btcc', 'rec-touring-ford-sierra-rs500-cosworth-btcc'], prizeCar: 'rec-touring-ford-sierra-rs500-cosworth-btcc' }, // prize: Ford Mustang GT4 · entry: Ford Focus RS MK2; Ford Mondeo BTCC; Ford Sierra RS500 Cosworth BTCC
  { id: 'club-toyota', brand: 'Toyota', name: 'Toyota GR Club Cup', short: 'Toyota Club', colour: '#eb0a1e', parent: 'hothatch', cars: ['hh-s-gr-yaris', 'rec-endurance-toyota-ts040-hybrid'], prizeCar: 'rec-endurance-toyota-gr010-hybrid' }, // prize: Toyota GR010 Hybrid · entry: Toyota GR Yaris 1st Edition RZ High Performance '20; Toyota TS040 Hybrid
  { id: 'club-mercedes', brand: 'Mercedes-Benz', name: 'Mercedes-AMG Club Cup', short: 'AMG Club', colour: '#00a19c', parent: 'touring', cars: ['hh-s-a45-amg-awd', 'vin-merc-190e', 'rec-gt4-mercedes-benz-amg-gt4', 'rec-gt3-mercedes-amg-gt3-evo', 'rec-gt3-mercedes-sls-gt3', 'sc-mercedes-sls'], prizeCar: 'rec-endurance-mercedes-benz-c9' }, // prize: Mercedes-Benz C9 · entry: Mercedes-Benz A45 AMG AWD; Mercedes-Benz 190E Evo II; Mercedes-Benz AMG GT4; Mercedes-AMG GT3 EVO; Mercedes SLS GT3
  { id: 'club-hyundai', brand: 'Hyundai', name: 'Hyundai N Club Cup', short: 'Hyundai Club', colour: '#4f7fd8', parent: 'hothatch', cars: ['rec-hothatch-hyundai-i20n', 'rec-rally-r5-hyundai-i20', 'rec-touring-hyundai-i30-n-tcr'], prizeCar: 'rec-rally-r5-hyundai-i20' }, // prize: R5 Hyundai i20 · entry: Hyundai i20N
  { id: 'club-renault', brand: 'Renault', name: 'Renault Sport Club Cup', short: 'Renault Club', colour: '#ffcc00', parent: 'hothatch', cars: ['rec-hothatch-renault-clio-iv-rs-edc-trophy-2016-track', 'rec-hothatch-renault-clio-williams', 'rec-hothatch-renault-clio-iii-rs-track-spec'], prizeCar: 'rec-touring-renault-laguna-btcc' }, // prize: Renault Laguna BTCC · entry: Renault Clio IV RS EDC Trophy 2016 Track; Renault Clio Williams; Renault Clio III RS Track Spec
  { id: 'club-opel', brand: 'Opel', name: 'Opel Club Cup', short: 'Opel Club', colour: '#f7d117', parent: 'hothatch', cars: ['rec-hothatch-ga-opel-corsa-b-1-4i-16v', 'rec-rally-r2-opel-adam-sport', 'rec-rally-opel-astra-gsi-16v-gr-a'], prizeCar: 'rec-rally-r2-opel-adam-sport' }, // prize: R2 Opel Adam Sport · entry: GA Opel Corsa B 1.4i 16v
  { id: 'club-bmw', brand: 'BMW', name: 'BMW M Club Cup', short: 'BMW Club', colour: '#1c69d4', parent: 'hothatch', cars: ['rec-hothatch-bmw-1m', 'vin-bmw-m3-gra', 'rec-touring-bmw-m3-e30-dtm', 'rec-touring-bmw-m235i-racing', 'rec-gt4-bmw-m4-gt4-evo', 'rec-gt3-bmw-m4-gt3', 'rec-gt3-bmw-z4-gt3'], prizeCar: 'rec-gt3-bmw-m4-gt3-evo' }, // prize: BMW M4 GT3 EVO · entry: BMW 1M; BMW M3 E30 Group A; BMW M3 E30 DTM; BMW M235i Racing; BMW M4 GT4 Evo; BMW M4 GT3; BMW Z4 GT3
  { id: 'club-lotus', brand: 'Lotus', name: 'Lotus Club Trophy', short: 'Lotus Club', colour: '#ffd100', parent: 'gt4', cars: ['rec-gt4-lotus-2-eleven-gt4', 'gt4-lotus-exige-v6-cup', 'gt4-lotus-evora-gtc'], prizeCar: 'gt4-lotus-exige-v6-cup' }, // prize: Lotus LM GT4 Emira 2024 · entry: Lotus 2-Eleven GT4
  { id: 'club-mclaren', brand: 'McLaren', name: 'McLaren Club Trophy', short: 'McLaren Club', colour: '#ff8000', parent: 'gt4', cars: ['rec-gt4-mclaren-570s-gt4', 'rec-gt3-mclaren-mp4-12c-gt3', 'sc-mclaren-570s', 'sc-mclaren-mp412c', 'hc-mclaren-p1'], prizeCar: 'hc-mclaren-p1-gtr' }, // prize: McLaren 720S GT3 · entry: McLaren 570S GT4; McLaren MP4-12C GT3
  { id: 'club-porsche', brand: 'Porsche', name: 'Porsche Club Cup', short: 'Porsche Club', colour: '#d5001c', parent: 'gt4', cars: ['rec-gt4-porsche-cayman-gt4', 'rec-gt4-porsche-cayman-gt4-clubsport', 'rec-gt3-porsche-992-gt3-r', 'rec-gt3-porsche-911-gt3-r-2016', 'sc-porsche-911-gt3-rs', 'hc-porsche-918-spyder'], prizeCar: 'hc-porsche-918-spyder' }, // prize: Porsche 919 Hybrid 2015 / 2016 · entry: Porsche Cayman GT4; Porsche Cayman GT4 Clubsport; Porsche 992 GT3 R; Porsche 911 GT3 R 2016
  { id: 'club-ferrari', brand: 'Ferrari', name: 'Ferrari Club Challenge', short: 'Ferrari Club', colour: '#dc0000', parent: 'gt3', cars: ['rec-gt3-ferrari-296-gt3', 'rec-gt3-ferrari-488-gt3', 'sc-ferrari-458', 'sc-ferrari-488-gtb', 'hc-ferrari-laferrari', 'hc-ferrari-599xx-evo'], prizeCar: 'hc-ferrari-599xx-evo' },
  // v1.5.45 manufacturer supercar & hypercar clubs (unlocked via Hot Hatch branch)
  { id: 'club-lamborghini', brand: 'Lamborghini', name: 'Lamborghini Supercar Trophy', short: 'Lambo Club', colour: '#f59e0b', parent: 'supercar', cars: ['sc-lamborghini-huracan-perf', 'sc-lamborghini-aventador-sv'], prizeCar: 'hc-lamborghini-sesto' },
  { id: 'club-pagani', brand: 'Pagani', name: 'Pagani Hypercar Invitational', short: 'Pagani Club', colour: '#a855f7', parent: 'hypercar', cars: ['hc-pagani-huayra', 'hc-pagani-huayra-bc'], prizeCar: 'hc-pagani-huayra-bc' },
  { id: 'club-nissan', brand: 'Nissan', name: 'Nissan GT-R Supercar Cup', short: 'Nissan Club', colour: '#ef4444', parent: 'supercar', cars: ['sc-nissan-gtr'], prizeCar: 'sc-nissan-gtr' }, // prize: Ferrari 499P LMH 2023 · entry: Ferrari 296 GT3; Ferrari 488 GT3
] as const satisfies readonly MakerClub[]

export type MakerClubId = (typeof MAKER_CLUBS)[number]['id']
export const MAKER_CLUB_IDS = MAKER_CLUBS.map((c) => c.id) as MakerClubId[]
export const makerClubById = (id: string | null | undefined): MakerClub | undefined => (MAKER_CLUBS as readonly MakerClub[]).find((c) => c.id === id)
export const isMakerClub = (id: string | null | undefined): id is MakerClubId => !!makerClubById(id)
/** Manufacturer clubs and the VW Club race one model: the car the player entered, identical for every driver. */
export const isOneMakeSeries = (id: string) => id === 'vwclub' || isMakerClub(id)

/** The VW Club's prize car (VW flagship: the most valuable Volkswagen in the catalogue). */
export const VW_CLUB_PRIZE_CAR = 'rally-polo-rx'
/** Championship prize car for a series (manufacturer clubs and the VW Club), or null. */
export function seriesPrizeCar(series: string): string | null {
  if (series === 'vwclub') return VW_CLUB_PRIZE_CAR
  return makerClubById(series)?.prizeCar ?? null
}
/**
 * v1.5.46 Endurance is end-game content for the top prototypes / hypercars only: LMP2 and LMP3 cars (scanner class lmp2 / lmp3,
 * or Endurance catalogue tier below 3) cannot enter Endurance. They stay in the catalogue and in saves that own them.
 */
export function isEnduranceTopCar(car: { series?: string; tier?: number; class?: string }): boolean {
  if (car.class === 'lmp2' || car.class === 'lmp3') return false
  if (car.series === 'endurance' && typeof car.tier === 'number' && car.tier < 3) return false
  return true
}
/** Can this car be entered in this series? Manufacturer clubs: one of the club's cars; every other series: the car's own series. Endurance: top prototypes / hypercars only. */
export function carEligibleFor(series: string, car: { id: string; series: string; tier?: number; class?: string; name?: string; manufacturer?: string; body?: string }): boolean {
  const club = makerClubById(series)
  if (club) {
    if (club.cars.includes(car.id)) return true
    const brand = car.manufacturer || ''
    return !!brand && brand === club.brand
  }
  if (series === 'lmp3') return car.series === 'lmp3' || (car.series === 'endurance' && car.class === 'lmp3')
  if (series === 'lmp2') return car.series === 'lmp2' || (car.series === 'endurance' && car.class === 'lmp2')
  if (series === 'f3') return car.series === 'f3' || car.id === 'rec-formula-dallara-320' || car.id === 'f3-tatuus-ft60'
  if (series === 'f2') return car.series === 'f2' || car.id === 'rec-formula-dallara-f2-2018'
  if (car.series !== series) return false
  return series !== 'endurance' || isEnduranceTopCar(car)
}
/** Clubs a given career car can enter (for the season planner). */
export const clubsForCar = (carId: string): MakerClub[] => (MAKER_CLUBS as readonly MakerClub[]).filter((c) => c.cars.includes(carId))
/** Build a full per-series table from a base-series table (clubs inherit their parent's value). */
export function withClubs<T>(base: Record<BaseSeriesId, T>): Record<BaseSeriesId | MakerClubId, T> {
  const out = { ...base } as Record<BaseSeriesId | MakerClubId, T>
  for (const c of MAKER_CLUBS) out[c.id] = base[c.parent]
  return out
}

import type { CareerState } from './engine'

export interface ClubInvite { wins: number; own: number }
/** What an invitation takes, scaled to the series. Hot hatch and VW clubs are three wins. Touring adds a second car. GT asks for more. */
export function clubInviteFor(id: string): ClubInvite {
  if (id === 'vwclub') return { wins: 3, own: 1 }
  const club = makerClubById(id)
  if (!club) return { wins: 0, own: 0 }
  if (club.parent === 'touring') return { wins: 3, own: 2 }
  if (club.parent === 'gt4') return { wins: 5, own: 2 }
  if (club.parent === 'gt3' || club.parent === 'supercar' || club.parent === 'hypercar') return { wins: 5, own: 2 }
  return { wins: 3, own: 1 }
}

/** Wins recorded in this make, from carWins plus any older season whose car is still in the garage. */
export function brandWins(st: Pick<CareerState, 'carWins' | 'seasons' | 'cars'>, carIds: readonly string[]): number {
  const ids = new Set(carIds)
  let n = 0
  for (const [id, w] of Object.entries(st.carWins ?? {})) if (ids.has(id)) n += w
  if (st.carWins) return n
  for (const season of st.seasons) {
    const car = st.cars.find((c) => c.uid === season.carUid)
    if (!car || !ids.has(car.carId)) continue
    n += season.rounds.filter((r) => r.result && r.result.position === 1 && !r.result.dnf).length
  }
  return n
}

export function clubProgress(st: CareerState, id: string, carIds: readonly string[]): { wins: number; owned: number; need: ClubInvite; open: boolean; text: string } {
  const need = clubInviteFor(id)
  const wins = brandWins(st, carIds)
  const owned = st.cars.filter((c) => carIds.includes(c.carId)).length
  const open = wins >= need.wins && owned >= need.own
  const brand = id === 'vwclub' ? 'Volkswagen' : makerClubById(id)?.brand ?? 'that make'
  const parts = [`${wins}/${need.wins} wins in a ${brand}`]
  if (need.own > 1) parts.push(`${owned}/${need.own} ${brand} cars owned`)
  const text = open ? `Invitation earned: ${parts.join(', ')}.` : `Invitation only. ${parts.join(' and ')}.`
  return { wins, owned, need, open, text }
}
