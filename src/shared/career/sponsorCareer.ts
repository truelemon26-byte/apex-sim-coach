// Sponsor slots, contract lengths and offer copy. Signing uses the same rules as the inbox.
import { SPONSORS, type SponsorDef } from './catalog'
import type { CareerState } from './engine'

export type SponsorDeal = CareerState['sponsors'][number]
export type SponsorLengthId = 'trial' | 'season' | 'multi2' | 'multi3'

/** Clubman 2, Intermediate 3, Expert 3, Masters 5. */
export function sponsorSlotCount(st: Pick<CareerState, 'seasons' | 'currentSeason'>): number {
  const season = st.seasons.find((s) => s.id === st.currentSeason && !s.done) ?? [...st.seasons].reverse().find((s) => s.done) ?? st.seasons.at(-1)
  const tier = season?.tier ?? 1
  return tier >= 4 ? 5 : tier >= 2 ? 3 : 2
}

export interface SponsorLengthOffer {
  id: SponsorLengthId
  label: string
  races: number | null
  seasons: number | null
  payFactor: number
  note: string
}

export function sponsorLengths(sp: SponsorDef): SponsorLengthOffer[] {
  const grade = sp.minLicenceGrade
  const trial: SponsorLengthOffer = { id: 'trial', label: '5-race deal', races: 5, seasons: null, payFactor: 0.8, note: 'Trial money. Easier to get, softer targets.' }
  const season: SponsorLengthOffer = { id: 'season', label: 'Single season', races: null, seasons: 1, payFactor: 1, note: 'One season at the standard rate.' }
  const multi2: SponsorLengthOffer = { id: 'multi2', label: '2 seasons', races: null, seasons: 2, payFactor: 1.12, note: 'Two seasons of security. Stricter targets.' }
  const multi3: SponsorLengthOffer = { id: 'multi3', label: '3 seasons', races: null, seasons: 3, payFactor: 1.2, note: 'Three seasons of security. Stricter targets.' }
  if (grade <= 1) return [trial, season]
  if (grade === 2) return [season, multi2]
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
    hits: 0, misses: 0
  }
}

export function contractRemaining(deal: SponsorDeal): string {
  if (deal.lengthId === 'trial' || deal.roundsLeft != null) return `${deal.roundsLeft ?? 0} race${deal.roundsLeft === 1 ? '' : 's'} left`
  const left = deal.seasonsLeft ?? 1
  return `${left} season${left === 1 ? '' : 's'} left`
}

export function contractLabel(deal: SponsorDeal): string {
  if (deal.lengthId === 'trial') return '5-race deal'
  if (deal.lengthId === 'multi2') return '2 seasons'
  if (deal.lengthId === 'multi3') return '3 seasons'
  return 'Single season'
}

export function migrateSponsors(st: CareerState): CareerState {
  const sponsors = (st.sponsors ?? []).map((s) => {
    const def = SPONSORS.find((d) => d.id === s.id)
    if (!def || s.lengthId) return s
    return { ...sponsorDeal(def, s.since, 'season'), met: s.met ?? [] }
  })
  return { ...st, sponsors }
}

export function sponsorOfferOpen(st: CareerState, sp: SponsorDef): boolean {
  if (st.sponsors.some((s) => s.id === sp.id)) return false
  if (sp.requiresFlag && !st.story?.flags?.[sp.requiresFlag]) return false
  return true
}

export function sponsorOfferCopy(st: CareerState, sp: SponsorDef): { subject: string; intro: string } {
  const last = [...st.seasons].reverse().flatMap((s) => s.rounds).find((r) => r.result)
  const situation = last?.result?.position === 1 ? 'That win changed the tone of this offer.' : st.stats.podiums > 0 ? 'The podiums are why this landed now.' : 'We are coming in early, before the bigger names do.'
  return { subject: `Sponsorship approach · ${sp.name}`, intro: `${sp.pitch ?? sp.name + ' want a place on the car.'} ${situation}` }
}

export const LIVERY_SLOTS = ['Nose', 'Sidepod', 'Rear wing', 'Helmet'] as const
