// v1.5.2 2REAL Traffic integration: plan rules, race.ini mode selector, spec wiring, and the main-process file work
// (detect / apply / backup / restore / crash recovery) against temp folders. All inputs are FIXTURE data.
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  NO_TWO_REAL, STOCK_TRACKS, TWO_REAL, TWO_REAL_CREDITS, buildRaceIni, buyCar, buyGarage, careerCarById, emptyCareer, modeSettingsIni, newSeason, parseIni, planTwoReal, sanitiseTwoRealSettings,
  specForRound, startCareer, twoRealPlanFor, type TwoRealInputs, type TwoRealStatus
} from '../src/shared/career'
import { applyTwoReal, detectTwoReal, modeSettingsPath, recoverTwoReal, restoreTwoReal } from '../src/main/ac/twoReal'

const READY: TwoRealStatus = { installed: true, version: '2.2.1', modeInstalled: true, csp: { present: true, build: 3465 }, trackTraffic: true }
const base: TwoRealInputs = { enabled: true, status: READY, kind: 'race', trackType: 'street', tier: 2, aiLevel: 85, aiCars: 9, maxAi: 20, timeMin: 14 * 60 }
const plan = (o: Partial<TwoRealInputs> = {}) => planTwoReal({ ...base, ...o, status: { ...READY, ...(o.status ?? {}) } })

describe('2REAL plan: when it stays out', () => {
  it.each([
    ['switched off in Settings', { enabled: false }, /switched off/],
    ['not installed', { status: { installed: false } as TwoRealStatus }, /isn’t installed/],
    ['mode missing', { status: { modeInstalled: false } as TwoRealStatus }, /isn’t installed/],
    ['no CSP', { status: { csp: { present: false, build: null } } as TwoRealStatus }, /Custom Shaders Patch wasn’t found/],
    ['CSP older than 3425', { status: { csp: { present: true, build: 3400 } } as TwoRealStatus }, /too old/],
    ['practice', { kind: 'practice' as const }, /traffic-free/],
    ['qualifying', { kind: 'qualifying' as const }, /traffic-free/],
    ['circuit', { trackType: 'gp' as const }, /closed race track/],
    ['club circuit', { trackType: 'club' as const }, /closed race track/],
    ['kart track', { trackType: 'kart' as const }, /closed race track/],
    ['no traffic.json', { status: { trackTraffic: false } as TwoRealStatus }, /no traffic route/],
    ['traffic route not checked', { status: { trackTraffic: null } as TwoRealStatus }, /Couldn’t check/],
    ['no spare capacity', { maxAi: 9, aiCars: 9 }, /No spare capacity/]
  ])('%s → inactive with a reason', (_n, o, re) => {
    const p = plan(o as Partial<TwoRealInputs>)
    expect(p.active).toBe(false)
    expect(p.settings).toBeNull()
    expect(p.headline).toMatch(re)
  })
  it('a PC with only the 5-AI minimum grid (6 cars) gets no traffic', () => {
    expect(plan({ maxAi: 5, aiCars: 5 }).active).toBe(false)
    expect(plan({ maxAi: 6, aiCars: 5 }).active).toBe(false)
  })
})

