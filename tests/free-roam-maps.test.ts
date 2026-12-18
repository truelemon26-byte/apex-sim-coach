// v1.5.3 Free Roam, maps pack 2: seven Horizon Life maps (29 layouts) Liam supplied. The metadata is REAL (tests/fixtures/horizon-life-free-roam-maps.json:
// each ui_track.json, the AI-line / traffic.json / kn5-node findings read from his laptop). The folders built here are FIXTURE stand-ins that carry only
// that metadata (tiny kn5 files holding the AC_PIT_n node names the real scan found); the career and car are FIXTURE data.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import pack from './fixtures/horizon-life-free-roam-maps.json'
import {
  FREE_ROAM_REGISTRY, MAP_MILESTONE_MILES, SERIES, buildPool, buyCar, buyGarage, careerCarById, classifyLayout, emptyCareer, freeRoamMaps, freeRoamOf, groupFreeRoamMaps, mapMetres, mapMilestones,
  mapTitleFor, nextMapMilestone, planFreeRoam, planTwoRealFreeRoam, poolForSeries, recordFreeRoam, startCareer, type TwoRealStatus
} from '../src/shared/career'
import { clearMarkerMemo, exportMarkerMemo, importMarkerMemo, scanAcTracks, scanRouteMarkers } from '../src/main/tracks/scanner'
import { trackKey, type TrackEntry } from '../src/shared/tracklib/library'

const tmp = mkdtempSync(join(tmpdir(), 'apex-freeroam-pack-'))
const tracks = join(tmp, 'content', 'tracks')
afterAll(() => rmSync(tmp, { recursive: true, force: true }))
const kn5 = (path: string, nodes: string[]) => writeFileSync(path, Buffer.concat([Buffer.from('sc6969'), Buffer.alloc(4096), Buffer.from(nodes.join('\0')), Buffer.alloc(64)]))

/** Folder name → layouts, as shipped. FIXTURE trees mirror the real ones: models_<layout>.ini (or models.ini) → one stand-in kn5 per layout. */
function build() {
  for (const m of pack.maps) {
    const root = join(tracks, m.folder); mkdirSync(root, { recursive: true })
    for (const l of m.layouts) {
      const base = l.layout ? join(root, l.layout) : root
      mkdirSync(l.layout ? join(root, 'ui', l.layout) : join(root, 'ui'), { recursive: true })
      writeFileSync(join(l.layout ? join(root, 'ui', l.layout) : join(root, 'ui'), 'ui_track.json'), JSON.stringify(l.ui_track))
      if (l.trafficJson) { mkdirSync(join(base, 'data'), { recursive: true }); writeFileSync(join(base, 'data', 'traffic.json'), '{"lanes":[]}') }
      if (l.aiFolder) { mkdirSync(join(base, 'ai'), { recursive: true }); for (const f of l.aiFolder) writeFileSync(join(base, 'ai', f), 'FIXTURE') }
      const file = `FIXTURE_${l.layout ?? 'map'}.kn5`
      kn5(join(root, file), Array.from({ length: l.markers.pits }, (_, i) => `AC_PIT_${i}`))
      writeFileSync(join(root, l.layout ? `models_${l.layout}.ini` : 'models.ini'), `[MODEL_0]\nFILE=${file}\nPOSITION=0,0,0\nROTATION=0,0,0\n`)
    }
    if (m.hrlLodsLua) { mkdirSync(join(root, 'extension'), { recursive: true }); writeFileSync(join(root, 'extension', 'hrl_lods.lua'), '-- FIXTURE stand-in') }
  }
}
let entries: TrackEntry[] = []
beforeAll(async () => { clearMarkerMemo(); build(); entries = (await scanAcTracks(tracks)).filter((e) => pack.maps.some((m) => m.folder === e.folder)) })

const LAYOUTS = pack.maps.flatMap((m) => m.layouts.map((l) => ({ folder: m.folder, layout: l.layout, l })))

