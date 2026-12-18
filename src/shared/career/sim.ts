// Economy balance simulation: drives the real engine functions (tx, enterRound, settleRound…) through
// whole seasons with a scripted driver, so tests can check the pacing of the economy.
import type { LearningLevel } from '../types'
import { CAREER_CARS, EVENT_TIERS, GARAGES, LICENCES, RESALE, type SeriesId } from './catalog'
import { ENDURANCE_MIN_LAPS } from './eventFormat'
import { inboxOf } from './inbox'
import { bailout, buyCar, buyGarage, canBailout, costTotal, emptyCareer, endSeason, enterRound, eventCosts, newSeason, rng, settleRound, signSponsor, startCareer, takeLoan, verifyLedger, type CareerState } from './engine'
import { STOCK_TRACKS } from './tracks'

export interface SimDriver { name: string; position: (r: () => number) => number; incidents: (r: () => number) => number; spreadOk: (r: () => number) => boolean }
export const TYPICAL: SimDriver = { name: 'typical', position: (r) => 4 + Math.floor(r() * 6), incidents: (r) => (r() < 0.45 ? 0 : r() < 0.8 ? 1 : 2), spreadOk: (r) => r() < 0.35 }
export const STRUGGLING: SimDriver = { name: 'struggling', position: (r) => 9 + Math.floor(r() * 4), incidents: (r) => 1 + Math.floor(r() * 3), spreadOk: () => false }
export const STRONG: SimDriver = { name: 'strong', position: (r) => 1 + Math.floor(r() * 4), incidents: (r) => (r() < 0.7 ? 0 : 1), spreadOk: (r) => r() < 0.6 }

export function nextTierGoal(series: SeriesId) {
  const t2 = Math.min(...CAREER_CARS.filter((c) => c.series === series && c.tier === 2).map((c) => c.price))
  return t2 + LICENCES.find((l) => l.id === (series === 'rally' ? 'rally-club' : 'club'))!.price
}

export function simulate(o: { series: SeriesId; driver: SimDriver; seasons: number; level?: LearningLevel; seed?: string }) {
  const level = o.level ?? 'casual'
  const r = rng(o.seed ?? 'sim')
  const day = 86400000
  let t = Date.UTC(2027, 0, 4) // a Monday
  let st: CareerState = startCareer(emptyCareer(), new Date(t).toISOString())
  st = buyGarage(st, 'lockup')
  const car = [...CAREER_CARS].filter((c) => c.series === o.series && c.tier === 1).sort((a, b) => a.price - b.price)[0]
  st = buyCar(st, car)
  const startChange = st.credits
  st = signSponsor(st, o.series === 'rally' ? 'dustdevil' : 'brakeline')
  const tracks = STOCK_TRACKS.filter((x) => (o.series === 'kart' ? x.type === 'kart' : o.series === 'rally' ? x.type === 'hillclimb' || x.type === 'rallycross' : x.type === 'club'))
  const goal = nextTierGoal(o.series)
  let reachedAt: number | null = null
  let minBalance = st.credits
  let stuck = false
  let loans = 0, bailouts = 0
  const perSeason: number[] = []
  for (let s = 0; s < o.seasons && !stuck; s++) {
    const before = st.credits
    // invitation-only series (VW Club, manufacturer clubs): the balance run models a player who has accepted the invite
    if (o.series === 'vwclub' || String(o.series).startsWith('club-')) { const ib = inboxOf(st); st = { ...st, inbox: { ...ib, offers: { ...ib.offers, ['invite:' + o.series]: { status: 'accepted', at: new Date(t).toISOString() } } } } }
    st = newSeason(st, { series: o.series, car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level, startDate: new Date(t).toISOString(), seed: `${o.seed}-${s}` })
    const season = st.seasons[st.seasons.length - 1]
    for (const round of season.rounds) {
      const cur = st.seasons[st.seasons.length - 1]
      const rd = cur.rounds.find((x) => x.id === round.id)!
      const need = costTotal(eventCosts(st, cur, rd, car))
      while (st.credits < need) {
        if (canBailout(st)) { st = bailout(st); bailouts++ } else { try { st = takeLoan(st); loans++ } catch { stuck = true; break } }
      }
      if (stuck) break
      st = enterRound(st, round.id, car, level, new Date(t))
      const inc = o.driver.incidents(r)
      const rally = o.series === 'rally'
      const laps = rally ? EVENT_TIERS[0].stages : o.series === 'endurance' ? ENDURANCE_MIN_LAPS : EVENT_TIERS[0].raceLaps
      const clean = Math.max(0, laps - inc)
      st = settleRound(st, round.id, { position: o.driver.position(r), cleanLaps: clean, spreadOk: !rally && inc === 0 && o.driver.spreadOk(r), incidents: inc, cleanRun: clean, spread: inc ? 1.8 : 0.9, ...(rally ? { stagesTotal: laps, stageTargetsMet: Math.max(0, Math.min(laps, Math.round((12 - o.driver.position(r)) / 4) - inc + 1)) } : {}) }, car, [], new Date(t + 3600000).toISOString())
      minBalance = Math.min(minBalance, st.credits)
      t += 7 * day
    }
    if (stuck) break
    st = endSeason(st, season.id, new Date(t).toISOString())
    perSeason.push(st.credits - before)
    const resale = Math.round(car.price * RESALE.car)
    if (reachedAt === null && st.credits + resale - (st.loan?.balance ?? 0) >= goal) reachedAt = s + 1
  }
  return { state: st, startChange, startChangePct: startChange / (GARAGES[0].price + car.price), reachedAt, minBalance, stuck, loans, bailouts, perSeason, goal, ledgerOk: verifyLedger(st).ok }
}
