// Redhall, Beehive Blast and Flookburgh leave the app entirely. North Tyneside leaves race calendars.
// The six Paris layouts already in the Horizon Life catalogue fill British rounds that lose those roads.
import { describe, expect, it } from 'vitest'
import laptop from './fixtures/laptop-ac-tracks.json'
import pack from './fixtures/horizon-life-free-roam-maps.json'
import { parseTrackLength } from '../src/shared/tracklib/length'
import { trackKey, type TrackEntry } from '../src/shared/tracklib/library'
import { isNorthTynesideTrack, isParisRaceRoute, isRetiredTrack, PARIS_RACE_FOLDER, PARIS_RACE_LAYOUTS } from '../src/shared/tracklib/retired'
import { purgeBadEntries } from '../src/shared/tracklib/validate'
import {
  SERIES, buildPool, buyCar, isCompleteCircuit, buyGarage, careerCarById, emptyCareer, newSeason, poolForSeries, repairLockedRounds, startCareer, type SeriesId
} from '../src/shared/career'

const laptopEntries: TrackEntry[] = laptop.tracks.map((t) => {
  const len = parseTrackLength(t.length)
  return {
    key: trackKey('ac', t.folder, t.layout ?? undefined), sim: 'ac', name: t.name, folder: t.folder, layout: t.layout ?? undefined, source: 'mod', isMod: true,
    lengthM: len.m, country: t.country ?? undefined, tags: t.tags ?? undefined, description: t.description ?? undefined, aiLine: 'ai/fast_lane.ai', aliases: []
  } as TrackEntry
})
const parisMap = pack.maps.find((m) => m.folder === PARIS_RACE_FOLDER)!
const parisEntries: TrackEntry[] = parisMap.layouts.map((l) => ({
  key: trackKey('ac', PARIS_RACE_FOLDER, l.layout ?? undefined), sim: 'ac', name: l.ui_track.name, folder: PARIS_RACE_FOLDER, layout: l.layout ?? undefined,
  source: 'mod', isMod: true, country: l.ui_track.country, tags: l.ui_track.tags, description: l.ui_track.description, aliases: []
}) as TrackEntry)

const banned = (t: { folder?: string; name?: string; key?: string; layout?: string | null }) => isRetiredTrack(t) || isNorthTynesideTrack(t)

describe('catalogue ids (not invented)', () => {
  it('finds Redhall, Beehive Blast, Flookburgh and Ipswich (cdcbebf), and only those, as retired', () => {
    const hit = laptop.tracks.filter((t) => isRetiredTrack({ folder: t.folder, name: t.name, layout: t.layout }))
    expect(hit.map((t) => t.folder).sort()).toEqual(['dm_beehive_blast_f0122a81', 'ipswich', 'redhall_2', 'redhall_2_fixed', 's2s_flookburgh_to_f21a00ca'])
    expect(purgeBadEntries(laptopEntries).removed.map((e) => e.folder).sort()).toEqual(['dm_beehive_blast_f0122a81', 'ipswich', 'redhall_2', 'redhall_2_fixed', 's2s_flookburgh_to_f21a00ca'])
  })
  it('finds two North Tyneside roads, kept in the library but not in a race pool', () => {
    const hit = laptop.tracks.filter((t) => isNorthTynesideTrack({ folder: t.folder, name: t.name, layout: t.layout }))
    expect(hit.map((t) => [t.folder, t.name])).toEqual([
      ['s2s_a19_north_tyneside_a98e20e1', 'A19, North Tyneside'],
      ['s2s_howdon_road_north_3d406fd3', 'Howdon Road, North Tyneside']
    ])
    expect(purgeBadEntries(laptopEntries).entries.some((e) => isNorthTynesideTrack(e))).toBe(true)
  })
  it('the Paris map has exactly six layouts', () => {
    expect(parisMap.layouts.map((l) => l.layout).sort()).toEqual([...PARIS_RACE_LAYOUTS].sort())
    expect(parisEntries.every(isParisRaceRoute)).toBe(true)
  })
})

describe('British calendars before and after', () => {
  const seriesOf = (id: SeriesId) => SERIES.find((s) => s.id === id)!
  const after = buildPool([...laptopEntries, ...parisEntries])
  const cases: SeriesId[] = ['hothatch', 'vwclub', 'touring', 'rally']
  it.each(cases)('%s drops the removed roads; v1.5.44: only rally (timed stages) uses the six Paris highway layouts', (id) => {
    const tracks = poolForSeries(seriesOf(id), after, ['ac'], 'british').tracks
    expect(tracks.some((t) => banned(t)), tracks.filter((t) => banned(t)).map((t) => t.name).join()).toBe(false)
    expect(tracks.filter(isParisRaceRoute).map((t) => t.layout).sort()).toEqual(id === 'rally' ? [...PARIS_RACE_LAYOUTS].sort() : [])
  })
  it('an in-progress hot-hatch round at Redhall moves to a complete circuit (v1.5.44: not a Paris highway layout) and keeps its date', () => {
    let st = buyGarage({ ...startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), credits: 10_000_000, licences: ['club', 'national', 'international'] as never }, 'workshop')
    const car = careerCarById('hh-abarth500')!
    st = buyCar(st, car)
    const tracks = poolForSeries(seriesOf('hothatch'), after, ['ac'], 'british').tracks
    st = newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-02-01', seed: 'retired', region: 'british' })
    const season = st.seasons[0]
    const date = season.rounds[0].date
    season.rounds[0] = { ...season.rounds[0], track: { ...season.rounds[0].track, key: 'ac:redhall_2', folder: 'redhall_2', name: 'redhall 2' } }
    const keys = new Set(tracks.map((t) => t.key))
    const rep = repairLockedRounds(st, { installedTrackKeys: keys, pool: tracks, now: new Date('2027-02-02') })
    expect(rep.swaps[0]).toMatchObject({ from: 'redhall 2', round: 1 })
    expect(rep.swaps[0].to).not.toMatch(/Paris/)
    expect(rep.state.seasons[0].rounds[0].date).toBe(date)
    expect(rep.state.seasons[0].rounds).toHaveLength(season.rounds.length)
    expect(isParisRaceRoute(rep.state.seasons[0].rounds[0].track)).toBe(false)
    expect(isCompleteCircuit(rep.state.seasons[0].rounds[0].track).complete).toBe(true)
    expect(season.rounds.map((r) => r.track.name)).not.toEqual(rep.state.seasons[0].rounds.map((r) => r.track.name))
  })
})
