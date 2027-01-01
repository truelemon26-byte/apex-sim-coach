// Regional series (v1.5): British → European → International, plus Far East, Africa and Oceania tiers that open
// themselves once the driver has installed enough tracks there. A track's region comes from the country in its
// ui_track.json (normalised: "UK", "England", "Scotland", "Great Britain", "United Kingdom" → GB) or the stock data.
import { EU } from './catalog'

export type RegionId = 'british' | 'european' | 'international' | 'americas' | 'middleeast' | 'fareast' | 'africa' | 'oceania'
/** Where a venue is. "americas" and "middleeast" only appear in the International tier. */
export type Area = 'british' | 'european' | 'americas' | 'middleeast' | 'fareast' | 'africa' | 'oceania'

export interface RegionDef {
  id: RegionId
  name: string
  short: string
  blurb: string
  /** Venue areas whose tracks make up this region's calendars. */
  areas: Area[]
  /** Completed season in this region needed first (progression). */
  after?: RegionId
  /** Opens only once at least MIN_TRACKS_FOR_REGION installed tracks exist there. */
  contentGated?: boolean
}

export const MIN_TRACKS_FOR_REGION = 2

export const REGIONS: RegionDef[] = [
  { id: 'british', name: 'British Championship', short: 'British', blurb: 'National home rounds in Great Britain. Finish Top 3 in the championship to promote to Europe.', areas: ['british'] },
  { id: 'european', name: 'European Championship', short: 'European', blurb: 'Rounds across Europe. Finish Top 3 to promote to International (bottom three relegate to National).', areas: ['european'], after: 'british' },
  { id: 'international', name: 'International Series', short: 'International', blurb: 'A world tour. Win P1 in International (after clearing National & European) to receive a Team Offer for the next tier.', areas: ['british', 'european', 'americas', 'middleeast', 'fareast', 'africa', 'oceania'], after: 'european' },
  { id: 'americas', name: 'Americas Championship', short: 'Americas', blurb: 'Home rounds in the Americas. Top 3 invites you to Europe.', areas: ['americas'] },
  { id: 'middleeast', name: 'Middle East Championship', short: 'Middle East', blurb: 'Home rounds in the Middle East. Top 3 invites you to Europe.', areas: ['middleeast'] },
  { id: 'fareast', name: 'Far East Series', short: 'Far East', blurb: 'Japan, China, South-East Asia and neighbours. Top 3 invites you to Europe.', areas: ['fareast'], contentGated: true },
  { id: 'africa', name: 'African Series', short: 'Africa', blurb: 'South Africa, Morocco and the rest of the continent. Top 3 invites you to Europe.', areas: ['africa'], contentGated: true },
  { id: 'oceania', name: 'Oceania Series', short: 'Oceania', blurb: 'Australia and New Zealand. Top 3 invites you to Europe.', areas: ['oceania'], contentGated: true }
]
export const regionById = (id: string | undefined): RegionDef | undefined => REGIONS.find((r) => r.id === id)

