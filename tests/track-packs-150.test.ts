// v1.5 track-pack installer: archive listing parsers, track detection (wrapped content/tracks/<id>/ and top-level
// <id>/), status (new / identical / differs), hold-backs, and a real install round-trip with the bundled 7-Zip.
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, chmodSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { path7za } from '7zip-bin'
import {
  compareTrack, detectTracks, extractorOrder, fileAction, heldReason, layoutHasAi, normPath, parse7zSlt, parseTarTv, parseUnrarLt, rawPrefix, unsafePath, type ArchiveFile
} from '../src/shared/tracklib/packs'
import { findArchives, installPacks, scanPacks, type Extractors } from '../src/main/tracks/packInstaller'

const f = (path: string, size = 10, crc?: string): ArchiveFile => ({ path, size, crc, raw: path })

describe('listing parsers', () => {
  it('reads 7-Zip -slt blocks (skipping the archive header and folders)', () => {
    const text = 'Path = a.zip\nType = zip\nPhysical Size = 685\n\nPath = moor\\ui\\ui_track.json\nFolder = -\nSize = 33\nPacked Size = 33\nAttributes = _ 0rw-------\nCRC = 3dc57117\n\nPath = moor\\ui\nFolder = +\nSize = 0\nAttributes = D_\n\n'
    const r = parse7zSlt(text)
    expect(r).toEqual([{ path: 'moor/ui/ui_track.json', raw: 'moor\\ui\\ui_track.json', size: 33, crc: '3DC57117', dir: false }, { path: 'moor/ui', raw: 'moor\\ui', size: 0, crc: undefined, dir: true }])
  })
  it('reads UnRAR lt (technical) output', () => {
    const text = '\nUNRAR 7.01 freeware\n\nArchive: asw-london-circuit.rar\nDetails: RAR 5\n\n        Name: london_curcit\\100\\ui_track.json\n        Type: File\n        Size: 812\n Packed size: 400\n       CRC32: 1A2B3C4D\n\n        Name: london_curcit\\100\\ai\n        Type: Directory\n'
    expect(parseUnrarLt(text)).toEqual([{ path: 'london_curcit/100/ui_track.json', raw: 'london_curcit\\100\\ui_track.json', size: 812, crc: '1A2B3C4D', dir: false }, { path: 'london_curcit/100/ai', raw: 'london_curcit\\100\\ai', size: 0, dir: true }])
  })
  it('reads bsdtar / tar.exe -tv output, names with spaces included', () => {
    const text = '-rw-r--r--  0 0      0         100 Dec 11 16:54 content/tracks/s2s_x/s2s x.kn5\ndrwx------  0 0      0           0 Dec 11  2025 content/tracks/s2s_x/ui/\n'
    expect(parseTarTv(text)).toEqual([{ path: 'content/tracks/s2s_x/s2s x.kn5', raw: 'content/tracks/s2s_x/s2s x.kn5', size: 100, dir: false }, { path: 'content/tracks/s2s_x/ui', raw: 'content/tracks/s2s_x/ui/', size: 0, dir: true }])
  })
  it('normalises paths and spots zip-slip', () => {
    expect(normPath('.\\content\\tracks\\x\\')).toBe('content/tracks/x')
    expect(unsafePath('../evil.dll')).toBe(true)
    expect(unsafePath('C:\\Windows\\x')).toBe(true)
    expect(unsafePath('moor/ui/ui_track.json')).toBe(false)
  })
})

