// Championship weekends sit on Friday practice, Saturday qualifying and Sunday race.
// Monday to Thursday are free for cups, invitationals and rival races, and those never share a day
// with a championship weekend. A season's rounds are spread across one in-game year, with a summer break.
import { addDays, dayOf } from './conditions'
import type { CareerState, Round, Season } from './engine'

export const CALENDAR_YEAR_VERSION = 1

/** UTC weekday: 0 Sunday … 6 Saturday. */
export const weekdayUtc = (day: string): number => new Date(dayOf(day) + 'T12:00:00Z').getUTCDay()
export const isChampionshipDay = (day: string): boolean => {
  const w = weekdayUtc(day)
  return w === 5 || w === 6 || w === 0
}
export const isWeekdayEventDay = (day: string): boolean => {
  const w = weekdayUtc(day)
  return w >= 1 && w <= 4
}
export const sundayOnOrAfter = (day: string): string => {
  const d = dayOf(day)
  const w = weekdayUtc(d)
  return w === 0 ? d : addDays(d, 7 - w)
}
export const practiceDay = (raceSunday: string): string => addDays(dayOf(raceSunday), -2)
export const qualifyingDay = (raceSunday: string): string => addDays(dayOf(raceSunday), -1)

/** Three Sundays from the Sunday on or after 25 July. */
export function summerBreak(year: number): { from: string; to: string } {
  const from = sundayOnOrAfter(`${year}-07-25`)
  return { from, to: addDays(from, 20) }
}

const sundaysFrom = (start: string, end: string): string[] => {
  const out: string[] = []
  for (let d = sundayOnOrAfter(start); d <= end; d = addDays(d, 7)) out.push(d)
  return out
}

/**
 * `count` race Sundays in `year`, on or after `notBefore`, skipping the summer break when the year has room.
 * Evenly spaced so a short season still reaches the autumn and a long season stays inside the year.
 */
export function championshipSundays(year: number, count: number, notBefore: string): string[] {
  const n = Math.max(0, Math.floor(count))
  if (!n) return []
  const yearStart = `${year}-01-01`
  const yearEnd = `${year}-12-31`
  const start = dayOf(notBefore) > yearStart ? dayOf(notBefore) : yearStart
  const br = summerBreak(year)
  const all = sundaysFrom(start, yearEnd)
  const open = all.filter((d) => d < br.from || d > br.to)
  const pool = open.length >= n ? open : all
  if (pool.length < n) {
    // The requested year cannot hold the rounds. Continue into the next year rather than stacking two races on one Sunday.
    return championshipSundays(year + 1, n, `${year + 1}-01-01`)
  }
  if (n === 1) return [pool[0]]
  const picked: string[] = []
  const used = new Set<string>()
  for (let i = 0; i < n; i++) {
    let idx = Math.round((i * (pool.length - 1)) / (n - 1))
    while (idx < pool.length && used.has(pool[idx])) idx++
    if (idx >= pool.length) idx = pool.findIndex((d) => !used.has(d))
    used.add(pool[idx])
    picked.push(pool[idx])
  }
  return picked.sort()
}

/** Next Monday–Thursday on or after `from`, skipping days already taken. */
export function nextWeekdayEvent(from: string, taken: Set<string>): string {
  let d = dayOf(from)
  for (let i = 0; i < 60; i++) {
    if (isWeekdayEventDay(d) && !taken.has(d)) return d
    d = addDays(d, 1)
  }
  return d
}

const isoOn = (day: string, hour = 10) => `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`

/** True when every championship round is already a Sunday and the season carries the year-calendar mark. */
export function seasonOnYearCalendar(season: Pick<Season, 'rounds'> & { calendarYear?: number }): boolean {
  return season.calendarYear === CALENDAR_YEAR_VERSION && season.rounds.every((r) => weekdayUtc(r.date) === 0)
}

/**
 * Move an existing season onto the year calendar. Round ids, status, results and sessions stay.
 * The race day becomes a Sunday; practice and qualifying are the Friday and Saturday before it.
 */
export function remapSeasonRounds(season: Season): Season {
  if (seasonOnYearCalendar(season)) return season
  const year = Number(dayOf(season.rounds[0]?.date ?? season.startDate).slice(0, 4))
  const sundays = championshipSundays(year, season.rounds.length, dayOf(season.startDate))
  return {
    ...season,
    calendarYear: CALENDAR_YEAR_VERSION,
    rounds: season.rounds.map((r, i) => ({ ...r, date: isoOn(sundays[i] ?? dayOf(r.date)) }))
  }
}

type CupLike = { rounds: { id: string; date: string; status: string; afterMain?: number }[]; seasonId?: string }

