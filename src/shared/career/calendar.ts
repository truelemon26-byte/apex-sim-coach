// v1.5.11 career calendar + time simulation (request t553u: "Add a full calendar that allows me to simulate time to the next
// major email news feed event or racing event").
//
// The career gets its own in-game date (CareerState.calendar.date). Every season publishes a schedule of dated emails and paddock
// news alongside its race weekends; simulating time walks the calendar day by day, delivers whatever falls due into the real
// Inbox and Paddock Feed (unread / fresh), and stops at the next race weekend, major email or major news story.
// Race weekends are fixed points: time never runs past a round that has not been raced (race it, or close the season early).
// Pure functions over CareerState; the store calls syncCalendar() on load and on every save (old saves migrate there).
import { SERIES, SPONSORS, TEAMS, type SeriesId } from './catalog'
import { CareerError, type CareerState, type Round, type Season } from './engine'
import { addDays, conditionsFor, dayOf, daysBetween, fmtClock, fmtDay, forecastLine, hashStr, nightPlanFor, TIME_OF_DAY_LABEL, type RaceConditions, type TimeOfDay } from './conditions'
import { migrateSeasonCalendar, practiceDay, qualifyingDay, repairWeekendClock, weekendClockDay, weekendDays } from './seasonCalendar'

export type CalendarKind = 'race' | 'email' | 'news'
export type EmailCat = 'team' | 'offer' | 'sponsor' | 'stewards' | 'league'
export type NewsCat = 'headline' | 'rival' | 'transfer' | 'milestone'
export const EMAIL_CAT_LABEL: Record<EmailCat, string> = { team: 'Team notice', offer: 'Contract offer', sponsor: 'Sponsor deal', stewards: 'Stewards', league: 'Championship' }
export const NEWS_CAT_LABEL: Record<NewsCat, string> = { headline: 'Paddock headline', rival: 'Rival breakthrough', transfer: 'Transfer rumour', milestone: 'Series milestone' }

/** A dated email or news story published with a season (or the off-season). */
export interface ScheduledItem {
  id: string
  date: string
  kind: 'email' | 'news'
  cat: EmailCat | NewsCat
  major: boolean
  title: string
  body: string
  /** email: sender name + role; news: paddock feed account id */
  from: string
  role?: string
  account?: string
  seasonId?: string
  roundId?: string
  series?: string
  tags?: string[]
  /** career tab an email's button opens */
  jump?: 'season' | 'weekend' | 'team' | 'rivals' | 'calendar'
  night?: TimeOfDay
}
export interface SimReport {
  id: string
  mode: SimMode['kind']
  from: string
  to: string
  days: number
  reason: 'race' | 'email' | 'news' | 'target' | 'quiet'
  stoppedOn: CalendarEntry | null
  arrived: { id: string; kind: 'email' | 'news'; title: string; date: string; major: boolean }[]
  message: string
}
export interface CalendarState {
  version: 1
  /** the career's in-game date (YYYY-MM-DD) */
  date: string
  scheduled: ScheduledItem[]
  /** item id → the in-game day it arrived */
  triggered: Record<string, string>
  /** latest simulation reports, newest first */
  reports: SimReport[]
  /** schedules already published: season ids, "off:<seasonId>", "pre:<date>" */
  seeded: string[]
}
/** One entry on the calendar: a race weekend, an email or a news story. */
export interface CalendarEntry {
  id: string
  date: string
  kind: CalendarKind
  major: boolean
  title: string
  detail: string
  cat?: EmailCat | NewsCat
  seasonId?: string
  roundId?: string
  series?: string
  track?: string
  timeOfDay?: TimeOfDay
  eventName?: string | null
  startMin?: number
  forecast?: string
  conditions?: RaceConditions
  /** race: round status; email/news: arrived yet */
  status: 'upcoming' | 'today' | 'arrived' | 'done' | 'entered'
}
export type SimMode = { kind: 'day' } | { kind: 'week' } | { kind: 'nextMajor' } | { kind: 'nextRace' } | { kind: 'toDate'; date: string }

