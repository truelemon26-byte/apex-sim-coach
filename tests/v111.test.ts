import { describe, expect, it, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs'
import { join } from 'path'
import os from 'os'
import { ams2Library, ams2TracksDir, readAms2TrackPaks } from '../src/main/tracks/ams2'
import { scanIracingTracks, scanTracks, zipEntries } from '../src/main/tracks/scanner'
import { AMS2_LAYOUTS, classifyAms2File } from '../src/shared/tracklib/ams2'
import { isEngineFolder, purgeBadEntries } from '../src/shared/tracklib/validate'
import type { TrackEntry } from '../src/shared/tracklib/library'
import { DrivingTimeTracker, addDriving, migrateDriving } from '../src/shared/profile/driving'
import { attendanceWeeks, dailyStreak, dayKey } from '../src/shared/profile/levels'
import type { Progress, SessionSummary } from '../src/shared/types'
import { execFileSync } from 'child_process'

const tmp = mkdtempSync(join(os.tmpdir(), 'apex-v111-'))

/** Minimal stored (no compression) zip with the given entry names. */
function makeZip(path: string, names: string[]) {
  // use python for a valid zip
  execFileSync('python3', ['-c', `import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1],'w')\nfor n in sys.argv[2:]: z.writestr(n,'{}')\nz.close()`, path, ...names])
}

const ROOT_FOLDERS = ['Audio', 'GUI', 'Languages', 'Movies', 'Pakfiles', 'Pakfiles.x64', 'Render', 'Resources', 'Settings', 'Support', 'TextureOverrides', 'TOCFiles', 'UserData', 'Vehicles', 'x64']

function ams2Fixture(root: string) {
  for (const d of ROOT_FOLDERS) mkdirSync(join(root, d), { recursive: true })
  const t = join(root, 'Pakfiles', 'TRACKS')
  mkdirSync(join(t, 'livegrass'), { recursive: true })
  mkdirSync(join(t, 'Textures'), { recursive: true })
  const files = [
    'BrandsHatch_GP.bff', 'BrandsHatch_GP_Physics.bff', 'BrandsHatch_Indy.bff', 'BrandsHatch_Indy_Physics.bff',
    'WIN_BrandsHatch_GP.bff', 'SUM_BrandsHatch_GP.bff', 'BrandsHatch[Group].bff',
    'Interlagos_GP.bff', 'Interlagos_GP_Physics.bff',
    'MyModTrack.bff', 'MyModTrack_Physics.bff',          // not in the catalogue -> mod
    'OrphanLayout.bff',                                     // no physics -> ignored
    'CommonTreeTextures.bff', 'livegrassmeshes.bff'
  ]
  for (const f of files) writeFileSync(join(t, f), 'x')
}

describe('AMS2 track scanner', () => {
  const root = join(tmp, 'Automobilista 2')
  beforeAll(() => ams2Fixture(root))

  it('resolves Pakfiles/TRACKS from the install root and never lists root folders', async () => {
    const d = await ams2TracksDir(root)
    expect(d).toBe(join(root, 'Pakfiles', 'TRACKS'))
    const res = await ams2Library('ams2', [d!])
    for (const f of ROOT_FOLDERS) {
      expect(res.entries.some((e) => e.name.toUpperCase() === f.toUpperCase() || (e.folder ?? '').toUpperCase() === f.toUpperCase())).toBe(false)
    }
    // catalogue fully present
    for (const l of AMS2_LAYOUTS) expect(res.entries.some((e) => e.layout === l.file && e.source === 'list')).toBe(true)
    const gp = res.entries.find((e) => e.layout === 'brandshatch_gp')!
    expect(gp.pakFile).toMatch(/BrandsHatch_GP\.bff$/)
    expect(gp.name).toBe('Brands Hatch')
    // layouts not on disk are listed but not marked
    const absent = res.entries.find((e) => e.source === 'list' && !e.pakFile)
    expect(absent).toBeTruthy()
    const mod = res.entries.find((e) => e.layout === 'mymodtrack')!
    expect(mod.source).toBe('mod'); expect(mod.isMod).toBe(true)
    expect(res.entries.some((e) => e.layout === 'orphanlayout')).toBe(false)
  })

  it('classifies seasonal, physics and group paks', () => {
    expect(classifyAms2File('WIN_BrandsHatch_GP.bff')).toMatchObject({ layout: 'brandshatch_gp', kind: 'layout', seasonal: true })
    expect(classifyAms2File('BrandsHatch_GP_Physics.bff')).toMatchObject({ layout: 'brandshatch_gp', kind: 'physics' })
    expect(classifyAms2File('BrandsHatch[Group].bff')).toMatchObject({ kind: 'group' })
    expect(classifyAms2File('livegrassmeshes.bff')).toMatchObject({ kind: 'other' })
  })

  it('scanTracks with a manual AMS2 folder = install root gives no engine folders', async () => {
    const r = await scanTracks([{ sim: 'ams2', path: root }])
    const ams = r.entries.filter((e) => e.sim === 'ams2')
    expect(ams.length).toBeGreaterThanOrEqual(194)
    expect(ams.filter((e) => isEngineFolder(e.folder ?? e.name))).toHaveLength(0)
    const rep = r.reports.find((x) => x.sim === 'ams2')!
    expect(rep.roots).toEqual([join(root, 'Pakfiles', 'TRACKS')])
  })

  it('without an install the built-in list is still used', async () => {
    expect(await ams2TracksDir(join(tmp, 'nope'))).toBeNull()
    const res = await ams2Library('ams2', [])
    expect(res.entries).toHaveLength(AMS2_LAYOUTS.length)
    expect(res.onDisk).toBe(0)
  })
})

describe('scanner guards for other sims', () => {
  it('rF2/LMU: install root folders are not locations', async () => {
    const root = join(tmp, 'rFactor 2')
    for (const d of ['Bin64', 'Core', 'UserData', 'Installed', 'ModDev', 'Log']) mkdirSync(join(root, d), { recursive: true })
    mkdirSync(join(root, 'Installed', 'Locations', 'Spa'), { recursive: true })
    writeFileSync(join(root, 'Installed', 'Locations', 'Spa', 'Spa.mas'), 'x')
    mkdirSync(join(root, 'Installed', 'Locations', 'Support'), { recursive: true })
    writeFileSync(join(root, 'Installed', 'Locations', 'Support', 'x.mas'), 'x')
    mkdirSync(join(root, 'Installed', 'Locations', 'Empty'), { recursive: true })
    const r = await scanTracks([{ sim: 'rf2', path: root }])
    const rf2 = r.entries.filter((e) => e.sim === 'rf2' && e.source !== 'list')
    expect(rf2.map((e) => e.folder)).toEqual(['Spa'])
  })

  it('iRacing: only folders with .dat/.trk content', async () => {
    const t = join(tmp, 'iRacing', 'tracks')
    mkdirSync(join(t, 'spa', 'grandprix'), { recursive: true }); writeFileSync(join(t, 'spa', 'grandprix', 'spa.dat'), 'x')
    mkdirSync(join(t, 'screenshots'), { recursive: true })
    mkdirSync(join(t, 'junk'), { recursive: true }); writeFileSync(join(t, 'junk', 'readme.txt'), 'x')
    const list = await scanIracingTracks(t)
    expect(list.map((e) => e.folder)).toEqual(['spa'])
  })

  it('BeamNG: zips are only levels when they contain levels/<name>/', async () => {
    const a = join(tmp, 'level.zip'), b = join(tmp, 'vehicle.zip')
    makeZip(a, ['levels/mymap/info.json', 'levels/mymap/main/items.level.json'])
    makeZip(b, ['vehicles/car/car.jbeam'])
    const { zipHasLevel } = await import('../src/main/tracks/scanner')
    expect(zipHasLevel(await zipEntries(a))).toBe(true)
    expect(zipHasLevel(await zipEntries(b))).toBe(false)
  })

  it('purges cached engine-folder entries from earlier scans', () => {
    const bad = ['Audio', 'GUI', 'Languages', 'Movies', 'Pakfiles', 'Pakfiles.x64', 'Render', 'Resources', 'Settings', 'Support', 'TextureOverrides', 'TOCFiles', 'UserData', 'Vehicles', 'X64']
    const cached: TrackEntry[] = [
      ...bad.map((n) => ({ key: `ams2:${n.toLowerCase()}`, sim: 'ams2', name: n.toUpperCase(), folder: n, source: 'scanned' }) as TrackEntry),
      { key: 'ams2:unknowntrack', sim: 'ams2', name: 'Unknowntrack', folder: 'Unknowntrack', source: 'scanned' } as TrackEntry,
      { key: 'ams2:live_seen', sim: 'ams2', name: 'Live Seen', folder: 'live_seen', source: 'auto' } as TrackEntry,
      { key: 'rf2:bin64', sim: 'rf2', name: 'Bin64', folder: 'Bin64', source: 'scanned' } as TrackEntry,
      { key: 'demo:monza', sim: 'demo', name: 'Monza', source: 'list' } as TrackEntry,
      { key: 'ams2:brandshatch_gp', sim: 'ams2', name: 'Brands Hatch', layout: 'brandshatch_gp', source: 'list' } as TrackEntry
    ]
    const { entries, removed } = purgeBadEntries(cached)
    expect(removed).toHaveLength(17)
    expect(entries.map((e) => e.key)).toEqual(['ams2:live_seen', 'demo:monza', 'ams2:brandshatch_gp'])
  })
})

const emptyP = (): Progress => ({ completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] }) as unknown as Progress
const sess = (d: Date, min: number, sim = 'ams2'): SessionSummary => ({ id: d.toISOString() + sim, sim, track: 'x', car: 'y', type: 'practice', date: d.toISOString(), lapCount: 5, seatTime: min * 60, bestLap: 60, theoreticalBest: 59, consistency: 1 }) as SessionSummary

