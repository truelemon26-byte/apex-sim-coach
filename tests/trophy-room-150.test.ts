// v1.5 Trophy Room: model mapping and assets, the three award types (regional, circuit, Car of the Month),
// season lengths and the attire shop. Real data only: FIXTURE rounds and simulated sessions never win anything.
import { existsSync, statSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import * as E from '../src/shared/career'
import type { SessionLike } from '../src/shared/career'

const A = join(__dirname, '..', 'src', 'renderer', 'src', 'assets')
const T0 = '2027-01-04T10:00:00Z'
function career(series = 'hothatch', level: 'casual' | 'semipro' | 'pro' = 'semipro', tier: 1 | 2 | 3 | 4 = 1) {
  let st = E.buyGarage(E.startCareer(E.emptyCareer(), T0), 'lockup')
  st = E.buyCar(st, E.careerCarById('hh-abarth500')!)
  const tracks = E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && ['club', 'gp'].includes(t.type))
  return E.newSeason(st, { series: series as 'hothatch', car: E.careerCarById('hh-abarth500')!, carUid: st.cars[0]!.uid, tier, tracks, fallback: false, level, startDate: '2027-01-05T10:00:00Z' })
}
const res = (position: number, fixture = false): E.RoundResult => ({ position, points: 25, prize: 1000, bonuses: [], costs: 0, basis: 'ac-result', fixture })
function settle(st: E.CareerState, results: (E.RoundResult | null)[], extra: Partial<E.Season> = {}): E.CareerState {
  const s = st.seasons[st.seasons.length - 1]!
  const rounds = s.rounds.map((r, i) => (results[i] ? { ...r, status: 'done' as const, result: results[i]!, race: { at: `2027-02-${String(10 + i).padStart(2, '0')}T15:00:00Z` } as unknown as E.Round['race'] } : r))
  return { ...st, seasons: st.seasons.map((x) => (x.id === s.id ? { ...x, rounds, ...extra } : x)) }
}

describe('trophy models: every achievement trophy is mapped, every asset exists', () => {
  const trophies = E.UNLOCKS.filter((u) => u.kind === 'trophy')
  it('23 achievement trophies, one row each', () => {
    expect(trophies.length).toBe(23)
    expect(E.ACHIEVEMENT_TROPHY_MODELS.map((m) => m.id).sort()).toEqual(trophies.map((u) => u.id).sort())
  })
  it('all 23 have a Meshy model; v1.5.42: tr-first-race (Lights Out) is Liam’s bundled full-detail model, not the replica image', () => {
    expect(E.ACHIEVEMENT_TROPHY_MODELS.filter((m) => m.file).length).toBe(23)
    const lo = E.trophyModelFor('tr-first-race')!
    expect(lo.file).toBe('trophy_lights-out.glb'); expect(lo.still).toBe('trophy_lights-out.webp'); expect(lo.bundled).toBe(true)
    expect(existsSync(join(A, 'trophies', 'replica_tr-first-race.webp'))).toBe(false)
  })
  it('the cut-down trophy GLBs are not bundled; every still still exists', () => {
    const files = [...E.ACHIEVEMENT_TROPHY_MODELS.flatMap((m) => (m.file ? [m.file] : [])), ...Object.values(E.AWARD_MODELS).map((m) => m.file), ...E.COLLECTIBLES.map((c) => c.file)]
    expect(new Set(files).size).toBe(38) // v1.5.40: ten collectibles (resources/collectibles); v1.5.42: Lights Out (resources/trophies)
    for (const f of files) expect(existsSync(join(A, 'trophies3d', f)), f).toBe(false)
    const stills = [...E.ACHIEVEMENT_TROPHY_MODELS.map((m) => m.still), ...Object.values(E.AWARD_MODELS).map((m) => m.still), ...E.COLLECTIBLES.map((c) => c.still)]
    for (const s of stills) expect(existsSync(join(A, 'trophies', s)), s).toBe(true)
  })
  it('each replica names the real trophy and credits its reference photo; trademarked designs say personal use', () => {
    for (const m of E.ACHIEVEMENT_TROPHY_MODELS.filter((x) => !x.bundled)) { expect(m.replicaOf!.length).toBeGreaterThan(5); expect(m.refAuthor).toBeTruthy(); expect(m.refAuthor).not.toMatch(/[<>]/); expect(m.refLicence).toMatch(/CC|Public domain|PD/i) }
    expect(E.TROPHY_PERSONAL_USE).toMatch(/Personal use only/)
    expect(E.AWARD_MODELS['region-international'].credit).toMatch(/Disney\/Pixar/)
    for (const c of E.COLLECTIBLES) expect(c.credit).toMatch(/Personal use only/)
  })
})