describe('track detection', () => {
  it('finds wrapped content/tracks/<id>/ tracks and top-level <id>/ tracks, ignoring skins and readmes', () => {
    const list = [
      f('content/tracks/s2s_windmill_lane_3161db33/ui/ui_track.json'), f('content/tracks/s2s_windmill_lane_3161db33/s2s.kn5', 1000), f('content/tracks/s2s_windmill_lane_3161db33/ai/fast_lane.ai', 50),
      f('readme.txt'),
      f('moor/ui/ui_track.json'), f('moor/moor.kn5', 2000), f('moor/skins/cm_skins/x/ui/ui_track.json'),
      f('notatrack/ui/ui_track.json') // no models → ignored
    ]
    const t = detectTracks(list)
    expect(t.map((x) => [x.id, x.prefix, x.wrapped])).toEqual([['moor', 'moor', false], ['s2s_windmill_lane_3161db33', 'content/tracks/s2s_windmill_lane_3161db33', true]])
    expect(t[1].bytes).toBe(1060)
    expect(layoutHasAi(t[1], null)).toBe(true)
    expect(layoutHasAi(t[0], null)).toBe(false)
  })
  it('detects add-on layouts merged into a Kunos folder (Highlands large grid) and an empty AI folder (London)', () => {
    const hl = detectTracks([f('ks_highlands/9lg.kn5', 500), f('ks_highlands/models_layout_int_large_grid.ini'), f('ks_highlands/ui/layout_int_large_grid/ui_track.json'), f('ks_highlands/ui/layout_long_large_grid/ui_track.json'), f('ks_highlands/layout_int_large_grid/ai/fast_lane.ai', 99)])
    expect(hl[0].id).toBe('ks_highlands')
    expect(hl[0].layouts.map((l) => l.layout)).toEqual(['layout_int_large_grid', 'layout_long_large_grid'])
    expect(layoutHasAi(hl[0], 'layout_int_large_grid')).toBe(true)
    expect(layoutHasAi(hl[0], 'layout_long_large_grid')).toBe(false)
    const lon = detectTracks([{ ...f('london_curcit/100/ai'), dir: true }, f('london_curcit/ui/100/ui_track.json'), f('london_curcit/models_100.ini'), f('london_curcit/london.kn5', 5)])
    expect(layoutHasAi(lon[0], '100')).toBe(false)
  })
  it('keeps the archive\'s own separators for the extractor', () => {
    const t = detectTracks([{ path: 'content/tracks/x/ui/ui_track.json', raw: 'content\\tracks\\x\\ui\\ui_track.json', size: 1 }, { path: 'content/tracks/x/x.kn5', raw: 'content\\tracks\\x\\x.kn5', size: 1 }])
    expect(rawPrefix(t[0])).toBe('content\\tracks\\x')
  })
})

describe('status and merge rules', () => {
  const t = detectTracks([f('wales_uk/ui/ui_track.json', 10, 'AAAA0001'), f('wales_uk/wales.kn5', 100, 'BBBB0002'), f('wales_uk/extra.ini', 5, 'CCCC0003')])[0]
  it('new when the folder is absent', () => expect(compareTrack(t, null, false).status).toBe('new'))
  it('identical when every file matches by size and CRC', () => {
    const inst = new Map([['ui/ui_track.json', { size: 10, crc: 'aaaa0001' }], ['wales.kn5', { size: 100, crc: 'BBBB0002' }], ['extra.ini', { size: 5, crc: 'CCCC0003' }]])
    expect(compareTrack(t, inst, false).status).toBe('identical')
  })
  it('differs when a mod file changed (backed up, then replaced); a stock folder keeps its files', () => {
    const inst = new Map([['ui/ui_track.json', { size: 10, crc: 'AAAA0001' }], ['wales.kn5', { size: 100, crc: 'DEADBEEF' }]])
    const c = compareTrack(t, inst, false)
    expect(c.status).toBe('differs')
    expect(c.changedFiles).toEqual(['wales.kn5'])
    expect(c.newFiles).toEqual(['extra.ini'])
    const s = compareTrack(t, inst, true)
    expect(s.protectedFiles).toEqual(['wales.kn5'])
    expect(fileAction(true, false, true)).toBe('keep-stock')
    expect(fileAction(true, false, false)).toBe('backup-replace')
    expect(fileAction(true, true, false)).toBe('skip-same')
    expect(fileAction(false, false, true)).toBe('copy')
  })
  it('an add-on that only adds files to an existing folder is "new" (adds layouts)', () => {
    const c = compareTrack(t, new Map([['other.kn5', { size: 1 }]]), true)
    expect(c.status).toBe('new')
    expect(c.addsToExisting).toBe(true)
  })
  it('holds back pre-release and development builds (Rivington)', () => {
    expect(heldReason({ archiveName: 'Dusk Drive 17.6 - Rivington Road - Compact Pre-release.zip' })).toMatch(/Pre-release/)
    expect(heldReason({ archiveName: 'x.zip', tags: ['development', 'preview', 'free roam'] })).toMatch(/development/)
    expect(heldReason({ archiveName: 'thorntonpark_1.1.1.7z', tags: ['circuit', 'original'] })).toBeNull()
  })
  it('picks the bundled 7-Zip for zip/7z and an installed RAR reader for .rar', () => {
    expect(extractorOrder('7z', { '7za': true, tar: true })).toEqual(['7za', 'tar'])
    expect(extractorOrder('rar', { '7za': true, unrar: true, tar: true })).toEqual(['unrar', 'tar'])
    expect(extractorOrder('rar', { '7za': true })).toEqual([])
  })
})

