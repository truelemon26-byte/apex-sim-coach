// v1.4.4 dynamic content: rescans of the AC/CM install (start-up, opening Career, "Rescan content", folder
// watch) are diffed against what the career last saw. New cars show in the dealer; new tracks join the
// calendar pool. Liam's rule: once a season's schedule and venues are decided that season is LOCKED — a track
// installed later rolls over into the pool for the NEXT season. The one exception: a future locked round whose
// track (or the season's car) was uninstalled is swapped — only that round — for a suitable installed track.
import { SERIES, TRACK_TYPE_LABEL, type SeriesId } from './catalog'
import type { CareerState, Round, Season } from './engine'
import { rng } from './engine'
import type { PoolTrack } from './tracks'
import { SERIES_GROUP, circuitVerdict, seriesTypeFits, suitableForSeries } from './suitability'
import { isCompleteCircuit } from './completeCircuit'
import { inRegion } from './regions'
import { isNorthTynesideTrack, isParisRaceRoute, isRetiredTrack } from '../tracklib/retired'
import { activeCup } from './cup'

export interface ContentSnapshot { cars: string[]; tracks: string[]; at: string }
export interface ContentDiff { newCars: string[]; newTracks: string[]; removedCars: string[]; removedTracks: string[] }
export interface ContentNotice {
  at: string
  newCars: { id: string; name: string }[]
  newTracks: { key: string; name: string; fromSeason: number; line: string; circuit: boolean }[]
  swaps: { seasonNo: number; round: number; from: string; to: string | null; reason: string }[]
  removed: string[]
  /** the running season's car is no longer installed (rounds can't launch until it's back) */
  carMissing?: string | null
  seen: boolean
}

export function diffContent(prev: ContentSnapshot | undefined, cars: string[], tracks: string[]): ContentDiff {
  if (!prev) return { newCars: [], newTracks: [], removedCars: [], removedTracks: [] } // first scan: baseline, nothing is "new"
  const pc = new Set(prev.cars), pt = new Set(prev.tracks), nc = new Set(cars), nt = new Set(tracks)
  return { newCars: cars.filter((c) => !pc.has(c)), newTracks: tracks.filter((t) => !pt.has(t)), removedCars: prev.cars.filter((c) => !nc.has(c)), removedTracks: prev.tracks.filter((t) => !nt.has(t)) }
}

/** A season is locked once its calendar exists (rounds + venues decided at newSeason). */
export const seasonLocked = (s: Season | undefined) => !!s && s.rounds.length > 0
export const activeSeason = (st: CareerState) => st.seasons.find((s) => !s.done)
/** The first season a track installed now can appear in: the next one if a season is scheduled/running, else the next to be built. */
export function poolSeasonFor(st: CareerState): number {
  const cur = st.seasons.length ? st.seasons[st.seasons.length - 1].number : 0
  return cur + 1
}

export function rolloverLine(st: CareerState, t: PoolTrack): string {
  const from = poolSeasonFor(st)
  const v = circuitVerdict(t)
  const live = activeSeason(st)
  const lock = live ? ` (Season ${live.number}’s calendar is already locked)` : ''
  const cls = v.circuit || v.kart ? '' : ' Not for circuit-only classes (GT, F1–F3, juniors, karts, Le Mans).'
  return `${t.name} joins the calendar pool from Season ${from}${lock}.${cls}`
}

/**
 * Swap only the future rounds of the running season whose track is no longer installed, or doesn't suit the
 * class (e.g. an old calendar that put a GT3 on a road course), for a suitable installed track. Everything else
 * stays exactly as scheduled.
 */