const REPORT_CAP = 12
const MAX_SIM_DAYS = 366
const SIM_LABEL: Record<SimMode['kind'], string> = { day: '+1 day', week: '+1 week', nextMajor: 'Simulate to next major event', nextRace: 'Simulate to next race', toDate: 'Simulate to date' }
export { SIM_LABEL }

const seriesName = (st: Pick<CareerState, 'seriesNames'>, id: string) => st.seriesNames?.[id as SeriesId] ?? SERIES.find((s) => s.id === id)?.name ?? id
const todayReal = () => new Date().toISOString().slice(0, 10)
const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x + 'T00:00:00Z'))

/** The season still running (or null). */
export const runningSeason = (st: Pick<CareerState, 'seasons'>): Season | null => st.seasons.find((s) => !s.done) ?? null
/** Rounds of the running season that are still to race. */
const openRounds = (st: Pick<CareerState, 'seasons'>) => (runningSeason(st)?.rounds ?? []).filter((r) => r.status !== 'done')

/** Where an old save's calendar starts: the next round still to race (or today if that is later), else after the last season. */
export function defaultCalendarDate(st: Pick<CareerState, 'seasons' | 'startedAt'>, today = todayReal()): string {
  const next = openRounds(st)[0]
  if (next) { const d = dayOf(next.date); return d < today ? d : today }
  const last = st.seasons.at(-1)
  if (last) { const lastDay = last.rounds.length ? dayOf(last.rounds[last.rounds.length - 1].date) : dayOf(last.startDate); return lastDay > today ? lastDay : today }
  return today
}

/** Sanitised calendar state (missing / damaged / older shapes → a valid v1 calendar). */
export function migrateCalendar(raw: unknown, st: Pick<CareerState, 'seasons' | 'startedAt'>, today = todayReal()): CalendarState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<CalendarState>
  const scheduled = (Array.isArray(r.scheduled) ? r.scheduled : []).filter((x): x is ScheduledItem => !!x && typeof x.id === 'string' && isDay(x.date) && (x.kind === 'email' || x.kind === 'news') && typeof x.title === 'string')
  const triggered = r.triggered && typeof r.triggered === 'object' ? Object.fromEntries(Object.entries(r.triggered).filter(([k, v]) => typeof k === 'string' && isDay(v))) : {}
  return {
    version: 1,
    date: isDay(r.date) ? r.date : defaultCalendarDate(st, today),
    scheduled,
    triggered,
    reports: (Array.isArray(r.reports) ? r.reports : []).filter((x) => x && typeof x.id === 'string' && isDay(x.from) && isDay(x.to)).slice(0, REPORT_CAP),
    seeded: (Array.isArray(r.seeded) ? r.seeded : []).filter((x): x is string => typeof x === 'string')
  }
}
export const calendarOf = (st: Pick<CareerState, 'calendar' | 'seasons' | 'startedAt'>): CalendarState => migrateCalendar(st.calendar, st)
/** The career's in-game date. */
export const calendarDate = (st: Pick<CareerState, 'calendar' | 'seasons' | 'startedAt'>): string => (st.calendar && isDay(st.calendar.date) ? st.calendar.date : calendarOf(st).date)
/** First round of a new season: three days after the in-game date (a short pre-season for the previews and registration mail). */
export const seasonStartDay = (st: Pick<CareerState, 'calendar' | 'seasons' | 'startedAt'>): string => {
  const soon = addDays(calendarDate(st), 3)
  const last = st.seasons.at(-1)
  if (!last?.done) return soon
  const finale = last.rounds.length ? dayOf(last.rounds[last.rounds.length - 1].date) : dayOf(last.startDate)
  const nextYear = String(Number(finale.slice(0, 4)) + 1) + '-03-01'
  return soon > nextYear ? soon : nextYear
}

// ───────────────────────── the schedule a season publishes

