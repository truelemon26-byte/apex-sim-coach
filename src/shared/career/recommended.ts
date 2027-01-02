// Recommended career content (career-mods.json): Assetto World picks + stock Kunos entries per series,
// minus the flagged/excluded list. Matching to installed content is deliberately loose and labelled;
// acFolderGuess is null for almost every entry, so folder names are never invented — an entry with no
// confident match stays "not found / unknown".
import recRaw from './data/career-mods.json'
import { carEligibleFor, isEnduranceTopCar, makerClubById, seriesPrizeCar, withClubs } from './makerClubs'
import flaggedRaw from './data/career-mods-flagged.json'
import { classifyCar, drivetrainOf, type CarEntry } from '../cars'
import type { TrackEntry } from '../tracklib/library'
import type { SimId } from '../types'
import { BODY, CAREER_CARS, EVENT_TIERS, SERIES, norm, type CareerCar, type RecInfo, type Series, type SeriesId, type TrackType } from './catalog'
import { STOCK_TRACKS, poolForSeries, type PoolTrack, type SeriesPool } from './tracks'
import { suitableForSeries } from './suitability'
import { areaOfCountry, countryCode, inRegion, regionById, type Area, type RegionId } from './regions'

export interface RecEntry { series: string; tier: string; kind: 'car' | 'track'; name: string; url: string; free: boolean; acFolderGuess: string | null; notes: string; country?: string; region?: Area }
export interface FlaggedEntry { series: string; kind: string; name: string; url: string; reason: string; authors?: string[] }
export interface Rec extends RecEntry { seriesId: SeriesId; stock: boolean; csp: boolean; needsDlc?: string; cleanName: string; tierNo: 1 | 2 | 3; thumbHint?: string; author?: string; order: number }

export const FLAGGED: FlaggedEntry[] = flaggedRaw as FlaggedEntry[]
const flaggedKey = new Set(FLAGGED.flatMap((f) => [f.url.toLowerCase(), `${f.kind}:${norm(f.name)}`]))
/** A real Assetto World page for one car or track, not a generic list. */
export const isAssettoWorldPage = (url: string | undefined | null) => typeof url === 'string' && /assettoworld\.com\/(car|track)\//i.test(url)
export const isFlagged = (e: Pick<RecEntry, 'url' | 'name' | 'kind'>) => flaggedKey.has(e.url.toLowerCase()) || flaggedKey.has(`${e.kind}:${norm(e.name)}`)

const TIER_NO: Record<string, 1 | 2 | 3> = {
  'Hot hatch - 90s/00s': 1, 'Hot hatch - modern': 2,
  'Rally - R2 / starter': 1, 'Rally - Rally4/Rally3': 1, 'Rally - R5/Rally2': 2, 'Rally - WRC / Rally1': 3,
  'Formula - F4': 1, 'Formula - F3': 2, 'Formula - F2/F1': 3
}
function tierFor(seriesId: SeriesId, tier: string, name: string): 1 | 2 | 3 {
  if (TIER_NO[tier]) return TIER_NO[tier]
  if (seriesId === 'kart') return /superkart|250/i.test(name) ? 3 : /shifter|dd2/i.test(name) ? 2 : 1
  if (seriesId === 'vwclub') return /corrado|scirocco|rallye turbo|quattro/i.test(name) ? 3 : /mk2/i.test(name) ? 2 : 1
  if (seriesId === 'endurance') return /lmp3/i.test(name) ? 1 : /lmp2/i.test(name) ? 2 : 3
  return 1
}
/** Career prices (AC¢) for recommended-list cars, by series and tier. */
export const REC_PRICE: Record<SeriesId, Record<1 | 2 | 3, number>> = withClubs({
  kart: { 1: 6400, 2: 14500, 3: 30000 }, hothatch: { 1: 6800, 2: 15000, 3: 26000 }, vwclub: { 1: 6600, 2: 13000, 3: 19500 },
  rally: { 1: 7200, 2: 22000, 3: 42000 }, transit: { 1: 6500, 2: 16500, 3: 22000 }, offroad: { 1: 14500, 2: 31000, 3: 52000 }, pickup: { 1: 18000, 2: 32000, 3: 48000 }, suv: { 1: 28000, 2: 42000, 3: 56000 }, touring: { 1: 28000, 2: 34000, 3: 42000 }, gt4: { 1: 52000, 2: 60000, 3: 68000 },
  gt3: { 1: 125000, 2: 140000, 3: 155000 }, lmp3: { 1: 185000, 2: 195000, 3: 205000 }, lmp2: { 1: 210000, 2: 220000, 3: 230000 }, supercar: { 1: 75000, 2: 92000, 3: 115000 }, hypercar: { 1: 175000, 2: 195000, 3: 225000 }, endurance: { 1: 190000, 2: 220000, 3: 250000 }, formula: { 1: 30000, 2: 65000, 3: 160000 }, f3: { 1: 38000, 2: 48000, 3: 58000 }, f2: { 1: 85000, 2: 95000, 3: 110000 }, f1: { 1: 165000, 2: 185000, 3: 210000 }
})