export function repairLockedRounds(st: CareerState, o: { installedTrackKeys: Set<string>; pool: PoolTrack[]; now?: Date; scannedSims?: Set<string> }): { state: CareerState; swaps: ContentNotice['swaps'] } {
  const season = activeSeason(st)
  if (!season) return { state: st, swaps: [] }
  const ser = SERIES.find((s) => s.id === season.series)!
  const swaps: ContentNotice['swaps'] = []
  const used = new Set(season.rounds.map((r) => r.track.key))
  const scanned = (sim: string) => !o.scannedSims || o.scannedSims.has(sim)
  const regionOk = (t: PoolTrack) => inRegion(t, season.region) || (season.region === 'british' && isParisRaceRoute(t))
  const cands = (r: Round) => o.pool.filter((t) => t.sim === r.track.sim && o.installedTrackKeys.has(t.key) && seriesTypeFits(t, ser) && suitableForSeries(t, season.series).ok && regionOk(t))
    .sort((a, b) => Number(used.has(a.key)) - Number(used.has(b.key)) || a.key.localeCompare(b.key))
  const rounds = season.rounds.map((r) => {
    if (r.status === 'done') return r
    if (r.status !== 'upcoming' && r.status !== 'entered') return r
    const missing = scanned(r.track.sim) && !o.installedTrackKeys.has(r.track.key)
    // v1.5: judge the track as the latest scan sees it (corrected length, AI line), not the copy saved in the round
    const cur = o.pool.find((t) => t.key === r.track.key) ?? r.track
    const verdict = suitableForSeries(cur, season.series)
    const pulled = isRetiredTrack(r.track) || isNorthTynesideTrack(r.track) || isRetiredTrack(cur) || isNorthTynesideTrack(cur)
    const unsuitable = !verdict.ok || pulled
    // v1.5.44: a race on a layout that is not a complete circuit (point-to-point, hillclimb, tourist, open map) always moves, even once entered
    const notCircuit = SERIES_GROUP[season.series] !== 'rally' && !isCompleteCircuit(cur).complete
    // A round already entered is only moved when the venue is retired, broken, gone or not a complete circuit — not for a soft suitability miss.
    if (r.status === 'entered' ? !(pulled || missing || notCircuit) : !missing && !unsuitable) return r
    const reason = pulled ? `${r.track.name} is no longer used for racing.` : missing ? `${r.track.name} is no longer installed.` : verdict.reason
    const list = cands(r).filter((t) => t.key !== r.track.key)
    const pickR = rng(`swap-${season.id}-${r.id}`)
    const paris = pulled ? list.filter((t) => isParisRaceRoute(t) && !used.has(t.key)) : []
    const unused = list.filter((t) => !used.has(t.key))
    const choose = paris.length ? paris : unused.length ? unused : list
    const to = choose.length ? choose[Math.floor(pickR() * Math.min(choose.length, paris.length ? choose.length : 3))] : null
    swaps.push({ seasonNo: season.number, round: r.index, from: r.track.name, to: to?.name ?? null, reason })
    if (!to) return r
    used.add(to.key)
    return { ...r, track: to, fallback: !ser.trackTypes.includes(to.type), swappedFrom: { name: r.track.name, reason, at: (o.now ?? new Date()).toISOString() }, practice: undefined, qualifying: undefined, race: undefined, stages: undefined, reference: undefined }
  })
  const cup = activeCup(st)
  let nextCup = st.cup
  if (cup && cup.seasonId === season.id) {
    const cupRounds = cup.rounds.map((r) => {
      if (r.status === 'done') return r
      if (r.status !== 'upcoming' && r.status !== 'entered') return r
      const pulled = isRetiredTrack(r.track) || isNorthTynesideTrack(r.track)
      const verdict = suitableForSeries(o.pool.find((t) => t.key === r.track.key) ?? r.track, cup.series)
      if (!pulled && verdict.ok && o.installedTrackKeys.has(r.track.key)) return r
      const list = cands(r).filter((t) => t.key !== r.track.key)
      const paris = list.filter((t) => isParisRaceRoute(t) && !used.has(t.key))
      const unused = list.filter((t) => !used.has(t.key))
      const choose = paris.length ? paris : unused.length ? unused : list
      const to = choose[0]
      const reason = `${r.track.name} is no longer used for racing.`
      swaps.push({ seasonNo: season.number, round: r.index, from: r.track.name, to: to?.name ?? null, reason })
      if (!to) return r
      used.add(to.key)
      return { ...r, track: to, fallback: !ser.trackTypes.includes(to.type), swappedFrom: { name: r.track.name, reason, at: (o.now ?? new Date()).toISOString() }, practice: undefined, qualifying: undefined, race: undefined, stages: undefined, reference: undefined }
    })
    nextCup = { ...st.cup!, seasons: st.cup!.seasons.map((c) => (c.id === cup.id ? { ...c, rounds: cupRounds } : c)) }
  }
  if (!swaps.length) return { state: st, swaps }
  return { state: { ...st, cup: nextCup, seasons: st.seasons.map((s) => (s.id === season.id ? { ...s, rounds } : s)) }, swaps }
}

/** One rescan → updated snapshot, swaps applied, and a notice when anything changed. */
export function applyContentScan(st: CareerState, o: { cars: { id: string; name: string }[]; tracks: PoolTrack[]; installedTrackKeys: Set<string>; pool: PoolTrack[]; now?: Date; scannedSims?: Set<string>; seasonCarMissing?: string | null }): { state: CareerState; notice: ContentNotice | null } {
  const at = (o.now ?? new Date()).toISOString()
  const d = diffContent(st.contentSeen, o.cars.map((c) => c.id), o.tracks.map((t) => t.key))
  const rep = st.started ? repairLockedRounds(st, { installedTrackKeys: o.installedTrackKeys, pool: o.pool, now: o.now, scannedSims: o.scannedSims }) : { state: st, swaps: [] }
  let next: CareerState = { ...rep.state, contentSeen: { cars: o.cars.map((c) => c.id).sort(), tracks: o.tracks.map((t) => t.key).sort(), at } }
  const carMissing = o.seasonCarMissing && st.contentNotice?.carMissing !== o.seasonCarMissing ? o.seasonCarMissing : null
  if (!d.newCars.length && !d.newTracks.length && !rep.swaps.length && !d.removedTracks.length && !carMissing) return { state: next, notice: null }
  const notice: ContentNotice = {
    at, seen: false,
    newCars: d.newCars.map((id) => ({ id, name: o.cars.find((c) => c.id === id)?.name ?? id })),
    newTracks: d.newTracks.map((key) => { const t = o.tracks.find((x) => x.key === key)!; return { key, name: t.name, fromSeason: poolSeasonFor(next), line: rolloverLine(next, t), circuit: circuitVerdict(t).circuit } }),
    swaps: rep.swaps,
    removed: d.removedTracks,
    carMissing
  }
  next = { ...next, contentNotice: notice }
  return { state: next, notice }
}

export const trackTypeLabel = (t: PoolTrack) => TRACK_TYPE_LABEL[t.type]
export type { SeriesId }
