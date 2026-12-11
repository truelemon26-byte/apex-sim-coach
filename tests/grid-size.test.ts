// v1.5.1 grid size from the try-out benchmark: teams of 2 (team leagues) vs Clubman independents,
// pit-box clamp, store/accept/override, and seasons/launches generated from it.
import { mkdtempSync, mkdirSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_GRID, MAX_DRIVERS, MIN_DRIVERS, STOCK_TRACKS, buyCar, buyGarage, careerCarById, emptyCareer, fitToPitboxes, gridFor, isClubmanLeague, newSeason,
  recommendGridSize, setGridSize, settleRound, specForRound, standings, startCareer, teamStandings, enterRound, type CareerState
} from '../src/shared/career'
import { countAcPits } from '../src/main/tracks/scanner'

const bench = (p95: number | null, o: { gpu?: number | null; hz?: number | null; vr?: boolean; cpuMax?: number; predicted?: number | null } = {}) => ({
  frames: p95 == null ? null : { p95Ms: p95 }, gpu: o.gpu === null ? null : { avg: o.gpu ?? 90 }, cpu: { avg: 30, max: o.cpuMax ?? 60 },
  budgetMs: o.hz === null ? null : 1000 / (o.hz ?? 90), refreshHz: o.hz === null ? null : o.hz ?? 90, vr: o.vr ?? true, predictedMs: o.predicted ?? null
})

describe('grid recommendation from the benchmark (heuristic)', () => {
  it('headroom ÷ per-car cost → max AI; team leagues even (teams × 2), Clubman independents = max AI + 1', () => {
    // 90 Hz VR: target 10.22 ms; p95 6.0 → headroom 4.22; per car 0.22 × 1.35 = 0.297 → 14 AI
    const g = recommendGridSize(bench(6.0))
    expect(g.perCarMs).toBeCloseTo(0.297, 3); expect(g.maxAi).toBe(14)
    expect(g.clubman).toBe(15); expect(g.drivers).toBe(14); expect(g.teams).toBe(7); expect(g.drivers % 2).toBe(0)
    expect(g.reasons.join(' ')).toMatch(/Apex estimate, not measured/)
  })
  it('uses the recommended preset’s predicted p95 when given; flat monitor costs less per car than VR', () => {
    expect(recommendGridSize(bench(6.0, { predicted: 9.0 })).maxAi!).toBeLessThan(recommendGridSize(bench(6.0)).maxAi!)
    expect(recommendGridSize(bench(6.0, { vr: false })).maxAi!).toBeGreaterThan(recommendGridSize(bench(6.0)).maxAi!)
  })
  it('CPU-limited runs (GPU < 75%) cost 1.5× per car; a CPU peak ≥ 90% is called out', () => {
    expect(recommendGridSize(bench(6.0, { gpu: 60 })).maxAi!).toBeLessThan(recommendGridSize(bench(6.0, { gpu: 95 })).maxAi!)
    expect(recommendGridSize(bench(6.0, { cpuMax: 96 })).reasons.join(' ')).toMatch(/CPU peaked at 96%/)
  })
  it('bounds: low-end minimum 5 cars (Clubman) / 6 cars (team leagues, 3 teams of 2); never over 30 cars', () => {
    const tight = recommendGridSize(bench(11.0))
    expect(tight.maxAi).toBe(MIN_DRIVERS - 1); expect(tight.clubman).toBe(5); expect(tight.drivers).toBe(6); expect(tight.teams).toBe(3)
    expect(tight.reasons.join(' ')).toMatch(/low-end minimum: 5 cars including you in Clubman, 6 cars \(3 teams of 2\) in team leagues/)
    const loose = recommendGridSize(bench(1.0, { hz: 60 }))
    expect(loose.maxAi).toBe(MAX_DRIVERS - 1); expect(loose.drivers).toBe(MAX_DRIVERS); expect(loose.clubman).toBe(MAX_DRIVERS)
  })
  it('never guesses: no frame times or no refresh rate → no recommendation (default grid shown)', () => {
    expect(recommendGridSize(bench(null)).maxAi).toBeNull()
    expect(recommendGridSize(bench(6, { hz: null })).maxAi).toBeNull()
    expect(recommendGridSize(bench(null))).toMatchObject(DEFAULT_GRID)
  })
})

