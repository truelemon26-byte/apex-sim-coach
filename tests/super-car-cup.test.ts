// Super Car Cup: unlock by Clubman Cup wins at all three levels, level gating, permanent highest-level invitations,
// decline, higher payouts, exact ladder restore, save migration.
import { describe, expect, it } from 'vitest'
import {
  CUP_CHAMPION_BONUS, CUP_PRIZE, STOCK_TRACKS, acceptSuperCup, activeSuperCup, allCareerCars, buyCar, buyGarage, careerCarById, chooseSuperCupCar,
  clubmanCupWinsByLevel, declineSuperCup, emptyCareer, endSeason, enterCupRound, enterRound, migrateCareer, newSeason, setGridSize,
  settleCupRound, settleRound, startCareer, superCupInvite, superCupInviteLevel, superCupPrizeTable, superCupUnlocks, syncCup, tx,
  type CareerState, type CupSeason, type InstalledAcCar, type PoolTrack
} from '../src/shared/career'

const tracks: PoolTrack[] = STOCK_TRACKS.filter((t) => t.sim === 'ac')
const installed: InstalledAcCar[] = [{ id: 'ferrari_458', skins: ['red'] }, { id: 'abarth500', skins: ['00_red'] }]

function career(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = setGridSize(st, { teams: 6, clubman: 8, source: 'manual' })
  st = buyCar(tx(st, 500000, 'bonus', 'test funds'), careerCarById('hh-abarth500')!)
  st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-01-05T10:00:00Z', seed: 'sc-test' })
  return st
}

/** a finished Clubman Cup season recorded as champion (or not) at a league region */
function clubCup(st: CareerState, id: string, region: 'british' | 'european' | 'international', champion = true): CareerState {
  const parent = st.seasons[0]
  const c: CupSeason = {
    id, number: 1, seasonId: parent.id, seasonNumber: parent.number, series: 'hothatch', name: 'Hot Hatch Cup', car: { carId: 'hh-abarth500', name: 'Abarth', model: 'abarth500', ownedUid: null },
    loan: true, rounds: [], rivals: [], points: 50, done: true, finalPosition: champion ? 1 : 2, startDate: '2027-01-01T00:00:00Z', region, skins: 'varied',
    awardId: champion ? 'clubman-cup/hothatch/champion' : 'clubman-cup/hothatch/runner-up'
  }
  const cup = st.cup ?? { decisions: [], seasons: [], awards: [] }
  return { ...st, cup: { ...cup, seasons: [...cup.seasons, c] } }
}
const allThree = (st: CareerState) => clubCup(clubCup(clubCup(st, 'k1', 'british'), 'k2', 'european'), 'k3', 'international')

let week = 0
function playSuper(st: CareerState, win: boolean): CareerState {
  // settle every super cup round; player P1 every round to win the cup, or last to lose it
  for (let guard = 0; guard < 80; guard++) {
    const cup = activeSuperCup(st)
    if (!cup) break
    const r = cup.rounds.find((x) => x.status !== 'done')!
    const parent = st.seasons.find((s) => s.id === cup.seasonId)!
    const main = parent.rounds.find((m) => m.index === r.afterMain)!
    if (!parent.done && main.status !== 'done') {
      const car = careerCarById('hh-abarth500')!
      const idx = parent.rounds.findIndex((m) => m.status !== 'done')
      const mr = parent.rounds[idx]
      st = enterRound(st, mr.id, car, 'pro', new Date(new Date(mr.date).getTime() + 3600000))
      st = settleRound(st, mr.id, { position: 4, cleanLaps: 4, spreadOk: false, incidents: 0, cleanRun: 4, spread: 1 }, car)
      continue
    }
    const car = allCareerCars().find((c) => c.id === cup.car.carId)!
    st = enterCupRound(st, r.id, car, new Date(new Date('2028-01-03T10:00:00Z').getTime() + 7 * 86400000 * week++))
    const field = cup.rivals.length + 1
    st = settleCupRound(st, r.id, { position: win ? 1 : field, finished: true, cleanLaps: 0, incidents: 0, order: cup.rivals.map((rv, i) => ({ id: rv.id, position: win ? i + 2 : i + 1 })) }, car)
    st = syncCup(st)
  }
  return st
}
const accept = (st: CareerState) => acceptSuperCup(st, { car: chooseSuperCupCar(st, { cars: allCareerCars(), installed }).ok ? (chooseSuperCupCar(st, { cars: allCareerCars(), installed }) as { choice: CupSeason['car'] }).choice : (() => { throw new Error('no car') })(), tracks, level: 'pro', now: '2027-02-01T10:00:00Z' })

