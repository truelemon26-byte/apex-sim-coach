// Official post-race stewards' decision. Every line is taken from the recorded incident.
import { seriesById, type SeriesId } from './catalog'
import { MAKER_CLUBS } from './makerClubs'
import { standings, type CareerState } from './engine'
import type { StewardOffence } from './stewards'
import { kartGoverningBodyForSeason } from './kartGoverningBody'

export interface StewardParty { car: number; name: string; number: number | null }

export interface StewardDecisionDoc {
  body: string
  bodyLogo: string
  series: string
  seriesLogo: string
  title: 'Stewards’ Decision'
  doc: string
  date: string
  time: string
  event: string
  round: string
  track: string
  session: string
  incidents: {
    lap: string
    time: string
    parties: string
    type: string
    evidence: string
    article: string
    decision: string
  }[]
  standing: string
  appeal: string
  panel: string[]
  chairman: string
  stamp: string
}

const BODIES: Record<string, { body: string; logo: string; seriesLogo: string }> = {
  f1: { body: 'Fédération Internationale de l’Automobile', logo: 'fia', seriesLogo: 'f1' },
  f2: { body: 'Fédération Internationale de l’Automobile', logo: 'fia', seriesLogo: 'f2' },
  f3: { body: 'Fédération Internationale de l’Automobile', logo: 'fia', seriesLogo: 'f3' },
  formula: { body: 'Fédération Internationale de l’Automobile', logo: 'fia', seriesLogo: 'fia' },
  touring: { body: 'TOCA · British Touring Car Championship', logo: 'btcc', seriesLogo: 'btcc' },
  gt3: { body: 'SRO Motorsports Group', logo: 'sro', seriesLogo: 'sro' },
  gt4: { body: 'SRO Motorsports Group', logo: 'sro', seriesLogo: 'sro' },
  lmp3: { body: 'Automobile Club de l’Ouest · ELMS', logo: 'aco', seriesLogo: 'elms' },
  lmp2: { body: 'Automobile Club de l’Ouest · ELMS', logo: 'aco', seriesLogo: 'elms' },
  endurance: { body: 'Automobile Club de l’Ouest · FIA WEC', logo: 'aco', seriesLogo: 'wec' },
  kart: { body: 'CIK-FIA', logo: 'fia', seriesLogo: 'fia' },
  rally: { body: 'Fédération Internationale de l’Automobile · WRC', logo: 'fia', seriesLogo: 'wrc' },
  hothatch: { body: 'Motorsport UK', logo: 'motorsport-uk', seriesLogo: 'motorsport-uk' },
  supercar: { body: 'Motorsport UK', logo: 'motorsport-uk', seriesLogo: 'motorsport-uk' },
  hypercar: { body: 'Motorsport UK', logo: 'motorsport-uk', seriesLogo: 'motorsport-uk' },
  transit: { body: 'Transit Van Cup Organising Committee', logo: 'transit', seriesLogo: 'transit' },
  offroad: { body: 'Classic 4x4 Trophy Organising Committee', logo: 'offroad', seriesLogo: 'offroad' },
  pickup: { body: 'Pickup and Truck Trophy Organising Committee', logo: 'pickup', seriesLogo: 'pickup' },
  suv: { body: 'Performance SUV Trophy Organising Committee', logo: 'suv', seriesLogo: 'suv' }
}

export function governingBody(series: string): { body: string; logo: string; seriesLogo: string; seriesName: string } {
  const club = MAKER_CLUBS.find((c) => c.id === series)
  const base = club?.parent ?? series
  const hit = BODIES[base] ?? { body: `${club?.name ?? seriesById(series)?.name ?? series} Organising Committee`, logo: club ? `club-${club.id}` : series, seriesLogo: series }
  const seriesName = club?.name ?? seriesById(series)?.name ?? series
  return { ...hit, seriesName }
}

const articleOf = (o: StewardOffence, series: string) => {
  const fia = ['f1', 'f2', 'f3', 'formula', 'kart', 'rally'].includes(series)
  if (o.kind === 'cut') return fia
    ? 'Appendix L to the International Sporting Code, Chapter IV, Article 2(c), track limits'
    : 'Championship sporting regulations, track limits'
  if (o.kind === 'rejoin') return fia
    ? 'Appendix L to the International Sporting Code, Chapter IV, Article 2(c), unsafe rejoin'
    : 'Championship sporting regulations, unsafe rejoin'
  return fia
    ? 'Appendix L to the International Sporting Code, Chapter IV, Article 2(d), causing a collision'
    : 'Championship sporting regulations, causing a collision'
}