describe('league structure and pit boxes', () => {
  it('Clubman = tier-1 Hot Hatch, VW Club, Touring; everything else runs teams of 2', () => {
    expect(isClubmanLeague('hothatch', 1)).toBe(true); expect(isClubmanLeague('vwclub', 1)).toBe(true); expect(isClubmanLeague('touring', 1)).toBe(true)
    expect(isClubmanLeague('hothatch', 2)).toBe(false); expect(isClubmanLeague('kart', 1)).toBe(false); expect(isClubmanLeague('gt3', 1)).toBe(false)
    const st = setGridSize(emptyCareer(), { teams: 10, clubman: 18, source: 'benchmark' })
    expect(gridFor(st, 'hothatch', 1)).toEqual({ drivers: 18, teams: null, independents: true })
    expect(gridFor(st, 'gt3', 3)).toEqual({ drivers: 20, teams: 10, independents: false })
    expect(gridFor(emptyCareer(), 'gt3', 3).drivers).toBe(12) // no grid accepted → the old 12-car field
  })
  it('pit-box clamp: one car per box; team leagues drop whole teams (stay even); unknown boxes → no clamp', () => {
    expect(fitToPitboxes(20, 15, true)).toBe(14); expect(fitToPitboxes(20, 15, false)).toBe(15)
    expect(fitToPitboxes(18, 40, false)).toBe(18); expect(fitToPitboxes(18, undefined, false)).toBe(18)
  })
  it('setGridSize validates: teams × 2 within 6–30 (3–15 teams), Clubman 5–30', () => {
    const st = setGridSize(emptyCareer(), { teams: 40, clubman: 2, source: 'manual' }, '2026-12-11T19:00:00Z')
    expect(st.gridSize).toEqual({ teams: 15, drivers: 30, clubman: 5, source: 'manual', at: '2026-12-11T19:00:00Z' })
    expect(setGridSize(emptyCareer(), { teams: 1, clubman: 5, source: 'manual' }).gridSize).toMatchObject({ teams: 3, drivers: 6, clubman: 5 })
  })
  it('countAcPits counts distinct AC_PIT_n in the layout’s kn5 models (fallback when ui_track.json has no pitboxes)', async () => {
    const root = mkdtempSync(join(tmpdir(), 'pits-'))
    writeFileSync(join(root, 'track.kn5'), Buffer.concat([Buffer.from('kn5\0\u0001'), ...Array.from({ length: 14 }, (_, i) => Buffer.from(`\0\0\u0008AC_PIT_${i}\0\0AC_START_${i}\0`)), Buffer.from('AC_PIT_3\0')]))
    expect(await countAcPits(root)).toBe(14)
    mkdirSync(join(root, 'short')); writeFileSync(join(root, 'short.kn5'), 'AC_PIT_0 AC_PIT_1 AC_PIT_2')
    writeFileSync(join(root, 'models_short.ini'), '[MODEL_0]\nFILE=short.kn5\n')
    expect(await countAcPits(root, 'short')).toBe(3)
    expect(await countAcPits(mkdtempSync(join(tmpdir(), 'nopits-')))).toBeUndefined()
  })
})

describe('seasons and launches use the accepted grid', () => {
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  function career(grid?: { teams: number; clubman: number }, car = 'hh-abarth500'): CareerState {
    let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    if (grid) st = setGridSize(st, { ...grid, source: 'benchmark' })
    return buyCar({ ...st, credits: 100000 }, careerCarById(car)!)
  }
  // team league: karts (tier 1 but not a Clubman club series)
  const kartSeason = (st: CareerState) => newSeason(st, { series: 'kart', car: careerCarById('kart-rental')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: true, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  it('Clubman season: N−1 independent rivals, no teams; unchanged 11 rivals without a grid', () => {
    const st = career({ teams: 10, clubman: 18 })
    const s = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' }).seasons[0]
    expect(s.rivals).toHaveLength(17); expect(s.teams).toBeUndefined(); expect(new Set(s.rivals.map((r) => r.name)).size).toBe(17)
    expect(s.rivals.every((r) => !r.teamId)).toBe(true)
    const d = career()
    expect(newSeason(d, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: d.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' }).seasons[0].rivals).toHaveLength(11)
  })
  it('team season: every team has exactly 2 drivers, Liam + a team-mate in his team; team table adds up', () => {
    const s = kartSeason(career({ teams: 10, clubman: 18 }, 'kart-rental')).seasons[0]
    expect(s.teams).toHaveLength(10); expect(s.rivals).toHaveLength(19)
    for (const t of s.teams!) expect(s.rivals.filter((r) => r.teamId === t.id).length + (t.id === s.playerTeam ? 1 : 0)).toBe(2)
    expect(new Set(s.teams!.map((t) => t.name)).size).toBe(10)
    const tt = teamStandings(s); expect(tt).toHaveLength(10); expect(tt.find((t) => t.mine)!.drivers[0]).toBe('You')
    expect(standings(s).find((r) => r.id === 'me')!.team).toBe(s.teams![0].name)
  })
  it('launch: grid = field clamped to the layout’s pit boxes; team-mate always on track; finishing P18 settles as P18 (not P12)', () => {
    const st = kartSeason(career({ teams: 10, clubman: 18 }, 'kart-rental'))
    const s = st.seasons[0]
    const r = { ...s.rounds[0], track: { ...s.rounds[0].track, pitboxes: 15 } }
    const { grid } = specForRound(st, s, r, 'race', { driverName: 'L', installed: [], weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null })
    expect(grid.entries).toHaveLength(13) // 14 cars (7 whole teams) incl. Liam
    const mate = s.rivals.find((x) => x.teamId === s.playerTeam)!.name
    expect(grid.entries[0].driverName).toBe(mate)
    const big = specForRound(st, s, { ...r, track: { ...r.track, pitboxes: 40 } }, 'race', { driverName: 'L', installed: [], weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null }).grid
    expect(big.entries).toHaveLength(19)
    const entered = enterRound(st, s.rounds[0].id, careerCarById('kart-rental')!, 'semipro', new Date(s.rounds[0].date))
    const done = settleRound(entered, s.rounds[0].id, { position: 18, cleanLaps: 0, spreadOk: false, incidents: 0, cleanRun: 0, spread: null }, careerCarById('kart-rental')!)
    const res = done.seasons[0].rounds[0].result!
    expect(res.position).toBe(18); expect(res.points).toBe(0); expect(res.prize).toBeGreaterThan(0); expect(Number.isFinite(res.prize)).toBe(true)
  })
})