// Names authors actually write in ui_track.json "country", lower-cased with dots removed → ISO 3166-1 alpha-2.
const NAMES: Record<string, string> = {
  'uk': 'GB', 'u k': 'GB', 'gb': 'GB', 'great britain': 'GB', 'britain': 'GB', 'united kingdom': 'GB', 'england': 'GB', 'scotland': 'GB', 'wales': 'GB', 'cymru': 'GB',
  'northern ireland': 'GB', 'england uk': 'GB', 'scotland uk': 'GB', 'wales uk': 'GB', 'yorkshire': 'GB', 'cumbria': 'GB',
  'isle of man': 'IM', 'jersey': 'JE', 'guernsey': 'GG',
  'ireland': 'IE', 'republic of ireland': 'IE', 'eire': 'IE', 'france': 'FR', 'belgium': 'BE', 'belgique': 'BE', 'netherlands': 'NL', 'the netherlands': 'NL', 'holland': 'NL',
  'germany': 'DE', 'deutschland': 'DE', 'italy': 'IT', 'italia': 'IT', 'spain': 'ES', 'españa': 'ES', 'espana': 'ES', 'portugal': 'PT', 'austria': 'AT', 'österreich': 'AT', 'osterreich': 'AT',
  'switzerland': 'CH', 'denmark': 'DK', 'sweden': 'SE', 'norway': 'NO', 'finland': 'FI', 'poland': 'PL', 'czech republic': 'CZ', 'czechia': 'CZ', 'hungary': 'HU',
  'slovakia': 'SK', 'slovenia': 'SI', 'croatia': 'HR', 'luxembourg': 'LU', 'monaco': 'MC', 'greece': 'GR', 'estonia': 'EE', 'latvia': 'LV', 'lithuania': 'LT',
  'russia': 'RU', 'turkey': 'TR', 'türkiye': 'TR', 'romania': 'RO', 'bulgaria': 'BG', 'serbia': 'RS', 'ukraine': 'UA', 'iceland': 'IS', 'san marino': 'SM', 'andorra': 'AD', 'malta': 'MT', 'cyprus': 'CY',
  'usa': 'US', 'us': 'US', 'u s a': 'US', 'united states': 'US', 'united states of america': 'US', 'america': 'US', 'canada': 'CA', 'mexico': 'MX', 'brazil': 'BR', 'brasil': 'BR',
  'argentina': 'AR', 'chile': 'CL', 'colombia': 'CO', 'uruguay': 'UY', 'peru': 'PE',
  'bahrain': 'BH', 'uae': 'AE', 'united arab emirates': 'AE', 'abu dhabi': 'AE', 'dubai': 'AE', 'saudi arabia': 'SA', 'qatar': 'QA', 'azerbaijan': 'AZ', 'israel': 'IL',
  'japan': 'JP', 'china': 'CN', 'macau': 'MO', 'macao': 'MO', 'hong kong': 'HK', 'south korea': 'KR', 'korea': 'KR', 'taiwan': 'TW', 'malaysia': 'MY', 'singapore': 'SG', 'thailand': 'TH',
  'indonesia': 'ID', 'india': 'IN', 'vietnam': 'VN', 'philippines': 'PH',
  'australia': 'AU', 'new zealand': 'NZ',
  'south africa': 'ZA', 'morocco': 'MA', 'egypt': 'EG', 'kenya': 'KE', 'nigeria': 'NG', 'tunisia': 'TN', 'algeria': 'DZ', 'namibia': 'NA', 'zimbabwe': 'ZW'
}

const AREA_OF: Record<string, Area> = {}
for (const c of ['GB', 'IM', 'JE', 'GG']) AREA_OF[c] = 'british'
for (const c of [...EU, 'RU', 'TR', 'RO', 'BG', 'RS', 'UA', 'IS', 'SM', 'AD', 'MT', 'CY']) AREA_OF[c] = 'european'
for (const c of ['US', 'CA', 'MX', 'BR', 'AR', 'CL', 'CO', 'UY', 'PE']) AREA_OF[c] = 'americas'
for (const c of ['BH', 'AE', 'SA', 'QA', 'AZ', 'IL']) AREA_OF[c] = 'middleeast'
for (const c of ['JP', 'CN', 'MO', 'HK', 'KR', 'TW', 'MY', 'SG', 'TH', 'ID', 'IN', 'VN', 'PH']) AREA_OF[c] = 'fareast'
for (const c of ['AU', 'NZ']) AREA_OF[c] = 'oceania'
for (const c of ['ZA', 'MA', 'EG', 'KE', 'NG', 'TN', 'DZ', 'NA', 'ZW']) AREA_OF[c] = 'africa'