/** Race conditions for a round (Pure weather + season from the round's calendar date and the track's country). */
export function roundConditions(season: Pick<Season, 'id' | 'series' | 'rounds'>, round: Round, session: 'practice' | 'qualifying' | 'race' | 'stage' | 'other' = 'race', weathers: string[] = []): RaceConditions {
  const plan = nightPlanFor(season, round)
  const rally = season.series === 'rally'
  const eventId = season.id + '-' + round.id
  const race = dayOf(round.date)
  const date = rally || session === 'race' || session === 'stage' || session === 'other' ? race : session === 'practice' ? practiceDay(race) : qualifyingDay(race)
  const dayStart = rally ? 10 * 60 + (hashStr(eventId) % 6) * 60 : session === 'practice' ? 10 * 60 : session === 'qualifying' ? 13 * 60 : 14 * 60
  return conditionsFor({ date, country: round.track.country, timeOfDay: session === 'race' || session === 'stage' ? plan.timeOfDay : 'day', eventName: plan.eventName, floodlit: plan.floodlit, session, seed: eventId, weathers, dayStartMin: dayStart })
}

const pickOf = <T,>(xs: readonly T[], seed: string): T => xs[hashStr(seed) % xs.length]

/** Dated emails + news a season publishes (only those after \`after\` are kept). Deterministic per season. */
export function seasonSchedule(st: Pick<CareerState, 'seriesNames'>, season: Season, after: string): ScheduledItem[] {
  const out: ScheduledItem[] = []
  const sname = seriesName(st, season.series)
  const n = season.rounds.length
  const sid = season.id
  const rivals = season.rivals.map((r) => r.name)
  const rival = (salt: string) => rivals.length ? pickOf(rivals, sid + salt) : 'a rookie'
  const media = season.series === 'rally' ? 'stagesiderally' : 'circuitchronicle'
  const add = (x: Omit<ScheduledItem, 'seasonId' | 'series'>) => { if (x.date > after) out.push({ ...x, seasonId: sid, series: season.series }) }
  const plans = season.rounds.map((r) => ({ r, plan: nightPlanFor(season, r), c: roundConditions(season, r) }))
  const nights = plans.filter((p) => p.plan.timeOfDay !== 'day').length
  const start = dayOf(season.startDate)
  add({ id: sid + ':preview', date: addDays(start, -2), kind: 'news', cat: 'headline', major: false, from: 'Paddock Wire', account: 'paddockwire', tags: ['#' + sname.replace(/\W/g, ''), '#SeasonPreview'],
    title: 'Season ' + season.number + ' preview: ' + sname, body: sname + ' Season ' + season.number + ' is ' + n + ' rounds long' + (nights ? ', with ' + nights + ' under the lights or into the dusk' : '') + '. Opening round: ' + (season.rounds[0]?.track.name ?? 'TBC') + '. Pure weather follows the calendar: ' + (plans[0] ? forecastLine(plans[0].c) : '') + '.' })
  add({ id: sid + ':registration', date: addDays(start, -1), kind: 'email', cat: 'league', major: true, from: 'League office', role: 'Series administration', jump: 'calendar',
    title: 'Championship confirmed · ' + sname + ' Season ' + season.number, body: 'Your entry for Season ' + season.number + ' is confirmed. ' + n + ' rounds, the first on ' + fmtDay(start) + ' at ' + (season.rounds[0]?.track.name ?? 'TBC') + '.' + (nights ? ' ' + nights + ' round' + (nights > 1 ? 's run' : ' runs') + ' at night or dusk: floodlit pit lane, headlights mandatory.' : '') })
  for (const { r, plan, c } of plans) {
    const d = dayOf(r.date)
    const when = plan.timeOfDay === 'day' ? 'Day race, ' + fmtClock(c.startMin) + ' local' : TIME_OF_DAY_LABEL[plan.timeOfDay] + ' race, lights out ' + fmtClock(c.startMin) + ' local'
    const title = plan.eventName ? plan.eventName + ' · R' + r.index + ' ' + r.track.name : 'R' + r.index + ' ' + r.track.name
    add({ id: sid + ':' + r.id + ':notice', date: addDays(d, -2), kind: 'email', cat: 'team', major: true, from: 'Sam Hollis', role: 'Race engineer', roundId: r.id, jump: 'weekend', night: plan.timeOfDay,
      title: 'Team notice · ' + title, body: when + ' on ' + fmtDay(d) + '. Pure forecast: ' + forecastLine(c) + '.' + (plan.timeOfDay !== 'day' ? ' Headlights on from the out-lap; the AI switch theirs with the light. Sunset ' + (c.sunset != null ? fmtClock(c.sunset) : '—') + '.' : '') + ' Transporter leaves tomorrow morning.' })
    add({ id: sid + ':' + r.id + ':preview', date: addDays(d, -1), kind: 'news', cat: plan.timeOfDay === 'day' ? 'headline' : 'milestone', major: plan.timeOfDay !== 'day', from: 'Circuit Chronicle', account: media, roundId: r.id, night: plan.timeOfDay, tags: ['#' + r.track.name.replace(/\W/g, ''), ...(plan.timeOfDay !== 'day' ? ['#NightRace'] : [])],
      title: (plan.eventName ?? 'Round ' + r.index) + ' preview', body: (plan.timeOfDay === 'night' ? 'Under the floodlights: ' : plan.timeOfDay === 'dusk' ? 'Racing into the dusk: ' : '') + sname + ' heads to ' + r.track.name + ' tomorrow. ' + forecastLine(c) + '. ' + rival(r.id + 'pv') + ' is the one to watch.' })
    if (plan.timeOfDay !== 'day' || r.index === n) add({ id: sid + ':' + r.id + ':stewards', date: addDays(d, -1), kind: 'email', cat: 'stewards', major: false, from: 'Race stewards', role: 'Clerk of the course', roundId: r.id, jump: 'weekend',
      title: 'Stewards bulletin · R' + r.index + ' ' + r.track.name, body: plan.timeOfDay !== 'day' ? 'Night procedures: headlights on at all times, blue flags shown with lights, pit-lane speed limit enforced under floodlights. Track limits are monitored by camera.' : 'Championship decider procedures: any track-limits infringement in the final round is investigated after the race.' })
    add({ id: sid + ':' + r.id + ':rival', date: addDays(d, 2), kind: 'news', cat: 'rival', major: false, from: 'Apex Autosport', account: 'apexautosport', roundId: r.id, tags: ['#' + sname.replace(/\W/g, '')],
      title: rival(r.id + 'bt') + ' finds time', body: rival(r.id + 'bt') + ' topped the post-race test at ' + r.track.name + ' by two tenths. "We found something in the high-speed stuff," says the team.' })
  }
  const at = (i: number, off: number) => addDays(dayOf(season.rounds[Math.max(0, Math.min(n - 1, i))]?.date ?? season.startDate), off)
  const sp = pickOf(SPONSORS, sid + 'sp')
  if (n >= 2) add({ id: sid + ':sponsor', date: at(Math.floor(n / 3), 3), kind: 'email', cat: 'sponsor', major: true, from: sp.name, role: 'Sponsorship manager', jump: 'team',
    title: 'Sponsor deal · ' + sp.name + ' want a meeting', body: sp.name + ' have been watching the ' + sname + ' and want to talk terms: ' + sp.retainer + ' cr a round plus objectives. Their offer sits in Sponsors & teams.' })
  const tm = pickOf(TEAMS, sid + 'tm')
  if (n >= 3) add({ id: sid + ':contract', date: at(Math.ceil((2 * n) / 3) - 1, 3), kind: 'email', cat: 'offer', major: true, from: tm.name, role: 'Team principal', jump: 'team',
    title: 'Contract offer · ' + tm.name + ' are scouting you', body: tm.name + ' are building their line-up for next season and you are on the list: ' + tm.salary + ' cr a round' + (tm.coversEntry ? ', entry fees covered' : '') + '. Clause: ' + tm.clause })
  if (n >= 3) add({ id: sid + ':transfer', date: at(Math.floor(n / 2), 4), kind: 'news', cat: 'transfer', major: true, from: 'Paddock Wire', account: 'paddockwire', tags: ['#TransferRumour'],
    title: 'Transfer rumour: ' + rival('tr') + ' to ' + pickOf(TEAMS, sid + 'tr2').name, body: 'Paddock sources say ' + rival('tr') + ' has held talks with ' + pickOf(TEAMS, sid + 'tr2').name + ' about a seat next season. Neither side would comment.' })
  if (n >= 4) add({ id: sid + ':halfway', date: at(Math.floor(n / 2) - 1, 1), kind: 'news', cat: 'milestone', major: true, from: 'Apex Autosport', account: 'apexautosport', tags: ['#' + sname.replace(/\W/g, '')],
    title: 'Halfway in the ' + sname, body: Math.floor(n / 2) + ' of ' + n + ' rounds done. The second half has ' + plans.slice(Math.floor(n / 2)).filter((p) => p.plan.timeOfDay !== 'day').length + ' night/dusk rounds still to come.' })
  if (n >= 2) add({ id: sid + ':decider', date: at(n - 1, -3), kind: 'news', cat: 'milestone', major: true, from: 'Circuit Chronicle', account: media, tags: ['#TitleDecider'],
    title: 'Title decider at ' + (season.rounds[n - 1]?.track.name ?? 'the finale'), body: 'One round left in the ' + sname + '. Everything is decided at ' + (season.rounds[n - 1]?.track.name ?? 'the finale') + ' on ' + fmtDay(at(n - 1, 0)) + '.' })
  add({ id: sid + ':invite', date: at(n - 1, 3), kind: 'email', cat: 'league', major: true, from: 'League office', role: 'Series administration', jump: 'season',
    title: 'Invitation · end-of-season Night Masters gala', body: 'You are invited to the ' + sname + ' awards night. Registration for next season opens in Season planner & logistics: higher tiers and new regions wait for the drivers with the licences.' })
  return out
}