// ── real round-trip with the bundled 7za (linux build on the box; the Windows build ships 7za.exe)
const have7za = existsSync(path7za)
describe.skipIf(!have7za)('install round-trip (bundled 7-Zip)', () => {
  try { chmodSync(path7za, 0o755) } catch { /* read-only */ }
  const ex: Extractors = { '7za': path7za }
  const put = (root: string, rel: string, body: string) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body) }
  const pack = (src: string, out: string, type: 'zip' | '7z') => execFileSync(path7za, ['a', `-t${type}`, out, '.'], { cwd: src, stdio: 'ignore' })

  function setup() {
    const base = mkdtempSync(join(tmpdir(), 'apex-packs-'))
    const packs = join(base, 'Tracks'), tracksDir = join(base, 'ac', 'content', 'tracks')
    mkdirSync(join(packs, 'UK Circuits'), { recursive: true }); mkdirSync(join(packs, 'UK Street and Rally'), { recursive: true }); mkdirSync(tracksDir, { recursive: true })
    // installed: stock Highlands (one stock layout + a stock data file), a mod that will differ, a mod that is identical
    put(tracksDir, 'ks_highlands/ui/layout_int/ui_track.json', '{"name":"Highlands Intermediate","length":"8152"}')
    put(tracksDir, 'ks_highlands/data/surfaces.ini', 'STOCK')
    put(tracksDir, 'wales_uk/ui/ui_track.json', '{"name":"Wales","length":"4025"}')
    put(tracksDir, 'wales_uk/wales.kn5', 'OLD-MODEL')
    put(tracksDir, 's2s_a19_north_tyneside_a98e20e1/ui/ui_track.json', '{"name":"A19","length":"29656"}')
    put(tracksDir, 's2s_a19_north_tyneside_a98e20e1/a19.kn5', 'SAME')
    // packs (FIXTURE content, real ids/lengths from the catalogue)
    let s = join(base, 'src1'); put(s, 'moor/ui/ui_track.json', '{"name":"Yorkshire Moors","length":"5.880 m","pitboxes":"25","tags":["retro","circuit"]}'); put(s, 'moor/moor.kn5', 'K'.repeat(4000)); put(s, 'moor/ai/fast_lane.ai', 'AI')
    pack(s, join(packs, 'UK Circuits', '2244c2ca201e2573acbbc4261a794424.7z'), '7z')
    s = join(base, 'src2'); put(s, 'ks_highlands/9lg.kn5', 'LG'); put(s, 'ks_highlands/models_layout_int_large_grid.ini', '[MODEL_0]'); put(s, 'ks_highlands/ui/layout_int_large_grid/ui_track.json', '{"name":"Highlands Int Large Grid","length":"8152","author":"Kunos+","pitboxes":"43"}'); put(s, 'ks_highlands/layout_int_large_grid/ai/fast_lane.ai', 'AI'); put(s, 'ks_highlands/data/surfaces.ini', 'MODDED')
    pack(s, join(packs, 'UK Circuits', 'asw-highlands-drift-large-grid.zip'), 'zip')
    s = join(base, 'src3'); put(s, 'content/tracks/wales_uk/ui/ui_track.json', '{"name":"Wales","length":"4025"}'); put(s, 'content/tracks/wales_uk/wales.kn5', 'NEW-MODEL!'); put(s, 'readme.txt', 'hi')
    pack(s, join(packs, 'UK Street and Rally', 'wales.zip'), 'zip')
    s = join(base, 'src4'); put(s, 'content/tracks/s2s_a19_north_tyneside_a98e20e1/ui/ui_track.json', '{"name":"A19","length":"29656"}'); put(s, 'content/tracks/s2s_a19_north_tyneside_a98e20e1/a19.kn5', 'SAME')
    pack(s, join(packs, 'UK Street and Rally', 'a19.zip'), 'zip')
    s = join(base, 'src5'); put(s, 'content/tracks/rivington_full_alignment_17/ui/ui_track.json', '{"name":"Rivington","length":"7916","tags":["development","preview","free roam"]}'); put(s, 'content/tracks/rivington_full_alignment_17/r.kn5', 'R')
    pack(s, join(packs, 'UK Street and Rally', 'Dusk Drive 17.6 - Rivington Road - Compact Pre-release.zip'), 'zip')
    return { base, packs, tracksDir }
  }

  it('scans recursively, reads ui_track.json from inside each archive and gives each track a status', async () => {
    const { packs, tracksDir } = setup()
    expect((await findArchives(packs)).length).toBe(5)
    const r = await scanPacks(packs, tracksDir, () => {}, undefined, ex)
    const by = Object.fromEntries(r.archives.flatMap((a) => a.tracks).map((t) => [t.id, t]))
    expect(by.moor.status).toBe('new')
    expect(by.moor.layouts[0].lengthM).toBe(5880) // "5.880 m" thousands separator
    expect(by.moor.layouts[0].ai).toBe(true)
    expect(by.ks_highlands.stockFolder).toBe(true)
    expect(by.ks_highlands.status).toBe('differs') // data/surfaces.ini differs from stock → kept
    expect(by.ks_highlands.counts.protected).toBe(1)
    expect(by.wales_uk.status).toBe('differs')
    expect(by.s2s_a19_north_tyneside_a98e20e1.status).toBe('identical')
    expect(by.s2s_a19_north_tyneside_a98e20e1.selectedByDefault).toBe(false)
    expect(by.rivington_full_alignment_17.held).toMatch(/Pre-release/)
    expect(by.rivington_full_alignment_17.selectedByDefault).toBe(false)
  })

  it('installs only the chosen track folders, never replaces stock files, backs up a changed mod file first and cleans staging', async () => {
    const { base, packs, tracksDir } = setup()
    const r = await scanPacks(packs, tracksDir, () => {}, undefined, ex)
    const items = r.archives.map((a) => ({ file: a.file, ids: a.tracks.filter((t) => t.selectedByDefault).map((t) => t.id) })).filter((i) => i.ids.length)
    const workRoot = join(base, 'ac')
    const res = await installPacks(items, { tracksDir, workRoot, onProgress: () => {}, signal: new AbortController().signal, ex })
    expect(res.errors).toEqual([])
    expect(res.ok).toBe(true)
    expect(readFileSync(join(tracksDir, 'moor', 'moor.kn5'), 'utf8')).toHaveLength(4000)
    expect(existsSync(join(tracksDir, 'readme.txt'))).toBe(false) // only track folders are installed
    expect(existsSync(join(tracksDir, 'ks_highlands', 'ui', 'layout_int_large_grid', 'ui_track.json'))).toBe(true)
    expect(existsSync(join(tracksDir, 'ks_highlands', 'ui', 'layout_int', 'ui_track.json'))).toBe(true)
    expect(readFileSync(join(tracksDir, 'ks_highlands', 'data', 'surfaces.ini'), 'utf8')).toBe('STOCK')
    expect(readFileSync(join(tracksDir, 'wales_uk', 'wales.kn5'), 'utf8')).toBe('NEW-MODEL!')
    expect(res.backupsDir).toBeTruthy()
    expect(readFileSync(join(res.backupsDir!, 'wales_uk', 'wales.kn5'), 'utf8')).toBe('OLD-MODEL')
    expect(existsSync(join(tracksDir, 'rivington_full_alignment_17'))).toBe(false) // held back
    expect(existsSync(join(workRoot, 'apex-track-staging'))).toBe(false)
    const hl = res.installed.find((t) => t.id === 'ks_highlands')!
    expect(hl.keptStock).toBe(1)
    expect(hl.copied).toBe(4)
  })

  it.skipIf(!existsSync('/usr/bin/bsdtar'))('falls back to tar (libarchive, as Windows tar.exe) when 7-Zip is not available', async () => {
    const { base, packs, tracksDir } = setup()
    const tar: Extractors = { tar: '/usr/bin/bsdtar' }
    const r = await scanPacks(packs, tracksDir, () => {}, undefined, tar)
    expect(r.archives.every((a) => a.tool === 'tar' && !a.error)).toBe(true)
    const moor = r.archives.flatMap((a) => a.tracks).find((t) => t.id === 'moor')!
    expect(moor.layouts[0].lengthM).toBe(5880)
    const res = await installPacks([{ file: moor.archive, ids: ['moor'] }], { tracksDir, workRoot: join(base, 'ac'), onProgress: () => {}, signal: new AbortController().signal, ex: tar })
    expect(res.ok).toBe(true)
    expect(existsSync(join(tracksDir, 'moor', 'ai', 'fast_lane.ai'))).toBe(true)
  })

  it('a cancelled install leaves nothing behind', async () => {
    const { base, packs, tracksDir } = setup()
    const r = await scanPacks(packs, tracksDir, () => {}, undefined, ex)
    const ac = new AbortController(); ac.abort()
    const res = await installPacks([{ file: r.archives.find((a) => a.name.endsWith('.7z'))!.file, ids: ['moor'] }], { tracksDir, workRoot: join(base, 'ac'), onProgress: () => {}, signal: ac.signal, ex })
    expect(res.cancelled).toBe(true)
    expect(existsSync(join(tracksDir, 'moor'))).toBe(false)
    expect(readdirSync(join(base, 'ac'))).toEqual(['content'])
  })
})

describe('credits', () => {
  it('every catalogued pack author and every archive reader licence is credited', async () => {
    const { TRACK_PACK_CREDITS, EXTRACTOR_CREDITS } = await import('../src/shared/tracklib/trackCredits')
    const ids = TRACK_PACK_CREDITS.flatMap((c) => c.ids)
    for (const id of ['moor', 'ks_highlands', 'london_curcit', 'thorntonpark', 'dm_a592_to_ullswater_0a4d208b', 'dm_normanby_road_burton_a75489b5', 's2s_*', 'rivington_full_alignment_17']) expect(ids, id).toContain(id)
    expect(TRACK_PACK_CREDITS.find((c) => c.ids.includes('thorntonpark'))!.notes).toMatch(/Tim Green, CC BY 2\.0/)
    expect(EXTRACTOR_CREDITS.find((c) => c.name.startsWith('7-Zip'))!.licence).toMatch(/LGPL.*MIT/)
    const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'))
    expect(pkg.dependencies['7zip-bin']).toBeTruthy()
    const yml = readFileSync(join(__dirname, '..', 'electron-builder.yml'), 'utf8')
    expect(yml).toMatch(/asarUnpack:[\s\S]*7zip-bin/)
  })
})
