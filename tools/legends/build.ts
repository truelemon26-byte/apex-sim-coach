// Step 4: assemble the bundled Legends data (src/shared/legends/legends.json + outlines.json) from the
// downloaded Wikipedia revisions and OSM geometry. Never invents a value: a card gets a record only
// when its catalogue entry names an infobox layout that exists in the fetched revision and that
// layout lists a race lap record.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { VENUES, venueById, wikiUrl } from '../../src/shared/legends/venues'
import { SIM_LAYOUTS } from '../../src/shared/legends/catalogue'
import { parseInfoboxLayouts, type WikiLayout } from '../../src/shared/legends/infobox'
import { outlineFor, type Outline } from './outlines'
import type { LegendCard, LegendsData } from '../../src/shared/legends/types'

const RAW = join(__dirname, 'wiki-raw')
const OSM = join(__dirname, 'osm-raw')
const SHARED = join(__dirname, '../../src/shared/legends')

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function buildData() {
  const wiki = new Map<string, { title: string; revid: number; timestamp: string; fetchedAt: string; layouts: WikiLayout[] }>()
  for (const v of VENUES) {
    const f = join(RAW, `${v.id}.json`)
    if (!v.wiki || !existsSync(f)) continue
    const j = JSON.parse(readFileSync(f, 'utf8'))
    if (j.missing) continue
    wiki.set(v.id, { title: j.title, revid: j.revid, timestamp: j.timestamp, fetchedAt: j.fetchedAt, layouts: parseInfoboxLayouts(j.wikitext) })
  }
  const errors: string[] = []
  const cards = new Map<string, LegendCard>()
  for (const sl of SIM_LAYOUTS) {
    const v = venueById(sl.venue)
    if (!v) { errors.push(`${sl.sim}:${sl.ids[0]} unknown venue ${sl.venue}`); continue }
    const w = wiki.get(v.id)
    let wl: WikiLayout | undefined
    if (sl.wiki) {
      wl = w?.layouts.find((l) => l.label === sl.wiki)
      if (!wl) { errors.push(`${sl.sim}:${sl.ids[0]} → "${sl.wiki}" not found in ${w?.title ?? v.id}`); continue }
    }
    const key = wl ? `${v.id}|${wl.label}` : `${v.id}|sim:${slug(sl.layout ?? 'main')}`
    let card = cards.get(key)
    if (!card) {
      const layoutName = wl ? wl.label.replace(/\s*\([^)]*\d{4}[^)]*\)/g, '').replace(/\s+/g, ' ').trim() : sl.layout ?? 'Main layout'
      const era = wl?.from ? `${wl.from}–${wl.to === 9999 ? 'present' : wl.to}` : undefined
      const reason = v.fictional ? 'Fictional circuit — there is no real-world lap record.'
        : v.kind === 'kart' ? 'Karting layout — no documented car lap record.'
        : v.kind === 'rallycross' ? 'Rallycross / dirt layout — no documented circuit lap record.'
        : v.kind === 'hillclimb' ? 'Hill climb — timed runs, not laps.'
        : v.kind === 'drift' || v.kind === 'drag' ? 'Not a lap circuit.'
        : !w ? 'No Wikipedia lap-record source found for this venue.'
        : !wl ? 'This sim layout isn’t one of the documented layouts (variant, bypass or era not listed), so no record can be verified.'
        : !wl.record ? 'Wikipedia lists this layout but no race lap record for it.'
        : undefined
      card = {
        id: slug(`${v.id}-${wl ? wl.label : sl.layout ?? 'main'}`).slice(0, 80),
        venue: v.id, venueName: v.name, country: v.country, layoutName, era, wikiLayout: wl?.label,
        lengthM: wl?.lengthKm ? Math.round(wl.lengthKm * 1000) : sl.len,
        lengthSource: wl?.lengthKm ? 'wikipedia' : sl.len ? 'published' : undefined,
        fictional: !!v.fictional, kind: v.kind ?? 'circuit',
        record: wl?.record && w ? {
          ...wl.record, type: 'Race lap record',
          source: { title: w.title, url: wikiUrl(w.title), revid: w.revid, permalink: `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(w.title.replace(/ /g, '_'))}&oldid=${w.revid}`, retrieved: w.fetchedAt.slice(0, 10) }
        } : null,
        noRecordReason: wl?.record ? undefined : reason,
        sims: [], outline: null
      }
      cards.set(key, card)
    }
    card.sims.push({ sim: sl.sim, layout: sl.layout, ids: sl.ids, len: sl.len })
  }

  // Outlines from OSM, for current layouts only (OSM holds today's roads, so historic layouts get none)
  const outlines: Record<string, Outline & { source: string }> = {}
  for (const card of cards.values()) {
    const f = join(OSM, `${card.venue}.json`)
    if (!existsSync(f) || card.fictional || !card.lengthM) continue
    const wl = card.wikiLayout ? wiki.get(card.venue)?.layouts.find((l) => l.label === card.wikiLayout) : undefined
    const current = wl ? (wl.to ?? 9999) >= 2019 : !/\b(19\d\d|historic|vintage|classic|old)\b/i.test(card.layoutName)
    if (!current) continue
    const osm = JSON.parse(readFileSync(f, 'utf8'))
    const okey = `${card.venue}:${card.lengthM}`
    if (!outlines[okey]) {
      const o = outlineFor(osm.ways, osm.center, card.lengthM)
      if (!o) continue
      outlines[okey] = { ...o, source: 'osm' }
    }
    card.outline = okey
  }

  const list = [...cards.values()].sort((a, b) => a.venueName.localeCompare(b.venueName) || (b.lengthM ?? 0) - (a.lengthM ?? 0))
  const data: LegendsData = {
    generatedAt: new Date().toISOString().slice(0, 10),
    attribution: {
      records: 'Lap records: English Wikipedia circuit articles (race lap record fields of the infobox), text available under CC BY-SA 4.0. Each record links to the exact revision used.',
      outlines: 'Layout outlines drawn by Apex from OpenStreetMap raceway geometry — © OpenStreetMap contributors, ODbL 1.0.'
    },
    cards: list
  }
  writeFileSync(join(SHARED, 'legends.json'), JSON.stringify(data, null, 1))
  writeFileSync(join(SHARED, 'outlines.json'), JSON.stringify(outlines))
  const withRec = list.filter((c) => c.record).length
  console.log(`cards ${list.length}: ${withRec} with verified record, ${list.length - withRec} without; outlines ${Object.keys(outlines).length} (cards with outline ${list.filter((c) => c.outline).length})`)
  if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exitCode = 1 }
  return data
}
