// v1.5.7 motorsport team inbox (request: "Make emails more detailed and interactive and animated").
//
// Pure builder: every email is made from the career's real state (settled rounds, practice telemetry, standings, recorded damage,
// sponsor and team offers, rival challenges, promotions, paddock news). Nothing is invented: a section only appears when the data
// for it exists, and FIXTURE data is labelled. Interactive actions (accept / negotiate / decline offers, accept a challenge, quick
// replies, star / archive / read) are pure state transitions here; "jump" actions are navigation done by the UI.
import { rdPackageText } from './upgradeSystem'
import { createPassTracker, plural, resolvePlayerCar, seriesDisplayName, seriesShortName, type PassPicker } from './mediaText'
import { BRANCH_OFFER_BANK, DEBRIEF_BANK, RD_UPGRADE_BANK, SPONSOR_RENEWAL_BANK, STANDINGS_EMAIL_BANK, SUPERCAR_MANUFACTURER_SPONSOR_BANK, TEAM_OFFER_BANK, WORKSHOP_DAMAGE_BANK } from './mediaBanks'
import { SERIES, SPONSORS, STAGE_LABEL, TEAMS, fmtCr, type SponsorDef } from './catalog'
import { SUPERCAR_STEPUP_SPONSOR_ID, contractLabel, contractRemaining, sponsorClash, sponsorDeal, sponsorLength, sponsorLengths, sponsorOfferCopy, sponsorOfferOpen, sponsorSlotCount, supercarManufacturerOffer, type SponsorLengthId } from './sponsorCareer'
import { MAKER_CLUBS, clubProgress, makerClubById } from './makerClubs'
import { BRANCH_OFFERS, branchOfferStatus, superLicenceStatus, type BranchOfferId } from './branches'
import { calendarDate } from './calendar'
import { daysBetween } from './conditions'
import { CareerError, licenceGrade, news, nextStage, rng, signSponsor, signTeam, standings, teamOffers, tx, upgradeCost, type CareerState, type NewsItem, type Round, type Season } from './engine'
import { ZONE_LABEL, DAMAGE_ZONES, damageOf, faultsFor, hasDamage, performanceImpact, repairQuote, sponsorRepairCover } from './damage'
import { practiceBreakdown } from './practiceReport'
import { lastStandings } from './standings'
import { acceptChallenge, declineChallenge, FORMAT_LABEL, type RivalChallenge } from './rivals'
import { AGGRESSION_INFO, STYLE_INFO, personaOf } from './driverPersona'
import { ENGINE_PARTS, partLevel, partLevelAllowed, partUpgradeCost } from './engineParts'
import { allCareerCars } from './mapping'
import { ENGINEER } from './weekend'
import { arrivedItems, EMAIL_CAT_LABEL, type EmailCat } from './calendar'
import { buildManufacturerAwardDocument } from './letterheads'
import { garageCapacity } from './garageCapacity'
import { fmtDay } from './conditions'
import { resolveDilemma, storyFacts, storyOf, storySummary } from './storyline'
import { betHeadline } from './nemesisBet'
import { buildStewardDecision } from './stewardDecision'
import { auctionEmails } from './auction'
import { kartGoverningBody, kartGoverningBodyForSeason, kartGoverningText, type KartGoverningBody } from './kartGoverningBody'

export type InboxCategory = 'team' | 'sponsor' | 'rival' | 'offer' | 'league'
export type InboxFilter = 'all' | 'unread' | 'team' | 'sponsors' | 'rivals' | 'offers' | 'workshop' | 'starred' | 'archived'
export const INBOX_FILTERS: { id: InboxFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }, { id: 'team', label: 'Team' }, { id: 'sponsors', label: 'Sponsors' }, { id: 'rivals', label: 'Rivals' }, { id: 'offers', label: 'Offers' }, { id: 'workshop', label: 'Workshop' }, { id: 'starred', label: 'Starred' }, { id: 'archived', label: 'Archived' }
]
export type CareerJump = 'garage' | 'weekend' | 'dealer' | 'season' | 'rivals' | 'team' | 'ledger' | 'licences' | 'calendar' | 'story' | 'freeroam'
export type Tone = 'good' | 'bad' | 'warn' | 'info'
export type EmailSection =
  | { kind: 'text'; text: string }
  | { kind: 'stats'; title: string; rows: { label: string; value: string; tone?: Tone }[] }
  | { kind: 'table'; title: string; head: string[]; rows: string[][]; highlight?: number; note?: string }
  | { kind: 'list'; title: string; items: string[]; tone?: Tone }
  | { kind: 'terms'; title: string; rows: { label: string; value: string }[] }
  | { kind: 'steward-doc'; doc: import('./stewardDecision').StewardDecisionDoc }
  | { kind: 'manufacturer-award-doc'; doc: import('./letterheads').OfficialManufacturerAwardDoc }
export type EmailAction =
  | { kind: 'jump'; tab: CareerJump; label: string; sel?: string }
  | { kind: 'accept-sponsor'; id: string; label: string; disabled?: string }
  | { kind: 'negotiate-sponsor'; id: string; label: string }
  | { kind: 'choose-sponsor-length'; id: string; length: SponsorLengthId; label: string }
  | { kind: 'accept-team'; id: string; label: string }
  | { kind: 'decline-offer'; label: string }
  | { kind: 'accept-challenge'; id: string; label: string }
  | { kind: 'decline-challenge'; id: string; label: string }
  | { kind: 'accept-invite'; id: string; label: string }
  | { kind: 'decline-invite'; id: string; label: string }
  | { kind: 'accept-branch-offer'; id: BranchOfferId; label: string }
  | { kind: 'decline-branch-offer'; id: BranchOfferId; label: string }
  | { kind: 'reply'; options: string[] }
  /** v1.5.38 audit: answer a story email (dilemma) straight from the inbox */
  | { kind: 'story-choice'; dilemma: string; choice: string; label: string }
  | { kind: 'accept-auction'; id: string; label: string }
  | { kind: 'decline-auction'; id: string; label: string }

export interface EmailBrand {
  /** Governing body shown on karting emails, chosen from the relevant karting season. */
  kartGoverningBody?: { name: string; logo: KartGoverningBody['logoKey'] }
  org: string
  /** Display-only realistic sender address (no real email is ever sent). */
  address: string
  logo?: string
  colour: string
  badge?: string
}

export interface Email {
  id: string
  at: string
  from: { name: string; role: string }
  brand?: EmailBrand
  category: InboxCategory
  filters: InboxFilter[]
  subject: string
  preview: string
  sections: EmailSection[]
  actions: EmailAction[]
  priority: 'high' | 'normal'
  fixture?: boolean
}
export interface InboxState {
  read: string[]
  starred: string[]
  archived: string[]
  deleted?: string[]
  replies: Record<string, { text: string; at: string }>
  offers: Record<string, { status: 'open' | 'accepted' | 'declined' | 'negotiated' | 'firm'; bonus?: number; at: string; length?: SponsorLengthId }>
}
export const emptyInbox = (): InboxState => ({ read: [], starred: [], archived: [], deleted: [], replies: {}, offers: {} })
export const inboxOf = (st: Pick<CareerState, 'inbox'>): InboxState => ({ ...emptyInbox(), ...(st.inbox ?? {}) })
const LIST_CAP = 600
const fail = (m: string): never => { throw new CareerError(m) }
const fmtLap = (s: number | null | undefined) => { if (!s || !Number.isFinite(s)) return '—'; const m = Math.floor(s / 60); const r = s - m * 60; return m ? `${m}:${r.toFixed(3).padStart(6, '0')}` : r.toFixed(3) }
const SAM = { name: ENGINEER.name, role: 'Race engineer' }
const WORKSHOP = { name: 'Garage workshop', role: 'Chief mechanic' }
const LEAGUE = { name: 'League office', role: 'Series administration' }
const PADDOCK = { name: 'Paddock news', role: 'Team manager' }

function standingsTable(season: Season): EmailSection {
  const table = standings(season)
  const me = table.findIndex((x) => x.id === 'me')
  const rows = table.map((x, i) => [String(i + 1), x.id === 'me' ? 'You' : x.name, String(x.points), x.team ?? ''])
  return { kind: 'table', title: `Championship standings · Season ${season.number}`, head: season.teams ? ['Pos', 'Driver', 'Pts', 'Team'] : ['Pos', 'Driver', 'Pts'], rows: season.teams ? rows : rows.map((r) => r.slice(0, 3)), highlight: me }
}

