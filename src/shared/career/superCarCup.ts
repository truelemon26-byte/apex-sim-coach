// Super Car Cup: an invite-only, one-make supercar cup that plays out like the Clubman Cup (same invitation card flow,
// interleaved rounds, standings, awards and Cup tab), with three levels and higher payouts.
//
//  • National unlocks once the player has been Clubman Cup champion at National, European AND International level
//    (any seasons, any Clubman Cup series).
//  • European unlocks with a National Super Car Cup win; International with a European Super Car Cup win.
//  • Unlocks are permanent and only ever rise: the invitation each season is for the highest unlocked level.
//  • Accepting saves the ladder position (ladder + branch step-up offers); when the cup ends it is restored exactly,
//    so the Super Car Cup never advances or loses career-ladder progress.
import type { LearningLevel } from '../types'
import {
  CUP_CHAMPION_BONUS, CUP_CLEAN_LAP_BONUS, CUP_MIN_ROUNDS, CUP_PRIZE, CUP_ROUNDS, activeCup, cupOf, cupOptions, interleavePlan, superSeasons,
  type CupAwardKind, type CupCarChoice, type CupCarOption, type CupCarResult, type CupOptions, type CupRound, type CupSeason,
  type CupState, type SuperCupLevel, type SuperCupState
} from './cup'
import type { CareerCar } from './catalog'
import { news, rng, type CareerState, type Rival, type Season } from './engine'
import { inferRegion, inRegion, type RegionId } from './regions'
import { levelForRegion } from './branches'
import { acModelFor } from './careerLaunch'
import type { CarLink } from './mapping'
import type { InstalledAcCar } from './grid'
import { mixCalendar, type PoolTrack } from './tracks'
import { suitableForSeries } from './suitability'
import { fullLengthOnly } from './eventFormat'

export const SUPER_CUP_LEVELS: SuperCupLevel[] = ['national', 'european', 'international']
export const SUPER_CUP_LEVEL_LABEL: Record<SuperCupLevel, string> = { national: 'National', european: 'European', international: 'International' }
export const SUPER_CUP_BRAND = 'Super Car Cup'
export const superCupBrand = (level: SuperCupLevel) => `${SUPER_CUP_LEVEL_LABEL[level]} ${SUPER_CUP_BRAND}`
/** Payout multiplier over the Clubman Cup, rising by level (all above the Clubman Cup). */
export const SUPER_CUP_PAY_SCALE: Record<SuperCupLevel, number> = { national: 1.5, european: 2, international: 2.5 }
export const superCupPrizeTable = (level: SuperCupLevel) => CUP_PRIZE.map((p) => Math.round(p * SUPER_CUP_PAY_SCALE[level]))
export const superCupChampionBonus = (level: SuperCupLevel) => CUP_CHAMPION_BONUS.map((p) => Math.round(p * SUPER_CUP_PAY_SCALE[level]))
export const superCupCleanLapBonus = (level: SuperCupLevel) => Math.round(CUP_CLEAN_LAP_BONUS * SUPER_CUP_PAY_SCALE[level])
export const superCupAwardId = (level: SuperCupLevel, kind: CupAwardKind) => `super-car-cup/${level}/${kind}`

export const emptySuperCup = (): SuperCupState => ({ unlocked: { national: false, european: false, international: false }, decisions: [], seasons: [], awards: [] })
export const superCupOf = (st: Pick<CareerState, 'cup'>): SuperCupState => ({ ...emptySuperCup(), ...(st.cup?.super ?? {}), unlocked: { ...emptySuperCup().unlocked, ...(st.cup?.super?.unlocked ?? {}) } })
const withSuper = (st: CareerState, f: (s: SuperCupState) => SuperCupState): CareerState => {
  const c: CupState = cupOf(st)
  return { ...st, cup: { ...c, super: f(superCupOf(st)) } }
}
export const activeSuperCup = (st: Pick<CareerState, 'cup'>): CupSeason | undefined => superSeasons(st).find((c) => !c.done)

