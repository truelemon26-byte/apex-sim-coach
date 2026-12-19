// v1.5.40 rare collectibles: the ten Meshy figures (definitions, credits, personal-use labels), the bundled
// full-detail GLBs (every source triangle present, meshopt, 2048² maps), the rare unlock rules read from real
// career records, strict per-career isolation, the Trophy Pack scanner folder/aliases and the narrator fallback.
// All career data below is FIXTURE data built in the test (tracks are labelled "(FIXTURE)").
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  COLLECTIBLES, COLLECTIBLES_PERSONAL_USE, RARITY_LABEL, UNLOCKS, UNLOCK_KIND_LABEL, applyUnlocks, buildPool, buyCar, buyGarage, careerCarById, careerFacts, collectibleModelUrl, collectibleStatus,
  emptyCareer, isUnlocked, newSeason, poolForSeries, rareFacts, seriesById, startCareer, type CareerState, type Round, type Season
} from '../src/shared/career'
import { COLLECTIBLE_FILES, EMPTY_RARE_FACTS } from '../src/shared/career/collectibles'
import { TROPHY_SOURCES, matchTrophySource } from '../src/shared/career/trophyInstall'
import { trophyFolderCandidates } from '../src/main/trophies/installer'
import { careerScreenClip } from '../src/shared/voice/voiceover'
import { buildHallEntry } from '../src/shared/career/hallOfFame'

const ROOT = join(__dirname, '..')
const NEW_SEVEN = ['co-lauda', 'co-mercedes-driver', 'co-neon-racer', 'co-seventies-rival', 'co-mercedes-black', 'co-red-bull', 'co-ferrari']

// ───────── FIXTURE career builders
function base(): CareerState {
  const hh = careerCarById('hh-abarth500')!
  let st = buyCar(buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup'), hh)
  const tracks = poolForSeries(seriesById('hothatch')!, buildPool([]), ['ac']).tracks
  st = newSeason(st, { series: 'hothatch', car: hh, carUid: st.cars[0]!.uid, tier: 1, tracks, fallback: true, level: 'casual', startDate: '2027-01-05T09:00:00Z', seed: 'fx' })
  return st
}
type RoundPatch = { pos: number; dnf?: boolean; clean?: boolean; weather?: string; time?: 'day' | 'dusk' | 'night'; pole?: boolean; fixture?: boolean }
/** FIXTURE season: rounds settled with the given outcomes (dates one week apart), finished at finalPosition. */
function fxSeason(template: Season, n: number, rounds: RoundPatch[], o: { series?: string; finalPosition?: number; done?: boolean } = {}): Season {
  const start = Date.parse('2027-01-05T09:00:00Z') + n * 200 * 86400000
  const rs: Round[] = rounds.map((p, i) => {
    const r = template.rounds[i % template.rounds.length]!
    const date = new Date(start + (i + 1) * 7 * 86400000).toISOString()
    return {
      ...r, id: `fx-${n}-${i}`, index: i + 1, date, status: 'done', track: { ...r.track, name: `${r.track.name} (FIXTURE)` },
      result: { position: p.pos, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result', clean: p.clean ?? false, ...(p.fixture ? { fixture: true } : {}), ...(p.dnf ? { dnf: { reason: 'quit' } } : {}) } as Round['result'],
      ...(p.weather || p.time ? { raceConditions: { weather: p.weather ?? 'clear', timeOfDay: p.time ?? 'day', at: date } } : {}),
      ...(p.pole !== undefined ? { qualifying: { kind: 'qualifying', laps: [], best: 80, avg: 81, spread: 1, invalid: 0, cleanRun: 3, total: null, position: p.pole ? 1 : 4, at: date } } : {})
    } as Round
  })
  return { ...template, id: `fx-season-${n}`, number: n + 1, startDate: new Date(start).toISOString(), rounds: rs, done: o.done ?? true, finalPosition: o.finalPosition, ...(o.series ? { series: o.series as Season['series'] } : {}) }
}
function withSeasons(st: CareerState, seasons: Season[]): CareerState { return { ...st, seasons, currentSeason: null } }
const won = (k: number, extra: Partial<RoundPatch> = {}) => Array.from({ length: k }, () => ({ pos: 1, ...extra }))
const fresh = (st: CareerState) => applyUnlocks(st, '2027-12-01T12:00:00Z').fresh.map((u) => u.id).filter((id) => id.startsWith('co-'))

// ───────── GLB helpers (the bundled files are parsed directly, nothing is decoded lossy)
function glb(file: string) {
  const b = readFileSync(join(ROOT, 'resources', 'collectibles', file))
  const len = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + len).toString('utf8'))
  const binStart = 20 + len + 8
  return { b, json, binStart }
}
function imageSize(buf: Buffer): [number, number] {
  if (buf.readUInt32BE(0) === 0x89504e47) return [buf.readUInt32BE(16), buf.readUInt32BE(20)]
  let i = 2
  while (i < buf.length) { const m = buf[i + 1]!; const l = buf.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)]; i += 2 + l }
  return [0, 0]
}