describe('the pack as scanned', () => {
  it('has 7 maps and 29 layouts', () => { expect(pack.maps.length).toBe(7); expect(LAYOUTS.length).toBe(29); expect(entries.length).toBe(29) })
  it('read every layout’s own metadata: name, country, spawn points, traffic route', () => {
    const paris = entries.filter((e) => e.folder === 'horizon_life_paris_idf_1.0')
    expect(paris.map((e) => e.layout).sort()).toEqual(['arc_triomphe', 'exelmans', 'la_courneuve', 'la_plaine', 'peripherique', 'tour_eiffel'])
    expect(paris.find((e) => e.layout === 'la_courneuve')).toMatchObject({ name: 'Paris La Courneuve | Horizon Life 1.0', pitboxes: 123, country: 'France', trafficRoute: true, hrlLods: true })
    expect(entries.find((e) => e.folder === 'horizon_life_florida_1.0' && e.layout === 'miami')).toMatchObject({ pitboxes: 168, country: 'usa', hrlLods: true })
    expect(entries.find((e) => e.folder === 'horizon_hautes_alpes')).toMatchObject({ pitboxes: 104, country: 'France', trafficRoute: true, hrlLods: false })
    expect(entries.filter((e) => e.folder === 'horizon_life_singapore_project_extension').length).toBe(17)
  })
  it('author lengths like 150km, 100km and 1700km are not lap lengths, yet the models are still read', () => {
    for (const f of ['horizon_hautes_alpes', 'horizon_life_florida_1.0', 'horizon_life_singapore_project_extension']) {
      for (const e of entries.filter((x) => x.folder === f)) {
        expect(e.lengthM, e.key).toBeUndefined(); expect(e.lengthSuspect, e.key).toBeTruthy(); expect(e.lengthRaw, e.key).toMatch(/km$/)
        expect(e.routeMarkers, e.key).toMatchObject({ start: false, timing: false, ab: false, hotlap: false, complete: true })
      }
    }
  })
  it('pit counts come from the layout’s own models when the author’s figure differs', () => {
    expect(entries.find((e) => e.layout === 'marina_bay_f1')!.routeMarkers!.pits).toBe(30)
    expect(entries.find((e) => e.layout === 'tour_eiffel')!.routeMarkers!.pits).toBe(59)
  })
  it('Les Adrets’ ai\\lesadret.ai is not fast_lane.ai, so AC would not load it: no AI line', () => {
    const e = entries.find((x) => x.folder === 'horizon_life_les_adret')!
    expect(e.aiLine).toBeUndefined()
    expect(e.routeMarkers).toMatchObject({ start: false, timing: false })
    expect(classifyLayout(e)).toMatchObject({ freeRoam: true, basis: 'markers' })
  })
})

