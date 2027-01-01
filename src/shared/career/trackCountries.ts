// Tracks tab (2027-01-01): countries of the installed Assetto Corsa tracks, and the tracks the app knows in each
// country that are not installed. Countries come only from data: the ui_track.json "country" the track scanner
// stores on each library entry, the recommended list's country, and the stock calendar table. Nothing is inferred
// from a track's name.
import type { TrackEntry } from '../tracklib/library'
import { countryCode } from './regions'
import { COUNTRY_NAME, RECS, recSourceId, recTracksFor, type Rec, type RecTrack } from './recommended'
import { SERIES } from './catalog'
import { STOCK_TRACKS, buildPool } from './tracks'
import { VINTAGE_CUPS } from './vintage'
import { findInstalledTrack } from './contentMatch'
import { careerSeasonLayouts, careerTrackEntries, fixedCareerTracks, type TracksCareer } from './careerTrackUsage'

export interface InstalledLayoutInfo {
  key: string
  layout?: string
  layoutName?: string
  name: string
  lengthM?: number
  lengthRaw?: string
  lengthSuspect?: string
  pitboxes?: number
  city?: string
  description?: string
  author?: string
  tags?: string[]
  run?: string
}

export interface InstalledTrackInfo {
  folder: string
  name: string
  /** Raw ui_track.json country as scanned. */
  countryRaw?: string
  /** Normalised ISO alpha-2 code, undefined when missing or unknown. */
  code?: string
  isMod?: boolean
  layouts: InstalledLayoutInfo[]
}

export interface MissingTrackInfo {
  id: string
  name: string
  code: string
  url?: string
  sources: ('recommended' | 'calendar' | 'vintage' | 'special' | 'endurance' | 'sponsor')[]
  stock: boolean
}

export interface CountryGroup {
  code: string
  name: string
  installed: InstalledTrackInfo[]
  missing: MissingTrackInfo[]
}

export interface TracksTabData {
  countries: CountryGroup[]
  /** Installed AC track folders whose ui_track.json country is missing or not recognised. */
  unknown: InstalledTrackInfo[]
  installedFolders: number
  /** Career tracks whose event definitions name no layout; all of their layouts are shown. */
  unspecifiedLayouts: string[]
}

/** Display name for a country code: the app's recommended-list names first, then the system region names. */
export function countryDisplayName(code: string): string {
  const known = COUNTRY_NAME[code.toUpperCase()]
  if (known) return known
  try {
    const n = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en-GB'], { type: 'region' }).of(code.toUpperCase()) : undefined
    return n && n !== code.toUpperCase() ? n : code.toUpperCase()
  } catch { return code.toUpperCase() }
}

/** Normalised country code, or undefined when the text is blank or not a country the app recognises. */
export function trackCountryCode(raw?: string | null): string | undefined {
  const code = countryCode(raw)
  if (!code) return undefined
  // countryCode passes any two capital letters through; only accept codes that name a real region.
  if (!/^[A-Z]{2}$/.test(code)) return undefined
  try {
    const n = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }).of(code)
    return n && n !== 'Unknown Region' ? code : undefined
  } catch { return code }
}

const isAcInstalled = (e: TrackEntry) => e.sim === 'ac' && !!e.folder && (e.source === 'scanned' || e.source === 'mod')

/** Installed AC tracks, one per folder, with every scanned layout. */
export function installedAcTracks(entries: TrackEntry[]): InstalledTrackInfo[] {
  const byFolder = new Map<string, InstalledTrackInfo>()
  for (const e of entries) {
    if (!isAcInstalled(e)) continue
    const folder = e.folder!
    let t = byFolder.get(folder)
    if (!t) { t = { folder, name: e.name, isMod: e.isMod, layouts: [] }; byFolder.set(folder, t) }
    if (!t.countryRaw && e.country) t.countryRaw = e.country
    if (!t.code) t.code = trackCountryCode(e.country)
    t.layouts.push({
      key: e.key, layout: e.layout, layoutName: e.layoutName, name: e.name, lengthM: e.lengthM, lengthRaw: e.lengthRaw, lengthSuspect: e.lengthSuspect,
      pitboxes: e.pitboxes, city: e.city, description: e.description, author: e.author, tags: e.tags, run: e.run
    })
  }
  return [...byFolder.values()].sort((a, b) => a.name.localeCompare(b.name))
}