class SuperCupError extends Error {}
const fail = (m: string): never => { throw new SuperCupError(m) }

// ───────────────────────────── unlocks
const championCup = (c: CupSeason) => c.done && c.finalPosition === 1 && !!c.awardId?.endsWith('/champion')

/** Clubman Cup championships won at each level (the level is the parent season's league). */
export function clubmanCupWinsByLevel(st: CareerState): Record<SuperCupLevel, boolean> {
  const home = st.ladder?.home ?? 'british'
  const wins: Record<SuperCupLevel, boolean> = { national: false, european: false, international: false }
  for (const c of cupOf(st).seasons) {
    if (c.superLevel || !championCup(c)) continue
    const parent = st.seasons.find((s) => s.id === c.seasonId)
    const region = (c.region ?? parent?.region ?? (parent ? inferRegion(parent.rounds) : undefined)) as RegionId | undefined
    wins[levelForRegion(region, home)] = true
  }
  return wins
}

/** Permanent unlocks: stored flags OR derived from results (never lost). */
export function superCupUnlocks(st: CareerState): Record<SuperCupLevel, boolean> {
  const stored = superCupOf(st).unlocked
  const club = clubmanCupWinsByLevel(st)
  const won = (lv: SuperCupLevel) => superSeasons(st).some((c) => c.superLevel === lv && championCup(c))
  const national = stored.national || (club.national && club.european && club.international)
  const european = stored.european || (national && won('national'))
  const international = stored.international || (european && won('european'))
  return { national, european, international }
}
/** The level invited this season: the highest unlocked one (null = not unlocked yet). */
export function superCupInviteLevel(st: CareerState): SuperCupLevel | null {
  const u = superCupUnlocks(st)
  return u.international ? 'international' : u.european ? 'european' : u.national ? 'national' : null
}

/** Writes newly earned unlocks into the save (monotonic). */
export function recordSuperCupUnlocks(st: CareerState): CareerState {
  const u = superCupUnlocks(st)
  const cur = superCupOf(st).unlocked
  if (u.national === cur.national && u.european === cur.european && u.international === cur.international) return st
  return withSuper(st, (s) => ({ ...s, unlocked: u }))
}

// ───────────────────────────── invitation
export type SuperCupInviteState = 'off' | 'locked' | 'none' | 'pending' | 'accepted' | 'declined' | 'late'
export interface SuperCupInvite {
  state: SuperCupInviteState
  level: SuperCupLevel | null
  season?: Season
  remaining: number
  reason: string
  unlocks: Record<SuperCupLevel, boolean>
  clubmanWins: Record<SuperCupLevel, boolean>
}
export function superCupInvite(st: CareerState, opts?: CupOptions): SuperCupInvite {
  const o = cupOptions(opts)
  const unlocks = superCupUnlocks(st)
  const clubmanWins = clubmanCupWinsByLevel(st)
  const level = superCupInviteLevel(st)
  const base = { level, remaining: 0, unlocks, clubmanWins }
  if (!st.started) return { ...base, state: 'none', reason: 'Start your career first.' }
  if (!level) {
    const missing = SUPER_CUP_LEVELS.filter((lv) => !clubmanWins[lv]).map((lv) => SUPER_CUP_LEVEL_LABEL[lv])
    return { ...base, state: 'locked', reason: `Win the Clubman Cup at National, European and International level to be invited to the ${SUPER_CUP_BRAND}. Still to win: ${missing.join(', ')}.` }
  }
  if (!o.invites) return { ...base, state: 'off', reason: 'Cup invitations are switched off in Settings → Career.' }
  const season = st.seasons.find((s) => !s.done)
  if (!season) return { ...base, state: 'none', reason: `The ${superCupBrand(level)} runs alongside your season. Start one from Season planner & logistics.` }
  const remaining = season.rounds.filter((r) => r.status !== 'done').length
  const d = superCupOf(st).decisions.find((x) => x.seasonId === season.id)
  if (d?.status === 'accepted') return { ...base, state: 'accepted', season, remaining, reason: `You are in the ${SUPER_CUP_BRAND} this season.` }
  if (d?.status === 'declined') return { ...base, state: 'declined', season, remaining, reason: 'You declined this season. The invitation comes round again next season.' }
  if (remaining < CUP_MIN_ROUNDS) return { ...base, state: 'late', season, remaining, reason: `Only ${remaining} round${remaining === 1 ? '' : 's'} left this season, too few for a cup calendar. The invitation comes again next season.` }
  return { ...base, state: 'pending', season, remaining, reason: `You have been invited to the ${superCupBrand(level)}.` }
}