describe('Super Car Cup unlock', () => {
  it('needs Clubman Cup championships at all three levels', () => {
    const base = career()
    expect(superCupInvite(base).state).toBe('locked')
    expect(superCupInvite(clubCup(clubCup(base, 'a', 'british'), 'b', 'european')).state).toBe('locked')
    expect(superCupInvite(clubCup(allThree(base), 'x', 'international', false)).level).toBe('national')
    const runnerUpIntl = clubCup(clubCup(clubCup(base, 'a', 'british'), 'b', 'european'), 'c', 'international', false)
    expect(clubmanCupWinsByLevel(runnerUpIntl).international).toBe(false)
    expect(superCupInvite(runnerUpIntl).state).toBe('locked')
    const ok = allThree(base)
    expect(superCupInvite(ok)).toMatchObject({ state: 'pending', level: 'national' })
  })

  it('decline is for this season only; the invitation returns next season', () => {
    let st = declineSuperCup(allThree(career()))
    expect(superCupInvite(st).state).toBe('declined')
    const cur = st.seasons.find((s) => !s.done)!
    st = { ...st, seasons: st.seasons.map((s) => (s.id === cur.id ? { ...s, done: true } : s)), currentSeason: null }
    st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-06-01T10:00:00Z', seed: 'sc2' })
    expect(superCupInvite(st)).toMatchObject({ state: 'pending', level: 'national' })
  })

  it('level gating: National win unlocks European, European win unlocks International; highest level only, forever', () => {
    // the app ends a season only when the player presses end season (Season.tsx -> endSeason)
    const nextSeason = (st: CareerState, seed: string): CareerState => {
      const cur = st.seasons.find((s) => !s.done)
      if (cur) st = endSeason(st, cur.id)
      expect(st.seasons.every((s) => s.done)).toBe(true)
      return newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-06-01T10:00:00Z', seed })
    }
    let st = accept(allThree(career()))
    expect(activeSuperCup(st)?.superLevel).toBe('national')
    st = playSuper(st, true)
    expect(activeSuperCup(st)).toBeUndefined()
    expect(superCupUnlocks(st)).toEqual({ national: true, european: true, international: false })

    // season 2: European invitation
    st = nextSeason(st, 'sc3')
    expect(superCupInvite(st)).toMatchObject({ state: 'pending', level: 'european' })
    st = accept(st)
    expect(activeSuperCup(st)?.superLevel).toBe('european')
    st = playSuper(st, false) // losing European does not drop back
    expect(superCupInviteLevel(st)).toBe('european')

    // season 3: still European after the loss
    st = nextSeason(st, 'sc4')
    expect(superCupInvite(st)).toMatchObject({ state: 'pending', level: 'european' })
    st = declineSuperCup(st)
    expect(superCupInvite(st).state).toBe('declined')

    // season 4: declined last season, European again
    st = nextSeason(st, 'sc5')
    expect(superCupInvite(st)).toMatchObject({ state: 'pending', level: 'european' })
    st = accept(st)
    expect(activeSuperCup(st)?.superLevel).toBe('european')
    st = playSuper(st, true)
    expect(superCupInviteLevel(st)).toBe('international')

    // season 5: International
    st = nextSeason(st, 'sc6')
    expect(superCupInvite(st)).toMatchObject({ state: 'pending', level: 'international' })
    st = accept(st)
    expect(activeSuperCup(st)?.superLevel).toBe('international')
    st = playSuper(st, false)

    // season 6: still International after losing it; stored unlocks survive a save round-trip
    st = nextSeason(st, 'sc7')
    expect(superCupInvite(st)).toMatchObject({ state: 'pending', level: 'international' })
    const loaded = migrateCareer(JSON.parse(JSON.stringify(st)))
    expect(superCupInvite(loaded)).toMatchObject({ state: 'pending', level: 'international' })
    expect(loaded.cup?.super?.unlocked).toEqual({ national: true, european: true, international: true })
    // a stale stored flag can never lower the level either
    const stale = JSON.parse(JSON.stringify(st))
    stale.cup.super.unlocked = { national: true, european: false, international: false }
    expect(superCupInviteLevel(migrateCareer(stale))).toBe('international')
  })

  it('payouts are higher than the Clubman Cup and rise by level', () => {
    const n = superCupPrizeTable('national'), e = superCupPrizeTable('european'), i = superCupPrizeTable('international')
    for (let k = 0; k < CUP_PRIZE.length; k++) {
      expect(n[k]).toBeGreaterThan(CUP_PRIZE[k]); expect(e[k]).toBeGreaterThan(n[k]); expect(i[k]).toBeGreaterThan(e[k])
    }
    expect(n[0]).toBe(1650); expect(e[0]).toBe(2200); expect(i[0]).toBe(2750)
    expect(Math.round(CUP_CHAMPION_BONUS[0] * 1.5)).toBe(3600)
  })

  it('restores the exact ladder position and step-up offers from before the cup', () => {
    let st = allThree(career())
    st = { ...st, ladder: { home: 'british', region: 'european', classIndex: 0, bySeries: { hothatch: 'european' } }, inbox: { read: [], starred: [], archived: [], replies: {}, offers: { 'branch:hothatch-touring': { status: 'declined', at: 'x' } } } as CareerState['inbox'] }
    const ladderBefore = JSON.parse(JSON.stringify(st.ladder))
    const offersBefore = JSON.parse(JSON.stringify(st.inbox!.offers))
    st = accept(st)
    // ladder moves and a step-up offer is accepted while the cup runs
    st = { ...st, ladder: { home: 'british', region: 'international', classIndex: 0, bySeries: { hothatch: 'international' } }, inbox: { ...st.inbox!, offers: { ...st.inbox!.offers, 'branch:hothatch-touring': { status: 'accepted', at: 'y' } } } }
    st = playSuper(st, false)
    expect(activeSuperCup(st)).toBeUndefined()
    expect(st.ladder).toEqual(ladderBefore)
    expect(st.inbox!.offers).toEqual(offersBefore)
  })

  it('old saves without Super Car Cup data load unchanged', () => {
    const st = career()
    const raw = JSON.parse(JSON.stringify(st))
    delete raw.cup
    const loaded = migrateCareer(raw)
    expect(loaded.cup?.super).toBeUndefined()
    expect(superCupInvite(loaded).state).toBe('locked')
    const bad = JSON.parse(JSON.stringify(st))
    bad.cup = { decisions: [], seasons: [], awards: [], super: { unlocked: { national: true } } }
    const fixed = migrateCareer(bad)
    expect(fixed.cup?.super?.seasons).toEqual([])
    expect(fixed.cup?.super?.unlocked).toEqual({ national: true, european: false, international: false })
  })
})