describe('collectible definitions & credits', () => {
  it('has all ten of Liam’s figures with unique ids, files, stills and Meshy names', () => {
    expect(COLLECTIBLES).toHaveLength(10)
    for (const k of ['id', 'file', 'still', 'meshy'] as const) expect(new Set(COLLECTIBLES.map((c) => c[k])).size).toBe(10)
    expect(COLLECTIBLES.map((c) => c.id).slice(0, 3)).toEqual(['co-senna', 'co-verstappen', 'co-red-driver'])
    for (const id of NEW_SEVEN) expect(COLLECTIBLES.some((c) => c.id === id), id).toBe(true)
    for (const c of COLLECTIBLES) { expect(c.file).toMatch(/^collectible_[a-z0-9-]+\.glb$/); expect(c.still).toBe(c.file.replace(/\.glb$/, '.webp')); expect(c.meshy).toMatch(/^Meshy_AI_/) }
    expect(COLLECTIBLE_FILES).toEqual(COLLECTIBLES.map((c) => c.file))
  })
  it('credits every model to Liam Gate (Meshy) and labels each one personal use only', () => {
    for (const c of COLLECTIBLES) { expect(c.credit).toMatch(/Liam Gate in Meshy/); expect(c.credit).toMatch(/Personal use only\.$/); expect(c.credit).toMatch(/Funko/) }
    expect(COLLECTIBLES.find((c) => c.id === 'co-lauda')!.credit).toMatch(/likeness of Niki Lauda.*Ferrari/)
    expect(COLLECTIBLES.find((c) => c.id === 'co-ferrari')!.credit).toMatch(/Scuderia Ferrari/)
    expect(COLLECTIBLES.find((c) => c.id === 'co-red-bull')!.credit).toMatch(/Red Bull Racing/)
    expect(COLLECTIBLES.find((c) => c.id === 'co-mercedes-driver')!.credit).toMatch(/Mercedes-AMG Petronas/)
    expect(COLLECTIBLES_PERSONAL_USE).toMatch(/^Personal use only\./)
  })
  it('gives each figure a rarity badge, a British-English rule and a distinct unlock', () => {
    const count = (r: string) => COLLECTIBLES.filter((c) => c.rarity === r).length
    expect([count('rare'), count('epic'), count('legendary')]).toEqual([3, 4, 3])
    expect(new Set(COLLECTIBLES.map((c) => c.rule)).size).toBe(10)
    expect(RARITY_LABEL).toEqual({ rare: 'Rare', epic: 'Epic', legendary: 'Legendary' })
    const text = COLLECTIBLES.map((c) => `${c.name} ${c.rule} ${c.look}`).join(' ')
    for (const us of [/\bcolor\b/i, /\bfavorite\b/i, /\bcenter\b/i, /\bhonor\b/i]) expect(text).not.toMatch(us)
  })
  it('turns every collectible into a rare career unlock (kind "collectible")', () => {
    const defs = UNLOCKS.filter((u) => u.kind === 'collectible')
    expect(defs.map((u) => u.id)).toEqual(COLLECTIBLES.map((c) => c.id))
    expect(defs.every((u) => !!u.rarity && u.detail.length > 20)).toBe(true)
    expect(UNLOCK_KIND_LABEL.collectible).toBe('Rare collectible')
    expect(collectibleModelUrl('collectible_funko-lauda.glb')).toBe('apexcollectible://models/collectible_funko-lauda.glb')
  })
})