describe('regional championship trophies', () => {
  it('a season won outright with real rounds earns its region’s trophy', () => {
    let st = career()
    st = settle(st, [res(1), res(2), res(1)], { done: true, finalPosition: 1, region: 'british' })
    const a = E.regionalAwards(st)
    expect(a.length).toBe(1)
    expect(a[0]!.region).toBe('british'); expect(a[0]!.model.key).toBe('region-british'); expect(a[0]!.model.file).toBe('award_british-lion.glb'); expect(a[0]!.count).toBe(1)
    const eu = E.regionalAwards(settle(career(), [res(1)], { done: true, finalPosition: 1, region: 'european' }))
    const world = E.regionalAwards(settle(career(), [res(1)], { done: true, finalPosition: 1, region: 'international' }))
    const home = E.regionalAwards(settle(career(), [res(1)], { done: true, finalPosition: 1, region: 'fareast' }))
    expect(eu[0]!.model.file).toBe('award_european-winged-victory.glb')
    expect(world[0]!.model.file).toBe('award_international-piston-cup.glb')
    expect(home[0]!.model.file).toBe('award_british-lion.glb')
    expect(a[0]!.at).toBe('2027-02-12T15:00:00Z')
  })
  it('P2 in the standings, an unfinished season or a FIXTURE-only season earns nothing', () => {
    expect(E.regionalAwards(settle(career(), [res(1)], { done: true, finalPosition: 2 }))).toEqual([])
    expect(E.regionalAwards(settle(career(), [res(1)], { done: false, finalPosition: 1 }))).toEqual([])
    expect(E.regionalAwards(settle(career(), [res(1, true), res(1, true)], { done: true, finalPosition: 1 }))).toEqual([])
  })
  it('European and International titles use their own trophies; other regions keep the regional one', () => {
    expect(E.regionModel('british').key).toBe('region-british')
    expect(E.regionModel('european').key).toBe('region-european')
    expect(E.regionModel('international').key).toBe('region-international')
    expect(E.regionModel('fareast').key).toBe('region-british')
    expect(E.regionModel('americas').key).toBe('region-british')
    expect(E.regionModel('africa').key).toBe('region-british')
    expect(E.regionModel('oceania').key).toBe('region-british')
  })
})

describe('circuit winner cups', () => {
  it('one cup per venue won for real; repeat wins counted; FIXTURE and P2 ignored', () => {
    let st = career()
    const s = st.seasons[0]!
    const k0 = s.rounds[0]!.track.key
    st = { ...st, seasons: [{ ...s, rounds: s.rounds.map((r, i) => (i === 2 ? { ...r, track: s.rounds[0]!.track } : r)) }] }
    st = settle(st, [res(1), res(2), res(1), res(1, true)])
    const a = E.circuitAwards(st)
    expect(a.length).toBe(1)
    expect(a[0]!.trackKey).toBe(k0); expect(a[0]!.count).toBe(2)
    expect(a[0]!.at).toBe('2027-02-10T15:00:00Z')
  })
})