/** Off-season schedule (no season running): registration and testing news so the calendar always has something ahead. */
export function offSeasonSchedule(key: string, from: string): ScheduledItem[] {
  return [
    { id: key + ':testing', date: addDays(from, 2), kind: 'news', cat: 'headline', major: false, from: 'Paddock Wire', account: 'paddockwire', tags: ['#OffSeason'], title: 'Off-season testing begins', body: 'Teams across the ladder are back on track for winter testing. New liveries, new line-ups and a few surprises in the timing sheets.' },
    { id: key + ':registration', date: addDays(from, 4), kind: 'email', cat: 'league', major: true, from: 'League office', role: 'Series administration', jump: 'season', title: 'Registration open · next season', body: 'Entries for the new season are open. Pick a car and a region in Season planner & logistics; the calendar publishes as soon as you enter.' }
  ]
}

/**
 * Bring the calendar up to date: migrate an old save, and publish the schedule for any season (or off-season) that has none.
 * Returns the same object when nothing changed.
 */
export function syncCalendar<T extends CareerState>(st: T, today = todayReal()): T {
  if (!st.started) return st
  const before = st
  st = migrateSeasonCalendar(st) as T
  st = repairWeekendClock(st) as T
  if (st !== before && st.calendar) {
    const moved = new Set(st.seasons.map((s) => s.id))
    st = { ...st, calendar: { ...st.calendar, scheduled: st.calendar.scheduled.filter((x) => !x.seasonId || !moved.has(x.seasonId)), seeded: st.calendar.seeded.filter((id) => !moved.has(id)) } }
  }
  const had = st.calendar
  const cal = migrateCalendar(had, st, today)
  // a settled race weekend puts the calendar on (at least) its race day, but never past the open weekend's current session day
  const lastRaced = st.seasons.flatMap((s) => s.rounds).filter((r) => r.status === 'done').map((r) => dayOf(r.date)).sort().at(-1)
  if (lastRaced && lastRaced > cal.date) cal.date = lastRaced
  const openNow = (st.seasons.find((s) => !s.done)?.rounds ?? []).find((r) => r.status !== 'done')
  if (openNow) {
    const clock = weekendClockDay(openNow)
    if (cal.date > clock && cal.date <= dayOf(openNow.date)) cal.date = clock
  }
  let changed = !had || JSON.stringify(had) !== JSON.stringify(cal)
  const seeded = new Set(cal.seeded)
  const add: ScheduledItem[] = []
  for (const s of st.seasons) {
    if (seeded.has(s.id)) continue
    seeded.add(s.id); changed = true
    add.push(...seasonSchedule(st, s, cal.date))
  }
  const last = st.seasons.at(-1)
  const running = runningSeason(st)
  if (!running) {
    const key = last ? 'off:' + last.id : 'pre:start'
    if (!seeded.has(key)) { seeded.add(key); changed = true; add.push(...offSeasonSchedule(key, cal.date)) }
  }
  if (!changed) return st
  const ids = new Set(cal.scheduled.map((x) => x.id))
  return { ...st, calendar: { ...cal, scheduled: [...cal.scheduled, ...add.filter((x) => !ids.has(x.id))].sort((a, b) => a.date.localeCompare(b.date)), seeded: [...seeded] } }
}

