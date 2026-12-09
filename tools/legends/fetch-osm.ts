// Step 2: download OpenStreetMap raceway geometry (highway=raceway ways) around each venue from the
// OSM API (data © OpenStreetMap contributors, ODbL). Saved to tools/legends/osm-raw/<venue>.json as
// { ways: [{ id, tags, pts: [[lat, lon], ...] }] }.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { VENUES } from '../../src/shared/legends/venues'
import { parseInfoboxLayouts } from '../../src/shared/legends/infobox'

const RAW = join(__dirname, 'wiki-raw')
const OUT = join(__dirname, 'osm-raw')
const UA = 'ApexSimCoach-build/1.2 (desktop app data build)'

interface OsmWay { id: number; tags: Record<string, string>; pts: [number, number][] }

function parseOsmXml(xml: string): OsmWay[] {
  const nodes = new Map<string, [number, number]>()
  for (const m of xml.matchAll(/<node id="(\d+)"[^>]*?lat="([-\d.]+)" lon="([-\d.]+)"/g)) nodes.set(m[1], [+m[2], +m[3]])
  const ways: OsmWay[] = []
  for (const m of xml.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) {
    const body = m[2]
    const tags: Record<string, string> = {}
    for (const t of body.matchAll(/<tag k="([^"]*)" v="([^"]*)"\/>/g)) tags[t[1]] = t[2].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    if (tags.highway !== 'raceway') continue
    const pts = [...body.matchAll(/<nd ref="(\d+)"\/>/g)].map((n) => nodes.get(n[1])).filter(Boolean) as [number, number][]
    if (pts.length > 1) ways.push({ id: +m[1], tags, pts })
  }
  return ways
}

async function getBox(minLon: number, minLat: number, maxLon: number, maxLat: number, depth = 0): Promise<OsmWay[]> {
  const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${minLon.toFixed(5)},${minLat.toFixed(5)},${maxLon.toFixed(5)},${maxLat.toFixed(5)}`
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.status === 400 || res.status === 509 || (res.status === 200 && false)) break
    if (res.ok) return parseOsmXml(await res.text())
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)))
  }
  if (depth > 3) return []
  // too many nodes / area too large: split into quadrants
  const mx = (minLon + maxLon) / 2, my = (minLat + maxLat) / 2
  const parts = await Promise.all([
    getBox(minLon, minLat, mx, my, depth + 1), getBox(mx, minLat, maxLon, my, depth + 1),
    getBox(minLon, my, mx, maxLat, depth + 1), getBox(mx, my, maxLon, maxLat, depth + 1)
  ])
  const byId = new Map<number, OsmWay>()
  for (const w of parts.flat()) { const e = byId.get(w.id); if (!e || e.pts.length < w.pts.length) byId.set(w.id, w) }
  return [...byId.values()]
}

/** Parses the first {{Coord|d|m|s|N|d|m|s|E}} (or decimal) template in the article. */
export function coordFromWikitext(w: string): { lat: number; lon: number } | null {
  const m = w.match(/\{\{\s*coord\s*\|([^}]*)\}\}/i)
  if (!m) return null
  const parts = m[1].split('|').map((x) => x.trim()).filter((x) => x && !x.includes('=') && !x.includes(':'))
  const hemi = parts.findIndex((x) => /^[NS]$/i.test(x))
  if (hemi < 0) { const [a, b] = parts.map(Number); return Number.isFinite(a) && Number.isFinite(b) ? { lat: a, lon: b } : null }
  const dms = (xs: string[]) => xs.reduce((acc, x, i) => acc + (+x || 0) / Math.pow(60, i), 0)
  const lat = dms(parts.slice(0, hemi)) * (/S/i.test(parts[hemi]) ? -1 : 1)
  const rest = parts.slice(hemi + 1)
  const ew = rest.findIndex((x) => /^[EW]$/i.test(x))
  if (ew < 0) return null
  const lon = dms(rest.slice(0, ew)) * (/W/i.test(rest[ew]) ? -1 : 1)
  return { lat, lon }
}

export async function fetchOsm(force = false) {
  mkdirSync(OUT, { recursive: true })
  for (const v of VENUES) {
    const rawFile = join(RAW, `${v.id}.json`)
    if (!existsSync(rawFile)) continue
    const out = join(OUT, `${v.id}.json`)
    if (existsSync(out) && !force) continue
    const raw = JSON.parse(readFileSync(rawFile, 'utf8'))
    if (!raw.coordinates) raw.coordinates = coordFromWikitext(raw.wikitext)
    if (!raw.coordinates) { console.log(`no coords ${v.id}`); continue }
    const layouts = parseInfoboxLayouts(raw.wikitext)
    const maxKm = Math.max(2, ...layouts.filter((l) => (l.to ?? 9999) >= 1990).map((l) => l.lengthKm ?? 0).filter((x) => x < 30))
    const rKm = Math.min(Math.max(maxKm / 2.6, 1.6), 9)
    const dLat = rKm / 111, dLon = rKm / (111 * Math.cos((raw.coordinates.lat * Math.PI) / 180))
    const { lat, lon } = raw.coordinates
    // split big areas up front (OSM API limit is 0.25 deg² and 50k nodes)
    const n = rKm > 5 ? 3 : rKm > 3 ? 2 : 1
    const ways: OsmWay[] = []
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = lon - dLon + (2 * dLon * i) / n, b = lat - dLat + (2 * dLat * j) / n
      ways.push(...await getBox(a, b, a + (2 * dLon) / n, b + (2 * dLat) / n))
      await new Promise((r) => setTimeout(r, 600))
    }
    const byId = new Map<number, OsmWay>()
    for (const w of ways) { const e = byId.get(w.id); if (!e || e.pts.length < w.pts.length) byId.set(w.id, w) }
    writeFileSync(out, JSON.stringify({ venue: v.id, center: raw.coordinates, rKm, fetchedAt: new Date().toISOString(), ways: [...byId.values()] }))
    console.log(`osm ${v.id}: ${byId.size} raceway ways (r=${rKm.toFixed(1)} km)`)
  }
}
