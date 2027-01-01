import { describe, expect, it } from 'vitest'
import { allCareerCars, autoLinks } from '../src/shared/career'
import { MOD_DOWNLOADS } from '../src/shared/career/modDownloadFolders'
import careerMods from '../src/shared/career/data/career-mods.json'

const ID = 'rec-touring-ford-sierra-rs500-cosworth-btcc'
const FOLDER = 'ford_sierra_cosworth_rs500_gra'
const catalog = allCareerCars([]) as any[]
const scanned = (id: string, name: string, brand?: string, year?: number) => [{ id, name, brand, year, sim: 'ac', source: 'scanned', isMod: true }] as any

describe('Ford Sierra RS500 Cosworth BTCC card auto-link', () => {
  it('maps the card to the installed Group A pack folder', () => {
    expect(MOD_DOWNLOADS[ID]?.folder).toBe(FOLDER)
    expect(catalog.find((c) => c.id === ID)).toBeTruthy()
  })

  it('links the card when the Group A pack (ford_sierra_cosworth_rs500_gra) is installed', () => {
    const links = autoLinks(catalog, scanned(FOLDER, 'Ford Sierra RS500 Cosworth', 'Ford', 1987), {}) as any
    expect(links[ID]?.carId).toBe(FOLDER)
  })

  it('no longer points the card at the old Tommy78 t78_rs500_btcc89 folder', () => {
    const entry = (careerMods as any[]).find((m) => m.name === 'Ford Sierra RS500 Cosworth BTCC')
    expect(entry).toBeTruthy()
    expect(entry.notes).not.toMatch(/t78_rs500_btcc89|Tommy78/)
    expect(entry.notes).toMatch(/J\.Leman, Akina Style/)
    expect(catalog.find((c) => c.id === ID)?.rec?.thumbHint ?? '').not.toBe('t78_rs500_btcc89')
  })

  it('keeps a manual link', () => {
    const links = autoLinks(catalog, scanned(FOLDER, 'Ford Sierra RS500 Cosworth', 'Ford', 1987), { [ID]: { sim: 'ac', carId: 'manual_sierra', name: 'Manual', source: 'manual' } }) as any
    expect(links[ID].carId).toBe('manual_sierra')
  })
})