const typeOf = (o: StewardOffence) => o.kind === 'cut' ? 'Track limits' : o.kind === 'rejoin' ? 'Unsafe rejoin' : 'Causing a collision'

function partyLine(car: number, parties: StewardParty[]): string {
  const hit = parties.find((p) => p.car === car)
  if (!hit) return `Car index ${car}, driver not recorded`
  const num = hit.number == null ? 'number not recorded' : `No. ${hit.number}`
  return `${hit.name}, ${num}`
}

function clock(t: number | undefined): string {
  if (t == null || !Number.isFinite(t)) return 'Time not recorded'
  const s = Math.max(0, t)
  const m = Math.floor(s / 60)
  const r = s - m * 60
  return `${m}:${r.toFixed(3).padStart(6, '0')}`
}

export function buildStewardDecision(st: CareerState, roundId: string): StewardDecisionDoc | null {
  const entry = (st.penaltyLog ?? []).find((e) => e.roundId === roundId)
  if (!entry) return null
  const me = entry.moves.find((m) => m.id === 'me')
  if (!me || me.delta === 0) return null
  let season = st.seasons.find((s) => s.rounds.some((r) => r.id === roundId))
  const round = season?.rounds.find((r) => r.id === roundId)
  if (!season || !round) return null
  const kartGov = season.series === 'kart' ? kartGoverningBodyForSeason(season) : null
  const baseGov = governingBody(season.series)
  const gov = kartGov ? { ...baseGov, body: kartGov.name, logo: kartGov.logoKey, seriesLogo: kartGov.logoKey } : baseGov
  const when = new Date(entry.at)
  const parties = entry.parties ?? []
  const rows = entry.offences.filter((o) => o.offender === 0 || o.victim === 0)
  if (!rows.length) return null
  const incidents = rows.map((o) => {
    const playerOff = o.offender === 0
    const playerVic = o.victim === 0
    const decision = playerOff
      ? `${Math.abs(o.points)} championship point${o.points === 1 ? '' : 's'} deducted from ${entry.playerName ?? 'the driver'}.`
      : playerVic
        ? `${o.points} championship point${o.points === 1 ? '' : 's'} awarded to ${entry.playerName ?? 'the driver'}.`
        : 'No change to the driver’s points from this incident.'
    const evidence = o.closingKmh == null
      ? (o.note || 'No closing speed was recorded.')
      : `Closing speed ${o.closingKmh.toFixed(1)} km/h. ${o.note}.`
    return {
      lap: `Lap ${o.lap}`,
      time: clock(o.t),
      parties: o.victim == null ? partyLine(o.offender, parties) : `${partyLine(o.offender, parties)}; ${partyLine(o.victim, parties)}`,
      type: typeOf(o),
      evidence,
      article: articleOf(o, kartGov?.logoKey === 'motorsport-uk' ? '' : season.series),
      decision
    }
  })
  const delta = me.delta
  const standing = entry.placeBefore && entry.placeAfter
    ? `Championship position moved from P${entry.placeBefore} to P${entry.placeAfter}. Points ${entry.pointsBefore ?? '—'} to ${entry.pointsAfter ?? '—'}.`
    : `The championship table was updated after this decision. Current position P${standings(season).findIndex((r) => r.id === 'me') + 1}.`
  return {
    body: gov.body,
    bodyLogo: gov.logo,
    series: gov.seriesName,
    seriesLogo: gov.seriesLogo,
    title: 'Stewards’ Decision',
    doc: `Doc ${season.rounds.filter((r) => r.index <= round.index && (r.stewards?.length || r.id === roundId)).length}`,
    date: when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    time: when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    event: `${gov.seriesName}, Season ${season.number}`,
    round: `Round ${round.index}`,
    track: round.track.name,
    session: entry.session || 'Race',
    incidents,
    standing: `${delta < 0 ? `${Math.abs(delta)} point${Math.abs(delta) === 1 ? '' : 's'} deducted` : `${delta} point${delta === 1 ? '' : 's'} awarded`}. ${standing}`,
    appeal: 'The competitor may lodge a notice of intention to appeal within the time limit in the sporting regulations. This decision stands unless the appeal is upheld.',
    panel: ['Steward panel names were not recorded for this decision'],
    chairman: 'Not recorded',
    stamp: gov.body
  }
}

export function playerStewardRounds(st: CareerState): string[] {
  return (st.penaltyLog ?? []).filter((e) => e.moves.some((m) => m.id === 'me' && m.delta !== 0)).map((e) => e.roundId)
}