export function loadRecommended(raw: unknown = recRaw): { recs: Rec[]; excluded: number; errors: string[] } {
  const errors: string[] = []
  const recs: Rec[] = []
  let excluded = 0
  if (!Array.isArray(raw)) return { recs, excluded, errors: ['career-mods.json is not an array'] }
  raw.forEach((r, i) => {
    const o = r as RecEntry
    const s = SERIES.find((x) => x.recSeries === o?.series)
    if (!o || typeof o.name !== 'string' || !s || (o.kind !== 'car' && o.kind !== 'track') || typeof o.url !== 'string') { errors.push(`#${i + 1}: unrecognised entry`); return }
    if (isFlagged(o)) { excluded++; return }
    // Install-required content with no Assetto World page is not shown. Stock Kunos is kept: it needs no download.
    const stock = /\(stock\)\s*$/i.test(o.name) || /^STOCK Kunos/i.test(o.notes ?? '')
    const officialModPage = /(?:overtake\.gg|racedepartment\.com)\/downloads\//i.test(o.url)
    if (!stock && !isAssettoWorldPage(o.url) && !officialModPage) { excluded++; return }
    const cleanName = o.name.replace(/\s*\(stock\)\s*$/i, '').trim()
    const cc = o.country ? countryCode(o.country) ?? o.country.toUpperCase() : undefined
    const reg: Area | undefined = o.region ?? areaOfCountry(cc)
    recs.push({ ...o, country: cc, region: reg, seriesId: s.id, stock, cleanName, csp: /needs CSP|(?<!no )CSP needed|requires CSP|CSP required/i.test(o.notes ?? ''), needsDlc: /requires DLC:\s*([^.;]+)/i.exec(o.notes ?? '')?.[1]?.trim(), tierNo: tierFor(s.id, o.tier, cleanName),
      thumbHint: /thumbnail path:\s*([a-z0-9_\-]+)/i.exec(o.notes ?? '')?.[1], author: /author:\s*([^;]+?);/i.exec(o.notes ?? '')?.[1]?.replace(/^not named on page$/i, '') || undefined, order: i })
  })
  return { recs, excluded, errors }
}
export const RECS = loadRecommended().recs