describe('2REAL plan: difficulty → settings', () => {
  it('street race: documented keys, in range, police/carnage/replay always off', () => {
    const p = plan()
    expect(p.active).toBe(true)
    const s = p.settings!
    expect(s.TRAFFIC_DENSITY).toBeGreaterThanOrEqual(4)
    expect(s.TRAFFIC_DENSITY).toBeLessThanOrEqual(60)
    expect([s.ENABLE_POLICE, s.CARNAGE_MODE, s.ENABLE_REPLAY]).toEqual([0, 0, 0])
    expect(s.TRAFFIC_SOUND_VOLUME).toBe(2.5)
    expect(p.applied.map((a) => a.key)).toEqual(expect.arrayContaining(['TRAFFIC_DENSITY', 'RENDER_DST', 'ENABLE_CRASH_PHYSICS', 'ENABLE_POLICE', 'CARNAGE_MODE']))
    expect(p.applied.every((a) => a.why.length > 5)).toBe(true)
  })
  it('higher tier, higher AI level and Hardcore all add traffic', () => {
    const d = (o: Partial<TwoRealInputs>) => plan({ maxAi: 30, ...o }).settings!.TRAFFIC_DENSITY
    expect(d({ tier: 1 })).toBeLessThan(d({ tier: 2 }))
    expect(d({ tier: 2 })).toBeLessThan(d({ tier: 4 }))
    expect(d({ aiLevel: 75 })).toBeLessThan(d({ aiLevel: 95 }))
    expect(d({ hardcore: true })).toBeGreaterThan(d({}))
  })
  it('a solo rally stage gets more traffic than the same race', () => {
    const race = plan({ trackType: 'rally', maxAi: 40, kind: 'race' }).settings!.TRAFFIC_DENSITY
    const stage = plan({ trackType: 'rally', maxAi: 40, kind: 'stage', aiCars: 0 }).settings!.TRAFFIC_DENSITY
    expect(stage).toBeGreaterThan(race)
  })
  it('the benchmark caps it: 2 traffic cars per spare AI slot; no benchmark caps at 20', () => {
    expect(plan({ tier: 4, aiLevel: 100, hardcore: true, maxAi: 12, aiCars: 9 }).settings!.TRAFFIC_DENSITY).toBe(6)
    expect(plan({ tier: 4, aiLevel: 100, hardcore: true, maxAi: undefined }).settings!.TRAFFIC_DENSITY).toBe(20)
    expect(plan({ tier: 4, aiLevel: 100, hardcore: true, maxAi: 80, aiCars: 0, kind: 'stage' }).settings!.TRAFFIC_DENSITY).toBe(60)
    expect(plan({ tier: 4, aiLevel: 100, hardcore: true, maxAi: 80, aiCars: 5 }).settings!.TRAFFIC_DENSITY).toBe(45)
  })
  it('tight PCs get a short view and no crash physics; roomy PCs the opposite', () => {
    const tight = plan({ maxAi: 11, aiCars: 8 }).settings!
    expect(tight.RENDER_DST).toBe(300)
    expect(tight.ENABLE_CRASH_PHYSICS).toBe(0)
    expect(plan({ maxAi: 9, aiCars: 6 }).settings!.RENDER_DST).toBe(200)
    const roomy = plan({ maxAi: 24, aiCars: 11 }).settings!
    expect(roomy.RENDER_DST).toBe(400)
    expect(roomy.ENABLE_CRASH_PHYSICS).toBe(1)
  })
  it('lights stay on at night even on a tight PC', () => {
    expect(plan({ maxAi: 11, aiCars: 8, timeMin: 14 * 60 }).settings!.ENABLE_LIGHTS).toBe(0)
    expect(plan({ maxAi: 11, aiCars: 8, timeMin: 20 * 60 }).settings!.ENABLE_LIGHTS).toBe(1)
  })
})

