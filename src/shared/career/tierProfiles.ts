// v1.5.36 (A1) later-tier identity: GT4, GT3, Endurance and Formula each get a profile of their own, so moving past
// Clubman and Touring feels new. A profile is: a signature multi-region calendar (which leagues and venues the tier is
// built around), its weekend format (sprint + feature, endurance stints with pit windows, qualifying format), prize and
// reputation scaling, and team / press flavour. Pure data + helpers; the engine applies prizeScale and repPerPodium in
// settleRound, and the Season planner / race briefing show the rest. Venue names are real circuits (stock AC or
// well-known mods); whether Liam has a venue installed is still decided by the track scanner, never by this list.
import type { SeriesId } from './catalog'
import type { RegionId } from './regions'
import { makerClubById } from './makerClubs'

export type TierKey = 'clubman' | 'touring' | 'gt4' | 'gt3' | 'endurance' | 'formula'
export interface WeekendFormat {
  name: string
  sessions: string[]
  qualifying: string
  /** extra rules shown on the briefing (pit windows, reverse grids, tyre rules) */
  notes: string[]
  pitWindow?: string
}
export interface TierProfile {
  key: TierKey
  label: string
  identity: string
  /** signature calendar: the leagues this tier tours, in order */
  regions: RegionId[]
  signatureVenues: string[]
  weekend: WeekendFormat
  /** multiplier on the race prize (1 = Clubman) */
  prizeScale: number
  /** reputation earned for a podium in this tier (a win earns one more) */
  repPerPodium: number
  press: string[]
  teamFlavour: string
}

export const TIER_PROFILES: Record<TierKey, TierProfile> = {
  clubman: { key: 'clubman', label: 'Clubman', identity: 'Club racing on street roads and short circuits: door-to-door and close to home.', regions: ['british'], signatureVenues: ['Brands Hatch Indy', 'Magione', 'Vallelunga Club'],
    weekend: { name: 'Club weekend', sessions: ['Practice', 'Qualifying', 'Race'], qualifying: 'One timed session, fastest lap sets the grid', notes: ['Street and rally roads run as one-lap sprints'] }, prizeScale: 1, repPerPodium: 0,
    press: ['The local paper covers the club meeting.'], teamFlavour: 'Volunteer crews, borrowed trailers and a flask of tea.' },
  touring: { key: 'touring', label: 'Touring', identity: 'Saloons on national circuits: elbows out, contact expected.', regions: ['british', 'european'], signatureVenues: ['Brands Hatch GP', 'Silverstone National', 'Zandvoort'],
    weekend: { name: 'Touring triple-header', sessions: ['Practice', 'Qualifying', 'Race'], qualifying: 'One timed session', notes: ['Short races: track position is everything'] }, prizeScale: 1, repPerPodium: 0,
    press: ['A national motorsport site runs the report.'], teamFlavour: 'Small privateer outfits and a few semi-works cars.' },
  gt4: { key: 'gt4', label: 'GT4', identity: 'Your first taste of sports-car racing: production GTs on long circuits across Britain and Europe.', regions: ['british', 'european'],
    signatureVenues: ['Silverstone GP', 'Brands Hatch GP', 'Spa-Francorchamps', 'Nürburgring GP', 'Red Bull Ring'],
    weekend: { name: 'Sprint + Feature', sessions: ['Free practice', 'Qualifying', 'Sprint race', 'Feature race'], qualifying: 'Single qualifying session sets both grids',
      notes: ['The Sprint grid comes from qualifying; the Feature is the main points race', 'Balance of Performance keeps the field close'] },
    prizeScale: 1.15, repPerPodium: 1, press: ['GT4 European coverage picks up your weekend.', 'Paddock Wire asks whether you can make the jump to GT3.'], teamFlavour: 'Customer-racing teams with proper transporters and a team principal on the pit wall.' },
  gt3: { key: 'gt3', label: 'GT3', identity: 'Full GT3 machinery on the great Grand Prix circuits, with a European core and international flyaways.', regions: ['european', 'international'],
    signatureVenues: ['Monza', 'Spa-Francorchamps', 'Imola', 'Barcelona', 'Suzuka', 'Laguna Seca'],
    weekend: { name: 'GT3 Sprint weekend', sessions: ['Free practice', 'Qualifying 1', 'Qualifying 2', 'Race 1', 'Race 2'], qualifying: 'Two qualifying sessions, one per race',
      notes: ['Mandatory pit stop window in the second race', 'Success ballast: winners carry weight into the next round'], pitWindow: 'Race 2: pit window opens at 40% race distance' },
    prizeScale: 1.3, repPerPodium: 2, press: ['International GT press want a word after every race.', 'Factory scouts watch the GT3 field closely.'], teamFlavour: 'Semi-works squads with engineers, data analysts and hospitality units.' },
  endurance: { key: 'endurance', label: 'Endurance', identity: 'Prototypes and hypercars at the classic endurance venues: long stints, traffic and night running.', regions: ['european', 'international'],
    signatureVenues: ['Spa-Francorchamps', 'Monza', 'Nürburgring Nordschleife', 'Silverstone GP', 'Fuji', 'Sebring'],
    weekend: { name: 'Endurance race', sessions: ['Free practice', 'Qualifying (Hyperpole)', 'Endurance race'], qualifying: 'Hyperpole: the top 10 from qualifying go again for pole',
      notes: ['Minimum 75-lap endurance race distance', 'Multiclass traffic: lapping slower cars is part of the job', 'Fuel and tyres are managed across stints'], pitWindow: 'Pit every stint: fuel window roughly every 45 minutes of running' },
    prizeScale: 1.45, repPerPodium: 3, press: ['The endurance press corps follow every stint.', 'Your stint times are compared with the factory drivers.'], teamFlavour: 'Factory endurance programmes with driver line-ups, strategists and night crews.' },
  formula: { key: 'formula', label: 'Formula', identity: 'Single-seaters from F4 to F2-style machinery: unforgiving, fast and watched by everyone.', regions: ['british', 'european', 'international'],
    signatureVenues: ['Silverstone GP', 'Monza', 'Red Bull Ring', 'Barcelona', 'Monaco', 'Suzuka'],
    weekend: { name: 'Sprint + Feature (reverse grid)', sessions: ['Free practice', 'Qualifying', 'Sprint race', 'Feature race'], qualifying: 'Single session; the top 10 are reversed for the Sprint',
      notes: ['Reverse-grid Sprint: the top 10 qualifiers start in reverse order', 'Feature race needs one tyre change'], pitWindow: 'Feature race: one mandatory tyre stop' },
    prizeScale: 1.25, repPerPodium: 2, press: ['Junior-formula journalists rank the rookies after every round.', 'Team bosses talk about you as a future star (or not).'], teamFlavour: 'Single-seater teams with engineers per car and a strict team principal.' }
}