/** Recommended list entries that are the same car as a hand-built catalogue car (attach info instead of duplicating). */
export const REC_ALIASES: Record<string, string> = {
  'Abarth 500 EsseEsse / 595 EsseEsse': 'hh-abarth500', 'Abarth 500 Assetto Corse': 'hh-abarth500', 'Audi S1': 'hh-audi-s1', 'Alfa Romeo Giulietta QV': 'hh-giulietta',
  'VOLKSWAGEN GOLF GTI MK1': 'vw-golf-mk1', 'Volkswagen Golf Mk2 GTI': 'vw-golf-mk2', 'Volkswagen Scirocco MK1 Street': 'vw-scirocco', 'Volkswagen Polo 6N': 'vw-polo-classic',
  'Audi Sport quattro S1 E2': 'rally-quattro', 'Ford Escort RS1600': 'rally-escort',
  'Tatuus FA01': 'f3-tatuus-fa01', 'Lotus Exos T125': 'f3-lotus-exos-125',
  'Ferrari SF15-T': 'f1-ferrari-sf15t', 'Ferrari F2004': 'f1-ferrari-f2004', 'Ferrari SF70H': 'f1-ferrari-sf70h',
  'Audi R18 e-tron quattro': 'rec-endurance-audi-r18-e-tron-quattro', 'Toyota TS040 Hybrid': 'rec-endurance-toyota-ts040-hybrid',
  'Porsche 919 Hybrid 2015 / 2016': 'rec-endurance-porsche-919-hybrid-2015-2016', 'Mazda 787B': 'rec-endurance-mazda-787b', 'Mercedes-Benz C9': 'rec-endurance-mercedes-benz-c9'
}

const slug = (s: string) => norm(s).replace(/ /g, '-')
const recInfo = (r: Rec): RecInfo => ({ url: r.url, free: r.free, stock: r.stock, csp: r.csp, needsDlc: r.needsDlc, notes: r.notes, tierLabel: r.tier, author: r.author, thumbHint: r.thumbHint, listName: r.name })
function drivetrainFor(series: SeriesId, name: string): CareerCar['drivetrain'] {
  const d = drivetrainOf(name)
  if (d) return d
  if (series === 'kart' || series === 'formula' || series === 'f3' || series === 'f2' || series === 'f1' || series === 'gt3' || series === 'gt4' || series === 'lmp3' || series === 'lmp2') return 'RWD' // true of every car in these classes
  if (/quattro|wrc|\br5\b|rally2|rally1|rally3|impreza|celica/i.test(name)) return 'AWD'
  if (series === 'endurance') return /hybrid|499p|9x8|gr010|919|ts040|r18/i.test(name) ? 'AWD' : 'RWD'
  return undefined
}

/** Career cars from the recommended list. Aliased entries enrich the matching catalogue car. */
export function recCars(recs: Rec[] = RECS, base: CareerCar[] = CAREER_CARS): CareerCar[] {
  const out = base.map((c) => ({ ...c }))
  for (const r of recs.filter((x) => x.kind === 'car')) {
    const alias = REC_ALIASES[r.cleanName]
    const i = alias ? out.findIndex((c) => c.id === alias) : -1
    if (i >= 0) { if (!out[i].rec || (out[i].rec!.stock && !r.stock)) out[i] = { ...out[i], rec: recInfo(r), modUrl: r.stock ? out[i].modUrl : r.url }; continue }
    const id = `rec-${r.seriesId}-${slug(r.cleanName)}`
    if (out.some((c) => c.id === id)) continue
    const body = r.seriesId === 'vwclub' && /beetle|k[äa]fer|fusca/i.test(r.cleanName) ? 'beetle' : /scirocco|corrado/i.test(r.cleanName) ? 'coupe' : BODY[r.seriesId]
    out.push({ id, series: r.seriesId, tier: r.tierNo, name: r.cleanName, era: r.stock ? 'Kunos stock' : 'Mod', price: REC_PRICE[r.seriesId][r.tierNo],
      drivetrain: drivetrainFor(r.seriesId, r.cleanName), class: r.seriesId === 'kart' ? 'kart' : classifyCar(r.cleanName), body, sims: [],
      surfaces: r.seriesId === 'rally' ? ['gravel', 'tarmac'] : undefined,
      modNote: r.stock ? `Kunos ${r.free ? 'base game' : 'paid DLC'} car — its folder is found by scanning your cars.` : `Free mod on Assetto World${r.csp ? ' (needs Custom Shaders Patch)' : ''} — install it, then rescan cars.`,
      modUrl: r.stock ? undefined : r.url, acFolderGuess: r.acFolderGuess ?? undefined, rec: recInfo(r) })
  }

  // Cars should only ever appear in one category. Prefer the more specific series (touring for BTCC-style, etc.).
  const byCore = new Map<string, CareerCar>()
  for (const c of out) {
    const core = norm(c.name).replace(/\b(type.?r|fl5|ep3|fk8|btcc|track)\b/gi, '').trim()
    const existing = byCore.get(core)
    if (!existing) { byCore.set(core, c); continue }
    // Prefer touring over hothatch for Type R style, or higher tier, or first
    const prefer = (a: CareerCar, b: CareerCar) => {
      const aNew = a.id.startsWith('aw-')
      const bNew = b.id.startsWith('aw-')
      if (aNew !== bNew) return aNew ? b : a
      if (a.series === 'touring' && b.series === 'hothatch') return a
      if (b.series === 'touring' && a.series === 'hothatch') return b
      return a.tier >= b.tier ? a : b
    }
    byCore.set(core, prefer(existing, c))
  }
  const unique = Array.from(byCore.values())
  // Keep original order preference by filtering out
  const uniqueIds = new Set(unique.map(c => c.id))
  return out.filter(c => uniqueIds.has(c.id))
}

