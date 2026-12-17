// v1.5.4 session standings (request: "Add a standings section to the sessions screen showing times of all racers from the
// last session. If a time trial, all times recorded by player and AI for that session.")
//
// Built from Assetto Corsa's own race_out.json when the session was launched in AC (every car, AI included: best
// lap, laps, total time, finishing order, and every timed lap AC recorded), otherwise from the pace-target field Apex
// scores against (the season's rivals, deterministic per round), clearly marked as simulated. Kept on the round
// (Round.standings) so the Sessions screen shows them after a reload.
import type { ParsedResult } from './acLaunch'
import { rankByBest } from './acLaunch'
import { rng, rivalTimes, type Round, type Season, type SessionKind, type SessionResult } from './engine'
import { STAGE_RIVAL_PACE } from './catalog'

export interface StandingRow { position: number; name: string; car?: string; me: boolean; rivalId?: string; best: number | null; total: number | null; laps: number; gap: number | null; status: 'ok' | 'no-time'; /** pace-target time because race_out had no laps for this car */ estimated?: boolean }
export interface TimedRun { name: string; car?: string; me: boolean; lap: number; time: number; valid: boolean; sectors?: number[] }
export interface SessionStandings {
  key: string
  kind: SessionKind
  label: string
  at: string
  /** ac-result = Assetto Corsa's race_out.json; pace-target = Apex's simulated field (session not launched in AC, or a solo timed stage) */
  source: 'ac-result' | 'pace-target'
  /** a time trial (practice, qualifying, timed stage): ranked on best time, every run listed */
  timed: boolean
  rows: StandingRow[]
  /** every timed lap / run of the session, fastest first (player and AI) */
  runs: TimedRun[]
  note: string
}

const r3 = (v: number) => Math.round(v * 1000) / 1000
export const isTimedKind = (k: SessionKind) => k !== 'race'
export const standingsKey = (kind: SessionKind, stageIndex?: number) => (kind === 'stage' ? `stage:${stageIndex ?? 0}` : kind)

/**
 * Cars with no valid lap in race_out.json (typical when you leave practice or qualifying early, or AC
 * never wrote the AI laps) get a deterministic pace-target time so the sheet is a full field, not "you, P1".
 * Recorded AC times are kept.
 */
export function withSimulatedAi(p: ParsedResult, season: Season, round: Round, ref: number, kind: 'practice' | 'qualifying'): ParsedResult {
  const rv = rivalTimes(season, round, ref, 1)
  const factor = kind === 'practice' ? 1.004 : 1
  const used = new Set<string>()
  const drivers = p.drivers.map((d) => {
    if (d.index === 0 || (d.bestSec != null && d.bestSec > 0)) return d
    const hit = rv.find((r) => r.name === d.name && !used.has(r.id)) ?? rv.find((r) => !used.has(r.id))
    if (!hit) return d
    used.add(hit.id)
    return { ...d, bestSec: r3(hit.quali * factor), lapsDone: Math.max(d.lapsDone ?? 0, 1) }
  })
  // A quit often writes only the player car. Add the rest of the field so one lap cannot be P1.
  let nextIndex = drivers.reduce((m, d) => Math.max(m, d.index), -1)
  const names = new Set(drivers.map((d) => d.name))
  for (const hit of rv) {
    if (used.has(hit.id) || names.has(hit.name)) continue
    nextIndex += 1
    drivers.push({ index: nextIndex, name: hit.name, car: '', bestSec: r3(hit.quali * factor), position: null, lapsDone: 1, totalSec: null })
    names.add(hit.name)
  }
  return { ...p, drivers, field: Math.max(p.field, drivers.length) }
}

/**
 * race_out.json often stores the finishing order and an empty laps array. Classified AI
 * (named in raceResult) get a pace-target race total for the laps the player completed.
 * Cars AC left out of raceResult stay without a time (DNF / not classified). The order
 * is not changed. The player shared-memory page has no other-car lap times, so a real
 * AI lap is kept when race_out actually wrote one and is never replaced by an estimate.
 */
