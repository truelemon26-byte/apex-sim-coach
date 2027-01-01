// v1.5.44 complete circuits only (Smokey: "make sure unless timed or rally stages only complete circuits are used for races").
// Races (career rounds, Clubman sprints, Clubman Cup, sprint / best-of-3 / small-grid rival challenges) only use complete
// circuits; rally stages and timed events (hotlap duels, stage time-offs) keep point-to-point roads and hillclimbs.
import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import laptop from './fixtures/laptop-ac-tracks.json'
import { parseTrackLength } from '../src/shared/tracklib/length'
import { trackKey, type TrackEntry } from '../src/shared/tracklib/library'
import { scanAcTracks } from '../src/main/tracks/scanner'
import {
  STOCK_TRACKS, SERIES, TRYOUT, acceptCup, buildPool, buyCar, buyGarage, careerCarById, chooseCupCar, allCareerCars, classRule, completeCircuitOnly, emptyCareer,
  enterRound, ensureRoster, generateChallenges, isCompleteCircuit, isTimedChallenge, newSeason, poolForSeries, repairLockedRounds, repickUnsuitableChallenges,
  replaceTrackInCalendar, setGridSize, settleRound, startCareer, suitableForSeries, swapRoundTrack, tx,
  type CareerState, type PoolTrack, type RivalChallenge, type SeriesId
} from '../src/shared/career'

const mk = (key: string, type: PoolTrack['type'], o: Partial<PoolTrack> = {}): PoolTrack =>
  ({ key: 'ac:' + key, sim: 'ac', name: key, type, country: 'GB', lengthM: 4000, origin: 'mod', folder: key, ai: true, ...o })
const MAGIONE = STOCK_TRACKS.find((t) => t.folder === 'magione')!
const BRANDS = STOCK_TRACKS.find((t) => t.key === 'ac:brands_hatch/indy')!
const HILL = STOCK_TRACKS.find((t) => t.folder === 'trento-bondone')!
const TOURIST = STOCK_TRACKS.find((t) => t.layout === 'touristenfahrten')!
const HL_DRIFT = STOCK_TRACKS.find((t) => t.layout === 'layout_drift')!
const TAMWORTH = mk('tamworth_uk_streets', 'street', { name: 'Tamworth UK Streets Full', folder: 'Tamworth_Uk_Streets', lengthM: 1800, tags: ['circuit', 'drift', 'ctoretto'] })
const P2P_RUN = mk('mod_mountain_sprint', 'street', { name: 'Mountain Sprint', run: 'point-to-point', lengthM: 6000 })
const A2B_ROAD = mk('s2s_bourne_to_old_0f282c23', 'street', { name: 'Bourne to Old Somerby', tags: ['drift', 'touge', 'A2B', 'street', 'street2sim'], lengthM: 36303 })
const PARIS = mk('horizon_life_paris_idf_1_0/peripherique', 'street', { name: 'Paris Peripherique | Horizon Life 1.0', folder: 'horizon_life_paris_idf_1.0', layout: 'peripherique', tags: ['Horizon Life', 'Paris IDF'] })
const RALLY = mk('mod_rally_wales', 'rally', { name: 'Wales Rally Stage', lengthM: 9000 })
const NOT_COMPLETE = [HILL, TOURIST, HL_DRIFT, P2P_RUN, A2B_ROAD, PARIS, RALLY]
const COMPLETE = [MAGIONE, BRANDS, TAMWORTH]