/** Flagged/excluded mods that look like a given car — shown so Liam knows why a popular mod isn't suggested. */
export function flaggedFor(car: Pick<CareerCar, 'name'>): FlaggedEntry[] {
  const want = tokens(car.name)
  return FLAGGED.filter((f) => f.kind === 'car' && want.length >= 2 && want.filter((w) => tokens(f.name).includes(w)).length >= Math.min(2, want.length))
}

// ---------- loose matching ----------
const STOP = new Set(['the', 'a', 'and', 'of', 'by', 'vw', 'volkswagen', 'classic', 'club', 'racer', 'kart', 'track', 'layout', 'circuit', 'stock', 'gp', 'grand', 'prix', 'international', 'national', 'version', 'edition', 'mod'])
export function tokens(s: string): string[] {
  return [...new Set(norm(s.replace(/\([^)]*\)/g, ' ')).split(' ').filter((w) => w.length > 1 && !STOP.has(w)))]
}
const STOP_T = new Set(['the', 'a', 'and', 'of', 'by', 'circuit', 'track', 'layout', 'stock', 'raceway', 'race'])
/** Track tokens: keeps layout words (national, gp…), joins "hill climb". */
export function trackTokens(s: string): string[] {
  // Single digits stay: "Rally 2" and "Rally 1" are different layouts.
  return [...new Set(norm(s.replace(/\([^)]*\)/g, ' ')).replace(/\bhill climb\b/g, 'hillclimb').split(' ').filter((w) => (w.length > 1 || /^\d$/.test(w)) && !STOP_T.has(w)))]
}
/** Best loose match: every meaningful token of the wanted name appears in the candidate; fewest extra tokens wins. Needs ≥2 tokens (one-word names stay unknown). */
export function looseBest<T>(want: string, items: T[], text: (t: T) => string): T | undefined {
  const w = tokens(want)
  if (w.length < 2) return undefined
  let best: { t: T; extra: number } | undefined
  for (const t of items) {
    const have = tokens(text(t))
    if (!w.every((x) => have.includes(x))) continue
    const extra = have.length - w.length
    if (!best || extra < best.extra) best = { t, extra }
  }
  return best?.t
}