describe('2REAL settings file + race.ini', () => {
  it('sanitise clamps to the documented ranges', () => {
    const s = sanitiseTwoRealSettings({ TRAFFIC_DENSITY: 9999, TRAFFIC_SOUND_VOLUME: 0, RENDER_DST: 5, ENABLE_POLICE: 7, ENABLE_LIGHTS: true, ENABLE_CRASH_PHYSICS: '1', ENABLE_REPLAY: 'x', CARNAGE_MODE: 1 })!
    expect(s).toEqual({ TRAFFIC_DENSITY: 500, TRAFFIC_SOUND_VOLUME: 1, RENDER_DST: 100, ENABLE_POLICE: 0, ENABLE_LIGHTS: 1, ENABLE_CRASH_PHYSICS: 1, ENABLE_REPLAY: 0, CARNAGE_MODE: 1 })
    expect(sanitiseTwoRealSettings(null)).toBeNull()
    expect(sanitiseTwoRealSettings('x')).toBeNull()
    expect(sanitiseTwoRealSettings({ TRAFFIC_DENSITY: NaN })!.TRAFFIC_DENSITY).toBe(0)
  })
  it('the mode settings file is a [SETTINGS] section with the eight documented keys', () => {
    const ini = parseIni(modeSettingsIni(plan().settings!))
    expect(Object.keys(ini.SETTINGS).sort()).toEqual(['CARNAGE_MODE', 'ENABLE_CRASH_PHYSICS', 'ENABLE_LIGHTS', 'ENABLE_POLICE', 'ENABLE_REPLAY', 'RENDER_DST', 'TRAFFIC_DENSITY', 'TRAFFIC_SOUND_VOLUME'])
  })
  it('race.ini selects the traffic mode only when 2REAL is active for the session', () => {
    const s = season()
    const o = { driverName: 'Liam', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null }
    const on = specForRound(s.st, s.st.seasons[0], s.st.seasons[0].rounds[0], 'race', { ...o, twoReal: { enabled: true, status: READY } })
    expect(on.twoReal?.active).toBe(true)
    expect(parseIni(buildRaceIni(on.spec)).RACE.__CM_CUSTOM_MODE).toBe('traffic')
    expect(on.spec.twoReal?.settings.TRAFFIC_DENSITY).toBe(on.twoReal!.settings!.TRAFFIC_DENSITY)
    const off = specForRound(s.st, s.st.seasons[0], s.st.seasons[0].rounds[0], 'race', o)
    expect(off.twoReal).toBeUndefined()
    expect(parseIni(buildRaceIni(off.spec)).RACE.__CM_CUSTOM_MODE).toBeUndefined()
    const prac = specForRound(s.st, s.st.seasons[0], s.st.seasons[0].rounds[0], 'practice', { ...o, twoReal: { enabled: true, status: READY } })
    expect(prac.spec.twoReal).toBeUndefined()
    expect(prac.twoReal?.active).toBe(false)
  })
  it('twoRealPlanFor uses the career: try-out level, benchmark grid cap, pit boxes', () => {
    const s = season()
    const r = s.st.seasons[0].rounds[0]
    const loose = twoRealPlanFor({ ...s.st, gridSize: { teams: 6, drivers: 12, clubman: 12, source: 'manual', at: 'x', maxAi: 30 } }, s.st.seasons[0], r, 'race', { enabled: true, status: READY })
    const tight = twoRealPlanFor({ ...s.st, gridSize: { teams: 3, drivers: 6, clubman: 6, source: 'manual', at: 'x', maxAi: 13 } }, s.st.seasons[0], r, 'race', { enabled: true, status: READY })
    expect(loose.settings!.TRAFFIC_DENSITY).toBeGreaterThan(tight.settings!.TRAFFIC_DENSITY)
    const hard = twoRealPlanFor({ ...s.st, gridSize: { teams: 6, drivers: 12, clubman: 12, source: 'manual', at: 'x', maxAi: 30 }, aiProfile: { level: 98, aggression: 40 } as never }, s.st.seasons[0], r, 'race', { enabled: true, status: READY })
    expect(hard.settings!.TRAFFIC_DENSITY).toBeGreaterThan(loose.settings!.TRAFFIC_DENSITY)
  })
  it('credits name the author, the base project and the licence limits', () => {
    const t = TWO_REAL_CREDITS.join(' ')
    expect(t).toMatch(/2REAL \(4R\)/); expect(t).toMatch(/Ilja/); expect(t).toMatch(/private, non-commercial/); expect(t).toMatch(/does not bundle/)
    expect(TWO_REAL.minCspBuild).toBe(3425)
  })
})