describe('isCompleteCircuit', () => {
  it('keeps GP, club, oval, kart, closed street circuits and closed road loops', () => {
    for (const t of [
      MAGIONE, BRANDS, TAMWORTH, ...STOCK_TRACKS.filter((s) => s.sim === 'ac' && (s.type === 'gp' || s.type === 'club')),
      { name: 'Adelaide Street Circuit', folder: 'adelaide_modern', type: 'street' }, { name: 'Long Beach', folder: 'long_beach', type: 'street' },
      { name: 'Rockingham Oval', folder: 'rockingham', tags: ['oval', 'circuit'], run: 'counter-clockwise' }, { name: 'Speedland 1', folder: 'speedland1', type: 'kart' },
      { name: 'Nordschleife - Endurance', folder: 'ks_nordschleife', layout: 'endurance', tags: ['original', 'circuit'], run: 'clockwise' },
      { name: 'Isle of Man', folder: 'isle_of_man' }, { name: 'west yorkshire loop', folder: 'west yorkshire loop', tags: ['#freeroam', 'circuit'], description: 'A loop of backroads in west yorkshire' },
      { name: 'High Force - Hotel', folder: 'highforce', layout: 'high_force', tags: ['circuit', 'original'], description: 'Real road circuit in Teesdale and Weardale, northern England' },
      { name: 'Barcelona - GP', folder: 'ks_barcelona', layout: 'layout_gp', tags: ['circuit', 'original', 'drift', 'Spain'] }
    ]) expect(isCompleteCircuit(t), t.name).toEqual({ complete: true, reason: '' })
  })
  it('rejects point-to-point, hillclimb, tourist / BTG, open-world / traffic / highway maps, rally stages, drag, drift pads and skidpads', () => {
    const cases: [object, RegExp][] = [
      [{ name: 'Mountain Sprint', run: 'point-to-point' }, /point to point/], [{ name: 'X', run: 'A-B' }, /point to point/], [{ name: 'X', run: 'one-way' }, /point to point/],
      [{ name: 'Bourne', tags: ['A2B', 'street'] }, /a2b/], [HILL, /hillclimb/], [{ name: 'Trento-Bondone', folder: 'trento-bondone', tags: ['A2B', 'Hillclimb'] }, /bondone/],
      [TOURIST, /tourist/], [{ name: 'Nordschleife BTG', folder: 'ks_nordschleife', layout: 'btg' }, /btg/], [{ name: 'Nordschleife Bridge to Gantry' }, /bridge to gantry/],
      [PARIS, /Paris/], [{ name: 'Horizon Life | Hautes Alpes v1.0', tags: ['Traffic', 'Horizon Life'] }, /horizon life/], [{ name: 'Shutoko Revival Project', folder: 'shuto_revival_project_beta' }, /shutoko/],
      [{ name: 'LA Canyons', folder: 'la_canyons' }, /la canyons/], [{ name: 'Pacific Coast Highway' }, /pacific coast|highway/], [{ name: 'Freeroam Island' }, /free ?roam/],
      [RALLY, /rally stage/], [{ name: 'Drag 400m', folder: 'ks_drag', layout: 'drag400', tags: ['drag'] }, /drag/], [HL_DRIFT, /drift/], [{ name: 'Drift', folder: 'drift' }, /drift/],
      [{ name: 'Skidpad', folder: 'skidpad' }, /skid/], [{ name: 'Gymkhana Test Pad' }, /gymkhana|test pad/]
    ]
    for (const [t, re] of cases) { const v = isCompleteCircuit(t); expect(v.complete, JSON.stringify(t)).toBe(false); expect(v.reason, JSON.stringify(t)).toMatch(re) }
  })
  it("Smokey's installed AC layouts (laptop fixture): exactly these 16 are not complete circuits; the other 50 are", () => {
    const drop = laptop.tracks.filter((t) => !isCompleteCircuit({ folder: t.folder, layout: t.layout ?? undefined, name: t.name, tags: t.tags, description: t.description ?? undefined }).complete)
      .map((t) => t.folder + (t.layout ? '/' + t.layout : '')).sort()
    expect(drop).toEqual([
      'dm_beehive_blast_f0122a81', 'drift', 'ks_drag/drag1000', 'ks_drag/drag200', 'ks_drag/drag2000', 'ks_drag/drag400', 'ks_drag/drag500', 'ks_highlands/layout_drift',
      'ks_nordschleife/touristenfahrten', 'redhall_2', 'redhall_2_fixed', 's2s_a19_north_tyneside_a98e20e1', 's2s_bourne_to_old_0f282c23', 's2s_flookburgh_to_f21a00ca',
      's2s_howdon_road_north_3d406fd3', 'trento-bondone'
    ])
    expect(laptop.tracks.length - drop.length).toBe(50)
  })
  it('the sponsor try-out track (Magione) is a complete circuit', () => {
    expect(isCompleteCircuit(TRYOUT.track).complete).toBe(true)
  })
  it('completeCircuitOnly filters a list', () => {
    expect(completeCircuitOnly([...COMPLETE, ...NOT_COMPLETE]).map((t) => t.key)).toEqual(COMPLETE.map((t) => t.key))
  })
})

