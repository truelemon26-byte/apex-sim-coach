// Content Manager install plans use only URLs already stored on the car. No catalogue car has a direct archive.
import { describe, expect, it } from 'vitest'
import { allCareerCars, cmInstallCounts, cmInstallPlan, cmInstallUri, isCmDownloadUrl, isCmInstallUri, type CareerCar } from '../src/shared/career'

const car = (patch: Partial<CareerCar>): CareerCar => ({ id: 't', series: 'hothatch', tier: 1, name: 'Test', era: '2020', price: 1, class: 'road', body: 'hatch', sims: [], ...patch })

describe('cmInstallPlan', () => {
  it('builds acmanager://install only for a real archive or file-host URL', () => {
    expect(isCmDownloadUrl('https://example.com/cars/abarth.zip')).toBe(true)
    expect(isCmDownloadUrl('https://www.assettoworld.com/car/honda-civic-type-r-ep3-track')).toBe(false)
    expect(isCmDownloadUrl('https://mega.nz/file/abc')).toBe(true)
    const zip = 'https://example.com/mod.7z'
    expect(cmInstallUri(zip)).toBe(`acmanager://install?url=${encodeURIComponent(zip)}`)
    expect(cmInstallUri('https://www.assettoworld.com/car/x')).toBeNull()
    expect(isCmInstallUri(cmInstallUri(zip)!)).toBe(true)
    expect(isCmInstallUri('acmanager://race/config?configFile=C:\\a.ini')).toBe(false)
    expect(isCmInstallUri('acmanager://install?url=https%3A%2F%2Fwww.assettoworld.com%2Fcar%2Fx')).toBe(false)
    expect(cmInstallPlan(car({ modUrl: zip }))).toEqual({ kind: 'install', uri: cmInstallUri(zip), downloadUrl: zip })
  })
  it('opens a stored source page when there is no direct download', () => {
    const page = 'https://www.assettoworld.com/car/peugeot-106-rallye-s2'
    expect(cmInstallPlan(car({ modUrl: page }))).toEqual({ kind: 'page', url: page, label: 'Open on Assetto World' })
  })
  it('explains Kunos DLC and base-game cars that have no page', () => {
    const text = (p: ReturnType<typeof cmInstallPlan>) => p.kind === 'explain' ? p.text : ''
    expect(text(cmInstallPlan(car({ sims: [{ sim: 'ac', ids: ['ks_audi_a1s1'], ownership: 'dlc' }] })))).toMatch(/DLC in Steam/)
    expect(text(cmInstallPlan(car({ sims: [{ sim: 'ac', ids: ['abarth500'], ownership: 'base' }] })))).toMatch(/Included with Assetto Corsa/)
    expect(text(cmInstallPlan(car({})))).toMatch(/No download source/)
  })
  it('the live catalogue has no direct download URL', () => {
    const cars = allCareerCars()
    const counts = cmInstallCounts(cars)
    expect(counts.install).toBe(0)
    expect(counts.total).toBe(cars.length)
    expect(counts.page + counts.explain).toBe(counts.total)
    expect(counts.page).toBeGreaterThan(0)
    expect(counts.explain).toBeGreaterThan(0)
  })
})
