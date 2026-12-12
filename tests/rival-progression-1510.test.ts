import { describe, expect, it } from 'vitest'
import {
  aiLevelFor, buildGrid, emptyCareer, ensureRoster, potentialOf, progressOf, progressRival, progressRivals, progressSeasonEnd, racecraftAggression,
  rivalGrowth, RIVAL_NAMES, rosterFor, updateRivalry, PROG_PACE_CAP, PROG_RACECRAFT_CAP, PROG_CONSISTENCY_CAP, RACECRAFT_AGGRESSION_MAX, AI_MAX,
  type CareerState, type RivalProfile
} from '../src/shared/career'

const base = () => ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, 11), '2027-01-01T00:00:00Z')
const order = (st: CareerState) => rosterFor(st, 'hothatch').map((p, i) => ({ name: p.name, position: i + 2 }))   // player wins (P1), rivals P2..P12
const roundOf = (st: CareerState, myPos = 1) => progressRivals(st, 'hothatch', myPos, order(st))

describe('1.5.10 AI rival progression', () => {
  it('a fresh roster (and an old save without prog) starts with zero growth', () => {
    const st = base()
    for (const p of rosterFor(st, 'hothatch')) {
      expect(p.prog).toBeUndefined()
      expect(progressOf(p)).toMatchObject({ pace: 0, racecraft: 0, consistency: 0, races: 0 })
      expect(rivalGrowth(p).total).toBe(0)
    }
  })
  it('every rival in the series improves after real rounds; fixtures change nothing', () => {
    let st = base()
    const fix = progressRivals(st, 'hothatch', 1, order(st), true)
    expect(fix).toBe(st)
    for (let r = 0; r < 5; r++) st = roundOf(st)
    for (const p of rosterFor(st, 'hothatch')) {
      expect(progressOf(p).pace).toBeGreaterThan(0)
      expect(progressOf(p).races).toBe(5)
    }
  })
  it('rivals who race near the player / podium improve faster than ones who do not race', () => {
    const p0 = rosterFor(base(), 'hothatch')[0]!
    const steadyName = RIVAL_NAMES.find((n) => potentialOf(n) === 'steady')!
    const p = { ...p0, name: steadyName }
    const podium = progressRival(p, 2, 1), absent = progressRival(p, undefined, 1), back = progressRival(p, 12, 1)
    expect(progressOf(podium).pace).toBeGreaterThan(progressOf(back).pace)
    expect(progressOf(back).pace).toBeGreaterThan(progressOf(absent).pace)
    expect(progressOf(podium).podiums).toBe(1)
    expect(progressOf(progressRival(p, 1, 3)).wins).toBe(1)
  })
  it('rising talents develop fastest, veterans slowest', () => {
    const p0 = rosterFor(base(), 'hothatch')[0]!
    const pick = (k: string) => ({ ...p0, name: RIVAL_NAMES.find((n) => potentialOf(n) === k) ?? `${k}-x` })
    const g = (p: RivalProfile) => { let x = p; for (let i = 0; i < 10; i++) x = progressRival(x, 5, 4); return progressOf(x).pace }
    expect(g(pick('rising'))).toBeGreaterThan(g(pick('steady')))
    expect(g(pick('steady'))).toBeGreaterThan(g(pick('veteran')))
  })
  it('growth is bounded (tapering towards the caps) and AI level stays within AC limits', () => {
    let st = base()
    for (let season = 0; season < 12; season++) {
      for (let r = 0; r < 10; r++) st = roundOf(st, 4)
      st = progressSeasonEnd(st, 'hothatch', [{ id: 'me', name: 'Liam' }, ...rosterFor(st, 'hothatch').map((p) => ({ id: p.id, name: p.name }))])
    }
    for (const p of rosterFor(st, 'hothatch')) {
      const g = progressOf(p)
      expect(g.pace).toBeLessThanOrEqual(PROG_PACE_CAP)
      expect(g.racecraft).toBeLessThanOrEqual(PROG_RACECRAFT_CAP)
      expect(g.consistency).toBeLessThanOrEqual(PROG_CONSISTENCY_CAP)
      expect(racecraftAggression(p)).toBeLessThanOrEqual(RACECRAFT_AGGRESSION_MAX)
      expect(aiLevelFor(p, 99, 'e')).toBeLessThanOrEqual(AI_MAX)
    }
  })
  it('season end gives the top 3 a bigger step and sets a new season baseline', () => {
    let st = base()
    const names = rosterFor(st, 'hothatch').map((p) => p.name)
    const table = [{ id: 'me', name: 'Liam' }, ...names.map((n) => ({ id: n, name: n }))]
    st = progressSeasonEnd(st, 'hothatch', table)
    const r = rosterFor(st, 'hothatch')
    const first = r.find((p) => p.name === names[0])!, last = r.find((p) => p.name === names[10])!
    const norm = (p: RivalProfile) => progressOf(p).pace / ({ rising: 1.6, steady: 1, veteran: 0.55 }[potentialOf(p.name)])
    expect(norm(first)).toBeGreaterThan(norm(last))
    for (const p of r) expect(rivalGrowth(p).season).toBe(0)
  })
  it('progression persists through a JSON save round-trip', () => {
    let st = base()
    for (let r = 0; r < 3; r++) st = roundOf(st)
    const loaded = JSON.parse(JSON.stringify(st)) as CareerState
    expect(rosterFor(loaded, 'hothatch').map((p) => progressOf(p))).toEqual(rosterFor(st, 'hothatch').map((p) => progressOf(p)))
  })
  it('updateRivalry (the real post-race path) develops the rivals', () => {
    const st = base()
    const next = updateRivalry(st, 'hothatch', 3, order(st))
    expect(rosterFor(next, 'hothatch').every((p) => progressOf(p).races === 1)).toBe(true)
  })
  it('growth feeds the AC grid: higher AI_LEVEL and racecraft aggression', () => {
    let st = base()
    const before = rosterFor(st, 'hothatch')
    for (let r = 0; r < 20; r++) st = roundOf(st, 2)
    const after = rosterFor(st, 'hothatch')
    const lvl = (rs: RivalProfile[]) => rs.reduce((a, p) => a + aiLevelFor(p, 85, 'evt-1'), 0)
    expect(lvl(after)).toBeGreaterThan(lvl(before))
    const g0 = buildGrid({ series: 'hothatch', playerModel: 'abarth500', playerSkin: 'x', pool: ['abarth500'], installed: [{ id: 'abarth500', skins: ['a', 'b'], cls: 'road' }], rivals: before, size: 6, suggested: 85, eventId: 'evt-1', oneMake: true } as never)
    const g1 = buildGrid({ series: 'hothatch', playerModel: 'abarth500', playerSkin: 'x', pool: ['abarth500'], installed: [{ id: 'abarth500', skins: ['a', 'b'], cls: 'road' }], rivals: after, size: 6, suggested: 85, eventId: 'evt-1', oneMake: true } as never)
    const sum = (g: typeof g0, k: 'aiLevel' | 'aiAggressionRaw') => g.entries.reduce((a, e) => a + (e[k] as number), 0)
    expect(sum(g1, 'aiLevel')).toBeGreaterThan(sum(g0, 'aiLevel'))
    expect(sum(g1, 'aiAggressionRaw')).toBeGreaterThanOrEqual(sum(g0, 'aiAggressionRaw'))
    expect(after.some((p) => racecraftAggression(p) > 0)).toBe(true)
  })
})
