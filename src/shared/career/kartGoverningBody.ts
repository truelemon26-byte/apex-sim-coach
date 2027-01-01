// Governing body for karting: National league → Motorsport UK; European and International → FIA Karting.
// FIA Karting logo: https://www.fiakarting.com/assets/icons/fia-karting-logo.svg (white version for the dark interface;
// the paths are identical to the official file). Championships: https://www.fia.com/FIAKartingAwards2025
import type { CareerState, Season } from './engine'
import { inferRegion } from './regions'

type KartState = Pick<CareerState, 'seasons' | 'currentSeason'>
export type KartSeason = Pick<Season, 'series' | 'region' | 'rounds'>

export interface KartGoverningBody {
  name: 'Motorsport UK' | 'FIA Karting'
  logoKey: 'motorsport-uk' | 'fia-karting'
  domain: 'motorsportuk.org' | 'fiakarting.com'
}

const NATIONAL: KartGoverningBody = { name: 'Motorsport UK', logoKey: 'motorsport-uk', domain: 'motorsportuk.org' }
const FIA_KARTING: KartGoverningBody = { name: 'FIA Karting', logoKey: 'fia-karting', domain: 'fiakarting.com' }

export function kartGoverningBodyForSeason(season: KartSeason): KartGoverningBody {
  const region = season.region ?? inferRegion(season.rounds ?? [])
  return region === 'european' || region === 'international' ? FIA_KARTING : NATIONAL
}

/** The current season when it is karting, otherwise the most recent karting season. */
export function playerKartSeason<S extends Pick<Season, 'id' | 'series'>>(st: { seasons: S[]; currentSeason: string | null }): S | undefined {
  const current = st.seasons.find((s) => s.id === st.currentSeason)
  if (current?.series === 'kart') return current
  for (let i = st.seasons.length - 1; i >= 0; i--) if (st.seasons[i].series === 'kart') return st.seasons[i]
  return undefined
}

export function kartGoverningBody(st?: KartState | null): KartGoverningBody {
  const season = st ? playerKartSeason(st) : undefined
  return season ? kartGoverningBodyForSeason(season) : NATIONAL
}

/** Display text for a karting email; saved career news is left as recorded. */
export function kartGoverningText(text: string, gov: KartGoverningBody): string {
  let out = text.replace(/Motorsport UK \/ FIA/g, gov.name)
  if (gov.logoKey === 'motorsport-uk') {
    out = out
      .replace(/40 FIA Super Licence points in F2/g, '40 Super Licence points in Formula 2')
      .replace(/FIA Super Licence ISC Theory Test/g, 'International Sporting Code Super Licence Theory Test')
      .replace(/FIA Super Licence/g, 'Super Licence')
      .replace(/FIA Formula /g, 'Formula ')
      .replace(/Fédération Internationale de l[’']Automobile \(FIA\)|Fédération Internationale de l[’']Automobile/g, gov.name)
      .replace(/CIK-FIA|FIA Karting/g, gov.name)
      .replace(/\bFIA\b/g, gov.name)
  } else {
    out = out.replace(/Motorsport\s?UK/gi, gov.name)
  }
  return out
}