function yearsIn(value: string): string[] {
  return [...new Set(value.match(/\b(?:19|20)\d{2}\b/g) ?? [])]
}
function trackYearsAgree(want: string, candidate: string): boolean {
  const wanted = yearsIn(want)
  const found = yearsIn(candidate)
  if (!wanted.length) return found.length === 0
  return wanted.every((y) => found.includes(y)) && found.every((y) => wanted.includes(y))
}
function looseBestT<T>(want: string, items: T[], text: (t: T) => string): T | undefined {
  const w = trackTokens(want)
  const wantNorm = norm(want)
  if (w.length < 2) {
    // One-word names stay unknown unless the installed name is exactly that word (Goodwood).
    if (w.length !== 1) return undefined
    return items.find((t) => norm(text(t)).split(' ').includes(w[0]) && norm((t as { name?: string }).name ?? '') === w[0] && trackYearsAgree(want, text(t)))
  }
  let best: { t: T; extra: number } | undefined
  for (const t of items) {
    const haveText = text(t)
    if (!trackYearsAgree(want, haveText)) continue
    const have = trackTokens(haveText)
    if (!w.every((x) => have.includes(x))) continue
    const extra = have.length - w.length + (!wantNorm.includes('short') && have.includes('short') ? 5 : 0)
    if (!best || extra < best.extra) best = { t, extra }
  }
  return best?.t
}
export type RecCarMatch = { car: CarEntry; how: 'folder-guess' | 'thumbnail-hint' | 'name' } | null
/** Find a scanned AC car for a recommended car. Exact acFolderGuess, then the Assetto World thumbnail folder hint, then loose name. */
export function matchRecCar(car: Pick<CareerCar, 'name' | 'acFolderGuess' | 'rec'>, library: CarEntry[]): RecCarMatch {
  const ac = library.filter((c) => c.sim === 'ac' && c.source === 'scanned')
  const exact = (id?: string) => (id ? ac.find((c) => c.id.toLowerCase() === id.toLowerCase()) : undefined)
  const g = exact(car.acFolderGuess); if (g) return { car: g, how: 'folder-guess' }
  const h = exact(car.rec?.thumbHint); if (h) return { car: h, how: 'thumbnail-hint' }
  const pool = car.rec?.stock ? ac : ac.filter((c) => c.isMod !== false)
  const n = looseBest(car.rec?.listName.replace(/\s*\(stock\)\s*$/i, '') ?? car.name, pool, (c) => `${c.name} ${c.id} ${c.brand ?? ''}`)
  return n ? { car: n, how: 'name' } : null
}

// ---------- tracks ----------
/** Track type implied by a series' recommendation (the list is per-series), unless the name says otherwise. */
function recTrackType(series: Series, r: Rec): TrackType {
  if (/hill\s*climb/i.test(r.name) || /hillclimb/i.test(r.tier)) return 'hillclimb'
  return series.trackTypes[0]
}
/** Recommended tracks whose installed folder/layout is known from Liam's install, but whose ui name does not match the list name. */
const REC_TRACK_FOLDERS: Record<string, { folder: string; layout?: string }> = {
  'Forest Rally: Stage 2': { folder: 'forestrallystage2' },
  'Goodwood': { folder: 'goodwood_circuit', layout: 'dry' },
}

export interface RecTrack { rec: Rec; type: TrackType; matches: PoolTrack[]; how: 'stock' | 'name' | null; layoutNote?: string }
const opts = (lay: string) => lay.split('/').map((x) => norm(x.replace(/layout/i, ''))).filter(Boolean)
/**
 * Series whose researched list actually lives on. Manufacturer clubs have no rows of their own in career-mods.json:
 * they race the parent series' researched tracks (GT3 tracks for Ferrari Club, hot-hatch tracks for Peugeot Club, …).
 */
export function recSourceId(seriesId: SeriesId): SeriesId {
  const base = (makerClubById(seriesId)?.parent ?? seriesId) as SeriesId
  if (base === 'lmp3' || base === 'lmp2') return 'endurance'
  if (base === 'supercar' || base === 'hypercar') return 'gt3'
  if (base === 'f3' || base === 'f2' || base === 'f1') return 'formula'
  if (base === 'transit') return 'hothatch'
  if (base === 'offroad' || base === 'pickup' || base === 'suv') return 'rally'
  return base
}