describe('Car of the Month', () => {
  const lap = (time: number, extra: Partial<SessionLike['laps'][number]> = {}) => ({ time, valid: true, ...extra })
  const ses = (id: string, car: string, track: string, date: string, laps: SessionLike['laps'], demo = false): SessionLike => ({ id, sim: 'ac', car, track, date, laps, demo })
  const sessions: SessionLike[] = [
    ses('a', 'ks_mazda_mx5_cup', 'Brands Hatch', '2027-01-08T19:00:00Z', [lap(90.5), lap(91)]),
    ses('b', 'ks_bmw_m3_e30', 'Silverstone', '2027-01-09T19:00:00Z', [lap(120)]),
    ses('c', 'ks_mazda_mx5_cup', 'Brands Hatch', '2027-02-03T19:00:00Z', [lap(89.6)]), // −1.0 %
    ses('d', 'ks_bmw_m3_e30', 'Silverstone', '2027-02-04T19:00:00Z', [lap(117.0)]), // −2.5 % → winner
    ses('e', 'ks_bmw_m3_e30', 'Silverstone', '2027-02-05T19:00:00Z', [lap(100, { valid: false })]), // invalid lap ignored
    ses('f', 'ks_ferrari_458', 'Monza', '2027-02-06T19:00:00Z', [lap(60)]), // first visit: no prior best, can't win
    ses('g', 'ks_mazda_mx5_cup', 'Brands Hatch', '2027-02-07T19:00:00Z', [lap(50)], true), // simulated (demo) session never counts
    ses('h', 'ks_mazda_mx5_cup', 'Brands Hatch', '2027-03-02T19:00:00Z', [lap(89.0)]) // current month: provisional only
  ]
  const now = new Date('2027-03-15T12:00:00Z')
  it('finished months only; the winner beat a best set before the month by the biggest margin', () => {
    const m = E.monthlyAwards(sessions, now)
    expect(m.map((a) => a.month)).toEqual(['2027-02'])
    expect(m[0]!.detail).toBe('BMW M3 E30 at Silverstone')
    expect(m[0]!.event).toMatch(/^1:57\.000, 3\.000 s under your previous best of 2:00\.000$/)
    expect(m[0]!.name).toBe('Car of the Month — February 2027')
  })
  it('January has no award (no earlier bests); demo sessions and invalid laps are ignored', () => {
    expect(E.monthlyAwards(sessions.filter((s) => s.id !== 'd'), now)[0]!.detail).toMatch(/Mazda MX5 Cup/i)
    expect(E.monthlyAwards(sessions.filter((s) => s.date < '2027-02-01'), now)).toEqual([])
  })
  it('folder names read as names', () => {
    expect(E.trackLabel('s2s_howdon_road_north_3d406fd3')).toBe('Howdon Road North')
    expect(E.carLabel('ks_porsche_cayman_gt4_std')).toBe('Porsche Cayman GT4 Std')
    expect(E.trackLabel('Brands Hatch')).toBe('Brands Hatch')
  })
  it('the current month shows a provisional leader, not an award', () => {
    const l = E.monthLeader(sessions, now)!
    expect(l.name).toMatch(/March 2027 \(so far\)/)
    expect(E.awardSummary(career(), sessions, now).month.length).toBe(1)
  })
})

describe('achievement trophies in the room', () => {
  it('earned trophies carry date and event; unearned carry progress', () => {
    let st = settle(career(), [res(3)])
    st = { ...st, unlocked: [{ id: 'tr-first-race', at: '2027-02-10T16:00:00Z' }] }
    const rows = E.roomTrophies(st, E.careerFacts(st))
    expect(rows.length).toBe(23)
    const first = rows.find((r) => r.def.id === 'tr-first-race')!
    expect(first.earned).toBe(true); expect(first.at).toBe('2027-02-10T16:00:00Z')
    expect(first.event).toMatch(/^Season 1, round 1 at .+ \(P3\)$/)
    const title = rows.find((r) => r.def.id === 'tr-title')!
    expect(title.earned).toBe(false); expect(title.progress.need).toBeGreaterThan(0)
    expect(E.eventFor(career(), title.def, '2027-01-01T00:00:00Z')).toBe('Career milestone')
  })
})

