// Step 1 of the Legends data build: download the current wikitext (plus revision id and coordinates)
// of every venue's English Wikipedia article into tools/legends/wiki-raw/<venue>.json.
// Run: node tools/legends/run.mjs fetch
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { VENUES } from '../../src/shared/legends/venues'

const OUT = join(__dirname, 'wiki-raw')
const UA = 'ApexSimCoach-build/1.2 (desktop app data build; contact: liam)'

export async function fetchWiki(force = false) {
  mkdirSync(OUT, { recursive: true })
  for (const v of VENUES) {
    if (!v.wiki) continue
    const file = join(OUT, `${v.id}.json`)
    if (existsSync(file) && !force) continue
    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=revisions|coordinates&rvprop=ids|content|timestamp&rvslots=main&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(v.wiki)}`
    let j: any = null
    for (let attempt = 0; attempt < 6 && !j; attempt++) {
      const res = await fetch(url, { headers: { 'User-Agent': UA } })
      const text = await res.text()
      try { j = JSON.parse(text) } catch { await new Promise((r) => setTimeout(r, 5000 * (attempt + 1))) }
    }
    if (!j) { console.log(`FAILED ${v.id}`); continue }
    const page = j?.query?.pages?.[0]
    if (!page || page.missing) { console.log(`MISSING ${v.id}: ${v.wiki}`); writeFileSync(file, JSON.stringify({ missing: true, title: v.wiki })); continue }
    const rev = page.revisions?.[0]
    writeFileSync(file, JSON.stringify({
      title: page.title, pageid: page.pageid, revid: rev?.revid, timestamp: rev?.timestamp,
      coordinates: page.coordinates?.[0] ? { lat: page.coordinates[0].lat, lon: page.coordinates[0].lon } : null,
      fetchedAt: new Date().toISOString(), wikitext: rev?.slots?.main?.content ?? ''
    }))
    console.log(`ok ${v.id} -> ${page.title} rev ${rev?.revid}`)
    await new Promise((r) => setTimeout(r, 1500))
  }
}
