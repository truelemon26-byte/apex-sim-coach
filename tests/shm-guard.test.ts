import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { matchLive, resolveTrack, type TrackEntry } from '../src/shared/tracklib/library'
import { parseAccStatic } from '../src/main/telemetry/decoders/acc'

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx|js|mjs|cjs)$/.test(n) ? [p] : [] })
}

describe('shared memory reads must not use koffi.view', () => {
  it('no koffi.view / k.view in the main process (Electron forbids external ArrayBuffers)', () => {
    const hits: string[] = []
    for (const f of walk(join(__dirname, '..', 'src', 'main'))) {
      const src = readFileSync(f, 'utf8')
      src.split('\n').forEach((line, i) => {
        if (/^\s*(\/\/|\*)/.test(line)) return // comments may mention it
        if (/\b(koffi|k)\s*\.\s*view\s*\(/.test(line)) hits.push(`${f}:${i + 1}`)
      })
    }
    expect(hits).toEqual([])
  })
  it('shm.ts copies with RtlMoveMemory and honours offset', () => {
    const src = readFileSync(join(__dirname, '..', 'src', 'main', 'telemetry', 'shm.ts'), 'utf8')
    expect(src).toContain('RtlMoveMemory')
    expect(src).toMatch(/k\.address\(this\.view\)[^\n]*BigInt\(offset\)/)
  })
})

describe('AC mod track ids', () => {
  const lib: TrackEntry[] = [
    { key: 'ac:s2s_howdon_road_north_3d406fd3', sim: 'ac', name: 'Howdon Road North', folder: 's2s_howdon_road_north_3d406fd3', source: 'mod', isMod: true, aliases: ['s2s_howdon_road_north_3d406fd3'] },
    { key: 'ac:ks_brands_hatch:indy', sim: 'ac', name: 'Brands Hatch', layout: 'indy', folder: 'ks_brands_hatch', source: 'scanned', aliases: [] },
    { key: 'ac:ks_brands_hatch:gp', sim: 'ac', name: 'Brands Hatch', layout: 'gp', folder: 'ks_brands_hatch', source: 'scanned', aliases: [] }
  ]
  it('maps the live AC static track (= content/tracks folder) to the scanned mod entry', () => {
    const m = matchLive(lib, { sim: 'ac', track: 's2s_howdon_road_north_3d406fd3' })
    expect(m?.entry.key).toBe('ac:s2s_howdon_road_north_3d406fd3')
    expect(resolveTrack(lib, { sim: 'ac', track: 's2s_howdon_road_north_3d406fd3' }).created).toBe(false)
  })
  it('uses trackConfiguration as the layout when present', () => {
    const m = matchLive(lib, { sim: 'ac', track: 'ks_brands_hatch - indy' })
    expect(m?.entry.key).toBe('ac:ks_brands_hatch:indy')
  })
  it('unknown tracks still auto-create', () => {
    expect(resolveTrack(lib, { sim: 'ac', track: 'some_unknown_mod_1234' }).created).toBe(true)
  })
  it('reads trackConfiguration from the AC/ACC static page', () => {
    const b = Buffer.alloc(820)
    b.write('acpmf_static'.slice(0, 0))
    b.write('s2s_howdon_road_north_3d406fd3', 134, 'utf16le')
    b.write('north', 524, 'utf16le')
    const s = parseAccStatic(b)
    expect(s.track).toBe('s2s_howdon_road_north_3d406fd3')
    expect(s.trackConfig).toBe('north')
  })
})
