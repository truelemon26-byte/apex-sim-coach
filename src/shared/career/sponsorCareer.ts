// Sponsor slots, contract terms and season reviews. Offers themselves are written by the inbox.
import { SPONSORS, type SponsorDef } from './catalog'
import { restoreSponsorId } from './brandRestore'
import { news, type CareerState } from './engine'
import { mediaMemoryOf, pickWithoutRepeat, resolvePlayerCar } from './mediaText'
import { SPONSOR_APPROACH_BANK } from './mediaBanks'

export type SponsorDeal = CareerState['sponsors'][number]

/** Clubman 2, Intermediate 3, Expert (national) 3, Masters (international) 5. A higher licence raises the cap the same way. */
export function sponsorSlotCount(st: Pick<CareerState, 'seasons' | 'currentSeason' | 'licences'> & { licenceGrade?: number }): number {
  const season = st.seasons.find((s) => s.id === st.currentSeason && !s.done) ?? [...st.seasons].reverse().find((s) => s.done) ?? st.seasons.at(-1)
  const tier = season?.tier ?? 1
  const byTier = tier >= 4 ? 5 : tier >= 2 ? 3 : 2
  return byTier
}

export type SponsorLengthId = 'trial' | 'season' | 'multi2' | 'multi3'

export interface SponsorLengthOffer {
  id: SponsorLengthId
  label: string
  races: number | null
  seasons: number | null
  payFactor: number
  objectiveEase: number
  note: string
}

/** Lengths a sponsor will discuss. Shorter deals pay less and ask less; longer deals pay more and tighten the targets. */
export function sponsorLengths(sp: SponsorDef): SponsorLengthOffer[] {
  const level = sp.level ?? 'club'
  const trial: SponsorLengthOffer = { id: 'trial', label: '5-race deal', races: 5, seasons: null, payFactor: 0.8, objectiveEase: 2, note: 'Trial money. Easier to get, and the targets are softer.' }
  const season: SponsorLengthOffer = { id: 'season', label: 'Single season', races: null, seasons: 1, payFactor: 1, objectiveEase: 0, note: 'One season at the standard rate and the standard targets.' }
  const multi2: SponsorLengthOffer = { id: 'multi2', label: '2 seasons', races: null, seasons: 2, payFactor: 1.12, objectiveEase: -1, note: 'Two seasons of security. The finish targets are stricter.' }
  const multi3: SponsorLengthOffer = { id: 'multi3', label: '3 seasons', races: null, seasons: 3, payFactor: 1.2, objectiveEase: -1, note: 'Three seasons of security. The finish targets are stricter.' }
  if (level === 'grassroots' || level === 'club') return [trial, season]
  if (level === 'national') return [season, multi2]
  return [season, multi2, multi3]
}

export function sponsorLength(sp: SponsorDef, id: SponsorLengthId | undefined): SponsorLengthOffer {
  const options = sponsorLengths(sp)
  return options.find((x) => x.id === id) ?? options.find((x) => x.id === 'season') ?? options[0]
}

export function sponsorDeal(sp: SponsorDef, since = new Date().toISOString(), lengthId?: SponsorLengthId): SponsorDeal {
  const length = sponsorLength(sp, lengthId)
  const pay = (n: number) => Math.round((n * length.payFactor) / 10) * 10
  return {
    id: sp.id, since, met: [],
    lengthId: length.id,
    lengthRounds: length.races ?? undefined,
    roundsLeft: length.races ?? undefined,
    seasonsLeft: length.seasons ?? undefined,
    retainer: pay(sp.retainer),
    winBonus: pay(sp.winBonus ?? 0),
    podiumBonus: pay(sp.podiumBonus ?? 0),
    category: sp.category,
    exclusive: !!sp.exclusive,
    hits: 0, misses: 0,
    objectiveEase: length.objectiveEase
  }
}

export function contractRemaining(deal: SponsorDeal): string {
  if (deal.lengthId === 'trial' || deal.roundsLeft != null) return `${deal.roundsLeft ?? 0} race${deal.roundsLeft === 1 ? '' : 's'} left`
  const left = deal.seasonsLeft ?? 0
  return `${left} season${left === 1 ? '' : 's'} left`
}

export function contractLabel(deal: SponsorDeal): string {
  if (deal.lengthId === 'trial') return '5-race deal'
  if (deal.lengthId === 'multi2') return '2 seasons'
  if (deal.lengthId === 'multi3') return '3 seasons'
  return 'Single season'
}

