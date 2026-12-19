import { describe, expect, it } from 'vitest'
import {
  acceptChallenge, AI_MAX, AI_MIN, aiLevelFor, allCareerCars, bandFor, buildGrid, buyCar, buyGarage, CHALLENGE_BAND, CHALLENGE_EXPIRY_DAYS, challengeAiLevel, classPool, declineChallenge,
  eligibleChallengers, emptyCareer, ensureRoster, expireChallenges, generateChallenges, careerCarById, playerLevel, RIVAL_NAMES, rosterFor, settleChallenge, startCareer, suggestedAiLevel,
  STOCK_TRACKS, tx, verifyLedger, type CareerState, type ChallengeContext, type InstalledAcCar, type RivalProfile
} from '../src/shared/career'

const installed: InstalledAcCar[] = [
  { id: 'abarth500', skins: ['red_white', 'black', 'yellow'], cls: 'road' },
  { id: 'ks_alfa_mito_qv', skins: ['rosso', 'bianco'], cls: 'road' },
  { id: 'ks_ferrari_488_gt3', skins: ['01', '02'], cls: 'gt3' },
  { id: 'some_mod_gt3', skins: ['a'], cls: 'gt3' },
  { id: 'ks_mazda_mx5_cup', skins: ['x'], cls: 'cup' }
]
const cars = allCareerCars([])
const roster = (series: 'hothatch' | 'gt3', n = 11) => rosterFor(ensureRoster(emptyCareer(), series, RIVAL_NAMES.slice(0, n), '2027-01-01T00:00:00Z'), series)

describe('class-matched grids', () => {
  it('hot hatch pool contains only installed hot hatches (stock Kunos), never GT3/cup cars', () => {
    const pool = classPool('hothatch', cars, {}, installed)
    expect(pool).toContain('abarth500')
    expect(pool).toContain('ks_alfa_mito_qv')
    expect(pool).not.toContain('ks_ferrari_488_gt3')
    expect(pool).not.toContain('ks_mazda_mx5_cup')
  })
  it('GT3 pool loosely matches installed GT3-class cars, including mods', () => {
    const pool = classPool('gt3', cars, {}, installed)
    expect(pool).toEqual(expect.arrayContaining(['ks_ferrari_488_gt3', 'some_mod_gt3']))
    expect(pool).not.toContain('abarth500')
  })
  it('a recommended car linked to an installed folder joins its series pool', () => {
    const pool = classPool('hothatch', cars, { 'hh-mito': { sim: 'ac', carId: 'ks_mazda_mx5_cup' } as never }, installed)
    expect(pool).toContain('ks_mazda_mx5_cup')
  })
  it('grid uses only pool cars, varies skins, avoids the player skin', () => {
    const pool = classPool('hothatch', cars, {}, installed)
    const g = buildGrid({ series: 'hothatch', playerModel: 'abarth500', playerSkin: 'red_white', pool, installed, rivals: roster('hothatch'), size: 4, suggested: 87, eventId: 'e1' })
    expect(g.entries).toHaveLength(4)
    for (const e of g.entries) expect(pool).toContain(e.model)
    const abarthSkins = g.entries.filter((e) => e.model === 'abarth500').map((e) => e.skin)
    expect(abarthSkins).not.toContain('red_white')
    expect(new Set(g.entries.map((e) => `${e.model}/${e.skin}`)).size).toBe(4)
  })
  it('too few installed cars: duplicates with different skins and shows an install hint, never mixes classes', () => {
    const pool = classPool('hothatch', cars, {}, installed)
    const g = buildGrid({ series: 'hothatch', playerModel: 'abarth500', pool, installed, rivals: roster('hothatch'), size: 8, suggested: 87, eventId: 'e1' })
    expect(g.duplicated).toBe(true)
    expect(g.hint).toMatch(/Install more Hot Hatch cars/)
    expect(g.entries.every((e) => ['abarth500', 'ks_alfa_mito_qv'].includes(e.model))).toBe(true)
    expect(g.entries.filter((e) => e.duplicate).length).toBeGreaterThan(0)
  })
  it('no same-class cars: falls back to the player model, with a hint', () => {
    const g = buildGrid({ series: 'kart', playerModel: 'ks_kart', pool: [], installed, rivals: roster('hothatch'), size: 3, suggested: 84, eventId: 'e' })
    expect(g.entries.every((e) => e.model === 'ks_kart')).toBe(true)
    expect(g.hint).toMatch(/No other installed/)
  })
})

