// v1.5.3 Free Roam: which layouts are open maps and which are race routes, the series pools, the launch plan and race.ini,
// the miles-driven rules and the scanner's route-marker read. The Nevada Roads data is REAL (tests/fixtures/horizon-life-nevada.json);
// the career, cars and extra layouts around it are FIXTURE data built here.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import nevada from './fixtures/horizon-life-nevada.json'
import laptop from './fixtures/laptop-ac-tracks.json'
import {
  FREE_ROAM_REGISTRY, MILESTONES, SERIES, buildPool, buildRaceIni, buyCar, buyGarage, careerCarById, classifyLayout, emptyCareer, fmtMiles, freeRoamKeys, freeRoamMaps, freeRoamOf, nextMilestone,
  newOdo, parseIni, planFreeRoam, planTwoRealFreeRoam, poolForSeries, recordFreeRoam, startCareer, stepOdo, upgradeCar, worthMarkerScan,
  type FreeRoamOptions, type TwoRealStatus
} from '../src/shared/career'
import { parseTrackLength } from '../src/shared/tracklib/length'
import { trackKey, type TrackEntry } from '../src/shared/tracklib/library'
import { scanAcTracks, scanRouteMarkers } from '../src/main/tracks/scanner'
import { detectHrlApp } from '../src/main/ac/freeRoam'

const NONE = { start: false, timing: false, ab: false, hotlap: false, pits: 0, complete: true }
const nev = (lay: 'north_nevada' | 'south_nevada', over: Partial<TrackEntry> = {}): TrackEntry => {
  const l = nevada.layouts.find((x) => x.layout === lay)!
  const len = parseTrackLength(l.ui_track.length)
  return { key: trackKey('ac', nevada.folder, lay), sim: 'ac', name: l.ui_track.name, folder: nevada.folder, layout: lay, layoutName: lay, source: 'mod', isMod: true, author: l.ui_track.author, lengthM: len.m, lengthRaw: len.raw,
    country: l.ui_track.country, city: l.ui_track.city, description: l.ui_track.description, tags: l.ui_track.tags, pitboxes: parseInt(l.ui_track.pitboxes, 10), trafficRoute: true, hrlLods: false, routeMarkers: { ...NONE, pits: l.pitNodesInKn5 }, aliases: [], ...over } as TrackEntry
}
const NORTH = nev('north_nevada'), SOUTH = nev('south_nevada')
const laptopEntries: TrackEntry[] = laptop.tracks.map((t) => {
  const len = parseTrackLength(t.length)
  return { key: trackKey('ac', t.folder, t.layout ?? undefined), sim: 'ac', name: t.name, folder: t.folder, layout: t.layout ?? undefined, source: t.kunos ? 'scanned' : 'mod', isMod: !t.kunos, author: t.author ?? undefined, lengthM: len.m, lengthRaw: len.raw,
    lengthSuspect: len.suspect ? len.note : undefined, country: t.country ?? undefined, tags: t.tags ?? undefined, description: t.description ?? undefined, pitboxes: parseInt(String(t.pitboxes ?? ''), 10) || undefined,
    aiLine: /^dm_/.test(t.folder) ? undefined : `${t.folder}/ai/fast_lane.ai`, aliases: [] } as TrackEntry
})