// ───────────────────────── reading the calendar

/** Every calendar entry between two days (inclusive): race weekends of every season, emails and news. */
export function calendarEntries(st: CareerState, from: string, to: string, o: { weathers?: string[] } = {}): CalendarEntry[] {
  const cal = calendarOf(st)
  const today = cal.date
  const out: CalendarEntry[] = []
  for (const s of st.seasons) for (const r of s.rounds) {
    const days = weekendDays(r)
    const plan = nightPlanFor(s, r)
    const sessions: { key: 'practice' | 'qualifying' | 'race'; date: string; title: string }[] = [
      { key: 'practice', date: days.practice, title: 'Friday practice · R' + r.index + ' ' + r.track.name },
      { key: 'qualifying', date: days.qualifying, title: 'Saturday qualifying · R' + r.index + ' ' + r.track.name },
      { key: 'race', date: days.race, title: (plan.eventName ? plan.eventName + ' · ' : '') + 'Sunday race · R' + r.index + ' ' + r.track.name }
    ]
    for (const ses of sessions) {
      if (ses.date < from || ses.date > to) continue
      const c = roundConditions(s, r, ses.key, o.weathers ?? [])
      out.push({ id: 'race:' + r.id + ':' + ses.key, date: ses.date, kind: 'race', major: ses.key === 'race', title: ses.title, detail: seriesName(st, s.series) + ' · Season ' + s.number, seasonId: s.id, roundId: r.id, series: s.series, track: r.track.name, timeOfDay: ses.key === 'race' ? plan.timeOfDay : 'day', eventName: plan.eventName, startMin: c.startMin, forecast: forecastLine(c), conditions: c,
        status: r.status === 'done' ? 'done' : r.status === 'entered' ? 'entered' : ses.date === today ? 'today' : 'upcoming' })
    }
  }
  for (const x of cal.scheduled) {
    if (x.date < from || x.date > to) continue
    out.push({ id: x.id, date: x.date, kind: x.kind, major: x.major, title: x.title, detail: x.kind === 'email' ? x.from + (x.role ? ' · ' + x.role : '') : x.from, cat: x.cat, seasonId: x.seasonId, roundId: x.roundId, series: x.series, timeOfDay: x.night, status: cal.triggered[x.id] ? 'arrived' : x.date === today ? 'today' : 'upcoming' })
  }
  const rank = { race: 0, email: 1, news: 2 }
  return out.sort((a, b) => a.date.localeCompare(b.date) || rank[a.kind] - rank[b.kind] || a.title.localeCompare(b.title))
}
/** The next entries from the in-game date on (chronological agenda). */
export function upcomingAgenda(st: CareerState, limit = 30, o: { weathers?: string[]; days?: number } = {}): CalendarEntry[] {
  const d = calendarDate(st)
  return calendarEntries(st, d, addDays(d, o.days ?? 400), o).filter((e) => e.status !== 'done' && e.status !== 'arrived').slice(0, limit)
}
/** Mon-first weeks of a month: day strings, null outside the month. */
export function monthGrid(year: number, month1: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month1 - 1, 1))
  const lead = (first.getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(year, month1, 0)).getUTCDate()
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(Date.UTC(year, month1 - 1, i + 1)).toISOString().slice(0, 10))]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}
/** Arrived calendar emails / news (what the Inbox and Paddock Feed show). */
export const arrivedItems = (st: Pick<CareerState, 'calendar' | 'seasons' | 'startedAt'>, kind: 'email' | 'news'): (ScheduledItem & { arrivedOn: string })[] => {
  const cal = st.calendar
  if (!cal || !Array.isArray(cal.scheduled)) return []
  return cal.scheduled.filter((x) => x.kind === kind && cal.triggered?.[x.id]).map((x) => ({ ...x, arrivedOn: cal.triggered[x.id] }))
}
/** A story or email counts as fresh for three in-game days after it arrives. */
export const isFresh = (st: Pick<CareerState, 'calendar' | 'seasons' | 'startedAt'>, arrivedOn: string) => { const d = calendarDate(st); return daysBetween(arrivedOn, d) <= 3 }