/** ISO alpha-2 code for a country however the author wrote it; undefined when unknown or blank. */
export function countryCode(raw?: string | null): string | undefined {
  if (!raw) return undefined
  const s = raw.trim()
  if (!s) return undefined
  if (/^[A-Z]{2}$/.test(s)) return s === 'UK' ? 'GB' : s
  const k = s.toLowerCase().replace(/\./g, ' ').replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim()
  if (NAMES[k]) return NAMES[k]
  // "Leeds, England", "Scotland (UK)", "Yorkshire, UK": take the most specific known word group
  const parts = s.toLowerCase().split(/[,/()-]/).map((p) => p.replace(/\./g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean)
  for (let i = parts.length - 1; i >= 0; i--) if (NAMES[parts[i]]) return NAMES[parts[i]]
  return undefined
}

export const areaOfCountry = (code?: string): Area | undefined => (code ? AREA_OF[code] : undefined)
export const areaOf = (t: { country?: string }): Area | undefined => areaOfCountry(countryCode(t.country))
export const AREA_LABEL: Record<Area, string> = { british: 'Britain & Isle of Man', european: 'Europe', americas: 'Americas', middleeast: 'Middle East', fareast: 'Far East', africa: 'Africa', oceania: 'Oceania' }

/** Is this venue in the region's calendar pool? Tracks with no known country only go in the International tier. */
export function inRegion(t: { country?: string }, region: RegionId | undefined): boolean {
  if (!region) return true
  const def = regionById(region)
  if (!def) return true
  const a = areaOf(t)
  if (!a) return region === 'international'
  return def.areas.includes(a)
}

export interface RegionStatus { region: RegionDef; unlocked: boolean; reason: string; count?: number }

/** Lock state for every region. With a ladder, only the home region and the current league are open. */
export function regionStatus(done: Set<RegionId>, installed: { country?: string }[], ladder?: { home: RegionId; region: RegionId; reached?: readonly RegionId[] }): RegionStatus[] {
  return REGIONS.map((r) => {
    if (ladder && (r.id === ladder.home || r.id === ladder.region)) return { region: r, unlocked: true, reason: r.id === ladder.region ? 'Your current championship.' : 'Your home region.' }
    // Career freedom: a league already reached in this series stays open, so promotion or relegation never forces the driver out of it.
    if (ladder && ladder.reached?.includes(r.id)) return { region: r, unlocked: true, reason: 'Already reached in this series: you can stay here or return.' }
    if (ladder) return { region: r, unlocked: false, reason: r.id === 'international' ? 'Win P1 in the European Championship to unlock International.' : `Win P1 in the ${regionById(ladder.region)?.short ?? 'current'} championship to move up.` }
    if (r.contentGated) {
      const count = installed.filter((t) => r.areas.includes(areaOf(t) as Area)).length
      return count >= MIN_TRACKS_FOR_REGION
        ? { region: r, unlocked: true, reason: `${count} installed tracks in this region.`, count }
        : { region: r, unlocked: false, reason: `Needs track packs: install at least ${MIN_TRACKS_FOR_REGION} tracks set in ${r.short === 'Africa' ? 'Africa' : r.short === 'Oceania' ? 'Australia or New Zealand' : 'the Far East'} (found ${count}). It opens by itself once they are scanned.`, count }
    }
    if (!r.after || done.has(r.after)) return { region: r, unlocked: true, reason: r.after ? `Unlocked by a completed ${regionById(r.after)!.short} season.` : 'Always open.' }
    return { region: r, unlocked: false, reason: `Finish a ${regionById(r.after)!.short} season to open this.` }
  })
}

/** Home championship for a driver's country. Unknown codes start in Britain. */
export function homeRegionFor(code: string | undefined): RegionId {
  const a = code ? AREA_OF[code.toUpperCase()] : undefined
  if (a === 'british' || a === 'european' || a === 'americas' || a === 'middleeast' || a === 'fareast' || a === 'africa' || a === 'oceania') return a
  return 'british'
}

/** Clubman, then each step up. Winning the International Series opens the next one. */
export const CLASS_LADDER = ['hothatch', 'touring', 'gt4', 'gt3', 'endurance'] as const

/** Next league after a top-3 finish. Home Europe skips a duplicate European season. */
export function promoteRegion(home: RegionId, region: RegionId): RegionId | null {
  if (region === 'international') return null
  if (region === 'european' || home === 'european') return 'international'
  return 'european'
}

/** One league down after relegation: last place International → European, bottom three European → Home National. National has no relegation. */
export function relegateRegion(home: RegionId, from: RegionId = 'international'): RegionId {
  if (from === 'european') return home
  return home === 'european' ? home : 'european'
}

/** Region of a legacy (pre-v1.5) season: the area most of its rounds were in; British when unclear. */
export function inferRegion(rounds: { track: { country?: string } }[]): RegionId {
  const counts = new Map<Area | 'none', number>()
  for (const r of rounds) { const a = areaOf(r.track) ?? 'none'; counts.set(a, (counts.get(a) ?? 0) + 1) }
  const areas = [...counts.keys()].filter((a) => a !== 'none') as Area[]
  if (areas.length > 1) {
    // a calendar that already mixed continents beyond Britain + Europe was a world tour
    if (areas.some((a) => a !== 'british' && a !== 'european')) return 'international'
    return (counts.get('european') ?? 0) > (counts.get('british') ?? 0) ? 'european' : 'british'
  }
  const only = areas[0]
  if (only === 'european') return 'european'
  if (only === 'fareast' || only === 'africa' || only === 'oceania' || only === 'americas' || only === 'middleeast') return only
  return 'british'
}