/** Cars the series page lists. A club lists its eligible models, which are catalogued under the parent series. */
export function eligibleCarsFor(seriesId: SeriesId, catalog: CareerCar[] = recCars()): CareerCar[] {
  const club = makerClubById(seriesId)
  // v1.5.46: Endurance lists only top prototypes / hypercars (LMP2 / LMP3 excluded)
  if (!club) return catalog.filter((c) => carEligibleFor(seriesId, c))
  return catalog.filter((c) => !c.dealerHidden && carEligibleFor(seriesId, c))
}

export interface SeriesBoard {
  seriesId: SeriesId
  cars: CareerCar[]
  tracks: RecTrack[]
  /** Researched venues a season is drawn from, in list order. */
  rounds: { name: string; installed: boolean; url?: string }[]
  /** Flagship championship car (manufacturer clubs and the VW Club). */
  prizeCar: CareerCar | null
  /** Race-win purse every series pays, Clubman through Masters. */
  purse: { clubmanWin: number; mastersWin: number }
}

/** Everything a series screen must be able to show from the researched list, before a season exists. */
export function seriesBoard(seriesId: SeriesId, pool: PoolTrack[] = [], catalog?: CareerCar[]): SeriesBoard {
  const cars = eligibleCarsFor(seriesId, catalog)
  const tracks = recTracksFor(seriesId, pool)
  const cat = catalog ?? recCars()
  const prizeId = seriesPrizeCar(seriesId)
  return {
    seriesId,
    cars,
    tracks,
    rounds: tracks.map((t) => ({ name: t.rec.cleanName, installed: t.matches.length > 0, url: t.rec.stock ? undefined : t.rec.url })),
    prizeCar: prizeId ? cat.find((c) => c.id === prizeId) ?? null : null,
    purse: { clubmanWin: EVENT_TIERS[0].prize[0], mastersWin: EVENT_TIERS[EVENT_TIERS.length - 1].prize[0] }
  }
}