describe('full-detail GLBs (never decimated)', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'resources', 'collectibles', 'manifest.json'), 'utf8')).models as Record<string, { sourceTriangles: number; sourceVertices: number; triangles: number; vertices: number; bytes: number }>
  it('bundles all ten GLBs and their studio stills', () => {
    expect(Object.keys(manifest).sort()).toEqual([...COLLECTIBLE_FILES].sort())
    for (const c of COLLECTIBLES) {
      expect(existsSync(join(ROOT, 'resources', 'collectibles', c.file)), c.file).toBe(true)
      const still = join(ROOT, 'src', 'renderer', 'src', 'assets', 'trophies', c.still)
      expect(existsSync(still), c.still).toBe(true)
      const w = readFileSync(still); expect(w.subarray(0, 4).toString('latin1')).toBe('RIFF'); expect(w.subarray(8, 12).toString('latin1')).toBe('WEBP')
    }
  })
  it('keeps every source triangle and vertex: meshopt FILTER on float attributes, no quantisation, 2048² maps', () => {
    for (const c of COLLECTIBLES) {
      const { b, json, binStart } = glb(c.file)
      const m = manifest[c.file]!
      expect(b.subarray(0, 4).toString('latin1')).toBe('glTF')
      expect(b.length).toBe(m.bytes)
      expect(json.extensionsRequired).toContain('EXT_meshopt_compression')
      expect(json.extensionsUsed ?? []).not.toContain('KHR_mesh_quantization')
      expect(json.extensionsUsed ?? []).not.toContain('KHR_draco_mesh_compression')
      const prims = json.meshes.flatMap((x: { primitives: unknown[] }) => x.primitives) as { attributes: Record<string, number>; indices: number }[]
      const tris = prims.reduce((a, p) => a + json.accessors[p.indices].count / 3, 0)
      const verts = prims.reduce((a, p) => a + json.accessors[p.attributes.POSITION!].count, 0)
      expect(tris, c.file).toBe(m.sourceTriangles)
      expect(verts).toBe(m.vertices)
      expect(verts).toBeGreaterThanOrEqual(m.sourceVertices)
      expect(m.sourceTriangles).toBeGreaterThan(400000)
      for (const p of prims) expect(json.accessors[p.attributes.POSITION!].componentType).toBe(5126)
      expect(json.images.length).toBeGreaterThanOrEqual(3)
      for (const im of json.images) {
        const bv = json.bufferViews[im.bufferView]
        expect(imageSize(b.subarray(binStart + (bv.byteOffset ?? 0), binStart + (bv.byteOffset ?? 0) + bv.byteLength))).toEqual([2048, 2048])
      }
    }
  })
})