describe('where each layout goes', () => {
  it('all 29 are Free Roam: none has an AI line, a start grid, timing or gates', () => {
    for (const e of entries) expect(classifyLayout(e), e.key).toMatchObject({ freeRoam: true, basis: 'markers' })
    expect(freeRoamMaps(entries).length).toBe(29)
  })
  it('only the six Paris layouts reach a series pool (v1.5.44: as rally stages only, they are not complete circuits); the other open maps stay Free Roam', () => {
    const pool = buildPool(entries)
    const paris = new Set(entries.filter((e) => e.folder === 'horizon_life_paris_idf_1.0').map((e) => e.key))
    const rest = new Set(entries.filter((e) => e.folder !== 'horizon_life_paris_idf_1.0').map((e) => e.key))
    expect([...paris].sort()).toEqual(entries.filter((e) => e.folder === 'horizon_life_paris_idf_1.0').map((e) => e.key).sort())
    expect(paris.size).toBe(6)
    expect(pool.filter((t) => rest.has(t.key)).length).toBe(0)
    expect(pool.filter((t) => paris.has(t.key)).map((t) => t.layout).sort()).toEqual(['arc_triomphe', 'exelmans', 'la_courneuve', 'la_plaine', 'peripherique', 'tour_eiffel'])
    for (const s of SERIES) {
      const hit = poolForSeries(s, pool, ['ac']).tracks.some((t) => rest.has(t.key))
      expect(hit, s.id).toBe(false)
    }
    expect(poolForSeries(SERIES.find((s) => s.id === 'hothatch')!, pool, ['ac']).tracks.filter((t) => paris.has(t.key)).length).toBe(0)
    expect(poolForSeries(SERIES.find((s) => s.id === 'rally')!, pool, ['ac']).tracks.filter((t) => paris.has(t.key)).length).toBe(6)
    expect(poolForSeries(SERIES.find((s) => s.id === 'gt3')!, pool, ['ac']).tracks.some((t) => paris.has(t.key))).toBe(false)
  })
  it('a routed sprint or circuit added beside them still goes to the series (AI line + start + timing)', async () => {
    const root = join(tracks, 'zz_fixture_routed_circuit'); mkdirSync(join(root, 'ui'), { recursive: true }); mkdirSync(join(root, 'ai'), { recursive: true })
    writeFileSync(join(root, 'ui', 'ui_track.json'), JSON.stringify({ name: 'FIXTURE Routed Circuit', length: '3100m', pitboxes: '20', country: 'Italy', tags: ['circuit'], author: 'FIXTURE' }))
    writeFileSync(join(root, 'ai', 'fast_lane.ai'), 'FIXTURE'); kn5(join(root, 'a.kn5'), ['AC_START_0', 'AC_PIT_0', 'AC_TIME_0_L', 'AC_TIME_0_R'])
    const all = await scanAcTracks(tracks)
    const routed = all.find((e) => e.folder === 'zz_fixture_routed_circuit')!
    expect(classifyLayout(routed)).toMatchObject({ freeRoam: false, basis: 'ai-line' })
    const pool = buildPool(all)
    expect(pool.map((t) => t.folder)).toContain('zz_fixture_routed_circuit')
    const rest = new Set(entries.filter((e) => e.folder !== 'horizon_life_paris_idf_1.0').map((e) => e.key)); expect(pool.some((t) => rest.has(t.key))).toBe(false)
    expect(freeRoamMaps(all).length).toBe(29)
  })
  it('groups into 7 maps with 6 + 17 + 2 + four single-layout maps, sorted by title', () => {
    const g = groupFreeRoamMaps(freeRoamMaps(entries))
    expect(g.map((x) => [x.title, x.layouts.length])).toEqual([
      ['Florida', 2], ['Guadalupe', 1], ['Hautes-Alpes', 1], ['Les Adrets de l’Estérel', 1], ['Mexico Roads', 1], ['Paris Île-de-France', 6], ['Singapore Project', 17]
    ])
    expect(g.find((x) => x.title === 'Singapore Project')!.region).toBe('International')
    expect(g.find((x) => x.title === 'Paris Île-de-France')!.region).toBe('European')
  })
})

describe('credit, licence and the Horizon Life app', () => {
  const maps = () => freeRoamMaps(entries)
  it('every map credits Horizon Life, personal use only', () => {
    for (const m of maps()) { expect(m.credit, m.key).toContain('Horizon Life'); expect(m.credit).toContain('patreon.com/Horizon_Life'); expect(m.licence).toMatch(/personal use only/) }
    expect(Object.keys(FREE_ROAM_REGISTRY).length).toBe(8)
  })
  it('a Horizon Life map that is not in the list is still credited, from its tags or author link', async () => {
    const root = join(tracks, 'horizon_life_future_map'); mkdirSync(join(root, 'ui'), { recursive: true }); kn5(join(root, 'a.kn5'), ['AC_PIT_0'])
    writeFileSync(join(root, 'ui', 'ui_track.json'), JSON.stringify({ name: 'Future | Horizon Life', length: '80km', tags: ['Horizon Life'], author: 'https://patreon.com/Horizon_Life?utm=x', country: 'Spain' }))
    mkdirSync(join(root, 'data'), { recursive: true }); writeFileSync(join(root, 'data', 'traffic.json'), '{}')
    const e = (await scanAcTracks(tracks)).find((x) => x.folder === 'horizon_life_future_map')!
    const m = freeRoamMaps([e])[0]
    expect(m.title).toBe('Future Map'); expect(m.credit).toBe('Horizon Life · https://patreon.com/Horizon_Life'); expect(mapTitleFor('horizon_life_future_map')).toBe('Future Map')
  })
  it('only Paris and Florida carry hrl_lods.lua and so use the HRL app; the rest never need it', () => {
    const by = (f: string) => maps().filter((m) => m.folder === f)
    for (const f of ['horizon_life_paris_idf_1.0', 'horizon_life_florida_1.0']) for (const m of by(f)) expect(m.needsHrlApp, m.key).toBe(true)
    for (const f of ['horizon_hautes_alpes', 'horizon_life_guadalupe', 'horizon_life_les_adret', 'horizon_life_mexico_roads', 'horizon_life_singapore_project_extension']) for (const m of by(f)) { expect(m.needsHrlApp, m.key).toBe(false); expect(m.hrlApp, m.key).toBe(false) }
  })
})

