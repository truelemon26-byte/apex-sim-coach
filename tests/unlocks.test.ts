import { describe, expect, it } from 'vitest'
import {
  UNLOCKS, applyUnlocks, buildPool, buyCar, buyGarage, buyLivery, buyWear, careerCarById, careerFacts, emptyCareer, endSeason, enterRound, isUnlocked, newSeason,
  pendingUnlocks, poolForSeries, seriesById, setCosmetic, settleRound, startCareer, tx, unlockById, upgradeCar, CareerError, type CareerState
} from '../src/shared/career'

const car = (id: string) => careerCarById(id)!
const hh = () => car('hh-abarth500')
function season(st0?: CareerState, series: 'hothatch' | 'rally' = 'hothatch', tier: 1 | 2 | 3 | 4 = 1) {
  let st = st0 ?? buyCar(buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup'), hh())
  const c = series === 'rally' ? car('rally-escort') : hh()
  let uid = st.cars.find((x) => x.carId === c.id)?.uid
  if (!uid) { st = tx(st, 50000, 'bonus', 'test funds'); st = buyCar({ ...st, garage: { ...st.garage!, slots: st.garage!.slots + 1 } }, c); uid = st.cars.at(-1)!.uid }
  const tracks = poolForSeries(seriesById(series)!, buildPool([]), ['ac', 'ams2']).tracks
  const start = new Date(Date.parse('2027-01-04T09:00:00Z') + st.seasons.length * 120 * 86400000).toISOString()
  st = newSeason(st, { series, car: c, carUid: uid, tier, tracks, fallback: true, level: 'casual', startDate: start, seed: `s${st.seasons.length}` })
  return st
}
/** Enter and settle every round of the current season with the given outcomes, then end it. */
function race(st: CareerState, results: { pos: number; incidents?: number; fixture?: boolean }[], end = true) {
  const s = st.seasons.find((x) => x.id === st.currentSeason)!
  const c = careerCarById(st.cars.find((x) => x.uid === s.carUid)!.carId)!
  results.forEach((r, i) => {
    const round = s.rounds[i]
    st = tx(st, 20000, 'bonus', 'test funds')
    st = enterRound(st, round.id, c, 'casual', new Date(Date.parse(s.startDate) + (i + 1) * 8 * 86400000))
    st = settleRound(st, round.id, { position: r.pos, cleanLaps: 5, spreadOk: false, incidents: r.incidents ?? 0, cleanRun: 5, spread: 1, fixture: r.fixture, stagesTotal: s.series === 'rally' ? 4 : undefined, stageTargetsMet: 0 }, c)
  })
  return end ? endSeason(st, s.id) : st
}
const ids = (st: CareerState) => applyUnlocks(st).fresh.map((u) => u.id)

describe('unlock catalogue', () => {
  it('covers every trophy tier and every unlockable kind, with unique ids and hints', () => {
    const tiers = new Set(UNLOCKS.filter((u) => u.kind === 'trophy').map((u) => u.tier))
    expect([...tiers].sort()).toEqual(['bronze', 'championship', 'gold', 'silver', 'special'])
    for (const k of ['livery', 'racewear', 'decor', 'badge', 'title', 'theme']) expect(UNLOCKS.some((u) => u.kind === k)).toBe(true)
    expect(new Set(UNLOCKS.map((u) => u.id)).size).toBe(UNLOCKS.length)
    for (const u of UNLOCKS) expect(u.hint.length).toBeGreaterThan(5)
  })
  it('nothing unlocks before the career starts; the Rookie title on start', () => {
    expect(applyUnlocks(emptyCareer()).fresh).toEqual([])
    expect(ids(startCareer(emptyCareer()))).toEqual(['ti-rookie'])
  })
})

describe('unlock rules from real career events', () => {
  it('first race, podium and win', () => {
    let st = race(season(), [{ pos: 1 }], false)
    const got = ids(st)
    for (const id of ['tr-first-race', 'tr-first-podium', 'tr-first-win', 'ul-lv-first-win', 'bd-rookie', 'dc-trophy-shelf']) expect(got).toContain(id)
    expect(got).not.toContain('tr-title')
    st = applyUnlocks(st).state
    expect(st.liveries).toContain('lv-first-win')
    expect(UNLOCKS.some((u) => u.kind === ('helmet' as never))).toBe(false) // v1.4.7: photo helmet unlocks retired
    expect(st.news[0].text).toMatch(/^Unlocked: /)
  })
  it('P4 earns the race trophy but no podium or win', () => {
    const got = ids(race(season(), [{ pos: 4 }], false))
    expect(got).toContain('tr-first-race')
    expect(got).not.toContain('tr-first-podium')
    expect(got).not.toContain('tr-first-win')
  })
  it('fixture results unlock nothing', () => {
    const st = race(season(), [{ pos: 1, fixture: true }], false)
    expect(careerFacts(st).races).toBe(0)
    expect(ids(st).filter((x) => x !== 'ti-rookie')).toEqual([])
  })
  it('fixture credits (ref "fixture") never count as prize money', () => {
    const st = tx(startCareer(emptyCareer()), 160000, 'prize', 'FIXTURE credits', 'fixture')
    expect(careerFacts(st).prizeMoney).toBe(0)
    expect(ids(st)).not.toContain('tr-prize-50k')
  })
  it('clean race counting and the 5-in-a-row streak (an incident resets it)', () => {
    const st = race(season(), [{ pos: 6 }, { pos: 6 }, { pos: 6 }, { pos: 6, incidents: 1 }, { pos: 6 }, { pos: 6 }], false)
    const f = careerFacts(st)
    expect(f.cleanRaces).toBe(5)
    expect(f.bestCleanStreak).toBe(3)
    const got = ids(st)
    expect(got).toContain('tr-clean-3')
    expect(got).toContain('ul-lv-clean')
    expect(got).toContain('bd-clean')
    expect(got).not.toContain('tr-clean-streak-5')
  })
  it('championship win unlocks the title set; winning every round is a Perfect Season', () => {
    const s0 = season()
    const n = s0.seasons[0].rounds.length
    const st = race(s0, Array.from({ length: n }, () => ({ pos: 1 })))
    expect(st.seasons[0].finalPosition).toBe(1)
    expect(st.trophies.some((t) => t.tier === 'championship')).toBe(true)
    const got = ids(st)
    for (const id of ['tr-title', 'ul-lv-champion', 'bd-champion', 'ti-champion', 'th-gold', 'dc-chequer-floor', 'tr-perfect-season', 'tr-clean-season', 'tr-wins-5']) expect(got).toContain(id)
    expect(got).not.toContain('tr-titles-3')
    expect(got).not.toContain('tr-top-tier-title')
  })
  it('ending a season with no settled rounds is not a championship', () => {
    const s0 = season()
    const st = endSeason(s0, s0.currentSeason!)
    expect(st.trophies).toEqual([])
    expect(ids(st)).not.toContain('tr-title')
    expect(st.ledger.some((e) => /championship/.test(e.label))).toBe(false)
  })
  it('rally wins count; racing two series earns Versatile', () => {
    let st = race(season(), [{ pos: 5 }], true)
    st = race(season(st, 'rally'), [{ pos: 1 }], false)
    const got = ids(st)
    expect(got).not.toContain('ul-h-rally') // retired with the photo helmets
    expect(got).toContain('tr-two-series')
  })
  it('licences, garage tier and upgrades drive their unlocks', () => {
    let st = buyCar(buyGarage(startCareer(emptyCareer()), 'lockup'), hh())
    expect(ids(st)).not.toContain('th-midnight')
    st = { ...st, licences: [...st.licences, 'club', 'national'] }
    expect(ids(st)).toEqual(expect.arrayContaining(['tr-licence', 'bd-national']))
    st = { ...st, garage: { ...st.garage!, tier: 'unit' } }
    expect(ids(st)).toContain('th-midnight')
    st = tx(st, 50000, 'bonus', 'test')
    st = upgradeCar(st, st.cars[0].uid, hh())
    expect(ids(st)).not.toContain('dc-tool-wall')
    st = upgradeCar(st, st.cars[0].uid, hh())
    expect(ids(st)).toContain('dc-tool-wall')
  })
  it('High Force trophy only for a settled round there', () => {
    let st = season()
    const s = st.seasons[0]
    st = { ...st, seasons: [{ ...s, rounds: s.rounds.map((r, i) => (i === 0 ? { ...r, track: { ...r.track, name: 'High Force - Hotel' } } : r)) }] }
    expect(ids(st)).not.toContain('tr-high-force')
    st = race(st, [{ pos: 8 }], false)
    expect(ids(st)).toContain('tr-high-force')
  })
  it('unlocks are recorded once', () => {
    const a = applyUnlocks(race(season(), [{ pos: 1 }], false)).state
    expect(applyUnlocks(a).fresh).toEqual([])
    expect(pendingUnlocks(a)).toEqual([])
  })
})

describe('using unlockables', () => {
  it('unlock-only items cannot be bought', () => {
    const st = tx(buyGarage(startCareer(emptyCareer()), 'lockup'), 50000, 'bonus', 't')
    expect(() => buyLivery(st, 'lv-champion')).toThrow(/earned in the career/)
    expect(() => buyWear(st, 's-podium')).toThrow(/Unknown item/) // v1.5.8: flat (no 3D model) racewear is gone; its unlocks grant 3D pieces
  })
  it('cosmetics: locked items refuse with the hint, earned ones equip and décor toggles', () => {
    let st = startCareer(emptyCareer())
    expect(() => setCosmetic(st, 'title', 'ti-champion')).toThrow(CareerError)
    expect(() => setCosmetic(st, 'title', 'ti-champion')).toThrow(unlockById('ti-champion')!.hint)
    st = applyUnlocks(st).state
    st = setCosmetic(st, 'title', 'ti-rookie')
    expect(st.cosmetics.title).toBe('ti-rookie')
    expect(() => setCosmetic(st, 'badge', 'ti-rookie')).toThrow(/Unknown/)
    st = { ...st, unlocked: [...st.unlocked, { id: 'dc-neon', at: '' }] }
    st = setCosmetic(st, 'decor', 'dc-neon')
    expect(st.cosmetics.decor).toEqual(['dc-neon'])
    st = setCosmetic(st, 'decor', 'dc-neon')
    expect(st.cosmetics.decor).toEqual([])
    expect(isUnlocked(st, 'dc-neon')).toBe(true)
  })
})