const KEY_FOR: Partial<Record<string, TierKey>> = { gt4: 'gt4', gt3: 'gt3', supercar: 'gt4', hypercar: 'endurance', lmp3: 'endurance', lmp2: 'endurance', endurance: 'endurance', formula: 'formula', f3: 'formula', f2: 'formula', f1: 'formula', touring: 'touring' }
/** Profile for a series: GT4 / GT3 / Endurance / Formula have their own; touring its own; everything else is Clubman. Clubs follow their parent. */
// v1.5.38 audit: manufacturer clubs follow their parent series by default (Lotus / McLaren / Porsche clubs → GT4, Ferrari
// club → GT3). Before, callers had to pass parentOf and none did, so those clubs showed the Clubman card and paid no tier
// prize scaling or podium reputation.
const clubParent = (s: string) => makerClubById(s)?.parent
export function tierKeyFor(series: SeriesId | string, parentOf: (s: string) => string | undefined = clubParent): TierKey {
  return KEY_FOR[series] ?? KEY_FOR[parentOf(series) ?? ''] ?? 'clubman'
}
export function tierProfileFor(series: SeriesId | string, parentOf?: (s: string) => string | undefined): TierProfile {
  return TIER_PROFILES[tierKeyFor(series, parentOf)]
}
/** Later tiers (the four with a distinct identity). */
export const LATER_TIERS: TierKey[] = ['gt4', 'gt3', 'endurance', 'formula']
export const isLaterTier = (series: string) => (LATER_TIERS as string[]).includes(tierKeyFor(series))
/** Prize multiplier for a series (1 outside the later tiers; a club uses its parent's). */
export const tierPrizeScale = (series: string) => (isLaterTier(series) ? TIER_PROFILES[tierKeyFor(series)].prizeScale : 1)
/** Reputation for a finishing position in a series (later tiers only). */
export function tierReputation(series: string, position: number): number {
  if (!isLaterTier(series) || position < 1 || position > 3) return 0
  return TIER_PROFILES[tierKeyFor(series)].repPerPodium + (position === 1 ? 1 : 0)
}