describe('traffic only where traffic.json exists', () => {
  const READY: TwoRealStatus = { installed: true, version: '2.2.1', modeInstalled: true, csp: { present: true, build: 3465 }, trackTraffic: true }
  it('every layout in the pack has a traffic route, so 2REAL is offered on all of them', () => {
    expect(entries.every((e) => e.trafficRoute)).toBe(true)
    for (const e of entries) expect(planTwoRealFreeRoam({ enabled: true, status: READY, level: 'light', maxAi: 30, timeMin: 600 }).active, e.key).toBe(true)
  })
  it('a layout whose folder has no data\\traffic.json gets a plain drive with the reason', async () => {
    const root = join(tracks, 'horizon_life_quiet'); mkdirSync(join(root, 'ui'), { recursive: true }); kn5(join(root, 'a.kn5'), ['AC_PIT_0'])
    writeFileSync(join(root, 'ui', 'ui_track.json'), JSON.stringify({ name: 'Quiet | Horizon Life', length: '40km', description: 'An open map for free roam.', tags: ['Horizon Life'], country: 'France' }))
    const e = (await scanAcTracks(tracks)).find((x) => x.folder === 'horizon_life_quiet')!
    expect(e.trafficRoute).toBe(false); expect(classifyLayout(e).freeRoam).toBe(true)
    const p = planTwoRealFreeRoam({ enabled: true, status: { ...READY, trackTraffic: !!e.trafficRoute }, level: 'medium', maxAi: 30, timeMin: 600 })
    expect(p.active).toBe(false); expect(p.headline).toMatch(/no traffic route/)
  })
})

describe('launching on the new maps (FIXTURE career)', () => {
  let st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
  st = buyCar(buyGarage(st, 'lockup'), careerCarById('hh-abarth500')!)
  st = { ...st, links: { 'hh-abarth500': { carId: 'abarth500', sim: 'ac' } as never } }
  it.each(['horizon_life_singapore_project_extension', 'horizon_life_paris_idf_1.0', 'horizon_hautes_alpes'])('%s launches a solo practice session in the pits with no AI', (folder) => {
    const m = freeRoamMaps(entries).find((x) => x.folder === folder)!
    const p = planFreeRoam(st, entries, { carUid: st.cars[0].uid, mapKey: m.key, timeMin: 12 * 60, weather: null, traffic: 'medium', timeMult: 1, driverName: 'Liam', weathers: ['3_clear'], id: 't', twoReal: { enabled: true, status: { installed: true, version: '2.2.1', modeInstalled: true, csp: { present: true, build: 3465 }, trackTraffic: true } } })
    expect(p.ok).toBe(true)
    expect(p.spec).toMatchObject({ session: 'freeroam', grid: [], track: { folder, layout: m.layout ?? null } })
    expect(p.spec!.twoReal).toBeTruthy()
  })
})

