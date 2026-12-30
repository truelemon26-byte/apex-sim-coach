// v1.5.11 race conditions: night / dusk-to-night races, calendar-matched seasons and Pure weather (request t553u:
// "add night time races and events and ensure pure handles the weather and apply seasons instead of live weather to match the
// racing calendar").
//
// Pure functions only. Everything a career launch needs to describe its conditions to Assetto Corsa + Custom Shaders Patch:
//  • the season (Spring / Summer / Autumn / Winter) from the career calendar date and the track's hemisphere,
//  • the local sunset / nightfall for that date and place (NOAA solar position, ±2 min), so a "night race" is really dark,
//  • a season-weighted Pure weather (CSP weather type 0..32 + the closest installed weather preset folder),
//  • ambient / road temperature, humidity, pressure and wind for the season, time of day and weather,
//  • the race.ini keys CSP reads from a launcher ([LIGHTING] __CM_UNCLAMPED_SUN_ANGLE, __CM_DATE, __CM_DATE_USE_TIME,
//    __CM_WEATHER_TYPE, __CM_WEATHER_CONTROLLER, __CM_WEATHER_HUMIDITY, __CM_WEATHER_PRESSURE, __TRACK_GEOTAG_LAT/LONG,
//    __TRACK_TIMEZONE_BASE_OFFSET / _DTS / _OFFSET; data_manifest.ini advertises CONDITIONS_24H, CONDITIONS_SPECIFIC_DATE and
//    WEATHERFX_LAUNCHER_CONTROLLED). The weather controller is always "base": the launcher's (calendar) conditions, never a
//    live real-world weather feed.
//  • Pure as the WeatherFX implementation: Documents\Assetto Corsa\cfg\extension\weather_fx.ini [BASIC] IMPLEMENTATION=pure
//    (Pure install guide: "select the Pure weather script"), headlights switched with the AI at night
//    ([MISCELLANEOUS] SWITCH_HEADLIGHTS_WITH_AI=1) and CSP seasonal track adjustments on (track_adjustments.ini [SEASONS]).
import type { SeriesId, TrackType } from './catalog'
import { isRallySeries } from './fourByFour'

export type TimeOfDay = 'day' | 'dusk' | 'night'
export type ClimateSeason = 'spring' | 'summer' | 'autumn' | 'winter'
export const SEASON_LABEL: Record<ClimateSeason, string> = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' }
export const TIME_OF_DAY_LABEL: Record<TimeOfDay, string> = { day: 'Day', dusk: 'Dusk-to-Night', night: 'Night' }

/** The weather controller written for every career launch. "base" = the launcher's conditions (CSP); live / real weather is never used. */
export const CAREER_WEATHER_CONTROLLER = 'base'
export const PURE = {
  name: 'Pure',
  author: 'Peter Boese',
  implementation: 'pure',
  /** Pure installs its WeatherFX script here (relative to the AC root) */
  scriptDir: 'extension/weather/pure',
  minCsp: '0.1.76',
  liveWeather: false as const
}

// ───────────────────────── geography