describe('variable AI', () => {
  it('distribution: ~15–20% front-runners, most midfield, some backmarkers', () => {
    const r = roster('hothatch', 11)
    const front = r.filter((p) => p.band === 'front').length, back = r.filter((p) => p.band === 'back').length, mid = r.length - front - back
    expect(front / r.length).toBeGreaterThanOrEqual(0.09)
    expect(front / r.length).toBeLessThanOrEqual(0.2)
    expect(mid).toBeGreaterThan(front + back)
    expect(back).toBeGreaterThanOrEqual(1)
    expect([bandFor(0, 20), bandFor(3, 20), bandFor(4, 20), bandFor(19, 20)]).toEqual(['front', 'front', 'mid', 'back'])
  })
  it('levels centre on the suggested AI for tier+stage, front > mid > back, within AC range', () => {
    const sug = suggestedAiLevel(2, 'stage1')
    expect(sug).toBe(87) // v1.5.5: no stage bonus (tier 2 base 87)
    const r = roster('hothatch')
    const lv = (b: string) => r.filter((p) => p.band === b).map((p) => aiLevelFor(p, sug, 'e1'))
    const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
    expect(avg(lv('front'))).toBeGreaterThan(avg(lv('mid')))
    expect(avg(lv('mid'))).toBeGreaterThan(avg(lv('back')))
    expect(Math.abs(avg(lv('mid')) - sug)).toBeLessThanOrEqual(2.5)
    for (const p of r) { const l = aiLevelFor(p, sug, 'e1'); expect(l).toBeGreaterThanOrEqual(AI_MIN); expect(l).toBeLessThanOrEqual(AI_MAX) }
  })
  it('per-event form varies but is deterministic; ratings persist', () => {
    const p = roster('hothatch')[5]
    const a = [1, 2, 3, 4, 5, 6].map((i) => aiLevelFor(p, 88, `e${i}`))
    expect(new Set(a).size).toBeGreaterThan(1)
    expect(aiLevelFor(p, 88, 'e1')).toBe(a[0])
    const st = ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, 11))
    expect(ensureRoster(st, 'hothatch', RIVAL_NAMES.slice(0, 11))).toBe(st)
  })
})

describe('challenge eligibility band', () => {
  const r: RivalProfile[] = [-8, -4, -2, 0, 1, 3, 6].map((d, i) => ({ ...roster('hothatch')[0], id: `r${i}`, name: `R${i}`, delta: d, dev: 0 }))
  it(`only rivals within ±${CHALLENGE_BAND} of Liam's level are eligible; others still race in grids`, () => {
    const el = eligibleChallengers(r, 88, 88, 'x')
    for (const p of el) expect(Math.abs(aiLevelFor(p, 88, 'x') - 88)).toBeLessThanOrEqual(CHALLENGE_BAND)
    // The field is clustered, so a normal spread stays inside the band. A level far from the field does not.
    expect(el.length).toBe(r.length)
    expect(eligibleChallengers(r, 70, 88, 'x')).toHaveLength(0)
  })
  it('challenger AI_LEVEL is clamped into the band', () => {
    for (const p of r) expect(Math.abs(challengeAiLevel(p, 85, 88, 'x') - 85)).toBeLessThanOrEqual(CHALLENGE_BAND)
  })
  it('pool moves up as Liam improves', () => {
    const near = eligibleChallengers(r, 88, 88, 'x').map((p) => p.id)
    const far = eligibleChallengers(r, 96, 88, 'x').map((p) => p.id)
    expect(near.length).toBeGreaterThan(far.length)
    expect(far).toHaveLength(0)
  })
  it('player level falls back to suggested with no real data (never invented)', () => {
    expect(playerLevel(emptyCareer(), 88)).toMatchObject({ level: 88, samples: 0 })
  })
})

// ───────── challenges
const base = (): CareerState => {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(st, careerCarById('hh-abarth500')!)
  st = ensureRoster(st, 'hothatch', RIVAL_NAMES.slice(0, 11))
  // flatten the roster so every rival sits at the suggested level (makes the band test deterministic)
  st = tx(st, 20000 - st.credits, 'prize', 'test top-up')
  st = { ...st, stats: { ...st.stats, races: 10 }, rivalRoster: st.rivalRoster.map((p) => ({ ...p, delta: 0 })) }
  return st
}
const ctx = (o: Partial<ChallengeContext> = {}): ChallengeContext => ({
  now: new Date('2027-02-01T09:00:00Z'), tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac'), installedCars: installed,
  acModelFor: () => 'abarth500', seriesFor: () => 'hothatch', classPool: (s) => classPool(s, cars, {}, installed), suggested: 87, weathers: ['3_clear', '4_mid_clear'], ...o
})
const gen = (st: CareerState, c = ctx()) => { for (let d = 1; d < 40; d++) { const s = generateChallenges(st, { ...c, now: new Date(Date.UTC(2027, 1, d, 9)) }); if (s.challenges.length > st.challenges.length) return s } return st }