describe('per-map mileage trophies: trophies only', () => {
  const metres = (mi: number) => mi * 1609.344
  const base = (() => { let s = startCareer(emptyCareer(), '2027-01-04T10:00:00Z'); s = buyCar(buyGarage(s, 'lockup'), careerCarById('hh-abarth500')!); return s })()
  const uid = base.cars[0].uid
  const key = (f: string, l?: string) => trackKey('ac', f, l)
  it('three milestones per map, named for the map', () => {
    expect(MAP_MILESTONE_MILES).toEqual([10, 50, 150])
    expect(mapMilestones('horizon_life_paris_idf_1.0').map((m) => m.title)).toEqual(['Paris Île-de-France: 10 miles', 'Paris Île-de-France: 50 miles', 'Paris Île-de-France: 150 miles'])
    expect(new Set(mapMilestones('horizon_life_paris_idf_1.0').map((m) => m.id)).size).toBe(3)
  })
  it('miles on different layouts of one map add up; another map has its own count', () => {
    const paris = 'horizon_life_paris_idf_1.0'
    let s = recordFreeRoam(base, { metres: metres(6), mapKey: key(paris, 'la_plaine'), carUid: uid }).state
    expect(freeRoamOf(s).stats.awarded).toEqual([])
    const r = recordFreeRoam(s, { metres: metres(5), mapKey: key(paris, 'peripherique'), carUid: uid })
    expect(r.awarded.map((a) => a.id)).toEqual(['frm:horizon_life_paris_idf_1_0:10'])
    expect(r.state.trophies.at(-1)).toMatchObject({ title: 'Paris Île-de-France: 10 miles', tier: 'special' })
    expect(mapMetres(freeRoamOf(r.state).stats, paris)).toBeCloseTo(metres(11), 0)
    const other = recordFreeRoam(r.state, { metres: metres(9), mapKey: key('horizon_life_guadalupe'), carUid: uid })
    expect(other.awarded).toEqual([]) // 9 mi on Guadalupe, 20 mi overall: nothing new
    expect(nextMapMilestone(mapMetres(freeRoamOf(other.state).stats, 'horizon_life_guadalupe'), 'horizon_life_guadalupe')!.miles).toBe(10)
    const again = recordFreeRoam(other.state, { metres: metres(1), mapKey: key(paris, 'exelmans'), carUid: uid })
    expect(again.awarded).toEqual([]) // the 10-mile Paris trophy is not given twice
  })
  it('a long drive awards the overall and the map trophies together, never credits', () => {
    const r = recordFreeRoam(base, { metres: metres(160), mapKey: key('horizon_life_florida_1.0', 'miami'), carUid: uid })
    expect(r.awarded.map((a) => a.id)).toEqual(['fr-25', 'fr-100', 'frm:horizon_life_florida_1_0:10', 'frm:horizon_life_florida_1_0:50', 'frm:horizon_life_florida_1_0:150'])
    expect(r.state.credits).toBe(base.credits); expect(r.state.ledger.length).toBe(base.ledger.length)
    expect(nextMapMilestone(metres(160), 'horizon_life_florida_1.0')).toBeNull()
  })
})

describe('the scanner reads each model once', () => {
  it('a model shared by many layouts is read once, and the memo survives a save and load', async () => {
    clearMarkerMemo()
    const root = join(tmp, 'shared'); mkdirSync(root, { recursive: true })
    kn5(join(root, 'world.kn5'), ['AC_PIT_0', 'AC_PIT_1', 'AC_TIME_0_L'])
    writeFileSync(join(root, 'models_a.ini'), '[MODEL_0]\nFILE=world.kn5\n'); writeFileSync(join(root, 'models_b.ini'), '[MODEL_0]\nFILE=world.kn5\n')
    const a = await scanRouteMarkers(root, 'a', 1) // a 1-byte budget would fail an unremembered model…
    expect(a.complete).toBe(false)
    await scanRouteMarkers(root, 'a')
    const b = await scanRouteMarkers(root, 'b', 1) // …but a remembered one costs nothing
    expect(b).toMatchObject({ timing: true, pits: 2, complete: true })
    const saved = JSON.parse(JSON.stringify(exportMarkerMemo())); clearMarkerMemo(); importMarkerMemo(saved)
    expect((await scanRouteMarkers(root, 'b', 1)).complete).toBe(true)
    importMarkerMemo('nonsense'); importMarkerMemo({ x: 1 })
  })
  it('a model that has changed (new size) is read again', async () => {
    const root = join(tmp, 'changed'); mkdirSync(root, { recursive: true })
    kn5(join(root, 'a.kn5'), ['AC_PIT_0']); expect((await scanRouteMarkers(root)).timing).toBe(false)
    kn5(join(root, 'a.kn5'), ['AC_PIT_0', 'AC_TIME_0_L', 'x'.repeat(500)]); expect((await scanRouteMarkers(root)).timing).toBe(true)
  })
})
