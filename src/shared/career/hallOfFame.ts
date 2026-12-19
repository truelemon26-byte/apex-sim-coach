// Phase 2 · A5 Retirement & Hall of Fame.
//
// A driver can retire a career (with a confirmation step). Retiring enshrines a read-only summary of that career in the
// persistent Hall of Fame (hall-of-fame.json in the app's data folder, separate from career.json and the save slots) and
// starts a fresh career. Retired entries are never touched by a new career, a save-slot load or an import.
// Every number is counted from the career's REAL results: FIXTURE rounds and laps are ignored.
import { COLLECTIBLES } from './collectibles'
import { emptyCareer, type CareerState, type LedgerKind } from './engine'
import { LICENCES, SERIES } from './catalog'
import { BEATS, storyFacts, storyOf, actDef } from './storyline'

export const HALL_VERSION = 1
export const HALL_FILE = 'hall-of-fame.json'
export const HALL_CAP = 200
export const EARNING_KINDS: readonly LedgerKind[] = ['prize', 'bonus', 'sponsor', 'salary', 'challenge', 'session', 'wager']

export interface HallSeason { number: number; series: string; seriesName: string; tier: number; position: number | null; points: number; rounds: number; champion: boolean }
export interface HallEntry {
  id: string
  retiredAt: string
  startedAt: string | null
  driverName: string
  nationality?: string
  hardcore: boolean
  seasons: HallSeason[]
  races: number
  wins: number
  podiums: number
  poles: number
  cleanRaces: number
  championships: number
  trophies: { total: number; gold: number; silver: number; bronze: number; championship: number; special: number; highlights: string[] }
  licences: string[]
  academy: { graduated: boolean; examsPassed: number }
  /** v1.5.40 rare collectibles earned in this career (names); missing on entries retired before 1.5.40 */
  collectibles?: { earned: string[]; total: number }
  nemesis: { name: string; won: number; lost: number; rivalry: number; bet?: 'won' | 'lost' | 'off' } | null
  story: { act: number; actTitle: string; chapters: number; milestones: string[]; flags: string[] }
  totalEarnings: number
  finalCredits: number
  reputation: number
  note?: string
}
export interface HallState { v: 1; entries: HallEntry[] }
export const emptyHall = (): HallState => ({ v: 1, entries: [] })

export class RetireError extends Error {}

/** Why this career cannot be retired right now, or null. */
export function retireBlocker(st: CareerState): string | null {
  if (!st.started) return 'There is no career to retire yet.'
  if (st.active) return 'Finish or abandon the session in progress first.'
  if (st.pendingCrash) return 'Settle the open crash appeal first.'
  return null
}

const realRounds = (st: CareerState) => st.seasons.flatMap((se) => se.rounds.filter((r) => r.status === 'done' && r.result && !r.result.fixture).map((r) => ({ se, r })))