type Dst = 'eu' | 'us' | 'south' | null
interface Geo { lat: number; lon: number; tz: number; dst: Dst; place: string }
/** Country → representative circuit coordinates, standard UTC offset (h) and daylight-saving rule. */
const GEO: Record<string, Geo> = {
  GB: { lat: 52.07, lon: -1.02, tz: 0, dst: 'eu', place: 'Silverstone, UK' }, IE: { lat: 53.3, lon: -6.3, tz: 0, dst: 'eu', place: 'Mondello, IE' },
  IT: { lat: 43.99, lon: 11.37, tz: 1, dst: 'eu', place: 'Mugello, IT' }, AT: { lat: 47.22, lon: 14.76, tz: 1, dst: 'eu', place: 'Spielberg, AT' },
  DE: { lat: 50.33, lon: 6.95, tz: 1, dst: 'eu', place: 'Nürburg, DE' }, BE: { lat: 50.44, lon: 5.97, tz: 1, dst: 'eu', place: 'Spa, BE' },
  NL: { lat: 52.39, lon: 4.54, tz: 1, dst: 'eu', place: 'Zandvoort, NL' }, FR: { lat: 46.86, lon: 3.16, tz: 1, dst: 'eu', place: 'Magny-Cours, FR' },
  ES: { lat: 41.57, lon: 2.26, tz: 1, dst: 'eu', place: 'Montmeló, ES' }, PT: { lat: 37.23, lon: -8.63, tz: 0, dst: 'eu', place: 'Portimão, PT' },
  MC: { lat: 43.73, lon: 7.42, tz: 1, dst: 'eu', place: 'Monaco' }, HU: { lat: 47.58, lon: 19.25, tz: 1, dst: 'eu', place: 'Mogyoród, HU' },
  CZ: { lat: 49.2, lon: 16.45, tz: 1, dst: 'eu', place: 'Brno, CZ' }, PL: { lat: 52.0, lon: 19.0, tz: 1, dst: 'eu', place: 'Poznań, PL' },
  SE: { lat: 57.8, lon: 13.0, tz: 1, dst: 'eu', place: 'Anderstorp, SE' }, NO: { lat: 59.9, lon: 10.7, tz: 1, dst: 'eu', place: 'Rudskogen, NO' },
  FI: { lat: 61.0, lon: 25.0, tz: 2, dst: 'eu', place: 'Ahvenisto, FI' }, DK: { lat: 56.0, lon: 9.0, tz: 1, dst: 'eu', place: 'Jyllandsringen, DK' },
  CH: { lat: 46.8, lon: 8.2, tz: 1, dst: 'eu', place: 'Switzerland' }, SK: { lat: 48.05, lon: 17.6, tz: 1, dst: 'eu', place: 'Slovakiaring, SK' },
  SI: { lat: 46.0, lon: 14.5, tz: 1, dst: 'eu', place: 'Slovenia' }, HR: { lat: 45.5, lon: 15.5, tz: 1, dst: 'eu', place: 'Grobnik, HR' },
  GR: { lat: 38.0, lon: 23.7, tz: 2, dst: 'eu', place: 'Greece' }, TR: { lat: 40.95, lon: 29.4, tz: 3, dst: null, place: 'Istanbul, TR' },
  RU: { lat: 55.75, lon: 37.6, tz: 3, dst: null, place: 'Moscow, RU' }, US: { lat: 36.58, lon: -121.75, tz: -8, dst: 'us', place: 'Monterey, US' },
  CA: { lat: 44.05, lon: -78.68, tz: -5, dst: 'us', place: 'Bowmanville, CA' }, MX: { lat: 19.4, lon: -99.09, tz: -6, dst: null, place: 'Mexico City, MX' },
  BR: { lat: -23.7, lon: -46.7, tz: -3, dst: null, place: 'Interlagos, BR' }, AR: { lat: -34.69, lon: -58.46, tz: -3, dst: null, place: 'Buenos Aires, AR' },
  CL: { lat: -33.4, lon: -70.6, tz: -4, dst: 'south', place: 'Santiago, CL' }, UY: { lat: -34.9, lon: -56.2, tz: -3, dst: null, place: 'Uruguay' },
  AU: { lat: -37.85, lon: 144.97, tz: 10, dst: 'south', place: 'Melbourne, AU' }, NZ: { lat: -37.35, lon: 175.15, tz: 12, dst: 'south', place: 'Hampton Downs, NZ' },
  ZA: { lat: -26.0, lon: 28.07, tz: 2, dst: null, place: 'Kyalami, ZA' }, JP: { lat: 34.84, lon: 136.54, tz: 9, dst: null, place: 'Suzuka, JP' },
  CN: { lat: 31.34, lon: 121.22, tz: 8, dst: null, place: 'Shanghai, CN' }, KR: { lat: 34.73, lon: 126.42, tz: 9, dst: null, place: 'Yeongam, KR' },
  SG: { lat: 1.29, lon: 103.86, tz: 8, dst: null, place: 'Marina Bay, SG' }, MY: { lat: 2.76, lon: 101.73, tz: 8, dst: null, place: 'Sepang, MY' },
  TH: { lat: 14.96, lon: 103.08, tz: 7, dst: null, place: 'Buriram, TH' }, ID: { lat: -6.2, lon: 106.8, tz: 7, dst: null, place: 'Jakarta, ID' },
  IN: { lat: 28.35, lon: 77.53, tz: 5.5, dst: null, place: 'Greater Noida, IN' }, AE: { lat: 24.47, lon: 54.6, tz: 4, dst: null, place: 'Yas Marina, AE' },
  BH: { lat: 26.03, lon: 50.51, tz: 3, dst: null, place: 'Sakhir, BH' }, QA: { lat: 25.49, lon: 51.45, tz: 3, dst: null, place: 'Lusail, QA' },
  SA: { lat: 21.63, lon: 39.1, tz: 3, dst: null, place: 'Jeddah, SA' }, AZ: { lat: 40.37, lon: 49.85, tz: 4, dst: null, place: 'Baku, AZ' }
}
/** Where a track is for the sun and the seasons. Unknown / missing country = the UK (where Apex careers start). */
export function geoFor(country?: string | null): Geo & { known: boolean; country: string } {
  const c = (country ?? '').toUpperCase().trim()
  const g = GEO[c]
  return g ? { ...g, known: true, country: c } : { ...GEO.GB, known: false, country: c || 'GB' }
}
export const hemisphereOf = (country?: string | null): 'north' | 'south' => (geoFor(country).lat < 0 ? 'south' : 'north')

