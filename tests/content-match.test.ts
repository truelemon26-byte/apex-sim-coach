import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findInstalledCar, findInstalledTrack } from '../src/shared/career/contentMatch'

const text = readFileSync(join(__dirname, 'fixtures/ac_inventory.txt'), 'utf8')
const cars: { id: string; name: string; sim: string }[] = []
const tracks: { folder: string; name: string; layout?: string; sim: string }[] = []
let section = ''
for (const line of text.split(/\r?\n/)) {
  if (line === 'CARS' || line === 'TRACKS') { section = line; continue }
  if (!line.includes('|')) continue
  const [id, ...rest] = line.split('|').map((s) => s.trim())
  if (section === 'CARS') cars.push({ id, name: rest[0] ?? '', sim: 'ac' })
  if (section === 'TRACKS') {
    const layouts = /layouts=([^|]*)/.exec(line)?.[1]?.split(',').map((s) => s.trim()).filter(Boolean) ?? []
    if (!layouts.length) tracks.push({ folder: id, name: rest[0] ?? '', sim: 'ac' })
    for (const layout of layouts) tracks.push({ folder: id, name: rest[0] ?? '', layout, sim: 'ac' })
  }
}

describe('AC inventory content matching', () => {
  it('resolves the installed cars Liam listed, including Kunos folder ids and ui names', () => {
    expect(findInstalledCar({ id: 'vin-lotus-25', name: 'Lotus 25' }, cars)?.id).toBe('ks_lotus_25')
    expect(findInstalledCar({ id: 'vin-lotus-49', name: 'Lotus 49' }, cars)?.id).toBe('lotus_49')
    expect(findInstalledCar({ id: 'vin-cobra-427', name: 'Shelby Cobra 427 SC' }, cars)?.id).toBe('shelby_cobra_427sc')
    expect(findInstalledCar({ id: 'vin-porsche-904-6', name: 'Porsche 904/6 GTC60' }, cars)?.id).toBe('ac_legends_gtc_porsche_904')
  })

  it('does not treat the modern Abarth 595 SS or a missing Beetle as the classic cars', () => {
    expect(findInstalledCar({ id: 'rally-595', name: 'Fiat-Abarth 595 (classic tarmac)' }, cars)).toBeUndefined()
    expect(cars.some((c) => c.id === 'ks_abarth_595ss')).toBe(true)
    expect(findInstalledCar({ id: 'vw-beetle', name: 'Volkswagen New Beetle Cup' }, cars)).toBeUndefined()
  })

  it('resolves Monza 1966 layouts, Nürburgring GP, Targa Florio, Spa 1966 and Rouen 1962', () => {
    expect(findInstalledTrack({ name: 'Monza Junior (1966)', folder: 'ks_monza66', layout: 'junior' }, tracks)).toMatchObject({ folder: 'ks_monza66', layout: 'junior' })
    expect(findInstalledTrack({ name: 'Monza 1966 Road', folder: 'ks_monza66', layout: 'road' }, tracks)).toMatchObject({ folder: 'ks_monza66', layout: 'road' })
    expect(findInstalledTrack({ name: 'Monza 1966 (WSC 10km)' }, tracks)).toMatchObject({ folder: 'ks_monza66', layout: 'wsc' })
    expect(findInstalledTrack({ name: 'Nürburgring GP', folder: 'ks_nurburgring', layout: 'layout_gp_a' }, tracks)).toMatchObject({ folder: 'ks_nurburgring', layout: 'layout_gp_a' })
    expect(findInstalledTrack({ name: 'Targa Florio (Full Circuit)' }, tracks)).toMatchObject({ folder: 'simtraxx_targa_florio', layout: 'full_circuit' })
    expect(findInstalledTrack({ name: 'Spa-Francorchamps 1966' }, tracks)?.folder).toBe('spa_1966')
    expect(findInstalledTrack({ name: 'Rouen-les-Essarts 1962' }, tracks)).toMatchObject({ folder: 'rouen_1962', layout: 'long' })
  })

  it('matches a version-suffixed folder and a ks_ prefix', () => {
    expect(findInstalledCar({ name: 'Lotus 25', sims: [{ sim: 'ac', ids: ['lotus_25'] }] }, [{ id: 'ks_lotus_25_v2', name: 'Lotus Type 25' }])?.id).toBe('ks_lotus_25_v2')
  })
})