/** Recommended tracks for a series, matched loosely to stock/scanned content. Hot hatch leads with High Force (Hotel, then Langdon Beck). */
export function recTracksFor(seriesId: SeriesId, pool: PoolTrack[], recs: Rec[] = RECS): RecTrack[] {
  const series = SERIES.find((s) => s.id === seriesId)!
  const list = recs.filter((r) => r.kind === 'track' && r.seriesId === recSourceId(seriesId))
  const rank = (r: Rec) => (/^high force - hotel$/i.test(r.name) ? 0 : /^high force - langdon beck$/i.test(r.name) ? 1 : /high force/i.test(r.name) ? 2 : 10)
  list.sort((a, b) => rank(a) - rank(b) || a.order - b.order)
  return list.map((r) => {
    const type = recTrackType(series, r)
    let matches: PoolTrack[] = []
    let how: RecTrack['how'] = null
    let layoutNote: string | undefined
    if (r.stock) {
      const w = trackTokens(r.cleanName)
      matches = STOCK_TRACKS.filter((t) => t.sim === 'ac' && w.length > 0 && w.every((x) => trackTokens(`${t.name} ${t.folder}`).includes(x)))
      if (!matches.length) {
        const LAYOUT = new Set(['gp', 'national', 'international', 'club', 'short', 'long', 'normal', 'full'])
        const core = w.filter((x) => !LAYOUT.has(x))
        if (core.length && core.length < w.length) {
          matches = STOCK_TRACKS.filter((t) => t.sim === 'ac' && core.every((x) => trackTokens(`${t.name} ${t.folder}`).includes(x)))
          const gp = matches.filter((t) => t.type === 'gp')
          if (w.includes('gp') && gp.length) matches = gp
          if (matches.length && !matches.some((t) => w.every((x) => trackTokens(t.name).includes(x) || t.type === x))) layoutNote = `The ${w.filter((x) => LAYOUT.has(x)).join('/')} layout isn't in Apex's stock table — using ${matches.map((m) => m.name).join(', ')}; pick the layout in-game.`
        }
      }
      const exactSet = matches.filter((t) => trackTokens(t.name).length === w.length)
      if (exactSet.length && !/\(/.test(r.cleanName)) matches = exactSet
      // layouts in brackets, e.g. "Brands Hatch (Indy / GP)": keep only the named layouts when they match
      const lay = /\(([^)]*)\)/.exec(r.cleanName)?.[1]
      if (lay && matches.length > 1) {
        const keep = matches.filter((t) => opts(lay).some((o) => o.split(' ').every((wd) => norm(t.name).includes(wd))))
        if (keep.length) matches = keep
        else if (matches.length) layoutNote = `Layout ${lay} isn't in Apex's stock table — using ${matches.map((m) => m.name).join(', ')}; pick the layout in-game.`
      } else if (lay && matches.length === 1 && !opts(lay).some((o) => o.split(' ').every((wd) => norm(matches[0].name).includes(wd)))) layoutNote = `Layout ${lay} isn't in Apex's stock table — using ${matches[0].name}; pick the layout in-game.`
      if (!matches.length && /^nurburgring nordschleife$/i.test(r.cleanName)) {
        matches = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.folder === 'ks_nordschleife' && t.layout === 'nordschleife')
      }
      if (matches.length > 1) {
        const wantedYears: string[] = r.cleanName.match(/\b(?:19|20)\d{2}\b/g) ?? []
        const kept = matches.filter((t) => {
          const found: string[] = (t.name + ' ' + t.folder + ' ' + (t.layout ?? '')).match(/\b(?:19|20)\d{2}\b/g) ?? []
          if (!wantedYears.length) return found.length === 0
          return wantedYears.every((y) => found.includes(y)) && found.every((y) => wantedYears.includes(y))
        })
        if (kept.length) matches = kept
      }
      how = matches.length ? 'stock' : null
    } else {
      const scanned = pool.filter((t) => t.origin === 'mod' && t.sim === 'ac')
      const alias = REC_TRACK_FOLDERS[r.name]
      if (alias) {
        const hit = pool.find((t) => t.sim === 'ac' && t.folder?.toLowerCase() === alias.folder.toLowerCase() && (!alias.layout || (t.layout ?? '').toLowerCase() === alias.layout.toLowerCase()))
        if (hit) { matches = [hit]; how = 'name' }
      } else {
        const m = looseBestT(r.name.replace(/^winter\s*-\s*/i, 'winter '), scanned, (t) => `${t.name} ${t.folder} ${t.layout ?? ''}`)
        if (m) { matches = [m]; how = 'name' }
      }
    }
    return { rec: r, type, matches, how, layoutNote }
  })
}

/** Season track pool: matched recommended tracks first (typed for the series), then the type-tagged pool with labelled fallbacks. */
export function seasonPool(seriesId: SeriesId, pool: PoolTrack[], sims: SimId[], overrides: Record<string, string> = {}, region?: RegionId, precomputed?: RecTrack[]): SeriesPool & { recommended: RecTrack[] } {
  const series = SERIES.find((s) => s.id === seriesId)!
  const recommended = precomputed ?? recTracksFor(seriesId, pool)
  const recTracks: PoolTrack[] = []
  for (const rt of recommended) for (const m of rt.matches) {
    if (!sims.includes(m.sim) || recTracks.some((t) => t.key === m.key) || !inRegion(m, region)) continue
    recTracks.push(overrides[m.key] ? { ...m, type: overrides[m.key] as TrackType, overridden: true } : { ...m, type: rt.how === 'stock' ? m.type : rt.type, note: `Recommended for ${series.short}${rt.rec.csp ? ' · needs CSP' : ''}` })
  }
  const base = poolForSeries(series, pool, sims, region)
  // v1.4.4: recommended tracks obey the circuit-only rules too (v1.5: and the class / length / AI rules). Stock tracks keep
  // their own type so a circuit recommended for a street series is still mixed in as a circuit.
  for (let i = recTracks.length - 1; i >= 0; i--) if (!suitableForSeries(recTracks[i], seriesId).ok) recTracks.splice(i, 1)
  const preferredRec = recTracks.filter((t) => series.trackTypes.includes(t.type))
  if (preferredRec.length >= 2 || (preferredRec.length && !base.usingFallback)) {
    const rest = base.usingFallback ? [] : base.tracks.filter((t) => !recTracks.some((r) => r.key === t.key))
    return { tracks: [...recTracks.filter((t) => series.trackTypes.includes(t.type)), ...rest], usingFallback: false, preferredMissing: [], recommended }
  }
  const merged = [...preferredRec, ...base.tracks.filter((t) => !preferredRec.some((r) => r.key === t.key))]
  // stock recommendations that are fallback types (e.g. Black Cat County for hot hatch) lead the fallback list
  const fbRec = recTracks.filter((t) => !series.trackTypes.includes(t.type))
  return { ...base, tracks: [...merged.filter((t) => series.trackTypes.includes(t.type)), ...fbRec, ...merged.filter((t) => !series.trackTypes.includes(t.type) && !fbRec.some((r) => r.key === t.key))], recommended }
}