function debriefEmail(st: CareerState, season: Season, r: Round, picker?: PassPicker): Email | null {
  const res = r.result
  if (!res) return null
  const race = r.race ?? null
  const ser = st.seriesNames[season.series] ?? SERIES.find((s) => s.id === season.series)?.name ?? season.series
  const rows: { label: string; value: string; tone?: Tone }[] = [
    { label: 'Finish', value: res.dnf ? `DNF (${res.dnf.reason})` : `P${res.position}${res.basis === 'ac-result' ? ' (AC result)' : ' (vs pace targets)'}`, tone: res.dnf ? 'bad' : res.position <= 3 ? 'good' : undefined },
    { label: 'Points', value: String(res.points) },
    { label: 'Prize', value: fmtCr(res.prize), tone: 'good' }
  ]
  const bonus = res.bonuses.reduce((a, b) => a + b.amount, 0)
  if (bonus) rows.push({ label: 'Bonuses', value: `${fmtCr(bonus)} (${res.bonuses.map((b) => b.label).join(', ')})`, tone: 'good' })
  if (r.qualifying?.position) rows.push({ label: 'Qualified', value: `P${r.qualifying.position}` })
  if (race?.best) rows.push({ label: 'Best race lap', value: fmtLap(race.best) })
  if (race?.avg) rows.push({ label: 'Average lap', value: fmtLap(race.avg) })
  if (race?.spread != null) rows.push({ label: 'Lap spread', value: `${race.spread.toFixed(2)} s`, tone: race.spread <= 1 ? 'good' : race.spread > 2 ? 'warn' : undefined })
  if (race) rows.push({ label: 'Clean run', value: `${race.cleanRun} laps${race.invalid ? ` · ${race.invalid} invalid` : ''}`, tone: race.invalid ? 'warn' : 'good' })
  const notes: string[] = []
  if (r.reference?.lap && race?.best) notes.push(`Best lap ${race.best <= r.reference.lap ? `${(r.reference.lap - race.best).toFixed(2)} s under` : `${(race.best - r.reference.lap).toFixed(2)} s over`} the ${r.reference.source} reference (${fmtLap(r.reference.lap)}).`)
  if (race?.spread != null && race.spread > 1.2) notes.push(`Lap spread ${race.spread.toFixed(2)} s: the fastest drivers here stay inside a second. Consistency is your next easy gain.`)
  if (race?.invalid) notes.push(`${race.invalid} lap${race.invalid > 1 ? 's' : ''} lost to track limits. Every one of those is a lap of points-pace thrown away.`)
  if (r.qualifying?.position && !res.dnf && res.position < r.qualifying.position) notes.push(`Up ${r.qualifying.position - res.position} place${r.qualifying.position - res.position > 1 ? 's' : ''} from the grid: good racecraft.`)
  if (r.qualifying?.position && !res.dnf && res.position > r.qualifying.position) notes.push(`Lost ${res.position - r.qualifying.position} place${res.position - r.qualifying.position > 1 ? 's' : ''} from the grid: look at the first lap and the defending.`)
  if (res.restarted) notes.push(`Restarted ${res.restarted}× (prize cut).`)
  const dmg = (r.sessionDamage ?? []).flatMap((d) => DAMAGE_ZONES.filter((k) => d.zones[k] >= 0.5).map((k) => `${ZONE_LABEL[k]} +${Math.round(d.zones[k])}% (${d.key})`))
  const sections: EmailSection[] = [
    { kind: 'text', text: (() => {
      const carInfo = resolvePlayerCar(st, season.carUid, season)
      const group = res.dnf ? 'dnf' : res.position === 1 ? 'win' : res.position <= 3 ? 'podium' : res.position <= 10 ? 'points' : 'back'
      const pool = DEBRIEF_BANK.filter((t) => t.group === group)
      const tpl = (picker ?? createPassTracker(st, 'debrief')).pick(pool, `debrief:${season.id}:${r.id}`, Math.min(4, pool.length - 1))
      const zones = r.sessionDamage?.at(-1)?.zones ?? null
      const damagePct = zones ? Math.max(0, Math.round(100 - performanceImpact(zones).conditionPct)) : 0
      const rr = (r.rivalResults ?? []).map((x) => ({ x, p: season.rivals.find((v) => v.id === x.id) })).filter((y) => y.p).sort((a, b) => Math.abs(a.x.position - (res.position ?? 99)) - Math.abs(b.x.position - (res.position ?? 99)))[0]
      return tpl.text({
        round: r.index, track: r.track.name, series: ser, car: carInfo.label,
        position: res.position, dnf: !!res.dnf, clean: res.clean,
        gained: r.qualifying?.position && !res.dnf ? r.qualifying.position - res.position : undefined,
        damagePct, penalties: r.stewards?.length ?? 0,
        rivalName: rr?.p?.name, rivalAhead: rr ? rr.x.position < (res.position ?? 99) : undefined
      })
    })() },
    { kind: 'stats', title: 'Race result & telemetry', rows }
  ]
  if (notes.length) sections.push({ kind: 'list', title: 'Engineer notes', items: notes })
  if (dmg.length) sections.push({ kind: 'list', title: 'Damage recorded this weekend', items: dmg, tone: 'bad' })
  sections.push(standingsTable(season))
  return { id: `debrief:${r.id}`, at: r.date, from: SAM, category: 'team', filters: ['team'], subject: `Debrief · R${r.index} ${r.track.name}: ${res.dnf ? 'DNF' : `P${res.position}`}`, preview: `${ser} · ${res.points} pts · ${fmtCr(res.prize)}${race?.best ? ` · best ${fmtLap(race.best)}` : ''}`, sections,
    actions: [{ kind: 'jump', tab: 'weekend', label: 'Open the debrief' }, { kind: 'jump', tab: 'season', label: 'Standings' }, { kind: 'reply', options: ['Copy that, Sam. On it for next round.', 'Let’s work on consistency next time.', 'Book me extra practice before the next round.'] }],
    priority: res.position <= 3 && !res.dnf ? 'high' : 'normal', fixture: !!res.fixture }
}

function practiceEmail(st: CareerState, season: Season, r: Round): Email | null {
  const p = r.practice
  if (!p || !p.laps.length) return null
  const stnd = r.standings?.find((x) => x.kind === 'practice') ?? null
  const dmg = r.sessionDamage?.find((x) => x.key === 'practice')?.zones ?? null
  const pb = practiceBreakdown(p, { ref: r.reference ?? null, standings: stnd, damage: dmg })
  const s = pb.stats
  const rows: { label: string; value: string; tone?: Tone }[] = [{ label: 'Laps', value: `${s.laps} (${s.valid} valid)` }, { label: 'Best lap', value: fmtLap(s.best) }]
  if (s.median) rows.push({ label: 'Median racing lap', value: fmtLap(s.median) })
  if (s.stdev != null) rows.push({ label: 'Consistency (σ)', value: `${s.stdev.toFixed(2)} s`, tone: s.stdev < 0.6 ? 'good' : s.stdev > 1.2 ? 'warn' : undefined })
  if (s.theoreticalGain) rows.push({ label: 'Theoretical best', value: `${fmtLap(s.theoretical)} (−${s.theoreticalGain.toFixed(2)} s)` })
  if (s.rival) rows.push({ label: 'Fastest AI', value: `${s.rival.name} ${fmtLap(s.rival.best)} (${s.rival.gap >= 0 ? '+' : ''}${s.rival.gap.toFixed(2)} s)`, tone: s.rival.gap <= 0 ? 'good' : undefined })
  if (s.cuts) rows.push({ label: 'Track-limit cuts', value: String(s.cuts), tone: 'warn' })
  const sections: EmailSection[] = [{ kind: 'text', text: pb.headline }, { kind: 'stats', title: 'Practice telemetry', rows }]
  if (s.sectors.length) sections.push({ kind: 'table', title: 'Sectors', head: ['Sector', 'Best', 'Average', 'Spread'], rows: s.sectors.map((x) => [`S${x.index + 1}`, fmtLap(x.best), fmtLap(x.avg), `${x.spread.toFixed(2)} s`]) })
  if (pb.good.length) sections.push({ kind: 'list', title: 'What went well', items: pb.good, tone: 'good' })
  if (pb.bad.length) sections.push({ kind: 'list', title: 'What cost you time', items: pb.bad, tone: 'bad' })
  if (pb.improve.length) sections.push({ kind: 'list', title: 'How to improve', items: pb.improve, tone: 'info' })
  return { id: `practice:${r.id}`, at: p.at, from: SAM, category: 'team', filters: ['team'], subject: `Practice notes · ${r.track.name}`, preview: `Best ${fmtLap(s.best)} over ${s.laps} laps${s.rival ? ` · fastest AI ${s.rival.gap >= 0 ? '+' : ''}${s.rival.gap.toFixed(2)} s` : ''}`, sections,
    actions: [{ kind: 'jump', tab: 'weekend', label: 'Open the briefing' }, { kind: 'reply', options: ['Got it. I’ll work on those sectors.', 'Can we look at a setup change?', 'Understood, Sam.'] }], priority: 'normal', fixture: !!p.fixture }
}

function sponsorOffer(st: CareerState, d: SponsorDef, ib: InboxState, recentIds?: string[]): Email | null {
  if (st.sponsors.some((s) => s.id === d.id) || licenceGrade(st) < d.minLicenceGrade) return null
  if (d.requiresFlag && !st.story?.flags[d.requiresFlag]) return null
  if (d.level && !sponsorOfferOpen(st, d)) return null
  const id = `offer:sponsor:${d.id}`
  const dec = ib.offers[id]
  if (dec?.status === 'declined' || dec?.status === 'accepted') return null
  const cover = sponsorRepairCover({ sponsors: [...st.sponsors, { id: d.id, since: '', met: [] }], team: st.team, licences: st.licences })
  const now = sponsorRepairCover({ sponsors: st.sponsors, team: st.team, licences: st.licences })
  const slots = sponsorSlotCount(st)
  const full = st.sponsors.length >= slots
  const clash = sponsorClash(st, d)
  const copy = sponsorOfferCopy(st, d, recentIds)
  if (recentIds) recentIds.push(copy.id)
  const chosen = sponsorLength(d, dec?.length)
  const deal = sponsorDeal(d, st.startedAt ?? '', chosen.id)
  const terms = [
    { label: 'Contract length', value: `${chosen.label}. ${chosen.note}` },
    { label: 'Choices', value: sponsorLengths(d).map((x) => `${x.label}: ${fmtCr(Math.round(d.retainer * x.payFactor))} a round`).join(' · ') },
    { label: 'Retainer', value: `${fmtCr(deal.retainer ?? d.retainer)} every round you enter` },
    { label: 'Win bonus', value: fmtCr(deal.winBonus ?? 0) },
    { label: 'Podium bonus', value: fmtCr(deal.podiumBonus ?? 0) },
    ...d.objectives.map((o) => ({ label: 'Objective', value: `${o.kind === 'top-n' ? o.label.replace(String(o.n), String(Math.max(1, o.n + chosen.objectiveEase))) : o.label}: ${fmtCr(o.pay)}` })),
    { label: 'Repair cover', value: `${now.pct}% → ${cover.pct}% of every repair bill` }
  ]
  if (d.livery) terms.push({ label: 'Livery', value: d.livery })
  if (d.penalty) terms.push({ label: 'Penalty / termination', value: d.penalty })
  if (dec?.status === 'negotiated' && dec.bonus) terms.push({ label: 'Signing bonus (negotiated)', value: fmtCr(dec.bonus) })
  if (dec?.status === 'firm') terms.push({ label: 'Negotiation', value: 'Terms are final: they would not move.' })
  const blocked = full ? `${slots} sponsor slots at this level` : clash ?? undefined
  return { id, at: dec?.at ?? st.startedAt ?? new Date(0).toISOString(), from: { name: d.name, role: 'Sponsorship manager' }, category: 'offer', filters: ['sponsors', 'offers'], subject: copy.subject, preview: `${chosen.label} · ${fmtCr(deal.retainer ?? d.retainer)} a round · win ${fmtCr(deal.winBonus ?? 0)}`,
    sections: [{ kind: 'text', text: `${copy.intro} Pick a length, or counter for a different one.${blocked ? ' ' + blocked + '.' : ''}` }, { kind: 'terms', title: 'Terms', rows: terms }],
    actions: [...sponsorLengths(d).map((x) => ({ kind: 'choose-sponsor-length' as const, id: d.id, length: x.id, label: x.label })), { kind: 'accept-sponsor' as const, id: d.id, label: `Accept ${chosen.label}`, ...(blocked ? { disabled: blocked } : {}) }, ...(dec?.status === 'negotiated' || dec?.status === 'firm' ? [] : [{ kind: 'negotiate-sponsor' as const, id: d.id, label: 'Negotiate length or pay' }]), { kind: 'decline-offer' as const, label: 'Decline' }, { kind: 'jump' as const, tab: 'team' as const, label: 'Sponsors & teams' }], priority: 'high' }
}

