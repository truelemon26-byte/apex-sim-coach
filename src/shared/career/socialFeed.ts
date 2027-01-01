// v1.5.7 Paddock Feed (request: "a twitter style news system offering all the racing news from career mode across all series creating
// news around all teams and fictional drivers including drivers in other classes. include advertisments from the sponsor companys
// personal driver accounts race team accounts fan accounts media companys reporting on interviews and news betting companies reporting
// odds" + "include images and profiles for each account make it detailed").
//
// Deterministic per career state: the same rounds produce the same posts. Six account types (media, drivers, teams, fans, odds, sponsors),
// every series covered (the player's season from real results, the other classes from a seeded "weekend" simulation of their own
// fictional drivers and teams), the player's interviews quoted and argued about, odds from the real standings, sponsor ads badged.
// Odds are in-game flavour only: no real-money markets, no links.
import { RIVAL_NAMES_EXTRA, SERIES, SPONSORS, TEAMS, type SeriesId } from './catalog'
import { rng, type CareerState, type Season } from './engine'
import { personaOf, STYLE_INFO, AGGRESSION_INFO, type DriverPersona } from './driverPersona'
import { ENGINE_PARTS, partLevel } from './engineParts'
import { arrivedItems, isFresh, NEWS_CAT_LABEL, type NewsCat } from './calendar'
import { isRallySeries } from './fourByFour'
import { createPassTracker, resolvePlayerCar, type PassPicker } from './mediaText'
import { FEED_DRIVER_VOICE_BANK, FEED_RECAP_BANK } from './mediaBanks'

export type AccountKind = 'media' | 'driver' | 'team' | 'fan' | 'odds' | 'sponsor'
export const ACCOUNT_BADGE: Record<AccountKind, string> = { media: 'Media', driver: 'Driver', team: 'Race Team', fan: 'Fan', odds: 'Odds', sponsor: 'Sponsor' }
export interface Account {
  id: string; handle: string; name: string; kind: AccountKind; badge: string; verified: boolean
  colour: string; colour2: string; initials: string
  bio: string; location: string; joined: string; followers: number; following: number
  series: SeriesId[]; stats: { label: string; value: string }[]
  /** drivers: persona; player rival in the current season */
  persona?: DriverPersona; rival?: boolean
}
export type CardKind = 'result' | 'breaking' | 'odds' | 'telemetry' | 'quote' | 'ad' | 'podium'
export interface PostCard { kind: CardKind; title: string; lines: string[]; accent: string }
export type FeedFilter = 'all' | 'media' | 'drivers' | 'teams' | 'fans' | 'odds' | 'other' | 'ads'
export const FEED_FILTERS: { id: FeedFilter; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'media', label: 'Breaking & Media' }, { id: 'drivers', label: 'Drivers' }, { id: 'teams', label: 'Teams' }, { id: 'fans', label: 'Fans' }, { id: 'odds', label: 'Odds' }, { id: 'other', label: 'Other Classes' }, { id: 'ads', label: 'Ads' }]
export interface Post { id: string; at: string; account: string; text: string; series: SeriesId | null; tags: string[]; likes: number; reposts: number; card?: PostCard; promoted?: boolean; replyTo?: string; otherClass?: boolean; topic?: 'interview' | 'result' | 'odds' | 'ad' | 'promotion' | 'sponsor' | 'upgrade' | 'damage' | 'rumour'; /** v1.5.11 published by the career calendar (time simulation) */ calendar?: boolean; /** v1.5.11 arrived in the last 3 in-game days */ fresh?: boolean }
export interface SocialState { liked: string[]; reposted: string[]; bookmarked: string[]; following: string[] }
export const emptySocial = (): SocialState => ({ liked: [], reposted: [], bookmarked: [], following: [] })
export const socialOf = (st: Pick<CareerState, 'social'>): SocialState => ({ ...emptySocial(), ...(st.social ?? {}) })

const slug = (s: string) => s.replace(/[^A-Za-z0-9]/g, '')
const initialsOf = (s: string) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const shade = (hex: string, k: number) => { const n = parseInt(hex.replace('#', ''), 16); const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('') }
const tag = (s: string) => '#' + slug(s)

// ───────────────────────── the cast

