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

import { GARAGES, type CareerCar } from './catalog'
import { GARAGE_TRADE_IN, garageCapacity } from './garageCapacity'
import { hasAllThreeLevelWins, seriesWinsByLevel } from './branches'
import { allCareerCars } from './mapping'
import { rng } from './engine'

export const SUPERCAR_STEPUP_SPONSOR_ID = 'supercar-stepup'

export interface SupercarSponsorBrand {
  brandName: string
  division: string
  logoKey: string
  colour: string
  domain: string
  signatory: string
  match: RegExp
}

/**
 * Supercar manufacturers that have BOTH supercar-class cars in the dealership AND
 * a verified brand logo asset in src/renderer/src/assets/brands/.
 */
export const SUPERCAR_SPONSOR_BRANDS: readonly SupercarSponsorBrand[] = [
  { brandName: 'Ferrari', division: 'Ferrari S.p.A. — Corse Clienti', logoKey: 'ferrari', colour: '#dc0000', domain: 'corseclienti.ferrari.com', signatory: 'Antonello Coletta, Head of Endurance & Corse Clienti', match: /\bferrari\b/i },
  { brandName: 'McLaren', division: 'McLaren Automotive — Customer Racing', logoKey: 'mclaren', colour: '#ff8000', domain: 'customerracing.mclaren.com', signatory: 'Ian Morgan, Director of Motorsport', match: /\bmclaren\b/i },
  { brandName: 'Lamborghini', division: 'Automobili Lamborghini — Squadra Corse', logoKey: 'lamborghini', colour: '#f59e0b', domain: 'squadracorse.lamborghini.com', signatory: 'Giorgio Sanna, Head of Motorsport', match: /\blamborghini\b/i },
  { brandName: 'Porsche', division: 'Porsche Motorsport — Customer Programme', logoKey: 'porsche', colour: '#d5001c', domain: 'motorsport.porsche.com', signatory: 'Thomas Laudenbach, VP Porsche Motorsport', match: /\bporsche\b/i },
  { brandName: 'Aston Martin', division: 'Aston Martin Racing — Partner Programme', logoKey: 'aston-martin', colour: '#006f62', domain: 'racing.astonmartin.com', signatory: 'Adam Carter, Head of Endurance Motorsport', match: /\baston\b/i },
  { brandName: 'Audi', division: 'Audi Sport — Customer Racing', logoKey: 'audi', colour: '#c0c0c8', domain: 'customerracing.audi-sport.com', signatory: 'Chris Reinke, Head of Audi Sport Customer Racing', match: /\baudi\b/i },
  { brandName: 'Mercedes-AMG', division: 'Mercedes-AMG Customer Racing', logoKey: 'amg', colour: '#00a19c', domain: 'customerracing.mercedes-amg.com', signatory: 'Stefan Wendl, Head of Mercedes-AMG Customer Racing', match: /\bmercedes\b|\bamg\b/i },
  { brandName: 'Nissan', division: 'NISMO Customer Racing', logoKey: 'nissan', colour: '#ef4444', domain: 'nismo.nissan-motorsport.com', signatory: 'Takao Katagiri, Head of Motorsport Business', match: /\bnissan\b/i },
  { brandName: 'Lotus', division: 'Lotus Motorsport — Customer Programme', logoKey: 'lotus', colour: '#eab308', domain: 'motorsport.lotuscars.com', signatory: 'Gavan Kershaw, Director of Vehicle Attributes', match: /\blotus\b/i },
  { brandName: 'Maserati', division: 'Maserati Corse — Customer Programme', logoKey: 'maserati', colour: '#1d4ed8', domain: 'corse.maserati.com', signatory: 'Giovanni Sgro, Head of Maserati Corse', match: /\bmaserati\b/i },
  { brandName: 'Alfa Romeo', division: 'Alfa Romeo — Squadra Corse', logoKey: 'alfa-romeo', colour: '#b5121b', domain: 'corse.alfaromeo.com', signatory: 'Cristiano Fiorio, Head of Strategic Projects', match: /\balfa\b/i },
  { brandName: 'Chevrolet', division: 'Chevrolet Racing — Corvette Programme', logoKey: 'chevrolet', colour: '#d97706', domain: 'racing.chevrolet.com', signatory: 'Laura Wontrop Klauser, Sports Car Racing Manager', match: /\bchevrolet\b|\bcorvette\b/i },
  { brandName: 'Bentley', division: 'Bentley Motorsport — Customer Programme', logoKey: 'bentley', colour: '#10b981', domain: 'motorsport.bentleymotors.com', signatory: 'Paul Williams, Director of Motorsport', match: /\bbentley\b/i },
  { brandName: 'Jaguar', division: 'Jaguar SVO Motorsport', logoKey: 'jaguar', colour: '#059669', domain: 'motorsport.jaguar.com', signatory: 'James Barclay, Managing Director Motorsport', match: /\bjaguar\b/i },
  { brandName: 'Lexus', division: 'Lexus Gazoo Racing — Customer Programme', logoKey: 'lexus', colour: '#94a3b8', domain: 'motorsport.lexus.com', signatory: 'Jeff Bal, Senior Manager Motorsports', match: /\blexus\b/i },
  { brandName: 'Dodge', division: 'SRT Motorsports — Customer Programme', logoKey: 'dodge', colour: '#dc2626', domain: 'srtmotorsports.dodge.com', signatory: 'Tim Kuniskis, Head of Performance', match: /\bdodge\b|\bviper\b/i }
]