/** Display names for ISO 3166-1 alpha-2 country codes used in recommended track metadata. */
export const COUNTRY_NAME: Record<string, string> = {
  GB: 'United Kingdom', IE: 'Ireland', FR: 'France', DE: 'Germany', IT: 'Italy', ES: 'Spain', PT: 'Portugal',
  BE: 'Belgium', NL: 'Netherlands', AT: 'Austria', CH: 'Switzerland', MC: 'Monaco', HU: 'Hungary', CZ: 'Czech Republic',
  SE: 'Sweden', PL: 'Poland', TR: 'Turkey', FI: 'Finland', DK: 'Denmark', NO: 'Norway', RO: 'Romania',
  US: 'United States', CA: 'Canada', MX: 'Mexico', BR: 'Brazil', AR: 'Argentina',
  BH: 'Bahrain', AE: 'UAE', SA: 'Saudi Arabia', QA: 'Qatar', AZ: 'Azerbaijan',
  JP: 'Japan', CN: 'China', MO: 'Macau', SG: 'Singapore', MY: 'Malaysia', KR: 'South Korea', TH: 'Thailand', ID: 'Indonesia',
  AU: 'Australia', NZ: 'New Zealand', ZA: 'South Africa', MA: 'Morocco'
}
export const countryLabel = (code?: string): string => (code ? COUNTRY_NAME[code.toUpperCase()] ?? code.toUpperCase() : 'Unknown')

/**
 * Uninstalled Assetto World recommended tracks, prioritised so circuits in the selected career region appear first.
 * For the International tier (or when no region is selected), every circuit is treated as in-region.
 */
export function missingRecTracksForRegion(recommended: RecTrack[], region?: RegionId): { inRegion: RecTrack[]; other: RecTrack[]; all: RecTrack[] } {
  const missing = recommended.filter((r) => !r.matches.length && !r.rec.stock && isAssettoWorldPage(r.rec.url))
  if (!region || region === 'international') return { inRegion: missing, other: [], all: missing }
  const areas = regionById(region)?.areas ?? []
  const inReg: RecTrack[] = []
  const other: RecTrack[] = []
  for (const r of missing) {
    const area = r.rec.region ?? areaOfCountry(r.rec.country)
    if (area && areas.includes(area)) inReg.push(r)
    else other.push(r)
  }
  return { inRegion: inReg, other, all: [...inReg, ...other] }
}

/** Distinct countries present in a series' recommended tracks, sorted by count desc then name asc. */
export function recTrackCountries(tracks: RecTrack[]): { code: string; name: string; region?: Area; count: number }[] {
  const map = new Map<string, { code: string; name: string; region?: Area; count: number }>()
  for (const t of tracks) {
    const code = t.rec.country?.toUpperCase()
    if (!code) continue
    const cur = map.get(code)
    if (cur) cur.count++
    else map.set(code, { code, name: countryLabel(code), region: t.rec.region ?? areaOfCountry(code), count: 1 })
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}