const MEDIA = [
  { id: 'paddockwire', handle: 'PaddockWire', name: 'Paddock Wire', colour: '#e11d48', location: 'Paddock Press Box', bio: 'Breaking news from every paddock in the ladder: karting to prototypes. Transfer scoops, steward rulings and the quotes the teams wish we had not heard.', beat: 'Breaking news & transfers', journos: 'Hollie Brannigan, Ravi Mistry' },
  { id: 'apexautosport', handle: 'ApexAutosport', name: 'Apex Autosport', colour: '#2563eb', location: 'Woking, UK', bio: 'Long-form analysis, technical deep dives and the weekly power rankings. If it happened on a timing screen, we have the graph.', beat: 'Technical analysis & power rankings', journos: 'Marcus Thewlis' },
  { id: 'circuitchronicle', handle: 'CircuitChronicle', name: 'Circuit Chronicle', colour: '#0f766e', location: 'Silverstone, UK', bio: 'Race recaps from every class, every weekend. Interviews, parc fermé reactions and the stories behind the results.', beat: 'Race recaps & interviews', journos: 'Daniela Ferro, Tom Ashby' },
  { id: 'stagesiderally', handle: 'StageSideRally', name: 'StageSide Rally', colour: '#d97706', location: 'Sweet Lamb, Wales', bio: 'Gravel, tarmac and splits. Stage-by-stage rally coverage and the service-park gossip.', beat: 'Rally stages & service park', journos: 'Siobhan Kerr' }
]
const FANS = [
  { id: 'clubmantrackside', handle: 'ClubmanTrackside', name: 'Clubman Trackside', colour: '#16a34a', location: 'Grandstand B, every weekend', bio: 'Thermos, ear defenders, and opinions. Club racing is the real racing. Season ticket holder since the karts.' },
  { id: 'flatoutfandom', handle: 'FlatOutFandom', name: 'Flat Out Fandom', colour: '#9333ea', location: 'Turn 1 outside', bio: 'Hype account for the ladder. Onboards, overtakes and the occasional meltdown. Not affiliated with any team (we wish).' },
  { id: 'liftoffoversteer', handle: 'LiftOffOversteer', name: 'Lift-Off Oversteer', colour: '#ea580c', location: 'Somewhere sideways', bio: 'Driving-style nerd. I watch the onboard, not the leader. Trail-braking appreciation society.' },
  { id: 'paddockhottakes', handle: 'PaddockHotTakes', name: 'Paddock Hot Takes', colour: '#dc2626', location: 'The comments section', bio: 'Spicy opinions served lukewarm. Ratio me, I dare you.' }
]
const ODDS = [
  { id: 'gridbookodds', handle: 'GridBookOdds', name: 'GridBook Odds', colour: '#facc15', location: 'Trading desk', bio: 'In-game prices for every class: race winners, podium specials and championship outrights. Career credits flavour only. No real-money markets.' },
  { id: 'apexbetracing', handle: 'ApexBetRacing', name: 'ApexBet Racing', colour: '#22c55e', location: 'Odds room', bio: 'Head-to-heads, rival markets and title boosts across the ladder. Fictional in-game odds for entertainment.' },
  { id: 'paddocklineuk', handle: 'PaddockLineUK', name: 'Paddock Line UK', colour: '#38bdf8', location: 'Pit lane gantry', bio: 'Cross-class favourites and form guides. Prices move with the timing screens. In-game flavour, no real-money betting.' }
]
/** Extra paddock teams, using real names from the drive-14 junior catalogue. */
const EXTRA_TEAMS: { id: string; name: string; colour: string; series: SeriesId[]; base: string }[] = [
  { id: 'rw-campos', name: 'Campos Racing', colour: '#f43f5e', series: ['kart', 'f3'], base: 'Valencia, ES' },
  { id: 'rw-dams', name: 'DAMS Lucas Oil', colour: '#3b82f6', series: ['f2'], base: 'Le Mans, FR' },
  { id: 'rw-rodin', name: 'Rodin Motorsport', colour: '#64748b', series: ['f2', 'f3'], base: 'Cambridge, UK' }
]
const TEAM_BASE: Record<string, string> = { 'rw-dynamics': 'West Kingsdown, UK', 'rw-wsr': 'Totton, UK', 'rw-msport': 'Cockermouth, UK', 'rw-motorbase': 'Hampshire, UK' }
const FIRST = ['Rory', 'Mateo', 'Hannah', 'Luca', 'Elise', 'Ben', 'Yuki', 'Sam', 'Clara', 'Aiden', 'Maya', 'Viktor', 'Grace', 'Theo', 'Ruby', 'Jude', 'Ines', 'Kai', 'Nadia', 'Oskar', 'Tess', 'Ezra', 'Leah', 'Arlo']
const LAST = ['Calder', 'Silva', 'Okafor', 'Bianchi', 'Moreau', 'Ashworth', 'Tanabe', 'Whitlock', 'Jensen', 'Brooks', 'Patel', 'Novak', 'Lindqvist', 'Castell', 'Hargreaves', 'Quinn', 'Varga', 'Mensah', 'Rossi', 'Kowalski', 'Dunmore', 'Achebe', 'Lark', 'Sato']