/** Put cup rounds on a free Monday–Thursday after the championship round they follow. */
export function remapCupRounds<T extends CupLike>(cup: T, parent: Season | undefined): T {
  const taken = new Set<string>()
  const rounds = cup.rounds.map((r) => {
    const main = parent?.rounds.find((m) => m.index === (r.afterMain ?? 0))
    const after = main ? addDays(dayOf(main.date), 3) : addDays(dayOf(r.date), 0)
    const day = isWeekdayEventDay(r.date) && !taken.has(dayOf(r.date)) ? dayOf(r.date) : nextWeekdayEvent(after, taken)
    taken.add(day)
    return day === dayOf(r.date) ? r : { ...r, date: isoOn(day) }
  })
  return { ...cup, rounds }
}

/**
 * Rewrite an old save onto the year calendar without dropping results, points or the current session.
 * Safe to call twice.
 */
export function migrateSeasonCalendar(st: CareerState): CareerState {
  if (!st.seasons?.length) return st
  const needs = st.seasons.some((s) => !seasonOnYearCalendar(s))
  const cupNeeds = (st.cup?.seasons ?? []).some((c) => c.rounds.some((r) => !isWeekdayEventDay(r.date)))
  if (!needs && !cupNeeds) return repairWeekendClock(st)
  const seasons = st.seasons.map((s) => remapSeasonRounds(s))
  const byId = new Map(seasons.map((s) => [s.id, s]))
  const cup = st.cup ? { ...st.cup, seasons: st.cup.seasons.map((c) => remapCupRounds(c, byId.get(c.seasonId))) } : st.cup
  let date = st.calendar?.date
  const running = seasons.find((s) => !s.done)
  const open = running?.rounds.find((r) => r.status !== 'done')
  if (date && open) {
    const friday = practiceDay(open.date)
    const sunday = dayOf(open.date)
    // A date that has already passed the new weekend, or that sat on the old race day, lands on practice day
    // so the current round is still ahead. An active session lands on that session's own day.
    const session = st.active?.roundId === open.id ? st.active.kind : null
    if (session === 'practice') date = friday
    else if (session === 'qualifying') date = qualifyingDay(sunday)
    else if (session === 'race' || session === 'stage') date = sunday
    else if (date > sunday) date = friday
  }
  const calendar = st.calendar && date ? { ...st.calendar, date } : st.calendar
  const taken = new Set<string>()
  for (const s of seasons) for (const r of s.rounds) { const sun = dayOf(r.date); taken.add(practiceDay(sun)); taken.add(qualifyingDay(sun)); taken.add(sun) }
  for (const c of cup?.seasons ?? []) for (const r of c.rounds) taken.add(dayOf(r.date))
  const challenges = (st.challenges ?? []).map((c) => {
    if (c.eventDay && isWeekdayEventDay(c.eventDay) && !taken.has(c.eventDay)) { taken.add(c.eventDay); return c }
    if (c.status !== 'open' && c.status !== 'accepted') return c
    const day = nextWeekdayEvent(dayOf(c.createdAt), taken)
    taken.add(day)
    return { ...c, eventDay: day }
  })
  return repairWeekendClock({ ...st, seasons, challenges, ...(cup ? { cup } : {}), ...(calendar ? { calendar } : {}) })
}

/** Day the open weekend should sit on: Friday until practice is done or skipped, Saturday until qualifying, Sunday for the race. */
export function weekendClockDay(round: Pick<Round, 'date' | 'status' | 'practice' | 'qualifying' | 'practiceSkipped'>): string {
  const days = weekendDays(round)
  if (round.status === 'done') return days.race
  if (!round.practice && !round.practiceSkipped) return days.practice
  if (!round.qualifying) return days.qualifying
  return days.race
}

/**
 * A save that jumped to Sunday before practice (entering the round used to travel to race day) is put back
 * on the day of the next unfinished session. Results already recorded stay.
 */
export function repairWeekendClock(st: CareerState): CareerState {
  const running = st.seasons.find((s) => !s.done)
  const open = running?.rounds.find((r) => r.status !== 'done')
  if (!open || !st.calendar?.date) return st
  const days = weekendDays(open)
  const clock = weekendClockDay(open)
  const date = st.calendar.date
  if (date >= days.practice && date <= days.race && date !== clock) {
    return { ...st, calendar: { ...st.calendar, date: clock } }
  }
  return st
}

export function weekendDays(round: Pick<Round, 'date'>): { practice: string; qualifying: string; race: string } {
  const race = dayOf(round.date)
  return { practice: practiceDay(race), qualifying: qualifyingDay(race), race }
}