describe('Nevada Roads (real data): an open map, not a race route', () => {
  it('reads as the author wrote it', () => {
    expect(NORTH.lengthM).toBe(15000); expect(NORTH.pitboxes).toBe(27); expect(SOUTH.pitboxes).toBe(87)
    expect(NORTH.name).toBe('Nevada Roads North | Horizon Life 0.0.1')
  })
  it.each([NORTH, SOUTH])('%s has no AI line, start grid, timing line or gates → free roam', (e) => {
    const v = classifyLayout(e)
    expect(v).toMatchObject({ freeRoam: true, basis: 'markers' })
    expect(v.reason).toMatch(/No AI line, no start grid, no timing line and no point-to-point gates/)
  })
  it('lists both layouts with credit, region, traffic route and no need for the Horizon Life app', () => {
    const maps = freeRoamMaps([NORTH, SOUTH])
    expect(maps.map((m) => m.layout).sort()).toEqual(['north_nevada', 'south_nevada'])
    for (const m of maps) {
      expect(m.region).toBe('International') // United States → International tier
      expect(m.trafficRoute).toBe(true)
      expect(m.needsHrlApp).toBe(false) // no extension/hrl_lods.lua in this map
      expect(m.hrlApp).toBe(true)       // but it is a known Horizon Life folder
      expect(m.credit).toContain('Horizon Life'); expect(m.credit).toContain('patreon.com/Horizon_Life')
      expect(m.licence).not.toMatch(/personal use/i)
    }
    expect(FREE_ROAM_REGISTRY[nevada.folder].addon).toBe('HRL_Lods_Protect_V2')
  })
  it('never reaches a series calendar, whatever the series', () => {
    const pool = buildPool([...laptopEntries, NORTH, SOUTH])
    expect(pool.some((t) => t.folder === nevada.folder)).toBe(false)
    for (const s of SERIES) expect(poolForSeries(s, pool, ['ac']).tracks.some((t) => t.folder === nevada.folder), s.id).toBe(false)
    // the same entries without the free-roam rule would have been tagged "street" because of the word "Roads"
    expect(freeRoamKeys([NORTH, SOUTH]).size).toBe(2)
  })
})

describe('route rules', () => {
  it('an AI line means a race route', () => expect(classifyLayout(nev('north_nevada', { aiLine: 'x/ai/fast_lane.ai' }))).toMatchObject({ freeRoam: false, basis: 'ai-line' }))
  it.each([['start grid', { start: true }], ['timing line', { timing: true }], ['point-to-point gates', { ab: true }], ['hotlap start', { hotlap: true }]])('a %s means a routed sprint or circuit', (_n, m) => {
    const e = nev('north_nevada', { routeMarkers: { ...NONE, ...m } })
    expect(classifyLayout(e)).toMatchObject({ freeRoam: false, basis: 'markers' })
  })
  it('a routed sprint on an open-map folder joins the series pools while its open layout stays Free Roam', () => {
    const sprint = nev('south_nevada', { layout: 'sprint_a', name: 'Nevada Sprint A', key: trackKey('ac', nevada.folder, 'sprint_a'), lengthM: 3100, aiLine: 'x', routeMarkers: { ...NONE, start: true, timing: true }, tags: ['circuit'] })
    const pool = buildPool([NORTH, sprint])
    expect(pool.map((t) => t.key)).toContain(sprint.key)
    expect(pool.map((t) => t.key)).not.toContain(NORTH.key)
    expect(freeRoamMaps([NORTH, sprint]).map((m) => m.layout)).toEqual(['north_nevada'])
  })
  it('without a marker scan it falls back to the author’s words plus a traffic route or a very long nominal length', () => {
    const unscanned = (o: Partial<TrackEntry>) => nev('north_nevada', { routeMarkers: undefined, ...o })
    expect(classifyLayout(unscanned({ description: 'Open world map for free roam and cruising.' }))).toMatchObject({ freeRoam: true, basis: 'words' })
    expect(classifyLayout(unscanned({ description: 'Open world map', trafficRoute: false, lengthM: 4000 })).freeRoam).toBe(false) // words alone are not enough
    expect(classifyLayout(unscanned({ description: 'A mountain road with traffic.', tags: ['road'], trafficRoute: true })).freeRoam).toBe(false) // "road"/"traffic" are not cues
    expect(classifyLayout(unscanned({ description: 'Open world map for free roam and cruising.' })).freeRoam).toBe(true) // traffic route + words, never scanned
  })
  it('an incomplete marker scan (hit its size budget) is not trusted on its own', () => {
    const e = nev('north_nevada', { routeMarkers: { ...NONE, complete: false }, description: 'A nice road.', tags: [] })
    expect(classifyLayout(e).freeRoam).toBe(false)
  })
  it('the driver can overrule either way, and Kunos layouts are never free roam', () => {
    expect(classifyLayout(NORTH, { [NORTH.key]: 'race' }).freeRoam).toBe(false)
    const mon = laptopEntries.find((e) => e.folder === 'monza')!
    expect(classifyLayout(mon).freeRoam).toBe(false)
    expect(classifyLayout(mon, { [mon.key]: 'free-roam' }).freeRoam).toBe(true)
    expect(buildPool([NORTH], {}, {}, { [NORTH.key]: 'race' }).some((t) => t.key === NORTH.key)).toBe(true)
  })
  it('none of the 66 layouts already on Liam’s PC changes: the pool is identical with and without the rule', () => {
    expect(laptopEntries.length).toBe(66)
    expect(laptopEntries.filter((e) => classifyLayout(e).freeRoam).map((e) => e.key)).toEqual([])
    expect(buildPool(laptopEntries).length).toBe(buildPool(laptopEntries, {}, {}, {}).length)
  })
  it('only open-map candidates get their (huge) models scanned', () => {
    expect(worthMarkerScan({ name: 'Nevada', tags: [], trafficRoute: true, lengthM: 15000 })).toBe(true)
    expect(worthMarkerScan({ name: 'Short Club', tags: [], lengthM: 2500 })).toBe(false)
    expect(worthMarkerScan({ name: 'Anything', hrlLods: true })).toBe(true)
    // v1.5.3 maps pack: a 9 km road with a traffic route, and authors' lengths like "1700km" (suspect, so no lengthM), are still read
    expect(worthMarkerScan({ name: 'Les Adrets', tags: [], trafficRoute: true, lengthM: 9000 })).toBe(true)
    expect(worthMarkerScan({ name: 'Singapore', tags: [], trafficRoute: true, lengthM: undefined, lengthSuspect: 'longer than any real venue' })).toBe(true)
    expect(worthMarkerScan({ name: 'Short road', tags: [], trafficRoute: true, lengthM: 3000 })).toBe(false)
    expect(worthMarkerScan({ name: 'Open world', tags: [], trafficRoute: true, aiLine: 'x' })).toBe(false)
  })
})

