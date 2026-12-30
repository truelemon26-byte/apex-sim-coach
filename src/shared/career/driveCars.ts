// Drive dealer cars: Transits and the 4x4 classes. Folder ids come from Liam's content scan or the Assetto World preview path.
// needsInstall cars stay in the catalogue and are never put on a grid until that folder exists on the PC.
import type { CareerCar } from './catalog'
import { FOUR_BY_FOUR_BOP } from './fourByFour'

const NOTE = 'Needs install — free on Assetto World. Install it, then rescan cars. It is not put on a grid until the folder is found.'
const STOCK = 'Stock Kunos car. It is on the grid only when the content scan finds the folder.'

const transit: CareerCar[] = [
  { id: 'transit-mk6', series: 'transit', tier: 1, name: 'Ford Transit Mk.6 (2005)', era: '2005', price: 8500, drivetrain: 'RWD', class: 'road', body: 'hatch', sims: [], acFolderGuess: 'ford_transit', modUrl: 'https://www.assettoworld.com/car/ford-transit-1', modNote: 'Free mod on Assetto World — install it, then rescan cars.' },
  { id: 'transit-2020', series: 'transit', tier: 2, name: 'Ford Transit (2020)', era: '2020', price: 16500, drivetrain: 'FWD', class: 'road', body: 'hatch', sims: [], acFolderGuess: 'Fox_Ford_Transit_', modUrl: 'https://www.assettoworld.com/car/ford-transit', modNote: 'Free mod on Assetto World — install it, then rescan cars.' },
  { id: 'transit-mk1', series: 'transit', tier: 1, name: 'Ford Transit Mark I (1969)', era: '1969', price: 6500, drivetrain: 'RWD', class: 'road', body: 'hatch', sims: [], acFolderGuess: 'street_ford_transit_69', modUrl: 'https://www.assettoworld.com/car/ford-transit-mark-i', modNote: 'Free mod on Assetto World — install it, then rescan cars.' }
]

const priceFor = (series: string, power: number) => series === 'offroad' ? 12000 + power * 40 : series === 'pickup' ? 18000 + power * 40 : 28000 + power * 40

export const DRIVE_DEALER_CARS: CareerCar[] = [
  ...transit,
  ...FOUR_BY_FOUR_BOP.map((c): CareerCar => ({
    id: c.id,
    series: c.series,
    tier: c.series === 'offroad' ? 1 : c.series === 'pickup' ? 2 : 3,
    name: c.name,
    era: '—',
    price: Math.round(priceFor(c.series, c.power) / 500) * 500,
    drivetrain: c.drivetrain,
    class: c.series === 'suv' ? 'road-sport' : 'road',
    body: 'rally',
    surfaces: ['tarmac', 'gravel'],
    sims: c.url === 'stock' ? [{ sim: 'ac', ids: [c.folder], ownership: 'base' }] : [],
    acFolderGuess: c.folder,
    needsInstall: !c.installed,
    modUrl: c.url === 'stock' ? undefined : c.url,
    modNote: c.installed ? (c.url === 'stock' ? STOCK : 'Installed on the last content scan.') : NOTE
  }))
]