/** Exact net cost to upgrade from Level 1 garage (Lock-up) to Level 2 garage (Industrial unit) after trade-in. */
export function supercarGarageUpgradeGrant(): { amount: number; fromName: string; toName: string } {
  const lvl1 = GARAGES[0]
  const lvl2 = GARAGES[1]
  const tradeIn = Math.round(lvl1.price * GARAGE_TRADE_IN)
  return {
    amount: Math.max(0, lvl2.price - tradeIn),
    fromName: lvl1.name,
    toName: lvl2.name
  }
}

export function sponsorBrandForCar(car: Pick<CareerCar, 'name'> & { brand?: string }): SupercarSponsorBrand | null {
  const hay = `${car.brand ?? ''} ${car.name}`
  return SUPERCAR_SPONSOR_BRANDS.find((b) => b.match.test(hay)) ?? null
}

export interface SupercarManufacturerOffer {
  earned: boolean
  claimed: boolean
  brand: SupercarSponsorBrand
  car: CareerCar
  installed: boolean
  garageUpgradeGrant: number
  garageFrom: string
  garageTo: string
  deliveryDestination: 'garage' | 'sponsor-storage'
}

/**
 * Computes the official supercar manufacturer sponsorship offer earned upon winning
 * Hot Hatch National (Top 3), European (Top 3) and International (P1).
 * Prefers an installed (linked) supercar so the player can race it immediately.
 */
export function supercarManufacturerOffer(st: CareerState): SupercarManufacturerOffer | null {
  const earned = hasAllThreeLevelWins(seriesWinsByLevel(st, 'hothatch'))
  const claimed = st.inbox?.offers?.[`offer:sponsor:${SUPERCAR_STEPUP_SPONSOR_ID}`]?.status === 'accepted'
  const ownedIds = new Set([
    ...(st.cars ?? []).map((c) => c.carId),
    ...(st.sponsorStorage ?? []).map((c) => c.carId)
  ])
  const allSupercars = allCareerCars(st.modList)
    .filter((c) => c.series === 'supercar')
    .map((car) => ({ car, brand: sponsorBrandForCar(car) }))
    .filter((x): x is { car: CareerCar; brand: SupercarSponsorBrand } => !!x.brand)
  if (!allSupercars.length) return null

  const unowned = allSupercars.filter((x) => !ownedIds.has(x.car.id))
  const pool0 = unowned.length ? unowned : allSupercars
  // Prefer modern production supercars (under 500k) over multi-million vintage collector unicorns when available
  const modern = pool0.filter((x) => x.car.price <= 500000)
  const pool1 = modern.length ? modern : pool0
  // Prefer installed (linked in AC) cars first so the player can actually race the awarded car
  const linked = pool1.filter((x) => !!st.links?.[x.car.id])
  const stock = pool1.filter((x) => x.car.id.startsWith('sc-'))
  const finalPool = linked.length ? linked : stock.length ? stock : pool1

  const hhSeasons = (st.seasons ?? []).filter((s) => s.series === 'hothatch' && s.done).length
  const r = rng(`supercar-mfg-sponsor|${st.startedAt ?? 'career'}|${hhSeasons > 0 ? 1 : 0}`)
  const pick = finalPool[Math.floor(r() * finalPool.length)] ?? finalPool[0]
  const grant = supercarGarageUpgradeGrant()
  const cap = garageCapacity(st)
  const deliveryDestination: 'garage' | 'sponsor-storage' = st.garage && cap && cap.free > 0 ? 'garage' : 'sponsor-storage'

  return {
    earned,
    claimed,
    brand: pick.brand,
    car: pick.car,
    installed: !!st.links?.[pick.car.id],
    garageUpgradeGrant: grant.amount,
    garageFrom: grant.fromName,
    garageTo: grant.toName,
    deliveryDestination
  }
}