/** Fictional drivers of a series the player is not racing in (4 each, seeded by series). */
export function classDrivers(series: SeriesId): string[] {
  const r = rng(`class-drivers|${series}`)
  const out: string[] = []
  while (out.length < 4) { const n = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`; if (!out.includes(n)) out.push(n) }
  return out
}

const curSeason = (st: CareerState): Season | null => st.seasons.find((s) => s.id === st.currentSeason) ?? st.seasons.at(-1) ?? null
const seriesName = (st: CareerState, id: SeriesId) => st.seriesNames[id] ?? SERIES.find((s) => s.id === id)?.name ?? id
const fakeProfile = (name: string, series: SeriesId) => { const r = rng(`fake|${name}`); return { name, aggression: Math.round(15 + r() * 60), delta: r() * 3 - 0.5, dev: r() * 2, band: (r() > 0.6 ? 'front' : r() > 0.3 ? 'mid' : 'back') as 'front' | 'mid' | 'back', series } }
const followersFor = (seed: string, base: number) => Math.round(base * (0.6 + rng(`f|${seed}`)() * 0.9))
const joined = (seed: string) => `${['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'][Math.floor(rng(`j|${seed}`)() * 6)]} 20${18 + Math.floor(rng(`y|${seed}`)() * 7)}`

export interface DriverRecord { wins: number; podiums: number; points: number; h2hAhead: number; h2hBehind: number }
function driverRecords(st: CareerState): Map<string, DriverRecord> {
  const m = new Map<string, DriverRecord>()
  for (const s of st.seasons) for (const r of s.rounds) for (const x of r.rivalResults ?? []) {
    const rv = s.rivals.find((v) => v.id === x.id); if (!rv) continue
    const d = m.get(rv.name) ?? { wins: 0, podiums: 0, points: 0, h2hAhead: 0, h2hBehind: 0 }
    d.points += x.points; if (x.position === 1) d.wins++; if (x.position <= 3) d.podiums++
    if (r.result && !r.result.fixture && !r.result.dnf) { if (r.result.position < x.position) d.h2hBehind++; else d.h2hAhead++ }
    m.set(rv.name, d)
  }
  return m
}

/** Every account in the paddock: media, fans, odds, sponsors, all teams (catalogue + other classes) and drivers of every class. */
export function socialAccounts(st: CareerState): Account[] {
  const season = curSeason(st)
  const mySeries = season?.series ?? 'hothatch'
  const recs = driverRecords(st)
  const out: Account[] = []
  for (const m of MEDIA) out.push({ id: m.id, handle: m.handle, name: m.name, kind: 'media', badge: ACCOUNT_BADGE.media, verified: true, colour: m.colour, colour2: shade(m.colour, 0.45), initials: initialsOf(m.name), bio: m.bio, location: m.location, joined: joined(m.id), followers: followersFor(m.id, 210000), following: 300 + Math.floor(rng(m.id)() * 900), series: SERIES.map((s) => s.id), stats: [{ label: 'Beat', value: m.beat }, { label: 'Breaking stories', value: String(40 + st.news.length + Math.floor(rng(m.id + 'b')() * 60)) }, { label: 'Journalists', value: m.journos }] })
  for (const f of FANS) { const fav = season?.rivals[Math.floor(rng(f.id)() * Math.max(1, season.rivals.length))]?.name ?? 'the underdog'; out.push({ id: f.id, handle: f.handle, name: f.name, kind: 'fan', badge: ACCOUNT_BADGE.fan, verified: false, colour: f.colour, colour2: shade(f.colour, 0.4), initials: initialsOf(f.name), bio: f.bio, location: f.location, joined: joined(f.id), followers: followersFor(f.id, 18000), following: 900 + Math.floor(rng(f.id)() * 2000), series: SERIES.map((s) => s.id), stats: [{ label: 'Favourite driver', value: fav }, { label: 'Hot takes', value: String(120 + Math.floor(rng(f.id + 'h')() * 900)) }, { label: 'Joined season', value: `Season ${1 + Math.floor(rng(f.id + 's')() * 3)}` }] }) }
  const fav = favouriteOf(st)
  for (const o of ODDS) out.push({ id: o.id, handle: o.handle, name: o.name, kind: 'odds', badge: ACCOUNT_BADGE.odds, verified: true, colour: o.colour, colour2: shade(o.colour, 0.35), initials: initialsOf(o.name), bio: o.bio, location: o.location, joined: joined(o.id), followers: followersFor(o.id, 64000), following: 40, series: SERIES.map((s) => s.id), stats: [{ label: 'Active markets', value: String(12 + SERIES.length * 3) }, { label: 'Title favourite', value: fav ? `${fav.name} ${fav.odds.frac}` : 'Market opening' }, { label: 'Note', value: 'In-game credits flavour only' }] })
  for (const s of SPONSORS) { const deal = st.sponsors.find((x) => x.id === s.id); out.push({ id: `sp-${s.id}`, handle: slug(s.name), name: s.name, kind: 'sponsor', badge: ACCOUNT_BADGE.sponsor, verified: true, colour: s.colour, colour2: shade(s.colour, 0.4), initials: initialsOf(s.name), bio: `Official partner of club motorsport. ${s.objectives.map((o) => o.label).join(' · ')}.`, location: 'Partner village', joined: joined(s.id), followers: followersFor(s.id, 40000), following: 120, series: SERIES.map((x) => x.id), stats: [{ label: 'Industry', value: /tyre/i.test(s.name) ? 'Tyres' : /pad|brake/i.test(s.name) ? 'Brakes' : /insur/i.test(s.name) ? 'Insurance' : /coffee/i.test(s.name) ? 'Food & drink' : 'Motorsport' }, { label: 'Licence needed', value: `Grade ${s.minLicenceGrade}` }, { label: 'Your deal', value: deal ? `Signed · ${s.retainer} cr retainer` : `${s.retainer} cr retainer on offer` }] }) }
  for (const t of [...TEAMS.map((t) => ({ ...t, base: TEAM_BASE[t.id] ?? 'UK' })), ...EXTRA_TEAMS]) {
    const roster = t.series.includes(mySeries) && season ? season.rivals.filter((r) => (r as { team?: string }).team === t.id || rng(t.id + r.name)() < 0.2).slice(0, 3).map((r) => r.name) : classDrivers(t.series[0]).slice(0, 2)
    out.push({ id: `team-${t.id}`, handle: slug(t.name).slice(0, 15), name: t.name, kind: 'team', badge: ACCOUNT_BADGE.team, verified: true, colour: t.colour, colour2: shade(t.colour, 0.35), initials: initialsOf(t.name), bio: `${t.name}: ${t.series.map((s) => seriesName(st, s)).join(', ')}. Engineering-led, driver-first. Scouting the ladder all season.`, location: t.base, joined: joined(t.id), followers: followersFor(t.id, 52000), following: 210, series: t.series, stats: [{ label: 'Series', value: t.series.map((s) => SERIES.find((x) => x.id === s)?.short ?? s).join(' / ') }, { label: 'Colours', value: t.colour }, { label: 'Drivers', value: roster.join(', ') || 'Seats open' }, { label: 'Tier', value: 'salary' in t ? `Salary ${(t as unknown as { salary: number }).salary} cr · grade ${(t as unknown as { minGrade: number }).minGrade}+` : 'Factory programme' }, { label: 'Form', value: ['Strong', 'Building', 'Inconsistent', 'On a roll'][Math.floor(rng(t.id + 'form')() * 4)] }] })
  }
  const seen = new Set<string>()
  const addDriver = (name: string, series: SeriesId, rival: boolean) => {
    if (seen.has(name)) return; seen.add(name)
    const prof = st.rivalRoster.find((p) => p.name === name) ?? fakeProfile(name, series)
    const persona = personaOf(prof)
    const rec = recs.get(name) ?? { wins: 0, podiums: 0, points: 0, h2hAhead: 0, h2hBehind: 0 }
    const col = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#06b6d4', '#f97316', '#ec4899'][Math.floor(rng(`c|${name}`)() * 8)]
    out.push({ id: `drv-${slug(name).toLowerCase()}`, handle: slug(name).slice(0, 15), name, kind: 'driver', badge: ACCOUNT_BADGE.driver, verified: rival || persona.skill >= 74, colour: col, colour2: shade(col, 0.35), initials: initialsOf(name), persona, rival,
      bio: `${seriesName(st, series)} driver. ${persona.bio}`, location: ['Kent, UK', 'Cork, IE', 'Lyon, FR', 'Bologna, IT', 'Osaka, JP', 'Leeds, UK', 'Gothenburg, SE', 'Cardiff, UK'][Math.floor(rng(`l|${name}`)() * 8)], joined: joined(name), followers: followersFor(name, 3000 + persona.skill * 160), following: 200 + Math.floor(rng(name)() * 600), series: [series],
      stats: [{ label: 'Class', value: seriesName(st, series) }, { label: 'Style', value: STYLE_INFO[persona.style].label }, { label: 'Aggression', value: AGGRESSION_INFO[persona.aggressionType].label }, { label: 'Skill', value: `${persona.skill} (${persona.skillTier})` }, { label: 'Wins / podiums / pts', value: `${rec.wins} / ${rec.podiums} / ${rec.points}` }, ...(rival ? [{ label: 'H2H vs you', value: `you ahead ${rec.h2hBehind} · them ahead ${rec.h2hAhead}` }] : [])] })
  }
  for (const r of season?.rivals ?? []) addDriver(r.name, mySeries, true)
  for (const s of SERIES) if (s.id !== mySeries) for (const n of classDrivers(s.id)) addDriver(n, s.id, false)
  return out
}

// ───────────────────────── odds

export interface Odds { p: number; dec: string; frac: string }
const FRACS: [number, string][] = [[1.25, '1/4'], [1.4, '2/5'], [1.5, '1/2'], [1.73, '8/11'], [2, 'Evs'], [2.5, '6/4'], [3, '2/1'], [3.5, '5/2'], [4, '3/1'], [5, '4/1'], [6, '5/1'], [7, '6/1'], [9, '8/1'], [11, '10/1'], [13, '12/1'], [17, '16/1'], [21, '20/1'], [26, '25/1'], [34, '33/1'], [51, '50/1']]
export function oddsFor(p: number): Odds {
  const dec = Math.max(1.2, 1 / Math.max(0.02, Math.min(0.9, p)) * 0.9)
  const frac = FRACS.reduce((a, b) => (Math.abs(b[0] - dec) < Math.abs(a[0] - dec) ? b : a))[1]
  return { p, dec: dec.toFixed(2), frac }
}
/** Title market of the current season from the real points table (form = points share, softened). */
export function titleMarket(st: CareerState, playerName?: string): { id: string; name: string; points: number; odds: Odds }[] {
  const season = curSeason(st)
  if (!season) return []
  const who = (playerName || '').trim() || 'You'
  const pts = new Map<string, number>([['me', season.points]])
  for (const r of season.rounds) for (const x of r.rivalResults ?? []) pts.set(x.id, (pts.get(x.id) ?? 0) + x.points)
  const rows = [...pts].map(([id, points]) => ({ id, name: id === 'me' ? who : season.rivals.find((v) => v.id === id)?.name ?? id, points }))
  const w = rows.map((r) => Math.pow(r.points + 6, 1.6))
  const tot = w.reduce((a, b) => a + b, 0) || 1
  return rows.map((r, i) => ({ ...r, odds: oddsFor(w[i] / tot) })).sort((a, b) => b.odds.p - a.odds.p)
}
function favouriteOf(st: CareerState) { return titleMarket(st)[0] ?? null }

// ───────────────────────── the feed

const minutes = (iso: string, m: number) => new Date(new Date(iso).getTime() + m * 60000).toISOString()
const pickOf = <T,>(xs: T[], r: () => number) => xs[Math.floor(r() * xs.length)]

function driverVoice(p: DriverPersona | undefined, pos: number, track: string, playerAhead: boolean, seed: string, picker: PassPicker): string {
  const a = p?.aggressionType ?? 'calculated'
  const happy = pos <= 3
  const info = STYLE_INFO[p?.style ?? 'smooth-apex']
  if (a === 'relentless' || a === 'opportunistic') {
    const pool: readonly { id: string; text: (pos: number, track: string) => string }[] = happy ? FEED_DRIVER_VOICE_BANK.aggressiveHappy : playerAhead ? FEED_DRIVER_VOICE_BANK.aggressiveHeld : FEED_DRIVER_VOICE_BANK.aggressiveSad
    return picker.pick(pool, seed, Math.min(3, pool.length - 1)).text(pos, track)
  }
  if (a === 'clean' || a === 'defensive') {
    const pool: readonly { id: string; text: (pos: number, track: string) => string }[] = happy ? FEED_DRIVER_VOICE_BANK.cleanHappy : FEED_DRIVER_VOICE_BANK.cleanSad
    return picker.pick(pool, seed, Math.min(3, pool.length - 1)).text(pos, track)
  }
  if (happy) {
    return picker.pick(FEED_DRIVER_VOICE_BANK.calculatedHappy, seed, 2).text(pos, track, info.strengths[0])
  }
  return picker.pick(FEED_DRIVER_VOICE_BANK.calculatedSad, seed, 2).text(pos, track, info.weaknesses[0] ?? 'pace')
}

/** The whole Paddock Feed for the career, newest first. Replies carry replyTo. */
export function buildFeed(st: CareerState, playerName?: string): Post[] {
  const accs = socialAccounts(st)
  const byName = new Map(accs.filter((a) => a.kind === 'driver').map((a) => [a.name, a]))
  const season = curSeason(st)
  const posts: Post[] = []
  const eng = (seed: string, base: number) => { const r = rng(`eng|${seed}`); return { likes: Math.round(base * (0.4 + r() * 1.6)), reposts: Math.round(base * 0.18 * (0.3 + r())) } }
  const add = (p: Omit<Post, 'likes' | 'reposts'> & { base?: number }) => { const e = eng(p.id, p.base ?? 120); const { base: _b, ...rest } = p; posts.push({ ...rest, ...e }) }
  const me = (playerName || '').trim() || 'You'
  const recapPicker = createPassTracker(st, 'feedRecap')
  const voicePicker = createPassTracker(st, 'feedDriver')
  const carInfo = resolvePlayerCar(st, season?.carUid, season)
  const anchor = season?.rounds.filter((r) => r.status === 'done').at(-1)?.date ?? season?.startDate ?? st.startedAt ?? '2026-01-01T12:00:00.000Z'
  if (season) {
    const sname = seriesName(st, season.series)
    const done = season.rounds.filter((r) => r.status === 'done' && r.result)
    for (const r of done.slice(-4)) {
      const res = r.result!
      const rr = (r.rivalResults ?? []).map((x) => ({ ...x, name: season.rivals.find((v) => v.id === x.id)?.name ?? '?' }))
      const order = [...rr.map((x) => ({ name: x.name, pos: x.position })), ...(res.dnf ? [] : [{ name: me, pos: res.position }])].sort((a, b) => a.pos - b.pos)
      const winner = order[0]?.name ?? me
      const rnd = rng(`feed|${r.id}`)
      const recapId = `recap-${r.id}`
      add({ id: recapId, at: minutes(r.date, 25), account: 'circuitchronicle', series: season.series, tags: [tag(sname), tag(r.track.name)], topic: 'result', base: 400,
        text: (() => {
          const grp = res.dnf ? 'dnf' : winner === me ? 'win' : res.position <= 3 ? 'podium' : 'finish'
          const pool = FEED_RECAP_BANK.filter((x) => x.group === grp)
          return recapPicker.pick(pool, `recap:${r.id}`, Math.min(3, pool.length - 1)).text({
            series: sname, round: r.index, track: r.track.name, winner, me, car: carInfo.label,
            pos: res.position, dnf: !!res.dnf, dnfReason: res.dnf?.reason, clean: res.clean
          })
        })(),
        card: { kind: res.position <= 3 && !res.dnf ? 'podium' : 'result', title: `R${r.index} · ${r.track.name}`, lines: order.slice(0, 5).map((o) => `P${o.pos}  ${o.name}`), accent: SERIES.find((s) => s.id === season.series)?.colour ?? '#e11d48' } })
      if (r.stewards?.length) add({ id: `stewards-${r.id}`, at: minutes(r.date, 40), account: 'circuitchronicle', series: season.series, tags: [tag(r.track.name)], topic: 'result', base: 160,
        text: `Stewards at ${r.track.name}: ${r.stewards.length} offence${r.stewards.length === 1 ? '' : 's'} judged after the race. League points moved. No in-race drive-through was given.`,
        card: { kind: 'result', title: 'Stewards', lines: r.stewards.slice(0, 4).map((o) => `Lap ${o.lap} · ${o.note} · ${o.points} pt`), accent: '#f59e0b' } })
      const race = r.race
      if (race?.best) {
        const lap = (t: number) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}` }
        const stand = r.standings?.find((x) => x.kind === 'race')
        const row = stand?.rows.find((x) => x.me)
        const tight = race.spread != null && race.spread < 0.4
        const took = !res.dnf && res.position <= 3
        const line = res.dnf
          ? `Out at ${r.track.name}, but the lap before it was a ${lap(race.best)}. That pace was there.`
          : took
            ? `P${res.position} at ${r.track.name} and the lap that did it was a ${lap(race.best)}.${row?.gap ? ` ${row.gap.toFixed(1)}s off the win.` : ''} ${tight ? 'Barely put a wheel wrong.' : 'A few laps left on the table, but that is a result.'}`
            : `P${res.position} at ${r.track.name}. Best lap ${lap(race.best)}${race.avg ? `, and the race average sat at ${lap(race.avg)}` : ''}. ${tight ? 'The pace was there all race — the result should have been better.' : 'The speed came and went. There is time to find in that.'}`
        add({ id: `telem-${r.id}`, at: minutes(r.date, 35), account: 'liftoffoversteer', series: season.series, tags: [tag(r.track.name)], topic: 'result', base: 90,
          text: line,
          card: { kind: 'result', title: r.track.name, lines: [`P${res.position}${res.dnf ? ' · DNF' : ''}`, `Best lap  ${lap(race.best)}`], accent: '#38bdf8' } })
      }
      const close = rr.sort((a, b) => Math.abs(a.position - (res.position ?? 99)) - Math.abs(b.position - (res.position ?? 99)))[0]
      if (close) {
        const acc = byName.get(close.name)
        if (acc) add({ id: `drv-${r.id}`, at: minutes(r.date, 50), account: acc.id, series: season.series, tags: [tag(r.track.name)], topic: 'result', base: 160, text: driverVoice(acc.persona, close.position, r.track.name, !res.dnf && res.position < close.position, `drv:${r.id}:${acc.id}`, voicePicker) })
        add({ id: `fan-${r.id}`, at: minutes(r.date, 70), account: pickOf(FANS, rnd).id, replyTo: recapId, series: season.series, tags: [], base: 60, text: !res.dnf && res.position < close.position ? `That move on ${close.name} was the best thing I have seen all season. The rivalry is real now.` : `${close.name} had ${me}'s number today. Rematch next round please, I have already bought tickets.` })
      }
      if (res.position <= 3 && !res.dnf) add({ id: `fanhype-${r.id}`, at: minutes(r.date, 40), account: 'flatoutfandom', series: season.series, tags: [tag(sname), '#Podium'], base: 220, text: `P${res.position} at ${r.track.name}!! ${me} is on the box and the grandstand went absolutely mental. ${pickOf(['This is a title charge, change my mind.', 'Someone get this driver a factory seat.', 'Onboard of the final lap is pure cinema.'], rnd)}` })
      const dz = r.sessionDamage?.at(-1)?.zones
      if (dz && Object.values(dz).some((v) => (v ?? 0) >= 25)) add({ id: `dmg-${r.id}`, at: minutes(r.date, 35), account: 'paddockhottakes', series: season.series, tags: ['#RepairBill'], topic: 'damage', base: 90, text: `That car came back to the paddock looking like it had been through a hedge backwards. Mechanics are going to love the night shift. Who is paying for that?` })
    }
    // odds for the next round + title outright
    const nextR = season.rounds.find((r) => r.status !== 'done')
    const market = titleMarket(st, me)
    if (market.length) {
      add({ id: `odds-title-${season.id}-${done.length}`, at: minutes(anchor, 90), account: 'gridbookodds', series: season.series, tags: [tag(sname), '#Outright'], topic: 'odds', base: 140,
        text: `${sname} title outright after R${done.length}: ${market.slice(0, 3).map((m) => `${m.name} ${m.odds.frac}`).join(' · ')}. Prices from the live points table. In-game credits flavour only.`,
        card: { kind: 'odds', title: `${sname} · Championship`, lines: market.slice(0, 5).map((m) => `${m.name.padEnd(16, ' ')} ${m.odds.frac}  (${m.odds.dec})`), accent: '#facc15' } })
      const mine = market.find((m) => m.id === 'me')
      const rivalM = market.find((m) => m.id !== 'me')
      if (nextR && mine && rivalM) add({ id: `odds-h2h-${nextR.id}`, at: minutes(anchor, 110), account: 'apexbetracing', series: season.series, tags: ['#H2H', tag(nextR.track.name)], topic: 'odds', base: 80,
        text: `Head-to-head at ${nextR.track.name}: ${me} ${oddsFor(mine.odds.p / (mine.odds.p + rivalM.odds.p)).frac} vs ${rivalM.name} ${oddsFor(rivalM.odds.p / (mine.odds.p + rivalM.odds.p)).frac}. Podium special for ${me}: ${oddsFor(Math.min(0.85, mine.odds.p * 2.2)).frac}. Fictional in-game market.`,
        card: { kind: 'odds', title: `R${nextR.index} · ${nextR.track.name}`, lines: [`H2H  ${me}  vs  ${rivalM.name}`, `Podium special  ${me}  ${oddsFor(Math.min(0.85, mine.odds.p * 2.2)).frac}`], accent: '#22c55e' } })
    }
  }
  // other classes: a seeded weekend per class for every "week" of the player's season
  const weeks = Math.max(1, season?.rounds.filter((r) => r.status === 'done').length ?? 1)
  for (const s of SERIES) {
    if (s.id === season?.series) continue
    const drivers = classDrivers(s.id)
    for (let w = Math.max(1, weeks - 1); w <= weeks; w++) {
      const r = rng(`class|${s.id}|${w}`)
      const order = [...drivers].sort(() => r() - 0.5)
      const at = minutes(anchor, -60 * 24 * (weeks - w) - 180 - Math.floor(r() * 240))
      const media = isRallySeries(s.id) ? 'stagesiderally' : pickOf(['paddockwire', 'apexautosport', 'circuitchronicle'], r)
      const id = `class-${s.id}-${w}`
      add({ id, at, account: media, series: s.id, otherClass: true, tags: [tag(s.short)], topic: 'result', base: 180,
        text: `${s.name}, round ${w}: ${order[0]} wins from ${order[1]} and ${order[2]}. ${pickOf([`${order[3]} recovered from the back after a first-lap spin.`, `A last-lap lunge decided it.`, `Track limits cost ${order[3]} a podium.`, 'Tyre strategy split the field.'], r)}`,
        card: { kind: 'result', title: `${s.short} · Round ${w}`, lines: order.slice(0, 3).map((n, i) => `P${i + 1}  ${n}`), accent: s.colour } })
      const wAcc = byName.get(order[0])
      if (wAcc) add({ id: `${id}-drv`, at: minutes(at, 30), account: wAcc.id, series: s.id, otherClass: true, tags: [tag(s.short)], base: 90, text: driverVoice(wAcc.persona, 1, `round ${w}`, false, `other:${s.id}:${wAcc.name}:${w}`, voicePicker) })
      const team = [...TEAMS, ...EXTRA_TEAMS].find((t) => t.series.includes(s.id))
      if (team) add({ id: `${id}-team`, at: minutes(at, 55), account: `team-${team.id}`, series: s.id, otherClass: true, tags: [tag(team.name)], base: 70, text: pickOf([`Debrief done after ${s.short} round ${w}. Engineers found two tenths in the slow corners. Back in the workshop Monday.`, `Weekend build-up: fresh dampers, new brake ducts, same hunger. ${order[1]} looked mega in the sim this week.`, `Scouting update: we are watching a few names in the lower classes very closely. Big season ahead.`], r) })
      if (w === weeks) add({ id: `${id}-odds`, at: minutes(at, 80), account: 'paddocklineuk', series: s.id, otherClass: true, tags: [tag(s.short), '#Outright'], topic: 'odds', base: 50, text: `${s.short} title favourite: ${order[0]} ${oddsFor(0.38).frac}, ${order[1]} ${oddsFor(0.24).frac}, ${order[2]} ${oddsFor(0.15).frac}. In-game flavour odds.` })
    }
  }
  // the player's team world: sponsor signings, promotions, engine upgrades, team
  for (const sp of st.sponsors) { const d = SPONSORS.find((x) => x.id === sp.id); if (d) add({ id: `sign-${sp.id}`, at: sp.since, account: 'paddockwire', series: season?.series ?? null, tags: [tag(d.name)], topic: 'sponsor', base: 150, text: `DEAL: ${d.name} sign on as a partner of ${me}, ${d.retainer} cr retainer plus objective bonuses. "${d.objectives[0]?.label}" is the first target.` }) }
  for (const d of (st.promotedDrivers ?? []).filter((x) => x.active).slice(0, 3)) add({ id: `promo-${slug(d.name)}-${d.promotions}`, at: d.promotedAt, account: 'apexautosport', series: season?.series ?? null, tags: ['#Promotion', tag(d.name)], topic: 'promotion', base: 210, text: `${d.name} moves up the ladder alongside ${me} after a P${d.history.at(-1)?.position ?? '?'} season. Head-to-head so far: ${me} ahead ${d.h2h.ahead}, ${d.name.split(' ')[0]} ahead ${d.h2h.behind}. The rivalry follows the pair up.` })
  for (const c of st.cars) { const lv = ENGINE_PARTS.filter((p) => partLevel(c, p.id) > 0); if (lv.length || c.paddleShiftConverted) add({ id: `upg-${c.uid}-${lv.map((p) => partLevel(c, p.id)).join('')}${c.paddleShiftConverted ? 'p' : ''}`, at: minutes(anchor, -30), account: 'liftoffoversteer', series: season?.series ?? null, tags: ['#EngineBay'], topic: 'upgrade', base: 70, text: `Spotted in the paddock: ${lv.map((p) => `${p.short} L${partLevel(c, p.id)}`).join(', ')}${c.paddleShiftConverted ? ' and a paddle-shift conversion' : ''} on ${me}'s car. That is going to be quick out of the slow stuff.`, card: { kind: 'telemetry', title: 'Engine bay spy shot', lines: lv.map((p) => `${p.short.padEnd(14, ' ')} L${partLevel(c, p.id)}`), accent: '#f97316' } }) }
  // v1.5.43 mid-season R&D: each package the AI field brought this season (car performance only, never AI skill)
  if (season) for (const p of season.rdPackages ?? []) add({ id: `rd-${season.id}-${p.n}`, at: p.at, account: 'paddockwire', series: season.series, tags: [tag(seriesName(st, season.series)), '#MidSeasonRD'], topic: 'upgrade', base: 160,
    text: `MID-SEASON R&D: the ${seriesName(st, season.series)} field rolls out upgrade package ${p.n} after round ${p.afterRound}. ${p.reliefPct ? `Teams open the RESTRICTOR by ${p.reliefPct}% to stay in the PI band of the leaders (${me}'s car: PI ${p.playerPi}).` : `The field is already in band with ${me}'s PI ${p.playerPi}: no power change.`} Driver skill is untouched, this is car performance only.`,
    card: { kind: 'telemetry', title: `R&D package ${p.n}`, lines: [`After round ${p.afterRound}`, p.reliefPct ? `AI RESTRICTOR −${p.reliefPct}%` : 'No power change', `${me} PI ${p.playerPi}`, 'AI skill unchanged'], accent: '#a78bfa' } })
  // interviews: media coverage + fan / rival replies
  for (const [id, iv] of Object.entries(st.interviews?.done ?? {})) {
    const pid = `iv-${id}`
    add({ id: pid, at: iv.at, account: 'paddockwire', series: season?.series ?? null, tags: ['#DriverInterview'], topic: 'interview', base: 380, text: `INTERVIEW: "${iv.headline}". The key quote: "${iv.quote}" ${iv.credits ? 'The paddock reaction has been warm.' : 'Not everyone in the paddock is impressed.'}`, card: { kind: 'quote', title: iv.title, lines: [`"${iv.quote}"`, iv.credits ? `Media bonus +${iv.credits} cr` : 'No media bonus'], accent: '#e11d48' } })
    const fanLines = iv.fine
      ? ['Imagine saying that on camera. The PR team must be crying into their lanyards.', 'That quote is going to live on the internet longer than the result.', 'Sponsors saw that. Awkward.']
      : ['Honest, sharp, no corporate waffle. More drivers should talk like this.', 'Not sure I buy it, but at least it was not a script.', 'Clip that. The replies are going to be a war.']
    const pick = Math.abs(id.length + iv.headline.length) % fanLines.length
    add({ id: `${pid}-fan`, at: minutes(iv.at, 15), account: iv.fine ? 'paddockhottakes' : 'clubmantrackside', replyTo: pid, series: null, tags: [], base: 40 + pick * 35, text: fanLines[pick] })
    add({ id: `${pid}-fan2`, at: minutes(iv.at, 28), account: 'clubmantrackside', replyTo: pid, series: null, tags: [], base: 22, text: iv.rep >= 0 ? 'Split timeline. Half the replies are fire, half are "say less and drive".' : 'Media already writing the follow-up. Give it a day.' })
    add({ id: `${pid}-media2`, at: minutes(iv.at, 180), account: 'paddockwire', series: season?.series ?? null, tags: ['#PressFollowUp'], topic: 'interview', base: 140, text: `FOLLOW-UP: "${iv.headline}". Journalists are still asking whether that answer helps the next contract talk.` })
    const spicy = Object.values(iv.answers).some((a) => /:(trash-talk|mind-games)$/.test(a))
    const rivalName = season?.rivals[0] && spicy ? findRivalFromHeadline(st) : null
    const ra = rivalName ? byName.get(rivalName) : null
    if (ra) add({ id: `${pid}-rival`, at: minutes(iv.at, 40), account: ra.id, replyTo: pid, series: null, tags: [], base: 120, text: ra.persona?.aggressionType === 'clean' ? 'Words are cheap. See you at the next round, I will do my talking on track.' : 'Brave words from someone who still has to get past me. Save the press conference for when you have earned it.' })
  }
  // sponsor ads, woven in
  for (const [i, s] of SPONSORS.entries()) add({ id: `ad-${s.id}-${weeks}`, at: minutes(anchor, -45 * (i + 1)), account: `sp-${s.id}`, promoted: true, series: null, tags: ['#Ad'], topic: 'ad', base: 40,
    text: pickOf([`${s.name}: built for the last lap as much as the first. Trusted by club racers across the ladder. Partner drivers earn up to ${s.objectives.reduce((a, o) => a + o.pay, 0)} cr in objective bonuses.`, `When the lights go out there is one less thing to think about. ${s.name}, official partner of grassroots motorsport. Ask the team about the driver programme.`], rng(`ad|${s.id}|${weeks}`)),
    card: { kind: 'ad', title: s.name, lines: s.objectives.slice(0, 2).map((o) => `${o.label}: +${o.pay} cr`), accent: s.colour } })
  // v1.5.11: calendar news (headlines, rival breakthroughs, transfer rumours, milestones) lands when simulated time reaches it
  const accIds = new Set(accs.map((a) => a.id))
  for (const x of arrivedItems(st, 'news')) {
    const cat = x.cat as NewsCat
    add({ id: `cal-${x.id}`, at: `${x.arrivedOn}T08:00:00.000Z`, account: x.account && accIds.has(x.account) ? x.account : 'paddockwire', series: (x.series as SeriesId | undefined) ?? null, tags: x.tags ?? [], base: x.major ? 600 : 220,
      ...(cat === 'transfer' ? { topic: 'rumour' as const } : cat === 'rival' ? { topic: 'result' as const } : {}),
      text: `${x.title}. ${x.body}`, calendar: true, fresh: isFresh(st, x.arrivedOn),
      ...(x.major ? { card: { kind: 'breaking' as const, title: NEWS_CAT_LABEL[cat], lines: [x.title], accent: x.night && x.night !== 'day' ? '#6366f1' : '#e11d48' } } : {}) })
  }
  // Build-up to the next round: fans and pundits lean on the rivalry and raise the tension.
  const next = season?.rounds.find((r) => r.status !== 'done')
  if (season && next) {
    const sname = seriesName(st, season.series)
    const rival = findRivalFromHeadline(st) ?? season.rivals[0]?.name ?? 'the favourite'
    const hot = st.rivalRoster.find((x) => x.name === rival)
    const heat = hot && hot.rivalry >= 40
    const r = rng(`buildup|${next.id}`)
    const when = minutes(next.date, -60 * 18)
    const pundit = [
      `${next.track.name} is coming and the garage has gone quiet. ${rival} has been the one in ${me}'s mirrors, and nobody in this paddock thinks that is finished.`,
      `Preview: ${sname} at ${next.track.name}. ${rival} against ${me} is the fight people are buying tickets for. One of them leaves with a point to prove.`,
      `The tension is already there. ${rival} and ${me} have history, and ${next.track.name} is exactly the kind of place it boils over.`
    ]
    const fan = [
      `I cannot wait for ${next.track.name}. If ${rival} gets ${me} again the timeline will not let it go. This one feels personal.`,
      `Build-up is doing my head in. ${rival} looked confident in the paddock and ${me} has not said a word. Someone is about to snap.`,
      `All week I have been thinking about ${next.track.name}. ${rival} versus ${me}, no excuses, no safety car. Just get it done.`
    ]
    const rivalLine = [
      `See ${me} at ${next.track.name}. Last time I had the edge. This time I am not leaving a gap.`,
      `${next.track.name} next. ${me} knows where to find me. I will be the one not moving over.`,
      `Enjoy the build-up. ${next.track.name} is where ${me} and I settle it, and I have been waiting for this one.`
    ]
    add({ id: `build-pundit-${next.id}`, at: when, account: 'circuitchronicle', series: season.series, tags: [tag(sname), tag(next.track.name), '#BuildUp'], base: 260, text: pickOf(pundit, r) })
    add({ id: `build-fan-${next.id}`, at: minutes(when, 40), account: pickOf(FANS, r).id, series: season.series, tags: [tag(next.track.name)], base: 90, text: pickOf(fan, r) })
    const rivalAcc = byName.get(rival)
    if (rivalAcc) add({ id: `build-rival-${next.id}`, at: minutes(when, 80), account: rivalAcc.id, series: season.series, tags: [tag(next.track.name)], base: 180, text: pickOf(rivalLine, r) })
    if (heat) add({ id: `build-heat-${next.id}`, at: minutes(when, 120), account: 'paddockhottakes', series: season.series, tags: ['#Rivalry', tag(rival)], base: 140, text: `${rival} and ${me} are not even pretending any more. ${next.track.name} is going to be unpleasant, and I am here for every second of it.` })
  }
  // Stories about the player, named, alongside the other drivers. Present from the
  // moment a season exists, not only after a race result.
  if (season) {
    const sname = seriesName(st, season.series)
    const table = [...season.rivals.map((r) => ({ name: r.name, points: r.points })), { name: me, points: season.points }].sort((a, b) => b.points - a.points)
    const place = table.findIndex((x) => x.name === me) + 1
    const rival = findRivalFromHeadline(st) ?? season.rivals[0]?.name ?? 'the field'
    const when = season.rounds.filter((r) => r.status === 'done').at(-1)?.date ?? season.startDate
    add({ id: `me-form-${season.id}`, at: minutes(when, 5), account: 'apexautosport', series: season.series, tags: [tag(sname), '#FormGuide'], topic: 'result', base: 260,
      text: `${me} is P${place} in the ${sname} on ${season.points} points. ${rival} is the name next to them in every preview. The paddock is writing about both.` })
    add({ id: `me-rival-${season.id}`, at: minutes(when, 15), account: 'paddockhottakes', series: season.series, tags: ['#Rivalry', tag(rival)], base: 200,
      text: `The story of this ${sname} is ${me} and ${rival}. One of them is going to leave this season with the other in their mirrors, and neither looks like blinking.` })
    const last = season.rounds.filter((r) => r.status === 'done' && r.result).at(-1)
    if (last?.result && !last.result.dnf) add({ id: `me-voice-${last.id}`, at: minutes(last.date, 45), account: 'circuitchronicle', series: season.series, tags: [tag(sname)], topic: 'result', base: 180,
      text: `Parc fermé, ${me}: "P${last.result.position} at ${last.track.name}. ${last.result.position === 1 ? 'That one is mine.' : 'Not the result I came for, and I know exactly where it went.'}" The rivalry with ${rival} did not cool off.` })
  }
  return posts.sort((a, b) => b.at.localeCompare(a.at))
}
function findRivalFromHeadline(st: CareerState): string | null {
  const s = curSeason(st)
  const top = s ? [...st.rivalRoster].filter((p) => p.series === s.series && s.rivals.some((r) => r.name === p.name)).sort((a, b) => b.rivalry - a.rivalry)[0] : null
  return top?.name ?? s?.rivals[0]?.name ?? null
}

