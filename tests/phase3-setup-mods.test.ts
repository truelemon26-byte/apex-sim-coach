// Phase 3 · C1 setup wizard checks and C2 mod dependency detection, on a FIXTURE Assetto Corsa folder in a temp dir.
import { mkdtempSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SETUP_ITEMS, classifySetup, cleanAcRootInput, markSetupComplete, markSetupSkipped, setupState, wizardShouldAutoOpen } from '../src/shared/setup/wizard'
import { cspPresent, findAcRoot, looksLikeAcRoot, runSetupCheck, type SetupDeps } from '../src/main/setupCheck'
import { scanAcContent, trackLayouts } from '../src/main/modScan'
import { careerDependencies, carFolders, classifyCar, classifyTrack } from '../src/shared/career/modDeps'
import { allCareerCars } from '../src/shared/career/mapping'
import { emptyCareer } from '../src/shared/career/engine'
import { fixtureRound, fixtureSeason } from './helpers/fixtureCareer'

let tmp = ''
beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), 'apex-ac-FIXTURE-')) })
afterEach(() => { rmSync(tmp, { recursive: true, force: true }) })

/** A FIXTURE AC install: acs.exe, CSP, one stock car folder and two tracks (one with layouts). */
function fixtureAc(o: { csp?: boolean; car?: string } = {}) {
  const ac = join(tmp, 'assettocorsa')
  mkdirSync(join(ac, 'content', 'cars', o.car ?? 'fixture_car'), { recursive: true })
  mkdirSync(join(ac, 'content', 'tracks', 'FIXTURE_track_0'), { recursive: true })
  mkdirSync(join(ac, 'content', 'tracks', 'fixture_layouts', 'gp', 'data'), { recursive: true })
  mkdirSync(join(ac, 'content', 'tracks', 'fixture_layouts', 'short', 'data'), { recursive: true })
  writeFileSync(join(ac, 'acs.exe'), 'FIXTURE')
  if (o.csp) { mkdirSync(join(ac, 'extension', 'config'), { recursive: true }); writeFileSync(join(ac, 'dwrite.dll'), 'FIXTURE') }
  return ac
}

const deps = (o: Partial<SetupDeps> = {}): SetupDeps => ({
  cars: [], documentsDir: join(tmp, 'Documents'), platform: 'win32',
  findContentManager: async () => null, acRootFrom: () => null, steamLibraries: async () => [],
  pureInstalled: async () => false, twoReal: async () => ({ installed: false, version: null, csp: { present: false, build: null } }),
  trophies: async () => ({ installed: 0, total: 9 }), ...o
})

describe('C1 setup wizard', () => {
  it('checks AC, CM, CSP, Pure, 2REAL (optional) and the trophy pack', () => {
    expect(SETUP_ITEMS.map((x) => x.id)).toEqual(['ac', 'cm', 'csp', 'pure', 'twoReal', 'trophies'])
    expect(SETUP_ITEMS.find((x) => x.id === 'twoReal')!.optional).toBe(true)
  })
  it('fresh PC: everything Not found / Optional, with guidance', async () => {
    const r = await runSetupCheck(deps())
    const b = Object.fromEntries(r.items.map((i) => [i.id, i.badge]))
    expect(b).toMatchObject({ ac: 'Not found', cm: 'Not found', csp: 'Not found', pure: 'Not found', twoReal: 'Optional' })
    expect(r.ready).toBe(false)
    expect(r.items.filter((i) => !i.detected).every((i) => !!i.guidance)).toBe(true)
  })
  it('a set-up PC: Detected badges, found via the Steam library', async () => {
    const ac = fixtureAc({ csp: true })
    // a FIXTURE Steam library with the AC folder in steamapps/common
    const lib = join(tmp, 'steamlib'); mkdirSync(join(lib, 'steamapps', 'common'), { recursive: true })
    const target = join(lib, 'steamapps', 'common', 'assettocorsa')
    renameSync(ac, target)
    const r = await runSetupCheck(deps({ steamLibraries: async () => [lib], findContentManager: async () => 'C:/FIXTURE/Content Manager.exe', pureInstalled: async () => true, trophies: async () => ({ installed: 9, total: 9 }) }))
    expect(r.acRoot).toBe(target)
    const b = Object.fromEntries(r.items.map((i) => [i.id, i.badge]))
    expect(b).toMatchObject({ ac: 'Detected', cm: 'Detected', csp: 'Detected', pure: 'Detected', twoReal: 'Optional', trophies: 'Detected' })
    expect(r.ready).toBe(true)
  })
  it('a folder chosen by hand wins, and junk input is refused', async () => {
    const ac = fixtureAc()
    expect(looksLikeAcRoot(ac)).toBe(true)
    expect(cspPresent(ac)).toBe(false)
    expect(await findAcRoot(deps({ acRootOverride: `"${ac}"` }))).toEqual({ root: ac, source: 'settings' })
    expect(cleanAcRootInput('relative/path')).toBeNull()
    expect(cleanAcRootInput('')).toBeNull()
    expect(cleanAcRootInput('C:\\Games\\assettocorsa\\')).toBe('C:\\Games\\assettocorsa')
  })
  it('never crashes when a detector throws', async () => {
    const r = await runSetupCheck(deps({ findContentManager: async () => { throw new Error('FIXTURE') }, trophies: async () => { throw new Error('FIXTURE') }, steamLibraries: async () => { throw new Error('FIXTURE') } }))
    expect(r.items).toHaveLength(6)
  })
  it('opens by itself once on a fresh install, and remembers completion or skipping', () => {
    const rep = classifySetup({ acRoot: null, acRootSource: null, cmExe: null, csp: { present: false, build: null }, pure: { installed: false }, twoReal: { installed: false, version: null }, trophies: { installed: 0, total: 0 }, platform: 'win32' })
    const s0 = setupState({})
    expect(wizardShouldAutoOpen(s0, rep, { onboarded: true })).toBe(true)
    expect(wizardShouldAutoOpen(s0, rep, { onboarded: false })).toBe(false)
    expect(wizardShouldAutoOpen(s0, rep, { onboarded: true, screenshot: true })).toBe(false)
    expect(wizardShouldAutoOpen(markSetupSkipped(s0), rep, { onboarded: true })).toBe(false)
    const done = markSetupComplete(s0, rep)
    expect(done.completedAt).toBeTruthy()
    expect(done.lastReport?.missing).toEqual(['ac', 'cm', 'csp', 'pure'])
    expect(wizardShouldAutoOpen(done, rep, { onboarded: true })).toBe(false)
    expect(setupState({ setup: { acRoot: '  ', completedAt: 5 as never } })).toEqual({ completedAt: undefined, skippedAt: undefined, acRoot: undefined, lastReport: undefined })
  })
})