export function estimateEmptyRaceTimes(p: ParsedResult, season: Season, round: Round, ref: number, playerLaps: number): ParsedResult {
  const laps = Math.max(1, playerLaps)
  const need = p.drivers.some((d) => d.index !== 0 && d.classified !== false && !((d.totalSec ?? 0) > 0) && !((d.bestSec ?? 0) > 0))
  if (!need) return p
  const rv = rivalTimes(season, round, ref, laps)
  const used = new Set<string>()
  const drivers = p.drivers.map((d) => {
    if (d.index === 0 || (d.totalSec ?? 0) > 0 || (d.bestSec ?? 0) > 0) return d
    if (d.classified === false) return { ...d, lapsDone: 0, totalSec: null, estimated: false }
    const hit = rv.find((r) => r.name === d.name && !used.has(r.id)) ?? rv.find((r) => !used.has(r.id))
    if (!hit) return d
    used.add(hit.id)
    // A car that already has a lap count (lapped, or a partial file) keeps it.
    // An empty race_out leaves lapsDone at 0, so a classified car uses the laps the player completed.
    const done = (d.lapsDone ?? 0) > 0 ? d.lapsDone! : laps
    const total = r3(hit.race * (done / laps))
    return { ...d, totalSec: total, bestSec: r3(total / done), lapsDone: done, estimated: true }
  })
  return { ...p, drivers }
}

/** Standings from AC's result file: all cars, AI included. Race = AC's finishing order and total time; otherwise ranked on best lap. */
export function standingsFromAc(p: ParsedResult, o: { key: string; kind: SessionKind; label: string; rivals?: { id: string; name: string }[]; at?: string }): SessionStandings {
  const at = o.at ?? new Date().toISOString()
  const race = o.kind === 'race' && p.order.length > 0
  const rid = (name: string) => o.rivals?.find((r) => r.name === name)?.id
  let rows: StandingRow[]
  if (race) {
    const leadTotal = p.drivers.find((d) => d.position === 1)?.totalSec ?? null
    const leadLaps = p.drivers.find((d) => d.position === 1)?.lapsDone ?? 0
    rows = p.order.map((x) => {
      const d = p.drivers.find((y) => y.name === x.name && y.car === x.car) ?? p.drivers.find((y) => y.name === x.name)
      const laps = d?.lapsDone ?? 0
      const total = d?.totalSec ?? null
      const gap = x.position === 1 ? 0 : total != null && leadTotal != null && laps >= leadLaps ? r3(total - leadTotal) : null
      return { position: x.position, name: x.name, car: x.car || d?.car, me: d?.index === 0, rivalId: rid(x.name), best: d?.bestSec ?? null, total, laps, gap, status: laps ? 'ok' as const : 'no-time' as const, ...(d?.estimated ? { estimated: true } : {}) }
    })
  } else {
    const ranked = rankByBest(p)
    const lead = ranked[0]?.bestSec ?? null
    rows = ranked.map((x) => {
      const d = p.drivers.find((y) => y.index === x.index)!
      return { position: x.position, name: x.name, car: d.car, me: x.index === 0, rivalId: rid(x.name), best: x.bestSec, total: d.totalSec ?? null, laps: d.lapsDone ?? 0, gap: x.bestSec != null && lead != null ? r3(x.bestSec - lead) : null, status: x.bestSec != null ? 'ok' as const : 'no-time' as const }
    })
  }
  const carOf = (i: number) => p.drivers.find((d) => d.index === i)?.car
  const runs: TimedRun[] = (p.allLaps ?? p.playerLaps.map((l) => ({ car: 0, name: p.drivers[0]?.name ?? 'You', lap: l.n, timeSec: l.timeSec, cuts: l.cuts, valid: l.valid, sectors: l.sectors })))
    .map((l) => ({ name: l.name, car: carOf(l.car), me: l.car === 0, lap: l.lap, time: r3(l.timeSec), valid: l.valid, ...(l.sectors ? { sectors: l.sectors } : {}) }))
    .sort((a, b) => Number(b.valid) - Number(a.valid) || a.time - b.time)
  const ai = rows.filter((r) => !r.me).length
  const estimated = rows.some((r) => r.estimated)
  return { key: o.key, kind: o.kind, label: o.label, at, source: 'ac-result', timed: isTimedKind(o.kind), rows, runs, note: `From Assetto Corsa's race_out.json: ${rows.length} car${rows.length === 1 ? '' : 's'}${ai ? ` (${ai} AI)` : ''}, ${runs.length} timed lap${runs.length === 1 ? '' : 's'}.${estimated ? ' AI totals are estimated from pace targets because the result file had no laps; the finishing order is still raceResult.' : ''}` }
}

/** Rival times for one timed stage: the round's pace-target field with a per-stage spread (deterministic). */
export function stageRivalTimes(season: Season, round: Round, ref: number, stageIndex: number) {
  return rivalTimes(season, round, ref, 1).map((r) => {
    const x = rng(`${season.id}-${round.id}-ss${stageIndex}-${r.id}`)
    return { ...r, time: r.quali * (1 + (x() - 0.5) * 0.012) * (1 + (x() < 0.08 ? 0.03 : 0)) }
  })
}