describe('rival challenges', () => {
  it('none before the first real race', () => {
    const st = { ...base(), stats: { ...base().stats, races: 0 } }
    expect(gen(st).challenges).toHaveLength(0)
  })
  it('generated with an owned car, an installed AC track of the class, a class-valid rival car', () => {
    const st = gen(base())
    const c = st.challenges[0]
    expect(c).toBeDefined()
    expect(st.cars.map((x) => x.uid)).toContain(c.carUid)
    expect(c.track.sim).toBe('ac')
    expect(['abarth500', 'ks_alfa_mito_qv']).toContain(c.rivalCar.model)
    expect(c.rivalCar.model).toBe('abarth500') // same model when installed
    expect(c.message.length).toBeGreaterThan(10)
    expect(Math.abs(c.aiLevel - playerLevel(st, 87).level)).toBeLessThanOrEqual(CHALLENGE_BAND)
  })
  it('no challenge when the owned car has no installed AC version', () => {
    expect(gen(base(), ctx({ acModelFor: () => undefined })).challenges).toHaveLength(0)
    expect(gen(base(), ctx({ acModelFor: () => 'not_installed' })).challenges).toHaveLength(0)
  })
  it('no challenge without installed tracks of the class', () => {
    expect(gen(base(), ctx({ tracks: [] })).challenges).toHaveLength(0)
  })
  it('stake escrow: accept debits, win pays 2×, ledger stays consistent', () => {
    let st = gen(base())
    const c = st.challenges[0]
    st = { ...st, challenges: [{ ...c, stake: { kind: 'credits', amount: 500 } }] }
    const before = st.credits
    st = acceptChallenge(st, c.id, '2027-02-02T00:00:00Z')
    expect(st.credits).toBe(before - 500)
    st = settleChallenge(st, c.id, { won: true, detail: 'P1 in AC' })
    expect(st.credits).toBe(before + 500)
    expect(st.challenges[0].status).toBe('won')
    expect(verifyLedger(st).ok).toBe(true)
    expect(st.rivalRoster.find((p) => p.id === c.rivalId)!.h2h.won).toBe(1)
  })
  it('a FIXTURE result never pays and leaves the head-to-head alone', () => {
    let st = gen(base())
    const c = st.challenges[0]
    st = { ...st, challenges: [{ ...c, stake: { kind: 'credits', amount: 500 } }] }
    const before = st.credits
    st = settleChallenge(acceptChallenge(st, c.id, '2027-02-02T00:00:00Z'), c.id, { won: true, fixture: true, detail: 'fixture' })
    expect(st.credits).toBe(before)
    expect(st.challenges[0].status).toBe('void')
    expect(st.rivalRoster.find((p) => p.id === c.rivalId)!.h2h).toEqual({ won: 0, lost: 0 })
  })
  it('decline costs reputation; expiry lapses open ones and refunds accepted stakes', () => {
    let st = gen(base())
    const c = st.challenges[0]
    const rep = st.reputation
    expect(declineChallenge(st, c.id).reputation).toBe(rep - 1)
    const later = new Date(new Date(c.createdAt).getTime() + (CHALLENGE_EXPIRY_DAYS + 1) * 86400000)
    expect(expireChallenges(st, later).challenges[0].status).toBe('expired')
    st = { ...st, challenges: [{ ...c, stake: { kind: 'credits', amount: 300 } }] }
    const before = st.credits
    st = expireChallenges(acceptChallenge(st, c.id, c.createdAt), later)
    expect(st.challenges[0].status).toBe('void')
    expect(st.credits).toBe(before)
    expect(() => acceptChallenge(gen(base()), c.id, later.toISOString())).toThrow(/expired/)
  })
  it('at most two open challenges', () => {
    let st = base()
    for (let d = 1; d < 60; d++) st = generateChallenges(st, { ...ctx(), now: new Date(Date.UTC(2027, 1, d, 9)) })
    expect(st.challenges.filter((c) => c.status === 'open').length).toBeLessThanOrEqual(2)
  })
})