describe('C2 mod dependencies', () => {
  it('scans content/cars and content/tracks (with layouts) and never throws without AC', async () => {
    const ac = fixtureAc({ car: 'Fixture_Car' })
    const scan = await scanAcContent(ac, () => 'FIXTURE-time')
    expect(scan.cars).toEqual(['Fixture_Car'])
    expect(scan.tracks.find((t) => t.folder === 'fixture_layouts')?.layouts.sort()).toEqual(['gp', 'short'])
    expect(await trackLayouts(join(ac, 'content', 'tracks', 'FIXTURE_track_0'))).toEqual([])
    expect(await scanAcContent(null)).toMatchObject({ acRoot: null, cars: [], tracks: [] })
    const missing = await scanAcContent(join(tmp, 'nope'))
    expect(missing.acRoot).toBeNull(); expect(missing.error).toBeTruthy()
  })
  it('classifies cars and tracks as installed / not_found / unknown', async () => {
    const car = allCareerCars().find((c) => c.sims?.some((m) => m.sim === 'ac' && m.ids.length))!
    const folder = carFolders(car)[0]
    const ac = fixtureAc({ car: folder })
    const scan = await scanAcContent(ac)
    expect(classifyCar(car, scan).status).toBe('installed')
    expect(classifyCar(car, null).status).toBe('unknown')
    const other = allCareerCars().find((c) => c.sims?.some((m) => m.sim === 'ac') && !carFolders(c).includes(folder))!
    expect(classifyCar(other, scan).status).toBe('not_found')
    expect(classifyTrack({ key: 'k', name: 'FIXTURE', folder: 'fixture_layouts', layout: 'gp' }, scan).status).toBe('installed')
    expect(classifyTrack({ key: 'k', name: 'FIXTURE', folder: 'fixture_layouts', layout: 'nope' }, scan).status).toBe('not_found')
    expect(classifyTrack({ key: 'k', name: 'FIXTURE', folder: 'missing_track' }, scan).status).toBe('not_found')
    expect(classifyTrack({ key: 'k', name: 'FIXTURE', folder: 'x' }, null).status).toBe('unknown')
  })
  it('summarises per series (incl. clubs) with calendar tracks; unknown everywhere without AC', async () => {
    const cars = allCareerCars()
    const st = { ...emptyCareer(), seasons: [fixtureSeason([fixtureRound('FIXTURE-r1', 0, { done: false }), fixtureRound('FIXTURE-r2', 1, { done: false })], { series: 'hothatch' })] } as never
    const none = careerDependencies(st, cars, null)
    expect(none.series.length).toBeGreaterThan(5)
    expect(none.series.every((s) => s.status === 'unknown')).toBe(true)
    const ac = fixtureAc()
    const scan = await scanAcContent(ac)
    const hh = careerDependencies(st, cars, scan, ['hothatch' as never]).series[0]
    expect(hh.tracks.map((t) => t.status)).toEqual(['installed', 'not_found'])
    expect(hh.status).toBe('not_found')
    expect(hh.missing).toBeGreaterThan(0)
  })
})