// ───────────────────────────── car
/** Preference order: the supercars named for the Clubman Supercar Series first, then the other Kunos stock supercars. */
export const SUPER_CUP_PREFERENCE: RegExp[] = [/ferrari 458/i, /mp4-12c/i, /audi r8/i, /huracan performante/i, /mclaren 570s/i, /mercedes.*sls/i, /nissan gt-r/i, /488/i, /911 gt3 rs/i, /aventador/i]
const SUPER_CUP_CORE = new Set(['sc-nissan-gtr', 'sc-mercedes-sls', 'sc-mclaren-570s', 'sc-audi-r8-plus', 'sc-mclaren-mp412c', 'sc-ferrari-458', 'sc-porsche-911-gt3-rs', 'sc-ferrari-488-gtb', 'sc-lamborghini-huracan-perf', 'sc-lamborghini-aventador-sv'])
export const superCupCarEligible = (car: CareerCar) => car.series === 'supercar'

export function superCupCarOptions(st: Pick<CareerState, 'links' | 'cars'>, o: { cars: CareerCar[]; installed: InstalledAcCar[] }): CupCarOption[] {
  const have = new Set(o.installed.map((c) => c.id.toLowerCase()))
  const out: CupCarOption[] = []
  for (const car of o.cars) {
    if (!superCupCarEligible(car)) continue
    const model = acModelFor(car, st.links[car.id] as CarLink | undefined, 'street')
    if (!model || !have.has(model.toLowerCase())) continue
    const idx = SUPER_CUP_PREFERENCE.findIndex((re) => re.test(car.name))
    const owned = st.cars.find((c) => c.carId === car.id)?.uid ?? null
    // core Clubman Supercar cars before other supercar-class cars
    const rank = (SUPER_CUP_CORE.has(car.id) ? 0 : 100) + (idx < 0 ? SUPER_CUP_PREFERENCE.length : idx)
    out.push({ car, model: model.toLowerCase(), installed: true, owned, rank })
  }
  return out.sort((a, b) => Number(!!b.owned && superCupCarEligible(b.car)) - Number(!!a.owned) || a.rank - b.rank || a.car.price - b.car.price)
}
export function chooseSuperCupCar(st: Pick<CareerState, 'links' | 'cars'>, o: { cars: CareerCar[]; installed: InstalledAcCar[] }): CupCarResult {
  const options = superCupCarOptions(st, o)
  if (!options.length) {
    const need = ['Ferrari 458 Italia', 'McLaren MP4-12C', 'Audi R8 V10 Plus']
    return { ok: false, need, reason: `No supercar installed for the ${SUPER_CUP_BRAND} yet. Install ${need.join(', or ')} (or another supercar), then rescan cars. The invitation stays open.` }
  }
  const best = options[0]
  return { ok: true, loan: !best.owned, options, choice: { carId: best.car.id, name: best.car.name, model: best.model, ownedUid: best.owned } }
}

// ───────────────────────────── decisions
export function declineSuperCup(st: CareerState, at = new Date().toISOString()): CareerState {
  const inv = superCupInvite(st)
  if (inv.state !== 'pending' || !inv.season || !inv.level) fail('There is no Super Car Cup invitation to decline.')
  const s = withSuper(recordSuperCupUnlocks(st), (x) => ({ ...x, decisions: [...x.decisions, { seasonId: inv.season!.id, level: inv.level!, status: 'declined', at }] }))
  return news(s, 'info', `You declined the ${superCupBrand(inv.level!)} invitation. It will be offered again next season.`, undefined, at)
}

