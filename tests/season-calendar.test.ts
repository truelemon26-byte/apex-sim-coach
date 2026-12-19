import { describe, expect, it } from 'vitest'
import {
  buyCar, buyGarage, careerCarById, championshipSundays, emptyCareer, isChampionshipDay, isWeekdayEventDay, migrateSeasonCalendar,
  newSeason, nextWeekdayEvent, practiceDay, qualifyingDay, startCareer, STOCK_TRACKS, summerBreak, syncCalendar, weekdayUtc,
  type CareerState
} from '../src/shared/career'

function career(startDate = '2027-01-05T10:00:00Z'): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(st, careerCarById('hh-abarth500')!)
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  return newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate })
}

describe('season year calendar', () => {
  it('puts every championship race on a Sunday inside one year, with a summer break', () => {
    const st = career()
    const rounds = st.seasons[0].rounds
    expect(rounds.length).toBeGreaterThan(4)
    for (const r of rounds) expect(weekdayUtc(r.date)).toBe(0)
    const year = rounds[0].date.slice(0, 4)
    expect(rounds.every((r) => r.date.startsWith(year))).toBe(true)
    const br = summerBreak(Number(year))
    expect(rounds.some((r) => r.date.slice(0, 10) >= br.from && r.date.slice(0, 10) <= br.to)).toBe(false)
    const gaps = rounds.slice(1).map((r, i) => (Date.parse(r.date) - Date.parse(rounds[i].date)) / 86400000)
    expect(Math.max(...gaps)).toBeGreaterThanOrEqual(21)
    expect(new Set(rounds.map((r) => r.date.slice(0, 10))).size).toBe(rounds.length)
  })

  it('practice is Friday, qualifying is Saturday, and weekday events stay Monday to Thursday', () => {
    const sunday = championshipSundays(2027, 8, '2027-01-05')[0]
    expect(weekdayUtc(sunday)).toBe(0)
    expect(weekdayUtc(practiceDay(sunday))).toBe(5)
    expect(weekdayUtc(qualifyingDay(sunday))).toBe(6)
    expect(isChampionshipDay(practiceDay(sunday))).toBe(true)
    expect(isWeekdayEventDay(practiceDay(sunday))).toBe(false)
    const taken = new Set<string>()
    const wed = nextWeekdayEvent(practiceDay(sunday), taken)
    expect(isWeekdayEventDay(wed)).toBe(true)
    expect(isChampionshipDay(wed)).toBe(false)
  })

  it('championship weekends and weekday events do not share a day', () => {
    const st = career()
    const weekend = new Set(st.seasons[0].rounds.flatMap((r) => [practiceDay(r.date), qualifyingDay(r.date), r.date.slice(0, 10)]))
    const taken = new Set(weekend)
    const cupDays = st.seasons[0].rounds.slice(0, 4).map((r) => {
      const day = nextWeekdayEvent(r.date.slice(0, 10), taken)
      taken.add(day)
      return day
    })
    for (const day of cupDays) {
      expect(isWeekdayEventDay(day)).toBe(true)
      expect(weekend.has(day)).toBe(false)
    }
    expect(new Set(cupDays).size).toBe(cupDays.length)
  })

  it('migrates an old midweek calendar without losing round results or the current session', () => {
    const fresh = career()
    const season = fresh.seasons[0]
    const old: CareerState = {
      ...fresh,
      calendar: { version: 1, date: '2027-01-08', scheduled: [], triggered: {}, reports: [], seeded: [season.id] },
      seasons: [{
        ...season,
        calendarYear: undefined,
        rounds: season.rounds.map((r, i) => ({
          ...r,
          date: new Date(Date.parse('2027-01-05T10:00:00Z') + i * 3 * 86400000).toISOString(),
          status: i === 0 ? 'done' as const : i === 1 ? 'entered' as const : 'upcoming' as const,
          ...(i === 0 ? { result: { position: 2, points: 18, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' as const } } : {})
        }))
      }],
      active: { seasonId: season.id, roundId: season.rounds[1].id, kind: 'qualifying', laps: [], startedAt: '2027-01-08T10:00:00Z', target: 8 }
    }
    const migrated = migrateSeasonCalendar(old)
    const rounds = migrated.seasons[0].rounds
    expect(rounds[0].status).toBe('done')
    expect(rounds[0].result?.position).toBe(2)
    expect(rounds[0].result?.points).toBe(18)
    expect(rounds[1].status).toBe('entered')
    expect(migrated.active?.kind).toBe('qualifying')
    expect(migrated.active?.roundId).toBe(rounds[1].id)
    expect(rounds.every((r) => weekdayUtc(r.date) === 0)).toBe(true)
    expect(migrated.calendar?.date).toBe(qualifyingDay(rounds[1].date))
    expect(migrateSeasonCalendar(migrated)).toBe(migrated)
    const synced = syncCalendar(migrated, '2027-01-04')
    expect(synced.seasons[0].rounds[0].result?.points).toBe(18)
    expect(synced.seasons[0].rounds.every((r) => weekdayUtc(r.date) === 0)).toBe(true)
  })
})