// ───────────────────────────── the launch plan (FIXTURE career)
const READY: TwoRealStatus = { installed: true, version: '2.2.1', modeInstalled: true, csp: { present: true, build: 3465 }, trackTraffic: true }
let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
st = buyCar(st, careerCarById('hh-abarth500')!)
st = { ...st, links: { 'hh-abarth500': { carId: 'abarth500', sim: 'ac' } as never } }
const baseOpts = () => ({ carUid: st.cars[0].uid, mapKey: NORTH.key, timeMin: 17 * 60 + 30, weather: null as string | null, traffic: 'medium' as FreeRoamOptions['traffic'], timeMult: 1 as 1 | 5 | 10, driverName: 'Liam', weathers: ['3_clear', '5_light_clouds'] as string[], id: 'fr-test', twoReal: { enabled: true, status: READY as typeof READY } })
const opts = (o: Partial<ReturnType<typeof baseOpts>> = {}) => ({ carUid: st.cars[0].uid, mapKey: NORTH.key, timeMin: 17 * 60 + 30, weather: null, traffic: 'medium' as const, timeMult: 1 as const, driverName: 'Liam', weathers: ['3_clear', '5_light_clouds'], id: 'fr-test', twoReal: { enabled: true, status: READY }, ...o })

describe('Free Roam launch plan', () => {
  it('plans a solo practice drive: your car, the open map, no grid, no clock', () => {
    const p = planFreeRoam({ ...st, gridSize: { teams: 6, drivers: 12, clubman: 12, source: 'manual', at: 'x', maxAi: 20 } }, [NORTH, SOUTH], opts())
    expect(p.ok).toBe(true)
    const spec = p.spec!
    expect(spec).toMatchObject({ session: 'freeroam', grid: [], car: { model: 'abarth500' }, track: { folder: nevada.folder, layout: 'north_nevada' }, weather: '3_clear', timeMin: 1050 })
    expect(spec.tag).toMatchObject({ kind: 'freeroam', label: 'Free Roam — Nevada Roads North | Horizon Life 0.0.1' })
    const ini = parseIni(buildRaceIni(spec))
    expect(ini.RACE).toMatchObject({ TRACK: nevada.folder, CONFIG_TRACK: 'north_nevada', MODEL: 'abarth500', CARS: '1', RACE_LAPS: '0', __CM_CUSTOM_MODE: 'traffic', PENALTIES: '0' })
    expect(ini.SESSION_0).toMatchObject({ NAME: 'Free Roam', TYPE: '1', DURATION_MINUTES: '600', SPAWN_SET: 'PIT' })
    expect(ini.CAR_1).toBeUndefined() // no AI opponents
    expect(ini.LIGHTING.TIME_MULT).toBe('1.0')
    expect(Number(ini.LIGHTING.SUN_ANGLE)).toBeGreaterThan(40) // 17:30 sun is low-ish on the 13:00 = 0° scale
    expect(ini.WEATHER.NAME).toBe('3_clear')
  })
  it('uses your upgrade stage’s AC car and the chosen weather and time speed', () => {
    let up = buyCar(buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup'), careerCarById('hh-abarth500')!)
    up = { ...up, credits: 999999, links: {} }
    up = upgradeCar(up, up.cars[0].uid, careerCarById('hh-abarth500')!)
    const p = planFreeRoam(up, [NORTH], opts({ carUid: up.cars[0].uid, weather: '5_light_clouds', timeMult: 10 }))
    expect(p.ok).toBe(true)
    expect(p.model).toMatch(/^abarth500/)
    expect(p.spec!.weather).toBe('5_light_clouds'); expect(p.spec!.timeMult).toBe(10)
    expect(parseIni(buildRaceIni(p.spec!)).LIGHTING.TIME_MULT).toBe('10.0')
    expect(p.spec!.car.model).toBe(p.model)
  })
  it('says what to do instead of failing: no car, no map, unlinked car, crash prompt', () => {
    const empty = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    expect(planFreeRoam(empty, [NORTH], opts({ carUid: 'x' })).blocker).toMatchObject({ go: 'dealer', text: expect.stringMatching(/Dealership/) })
    expect(planFreeRoam(st, laptopEntries, opts()).blocker).toMatchObject({ go: 'tracks', text: expect.stringMatching(/track packs/i) })
    expect(planFreeRoam({ ...st, pendingCrash: { roundId: 'r', kind: 'race', at: 'x', crashHint: null } }, [NORTH], opts()).ok).toBe(false)
    expect(planFreeRoam(st, [NORTH], opts({ weathers: [] })).blocker?.text).toMatch(/weather/)
  })
  it('traffic: on only with 2REAL, its mode, CSP and a traffic route; always degrades to a plain drive', () => {
    const t = (o: Parameters<typeof planTwoRealFreeRoam>[0]) => planTwoRealFreeRoam(o)
    const base = { enabled: true, status: READY, level: 'medium' as const, maxAi: 30, timeMin: 600 }
    const p = t(base)
    expect(p.active).toBe(true)
    expect(p.settings).toMatchObject({ TRAFFIC_DENSITY: 50, ENABLE_POLICE: 0, CARNAGE_MODE: 0, ENABLE_REPLAY: 0, ENABLE_CRASH_PHYSICS: 1 })
    expect(t({ ...base, maxAi: 20 }).settings!.TRAFFIC_DENSITY).toBe(40) // 20-car PC: held to 2 traffic cars per slot
    expect(t({ ...base, level: 'busy', maxAi: 5 }).settings!.TRAFFIC_DENSITY).toBe(10) // tight PC: 2 traffic cars per benchmark slot
    expect(t({ ...base, level: 'busy', maxAi: undefined }).settings!.TRAFFIC_DENSITY).toBe(20) // no benchmark yet
    for (const [name, o, re] of [
      ['off in settings', { enabled: false }, /switched off/], ['No traffic', { level: 'off' }, /No traffic/], ['not installed', { status: { ...READY, installed: false } }, /isn’t installed/],
      ['old CSP', { status: { ...READY, csp: { present: true, build: 3000 } } }, /too old/], ['no route', { status: { ...READY, trackTraffic: false } }, /no traffic route/], ['unchecked', { status: { ...READY, trackTraffic: null } }, /Couldn’t check/]
    ] as const) { const x = t({ ...base, ...o } as never); expect(x.active, name).toBe(false); expect(x.headline, name).toMatch(re) }
    const noTraffic = planFreeRoam(st, [NORTH], opts({ twoReal: { enabled: true, status: { ...READY, installed: false } } }))
    expect(noTraffic.ok).toBe(true); expect(noTraffic.spec!.twoReal).toBeUndefined()
    expect(parseIni(buildRaceIni(noTraffic.spec!)).RACE.__CM_CUSTOM_MODE).toBeUndefined()
  })
  it('night drives get traffic lights', () => expect(planTwoRealFreeRoam({ enabled: true, status: READY, level: 'light', maxAi: 6, timeMin: 23 * 60 }).settings).toMatchObject({ ENABLE_LIGHTS: 1, ENABLE_CRASH_PHYSICS: 0 }))
})

describe('miles driven: real AC frames only, never money', () => {
  const drive = (frames: [number, number][]) => frames.reduce((o, [time, speed]) => stepOdo(o, { time, speed }), newOdo())
  it('integrates speed over AC’s clock', () => expect(drive([[0, 20], [1, 20], [2, 20], [3, 20]]).metres).toBeCloseTo(60, 5))
  it('ignores pauses, jumps back, glitches and non-numbers', () => {
    expect(drive([[0, 30], [10, 30]]).metres).toBe(0)                        // a 10 s gap is a pause or a lost link
    expect(drive([[5, 30], [4, 30], [4.5, 30]]).metres).toBeCloseTo(15, 5)    // time going backwards adds nothing
    expect(drive([[0, 9999], [1, 9999]]).metres).toBeCloseTo(150, 5)          // capped at 150 m/s
    expect(drive([[0, NaN], [1, 20]]).metres).toBe(0)
    expect(drive([[0, -20], [1, -20]]).metres).toBe(0)
  })
  it('records a drive: miles, per map and car, one trophy per milestone, no credits or ledger lines', () => {
    const before = { credits: st.credits, ledger: st.ledger.length }
    const r1 = recordFreeRoam(st, { metres: 50, mapKey: NORTH.key, carUid: st.cars[0].uid })
    expect(r1.state).toBe(st) // under 100 m is ignored
    const r2 = recordFreeRoam(st, { metres: 45_000, mapKey: NORTH.key, carUid: st.cars[0].uid })
    expect(r2.awarded.map((m) => m.id)).toEqual(['fr-25', 'frm:horizon_life_nevada_roads:10']) // 28 mi on Nevada Roads: the overall and the map's 10-mile trophy
    expect(r2.state.trophies.at(-2)).toMatchObject({ title: 'Open road: 25 miles', tier: 'special' })
    expect(r2.state.trophies.at(-1)).toMatchObject({ title: 'Nevada Roads: 10 miles', tier: 'special' })
    expect(r2.state.credits).toBe(before.credits); expect(r2.state.ledger.length).toBe(before.ledger)
    const r3 = recordFreeRoam(r2.state, { metres: 1000, mapKey: SOUTH.key, carUid: st.cars[0].uid })
    expect(r3.awarded).toEqual([]) // the 25-mile trophy is not given twice
    const fr = freeRoamOf(r3.state)
    expect(fr.stats.metres).toBe(46_000); expect(fr.stats.sessions).toBe(2)
    expect(fr.stats.perMap[NORTH.key].metres).toBe(45_000); expect(fr.stats.perCar[st.cars[0].uid]).toBe(46_000)
    const big = recordFreeRoam(r3.state, { metres: 1_700_000, mapKey: NORTH.key, carUid: st.cars[0].uid })
    expect(big.awarded.map((m) => m.id)).toEqual(['fr-100', 'fr-250', 'fr-500', 'fr-1000', 'frm:horizon_life_nevada_roads:50', 'frm:horizon_life_nevada_roads:150'])
    expect(nextMilestone(freeRoamOf(big.state).stats.metres)).toBeNull()
    expect(MILESTONES.length).toBe(5)
    expect(fmtMiles(1609.344)).toBe('1.0 mi')
  })
})

// ───────────────────────────── scanner (temp folders)
const tmp = mkdtempSync(join(tmpdir(), 'apex-freeroam-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))
const kn5 = (path: string, nodes: string[]) => writeFileSync(path, Buffer.concat([Buffer.from('sc6969'), Buffer.alloc(2_000_000), Buffer.from(nodes.join('\0')), Buffer.alloc(100)]))

describe('scanner reads route markers and traffic routes', () => {
  it('finds the nodes in kn5 text, across read-chunk boundaries', async () => {
    const root = join(tmp, 'tracks', 'routed'); mkdirSync(root, { recursive: true })
    kn5(join(root, 'a.kn5'), ['AC_START_0', 'AC_PIT_0', 'AC_PIT_1', 'AC_TIME_0_L', 'AC_TIME_0_R'])
    expect(await scanRouteMarkers(root)).toMatchObject({ start: true, timing: true, ab: false, pits: 2, complete: true })
    const ab = join(tmp, 'tracks', 'p2p'); mkdirSync(ab, { recursive: true }); kn5(join(ab, 'a.kn5'), ['AC_AB_START_L', 'AC_AB_FINISH_L'])
    expect(await scanRouteMarkers(ab)).toMatchObject({ ab: true, start: false, timing: false })
    const big = join(tmp, 'tracks', 'chunky'); mkdirSync(big, { recursive: true })
    const pad = Buffer.alloc(8 * 1024 * 1024 - 5); writeFileSync(join(big, 'a.kn5'), Buffer.concat([pad, Buffer.from('AC_TIME_0_L'), Buffer.alloc(10)]))
    expect((await scanRouteMarkers(big)).timing).toBe(true)
  })
  it('a models_<layout>.ini map like Nevada Roads scans as an open map with a traffic route, and flags hrl_lods.lua', async () => {
    const tracks = join(tmp, 'content', 'tracks'); const root = join(tracks, nevada.folder)
    for (const lay of ['north_nevada', 'south_nevada']) {
      const l = nevada.layouts.find((x) => x.layout === lay)!
      mkdirSync(join(root, 'ui', lay), { recursive: true }); mkdirSync(join(root, lay, 'data'), { recursive: true }); mkdirSync(join(root, lay, 'ai'), { recursive: true })
      writeFileSync(join(root, 'ui', lay, 'ui_track.json'), JSON.stringify(l.ui_track)); writeFileSync(join(root, lay, 'data', 'traffic.json'), '{"lanes":[]}')
      writeFileSync(join(root, `models_${lay}.ini`), `[MODEL_0]\nFILE=pit_${lay.split('_')[0]}.kn5\nPOSITION=0,0,0\nROTATION=0,0,0\n[MODEL_1]\nFILE=world.kn5\n`)
      kn5(join(root, `pit_${lay.split('_')[0]}.kn5`), Array.from({ length: l.pitNodesInKn5 }, (_, i) => `AC_PIT_${i}`))
    }
    kn5(join(root, 'world.kn5'), ['grass', 'road'])
    const entries = (await scanAcTracks(tracks)).filter((e) => e.folder === nevada.folder)
    expect(entries.map((e) => e.layout).sort()).toEqual(['north_nevada', 'south_nevada'])
    for (const e of entries) {
      expect(e).toMatchObject({ trafficRoute: true, hrlLods: false, aiLine: undefined, pitboxes: e.layout === 'north_nevada' ? 27 : 87 })
      expect(e.routeMarkers).toMatchObject({ start: false, timing: false, ab: false, hotlap: false, complete: true })
      expect(classifyLayout(e).freeRoam).toBe(true)
    }
    mkdirSync(join(root, 'extension'), { recursive: true }); writeFileSync(join(root, 'extension', 'hrl_lods.lua'), '-- FIXTURE')
    expect((await scanAcTracks(tracks)).find((e) => e.layout === 'north_nevada')!.hrlLods).toBe(true)
  })
  it('detects the optional Horizon Life app, and its absence is just "not installed"', async () => {
    const ac = join(tmp, 'ac'); mkdirSync(ac, { recursive: true })
    expect(await detectHrlApp(ac)).toMatchObject({ installed: false, version: null })
    expect(await detectHrlApp(null)).toMatchObject({ installed: false })
    const app = join(ac, 'apps', 'lua', 'HRL_Lods_Protect_V2'); mkdirSync(app, { recursive: true })
    writeFileSync(join(app, 'manifest.ini'), '[ABOUT]\nNAME = HRL_Lods_Protect_V2\nVERSION = 2.2.0\n'); writeFileSync(join(app, 'HRL_Lods_Protect_V2.lua'), '-- FIXTURE')
    expect(await detectHrlApp(ac)).toMatchObject({ installed: true, version: '2.2.0' })
  })
})