describe('scanner keeps the ui_track.json run field through the pool', () => {
  it('a point-to-point layout is read, pooled and kept out of races but allowed for timed events', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'apex-1544-'))
    try {
      for (const [id, run] of [['zz_p2p_sprint', 'point-to-point'], ['zz_loop', 'clockwise']]) {
        mkdirSync(join(dir, id, 'ui'), { recursive: true }); mkdirSync(join(dir, id, 'ai'), { recursive: true })
        writeFileSync(join(dir, id, 'ui', 'ui_track.json'), JSON.stringify({ name: 'FIXTURE ' + id, run, length: '4200m', pitboxes: '20', country: 'United Kingdom', tags: ['circuit'] }))
        writeFileSync(join(dir, id, 'ai', 'fast_lane.ai'), 'FIXTURE')
      }
      const entries = await scanAcTracks(dir)
      expect(entries.find((e) => e.folder === 'zz_p2p_sprint')!.run).toBe('point-to-point')
      const pool = buildPool(entries)
      const p2p = pool.find((t) => t.folder === 'zz_p2p_sprint')!, loop = pool.find((t) => t.folder === 'zz_loop')!
      expect(p2p.run).toBe('point-to-point'); expect(loop.run).toBe('clockwise')
      expect(classRule(p2p, 'clubman').ok).toBe(false)
      expect(classRule(p2p, 'clubman', { timed: true }).ok).toBe(true)
      expect(classRule(loop, 'clubman').ok).toBe(true)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
  it('stock entries take the scanned run field too', () => {
    const e: TrackEntry = { key: trackKey('ac', 'magione'), sim: 'ac', name: 'Magione', folder: 'magione', source: 'scanned', run: 'clockwise', aiLine: 'x', aliases: [] }
    expect(buildPool([e]).find((t) => t.key === 'ac:magione')!.run).toBe('clockwise')
  })
})

describe('series pools and suitability', () => {
  const laptopEntries: TrackEntry[] = laptop.tracks.map((t) => {
    const len = parseTrackLength(t.length)
    return { key: trackKey('ac', t.folder, t.layout ?? undefined), sim: 'ac', name: t.name, folder: t.folder, layout: t.layout ?? undefined, source: t.kunos ? 'scanned' : 'mod', isMod: !t.kunos,
      lengthM: len.m, lengthSuspect: len.suspect ? len.note : undefined, country: t.country ?? undefined, tags: t.tags ?? undefined, description: t.description ?? undefined, pitboxes: parseInt(t.pitboxes, 10) || undefined, aiLine: 'ai/fast_lane.ai', aliases: [] } as TrackEntry
  })
  const pool = buildPool(laptopEntries)
  it('no race series pool (every non-rally series, every region) holds a non-complete circuit', () => {
    for (const s of SERIES.filter((x) => x.id !== 'rally' && x.id !== 'offroad' && x.id !== 'pickup' && x.id !== 'suv')) for (const region of [undefined, 'british', 'european', 'international'] as const) {
      const bad = poolForSeries(s, pool, ['ac'], region).tracks.filter((t) => !isCompleteCircuit(t).complete)
      expect(bad.map((t) => t.name), s.id + ' ' + region).toEqual([])
    }
  })
  it('the rally series keeps its stage roads: Trento-Bondone, Touristenfahrten, Highlands Drift and the A2B roads', () => {
    const rally = poolForSeries(SERIES.find((s) => s.id === 'rally')!, pool, ['ac']).tracks.map((t) => t.key)
    for (const k of ['ac:trento_bondone', 'ac:nordschleife/touristenfahrten', 'ac:highlands/layout_drift', 'ac:s2s_bourne_to_old_0f282c23']) expect(rally, k).toContain(k)
    const offroad = poolForSeries(SERIES.find((s) => s.id === 'offroad')!, pool, ['ac']).tracks.map((t) => t.key)
    for (const k of ['ac:trento_bondone', 'ac:nordschleife/touristenfahrten', 'ac:highlands/layout_drift', 'ac:s2s_bourne_to_old_0f282c23']) expect(offroad, k).toContain(k)
  })
  it('every Clubman series rejects each non-complete layout for a race and accepts it for a timed event', () => {
    for (const s of ['hothatch', 'vwclub', 'touring'] as SeriesId[]) for (const t of NOT_COMPLETE.filter((x) => x !== RALLY)) {
      expect(suitableForSeries(t, s).ok, s + ' ' + t.name).toBe(false)
      expect(suitableForSeries(t, s, { timed: true }).ok, s + ' ' + t.name + ' timed').toBe(true)
    }
    for (const t of COMPLETE) expect(suitableForSeries(t, 'hothatch').ok, t.name).toBe(true)
  })
})

