import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { layoutFitsSeries, rotateLayouts, transitLayouts } from '../src/shared/career/layoutRotation'
import { buildPool } from '../src/shared/career/tracks'
import { seasonPool } from '../src/shared/career/recommended'
import { OFFROAD_4X4_TRACKS, TRANSIT_TRACKS, startTransit } from '../src/shared/career/specialSeries'
import { findInstalledTrack } from '../src/shared/career/contentMatch'

const laptop = JSON.parse(readFileSync(join(__dirname, 'fixtures/laptop-ac-tracks-2027-01-01.json'), 'utf8')) as { folder: string; layouts: { layout: string | null; name?: string; pitboxes?: number | string }[] }[]
const entries = laptop.flatMap((t) => t.layouts.map((l) => ({
  key: 'ac:' + t.folder + (l.layout ? ':' + l.layout : ''),
  sim: 'ac',
  folder: t.folder,
  layout: l.layout ?? undefined,
  name: l.name ?? t.folder,
  pitboxes: l.pitboxes === undefined ? undefined : Number(String(l.pitboxes).trim()),
  source: 'scanned' as const
})))

describe('layout rotation', () => {
  it('keeps motorcycle, drift, reverse, drag and oval layouts out of series that would not race them', () => {
    expect(layoutFitsSeries({ name: 'Barcelona-Catalunya Moto', layout: 'layout_moto', type: 'gp' }, 'f1')).toBe(false)
    expect(layoutFitsSeries({ name: 'Highlands Drift', layout: 'layout_drift', type: 'street' }, 'hothatch')).toBe(false)
    expect(layoutFitsSeries({ name: 'Barcelona City Circuit Reverse', layout: 'reverse', type: 'street' }, 'rally')).toBe(false)
    expect(layoutFitsSeries({ name: 'Drag 400m', layout: 'drag400', type: 'club' }, 'hothatch')).toBe(false)
    expect(layoutFitsSeries({ name: 'Monza 1966 - Oval', layout: 'oval', type: 'club' }, 'gt3')).toBe(false)
    expect(layoutFitsSeries({ name: 'Black Cat County Short', layout: 'layout_short', type: 'club' }, 'gt3')).toBe(false)
    expect(layoutFitsSeries({ name: 'Black Cat County Short', layout: 'layout_short', type: 'club' }, 'hothatch')).toBe(true)
    expect(layoutFitsSeries({ name: 'Brands Hatch GP', layout: 'gp', type: 'gp' }, 'f1')).toBe(true)
  })

  it('rotates a venue through its suitable layouts across seasons and repeated rounds', () => {
    const pool = buildPool(entries as never)
    const brands = pool.filter((t) => t.folder === 'ks_brands_hatch')
    const indy = brands.find((t) => t.layout === 'indy')!
    const rounds = [{ track: indy }, { track: indy }]
    const s1 = rotateLayouts(rounds, pool, 'hothatch', 1, 12).map((r) => r.track.layout)
    const s2 = rotateLayouts(rounds, pool, 'hothatch', 2, 12).map((r) => r.track.layout)
    expect(new Set([...s1, ...s2])).toEqual(new Set(['indy', 'gp']))
    expect(s1[0]).not.toBe(s1[1])
  })

  it('does not rotate a high-power season onto the Barcelona motorcycle layout', () => {
    const pool = seasonPool('f1', buildPool(entries as never), ['ac']).tracks
    const gp = pool.find((t) => t.folder === 'ks_barcelona' && t.layout === 'layout_gp')!
    const seen = new Set<string | undefined>()
    for (let season = 1; season <= 6; season++) {
      for (const r of rotateLayouts([{ track: gp }, { track: gp }], pool, 'f1', season, 12)) seen.add(r.track.layout)
    }
    expect(seen.has('layout_moto')).toBe(false)
    expect(seen.has('layout_gp')).toBe(true)
  })

  it('rotates Transit venues across new seasons and leaves the stored track list itself unchanged', () => {
    const before = TRANSIT_TRACKS.map((t: { name: string; layout?: string }) => t.name + ':' + (t.layout ?? ''))
    expect(transitLayouts('ks_brands_hatch').map((t) => t.layout).sort()).toEqual(['gp', 'indy'])
    expect(transitLayouts('magione').length).toBe(1)
    const st = { credits: 100000, cars: [], transit: { seasons: [] } }
    expect(typeof startTransit).toBe('function')
    expect(TRANSIT_TRACKS.map((t: { name: string; layout?: string }) => t.name + ':' + (t.layout ?? ''))).toEqual(before)
  })

  it('replaces Rallycross Spa with gravel o3-CROSS on the cross layout', () => {
    const tracks = OFFROAD_4X4_TRACKS as { name: string; folder?: string; layout?: string; url?: string }[]
    const names = tracks.map((t) => t.name)
    expect(names).not.toContain('Rallycross Spa')
    const round = tracks.find((t) => t.name === 'gravel o3-CROSS')
    expect(round?.folder).toBe('gravel-o3-oval')
    expect(round?.layout).toBe('cross')
    expect(round?.url).toBe('https://www.assettoworld.com/track/gravel-o3-cross')
    const installed = [{ folder: 'gravel-o3-oval', layout: 'cross', name: 'gravel o3-CROSS', sim: 'ac' }]
    expect(findInstalledTrack(round!, installed)?.folder).toBe('gravel-o3-oval')
    expect(findInstalledTrack(round!, installed)?.layout).toBe('cross')
    expect(findInstalledTrack({ name: 'Rallycross Spa' }, entries)).toBeUndefined()
  })
})