function teamOfferEmail(st: CareerState, t: (typeof TEAMS)[number], ib: InboxState, picker?: PassPicker): Email | null {
  const id = `offer:team:${t.id}`
  if (ib.offers[id]) return null
  const carInfo = resolvePlayerCar(st)
  const seriesLabel = t.series.map((sid) => seriesShortName(st, sid)).join(', ')
  const ctx = { teamName: t.name, seriesLabel, car: carInfo.label, salary: fmtCr(t.salary), coversEntry: t.coversEntry, clause: t.clause, wins: st.stats.wins, podiums: st.stats.podiums }
  const tpl = (picker ?? createPassTracker(st, 'teamOffer')).pick(TEAM_OFFER_BANK, `teamOffer:${t.id}:${st.stats.races}:${st.stats.wins}`, 6)
  return { id, at: st.startedAt ?? new Date(0).toISOString(), from: { name: t.name, role: 'Team principal' }, category: 'offer', filters: ['team', 'offers'], subject: tpl.subject(ctx), preview: `${fmtCr(t.salary)} a round${t.coversEntry ? ' · entry fees covered' : ''}`,
    sections: [{ kind: 'text', text: tpl.body(ctx) }, { kind: 'terms', title: 'Contract', rows: [{ label: 'Series', value: seriesLabel }, { label: 'Salary', value: `${fmtCr(t.salary)} per round` }, { label: 'Podium bonus', value: `${fmtCr(Math.round(t.salary * 0.5))} per podium` }, { label: 'Target', value: t.clause }, { label: 'Entry fees', value: t.coversEntry ? 'Covered by the team' : 'Paid by you' }, { label: 'Repair cover', value: '+10% sponsor repair cover with a team contract' }] }],
    actions: [{ kind: 'accept-team', id: t.id, label: 'Sign' }, { kind: 'decline-offer', label: 'Decline' }, { kind: 'jump', tab: 'team', label: 'Sponsors & teams' }], priority: 'high' }
}