export interface SuperCupAcceptOptions { car: CupCarChoice; tracks: PoolTrack[]; level: LearningLevel; skins?: 'varied' | 'identical'; now?: string; seed?: string }

/** Region whose tracks make up a level's calendar. */
const regionForLevel = (lv: SuperCupLevel, home: RegionId): RegionId => (lv === 'national' ? home : lv)

export function acceptSuperCup(st: CareerState, o: SuperCupAcceptOptions): CareerState {
  const at = o.now ?? new Date().toISOString()
  const inv = superCupInvite(st)
  if (inv.state !== 'pending' || !inv.season || !inv.level) fail(inv.state === 'accepted' ? 'You are already in the Super Car Cup this season.' : inv.reason)
  const parent = inv.season!, level = inv.level!
  if (activeSuperCup(st)) fail('Finish the current Super Car Cup first.')
  if (activeCup(st)) fail('Finish the current Clubman Cup season first.')
  const remainingRounds = parent.rounds.filter((r) => r.status !== 'done').sort((a, b) => a.index - b.index)
  const afterMain = interleavePlan(remainingRounds.map((r) => r.index), CUP_ROUNDS[o.level])
  const n = afterMain.length
  if (n < CUP_MIN_ROUNDS) fail(`Only ${n} cup round${n === 1 ? '' : 's'} would fit this season.`)
  const home = (st.ladder?.home ?? 'british') as RegionId
  const region = regionForLevel(level, home)
  const ok = fullLengthOnly(o.tracks.filter((t) => t.sim === 'ac' && !!t.folder && suitableForSeries(t, 'supercar').ok && inRegion(t, region)))
  if (!ok.length) fail(`No installed track fits the ${superCupBrand(level)} in the ${SUPER_CUP_LEVEL_LABEL[level]} region. Install a track pack from Settings → Assetto Corsa track packs.`)
  const used = new Set(parent.rounds.map((r) => r.track.key))
  const fresh = ok.filter((t) => !used.has(t.key))
  const pool = fresh.length >= Math.min(n, 4) ? fresh : ok
  const number = superSeasons(st).length + 1
  const seed = o.seed ?? `${parent.id}|supercup${number}`
  const tracks = mixCalendar(pool, n, rng(`${seed}|calendar`))
  const venue = (idx: number) => parent.rounds.find((r) => r.index === idx)?.track.folder
  const clash = (t: PoolTrack, am: number) => t.folder === venue(am) || t.folder === venue(am + 1)
  for (let i = 0; i < tracks.length; i++) {
    if (!clash(tracks[i], afterMain[i])) continue
    const j = tracks.findIndex((t, k) => k !== i && !clash(t, afterMain[i]) && !clash(tracks[i], afterMain[k]))
    if (j >= 0) [tracks[i], tracks[j]] = [tracks[j], tracks[i]]
  }
  const dates = parent.rounds.map((r) => new Date(r.date).getTime())
  const gap = dates.length > 1 ? (dates[1] - dates[0]) : 3.5 * 86400000
  const rounds: CupRound[] = afterMain.map((am, i) => {
    const main = parent.rounds.find((r) => r.index === am)!
    return { id: `sc${number}r${i + 1}`, index: i + 1, afterMain: am, track: tracks[i], fallback: false, date: new Date(new Date(main.date).getTime() + gap / 2).toISOString(), status: 'upcoming' as const }
  })
  const rivals: Rival[] = parent.rivals.map((r) => ({ id: r.id, name: r.name, colour: r.colour, points: 0, cons: r.cons, pace: +(1 + (r.pace - 1) * 0.6).toFixed(4) }))
  const cup: CupSeason = {
    id: `supercup${number}`, number, seasonId: parent.id, seasonNumber: parent.number, series: 'supercar', superLevel: level,
    name: `${superCupBrand(level)} — ${o.car.name}`, car: o.car, loan: !o.car.ownedUid, rounds, rivals, points: 0, done: false,
    startDate: at, region, skins: o.skins ?? 'varied'
  }
  const s0 = recordSuperCupUnlocks(st)
  const s1 = withSuper(s0, (x) => ({
    ...x,
    seasons: [...x.seasons, cup],
    decisions: [...x.decisions, { seasonId: parent.id, level, status: 'accepted', at }],
    pause: { cupId: cup.id, ladder: s0.ladder ? structuredClone(s0.ladder) : undefined, offers: s0.inbox ? structuredClone(s0.inbox.offers) : undefined, hadInbox: !!s0.inbox }
  }))
  return news(s1, 'season', `Invitation accepted: the ${cup.name} runs alongside Season ${parent.number}, ${n} rounds in a ${cup.loan ? 'loaned' : 'your own'} ${o.car.name}. Your career-ladder position is held until the cup ends.`, undefined, at)
}