describe('season length', () => {
  // cdcbebf: seasons doubled into day/night pairs (the second half re-runs the tracks at night)
  it('circuit seasons follow the day/night band: an even number of rounds, longer at each tier', async () => {
    const { CIRCUIT_ROUNDS } = await import('../src/shared/career/seasonLength')
    for (const lv of ['casual', 'semipro', 'pro'] as const) {
      for (const t of [1, 2, 3, 4] as const) { const n = E.roundsFor('gt3', t, lv); expect(n).toBe(CIRCUIT_ROUNDS[t][lv]); expect(n % 2).toBe(0) }
      expect(E.roundsFor('hothatch', 1, lv)).toBeLessThanOrEqual(E.roundsFor('gt4', 3, lv))
      expect(E.roundsFor('gt4', 3, lv)).toBeLessThanOrEqual(E.roundsFor('gt3', 4, lv))
    }
  })
  it('rally seasons use the rally band; endurance runs two fewer rounds', async () => {
    const { RALLY_ROUNDS } = await import('../src/shared/career/seasonLength')
    for (const lv of ['casual', 'semipro', 'pro'] as const) for (const t of [1, 2, 3, 4] as const) {
      expect(E.roundsFor('rally', t, lv)).toBe(RALLY_ROUNDS[t][lv])
      expect(E.roundsFor('endurance', t, lv)).toBe(Math.max(6, E.roundsFor('gt3', t, lv) - 2))
    }
    expect(E.seasonLengthNote('rally', 1, 'casual', 1)).toMatch(/10 rally events \(each a set of stages\) · about 10 weeks at 1 race weekend a week/)
  })
  it('newSeason uses the new length; seasons already in a save keep their rounds', () => {
    expect(career('hothatch', 'pro', 1).seasons[0]!.rounds.length).toBe(16)
    expect(career('hothatch', 'casual', 1).seasons[0]!.rounds.length).toBe(12)
    // a pre-v1.5 save: a semi-pro Clubman season created with 8 rounds (the old 6/8/10 rule) stays 8 rounds after loading
    const cur = career('hothatch', 'semipro', 1)
    const s0 = cur.seasons[0]!
    const rounds = [...s0.rounds, ...s0.rounds].slice(0, 8).map((r, i) => ({ ...r, id: `old${i}`, index: i + 1 }))
    const legacy = { ...cur, seasons: [{ ...s0, rounds }] }
    const back = E.migrateCareer(JSON.parse(JSON.stringify(legacy)))
    expect(back.seasons[0]!.rounds.length).toBe(8)
    expect(E.roundsFor('hothatch', 1, 'semipro')).toBe(14)
  })
})

describe('attire shop: every helmet and every pair of gloves is listed', () => {
  const st = career()
  it('all 11 helmets appear; locked ones say what unlocks them', () => {
    const rows = E.attireShopRows(st, 'helmet')
    expect(rows.map((r) => r.id)).toEqual(E.HELMET_LIVERIES.map((h) => h.id))
    expect(rows.length).toBe(11)
    for (const r of rows.filter((x) => x.state === 'locked')) expect(r.reason).toBeTruthy()
    expect(rows.find((r) => r.id === 'hl-pro')!.reason).toBe('Hold the Apex International Licence')
  })
  it('the shop lists every glove pair from v1.5.11', () => {
    const rows = E.attireShopRows(st, 'gloves')
    expect(rows.map((r) => r.id)).toEqual(['g-white-suit', 'g-trueforce', 'g-ferrari', 'g-renault'])
  })
  it('buyWear: Ferrari gloves need the Club licence, then they are worn', () => {
    const rich = { ...st, credits: 1e6 }
    expect(() => E.buyWear(rich, 'g-ferrari')).toThrow(/Licence/)
    expect(E.buyWear({ ...rich, licences: [...rich.licences, 'club'] }, 'g-ferrari').avatar.gloves).toBe('g-ferrari')
    expect(rich.avatar.gloves).toBe('g-white-suit')
  })
})