// ───────────────────────── dates

/** "YYYY-MM-DD" (UTC calendar day) of an ISO string / Date. */
export const dayOf = (d: string | Date): string => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date(d).toISOString().slice(0, 10))
export const addDays = (day: string, n: number): string => new Date(Date.parse(dayOf(day) + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
/** 0 = Sunday … 6 = Saturday, on the UTC calendar day. */
export const utcWeekday = (day: string): number => new Date(dayOf(day) + 'T12:00:00Z').getUTCDay()
/** The Sunday the race is held. A Sunday stays put; any other day moves forward to Sunday. */
export function raceSunday(date: string): string {
  const d = dayOf(date)
  const dow = utcWeekday(d)
  return dow === 0 ? d : addDays(d, 7 - dow)
}
export type WeekendSession = 'practice' | 'qualifying' | 'race' | 'stage'
/** Practice is always the Friday before the race, qualifying the Saturday, and the race (or rally stages) the Sunday. */
export function weekendSessionDate(date: string, session: WeekendSession): string {
  const sunday = raceSunday(date)
  if (session === 'practice') return addDays(sunday, -2)
  if (session === 'qualifying') return addDays(sunday, -1)
  return sunday
}
export const WEEKEND_DAY_NAME: Record<WeekendSession, 'Friday' | 'Saturday' | 'Sunday'> = {
  practice: 'Friday', qualifying: 'Saturday', race: 'Sunday', stage: 'Sunday'
}
export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(dayOf(b) + 'T00:00:00Z') - Date.parse(dayOf(a) + 'T00:00:00Z')) / 86400000)
export const fmtDay = (day: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) => new Date(dayOf(day) + 'T12:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })
export const fmtClock = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }
const ymd = (day: string) => { const [y, m, d] = dayOf(day).split('-').map(Number); return { y, m, d } }
const nthSunday = (y: number, month: number, n: number) => { const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + (n - 1) * 7 }
const lastSunday = (y: number, month: number) => { const last = new Date(Date.UTC(y, month, 0)); return last.getUTCDate() - last.getUTCDay() }
/** Daylight saving on that local date (EU: last Sun Mar → last Sun Oct; US: 2nd Sun Mar → 1st Sun Nov; south: 1st Sun Oct → 1st Sun Apr). */
export function dstOn(rule: Dst, day: string): boolean {
  if (!rule) return false
  const { y, m, d } = ymd(day)
  const key = m * 100 + d
  if (rule === 'eu') return key >= 300 + lastSunday(y, 3) && key < 1000 + lastSunday(y, 10)
  if (rule === 'us') return key >= 300 + nthSunday(y, 3, 2) && key < 1100 + nthSunday(y, 11, 1)
  return key >= 1000 + nthSunday(y, 10, 1) || key < 400 + nthSunday(y, 4, 1)
}