describe('rare unlock rules (real career facts only)', () => {
  it('a brand-new career has no collectible and zero rare progress', () => {
    const st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    expect(rareFacts(st)).toEqual(EMPTY_RARE_FACTS)
    expect(fresh(st)).toEqual([])
    expect(collectibleStatus(st, careerFacts(st)).every((c) => !c.earned && c.progress.have === 0)).toBe(true)
  })
  it('Rain Master (Senna): five wet wins; FIXTURE-flagged rounds never count', () => {
    const b = base(); const t = b.seasons[0]!
    const four = withSeasons(b, [fxSeason(t, 0, [...won(4, { weather: 'rain' }), { pos: 1, weather: 'rain', fixture: true }, { pos: 1, weather: 'clear' }], { done: false })])
    expect(rareFacts(four).wetWins).toBe(4)
    expect(fresh(four)).not.toContain('co-senna')
    expect(collectibleStatus(four, careerFacts(four)).find((c) => c.def.id === 'co-senna')!.readout).toBe('Wet-weather wins: 4 / 5')
    const five = withSeasons(b, [fxSeason(t, 0, won(5, { weather: 'drizzle' }), { done: false })])
    expect(fresh(five)).toContain('co-senna')
  })
  it('Neon Nights: three night wins; Grand Slam needs pole + win + clean in one round', () => {
    const b = base(); const t = b.seasons[0]!
    const st = withSeasons(b, [fxSeason(t, 0, [...won(3, { time: 'night' }), { pos: 1, pole: true, clean: false }, { pos: 2, pole: true, clean: true }], { done: false })])
    const ids = fresh(st)
    expect(ids).toContain('co-neon-racer'); expect(ids).not.toContain('co-red-driver')
    const slam = withSeasons(b, [fxSeason(t, 0, [{ pos: 1, pole: true, clean: true }], { done: false })])
    expect(fresh(slam)).toEqual(['co-red-driver'])
  })
  it('Silver Arrows Streak: five wins in a row (a P2 resets the run)', () => {
    const b = base(); const t = b.seasons[0]!
    const broken = withSeasons(b, [fxSeason(t, 0, [...won(4), { pos: 2 }, ...won(4)], { done: false })])
    expect(rareFacts(broken).bestWinStreak).toBe(4); expect(fresh(broken)).not.toContain('co-mercedes-driver')
    const run = withSeasons(b, [fxSeason(t, 0, won(5), { done: false })])
    expect(fresh(run)).toContain('co-mercedes-driver')
  })
  it('titles: Comeback (Lauda), Formula (Red Bull), Ferrari Club (Ferrari), three in a row (Verstappen), seven (Mercedes black)', () => {
    const b = base(); const t = b.seasons[0]!
    const comeback = withSeasons(b, [fxSeason(t, 0, [{ pos: 5, dnf: true }, ...won(3)], { finalPosition: 1 })])
    expect(fresh(comeback)).toEqual(['co-lauda'])
    const formula = withSeasons(b, [fxSeason(t, 0, won(2), { finalPosition: 1, series: 'formula' })])
    expect(fresh(formula)).toContain('co-red-bull')
    const ferrari = withSeasons(b, [fxSeason(t, 0, won(2), { finalPosition: 1, series: 'club-ferrari' })])
    expect(fresh(ferrari)).toContain('co-ferrari')
    const p2 = (n: number) => fxSeason(t, n, [{ pos: 2 }], { finalPosition: 2 })
    const champ = (n: number) => fxSeason(t, n, [{ pos: 2 }, { pos: 3 }], { finalPosition: 1 })
    const gap = withSeasons(b, [champ(0), champ(1), p2(2), champ(3), champ(4)])
    expect(rareFacts(gap).bestTitleStreak).toBe(2); expect(fresh(gap)).not.toContain('co-verstappen')
    const three = withSeasons(b, [champ(0), champ(1), champ(2)])
    expect(fresh(three)).toContain('co-verstappen'); expect(fresh(three)).not.toContain('co-mercedes-black')
    const seven = withSeasons(b, Array.from({ length: 7 }, (_, i) => champ(i)))
    expect(fresh(seven)).toContain('co-mercedes-black')
    const unfinished = withSeasons(b, [fxSeason(t, 0, won(3), { finalPosition: 1, done: false, series: 'formula' })])
    expect(fresh(unfinished)).not.toContain('co-red-bull')
  })
  it('Nemesis Triumph: the storyline bet AND three wins against one rival', () => {
    const b = base()
    const def = COLLECTIBLES.find((c) => c.id === 'co-seventies-rival')!
    const f = careerFacts(b)
    expect(def.progress({ ...f, bestVsOneRival: 3 })).toEqual({ have: 1, need: 2 })
    expect(def.progress({ ...f, bestVsOneRival: 3, rare: { ...f.rare!, nemesisBetWon: true } })).toEqual({ have: 2, need: 2 })
    expect(rareFacts({ ...b, story: { v: 1, act: 1, seen: [], pending: [], flags: { nemesisBetWon: true }, meters: { teamTrust: 50, sponsorMorale: 50, rivalIntensity: 30, pressRep: 50 }, dilemmas: {} } } as CareerState).nemesisBetWon).toBe(true)
  })
})