const installed = [{ id: 'abarth500', skins: ['red_white'] }]
function season() {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(st, careerCarById('hh-abarth500')!)
  // v1.5.44: Clubman races need a complete circuit; the stock AC street layouts (Touristenfahrten, Highlands Drift) are not, so a closed street circuit is used
  const tracks = [{ key: 'ac:tamworth_uk_streets', sim: 'ac', name: 'Tamworth UK Streets', type: 'street', country: 'GB', lengthM: 1800, origin: 'mod', folder: 'Tamworth_Uk_Streets', ai: true }] as never
  st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  st = { ...st, gridSize: { teams: 6, drivers: 12, clubman: 12, source: 'manual', at: 'x', maxAi: 20 } }
  return { st }
}

// ───────────────────────── main-process file work (temp folders; FIXTURE AC tree)
const tmp: string[] = []
afterEach(() => { for (const d of tmp.splice(0)) rmSync(d, { recursive: true, force: true }) })
function fixtureAc(opts: { app?: boolean; mode?: boolean; csp?: boolean; build?: number; traffic?: string[] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'apex-2real-')); tmp.push(root)
  const ac = join(root, 'ac'), docs = join(root, 'Documents', 'Assetto Corsa'), backup = join(root, 'data', '2real-backup')
  mkdirSync(ac, { recursive: true })
  if (opts.app !== false) { mkdirSync(join(ac, 'apps', 'lua', 'TrafficTool'), { recursive: true }); writeFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua'), '-- FIXTURE'); writeFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'manifest.ini'), '[ABOUT]\nNAME=2REAL Traffic\nVERSION=2.2.1\n') }
  if (opts.mode !== false) { mkdirSync(join(ac, 'extension', 'lua', 'new-modes', 'traffic'), { recursive: true }); writeFileSync(join(ac, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'), "ac.store('newmode.2REAL.traffic.active', 1)") }
  if (opts.csp !== false) { writeFileSync(join(ac, 'dwrite.dll'), 'x'); mkdirSync(join(ac, 'extension', 'lua'), { recursive: true }) }
  mkdirSync(join(docs, 'cfg', 'extension', 'state'), { recursive: true })
  writeFileSync(join(docs, 'cfg', 'extension', 'state', 'version.ini'), `[VERSION]\nBUILD=${opts.build ?? 3465}\n`)
  for (const t of opts.traffic ?? []) { mkdirSync(join(ac, 'content', 'tracks', ...t.split('/'), 'data'), { recursive: true }); writeFileSync(join(ac, 'content', 'tracks', ...t.split('/'), 'data', 'traffic.json'), '[]') }
  return { ac, docs, backup }
}

describe('2REAL detection (main)', () => {
  it('reads install, version, mode, CSP build and the track layout’s traffic route', async () => {
    const f = fixtureAc({ traffic: ['town_fx', 'shutoko/main_layout'] })
    expect(await detectTwoReal(f.ac, f.docs, { folder: 'town_fx' })).toEqual({ installed: true, version: '2.2.1', modeInstalled: true, csp: { present: true, build: 3465 }, trackTraffic: true })
    expect((await detectTwoReal(f.ac, f.docs, { folder: 'shutoko', layout: 'main_layout' })).trackTraffic).toBe(true)
    expect((await detectTwoReal(f.ac, f.docs, { folder: 'shutoko', layout: 'overload_layout' })).trackTraffic).toBe(false)
    expect((await detectTwoReal(f.ac, f.docs, { folder: 'imola' })).trackTraffic).toBe(false)
    expect((await detectTwoReal(f.ac, f.docs)).trackTraffic).toBeNull()
  })
  it('rejects path tricks in the track name', async () => {
    const f = fixtureAc({ traffic: ['town_fx'] })
    expect((await detectTwoReal(f.ac, f.docs, { folder: '..\\..\\x' })).trackTraffic).toBeNull()
    expect((await detectTwoReal(f.ac, f.docs, { folder: 'town_fx', layout: '../../..' })).trackTraffic).toBeNull()
  })
  it('missing app / the stock CSP traffic mode / no AC folder', async () => {
    expect((await detectTwoReal(fixtureAc({ app: false }).ac, fixtureAc().docs)).installed).toBe(false)
    const f = fixtureAc(); writeFileSync(join(f.ac, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'), '-- the stock CSP traffic mode')
    expect((await detectTwoReal(f.ac, f.docs)).modeInstalled).toBe(false)
    expect(await detectTwoReal(null, 'x')).toEqual(NO_TWO_REAL)
  })
})

describe('2REAL apply / restore (main)', () => {
  const settings = () => plan().settings!
  it('backs the user’s own file up, writes the race’s, restores it afterwards', async () => {
    const f = fixtureAc(); const file = modeSettingsPath(f.docs)
    mkdirSync(join(file, '..'), { recursive: true }); writeFileSync(file, '[SETTINGS]\nTRAFFIC_DENSITY=100\n')
    await applyTwoReal(f.docs, f.backup, settings())
    expect(parseIni(readFileSync(file, 'utf8')).SETTINGS.TRAFFIC_DENSITY).toBe(String(settings().TRAFFIC_DENSITY))
    expect(readFileSync(join(f.backup, 'traffic__settings.ini.apex-backup'), 'utf8')).toBe('[SETTINGS]\nTRAFFIC_DENSITY=100\n')
    expect(await restoreTwoReal(f.docs, f.backup)).toBe(true)
    expect(readFileSync(file, 'utf8')).toBe('[SETTINGS]\nTRAFFIC_DENSITY=100\n')
    expect(existsSync(join(f.backup, 'traffic__settings.ini.apex-backup'))).toBe(false)
  })
  it('no original file → ours is removed afterwards', async () => {
    const f = fixtureAc(); const file = modeSettingsPath(f.docs)
    await applyTwoReal(f.docs, f.backup, settings()); expect(existsSync(file)).toBe(true)
    expect(await restoreTwoReal(f.docs, f.backup)).toBe(true); expect(existsSync(file)).toBe(false)
  })
  it('a second apply (crashed earlier run) never overwrites the first backup', async () => {
    const f = fixtureAc(); const file = modeSettingsPath(f.docs)
    mkdirSync(join(file, '..'), { recursive: true }); writeFileSync(file, '[SETTINGS]\nTRAFFIC_DENSITY=7\n')
    await applyTwoReal(f.docs, f.backup, settings()); await applyTwoReal(f.docs, f.backup, { ...settings(), TRAFFIC_DENSITY: 33 })
    await restoreTwoReal(f.docs, f.backup)
    expect(readFileSync(file, 'utf8')).toBe('[SETTINGS]\nTRAFFIC_DENSITY=7\n')
  })
  it('invalid settings are refused and touch nothing', async () => {
    const f = fixtureAc()
    await expect(applyTwoReal(f.docs, f.backup, null)).rejects.toThrow(/Invalid/)
    expect(existsSync(modeSettingsPath(f.docs))).toBe(false)
  })
  it('crash recovery at app start: restores when AC is closed, waits when it is running', async () => {
    const f = fixtureAc(); const file = modeSettingsPath(f.docs)
    mkdirSync(join(file, '..'), { recursive: true }); writeFileSync(file, '[SETTINGS]\nTRAFFIC_DENSITY=50\n')
    await applyTwoReal(f.docs, f.backup, settings())
    expect(await recoverTwoReal(f.docs, f.backup, async () => true)).toBe('ac-running')
    expect(parseIni(readFileSync(file, 'utf8')).SETTINGS.TRAFFIC_DENSITY).toBe(String(settings().TRAFFIC_DENSITY))
    expect(await recoverTwoReal(f.docs, f.backup, async () => false)).toBe('restored')
    expect(readFileSync(file, 'utf8')).toBe('[SETTINGS]\nTRAFFIC_DENSITY=50\n')
    expect(await recoverTwoReal(f.docs, f.backup, async () => false)).toBeNull()
  })
})
