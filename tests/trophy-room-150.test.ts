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
  it('22 have a Meshy model; tr-first-race uses its reference image until a model exists', () => {
    expect(E.ACHIEVEMENT_TROPHY_MODELS.filter((m) => m.file).length).toBe(22)
    expect(E.trophyModelFor('tr-first-race')!.file).toBeNull()
  })
  it('every model file is a bundled meshopt GLB under 1.5 MB and every still exists', () => {
    const files = [...E.ACHIEVEMENT_TROPHY_MODELS.flatMap((m) => (m.file ? [m.file] : [])), ...Object.values(E.AWARD_MODELS).map((m) => m.file), ...E.COLLECTIBLES.map((c) => c.file)]
    expect(new Set(files).size).toBe(30)
    for (const f of files) { const p = join(A, 'trophies3d', f); expect(existsSync(p), f).toBe(true); expect(statSync(p).size).toBeLessThan(1.5e6) }
    const stills = [...E.ACHIEVEMENT_TROPHY_MODELS.map((m) => m.still), ...Object.values(E.AWARD_MODELS).map((m) => m.still), ...E.COLLECTIBLES.map((c) => c.still)]
    for (const s of stills) expect(existsSync(join(A, 'trophies', s)), s).toBe(true)
  })
  it('each replica names the real trophy and credits its reference photo; trademarked designs say personal use', () => {
    for (const m of E.ACHIEVEMENT_TROPHY_MODELS) { expect(m.replicaOf.length).toBeGreaterThan(5); expect(m.refAuthor).toBeTruthy(); expect(m.refAuthor).not.toMatch(/[<>]/); expect(m.refLicence).toMatch(/CC|Public domain|PD/i) }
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
    expect(a[0]!.region).toBe('british'); expect(a[0]!.model.key).toBe('region-british'); expect(a[0]!.count).toBe(1)
    expect(a[0]!.at).toBe('2027-02-12T15:00:00Z')
  })
  it('P2 in the standings, an unfinished season or a FIXTURE-only season earns nothing', () => {
    expect(E.regionalAwards(settle(career(), [res(1)], { done: true, finalPosition: 2 }))).toEqual([])
    expect(E.regionalAwards(settle(career(), [res(1)], { done: false, finalPosition: 1 }))).toEqual([])
    expect(E.regionalAwards(settle(career(), [res(1, true), res(1, true)], { done: true, finalPosition: 1 }))).toEqual([])
  })
  it('European and International titles use their own trophies', () => {
    expect(E.regionModel('european').key).toBe('region-european')
    expect(E.regionModel('international').key).toBe('region-international')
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
  it('club 6–8, national 8–10, international/top 10–12 rounds', () => {
    for (const lv of ['casual', 'semipro', 'pro'] as const) {
      for (const t of [1, 2] as const) { const n = E.roundsFor('hothatch', t, lv); expect(n).toBeGreaterThanOrEqual(6); expect(n).toBeLessThanOrEqual(8) }
      const n3 = E.roundsFor('gt4', 3, lv); expect(n3).toBeGreaterThanOrEqual(8); expect(n3).toBeLessThanOrEqual(10)
      const n4 = E.roundsFor('gt3', 4, lv); expect(n4).toBeGreaterThanOrEqual(10); expect(n4).toBeLessThanOrEqual(12)
    }
  })
  it('rally seasons are fewer stage events; endurance runs two fewer rounds', () => {
    for (const lv of ['casual', 'semipro', 'pro'] as const) for (const t of [1, 2, 3, 4] as const) {
      const r = E.roundsFor('rally', t, lv); expect(r).toBeGreaterThanOrEqual(5); expect(r).toBeLessThanOrEqual(8)
      expect(E.roundsFor('endurance', t, lv)).toBe(Math.max(6, E.roundsFor('gt3', t, lv) - 2))
    }
    expect(E.seasonLengthNote('rally', 1, 'casual', 1)).toMatch(/5 rally events \(each a set of stages\) · about 5 weeks at 1 race weekend a week/)
  })
  it('newSeason uses the new length; seasons already in a save keep their rounds', () => {
    expect(career('hothatch', 'pro', 1).seasons[0]!.rounds.length).toBe(8)
    expect(career('hothatch', 'casual', 1).seasons[0]!.rounds.length).toBe(6)
    // a pre-v1.5 save: a semi-pro Clubman season created with 8 rounds (the old 6/8/10 rule) stays 8 rounds after loading
    const cur = career('hothatch', 'semipro', 1)
    const s0 = cur.seasons[0]!
    const rounds = [...s0.rounds, ...s0.rounds].slice(0, 8).map((r, i) => ({ ...r, id: `old${i}`, index: i + 1 }))
    const legacy = { ...cur, seasons: [{ ...s0, rounds }] }
    const back = E.migrateCareer(JSON.parse(JSON.stringify(legacy)))
    expect(back.seasons[0]!.rounds.length).toBe(8)
    expect(E.roundsFor('hothatch', 1, 'semipro')).toBe(7)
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
  it('all gloves appear, including both driver-model pairs; locked ones carry a reason', () => {
    const rows = E.attireShopRows(st, 'gloves')
    expect(rows.map((r) => r.id)).toEqual(E.RACEWEAR.filter((w) => w.slot === 'gloves').map((w) => w.id))
    expect(rows.map((r) => r.id)).toEqual(expect.arrayContaining(['g-ferrari', 'g-white-suit', 'g-renault']))
    for (const r of rows.filter((x) => x.state === 'locked')) expect(r.reason).toBeTruthy()
    expect(rows.find((r) => r.id === 'g-renault')!.reason).toMatch(/Legends challenge.*Blue Renault kit/)
    expect(E.attireShopRows(st, 'gloves', () => true).find((r) => r.id === 'g-renault')!.state).toBe('buy')
  })
  it('buyWear: the Renault gloves need the Renault driver; the white-suit gloves are on sale', () => {
    const rich = { ...st, credits: 1e6 }
    expect(() => E.buyWear(rich, 'g-renault')).toThrow(/Legends challenge/)
    expect(E.buyWear(rich, 'g-renault', { driverUnlocked: (d) => d === 'renault-blue' }).wardrobe).toContain('g-renault')
    expect(E.buyWear({ ...rich, licences: [...rich.licences, 'club'] }, 'g-trueforce').avatar.gloves).toBe('g-trueforce')
    expect(rich.wardrobe).toContain('g-white-suit') // v1.5.8: the white-suit gloves are the free starter pair
  })
})