describe('per-career isolation', () => {
  it('records a collectible only in the career that earned it: new careers and other slots start empty', () => {
    const b = base(); const t = b.seasons[0]!
    const a = applyUnlocks(withSeasons(b, [fxSeason(t, 0, won(5, { weather: 'rain' }), { done: false })]), '2027-06-01T10:00:00Z')
    expect(a.fresh.some((u) => u.id === 'co-senna')).toBe(true)
    expect(isUnlocked(a.state, 'co-senna')).toBe(true)
    expect(a.state.news[0]!.text).toMatch(/Unlocked: .*Ayrton Senna figure/)
    // a second save slot / a new career: separate state, nothing carried over
    const other = applyUnlocks(base(), '2027-06-02T10:00:00Z').state
    expect(isUnlocked(other, 'co-senna')).toBe(false)
    expect(collectibleStatus(other, careerFacts(other)).filter((c) => c.earned)).toHaveLength(0)
    const brandNew = emptyCareer()
    expect(brandNew.unlocked.some((u) => u.id.startsWith('co-'))).toBe(false)
    // once earned it stays earned in that career (not re-announced)
    expect(applyUnlocks(a.state).fresh.some((u) => u.id === 'co-senna')).toBe(false)
  })
  it('the Hall of Fame entry lists the collectibles that career earned', () => {
    const b = base(); const t = b.seasons[0]!
    const st = applyUnlocks(withSeasons(b, [fxSeason(t, 0, [{ pos: 1, pole: true, clean: true }], { done: false })])).state
    const e = buildHallEntry(st, { driverName: 'FIXTURE Driver', at: '2027-12-01T10:00:00Z' })
    expect(e.collectibles).toEqual({ earned: ['Lotus-yellow racing driver figure'], total: 10 })
  })
})

describe('Trophy Pack scanner & narration', () => {
  it('registers all ten collectibles as trophy sources and matches the renamed F1 downloads', () => {
    expect(TROPHY_SOURCES.filter((s) => s.kind === 'collectible')).toHaveLength(10)
    expect(matchTrophySource('Meshy_AI_Niki_Lauda_Funko_Pop_20261216_image-to-3d-texture.zip')?.id).toBe('co-lauda')
    expect(matchTrophySource('Meshy_AI_Funko_Pop_vinyl_collectible_figure_of_20260604_texture.zip')?.id).toBe('co-mercedes-black')
    expect(matchTrophySource('f1_funko_pop_model_20261217_tex.zip')?.id).toBe('co-red-bull')
    expect(matchTrophySource('ferrari_f1_funko_model_20261217_tex.zip')?.id).toBe('co-ferrari')
  })
  it('scans Desktop\\Asseto\\3D Models\\Trophies and Collectables\\Collectables', () => {
    expect(trophyFolderCandidates(join('/u', 'Desktop'))).toContain(join('/u', 'Desktop', 'Asseto', '3D Models', 'Trophies and Collectables', 'Collectables'))
  })
  it('narrates the Collectibles Room with the recorded Trophy Room line', () => {
    expect(careerScreenClip({ entry: false, gated: false, tryoutPending: false, tab: 'collectibles' })).toBe('career.tab.trophyroom')
  })
})