interface VintageTrack { kind: string; name: string; url: string; folder?: string; layout?: string; stock?: boolean }

let stockCareerFolders: Set<string> | undefined

/** Every track the app knows that is not installed, with a country taken only from the app's data. */
export function missingKnownTracks(entries: TrackEntry[]): { missing: MissingTrackInfo[]; unknownCountry: { name: string; source: string }[] } {
  const ac = entries.filter((e) => e.sim === 'ac')
  const pool = buildPool(entries)
  const out = new Map<string, MissingTrackInfo>()
  const unknownCountry: { name: string; source: string }[] = []
  const add = (m: MissingTrackInfo) => {
    const k = (m.url ? m.url.toLowerCase() + '|' : '') + m.name.toLowerCase().replace(/\s*\(stock\)\s*$/, '')
    const prev = out.get(k)
    if (prev) { for (const s of m.sources) if (!prev.sources.includes(s)) prev.sources.push(s); if (!prev.url && m.url) prev.url = m.url; return }
    out.set(k, m)
  }

  // Recommended list (career-mods.json), matched to the install the same way the season planner matches it.
  const recs = new Map<string, { rec: Rec; installed: boolean }>()
  // Clubs share their parent series' recommended list; matches depend on that list, not on the club.
  const bySource = new Map<string, RecTrack[]>()
  for (const s of SERIES) {
    const source = recSourceId(s.id)
    if (!bySource.has(source)) bySource.set(source, recTracksFor(s.id, pool))
    for (const r of bySource.get(source)!) {
      const k = r.rec.url + '|' + r.rec.name
      const prev = recs.get(k)
      if (!prev) recs.set(k, { rec: r.rec, installed: r.matches.length > 0 })
      else if (r.matches.length) prev.installed = true
    }
  }
  for (const { rec, installed } of recs.values()) {
    // The recommended matcher only looks at mod tracks for non-stock rows, so a stock track listed as a mod row
    // (e.g. "Brands Hatch - GP", "Laguna Seca") is also checked with the app's installed-track matcher.
    if (installed || findInstalledTrack({ name: rec.cleanName }, ac)) continue
    const code = trackCountryCode(rec.country)
    if (!code) { unknownCountry.push({ name: rec.cleanName, source: 'recommended' }); continue }
    add({ id: 'rec:' + rec.url + '|' + rec.name, name: rec.cleanName, code, url: rec.stock ? undefined : rec.url || undefined, sources: ['recommended'], stock: rec.stock })
  }

  const fixed = fixedCareerTracks()
  stockCareerFolders ??= new Set(careerSeasonLayouts([], undefined, 'all').map((t) => t.folder.toLowerCase()))
  const stockUsed = new Set(stockCareerFolders)
  for (const t of fixed) {
    if (t.folder) stockUsed.add(t.folder.toLowerCase())
    else {
      const hit = findInstalledTrack(t, STOCK_TRACKS)
      if (hit?.folder) stockUsed.add(hit.folder.toLowerCase())
    }
  }

  // Calendar stock table (AC): a career stock track whose folder is not in the scan.
  const folders = new Set(ac.map((e) => (e.folder ?? '').toLowerCase()))
  const scannedAc = ac.some((e) => e.source === 'scanned' || e.source === 'mod')
  if (scannedAc) {
    const seenStock = new Set<string>()
    for (const t of STOCK_TRACKS) {
      if (t.sim !== 'ac' || !stockUsed.has(t.folder.toLowerCase()) || seenStock.has(t.folder.toLowerCase())) continue
      seenStock.add(t.folder.toLowerCase())
      if (folders.has(t.folder.toLowerCase())) continue
      const code = trackCountryCode(t.country)
      if (!code) { unknownCountry.push({ name: t.name, source: 'calendar' }); continue }
      add({ id: 'stock:' + t.folder, name: t.name, code, sources: ['calendar'], stock: true })
    }
  }

  // Vintage cups.
  const recByUrl = new Map<string, Rec>()
  for (const r of RECS) if (r.kind === 'track' && r.url) recByUrl.set(r.url.toLowerCase(), r)
  const seenV = new Set<string>()
  for (const cup of VINTAGE_CUPS as { tracks: VintageTrack[] }[]) {
    for (const t of cup.tracks) {
      if (t.kind !== 'track') continue
      const k = t.name + '|' + (t.folder ?? '')
      if (seenV.has(k)) continue
      seenV.add(k)
      if (findInstalledTrack(t, ac)) continue
      const stock = t.folder ? STOCK_TRACKS.find((s) => s.sim === 'ac' && s.folder === t.folder) : undefined
      const rec = t.url ? recByUrl.get(t.url.toLowerCase()) : undefined
      const code = trackCountryCode(stock?.country) ?? trackCountryCode(rec?.country)
      if (!code) { unknownCountry.push({ name: t.name, source: 'vintage' }); continue }
      add({ id: 'vin:' + k, name: t.name, code, url: t.url || undefined, sources: ['vintage'], stock: !!t.stock })
    }
  }
  // Special series and other fixed career events not already listed above.
  for (const t of fixed) {
    if (t.source === 'vintage') continue
    if (findInstalledTrack(t, ac)) continue
    const stock = t.folder ? STOCK_TRACKS.find((x) => x.sim === 'ac' && x.folder === t.folder) : undefined
    const stockHit = stock ?? (findInstalledTrack(t, STOCK_TRACKS) as (typeof STOCK_TRACKS)[number] | undefined)
    if (t.stock && stockHit && folders.has(stockHit.folder.toLowerCase())) continue
    const duplicate = [...out.values()].find((m) =>
      m.name.toLowerCase() === t.name.toLowerCase() || (!!t.url && !!m.url && m.url.toLowerCase() === t.url.toLowerCase()) ||
      (!!stockHit && m.id === 'stock:' + stockHit.folder))
    if (duplicate) {
      if (!duplicate.sources.includes(t.source)) duplicate.sources.push(t.source)
      continue
    }
    const rec = t.url ? recByUrl.get(t.url.toLowerCase()) : undefined
    const code = trackCountryCode(stockHit?.country) ?? trackCountryCode(rec?.country)
    if (!code) { unknownCountry.push({ name: t.name, source: t.source }); continue }
    add({ id: t.source + ':' + t.name + '|' + (t.folder ?? ''), name: t.name, code, url: t.stock ? undefined : t.url || undefined, sources: [t.source], stock: !!t.stock || !!stockHit })
  }
  return { missing: [...out.values()], unknownCountry }
}

export function buildTracksTab(entries: TrackEntry[], career?: TracksCareer): TracksTabData {
  const careerData = careerTrackEntries(entries, career)
  // Group only the career layouts, so a country flag needs at least one installed career track.
  const installed = installedAcTracks(careerData.entries)
  const groups = new Map<string, CountryGroup>()
  const group = (code: string) => { let g = groups.get(code); if (!g) { g = { code, name: countryDisplayName(code), installed: [], missing: [] }; groups.set(code, g) } return g }
  const unknown: InstalledTrackInfo[] = []
  for (const t of installed) { if (t.code) group(t.code).installed.push(t); else unknown.push(t) }
  // Missing career tracks only appear under a country that already has an installed career track (the hero page shows those flags).
  for (const m of missingKnownTracks(entries).missing) groups.get(m.code)?.missing.push(m)
  const countries = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name))
  for (const c of countries) c.missing.sort((a, b) => a.name.localeCompare(b.name))
  return { countries, unknown, installedFolders: installed.length, unspecifiedLayouts: careerData.unspecifiedLayouts }
}