/** Meteorological season for a calendar day in a hemisphere (Mar–May spring in the north = Sep–Nov in the south). */
export function seasonFor(day: string, hemisphere: 'north' | 'south' = 'north'): ClimateSeason {
  const { m } = ymd(day)
  const north: ClimateSeason = m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'
  if (hemisphere === 'north') return north
  return ({ spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' } as const)[north]
}

// ───────────────────────── the sun (NOAA general solar position, accurate to a couple of minutes)

const rad = Math.PI / 180
/** Local clock minutes when the sun crosses \`zenithDeg\` (90.833 sunset, 96 civil dusk, 102 nautical dusk). null = it never does that day. */
export function sunEventMin(day: string, lat: number, lon: number, utcOffsetH: number, zenithDeg: number, which: 'rise' | 'set'): number | null {
  const { y, m, d } = ymd(day)
  const n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000)
  const g = (2 * Math.PI / 365) * (n - 1)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const x = Math.cos(zenithDeg * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)
  if (x > 1 || x < -1) return null
  const ha = Math.acos(x) / rad
  const utc = which === 'rise' ? 720 - 4 * (lon + ha) - eq : 720 - 4 * (lon - ha) - eq
  return utc + utcOffsetH * 60
}
export interface SunTimes { sunrise: number | null; sunset: number | null; civilDusk: number | null; nightfall: number | null; utcOffsetH: number; dst: boolean }
/** Local sunrise / sunset / civil dusk / nightfall (nautical dusk) for a track's country on a calendar day. */
export function sunTimes(day: string, country?: string | null): SunTimes {
  const g = geoFor(country)
  const dst = dstOn(g.dst, day)
  const off = g.tz + (dst ? 1 : 0)
  return { sunrise: sunEventMin(day, g.lat, g.lon, off, 90.833, 'rise'), sunset: sunEventMin(day, g.lat, g.lon, off, 90.833, 'set'), civilDusk: sunEventMin(day, g.lat, g.lon, off, 96, 'set'), nightfall: sunEventMin(day, g.lat, g.lon, off, 102, 'set'), utcOffsetH: off, dst }
}

// ───────────────────────── seeded helpers (no engine import: engine.ts imports this module's migration)

export const hashStr = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export function seeded(seed: string) { let a = hashStr(seed) || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const roundUp = (min: number, step = 15) => Math.ceil(min / step) * step

// ───────────────────────── night & dusk events

/** Named night / twilight events. The name is the round's special-event title on the calendar, planner and briefing. */
const NIGHT_EVENT_NAMES = ['Floodlit Night Masters', 'Midnight Sprint', 'Under the Lights Classic', 'Night Trophy', 'After Dark Invitational', 'Starlight Challenge']
const DUSK_EVENT_NAMES = ['Twilight Trophy', 'Sunset Showdown', 'Dusk till Dark', 'Golden Hour Sprint']
const STREET_NIGHT = ['Midnight Street Sprint', 'City Lights Grand Prix', 'Neon Streets Night Race']
const ENDURANCE_NIGHT = ['Endurance Night Round', 'Twilight to Midnight Enduro', 'Night Shift 2-Hour']
const KART_NIGHT = ['Floodlit Kart Night', 'Kart Night Finals']
const RALLY_NIGHT = ['Twilight Super Special', 'Night Stage Shootout']

export interface NightPlan { timeOfDay: TimeOfDay; /** special event title for night / dusk rounds */ eventName: string | null; /** floodlit circuit (night) */ floodlit: boolean }
interface RoundLike { id: string; index: number; track: { type: TrackType; country?: string; name: string; key?: string } }

/**
 * Which rounds of a season run at night or dusk. Deterministic per season + round (same calendar every time it is read).
 * Every circuit season of 4+ rounds has at least one full night race and one dusk-to-night race; street circuits and the
 * Endurance series get extra night rounds; kart series get a floodlit kart night; rally keeps daylight stages except a
 * twilight super-special on the final round.
 */
export function nightPlanFor(season: { id: string; series: SeriesId | string; rounds: { length: number } }, round: RoundLike): NightPlan {
  const n = season.rounds.length
  const h = hashStr(season.id + '|' + season.series + '|night')
  const pick = (names: string[], salt: string) => names[hashStr(season.id + round.id + salt) % names.length]
  // First half of the season is daylight; the second half is the same tracks at night (never consecutive).
  const half = Math.ceil(n / 2)
  if (round.index > half) {
    const street = round.track.type === 'street'
    const endurance = season.series === 'endurance'
    return { timeOfDay: 'night', eventName: street ? pick(STREET_NIGHT, 's') : endurance ? pick(ENDURANCE_NIGHT, 'e') : season.series === 'kart' ? pick(KART_NIGHT, 'k') : isRallySeries(season.series) ? pick(RALLY_NIGHT, 'r') : pick(NIGHT_EVENT_NAMES, 'n'), floodlit: true }
  }
  // first half is always daylight
  return { timeOfDay: 'day', eventName: null, floodlit: false }
  // unreachable: old per-round night logic kept below for reference but never runs
  if (false && season.series === 'rally') return { timeOfDay: 'day', eventName: null, floodlit: false }
  const street = round.track.type === 'street'
  if (n < 2) return street ? { timeOfDay: 'night', eventName: pick(STREET_NIGHT, 's'), floodlit: true } : { timeOfDay: 'day', eventName: null, floodlit: false }
  // never the opening round; the night slot sits in the second half, the dusk slot in the first half
  const nightIdx = Math.max(2, Math.ceil(n / 2) + 1 + (h % Math.max(1, Math.floor(n / 2))))
  const duskIdx = 2 + ((h >>> 8) % Math.max(1, Math.ceil(n / 2) - 1))
  const endurance = season.series === 'endurance'
  if (round.index === Math.min(n, nightIdx)) return { timeOfDay: 'night', eventName: street ? pick(STREET_NIGHT, 's') : endurance ? pick(ENDURANCE_NIGHT, 'e') : season.series === 'kart' ? pick(KART_NIGHT, 'k') : pick(NIGHT_EVENT_NAMES, 'n'), floodlit: true }
  if (n >= 4 && round.index === duskIdx && duskIdx !== Math.min(n, nightIdx)) return { timeOfDay: 'dusk', eventName: endurance ? pick(ENDURANCE_NIGHT, 'e') : pick(DUSK_EVENT_NAMES, 'd'), floodlit: false }
  if (round.index > 1 && street && (hashStr(season.id + round.id + 'street') % 3 === 0)) return { timeOfDay: 'night', eventName: pick(STREET_NIGHT, 's'), floodlit: true }
  if (round.index > 1 && endurance && round.index % 2 === 0) return { timeOfDay: 'dusk', eventName: pick(ENDURANCE_NIGHT, 'e'), floodlit: false }
  return { timeOfDay: 'day', eventName: null, floodlit: false }
}

/** Rival challenges ("special events" outside the season): about one in four is a night duel. */
export function challengeTimeOfDay(challengeId: string): TimeOfDay {
  const h = hashStr(challengeId + '|night') % 8
  return h < 2 ? 'night' : h === 2 ? 'dusk' : 'day'
}

/** Local start time of a session for a night plan on a given day (minutes since midnight), and AC's TIME_MULT. */
export function startTimeFor(tod: TimeOfDay, day: string, country: string | null | undefined, session: 'practice' | 'qualifying' | 'race' | 'stage' | 'other', seed: string, dayDefault = 14 * 60): { startMin: number; timeMult: number; note: string | null } {
  if (tod === 'day') return { startMin: dayDefault, timeMult: 1, note: null }
  const sun = sunTimes(day, country)
  const sunset = sun.sunset ?? 21 * 60
  if (tod === 'dusk') {
    // race starts ~20 min before sunset and runs at 2× time so it finishes in the dark
    const race = roundUp(sunset - 20)
    const startMin = session === 'practice' ? race - 120 : session === 'qualifying' ? race - 60 : race
    return { startMin: Math.max(8 * 60, startMin), timeMult: session === 'race' || session === 'stage' ? 2 : 1, note: 'Starts in the last of the daylight; the sun sets during the race (2× time).' }
  }
  // night: planned 20:30–22:00, never before nightfall, never after 23:30
  const planned = [20 * 60 + 30, 21 * 60, 21 * 60 + 30, 22 * 60][hashStr(seed) % 4]
  const dark = sun.nightfall ?? sun.civilDusk ?? sunset + 60
  let race = Math.max(planned, roundUp(dark))
  let note: string | null = null
  if (race > 23 * 60 + 30) { race = 23 * 60 + 30; note = 'Midsummer this far north: the sky never gets fully dark. Floodlights on.' }
  if (sun.sunset == null && (sun.sunrise == null)) note = 'Polar day/night at this latitude.'
  const startMin = session === 'practice' ? race - 120 : session === 'qualifying' ? race - 60 : race
  return { startMin, timeMult: 1, note }
}

// ───────────────────────── Pure weather

export type PureWeatherKind = 'clear' | 'few_clouds' | 'scattered' | 'broken' | 'overcast' | 'mist' | 'fog' | 'drizzle' | 'light_rain' | 'rain'
/** CSP weather types (ac.WeatherType: OpenWeatherMap order, 0..32) that Pure renders when the launcher sets __CM_WEATHER_TYPE. */
export const PURE_WEATHER: Record<PureWeatherKind, { label: string; cspType: number; match: RegExp[]; wet: boolean; roadGain: number; cloud: number }> = {
  clear: { label: 'Clear', cspType: 15, match: [/(^|_)01_clear$/i, /sol_01/i, /^3_clear$/i, /(^|_)clear$/i], wet: false, roadGain: 12, cloud: 0 },
  few_clouds: { label: 'Few clouds', cspType: 16, match: [/few_clouds/i, /sol_02/i, /mid_clear/i], wet: false, roadGain: 10, cloud: 0.15 },
  scattered: { label: 'Scattered clouds', cspType: 17, match: [/scattered/i, /sol_03/i, /light_clouds/i], wet: false, roadGain: 8, cloud: 0.35 },
  broken: { label: 'Broken clouds', cspType: 18, match: [/broken/i, /sol_05/i, /mid_clouds/i], wet: false, roadGain: 5, cloud: 0.6 },
  overcast: { label: 'Overcast', cspType: 19, match: [/overcast/i, /sol_06/i, /heavy_clouds/i], wet: false, roadGain: 3, cloud: 0.9 },
  mist: { label: 'Mist', cspType: 21, match: [/mist/i, /light_fog/i], wet: false, roadGain: 2, cloud: 0.8 },
  fog: { label: 'Fog', cspType: 20, match: [/(^|_)fog$/i, /heavy_fog/i, /(^|_)fog/i], wet: false, roadGain: 1, cloud: 1 },
  drizzle: { label: 'Light drizzle', cspType: 3, match: [/light_drizzle/i, /drizzle/i], wet: true, roadGain: 1, cloud: 1 },
  light_rain: { label: 'Light rain', cspType: 6, match: [/light_rain/i, /drizzle/i], wet: true, roadGain: 0, cloud: 1 },
  rain: { label: 'Rain', cspType: 7, match: [/(^|_)rain$/i, /sol_32/i, /light_rain/i], wet: true, roadGain: 0, cloud: 1 }
}
/** Season weights (%) for a temperate track. Dry weather dominates; wet weather only where the preset is installed. */
const SEASON_WEIGHTS: Record<ClimateSeason, Partial<Record<PureWeatherKind, number>>> = {
  spring: { clear: 20, few_clouds: 22, scattered: 20, broken: 14, overcast: 10, mist: 4, drizzle: 6, light_rain: 4 },
  summer: { clear: 38, few_clouds: 26, scattered: 18, broken: 9, overcast: 4, drizzle: 3, light_rain: 2 },
  autumn: { clear: 12, few_clouds: 16, scattered: 18, broken: 18, overcast: 14, mist: 8, fog: 3, drizzle: 6, light_rain: 5 },
  winter: { clear: 16, few_clouds: 14, scattered: 14, broken: 16, overcast: 20, mist: 8, fog: 5, drizzle: 4, light_rain: 3 }
}
/** Fallback order when the season's pick has no installed preset folder. */
const NEAREST: Record<PureWeatherKind, PureWeatherKind[]> = {
  clear: ['few_clouds', 'scattered'], few_clouds: ['clear', 'scattered'], scattered: ['few_clouds', 'broken', 'clear'], broken: ['scattered', 'overcast', 'few_clouds'], overcast: ['broken', 'scattered'],
  mist: ['fog', 'overcast', 'broken'], fog: ['mist', 'overcast'], drizzle: ['light_rain', 'overcast'], light_rain: ['drizzle', 'rain', 'overcast'], rain: ['light_rain', 'drizzle', 'overcast']
}
export function presetFor(kind: PureWeatherKind, weathers: string[]): string | null {
  for (const re of PURE_WEATHER[kind].match) { const w = weathers.find((x) => re.test(x)); if (w) return w }
  return null
}

/** Season-appropriate Pure weather for a launch (seeded), mapped to an installed preset folder for the [WEATHER] NAME. */
export function pureWeatherFor(season: ClimateSeason, seed: string, weathers: string[], o: { dryOnly?: boolean; tropical?: boolean } = {}): { kind: PureWeatherKind; preset: string | null; requested: PureWeatherKind } {
  const w = { ...SEASON_WEIGHTS[season] }
  if (o.dryOnly) { delete w.drizzle; delete w.light_rain; delete w.rain }
  if (o.tropical) { w.fog = 0; w.mist = 0 }
  const entries = Object.entries(w).filter(([, v]) => (v ?? 0) > 0) as [PureWeatherKind, number][]
  const total = entries.reduce((a, [, v]) => a + v, 0)
  let x = seeded(seed + '|pure')() * total
  let requested: PureWeatherKind = entries[0][0]
  for (const [k, v] of entries) { if ((x -= v) <= 0) { requested = k; break } }
  // wet weather only when a wet preset is really installed (so AC's own track grip matches what Pure draws)
  for (const k of [requested, ...NEAREST[requested]]) { const p = presetFor(k, weathers); if (p) return { kind: k, preset: p, requested } }
  const dry = PURE_WEATHER[requested].wet ? 'overcast' : requested
  return { kind: dry, preset: null, requested }
}

// ───────────────────────── climate

const SEASON_BASE: Record<ClimateSeason, number> = { winter: 6, spring: 14, summer: 23, autumn: 14 }
/** Ambient °C for the season at a latitude band, the time of day and the weather. */
export function climateFor(season: ClimateSeason, lat: number, tod: TimeOfDay, kind: PureWeatherKind, seed: string): { ambientC: number; roadC: number; humidity: number; pressure: number; windKmh: [number, number]; windDeg: number } {
  const r = seeded(seed + '|climate')
  const a = Math.abs(lat)
  let amb = SEASON_BASE[season] + (a < 15 ? 0 : a < 30 ? 8 : a < 40 ? 4 : a < 50 ? 0 : a < 56 ? -2 : -5) + (r() - 0.5) * 4
  if (a < 15) amb = 29 + (r() - 0.5) * 3 // tropics: no real seasons
  amb += tod === 'night' ? -6 : tod === 'dusk' ? -3 : 0
  amb += kind === 'overcast' || kind === 'broken' ? -1.5 : PURE_WEATHER[kind].wet ? -3 : kind === 'fog' || kind === 'mist' ? -2 : 0
  const ambientC = Math.max(2, Math.min(38, Math.round(amb)))
  const gain = tod === 'night' ? 1 : tod === 'dusk' ? Math.round(PURE_WEATHER[kind].roadGain * 0.4) : PURE_WEATHER[kind].roadGain + (season === 'summer' ? 4 : season === 'winter' ? -3 : 0)
  const roadC = Math.max(ambientC, Math.min(55, ambientC + Math.max(0, gain)))
  const humidity = Math.round(Math.min(98, (PURE_WEATHER[kind].wet ? 88 : kind === 'fog' || kind === 'mist' ? 94 : 50 + PURE_WEATHER[kind].cloud * 30) + (tod === 'night' ? 8 : 0) + (r() - 0.5) * 6))
  const pressure = Math.round(PURE_WEATHER[kind].wet ? 1002 + r() * 6 : 1010 + PURE_WEATHER[kind].cloud * -8 + r() * 12)
  const base = season === 'winter' || season === 'autumn' ? 10 : 5
  const windMin = Math.round(base + r() * 6 + (PURE_WEATHER[kind].wet ? 6 : 0))
  return { ambientC, roadC, humidity, pressure, windKmh: [windMin, windMin + Math.round(4 + r() * 8)], windDeg: Math.round(r() * 359) }
}

// ───────────────────────── the full conditions for a launch

export interface RaceConditions {
  /** calendar day of the session (career calendar) */
  date: string
  season: ClimateSeason
  hemisphere: 'north' | 'south'
  timeOfDay: TimeOfDay
  eventName: string | null
  floodlit: boolean
  /** local start time, minutes since midnight */
  startMin: number
  timeMult: number
  sunset: number | null
  nightfall: number | null
  weather: { kind: PureWeatherKind; label: string; cspType: number; preset: string | null; requested: PureWeatherKind }
  ambientC: number
  roadC: number
  humidity: number
  pressure: number
  windKmh: [number, number]
  windDeg: number
  geo: { lat: number; lon: number; place: string; known: boolean; tzBaseSec: number; tzOffsetSec: number; dst: boolean }
  /** always true: Pure (CSP WeatherFX) renders the weather */
  pure: true
  /** always false: never a live real-world weather feed */
  liveWeather: false
  controller: typeof CAREER_WEATHER_CONTROLLER
  headlights: boolean
  note: string | null
}

export function conditionsFor(o: { date: string; country?: string | null; timeOfDay: TimeOfDay; eventName?: string | null; floodlit?: boolean; session: 'practice' | 'qualifying' | 'race' | 'stage' | 'other'; seed: string; weathers: string[]; dayStartMin?: number; dryOnly?: boolean }): RaceConditions {
  const date = dayOf(o.date)
  const g = geoFor(o.country)
  const hemisphere = g.lat < 0 ? 'south' : 'north'
  const season = seasonFor(date, hemisphere)
  const t = startTimeFor(o.timeOfDay, date, o.country, o.session, o.seed, o.dayStartMin ?? 14 * 60)
  const w = pureWeatherFor(season, o.seed, o.weathers, { dryOnly: o.dryOnly, tropical: Math.abs(g.lat) < 15 })
  const c = climateFor(season, g.lat, o.timeOfDay, w.kind, o.seed)
  const sun = sunTimes(date, o.country)
  return {
    date, season, hemisphere, timeOfDay: o.timeOfDay, eventName: o.eventName ?? null, floodlit: !!o.floodlit, startMin: t.startMin, timeMult: t.timeMult, sunset: sun.sunset, nightfall: sun.nightfall,
    weather: { kind: w.kind, label: PURE_WEATHER[w.kind].label, cspType: PURE_WEATHER[w.kind].cspType, preset: w.preset, requested: w.requested },
    ...c,
    geo: { lat: g.lat, lon: g.lon, place: g.place, known: g.known, tzBaseSec: Math.round(g.tz * 3600), tzOffsetSec: Math.round(sun.utcOffsetH * 3600), dst: sun.dst },
    pure: true, liveWeather: false, controller: CAREER_WEATHER_CONTROLLER, headlights: o.timeOfDay !== 'day', note: t.note
  }
}

/** One-line forecast used on the calendar, planner and briefing. */
export const forecastLine = (c: Pick<RaceConditions, 'season' | 'weather' | 'ambientC' | 'roadC'>) => SEASON_LABEL[c.season] + ' · ' + c.weather.label + ' · ' + c.ambientC + '°C air / ' + c.roadC + '°C track'

// ───────────────────────── CSP / Pure config files

/** Minimal INI section editor: set key=value in [section], keeping everything else (comments included) as it was. */
export function setIniKeys(text: string, section: string, kv: Record<string, string>): string {
  const lines = text.split(/\r?\n/)
  const want = new Map(Object.entries(kv))
  let start = -1, end = lines.length
  for (let i = 0; i < lines.length; i++) {
    const m = /^\s*\[(.+?)\]\s*$/.exec(lines[i])
    if (!m) continue
    if (start >= 0) { end = i; break }
    if (m[1].trim().toUpperCase() === section.toUpperCase()) start = i
  }
  if (start < 0) {
    const tail = lines.length && lines[lines.length - 1].trim() === '' ? lines.slice(0, -1) : lines
    return [...tail, ...(tail.length ? [''] : []), '[' + section + ']', ...[...want].map(([k, v]) => k + '=' + v), ''].join('\n')
  }
  for (let i = start + 1; i < end; i++) {
    const m = /^\s*([^=;#\s][^=]*?)\s*=/.exec(lines[i])
    if (m && want.has(m[1].toUpperCase())) { lines[i] = m[1] + '=' + want.get(m[1].toUpperCase()); want.delete(m[1].toUpperCase()) }
  }
  let insertAt = end
  while (insertAt > start + 1 && lines[insertAt - 1].trim() === '') insertAt--
  lines.splice(insertAt, 0, ...[...want].map(([k, v]) => k + '=' + v))
  return lines.join('\n')
}
export function readIniKey(text: string, section: string, key: string): string | null {
  let inSec = false
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*\[(.+?)\]\s*$/.exec(raw)
    if (m) { inSec = m[1].trim().toUpperCase() === section.toUpperCase(); continue }
    if (!inSec) continue
    const kv = /^\s*([^=;#\s][^=]*?)\s*=\s*(.*?)\s*$/.exec(raw.replace(/[;#].*$/, ''))
    if (kv && kv[1].toUpperCase() === key.toUpperCase()) return kv[2]
  }
  return null
}
/** A weather controller that pulls live / real-world weather (never used for career events). */
export const isLiveController = (c: string | null | undefined) => !!c && /live|real|owm|openweather|meteo/i.test(c)

/** weather_fx.ini with Pure as the WeatherFX implementation, WeatherFX on, headlights switched with the AI and no live controller. */
export function pureWeatherFxIni(text: string): { text: string; changed: string[] } {
  const changed: string[] = []
  let t = text
  const set = (sec: string, key: string, val: string) => { if ((readIniKey(t, sec, key) ?? '').toLowerCase() !== val.toLowerCase()) { t = setIniKeys(t, sec, { [key]: val }); changed.push('[' + sec + '] ' + key + '=' + val) } }
  set('BASIC', 'ENABLED', '1')
  set('BASIC', 'IMPLEMENTATION', PURE.implementation)
  const ctl = readIniKey(t, 'BASIC', 'CONTROLLER')
  if (isLiveController(ctl)) set('BASIC', 'CONTROLLER', CAREER_WEATHER_CONTROLLER)
  set('MISCELLANEOUS', 'SWITCH_HEADLIGHTS_WITH_AI', '1')
  return { text: t, changed }
}
/** track_adjustments.ini with CSP's seasonal track adjustments on (grass / trees follow the calendar date's season). */
export function seasonalTrackAdjustmentsIni(text: string): { text: string; changed: string[] } {
  if ((readIniKey(text, 'SEASONS', 'ALLOW_ADJUSTMENTS') ?? '') === '1') return { text, changed: [] }
  return { text: setIniKeys(text, 'SEASONS', { ALLOW_ADJUSTMENTS: '1' }), changed: ['[SEASONS] ALLOW_ADJUSTMENTS=1'] }
}

export interface PureStatus { installed: boolean; implementation: string | null; enabled: boolean; controller: string | null; live: boolean; headlightsWithAi: boolean; seasons: boolean; acRoot: string | null; note: string }
export const NO_PURE: PureStatus = { installed: false, implementation: null, enabled: false, controller: null, live: false, headlightsWithAi: false, seasons: false, acRoot: null, note: 'Assetto Corsa not found yet.' }