export function filterFeed(posts: Post[], accs: Account[], f: FeedFilter, series: SeriesId | 'all' = 'all', q = ''): Post[] {
  const kind = new Map(accs.map((a) => [a.id, a.kind]))
  const ql = q.trim().toLowerCase()
  return posts.filter((p) => !p.replyTo).filter((p) => {
    const k = kind.get(p.account)
    const ok = f === 'all' || (f === 'media' && k === 'media') || (f === 'drivers' && k === 'driver') || (f === 'teams' && k === 'team') || (f === 'fans' && k === 'fan') || (f === 'odds' && k === 'odds') || (f === 'other' && !!p.otherClass) || (f === 'ads' && !!p.promoted)
    return ok && (series === 'all' || p.series === series) && (!ql || p.text.toLowerCase().includes(ql) || p.tags.some((t) => t.toLowerCase().includes(ql)))
  })
}
export const repliesTo = (posts: Post[], id: string) => posts.filter((p) => p.replyTo === id).sort((a, b) => a.at.localeCompare(b.at))
export function trending(posts: Post[]): { tag: string; count: number }[] {
  const m = new Map<string, number>()
  for (const p of posts) for (const t of p.tags) if (t !== '#Ad') m.set(t, (m.get(t) ?? 0) + 1 + Math.round(p.likes / 300))
  return [...m].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count).slice(0, 8)
}
const toggleIn = (xs: string[], id: string) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id])
export const toggleLike = (st: CareerState, id: string): CareerState => { const s = socialOf(st); return { ...st, social: { ...s, liked: toggleIn(s.liked, id) } } }
export const toggleRepost = (st: CareerState, id: string): CareerState => { const s = socialOf(st); return { ...st, social: { ...s, reposted: toggleIn(s.reposted, id) } } }
export const toggleBookmark = (st: CareerState, id: string): CareerState => { const s = socialOf(st); return { ...st, social: { ...s, bookmarked: toggleIn(s.bookmarked, id) } } }
export const toggleFollow = (st: CareerState, accountId: string): CareerState => { const s = socialOf(st); return { ...st, social: { ...s, following: toggleIn(s.following, accountId) } } }