function career(series: SeriesId, carId: string, tracks: PoolTrack[], done = 0): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = setGridSize(st, { teams: 6, clubman: 8, source: 'manual' })
  st = buyCar(tx(st, 200000, 'bonus', 'test funds'), careerCarById(carId)!)
  st = newSeason(st, { series, car: careerCarById(carId)!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-01-05T10:00:00Z', seed: 'cc-' + series })
  st = { ...st, seasons: st.seasons.map((s) => ({ ...s, rounds: s.rounds.slice(0, 8) })) }
  const car = careerCarById(carId)!
  for (let i = 0; i < done; i++) {
    const r = st.seasons[0].rounds[i]
    st = enterRound(st, r.id, car, 'pro', new Date(new Date('2027-01-05T10:00:00Z').getTime() + (i + 10) * 7 * 86400000))
    st = settleRound(st, r.id, { position: 4, cleanLaps: 4, spreadOk: false, incidents: 0, cleanRun: 4, spread: 1 }, car)
  }
  return ensureRoster(st, series, st.seasons[0].rivals.map((r) => r.name))
}
const MIX = [...COMPLETE, ...NOT_COMPLETE, mk('mod_oulton', 'club', { name: 'Oulton Park Island', lengthM: 4300 })]

describe('season generation, Clubman Cup, rival challenges and repairs', () => {
  it('a Clubman season built from a mixed pool only races complete circuits', () => {
    const st = career('hothatch', 'hh-abarth500', MIX)
    expect(st.seasons[0].rounds.length).toBeGreaterThan(0)
    for (const r of st.seasons[0].rounds) expect(isCompleteCircuit(r.track).complete, r.track.name).toBe(true)
    expect(new Set(st.seasons[0].rounds.map((r) => r.track.key))).toEqual(new Set([...COMPLETE, MIX.at(-1)!].map((t) => t.key)))
  })
  it('a season with only non-complete layouts cannot be created for a race series', () => {
    expect(() => career('hothatch', 'hh-abarth500', NOT_COMPLETE)).toThrow(/Clubman rules/)
  })
  it('a rally season still runs its stages on point-to-point roads and hillclimbs', () => {
    const st = career('rally', 'rally-205', [HILL, TOURIST, A2B_ROAD, RALLY, MAGIONE])
    const keys = new Set(st.seasons[0].rounds.map((r) => r.track.key))
    expect([...keys].some((k) => !isCompleteCircuit(MIX.find((t) => t.key === k)!).complete)).toBe(true)
    expect(keys.has(MAGIONE.key)).toBe(false)
  })
  it('the Clubman Cup never picks a non-complete circuit', () => {
    const st = career('hothatch', 'hh-abarth500', MIX, 3)
    const pick = chooseCupCar(st, 'hothatch', { cars: allCareerCars(), installed: [{ id: 'abarth500', skins: ['00_red', '01_white'] }] })
    if (!pick.ok) throw new Error(pick.reason)
    const cupSt = acceptCup(st, { car: pick.choice, tracks: MIX, level: 'semipro', now: '2027-02-01T10:00:00Z' })
    const cup = cupSt.cup!.seasons.at(-1)!
    expect(cup.rounds.length).toBeGreaterThan(0)
    for (const r of cup.rounds) expect(isCompleteCircuit(r.track).complete, r.track.name).toBe(true)
  })
  it('rival race challenges (sprint / best of 3 / small grid) only use complete circuits; hotlap and stage duels keep timed roads', () => {
    expect(['sprint', 'bo3', 'minigrid'].map((f) => isTimedChallenge(f as never))).toEqual([false, false, false])
    expect(['hotlap', 'stage'].map((f) => isTimedChallenge(f as never))).toEqual([true, true])
    const base = career('hothatch', 'hh-abarth500', MIX, 3)
    const ctx = (tracks: PoolTrack[]) => ({ tracks, installedCars: [{ id: 'abarth500', skins: ['a', 'b'] }], acModelFor: () => 'abarth500', seriesFor: () => 'hothatch' as SeriesId, classPool: () => ['abarth500'], suggested: 87, weathers: ['3_clear'] })
    const gen = (st: CareerState, tracks: PoolTrack[]) => { let s = st; for (let d = 1; d < 60 && !(s.challenges ?? []).length; d++) s = generateChallenges(s, { ...ctx(tracks), now: new Date(Date.UTC(2027, 3, d, 9)) }); return s }
    const withFormat = (f: RivalChallenge['format']) => ({ ...base, rivalRoster: base.rivalRoster.map((p) => ({ ...p, format: f })) })
    for (const f of ['sprint', 'bo3', 'minigrid'] as const) {
      const s = gen(withFormat(f), MIX)
      expect((s.challenges ?? []).length, f).toBeGreaterThan(0)
      for (const c of s.challenges) { expect(c.format).toBe(f); expect(isCompleteCircuit(c.track).complete, f + ' ' + c.track.name).toBe(true) }
      expect((gen(withFormat(f), [HILL, A2B_ROAD]).challenges ?? []).length, f + ' on roads only').toBe(0)
    }
    const hot = gen(withFormat('hotlap'), [HILL])
    expect(hot.challenges.length).toBeGreaterThan(0)
    expect(hot.challenges[0]).toMatchObject({ format: 'hotlap', track: { key: HILL.key } })
  })
  it('repickUnsuitableChallenges moves an open race challenge off a hillclimb but leaves a hotlap duel there', () => {
    const base = career('hothatch', 'hh-abarth500', MIX, 3)
    const ch = (id: string, format: RivalChallenge['format']): RivalChallenge => ({ id, rivalId: 'x', rivalName: 'Rival', series: 'hothatch', createdAt: '2027-02-01T00:00:00Z', expiresAt: '2027-03-01T00:00:00Z', format, track: HILL, carUid: base.cars[0].uid, carModel: 'abarth500', rivalCar: { model: 'abarth500', skin: null }, conditions: { weather: '3_clear', timeMin: 600 }, laps: 5, aiLevel: 90, aggression: 30, stake: { kind: 'reputation' }, message: 'See you at ' + HILL.name, status: 'open' } as RivalChallenge)
    const st = { ...base, challenges: [ch('a', 'sprint'), ch('b', 'hotlap'), ch('c', 'minigrid')] }
    const r = repickUnsuitableChallenges(st, MIX)
    expect(r.changed.map((c) => c.id).sort()).toEqual(['a', 'c'])
    for (const c of r.state.challenges) expect(isCompleteCircuit(c.track).complete || c.format === 'hotlap', c.id).toBe(true)
    expect(r.state.challenges.find((c) => c.id === 'b')!.track.key).toBe(HILL.key)
    expect(repickUnsuitableChallenges({ ...base, challenges: [ch('d', 'sprint')] }, [HILL]).state.challenges[0].status).toBe('void')
  })
  it('repairLockedRounds swaps upcoming and entered race rounds off non-complete circuits (old saves), and leaves rally stages alone', () => {
    let st = career('hothatch', 'hh-abarth500', MIX)
    const s = st.seasons[0]
    const rounds = s.rounds.map((r, i) => (i === 0 ? { ...r, track: HILL, status: 'entered' as const } : i === 1 ? { ...r, track: TOURIST } : i === 2 ? { ...r, track: PARIS } : r))
    st = { ...st, seasons: [{ ...s, rounds }] }
    const rep = repairLockedRounds(st, { installedTrackKeys: new Set(MIX.map((t) => t.key)), pool: MIX, now: new Date('2027-01-06') })
    expect(rep.swaps.map((x) => x.round)).toEqual([1, 2, 3])
    for (const r of rep.state.seasons[0].rounds) expect(isCompleteCircuit(r.track).complete, r.track.name).toBe(true)
    expect(rep.state.seasons[0].rounds[0].status).toBe('entered')
    const rally = career('rally', 'rally-205', [HILL, TOURIST, A2B_ROAD, RALLY])
    expect(repairLockedRounds(rally, { installedTrackKeys: new Set(MIX.map((t) => t.key)), pool: MIX }).swaps).toEqual([])
  })
  it('manual swaps: a race round cannot be moved to a non-complete circuit; a rally round can', () => {
    const st = career('hothatch', 'hh-abarth500', MIX)
    const r0 = st.seasons[0].rounds[0]
    expect(() => swapRoundTrack(st, r0.id, HILL)).toThrow(/hillclimb/)
    expect(() => replaceTrackInCalendar(st, r0.track.key, A2B_ROAD)).toThrow(/a2b/)
    const ok = MIX.find((t) => isCompleteCircuit(t).complete && t.key !== r0.track.key)!
    expect(swapRoundTrack(st, r0.id, ok).seasons[0].rounds[0].track.key).toBe(ok.key)
    const rally = career('rally', 'rally-205', [HILL, TOURIST, A2B_ROAD, RALLY])
    const rr = rally.seasons[0].rounds[0]
    const other = [HILL, TOURIST, A2B_ROAD, RALLY].find((t) => t.key !== rr.track.key)!
    expect(swapRoundTrack(rally, rr.id, other).seasons[0].rounds[0].track.key).toBe(other.key)
  })
})