/** Summary of a career for the Hall of Fame (pure). */
export function buildHallEntry(st: CareerState, o: { driverName: string; nationality?: string; academy?: { graduated: boolean; examsPassed: number }; at?: string; note?: string }): HallEntry {
  const at = o.at ?? new Date().toISOString()
  const real = realRounds(st)
  const fin = (r: (typeof real)[number]['r']) => !r.result!.dnf
  const seasons: HallSeason[] = st.seasons.map((se) => {
    const settled = se.rounds.some((r) => r.status === 'done' && r.result && !r.result.fixture)
    const pos = se.done && settled ? (se.finalPosition ?? null) : null
    return { number: se.number, series: se.series, seriesName: st.seriesNames?.[se.series] ?? SERIES.find((x) => x.id === se.series)?.name ?? se.series, tier: se.tier, position: pos, points: se.points, rounds: se.rounds.length, champion: pos === 1 }
  })
  const tr = st.trophies ?? []
  const by = (t: string) => tr.filter((x) => x.tier === t).length
  const f = storyFacts(st)
  const s = storyOf(st)
  const seen = new Set(s.seen.map((x) => x.id))
  const milestones = BEATS.filter((b) => seen.has(b.id)).map((b) => `Act ${b.act} · ${b.title}`)
  const earnings = (st.ledger ?? []).filter((l) => l.amount > 0 && EARNING_KINDS.includes(l.kind)).reduce((a, l) => a + l.amount, 0)
  return {
    id: `hof-${Date.parse(at).toString(36)}-${(st.startedAt ?? 'x').replace(/\W/g, '').slice(-6)}`,
    retiredAt: at, startedAt: st.startedAt, driverName: (o.driverName || 'Driver').trim().slice(0, 60), nationality: o.nationality || undefined,
    hardcore: st.hardcore === true && !st.hardcoreBroken,
    seasons,
    races: real.length,
    wins: real.filter((x) => fin(x.r) && x.r.result!.position === 1).length,
    podiums: real.filter((x) => fin(x.r) && x.r.result!.position <= 3).length,
    poles: real.filter((x) => x.r.qualifying?.position === 1 && !x.r.qualifying.fixture).length,
    cleanRaces: real.filter((x) => x.r.result!.clean).length,
    championships: seasons.filter((x) => x.champion).length,
    trophies: { total: tr.length, gold: by('gold'), silver: by('silver'), bronze: by('bronze'), championship: by('championship'), special: by('special'), highlights: tr.filter((x) => x.tier === 'championship' || x.tier === 'gold').slice(-6).map((x) => x.title) },
    licences: LICENCES.filter((l) => st.licences.includes(l.id)).map((l) => l.name),
    academy: o.academy ?? { graduated: false, examsPassed: 0 },
    collectibles: { earned: COLLECTIBLES.filter((c) => (st.unlocked ?? []).some((u) => u.id === c.id)).map((c) => c.name), total: COLLECTIBLES.length },
    nemesis: f.nemesis ? { name: f.nemesis.name, won: f.nemesis.won, lost: f.nemesis.lost, rivalry: f.nemesis.rivalry, ...(s.bet?.outcome ? { bet: s.bet.outcome } : {}) } : null,
    story: { act: s.act, actTitle: actDef(s.act).title, chapters: s.seen.length, milestones, flags: Object.keys(s.flags) },
    totalEarnings: Math.round(earnings),
    finalCredits: Math.round(st.credits),
    reputation: st.reputation ?? 0,
    ...(o.note ? { note: o.note.slice(0, 200) } : {})
  }
}

/** Retire: the entry goes into the Hall of Fame (newest first) and a brand-new career is returned. Existing entries are kept. */
export function retireCareer(hall: HallState, st: CareerState, o: Parameters<typeof buildHallEntry>[1]): { hall: HallState; entry: HallEntry; career: CareerState } {
  const why = retireBlocker(st)
  if (why) throw new RetireError(why)
  const entry = buildHallEntry(st, o)
  const h = normaliseHall(hall)
  const id = h.entries.some((e) => e.id === entry.id) ? `${entry.id}-${h.entries.length}` : entry.id
  return { hall: { v: 1, entries: [{ ...entry, id }, ...h.entries].slice(0, HALL_CAP) }, entry: { ...entry, id }, career: emptyCareer() }
}

/** Accept only well-formed entries (a hand-edited or damaged file never crashes the Hall of Fame). */
export function normaliseHall(raw: unknown): HallState {
  const r = raw as Partial<HallState> | null
  if (!r || typeof r !== 'object' || !Array.isArray(r.entries)) return emptyHall()
  const entries = r.entries.filter((e): e is HallEntry => !!e && typeof e === 'object' && typeof (e as HallEntry).id === 'string' && typeof (e as HallEntry).retiredAt === 'string' && typeof (e as HallEntry).driverName === 'string' && Array.isArray((e as HallEntry).seasons))
  return { v: 1, entries }
}

/** Merge entries (newest first, de-duplicated by id). Used when the main process appends to the file. */
export function addHallEntry(hall: HallState, entry: HallEntry): HallState {
  const h = normaliseHall(hall)
  return { v: 1, entries: [entry, ...h.entries.filter((e) => e.id !== entry.id)].slice(0, HALL_CAP) }
}

export const careerSpan = (e: Pick<HallEntry, 'startedAt' | 'retiredAt'>) => {
  const a = e.startedAt ? Date.parse(e.startedAt) : NaN, b = Date.parse(e.retiredAt)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  const days = Math.max(0, Math.round((b - a) / 86400000))
  return days < 1 ? 'less than a day' : days === 1 ? '1 day' : `${days} days`
}
