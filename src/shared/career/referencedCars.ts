// Every car id an event, reward, team offer or tournament can ask the player to use.
import { MAKER_CLUBS, VW_CLUB_PRIZE_CAR } from './makerClubs'
import { VINTAGE_CUPS } from './vintage'
import { FORMULA_TEAMS } from './formulaTeams'
import { TRYOUT } from './tryout'
import { allCareerCars } from './mapping'
import { SPECIAL_SERIES_DEALER_CARS } from './specialSeriesCars'
import { DRIVE_DEALER_CARS } from './driveCars'

export interface ReferencedCar { id: string; name: string; where: string }

const slug = (name: string) => 'vin-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Stable dealership id for a formula-team car name. */
export const FORMULA_TEAM_CAR_IDS: Record<string, string> = {
  'f1-mercedes': 'f1-mercedes-w16',
  'f1-mclaren': 'f1-mclaren-mcl39',
  'f1-redbull': 'f1-redbull-rb21',
  'f1-ferrari': 'rec-formula-ferrari-sf-25',
  'f1-racingbulls': 'f1-racingbulls-vcarb02',
  'f1-williams': 'f1-williams-fw47',
  'f1-astonmartin': 'f1-aston-martin-amr25',
  'f1-alpine': 'f1-alpine-a525',
  'f1-haas': 'f1-haas-vf25',
  // f1-audi & f1-cadillac use SP Mod F1 2026 cars (f1_2026_r26, f1_2026_mac26), which are F1 career-only and excluded from the dealership.
}

export function referencedEventCars(): ReferencedCar[] {
  const out: ReferencedCar[] = []
  const catalog = allCareerCars([])
  const byName = (name: string) => catalog.find((c) => c.name.toLowerCase() === name.toLowerCase())
  for (const cup of VINTAGE_CUPS) {
    for (const car of cup.cars as { carId?: string; name: string }[]) {
      const id = car.carId || byName(car.name)?.id || slug(car.name)
      out.push({ id, name: car.name, where: `vintage:${cup.id}` })
    }
  }
  for (const club of MAKER_CLUBS) {
    for (const id of club.cars) out.push({ id, name: id, where: `club:${club.id}` })
    out.push({ id: club.prizeCar, name: club.prizeCar, where: `prize:${club.id}` })
  }
  out.push({ id: VW_CLUB_PRIZE_CAR, name: VW_CLUB_PRIZE_CAR, where: 'prize:vwclub' })
  out.push({ id: TRYOUT.carId, name: TRYOUT.carName, where: 'tryout' })
  for (const car of [...SPECIAL_SERIES_DEALER_CARS, ...DRIVE_DEALER_CARS]) out.push({ id: car.id, name: car.name, where: 'special-series' })
  for (const team of FORMULA_TEAMS) {
    if (team.series === 'f1') {
      const id = FORMULA_TEAM_CAR_IDS[team.id]
      if (id) out.push({ id, name: team.car?.name ?? team.name, where: `formula-team:${team.id}` })
    } else if (team.series === 'f3') out.push({ id: 'rec-formula-dallara-320', name: 'Dallara 320', where: `formula-team:${team.id}` })
    else if (team.series === 'f2') out.push({ id: 'rec-formula-dallara-f2-2018', name: 'Dallara F2 2018', where: `formula-team:${team.id}` })
  }
  const seen = new Set<string>()
  const names = new Map(catalog.map((c) => [c.id, c.name.toLowerCase()]))
  return out.flatMap((row) => {
    if (seen.has(row.id)) return []
    seen.add(row.id)
    if (catalog.some((c) => c.id === row.id && !c.dealerHidden)) return [row]
    const alias: Record<string, string> = { 'rec-touring-mercedes-benz-190e-evo-ii': 'vin-merc-190e', 'rec-touring-bmw-m3-e30-group-a': 'vin-bmw-m3-gra', 'vw-golf-mk1': 'rec-vwclub-volkswagen-golf-gti-mk1' }
    if (alias[row.id] && catalog.some((c) => c.id === alias[row.id] && !c.dealerHidden)) return [{ ...row, id: alias[row.id] }]
    const want = (row.name.includes(' ') ? row.name : names.get(row.id) ?? row.name).toLowerCase()
    const alt = catalog.find((c) => !c.dealerHidden && c.name.toLowerCase() === want)
    return [alt ? { ...row, id: alt.id, name: alt.name } : row]
  })
}