// ───────────────────────── time simulation

/**
 * Advance the in-game date. Day by day: every email / news item that falls due arrives (Inbox + Paddock Feed), and the walk stops at
 *  • nextMajor — the next race weekend, major email or major news story,
 *  • nextRace — the next race weekend (everything on the way is reported),
 *  • day / week / toDate — the target, or earlier on a race day; with pauseOnMajor (default on for week / toDate) also at a major email/news.
 * Never runs past a round that has not been raced. Throws CareerError with the reason when time can't move.
 */
export function simulateCalendar<T extends CareerState>(st0: T, mode: SimMode, o: { pauseOnMajor?: boolean; today?: string } = {}): { state: T; report: SimReport } {
  if (!st0.started) throw new CareerError('Start your career first.')
  const st = syncCalendar(st0, o.today)
  const cal = calendarOf(st)
  const from = cal.date
  const open = openRounds(st)
  const weekend = open[0]
  const clock = weekend ? weekendClockDay(weekend) : null
  const friday = weekend ? practiceDay(weekend.date) : null
  if (weekend && clock && from >= clock) throw new CareerError('Race weekend: R' + weekend.index + ' at ' + weekend.track.name + ' is on ' + fmtDay(clock) + '. Finish or skip that day’s session before the calendar moves on.')
  const nextRace = weekend && friday ? (from < friday ? friday : clock) : null
  if (mode.kind === 'nextRace' && !nextRace) throw new CareerError('No race on the calendar yet: start a season in Season planner & logistics first.')
  let target = mode.kind === 'day' ? addDays(from, 1) : mode.kind === 'week' ? addDays(from, 7) : mode.kind === 'toDate' ? dayOf(mode.date) : mode.kind === 'nextRace' ? nextRace! : addDays(from, MAX_SIM_DAYS)
  if (clock && target > clock) target = clock
  if (target <= from) throw new CareerError('Pick a day after ' + fmtDay(from) + ': the calendar only moves forward.')
  const pause = o.pauseOnMajor ?? (mode.kind === 'week' || mode.kind === 'toDate' || mode.kind === 'nextMajor')
  const triggered = { ...cal.triggered }
  const arrived: SimReport['arrived'] = []
  let d = from
  let reason: SimReport['reason'] = 'target'
  let stoppedOn: CalendarEntry | null = null
  const pending = cal.scheduled.filter((x) => !triggered[x.id])
  while (d < target) {
    d = addDays(d, 1)
    const due = pending.filter((x) => !triggered[x.id] && x.date <= d)
    for (const x of due) { triggered[x.id] = d; arrived.push({ id: x.id, kind: x.kind, title: x.title, date: d, major: x.major }) }
    if (clock && d === clock) {
      const r = open[0]
      const s = runningSeason(st)!
      const plan = nightPlanFor(s, r)
      const session = d === practiceDay(r.date) ? 'practice' : d === qualifyingDay(r.date) ? 'qualifying' : 'race'
      const c = roundConditions(s, r, session)
      reason = 'race'
      const title = session === 'practice' ? 'Friday practice · R' + r.index + ' ' + r.track.name : session === 'qualifying' ? 'Saturday qualifying · R' + r.index + ' ' + r.track.name : 'Sunday race · R' + r.index + ' ' + r.track.name
      stoppedOn = { id: 'race:' + r.id, date: d, kind: 'race', major: true, title, detail: seriesName(st, s.series), seasonId: s.id, roundId: r.id, series: s.series, track: r.track.name, timeOfDay: c.timeOfDay, eventName: plan.eventName, startMin: c.startMin, forecast: forecastLine(c), conditions: c, status: 'today' }
      break
    }
    const major = due.find((x) => x.major)
    if (major && pause && mode.kind !== 'nextRace' && mode.kind !== 'day') {
      reason = major.kind === 'email' ? 'email' : 'news'
      stoppedOn = { id: major.id, date: d, kind: major.kind, major: true, title: major.title, detail: major.from, cat: major.cat, seasonId: major.seasonId, roundId: major.roundId, series: major.series, timeOfDay: major.night, status: 'arrived' }
      break
    }
  }
  if (mode.kind === 'nextMajor' && reason === 'target') reason = 'quiet'
  const days = daysBetween(from, d)
  const emails = arrived.filter((a) => a.kind === 'email').length, stories = arrived.length - emails
  const what = (emails ? emails + ' email' + (emails > 1 ? 's' : '') : '') + (emails && stories ? ' and ' : '') + (stories ? stories + ' news stor' + (stories > 1 ? 'ies' : 'y') : '')
  const stopTxt = reason === 'race' ? 'Stopped for race day: ' + stoppedOn!.title + (stoppedOn!.timeOfDay && stoppedOn!.timeOfDay !== 'day' ? ' (' + TIME_OF_DAY_LABEL[stoppedOn!.timeOfDay] + ', ' + fmtClock(stoppedOn!.startMin ?? 0) + ')' : '') + '.'
    : reason === 'email' ? 'Paused on a major email: ' + stoppedOn!.title + '.' : reason === 'news' ? 'Paused on major news: ' + stoppedOn!.title + '.'
    : reason === 'quiet' ? 'Nothing major in the next ' + MAX_SIM_DAYS + ' days.' : 'Reached ' + fmtDay(d) + '.'
  const report: SimReport = { id: 'sim-' + from + '-' + d + '-' + (cal.reports.length + 1), mode: mode.kind, from, to: d, days, reason, stoppedOn, arrived, message: SIM_LABEL[mode.kind] + ': ' + days + ' day' + (days === 1 ? '' : 's') + ' (' + fmtDay(from, { day: 'numeric', month: 'short' }) + ' → ' + fmtDay(d, { day: 'numeric', month: 'short' }) + '). ' + stopTxt + (what ? ' Arrived: ' + what + '.' : ' Nothing new arrived.') }
  const state = { ...st, calendar: { ...cal, date: d, triggered, reports: [report, ...cal.reports].slice(0, REPORT_CAP) } }
  return { state, report }
}