/** Standings against Apex's simulated pace-target field (manual / telemetry-only sessions and solo timed stages). */
export function standingsFromPaceTargets(season: Season, round: Round, ref: number, mine: SessionResult, o: { key: string; kind: SessionKind; label: string; stageIndex?: number; raceLaps?: number; playerName?: string; at?: string }): SessionStandings {
  const at = o.at ?? new Date().toISOString()
  const name = o.playerName ?? 'You'
  const counted = mine.laps.filter((l) => l.timing !== 'unreliable')
  const valid = counted.filter((l) => l.valid)
  const myBest = valid.length ? Math.min(...valid.map((l) => l.time)) : null
  const runs: TimedRun[] = counted.map((l) => ({ name, me: true, lap: l.n, time: r3(l.time), valid: l.valid, ...(l.sectors ? { sectors: l.sectors } : {}) }))
  let rows: { name: string; me: boolean; rivalId?: string; best: number | null; total: number | null; laps: number; key: number }[]
  if (o.kind === 'race') {
    const laps = o.raceLaps ?? counted.length
    const rv = rivalTimes(season, round, ref, laps)
    const myTotal = counted.length >= laps ? counted.slice(0, laps).reduce((a, l) => a + l.time + (l.valid ? 0 : 5), 0) : null
    rows = [...rv.map((r) => ({ name: r.name, me: false, rivalId: r.id, best: null, total: r3(r.race), laps, key: r.race })), { name, me: true, best: myBest, total: myTotal != null ? r3(myTotal) : null, laps: counted.length, key: myTotal ?? Infinity }]
  } else if (o.kind === 'stage') {
    const rv = stageRivalTimes(season, round, ref, o.stageIndex ?? 0)
    rows = [...rv.map((r) => ({ name: r.name, me: false, rivalId: r.id, best: r3(r.time), total: r3(r.time), laps: 1, key: r.time })), { name, me: true, best: myBest, total: myBest, laps: counted.length, key: myBest ?? Infinity }]
    for (const r of rv) runs.push({ name: r.name, me: false, lap: 1, time: r3(r.time), valid: true })
  } else {
    // practice / qualifying: each rival's single best lap from the pace-target field (practice runs a touch slower)
    const rv = rivalTimes(season, round, ref, 1)
    const f = o.kind === 'practice' ? 1.004 : 1
    rows = [...rv.map((r) => ({ name: r.name, me: false, rivalId: r.id, best: r3(r.quali * f), total: null, laps: 0, key: r.quali * f })), { name, me: true, best: myBest, total: null, laps: counted.length, key: myBest ?? Infinity }]
    for (const r of rv) runs.push({ name: r.name, me: false, lap: 1, time: r3(r.quali * f), valid: true })
  }
  rows.sort((a, b) => a.key - b.key)
  const lead = rows[0]?.key
  const out: StandingRow[] = rows.map((r, i) => ({ position: i + 1, name: r.name, me: r.me, rivalId: r.rivalId, best: r.best, total: r.total, laps: r.laps, gap: Number.isFinite(r.key) && Number.isFinite(lead) ? r3(r.key - lead) : null, status: Number.isFinite(r.key) ? 'ok' : 'no-time' }))
  runs.sort((a, b) => Number(b.valid) - Number(a.valid) || a.time - b.time)
  return { key: o.key, kind: o.kind, label: o.label, at, source: 'pace-target', timed: isTimedKind(o.kind), rows: out, runs, note: `Vs Apex's pace-target field (${out.length - 1} rivals, ${o.kind === 'stage' ? 'solo timed stage: rival times are the simulated stage benchmark' : 'session not classified by AC'}); reference lap ${ref.toFixed(3)} s. Stage factor ${STAGE_RIVAL_PACE[round.stage ?? 'street']}.` }
}

/** Keep one standings entry per session key on the round (latest replaces). */
export function withStandings(round: Round, s: SessionStandings): Round {
  return { ...round, standings: [...(round.standings ?? []).filter((x) => x.key !== s.key), s] }
}
/** The most recent completed session's standings on a round. */
export const lastStandings = (round: Pick<Round, 'standings'>): SessionStandings | null => (round.standings?.length ? [...round.standings].sort((a, b) => a.at.localeCompare(b.at))[round.standings.length - 1] : null)