function challengeEmail(st: CareerState, c: RivalChallenge): Email {
  const p = (st.rivalRoster ?? []).find((x) => x.id === c.rivalId)
  const per = p ? personaOf(p) : null
  const stake = c.stake.kind === 'credits' ? `${fmtCr(c.stake.amount)} stake` : c.stake.kind === 'reputation' ? `Reputation ±${c.stake.amount}` : 'Winner takes the “Giant Killer” title'
  const sections: EmailSection[] = [{ kind: 'text', text: `“${c.message}”` }, { kind: 'terms', title: 'The challenge', rows: [{ label: 'Format', value: FORMAT_LABEL[c.format] }, { label: 'Track', value: c.track.name }, { label: 'Stake', value: stake }, { label: 'Expires', value: new Date(c.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }] }]
  if (per) sections.push({ kind: 'stats', title: `Scouting report · ${c.rivalName}`, rows: [{ label: 'Style', value: STYLE_INFO[per.style].label }, { label: 'Aggression', value: AGGRESSION_INFO[per.aggressionType].label }, { label: 'Skill', value: `${per.skillTier} (${per.skill})` }, { label: 'Head-to-head', value: `${p!.h2h.won}–${p!.h2h.lost}` }] })
  return { id: `challenge:${c.id}`, at: c.createdAt, from: { name: c.rivalName, role: 'Rival' }, category: 'rival', filters: ['rivals'], subject: `Challenge from ${c.rivalName}`, preview: `${FORMAT_LABEL[c.format]} at ${c.track.name} · ${stake}`, sections,
    actions: c.status === 'open' ? [{ kind: 'accept-challenge', id: c.id, label: 'Accept' }, { kind: 'decline-challenge', id: c.id, label: 'Decline' }, { kind: 'jump', tab: 'rivals', label: 'Rivals' }] : [{ kind: 'jump', tab: 'rivals', label: 'Launch from Rivals' }], priority: 'high' }
}

function promotionEmails(st: CareerState): Email[] {
  return (st.promotedDrivers ?? []).map((d) => {
    const prof = (st.rivalRoster ?? []).filter((p) => p.name === d.name).at(-1)
    const per = prof ? personaOf(prof) : null
    const last = d.history.at(-1)
    const sections: EmailSection[] = [
      { kind: 'text', text: d.active ? `${d.name} finished P${last?.position ?? '?'} in Season ${last?.season ?? '?'} and moves up the ranks with you. Expect them on your grid next season as a front-runner.` : `${d.name} could not keep up with your progress and stays behind.` },
      { kind: 'stats', title: 'Rivalry file', rows: [{ label: 'Seasons together', value: String(d.seasonsWithPlayer) }, { label: 'Promotions', value: String(d.promotions) }, { label: 'Race head-to-head', value: `You ${d.h2h.ahead} – ${d.h2h.behind} ${d.name.split(' ')[0]}`, tone: d.h2h.ahead >= d.h2h.behind ? 'good' : 'warn' }, { label: 'Rivalry', value: `${d.rivalry}/100` }] },
      { kind: 'table', title: 'Career history', head: ['Season', 'Series', 'Tier', 'Pos', 'Pts'], rows: d.history.map((h) => [String(h.season), st.seriesNames[h.series] ?? SERIES.find((s) => s.id === h.series)?.short ?? h.series, String(h.tier), `P${h.position}`, String(h.points)]) }
    ]
    if (per) sections.push({ kind: 'stats', title: 'Driver profile', rows: [{ label: 'Style', value: STYLE_INFO[per.style].label }, { label: 'Aggression', value: `${AGGRESSION_INFO[per.aggressionType].label}: ${AGGRESSION_INFO[per.aggressionType].note}` }, { label: 'Skill', value: `${per.skillTier} (${per.skill})` }, { label: 'Consistency', value: `${per.consistency}/100` }, { label: 'Strengths', value: per.strengths.join(', ') }, { label: 'Weaknesses', value: per.weaknesses.join(', ') }] })
    return { id: `promo:${d.name}:${d.leftAt ?? d.promotedAt}`, at: d.leftAt ?? d.promotedAt, from: LEAGUE, category: 'league' as const, filters: ['rivals'] as InboxFilter[], subject: d.active ? `Promotion dispatch · ${d.name} moves up with you` : `League dispatch · ${d.name} stays behind`, preview: `P${last?.position ?? '?'} in Season ${last?.season ?? '?'} · H2H ${d.h2h.ahead}–${d.h2h.behind}`, sections, actions: [{ kind: 'jump' as const, tab: 'rivals' as const, label: 'Rivals' }, { kind: 'reply' as const, options: ['Bring it on.', 'Good. I want to beat them on merit.'] }], priority: d.active ? 'high' as const : 'normal' as const }
  })
}

function workshopEmails(st: CareerState): Email[] {
  const out: Email[] = []
  const wdPicker = createPassTracker(st, 'workshopDamage')
  const rdPicker = createPassTracker(st, 'rdUpgrade')
  const catalog = allCareerCars(st.modList)
  for (const own of st.cars) {
    const def = catalog.find((c) => c.id === own.carId)
    if (!def) continue
    const z = damageOf(own)
    if (hasDamage(z)) {
      const q = repairQuote(st, own, def)
      const imp = performanceImpact(z)
      const flts = faultsFor(z)
      const wdTpl = wdPicker.pick(WORKSHOP_DAMAGE_BANK, `damage:${own.uid}:${own.damage?.updatedAt ?? ''}`, 4)
      out.push({ id: `damage:${own.uid}:${own.damage?.updatedAt ?? ''}`, at: own.damage?.updatedAt ?? new Date(0).toISOString(), from: WORKSHOP, category: 'team', filters: ['workshop', 'team'], subject: `Workshop report · ${def.name} at ${Math.round(imp.conditionPct)}%`, preview: `${plural(flts.length, 'fault')} · repair ${fmtCr(q.net)} after ${q.sponsorPct}% sponsor cover`,
        sections: [{ kind: 'text', text: wdTpl.text({ car: def.name, conditionPct: Math.round(imp.conditionPct), faultCount: flts.length, netCost: fmtCr(q.net), sponsorPct: q.sponsorPct }) }, { kind: 'stats', title: 'Condition', rows: [{ label: 'Condition', value: `${Math.round(imp.conditionPct)}%`, tone: 'bad' }, { label: 'Top speed', value: `−${imp.topSpeedPct}%` }, { label: 'Cornering grip', value: `−${imp.corneringGripPct}%` }, { label: 'Braking stability', value: `−${imp.brakingStabilityPct}%` }, ...(imp.pullSide ? [{ label: 'Pulls', value: `${imp.pullSide} (${imp.pullDeg}°)` }] : [])] },
          { kind: 'list', title: 'Faults found', items: faultsFor(z).map((f) => `${f.part}: ${f.issue}. ${f.effect}.`), tone: 'bad' }, { kind: 'terms', title: 'Repair quote', rows: [{ label: 'Bill', value: fmtCr(q.total) }, { label: `Sponsors cover ${q.sponsorPct}%`, value: `−${fmtCr(q.sponsorCovered)}` }, { label: 'You pay', value: fmtCr(q.net) }] }],
        actions: [{ kind: 'jump', tab: 'garage', label: 'Repair in the Garage', sel: own.uid }], priority: 'high' })
    }
    const ns = nextStage(own.stage)
    const items: string[] = []
    if (ns && st.credits >= upgradeCost(def, ns)) items.push(`${STAGE_LABEL[ns]} kit: ${fmtCr(upgradeCost(def, ns))} (more power for the whole field's spec, higher event tiers)`)
    for (const p of ENGINE_PARTS) { const n = partLevel(own, p.id) + 1; if (n <= 3 && partLevelAllowed(own.stage, n) && st.credits >= partUpgradeCost(def, p.id, n)) items.push(`${p.short} L${n} · ${p.tiers[n]}: ${fmtCr(partUpgradeCost(def, p.id, n))}`) }
    if (items.length) out.push({ id: `upgrade:${own.uid}:${own.stage}:${ENGINE_PARTS.map((p) => partLevel(own, p.id)).join('')}`, at: st.ledger.at(-1)?.at ?? new Date(0).toISOString(), from: { name: 'R&D department', role: 'Engineering' }, category: 'team', filters: ['team'], subject: `R&D · ${items.length} upgrade${items.length > 1 ? 's' : ''} affordable for the ${def.name}`, preview: items[0],
      sections: [{ kind: 'text', text: rdPicker.pick(RD_UPGRADE_BANK, `rd:${own.uid}:${own.stage}:${items.length}`, 3).text(def.name, fmtCr(st.credits), items.length) }, { kind: 'list', title: 'Available now', items, tone: 'info' }], actions: [{ kind: 'jump', tab: 'garage', label: 'Open the engine bay', sel: own.uid }], priority: 'normal' })
  }
  return out
}

const NEWS_FROM: Record<NewsItem['kind'], { from: { name: string; role: string }; cat: InboxCategory; filters: InboxFilter[]; jump?: CareerJump }> = {
  result: { from: SAM, cat: 'team', filters: ['team'], jump: 'season' },
  purchase: { from: PADDOCK, cat: 'team', filters: ['team'], jump: 'garage' },
  contract: { from: PADDOCK, cat: 'offer', filters: ['team', 'offers'], jump: 'team' },
  sponsor: { from: { name: 'Commercial desk', role: 'Sponsorship' }, cat: 'sponsor', filters: ['sponsors'], jump: 'team' },
  licence: { from: LEAGUE, cat: 'league', filters: ['team'], jump: 'licences' },
  season: { from: LEAGUE, cat: 'league', filters: ['team', 'rivals'], jump: 'season' },
  pb: { from: SAM, cat: 'team', filters: ['team'] },
  info: { from: PADDOCK, cat: 'team', filters: ['team'] }
}

/** Every email for the career, newest first. Archived ones are included (the UI filters them). */
const INVITE_AGAIN_DAYS = 14

function inviteTargets(st: CareerState): { id: string; brand: string; name: string; cars: string[] }[] {
  const vw = allCareerCars().filter((c) => c.series === 'vwclub').map((c) => c.id)
  return [
    { id: 'vwclub', brand: 'Volkswagen', name: st.seriesNames?.vwclub ?? 'Classic Dub Club Challenge', cars: vw },
    ...MAKER_CLUBS.map((c) => ({ id: c.id, brand: c.brand, name: st.seriesNames?.[c.id] ?? c.name, cars: [...c.cars] }))
  ]
}

/** An invitation email, only while the player still qualifies. A declined invite returns after 14 in-game days, and only if they still qualify — selling a car and dropping below the requirement sends nothing. */
function inviteEmails(st: CareerState): Email[] {
  const ib = inboxOf(st)
  const today = calendarDate(st)
  const out: Email[] = []
  for (const club of inviteTargets(st)) {
    const prog = clubProgress(st, club.id, club.cars)
    if (!prog.open) continue
    if (ib.offers[`invite:${club.id}`]?.status === 'accepted') continue
    const declined = Object.entries(ib.offers).filter(([k, v]) => k.startsWith(`invite:${club.id}:`) && v.status === 'declined')
    const last = declined.sort((a, b) => b[1].at.localeCompare(a[1].at))[0]
    if (last && daysBetween(last[1].at.slice(0, 10), today) < INVITE_AGAIN_DAYS) continue
    const cycle = declined.length + 1
    const id = `invite:${club.id}:${cycle}`
    out.push({
      id, at: `${today}T09:00:00.000Z`, from: { name: `${club.brand} Club`, role: 'Series secretary' }, category: 'offer', filters: ['offers'],
      subject: `Invitation: ${club.name}`,
      preview: `You have earned a place in the ${club.name}. Accept to enter, or decline and we will write again in 14 days if you still qualify.`,
      sections: [
        { kind: 'text', text: `The ${club.name} is invitation only, and you have met the standard. ${prog.text} The series is open to you from the next season you plan.` },
        { kind: 'text', text: 'Accept and the series is yours to enter. Decline and this invitation closes. We will write again in 14 in-game days, but only if you still meet the requirement. Sell a car or fall short of the wins and there will be no letter.' },
        { kind: 'stats', title: 'Your standing', rows: [{ label: 'Wins in a ' + club.brand, value: `${prog.wins} / ${prog.need.wins}`, tone: 'good' }, { label: club.brand + ' cars owned', value: `${prog.owned} / ${prog.need.own}` }] }
      ],
      actions: [{ kind: 'accept-invite', id: club.id, label: 'Accept invitation' }, { kind: 'decline-invite', id: club.id, label: 'Decline' }],
      priority: 'high'
    })
  }
  return out
}

export function acceptInvite(st: CareerState, seriesId: string, at = new Date().toISOString()): CareerState {
  const club = seriesId === 'vwclub' ? { name: 'the VW Club' } : makerClubById(seriesId)
  if (!club && seriesId !== 'vwclub') fail('Unknown series.')
  return withInbox(news(st, 'info', `Invitation accepted: ${club?.name ?? seriesId}. You can plan a season in it.`, undefined, at), (ib) => ({ ...ib, offers: { ...ib.offers, [`invite:${seriesId}`]: { status: 'accepted', at } } }))
}

export function declineInvite(st: CareerState, seriesId: string, at = new Date().toISOString()): CareerState {
  const ib = inboxOf(st)
  const cycle = Object.keys(ib.offers).filter((k) => k.startsWith(`invite:${seriesId}:`) && ib.offers[k]?.status === 'declined').length + 1
  return withInbox(st, (x) => ({ ...x, archived: addTo(x.archived, `invite:${seriesId}:${cycle}`), offers: { ...x.offers, [`invite:${seriesId}:${cycle}`]: { status: 'declined', at } } }))
}

/** Official manufacturer sponsorship & free supercar allocation earned on completing Hot Hatch National, European and International P1. */
function supercarManufacturerSponsorEmail(st: CareerState, ib: InboxState, picker: ReturnType<typeof createPassTracker>): Email | null {
  const offer = supercarManufacturerOffer(st)
  if (!offer || !offer.earned || offer.claimed) return null
  const id = `offer:sponsor:${SUPERCAR_STEPUP_SPONSOR_ID}`
  if (ib.offers[id]?.status === 'declined') return null
  const today = calendarDate(st)
  const tpl = picker.pick(SUPERCAR_MANUFACTURER_SPONSOR_BANK, `sc-mfg:${offer.brand.logoKey}:${offer.car.id}:${today}`, 3)
  const ctx = {
    manufacturerName: offer.brand.division,
    brandName: offer.brand.brandName,
    carName: offer.car.name,
    garageGrant: fmtCr(offer.garageUpgradeGrant),
    garageFrom: offer.garageFrom,
    garageTo: offer.garageTo
  }
  const doc = buildManufacturerAwardDocument({
    st,
    manufacturerName: offer.brand.division,
    brandName: offer.brand.brandName,
    logoKey: offer.brand.logoKey,
    accentColour: offer.brand.colour,
    signatory: offer.brand.signatory,
    driverName: 'Driver',
    carId: offer.car.id,
    carName: offer.car.name,
    garageUpgradeGrant: offer.garageUpgradeGrant,
    garageLabelFrom: offer.garageFrom,
    garageLabelTo: offer.garageTo,
    deliveryDestination: offer.deliveryDestination
  })
  return {
    id,
    at: `${today}T09:45:00.000Z`,
    from: { name: offer.brand.division, role: 'Manufacturer Motorsport Programme' },
    brand: {
      org: offer.brand.division,
      address: `programme@${offer.brand.domain}`,
      logo: offer.brand.logoKey,
      colour: offer.brand.colour,
      badge: 'Manufacturer Sponsor'
    },
    category: 'offer',
    filters: ['sponsors', 'offers'],
    subject: tpl.subject(ctx),
    preview: `Free ${offer.car.name} + ${fmtCr(offer.garageUpgradeGrant)} garage upgrade grant (${offer.garageFrom} → ${offer.garageTo}).`,
    sections: [
      { kind: 'text', text: tpl.body(ctx) },
      { kind: 'manufacturer-award-doc', doc }
    ],
    actions: [
      { kind: 'accept-sponsor', id: SUPERCAR_STEPUP_SPONSOR_ID, label: `Accept Free ${offer.car.name} & Sponsorship` },
      { kind: 'jump', tab: 'garage', label: 'Garage' }
    ],
    priority: 'high'
  }
}

export function buildInbox(st: CareerState): Email[] {
  const ib = inboxOf(st)
  const out: Email[] = []
  const debPicker = createPassTracker(st, 'debrief')
  const teamPicker = createPassTracker(st, 'teamOffer')
  const branchPicker = createPassTracker(st, 'branchOffer')
  const renewPicker = createPassTracker(st, 'sponsorRenewal')
  const standingsPicker = createPassTracker(st, 'standingsEmail')
  const spOfferRecent: string[] = [...(st.mediaMemory?.recent?.sponsorOffer ?? [])]
  const cur = st.seasons.find((s) => !s.done) ?? st.seasons.at(-1)
  for (const season of st.seasons) for (const r of season.rounds) {
    const d = debriefEmail(st, season, r); if (d) out.push(d)
    const p = practiceEmail(st, season, r); if (p) out.push(p)
  }
  if (cur && cur.rounds.some((r) => r.status === 'done')) {
    const done = cur.rounds.filter((r) => r.status === 'done')
    const last = done.at(-1)!
    const table = standings(cur)
    const me = table.findIndex((x) => x.id === 'me') + 1
    out.push({ id: `standings:${cur.id}:${done.length}`, at: last.date, from: LEAGUE, category: 'league', filters: ['team', 'rivals'], subject: `Standings · Season ${cur.number} after R${last.index}`, preview: `You are P${me} with ${cur.points} pts · leader ${table[0]?.id === 'me' ? 'you' : table[0]?.name} ${table[0]?.points ?? 0} pts`,
      sections: [{ kind: 'text', text: standingsPicker.pick(STANDINGS_EMAIL_BANK, `standings:${cur.id}:${done.length}`, 3).text({ doneCount: done.length, totalRounds: cur.rounds.length, me, points: cur.points, gapToLead: Math.max(0, (table[0]?.points ?? 0) - cur.points), leaderName: table[0]?.id === 'me' ? 'you' : (table[0]?.name ?? 'the leader'), series: seriesDisplayName(st, cur.series) }) }, standingsTable(cur)], actions: [{ kind: 'jump', tab: 'season', label: 'Full standings' }], priority: 'normal' })
  }
  for (const d of SPONSORS) { const e = sponsorOffer(st, d, ib, spOfferRecent); if (e) out.push(e) }
  for (const sp of st.sponsors) {
    const renew = ib.offers[`renew:sponsor:${sp.id}`]
    const d = SPONSORS.find((x) => x.id === sp.id)
    if (!renew || !d || renew.status === 'accepted' || renew.status === 'declined') continue
    out.push({ id: `renew:sponsor:${sp.id}`, at: renew.at, from: { name: d.name, role: 'Sponsorship manager' }, category: 'offer', filters: ['sponsors', 'offers'], subject: `Renewal · ${d.name}`, preview: `Season review · ${fmtCr(sp.retainer ?? d.retainer)} a round`,
      sections: [{ kind: 'text', text: renewPicker.pick(SPONSOR_RENEWAL_BANK, `renew:${sp.id}:${renew.at}`, 4).body({ sponsorName: d.name, car: resolvePlayerCar(st).label, contractLabel: contractLabel(sp), hits: sp.hits ?? 0, misses: sp.misses ?? 0 }) }, { kind: 'terms', title: 'Renewal', rows: [{ label: 'Current length', value: `${contractLabel(sp)} · ${contractRemaining(sp)}` }, { label: 'Retainer', value: fmtCr(sp.retainer ?? d.retainer) }, { label: 'Objectives hit', value: String(sp.hits ?? 0) }, { label: 'Objectives missed', value: String(sp.misses ?? 0) }] }],
      actions: [{ kind: 'accept-sponsor', id: d.id, label: 'Renew' }, { kind: 'negotiate-sponsor', id: d.id, label: 'Counter' }, { kind: 'decline-offer', label: 'Decline' }], priority: 'high' })
  }
  for (const t of teamOffers(st)) { const e = teamOfferEmail(st, t, ib, teamPicker); if (e) out.push(e) }
  // Realistic career ladder Team Offers (earned via regional progression or 40 FIA Super Licence pts for F1)
  for (const bo of BRANCH_OFFERS) {
    if (branchOfferStatus(st, bo.id) !== 'pending') continue
    const srcShort = SERIES.find((s) => s.id === bo.sourceSeries)?.short ?? bo.sourceSeries
    const today = calendarDate(st)
    const sl = bo.minSuperLicencePoints ? superLicenceStatus(st) : null
    const reqMet = sl
      ? `FIA Super Licence: ${sl.points}/${sl.required} pts (last 3 seasons) + F2 International`
      : `${srcShort}: National (Top 3) ✓ · European (Top 3) ✓ · International (P1) ✓`
    const boPool = BRANCH_OFFER_BANK.filter((x) => x.kind === (sl ? 'f1' : 'stepup'))
    const body = branchPicker.pick(boPool, `branch:${bo.id}:${today}`, 3).body({ teamName: bo.teamName, title: bo.title, srcShort, unlockSummary: bo.unlockSummary, slPoints: sl?.points, slRequired: sl?.required })
    out.push({
      id: `branch-offer:${bo.id}`,
      at: `${today}T09:30:00.000Z`,
      from: { name: bo.teamName, role: bo.teamRole },
      category: 'offer',
      filters: ['team', 'offers'],
      subject: `Team Offer · ${bo.title}`,
      preview: `${bo.teamName} offer (${bo.fiaGrade}). Accept to unlock: ${bo.unlockSummary}.`,
      sections: [
        { kind: 'text', text: body },
        { kind: 'terms', title: 'Progression Offer', rows: [{ label: 'Team', value: bo.teamName }, { label: 'FIA Grade', value: bo.fiaGrade }, { label: 'Unlocks', value: bo.unlockSummary }, { label: 'Requirement met', value: reqMet }] }
      ],
      actions: [
        { kind: 'accept-branch-offer', id: bo.id, label: 'Accept Team Offer' },
        { kind: 'decline-branch-offer', id: bo.id, label: 'Decline' },
        { kind: 'jump', tab: 'season', label: 'Season planner' }
      ],
      priority: 'high'
    })
  }
  // v1.5.36 story emails (dilemmas): answered in the Storyline tab, where each choice shows its consequences
  // v1.5.38 audit: the choices are reply buttons here too (same consequences as the Storyline tab), the sponsor emails carry
  // the real sponsor's name, and the summary is built once instead of twice per inbox build
  const story = st.started ? storySummary(st, SPONSORS.find((x) => x.id === st.sponsors[0]?.id)?.name) : null
  if (story) for (const d of [...story.open, ...story.answered]) out.push({ id: `story:${d.id}`, at: d.at, from: { name: d.from.name, role: d.from.role }, category: d.from.id === 'sponsor' ? 'sponsor' : d.from.id === 'nemesis' ? 'rival' : 'team', filters: [d.from.id === 'sponsor' ? 'sponsors' : d.from.id === 'nemesis' ? 'rivals' : 'team'], subject: `Story · ${d.subject}`, preview: d.body, priority: d.choice ? 'normal' : 'high',
    sections: [{ kind: 'text', text: d.body }, { kind: 'text', text: d.choice ? `You chose: ${d.choices.find((c) => c.id === d.choice)?.label ?? d.choice}.` : `Your options: ${d.choices.map((c) => `${c.label} (${c.detail})`).join(' · ')}. Reply below or in the Storyline tab.` }],
    actions: [...(d.choice ? [] : d.choices.map((c): EmailAction => ({ kind: 'story-choice', dilemma: d.id, choice: c.id, label: c.label }))), { kind: 'jump', tab: 'story', label: 'Open the Storyline' }] })
  // Phase 2 (B3): the private bet's outcome arrives from the nemesis (or Sam when it is called off)
  const bet = st.started ? storyOf(st).bet : undefined
  if (bet?.outcome && bet.settledAt) {
    const nemName = bet.rivalName || storyFacts(st).nemesis?.name || 'Your rival'
    const text = bet.outcome === 'won' ? `Fine. P${bet.myPos} to my P${bet.rivalPos} at ${bet.track}. Dinner is on me. Enjoy it while it lasts.` : bet.outcome === 'lost' ? `P${bet.rivalPos} to your P${bet.myPos}${bet.dnf ? ' (DNF)' : ''} at ${bet.track}. I'll have the steak. The whole paddock is waiting for you to pay.` : 'Looks like we never met on track this season. The bet is off. For now.'
    out.push({ id: 'story:bet-outcome', at: bet.settledAt, from: { name: nemName, role: 'Nemesis rival' }, category: 'rival', filters: ['rivals'], subject: `Story · Private bet ${bet.outcome === 'won' ? 'won' : bet.outcome === 'lost' ? 'lost' : 'called off'}`, preview: betHeadline(bet), priority: 'high',
      sections: [{ kind: 'text', text }, { kind: 'terms', title: 'Outcome', rows: [{ label: 'Result', value: bet.outcome === 'won' ? 'You won the bet' : bet.outcome === 'lost' ? 'You lost the bet' : 'Called off' }, ...(bet.amount ? [{ label: bet.outcome === 'won' ? 'Paid to you' : 'You paid', value: `${bet.amount.toLocaleString('en-GB')} AC¢` }] : []), ...(bet.track ? [{ label: 'Decided at', value: bet.track }] : [])] }],
      actions: [{ kind: 'jump', tab: 'story', label: 'Open the Storyline' }] })
  }
  for (const c of st.challenges ?? []) if (c.status === 'open' || c.status === 'accepted') out.push(challengeEmail(st, c))
  out.push(...promotionEmails(st), ...workshopEmails(st), ...inviteEmails(st))
  const scMfgEmail = supercarManufacturerSponsorEmail(st, ib, branchPicker)
  if (scMfgEmail) out.push(scMfgEmail)
  // v1.5.43 mid-season R&D packages of the AI field (car performance only, AI skill unchanged)
  if (cur) for (const p of cur.rdPackages ?? []) out.push({ id: `rd:${cur.id}:${p.n}`, at: p.at, from: LEAGUE, category: 'league', filters: ['team'], subject: `Mid-season R&D · package ${p.n} for the field after round ${p.afterRound}`, preview: rdPackageText(p),
    sections: [{ kind: 'text', text: rdPackageText(p) }, { kind: 'stats', title: 'Package ' + p.n, rows: [{ label: 'AI RESTRICTOR', value: p.reliefPct ? `−${p.reliefPct}%` : 'unchanged', tone: p.reliefPct ? 'warn' : 'info' }, { label: 'Field R&D this season', value: `−${(cur.rdPackages ?? []).filter((x) => x.n <= p.n).reduce((a, x) => a + x.reliefPct, 0)}%` }, { label: 'Your PI at the time', value: String(p.playerPi) }, { label: 'AI skill (AI_LEVEL)', value: 'unchanged', tone: 'good' }] },
      { kind: 'text', text: 'Packages follow your PI gain over a stock car (1% per 40 PI, at most 1% a package and 2% a season). Keep your build inside the class cap and use the track-type synergy of your build philosophy.' }],
    actions: [{ kind: 'jump', tab: 'garage', label: 'Open the engine bay' }, { kind: 'jump', tab: 'weekend', label: 'Race weekend' }], priority: 'normal' })
  for (const n of st.news) {
    if (n.kind === 'result') continue // covered by the engineer's debrief with the real numbers
    if (n.kind === 'season' && n.text.startsWith('Mid-season R&D package')) continue // v1.5.43: its own R&D email above
    const m = NEWS_FROM[n.kind] ?? NEWS_FROM.info
    const newsGov = kartEmailGoverningBody({ id: 'news:' + n.id } as Email, st)
    const newsText = newsGov ? kartGoverningText(n.text, newsGov) : n.text
    const subject = newsText.length > 70 ? `${newsText.slice(0, 67).replace(/\s+\S*$/, '')}…` : newsText
    out.push({ id: `news:${n.id}`, at: n.at, from: m.from, category: m.cat, filters: m.filters, subject, preview: newsText, sections: [{ kind: 'text', text: newsText }], actions: m.jump ? [{ kind: 'jump', tab: m.jump, label: 'Open' }] : [], priority: 'normal' })
  }
  // Monthly car auction invites (live for 1 in-game day)
  out.push(...auctionEmails(st))
  // v1.5.11: calendar emails arrive (unread) when simulated time reaches their date
  for (const x of arrivedItems(st, 'email')) {
    const cat = x.cat as EmailCat
    const category: InboxCategory = cat === 'sponsor' ? 'sponsor' : cat === 'offer' ? 'offer' : cat === 'league' || cat === 'stewards' ? 'league' : 'team'
    const filters: InboxFilter[] = cat === 'sponsor' ? ['sponsors', 'offers'] : cat === 'offer' ? ['team', 'offers'] : ['team']
    const actions: EmailAction[] = []
    if (x.jump && x.jump !== 'calendar') actions.push({ kind: 'jump', tab: x.jump, label: x.jump === 'weekend' ? 'Open the briefing' : x.jump === 'team' ? 'Sponsors & teams' : 'Open' })
    actions.push({ kind: 'jump', tab: 'season', label: 'Season planner' })
    out.push({ id: `cal:${x.id}`, at: `${x.arrivedOn}T09:00:00.000Z`, from: { name: x.from, role: x.role ?? EMAIL_CAT_LABEL[cat] }, category, filters, subject: x.title, preview: x.body.length > 140 ? `${x.body.slice(0, 137)}…` : x.body,
      sections: [{ kind: 'text', text: x.body }, { kind: 'terms', title: 'Career calendar', rows: [{ label: 'Arrived', value: fmtDay(x.arrivedOn) }, { label: 'Type', value: EMAIL_CAT_LABEL[cat] + (x.major ? ' · major' : '') }] }], actions, priority: x.major ? 'high' : 'normal' })
  }
  for (const entry of st.penaltyLog ?? []) {
    const doc = buildStewardDecision(st, entry.roundId)
    if (!doc) continue
    out.push({
      id: `stewards:${entry.roundId}`, at: entry.at, from: { name: doc.body, role: 'Stewards' }, category: 'league', filters: ['team'],
      subject: `${doc.title} · ${doc.doc}`, preview: `${doc.series} · ${doc.track} · ${doc.standing}`,
      sections: [{ kind: 'steward-doc', doc }],
      actions: [{ kind: 'jump', tab: 'season', label: 'League table' }], priority: 'high'
    })
  }
  // Free Roam career emails: Local Hero invites, Rival Road Runs, records & sponsor jobs
  const frCareer = st.freeRoam?.career
  if (frCareer) {
    for (const inv of frCareer.localHeroInvites ?? []) {
      out.push({
        id: `fr-localhero:${inv.id}`,
        at: inv.invitedAt,
        from: { name: `${inv.region} Motorsport Club`, role: 'Event Organiser' },
        category: 'offer',
        filters: ['offers'],
        subject: `Local Hero Invite: ${inv.trackName} (${inv.mapTitle})`,
        preview: `You explored 100% of ${inv.mapTitle} — invited to a ${fmtCr(inv.purse)} one-off race at ${inv.trackName}.`,
        sections: [
          { kind: 'text', text: `Word gets around fast when a driver knows every road on ${inv.mapTitle}. Because you reached 100% exploration, the ${inv.region} Motorsport Club is inviting you to a one-off Local Hero race at ${inv.trackName}.` },
          { kind: 'terms', title: 'Local Hero Invite', rows: [{ label: 'Venue', value: inv.trackName }, { label: 'Purse', value: fmtCr(inv.purse) }, { label: 'Status', value: inv.status === 'completed' ? 'Completed' : inv.status === 'accepted' ? 'Accepted' : inv.status === 'declined' ? 'Declined' : 'Open invite' }] }
        ],
        actions: [{ kind: 'jump', tab: 'freeroam', label: 'Open Free Roam' }],
        priority: inv.status === 'open' ? 'high' : 'normal'
      })
    }
    for (const run of frCareer.rivalRuns ?? []) {
      if (run.status === 'declined') continue
      out.push({
        id: `fr-rival:${run.id}`,
        at: run.completedAt ?? run.issuedAt,
        from: { name: run.rivalName, role: 'Career Rival' },
        category: 'rival',
        filters: ['rivals'],
        subject: run.status === 'won' ? `You beat my road time on ${run.mapTitle}` : `Road Run Callout: ${run.mapTitle}`,
        preview: run.status === 'won'
          ? `${run.playerBestSec?.toFixed(1)} s beat ${run.targetSec.toFixed(1)} s — ${fmtCr(run.rewardCr)} paid.`
          : `Beat ${run.targetSec.toFixed(1)} s over ${(run.distanceM / 1000).toFixed(0)} km on ${run.mapTitle} for ${fmtCr(run.rewardCr)}.`,
        sections: [
          { kind: 'text', text: run.status === 'won'
            ? `Fair play — your ${run.playerBestSec?.toFixed(1)} s over ${(run.distanceM / 1000).toFixed(0)} km on ${run.mapTitle} beat my ${run.targetSec.toFixed(1)} s benchmark. The ${fmtCr(run.rewardCr)} purse is yours.`
            : `Think you’re quick away from the circuits? I put down ${run.targetSec.toFixed(1)} s over a ${(run.distanceM / 1000).toFixed(0)} km stretch on ${run.mapTitle}. Beat my time in Free Roam and I’ll put ${fmtCr(run.rewardCr)} on the line.` }
        ],
        actions: [{ kind: 'jump', tab: 'freeroam', label: 'View Road Run' }],
        priority: run.status === 'open' ? 'high' : 'normal'
      })
    }
    for (const log of (frCareer.recentLog ?? []).filter((x) => x.kind === 'job' || x.kind === 'record' || x.kind === 'milestone').slice(0, 10)) {
      out.push({
        id: `fr-log:${log.id}`,
        at: log.at,
        from: { name: log.kind === 'job' ? 'Sponsor Desk' : 'Apex Free Roam', role: log.kind === 'job' ? 'Commercial' : 'Road Telemetry' },
        category: log.kind === 'job' ? 'sponsor' : 'team',
        filters: [log.kind === 'job' ? 'offers' : 'team'],
        subject: log.title,
        preview: log.detail,
        sections: [{ kind: 'text', text: log.detail }],
        actions: [{ kind: 'jump', tab: 'freeroam', label: 'Open Free Roam' }],
        priority: 'normal'
      })
    }
  }
  const seen = new Set<string>()
  return out
    .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .map((e) => applyKartEmail(e, st))
    .sort((a, b) => b.at.localeCompare(a.at))
}

const TEAM_BRAND_MAP: Record<string, { logo: string; domain: string; colour: string }> = {
  'af corse': { logo: 'afcorse', domain: 'afcorse.it', colour: '#dc2626' },
  'ferrari af corse': { logo: 'afcorse', domain: 'afcorse.it', colour: '#dc2626' },
  'scuderia ferrari': { logo: 'ferrari', domain: 'scuderiaferrari.com', colour: '#e8002d' },
  'scuderia ferrari hp': { logo: 'ferrari', domain: 'scuderiaferrari.com', colour: '#e8002d' },
  'manthey racing': { logo: 'manthey', domain: 'manthey-racing.de', colour: '#22c55e' },
  'team wrt': { logo: 'wrt', domain: 'w-racingteam.com', colour: '#2563eb' },
  'bmw m team wrt': { logo: 'bmw-m', domain: 'w-racingteam.com', colour: '#2563eb' },
  'akkodis asp': { logo: 'akkodis', domain: 'akkodis-asp.com', colour: '#00a19c' },
  'craft-bamboo racing': { logo: 'craft', domain: 'craftbamboo.com', colour: '#f97316' },
  'iron lynx': { logo: 'ironlynx', domain: 'ironlynx.it', colour: '#facc15' },
  'garage 59': { logo: 'garage59', domain: 'garage59.co.uk', colour: '#f97316' },
  'walkenhorst motorsport': { logo: 'walkenhorst', domain: 'walkenhorst-motorsport.de', colour: '#2563eb' },
  'pfaff motorsports': { logo: 'pfaff', domain: 'pfaffmotorsports.com', colour: '#dc2626' },
  'prema racing': { logo: 'prema', domain: 'premaracing.com', colour: '#dc2626' },
  'art grand prix': { logo: 'art', domain: 'art-grandprix.com', colour: '#cbd5e1' },
  'hitech': { logo: 'hitech', domain: 'hitechgp.co.uk', colour: '#e2e8f0' },
  'hitech tgr': { logo: 'hitech', domain: 'hitechgp.co.uk', colour: '#e2e8f0' },
  'mp motorsport': { logo: 'mp', domain: 'mpmotorsport.com', colour: '#f97316' },
  'trident': { logo: 'trident', domain: 'tridentmotorsport.com', colour: '#2563eb' },
  'trident motorsport': { logo: 'trident', domain: 'tridentmotorsport.com', colour: '#2563eb' },
  'mercedes-amg petronas': { logo: 'mercedes', domain: 'mercedesamgf1.com', colour: '#27f4d2' },
  'mercedes-amg petronas f1 team': { logo: 'mercedes', domain: 'mercedesamgf1.com', colour: '#27f4d2' },
  'oracle red bull racing': { logo: 'redbullteam', domain: 'redbullracing.com', colour: '#3671c6' },
  'mclaren formula 1 team': { logo: 'mclaren', domain: 'mclaren.com', colour: '#ff8000' },
  'atlassian williams racing': { logo: 'williams', domain: 'williamsf1.com', colour: '#64c4ff' },
  'bwt alpine f1 team': { logo: 'alpine', domain: 'alpinef1.com', colour: '#ff87bc' },
  'aston martin aramco f1 team': { logo: 'aston-martin', domain: 'astonmartinf1.com', colour: '#229971' },
  'moneygram haas f1 team': { logo: 'haas', domain: 'haasf1team.com', colour: '#b6babd' },
  'audi revolut f1 team': { logo: 'audi', domain: 'audif1.com', colour: '#e11d48' },
  'cadillac formula 1 team': { logo: 'cadillac', domain: 'cadillacf1team.com', colour: '#eab308' },
  'tgr haas f1 team': { logo: 'haas', domain: 'haasf1team.com', colour: '#b6babd' },
  'mclaren mastercard f1 team': { logo: 'mclaren', domain: 'mclaren.com', colour: '#ff8000' },
  'atlassian williams f1 team': { logo: 'williams', domain: 'williamsf1.com', colour: '#64c4ff' },
  'stake f1 team kick sauber': { logo: 'sauber', domain: 'sauber-group.com', colour: '#52e252' },
  'visa cash app racing bulls f1 team': { logo: 'racing-bulls', domain: 'visacashapprb.com', colour: '#6692ff' },
  'team dynamics': { logo: 'dynamics', domain: 'teamdynamics.co.uk', colour: '#ef4444' },
  'west surrey racing': { logo: 'wsr', domain: 'wsr-racing.com', colour: '#2563eb' },
  'motorbase performance': { logo: 'motorbase', domain: 'motorbaseperformance.co.uk', colour: '#facc15' },
  'm-sport': { logo: 'msport', domain: 'm-sport.co.uk', colour: '#2563eb' },
  'm-sport ford wrt': { logo: 'msport', domain: 'm-sport.co.uk', colour: '#2563eb' },
  'toyota gazoo racing': { logo: 'tgr', domain: 'tgr-wrt.com', colour: '#e11d48' },
  'toyota gazoo racing wrt': { logo: 'tgr', domain: 'tgr-wrt.com', colour: '#e11d48' },
  'hyundai motorsport': { logo: 'hyundai-motorsport', domain: 'motorsport.hyundai.com', colour: '#0ea5e9' },
  'hyundai shell mobis wrt': { logo: 'hyundai-motorsport', domain: 'motorsport.hyundai.com', colour: '#0ea5e9' },
  'united autosports': { logo: 'elms', domain: 'unitedautosports.com', colour: '#0ea5e9' },
  'rlr msport': { logo: 'elms', domain: 'rlrmsport.com', colour: '#38bdf8' },
  'inter europol competition': { logo: 'elms', domain: 'intereuropolcompetition.com', colour: '#22c55e' },
  'porsche penske motorsport': { logo: 'porsche', domain: 'porsche.com', colour: '#dc2626' },
  'peugeot totalenergies': { logo: 'peugeot', domain: 'peugeot-sport.com', colour: '#38bdf8' },
  'cadillac hertz team jota': { logo: 'cadillac', domain: 'cadillacracing.com', colour: '#eab308' },
}

const GOV_BRAND_MAP: Record<string, { domain: string; colour: string; badge: string }> = {
  fia: { domain: 'fia.com', colour: '#1d4ed8', badge: 'FIA Official' },
  aco: { domain: 'lemans.org', colour: '#2563eb', badge: 'ACO / Le Mans' },
  sro: { domain: 'sro-motorsports.com', colour: '#0ea5e9', badge: 'SRO Motorsports' },
  btcc: { domain: 'btcc.net', colour: '#ef4444', badge: 'TOCA · BTCC' },
  'motorsport-uk': { domain: 'motorsportuk.org', colour: '#2563eb', badge: 'Motorsport UK' },
  'fia-karting': { domain: 'fiakarting.com', colour: '#1d4ed8', badge: 'FIA Karting' },
  wec: { domain: 'fiawec.com', colour: '#0284c7', badge: 'FIA WEC' },
  elms: { domain: 'europeanlemansseries.com', colour: '#f97316', badge: 'ELMS' },
  wrc: { domain: 'wrc.com', colour: '#e11d48', badge: 'FIA WRC' },
  f1: { domain: 'formula1.com', colour: '#e10600', badge: 'Formula 1' },
  f2: { domain: 'fiaformula2.com', colour: '#0ea5e9', badge: 'FIA Formula 2' },
  f3: { domain: 'fiaformula3.com', colour: '#f97316', badge: 'FIA Formula 3' },
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'motorsport'

const GOVERNING_EMAIL_LOGOS = new Set(Object.keys(GOV_BRAND_MAP))

/** The governing body of the karting season this email belongs to, or null when it is not a karting email. */
export function kartEmailGoverningBody(email: Email, st: CareerState): KartGoverningBody | null {
  const seasons = st.seasons ?? []
  const current = seasons.find((x) => x.id === st.currentSeason) ?? seasons.at(-1)
  const forSeason = (season: Season | undefined) => season?.series === 'kart' ? kartGoverningBodyForSeason(season) : null
  const id = email.id

  const roundMatch = /^(?:debrief|practice|stewards):(.+)$/.exec(id)
  if (roundMatch) {
    const season = seasons.find((x) => x.rounds.some((r) => r.id === roundMatch[1]))
    if (season) return forSeason(season)
  }
  if (id.startsWith('standings:') || id.startsWith('rd:')) {
    const season = seasons.find((x) => id.startsWith('standings:' + x.id + ':') || id.startsWith('rd:' + x.id + ':'))
    if (season) return forSeason(season)
  }
  if (id.startsWith('invite:')) return null
  if (id.startsWith('offer:team:')) {
    const t = TEAMS.find((x) => id === 'offer:team:' + x.id)
    if (t) {
      if (!t.series.includes('kart')) return null
      return t.series.every((x) => x === 'kart') || current?.series === 'kart' ? kartGoverningBody(st) : null
    }
  }
  if (id.startsWith('branch-offer:')) {
    const bo = BRANCH_OFFERS.find((x) => id === 'branch-offer:' + x.id)
    if (bo) return bo.unlocks.includes('kart') ? kartGoverningBody(st) : null
  }
  if (id.startsWith('damage:') || id.startsWith('upgrade:')) {
    const own = (st.cars ?? []).find((c) => id.startsWith('damage:' + c.uid + ':') || id.startsWith('upgrade:' + c.uid + ':'))
    const def = own ? allCareerCars(st.modList).find((c) => c.id === own.carId) : undefined
    if (def) {
      if (def.series !== 'kart') {
        // A kart season may still be run with another car; otherwise keep workshop mail with its own vehicle.
        return current?.series === 'kart' && current.carUid === own!.uid ? forSeason(current) : null
      }
      return kartGoverningBody(st)
    }
  }
  if (id.startsWith('challenge:')) {
    const c = (st.challenges ?? []).find((x) => id === 'challenge:' + x.id)
    if (c) return c.series === 'kart' ? kartGoverningBody(st) : null
  }
  if (id.startsWith('promo:')) {
    const d = (st.promotedDrivers ?? []).find((x) => id === 'promo:' + x.name + ':' + (x.leftAt ?? x.promotedAt))
    if (d) {
      const last = d.history.at(-1)
      const season = last ? seasons.find((x) => x.number === last.season) : undefined
      if (season && season.series === d.fromSeries) return forSeason(season)
      return d.fromSeries === 'kart' ? kartGoverningBody(st) : null
    }
  }
  if (id.startsWith('news:')) {
    const n = (st.news ?? []).find((x) => id === 'news:' + x.id)
    const m = n?.text.match(/^Season (\d+) (?:of the |over:|closed early:)/)
    if (m) {
      const season = seasons.find((x) => x.number === Number(m[1]))
      if (season) return forSeason(season)
    }
    const roundSeason = n?.sessionId ? seasons.find((x) => x.rounds.some((r) => r.id === n.sessionId)) : undefined
    if (roundSeason) return forSeason(roundSeason)
  }
  return forSeason(current)
}

export function resolveEmailBrand(email: Email, st: CareerState): EmailBrand {
  const base = resolveSenderBrand(email, st)
  const gov = kartEmailGoverningBody(email, st)
  if (!gov) return base
  const g = GOV_BRAND_MAP[gov.logoKey]
  const usesGoverningBrand = !base.logo || GOVERNING_EMAIL_LOGOS.has(base.logo)
  const league = email.category === 'league'
  const sponsor = email.category === 'sponsor' || email.id.startsWith('offer:sponsor:') || email.id.startsWith('renew:sponsor:')
  const replace = league || (!sponsor && usesGoverningBrand)
  return {
    ...base,
    ...(replace ? {
      logo: gov.logoKey,
      colour: email.category === 'team' && !st.team ? base.colour : g.colour,
      badge: g.badge,
      address: league ? (base.address.split('@')[0] || 'sporting') + '@' + g.domain : base.address
    } : {}),
    kartGoverningBody: { name: gov.name, logo: gov.logoKey }
  }
}

function applyKartEmail(email: Email, st: CareerState): Email {
  const brand = resolveEmailBrand(email, st)
  const gov = kartEmailGoverningBody(email, st)
  if (!gov) return { ...email, brand }
  const text = (v: string) => kartGoverningText(v, gov)
  const sections = email.sections.map((sec): EmailSection => {
    switch (sec.kind) {
      case 'text': return { ...sec, text: text(sec.text) }
      case 'stats': return { ...sec, title: text(sec.title), rows: sec.rows.map((r) => ({ ...r, label: text(r.label), value: text(r.value) })) }
      case 'terms': return { ...sec, title: text(sec.title), rows: sec.rows.map((r) => ({ ...r, label: text(r.label), value: text(r.value) })) }
      case 'list': return { ...sec, title: text(sec.title), items: sec.items.map(text) }
      case 'table': return { ...sec, title: text(sec.title), head: sec.head.map(text), rows: sec.rows.map((r) => r.map(text)), ...(sec.note !== undefined ? { note: text(sec.note) } : {}) }
      case 'steward-doc': return {
        ...sec,
        doc: {
          ...sec.doc,
          body: text(sec.doc.body),
          stamp: text(sec.doc.stamp),
          appeal: text(sec.doc.appeal),
          incidents: sec.doc.incidents.map((i) => ({ ...i, type: text(i.type), evidence: text(i.evidence), article: text(i.article), decision: text(i.decision) }))
        }
      }
      case 'manufacturer-award-doc': return sec
    }
  })
  return {
    ...email,
    from: { ...email.from, name: text(email.from.name), role: text(email.from.role) },
    brand: { ...brand, org: text(brand.org) },
    subject: text(email.subject),
    preview: text(email.preview),
    sections,
    actions: email.actions.map((a) => {
      if (a.kind === 'reply') return { ...a, options: a.options.map(text) }
      return { ...a, label: text(a.label) }
    })
  }
}

function resolveSenderBrand(email: Email, st: CareerState): EmailBrand {
  if (email.brand) return email.brand
  // 1. Official Stewarding decision emails
  const stewardSec = email.sections.find((s): s is Extract<EmailSection, { kind: 'steward-doc' }> => s.kind === 'steward-doc')
  if (stewardSec) {
    const logo = stewardSec.doc.bodyLogo || 'fia'
    const g = GOV_BRAND_MAP[logo] ?? GOV_BRAND_MAP.fia
    return { org: stewardSec.doc.body, address: `stewards@${g.domain}`, logo, colour: g.colour, badge: g.badge }
  }
  const fromLower = (email.from.name || '').trim().toLowerCase()
  // 2. Real sponsors
  const sp = SPONSORS.find((d) => d.name.toLowerCase() === fromLower || email.id.includes(`sponsor:${d.id}`))
  if (sp) {
    const logo = (sp as { logo?: string }).logo ?? slug(sp.name)
    return { org: sp.name, address: `partnerships@${slug(sp.name)}.com`, logo, colour: sp.colour, badge: 'Official Partner' }
  }
  // 3. Real teams (by sender name, offer id, or active signed team)
  const hitTeam = TEAM_BRAND_MAP[fromLower]
  if (hitTeam) {
    const local = email.category === 'offer' ? 'contracts' : 'racing'
    return { org: email.from.name, address: `${local}@${hitTeam.domain}`, logo: hitTeam.logo, colour: hitTeam.colour, badge: email.category === 'offer' ? 'Seat Offer' : 'Team Desk' }
  }
  const catTeam = TEAMS.find((t) => t.name.toLowerCase() === fromLower || email.id === `offer:team:${t.id}`)
  if (catTeam) {
    const tb = TEAM_BRAND_MAP[catTeam.name.toLowerCase()]
    return {
      org: catTeam.name,
      address: `contracts@${tb?.domain ?? slug(catTeam.name) + '.com'}`,
      logo: tb?.logo ?? (catTeam as { logo?: string }).logo,
      colour: catTeam.colour,
      badge: 'Team Offer'
    }
  }
  // 4. Active signed team for Race Engineer / Team emails
  if (email.category === 'team') {
    const signed = st.team ? TEAMS.find((t) => t.id === st.team!.id) : undefined
    if (signed) {
      const tb = TEAM_BRAND_MAP[signed.name.toLowerCase()]
      return {
        org: signed.name,
        address: `race.engineering@${tb?.domain ?? slug(signed.name) + '.com'}`,
        logo: tb?.logo ?? (signed as { logo?: string }).logo,
        colour: signed.colour,
        badge: 'Race Engineering'
      }
    }
    return { org: 'Race Engineering', address: 'pitwall@apex-career.motorsport', logo: 'motorsport-uk', colour: '#38bdf8', badge: 'Pit Wall' }
  }
  // 5. League / Governing body / Series notices
  if (email.category === 'league' || email.category === 'offer') {
    const curSeries = st.seasons.find((s) => s.id === st.currentSeason)?.series
    const logoKey = curSeries === 'f1' ? 'f1' : curSeries === 'f2' ? 'f2' : curSeries === 'f3' ? 'f3'
      : curSeries === 'endurance' ? 'wec' : (curSeries === 'lmp2' || curSeries === 'lmp3') ? 'elms'
      : (curSeries === 'gt3' || curSeries === 'gt4') ? 'sro' : curSeries === 'touring' ? 'btcc'
      : curSeries === 'rally' ? 'wrc' : 'fia'
    const g = GOV_BRAND_MAP[logoKey] ?? GOV_BRAND_MAP.fia
    return { org: email.from.name, address: `sporting@${g.domain}`, logo: logoKey, colour: g.colour, badge: g.badge }
  }
  // 6. Rivals / Paddock
  return { org: email.from.name, address: `${slug(email.from.name)}@paddock.motorsport`, colour: '#f59e0b', badge: 'Paddock' }
}


export const isUnread = (st: Pick<CareerState, 'inbox'>, id: string) => !inboxOf(st).read.includes(id)
export function filterInbox(st: Pick<CareerState, 'inbox'>, mail: Email[], f: InboxFilter): Email[] {
  const ib = inboxOf(st)
  const archived = (e: Email) => ib.archived.includes(e.id)
  const deleted = (e: Email) => (ib.deleted ?? []).includes(e.id)
  if (f === 'archived') return mail.filter((e) => archived(e) && !deleted(e))
  const live = mail.filter((e) => !archived(e) && !deleted(e))
  if (f === 'all') return live
  if (f === 'unread') return live.filter((e) => !ib.read.includes(e.id))
  if (f === 'starred') return mail.filter((e) => ib.starred.includes(e.id))
  return live.filter((e) => e.filters.includes(f))
}
export const unreadCount = (st: Pick<CareerState, 'inbox'>, mail: Email[]) => filterInbox(st, mail, 'unread').length

const withInbox = (st: CareerState, f: (ib: InboxState) => InboxState): CareerState => ({ ...st, inbox: f(inboxOf(st)) })
const addTo = (xs: string[], id: string) => (xs.includes(id) ? xs : [...xs, id].slice(-LIST_CAP))
export const markRead = (st: CareerState, id: string): CareerState => (inboxOf(st).read.includes(id) ? st : withInbox(st, (ib) => ({ ...ib, read: addTo(ib.read, id) })))
export const markAllRead = (st: CareerState, ids: string[]): CareerState => withInbox(st, (ib) => ({ ...ib, read: [...new Set([...ib.read, ...ids])].slice(-LIST_CAP) }))
export const toggleStar = (st: CareerState, id: string): CareerState => withInbox(st, (ib) => ({ ...ib, starred: ib.starred.includes(id) ? ib.starred.filter((x) => x !== id) : addTo(ib.starred, id) }))
export const toggleArchive = (st: CareerState, id: string): CareerState => withInbox(st, (ib) => ({ ...ib, archived: ib.archived.includes(id) ? ib.archived.filter((x) => x !== id) : addTo(ib.archived, id), read: addTo(ib.read, id) }))
/** Pending offers and contracts stay unless the player explicitly selected that email. Starred mail is kept unless explicitly selected. */
export function mailProtected(st: CareerState, mail: Email, explicit: boolean): boolean {
  if (explicit) return false
  const ib = inboxOf(st)
  if (ib.starred.includes(mail.id)) return true
  const offer = ib.offers[mail.id]
  if (offer && (offer.status === 'open' || offer.status === 'negotiated' || offer.status === 'firm')) return true
  return mail.actions.some((a) => a.kind.startsWith('accept') || a.kind === 'accept-branch-offer')
}
export function deleteEmails(st: CareerState, mail: Email[], ids: string[], explicitIds: string[] = []): CareerState {
  const want = new Set(ids)
  const explicit = new Set(explicitIds)
  const drop = mail.filter((m) => want.has(m.id) && !mailProtected(st, m, explicit.has(m.id))).map((m) => m.id)
  if (!drop.length) return st
  return withInbox(st, (ib) => ({ ...ib, deleted: [...new Set([...(ib.deleted ?? []), ...drop])].slice(-LIST_CAP) }))
}
export function replyTo(st: CareerState, id: string, text: string, at = new Date().toISOString()): CareerState {
  if (!text.trim()) fail('Write a reply first.')
  return withInbox(st, (ib) => ({ ...ib, replies: { ...ib.replies, [id]: { text: text.trim().slice(0, 280), at } }, read: addTo(ib.read, id) }))
}

/** Negotiation: one try per offer. Reputation, podiums and wins raise the odds; success adds a signing bonus paid when you sign. */
export function negotiateSponsor(st: CareerState, sponsorId: string, at = new Date().toISOString()): { state: CareerState; success: boolean; bonus: number } {
  const d = SPONSORS.find((x) => x.id === sponsorId) ?? fail('Unknown sponsor.')
  const id = st.sponsors.some((x) => x.id === sponsorId) ? `renew:sponsor:${sponsorId}` : `offer:sponsor:${sponsorId}`
  const already = inboxOf(st).offers[id]
  if (already && already.status !== 'open') fail('You have already negotiated this offer.')
  const chance = Math.max(0.2, Math.min(0.85, 0.4 + st.reputation * 0.03 + st.stats.podiums * 0.03 + st.stats.wins * 0.04))
  const r = rng(`negotiate|${sponsorId}|${st.stats.races}|${st.reputation}`)
  const success = r() < chance
  const bonus = success ? Math.round((d.retainer * (0.6 + r() * 0.8)) / 10) * 10 : 0
  const options = sponsorLengths(d)
  const current = already?.length ?? st.sponsors.find((x) => x.id === sponsorId)?.lengthId ?? options[0].id
  const longer = options[Math.min(options.length - 1, Math.max(0, options.findIndex((x) => x.id === current)) + (success ? 1 : 0))]?.id ?? current
  const state = withInbox(st, (ib) => ({ ...ib, read: addTo(ib.read, id), offers: { ...ib.offers, [id]: success ? { status: 'negotiated', bonus, at, length: longer } : { status: 'firm', at, length: current } } }))
  return { state, success, bonus }
}
export function acceptSponsorOffer(st: CareerState, sponsorId: string, at = new Date().toISOString()): CareerState {
  const id = `offer:sponsor:${sponsorId}`
  const prev = inboxOf(st).offers[id]
  if (sponsorId === SUPERCAR_STEPUP_SPONSOR_ID) {
    const offer = supercarManufacturerOffer(st)
    if (!offer || !offer.earned) throw new CareerError('Complete Hot Hatch National, European and International (P1) first to earn the supercar manufacturer sponsorship.')
    if (offer.claimed || prev?.status === 'accepted') throw new CareerError('You have already claimed this manufacturer sponsorship offer.')
    let s = offer.garageUpgradeGrant > 0
      ? tx(st, offer.garageUpgradeGrant, 'sponsor', `${offer.brand.brandName}: garage upgrade allowance (${offer.garageFrom} → ${offer.garageTo})`, `sponsor:${SUPERCAR_STEPUP_SPONSOR_ID}`, at)
      : st
    const seq = s.seq + 1
    const uid = `car${seq.toString(36)}`
    const cap = garageCapacity(s)
    const canPark = !!(s.garage && cap && cap.free > 0)
    if (canPark) {
      s = {
        ...s,
        seq,
        cars: [...s.cars, { uid, carId: offer.car.id, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: at, spent: 0, events: 0 }],
        activeCar: s.activeCar ?? uid
      }
      s = news(s, 'sponsor', `${offer.brand.division} delivered your free ${offer.car.name} straight to your garage, plus ${fmtCr(offer.garageUpgradeGrant)} for the ${offer.garageFrom} → ${offer.garageTo} garage upgrade.`, undefined, at)
    } else {
      s = {
        ...s,
        seq,
        sponsorStorage: [...(s.sponsorStorage ?? []), { uid, carId: offer.car.id, sponsorName: offer.brand.division, storedAt: at }]
      }
      s = news(s, 'sponsor', `${offer.brand.division} placed your free ${offer.car.name} in Sponsor storage (no free garage bay yet), plus ${fmtCr(offer.garageUpgradeGrant)} for the ${offer.garageFrom} → ${offer.garageTo} garage upgrade. Move it to your garage once space is free.`, undefined, at)
    }
    return withInbox(s, (ib) => ({ ...ib, read: addTo(ib.read, id), offers: { ...ib.offers, [id]: { status: 'accepted', bonus: offer.garageUpgradeGrant, at } } }))
  }
  if (st.sponsors.some((x) => x.id === sponsorId)) {
    const d = SPONSORS.find((x) => x.id === sponsorId)!
    const current = st.sponsors.find((x) => x.id === sponsorId)!
    const renewedDeal = sponsorDeal(d, current.since, inboxOf(st).offers[`renew:sponsor:${sponsorId}`]?.length ?? current.lengthId)
    const renewed = { ...st, sponsors: st.sponsors.map((x) => x.id === sponsorId ? { ...renewedDeal, met: [] } : x) }
    return withInbox(renewed, (ib) => ({ ...ib, read: addTo(ib.read, `renew:sponsor:${sponsorId}`), offers: { ...ib.offers, [`renew:sponsor:${sponsorId}`]: { status: 'accepted', at }, [id]: { status: 'accepted', bonus: prev?.bonus, at } } }))
  }
  let s = signSponsor(st, sponsorId)
  const d = SPONSORS.find((x) => x.id === sponsorId)!
  const deal = sponsorDeal(d, s.sponsors.find((x) => x.id === sponsorId)?.since, prev?.length)
  s = { ...s, sponsors: s.sponsors.map((x) => x.id === sponsorId ? { ...deal, met: x.met } : x) }
  if (prev?.status === 'negotiated' && prev.bonus) s = tx(s, prev.bonus, 'sponsor', `${d.name}: negotiated signing bonus`, `signing:${sponsorId}`, at)
  return withInbox(s, (ib) => ({ ...ib, read: addTo(ib.read, id), offers: { ...ib.offers, [id]: { status: 'accepted', bonus: prev?.bonus, at, length: deal.lengthId } } }))
}
export function chooseSponsorLength(st: CareerState, sponsorId: string, length: SponsorLengthId, at = new Date().toISOString()): CareerState {
  const d = SPONSORS.find((x) => x.id === sponsorId) ?? fail('Unknown sponsor.')
  if (!sponsorLengths(d).some((x) => x.id === length)) fail(`${d.name} is not offering that length.`)
  const id = st.sponsors.some((x) => x.id === sponsorId) ? `renew:sponsor:${sponsorId}` : `offer:sponsor:${sponsorId}`
  const prev = inboxOf(st).offers[id]
  if (prev?.status === 'accepted' || prev?.status === 'declined') fail('That offer is already closed.')
  return withInbox(st, (ib) => ({ ...ib, offers: { ...ib.offers, [id]: { status: prev?.status && prev.status !== 'open' ? prev.status : 'open', bonus: prev?.bonus, at, length } } }))
}
export function acceptTeamOffer(st: CareerState, teamId: string, at = new Date().toISOString()): CareerState {
  const id = `offer:team:${teamId}`
  return withInbox(signTeam(st, teamId), (ib) => ({ ...ib, read: addTo(ib.read, id), offers: { ...ib.offers, [id]: { status: 'accepted', at } } }))
}
export function declineOffer(st: CareerState, emailId: string, at = new Date().toISOString()): CareerState {
  if (!emailId.startsWith('offer:') && !emailId.startsWith('renew:')) fail('Only offers can be declined here.')
  const s = withInbox(st, (ib) => ({ ...ib, read: addTo(ib.read, emailId), archived: addTo(ib.archived, emailId), offers: { ...ib.offers, [emailId]: { status: 'declined', at } } }))
  return news(s, 'info', `Declined: ${emailId.startsWith('offer:team:') ? TEAMS.find((t) => `offer:team:${t.id}` === emailId)?.name ?? 'team offer' : SPONSORS.find((d) => `offer:sponsor:${d.id}` === emailId)?.name ?? 'sponsor offer'}.`, undefined, at)
}
/** v1.5.38 audit: answer a story email from the inbox (credits go through the ledger exactly as in the Storyline tab). */
export const answerStoryEmail = (st: CareerState, dilemma: string, choice: string, at?: string): CareerState =>
  markRead(resolveDilemma(st, dilemma, choice, (x, amount, label, ref) => tx(x, amount, 'bonus', label, ref), at), `story:${dilemma}`)
export const acceptChallengeFromInbox = (st: CareerState, id: string, at?: string) => markRead(acceptChallenge(st, id, at), `challenge:${id}`)
export const declineChallengeFromInbox = (st: CareerState, id: string) => markRead(declineChallenge(st, id), `challenge:${id}`)