import { ensureRoster, fullLengthOnly, inRegion, specForCupRound, suitableForSeries, areaOf } from '../src/shared/career'

describe('Super Car Cup calendars and one-make launch', () => {
  const nextSeason = (st: CareerState, seed: string): CareerState => {
    const cur = st.seasons.find((s) => !s.done)
    if (cur) st = endSeason(st, cur.id)
    return newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-06-01T10:00:00Z', seed })
  }
  const checkCalendar = (st: CareerState, level: string, region: 'british' | 'european' | 'international') => {
    const cup = activeSuperCup(st)!
    expect(cup.superLevel).toBe(level)
    expect(cup.region).toBe(region)
    expect(cup.rounds.length).toBeGreaterThanOrEqual(3)
    const full = new Set(fullLengthOnly(tracks).map((t) => t.key))
    for (const r of cup.rounds) {
      expect(inRegion(r.track, region), `${level}: ${r.track.name} (${r.track.country})`).toBe(true)
      expect(suitableForSeries(r.track, 'supercar').ok, `${level}: ${r.track.name} suits supercar`).toBe(true)
      expect(full.has(r.track.key), `${level}: ${r.track.name} full length`).toBe(true)
    }
    return cup
  }

  it('each level picks full-length supercar-suitable tracks from its own region, and the one-make launch check passes', () => {
    let st = accept(allThree(career()))
    let cup = checkCalendar(st, 'national', 'british')
    // one-make launch check on the first National round
    st = ensureRoster(st, 'supercar', cup.rivals.map((r) => r.name))
    cup = activeSuperCup(st)!
    const built = specForCupRound(st, cup, cup.rounds[0], { driverName: 'Test', installed, weathers: ['3_clear'], pool: [cup.car.model], model: cup.car.model, skin: null })
    expect(built.fairness.problems).toEqual([])
    expect(built.fairness.ok).toBe(true)
    expect(cup.car.model).toBe('ferrari_458')
    const models = new Set(built.grid.entries.map((e) => e.model.toLowerCase()))
    expect([...models]).toEqual(['ferrari_458'])

    st = playSuper(st, true)
    st = accept(nextSeason(st, 'eu'))
    cup = checkCalendar(st, 'european', 'european')
    st = ensureRoster(st, 'supercar', cup.rivals.map((r) => r.name))
    cup = activeSuperCup(st)!
    expect(specForCupRound(st, cup, cup.rounds[0], { driverName: 'Test', installed, weathers: ['3_clear'], pool: [cup.car.model], model: cup.car.model, skin: null }).fairness.ok).toBe(true)
    st = playSuper(st, true)
    st = accept(nextSeason(st, 'intl'))
    checkCalendar(st, 'international', 'international')
  })
})

import { buildInbox } from '../src/shared/career'
describe('Super Car Cup invitation email', () => {
  it('appears only once invited, at the invited level', () => {
    const locked = career()
    expect(buildInbox(locked).some((e) => e.id.startsWith('supercup-invite:'))).toBe(false)
    const st = allThree(career())
    const mail = buildInbox(st).find((e) => e.id.startsWith('supercup-invite:'))
    expect(mail?.subject).toMatch(/National Super Car Cup/)
    const declined = declineSuperCup(st)
    expect(buildInbox(declined).find((e) => e.id.startsWith('supercup-invite:'))?.sections.some((x) => x.kind === 'text' && /declined this season/.test(x.text))).toBe(true)
  })
})