/** Travel the calendar to a day (entering a round early moves the career to its race day). No-op when already there or later. */
export function advanceCalendarTo<T extends CareerState>(st: T, day: string): { state: T; report: SimReport | null } {
  const s = syncCalendar(st)
  if (!s.started || dayOf(day) <= calendarDate(s)) return { state: s, report: null }
  // the round being entered is the target, so the race-day stop lands exactly on it
  const r = simulateCalendar({ ...s, seasons: s.seasons }, { kind: 'toDate', date: dayOf(day) }, { pauseOnMajor: false })
  return { state: r.state, report: r.report }
}

/** After a session finishes, the calendar moves to the next session day. The race itself leaves the clock on Sunday. */
export function calendarAfterSession<T extends CareerState>(st: T, roundId: string): T {
  const found = st.seasons.flatMap((s) => s.rounds).find((r) => r.id === roundId)
  if (!found || !st.calendar) return st
  const clock = weekendClockDay(found)
  return clock > st.calendar.date ? { ...st, calendar: { ...st.calendar, date: clock } } : repairWeekendClock(st) as T
}

/** Skip optional Friday practice and move the calendar to Saturday qualifying. */
export function skipPractice<T extends CareerState>(st: T, roundId: string): T {
  const found = st.seasons.flatMap((s) => s.rounds).find((r) => r.id === roundId)
  if (!found) throw new CareerError('Round not found.')
  if (found.practice || found.practiceSkipped) throw new CareerError('Practice is already done or skipped.')
  const next = { ...st, seasons: st.seasons.map((s) => ({ ...s, rounds: s.rounds.map((r) => r.id === roundId ? { ...r, practiceSkipped: true } : r) })) }
  return calendarAfterSession(next, roundId)
}

/** After a race weekend is settled the calendar sits on (at least) its race day. */
export function calendarAfterRound<T extends CareerState>(st: T, roundDate: string): T {
  if (!st.calendar) return st
  const d = dayOf(roundDate)
  return d > st.calendar.date ? { ...st, calendar: { ...st.calendar, date: d } } : st
}