// ───────────────────────────── end: unlock next level, restore the ladder
export function finishSuperCup(st: CareerState, cupId: string, champion: boolean, at = new Date().toISOString()): CareerState {
  const cup = superSeasons(st).find((c) => c.id === cupId)
  if (!cup?.superLevel) return st
  let s = st
  const before = superCupUnlocks(s)
  if (champion && cup.superLevel === 'national') s = withSuper(s, (x) => ({ ...x, unlocked: { ...x.unlocked, national: true, european: true } }))
  if (champion && cup.superLevel === 'european') s = withSuper(s, (x) => ({ ...x, unlocked: { ...x.unlocked, european: true, international: true } }))
  s = recordSuperCupUnlocks(s)
  const after = superCupUnlocks(s)
  const pause = superCupOf(s).pause
  if (pause && pause.cupId === cupId) {
    s = { ...s, ladder: pause.ladder ? structuredClone(pause.ladder) : undefined }
    if (pause.hadInbox && s.inbox) {
      const offers = { ...(pause.offers ?? {}) } as NonNullable<CareerState['inbox']>['offers']
      // keep non-branch offer records made meanwhile? Branch step-up offers are restored exactly; other offers are kept.
      const kept = Object.fromEntries(Object.entries(s.inbox.offers ?? {}).filter(([k]) => !k.startsWith('branch:')))
      const branch = Object.fromEntries(Object.entries(offers).filter(([k]) => k.startsWith('branch:')))
      s = { ...s, inbox: { ...s.inbox, offers: { ...kept, ...branch } } }
    } else if (!pause.hadInbox && s.inbox) {
      const kept = Object.fromEntries(Object.entries(s.inbox.offers ?? {}).filter(([k]) => !k.startsWith('branch:')))
      s = { ...s, inbox: { ...s.inbox, offers: kept } }
    }
    s = withSuper(s, (x) => { const { pause: _p, ...rest } = x; return rest })
    s = news(s, 'season', `${SUPER_CUP_BRAND} over: your career ladder is back where it was before the cup.`, undefined, at)
  }
  const opened = SUPER_CUP_LEVELS.find((lv) => after[lv] && !before[lv] && lv !== 'national')
  if (opened) s = news(s, 'season', `${superCupBrand(opened)} unlocked: the invitation arrives every season from now on.`, undefined, at)
  return s
}

/** Closes the Super Car Cup when its last round is settled or its normal season has ended. */
export function syncSuperCup(st: CareerState, at = new Date().toISOString()): CareerState {
  let s = recordSuperCupUnlocks(st)
  const cup = activeSuperCup(s)
  if (!cup) return s
  if (cup.rounds.every((r) => r.status === 'done')) return endSuper(s, cup.id, at, 'complete')
  const parent = s.seasons.find((x) => x.id === cup.seasonId)
  if (parent?.done) return endSuper(s, cup.id, at, 'season-ended')
  return s
}
// endCupSeason lives in cup.ts and calls finishSuperCup; imported lazily to avoid a cycle at module init.
import { endCupSeason } from './cup'
function endSuper(st: CareerState, id: string, at: string, why: 'complete' | 'season-ended') { return endCupSeason(st, id, at, why) }