describe('driving-time attendance', () => {
  it('credits time between live frames, ignores gaps, paused and demo', () => {
    let t = 1_000_000
    const tr = new DrivingTimeTracker(() => t)
    const step = (ms: number) => { t += ms }
    expect(tr.frame({ source: 'ams2', sim: 'ams2' })).toBe(0)
    step(100); expect(tr.frame({ source: 'ams2', sim: 'ams2' })).toBeCloseTo(0.1)
    step(5000); expect(tr.frame({ source: 'ams2', sim: 'ams2' })).toBe(0) // disconnect gap
    step(100); tr.frame({ source: 'ams2', sim: 'ams2', paused: true }) // paused: not credited
    step(100); expect(tr.frame({ source: 'ams2', sim: 'ams2' })).toBeCloseTo(0.1) // resume
    step(100); expect(tr.frame({ source: 'demo', sim: 'demo' })).toBe(0)
    step(100); expect(tr.frame({ source: 'demo', sim: 'demo' })).toBe(0)
    const total = Object.values(tr.drain()).reduce((a, b) => a + b, 0)
    expect(total).toBeCloseTo(0.2)
    expect(tr.hasPending()).toBe(false)
  })

  it('uses the sim clock when both frames carry one (frozen sim clock = paused)', () => {
    let t = 0
    const tr = new DrivingTimeTracker(() => t)
    tr.frame({ source: 'iracing', sim: 'iracing', simTime: 10 })
    t += 1000; expect(tr.frame({ source: 'iracing', sim: 'iracing', simTime: 10 })).toBe(0)
    t += 1000; expect(tr.frame({ source: 'iracing', sim: 'iracing', simTime: 10.5 })).toBeCloseTo(0.5)
    t += 1000; expect(tr.frame({ source: 'iracing', sim: 'iracing', simTime: 2 })).toBe(0) // session restart
  })

  it('a day counts toward the weekly target only with enough driving minutes', () => {
    const now = new Date(2026, 11, 10, 12)
    const p = emptyP()
    p.driving = { [dayKey(new Date(2026, 11, 8))]: 25 * 60, [dayKey(new Date(2026, 11, 9))]: 5 * 60 }
    const w = attendanceWeeks([], p, 'casual', 2, now).at(-1)!
    expect(w.attended).toBe(1)
    expect(w.days.filter((d) => d.drove)).toHaveLength(2)
    expect(dailyStreak([], p, now).current).toBe(2)
  })

  it('demo sessions never count', () => {
    const now = new Date(2026, 11, 10, 12)
    const w = attendanceWeeks([sess(new Date(2026, 11, 9), 120, 'demo')], emptyP(), 'casual', 2, now).at(-1)!
    expect(w.attended).toBe(0)
    expect(dailyStreak([sess(new Date(2026, 11, 9), 120, 'demo')], emptyP(), now).current).toBe(0)
  })

  it('migration drops app-open-only days and backfills from real sessions', () => {
    const p = emptyP()
    p.logins = ['2026-12-01', '2026-12-02', '2026-12-03']
    const sessions = [sess(new Date(2026, 11, 2, 18), 30), sess(new Date(2026, 11, 3, 18), 40, 'demo')]
    const { progress, changed } = migrateDriving(p, sessions)
    expect(changed).toBe(true)
    expect(progress.logins).toBeUndefined()
    expect(progress.legacyLogins).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
    expect(progress.driving).toEqual({ '2026-12-02': 1800 })
    expect(migrateDriving(progress, sessions).changed).toBe(false)
  })

  it('addDriving merges per day', () => {
    const p = addDriving(addDriving(emptyP(), { '2026-12-09': 30 }), { '2026-12-09': 15.25 })
    expect(p.driving!['2026-12-09']).toBe(45.3)
  })
})

afterAll(() => rmSync(tmp, { recursive: true, force: true }))
