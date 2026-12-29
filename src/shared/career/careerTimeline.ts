// Dynamic career narrative. Entries come from real results, rivals, press, sponsors and the current league.
// No acts, no chapters, no progress strip.
import { SERIES } from './catalog'
import type { CareerState } from './engine'

export interface TimelineEntry {
  id: string
  at: string
  kind: 'result' | 'rival' | 'press' | 'sponsor' | 'league'
  title: string
  detail: string
}

const tierName = (tier: number) => (tier >= 4 ? 'Masters' : tier === 3 ? 'Expert' : tier === 2 ? 'Intermediate' : 'Clubman')

export function careerTimeline(st: CareerState): TimelineEntry[] {
  const out: TimelineEntry[] = []
  for (const season of st.seasons) {
    const series = st.seriesNames?.[season.series] ?? SERIES.find((s) => s.id === season.series)?.name ?? season.series
    out.push({ id: 'league:' + season.id, at: season.startDate, kind: 'league', title: `${tierName(season.tier)} · ${series}`, detail: `Season ${season.number} opened at ${tierName(season.tier)}.` })
    for (const round of season.rounds) {
      if (!round.result || round.result.fixture) continue
      const pos = round.result.dnf ? 'DNF' : 'P' + round.result.position
      out.push({ id: 'result:' + season.id + ':' + round.id, at: round.race?.at ?? round.date, kind: 'result', title: `${pos} · R${round.index} ${round.track.name}`, detail: `${series}, ${tierName(season.tier)}. ${round.result.basis === 'ac-result' ? 'Assetto Corsa result.' : 'Settled against the pace targets.'}` })
    }
    if (season.done && season.finalPosition) {
      out.push({ id: 'champ:' + season.id, at: season.rounds.at(-1)?.date ?? season.startDate, kind: 'league', title: `Season ${season.number} finished P${season.finalPosition}`, detail: `${series} championship, ${tierName(season.tier)}.` })
    }
  }
  for (const rival of st.rivalRoster ?? []) {
    if ((rival.meetings ?? 0) < 1 && (rival.rivalry ?? 0) < 20) continue
    out.push({ id: 'rival:' + rival.id, at: rival.createdAt, kind: 'rival', title: rival.name, detail: `Rivalry ${Math.round(rival.rivalry)}. Head to head ${rival.h2h.won}–${rival.h2h.lost}.` })
  }
  for (const [id, done] of Object.entries(st.interviews?.done ?? {})) {
    out.push({ id: 'press:' + id, at: done.at, kind: 'press', title: done.title, detail: done.headline })
  }
  for (const deal of st.sponsors) {
    out.push({ id: 'sponsor:' + deal.id, at: deal.since, kind: 'sponsor', title: 'Sponsor · ' + deal.id, detail: deal.lengthId ? `Contract ${deal.lengthId}.` : 'Signed.' })
  }
  return out.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
}