export function sponsorClash(st: Pick<CareerState, 'sponsors'>, sp: SponsorDef): string | null {
  const held = st.sponsors.map((s) => ({ deal: s, def: SPONSORS.find((d) => d.id === s.id) }))
  if (sp.exclusive && held.length) return `${sp.name} wants exclusivity. Drop the other sponsors first.`
  if (held.some((h) => h.deal.exclusive || h.def?.exclusive)) return `An exclusive sponsor is already on the car. ${sp.name} cannot join that deal.`
  const category = sp.category
  if (category && held.some((h) => (h.deal.category ?? h.def?.category) === category)) return `${sp.name} clashes with the ${category} sponsor already signed.`
  return null
}

export function migrateSponsors(st: CareerState): CareerState {
  const sponsors = (st.sponsors ?? []).map((s) => {
    const id = restoreSponsorId(s.id)
    s = id === s.id ? s : { ...s, id }
    const def = SPONSORS.find((d) => d.id === s.id)
    if (!def || s.lengthId) return s
    return { ...sponsorDeal(def, s.since), met: s.met ?? [] }
  })
  return { ...st, sponsors }
}

export function sponsorOfferOpen(st: CareerState, sp: SponsorDef): boolean {
  if (st.sponsors.some((s) => s.id === sp.id)) return false
  const level = sp.level ?? 'club'
  const season = st.seasons.find((s) => !s.done) ?? st.seasons.at(-1)
  const tier = season?.tier ?? 1
  if (level === 'grassroots') return true
  if (level === 'club') return st.stats.races >= 1 || st.reputation >= 1 || tier >= 1
  if (level === 'national') return tier >= 3 || st.stats.podiums >= 2 || st.reputation >= 4
  return tier >= 4 || st.stats.wins >= 2 || st.reputation >= 8
}

export function sponsorOfferCopy(st: CareerState, sp: SponsorDef, recentIds?: readonly string[]): { id: string; subject: string; intro: string } {
  const car = resolvePlayerCar(st)
  const last = [...st.seasons].reverse().flatMap((s) => [...s.rounds].reverse()).find((r) => r.result)
  const tpl = pickWithoutRepeat(
    SPONSOR_APPROACH_BANK,
    recentIds ?? mediaMemoryOf(st).recent.sponsorOffer ?? [],
    `${sp.id}|${st.stats.races}|${st.reputation}|${st.stats.podiums}`,
    8
  )
  const ctx = {
    sponsorName: sp.name,
    car: car.label,
    lastWin: last?.result?.position === 1 && !last?.result?.dnf,
    podiums: st.stats.podiums,
    wins: st.stats.wins,
    races: st.stats.races,
    track: last?.track.name
  }
  return { id: tpl.id, subject: tpl.subject(ctx), intro: tpl.intro(ctx) }
}

/** After a season: multi-season deals tick down, a poor season ends the deal, and a good one offers renewal. */
export function reviewSponsorSeason(st: CareerState, seasonId: string, pos: number, at = new Date().toISOString()): CareerState {
  let s = st
  for (const sp of [...s.sponsors]) {
    const d = SPONSORS.find((x) => x.id === sp.id)
    if (!d) continue
    if (sp.roundsLeft != null && sp.roundsLeft > 0) continue
    if ((sp.seasonsLeft ?? 1) > 1) {
      s = { ...s, sponsors: s.sponsors.map((x) => x.id === sp.id ? { ...x, seasonsLeft: (x.seasonsLeft ?? 1) - 1, hits: 0, misses: 0, met: [] } : x) }
      s = news(s, 'sponsor', `${d.name}: ${(sp.seasonsLeft ?? 1) - 1} season${(sp.seasonsLeft ?? 1) - 1 === 1 ? '' : 's'} left on the deal.`, seasonId, at)
      continue
    }
    const hits = sp.hits ?? 0
    const misses = sp.misses ?? 0
    const poor = misses > hits + 1 || (pos > 8 && misses > hits)
    if (poor) {
      s = { ...s, sponsors: s.sponsors.filter((x) => x.id !== sp.id) }
      s = news(s, 'sponsor', `${d.name} will not renew. The season objectives were missed too often.`, seasonId, at)
    } else {
      s = news(s, 'sponsor', `${d.name} are happy to talk about renewing. The offer is in the inbox.`, seasonId, at)
      const ib = s.inbox ?? { read: [], starred: [], archived: [], replies: {}, offers: {} }
      s = { ...s, inbox: { ...ib, offers: { ...ib.offers, [`renew:sponsor:${sp.id}`]: { status: 'firm', at } } } }
    }
  }
  return s
}

function hash(s: string): number {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
