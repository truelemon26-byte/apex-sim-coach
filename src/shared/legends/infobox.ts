// Parser for the lap-record fields of Wikipedia's {{Infobox race track}} template.
// Fields per layout: layout, length_km, record_time, record_driver, record_car, record_year,
// record_class — the first layout has no suffix, later ones use 2, 3, ... (layout2, record_time2, ...).

export interface WikiRecord { time: string; seconds: number; driver: string; car: string; year: string; class: string }
export interface WikiLayout {
  index: number
  label: string
  /** Era parsed from the label, e.g. "(2003–present)" → 2003..9999. Undefined when the label has no years. */
  from?: number
  to?: number
  lengthKm?: number
  record?: WikiRecord
}

/** Extracts the {{Infobox race track ...}} block (balanced braces). */
export function infoboxBlock(wikitext: string): string | null {
  const start = wikitext.search(/\{\{\s*(?:Infobox[ _])?(race[ _]track|motorsport[ _]venue|racetrack)\s*[|\n]/i)
  if (start < 0) return null
  let depth = 0
  for (let i = start; i < wikitext.length - 1; i++) {
    if (wikitext[i] === '{' && wikitext[i + 1] === '{') { depth++; i++ }
    else if (wikitext[i] === '}' && wikitext[i + 1] === '}') { depth--; i++; if (depth === 0) return wikitext.slice(start, i + 1) }
  }
  return null
}

/** Splits the template body into top-level "| key = value" params (ignores pipes inside [[ ]] / {{ }}). */
export function params(block: string): Record<string, string> {
  const body = block.replace(/^\{\{[^|]*/, '').replace(/\}\}$/, '')
  const out: Record<string, string> = {}
  let depthC = 0, depthS = 0, cur = ''
  const parts: string[] = []
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2)
    if (two === '{{') { depthC++; cur += two; i++; continue }
    if (two === '}}') { depthC--; cur += two; i++; continue }
    if (two === '[[') { depthS++; cur += two; i++; continue }
    if (two === ']]') { depthS--; cur += two; i++; continue }
    if (body[i] === '|' && depthC === 0 && depthS === 0) { parts.push(cur); cur = ''; continue }
    cur += body[i]
  }
  parts.push(cur)
  for (const p of parts) {
    const eq = p.indexOf('=')
    if (eq < 0) continue
    const k = p.slice(0, eq).trim().toLowerCase()
    if (k) out[k] = p.slice(eq + 1).trim()
  }
  return out
}

/** Wikitext → plain text: links, flag icons, refs, comments, templates and HTML removed. */
export function plain(v: string | undefined): string {
  if (!v) return ''
  let s = v
  s = s.replace(/<!--[\s\S]*?-->/g, '')
  s = s.replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '')
  s = s.replace(/\{\{\s*(flagicon|flagdeco|flag icon|flagcountry)[^}]*\}\}/gi, '')
  s = s.replace(/\{\{\s*(nowrap|nobr|small)\s*\|([^{}]*)\}\}/gi, '$2')
  s = s.replace(/\{\{\s*lang\s*\|[^|}]*\|([^{}|]*)[^{}]*\}\}/gi, '$1')
  s = s.replace(/\{\{\s*(ill|interlanguage link)\s*\|([^|}]*)[^}]*\}\}/gi, '$2')
  s = s.replace(/\{\{\s*sortname\s*\|([^|}]*)\|([^|}]*)[^}]*\}\}/gi, '$1 $2')
  for (let i = 0; i < 3; i++) s = s.replace(/\{\{[^{}]*\}\}/g, '')
  s = s.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
  s = s.replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1')
  s = s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
  s = s.replace(/'''?/g, '').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–')
  return s.replace(/\s+/g, ' ').trim()
}

/** "1:12.276" → 72.276; "0:38.032" → 38.032; "58.274" → 58.274. */
export function parseLapTime(t: string): number | null {
  const m = t.trim().match(/^(?:(\d+):)?(\d{1,2}(?:\.\d+)?)$/)
  if (!m) return null
  const v = (m[1] ? parseInt(m[1], 10) * 60 : 0) + parseFloat(m[2])
  return Number.isFinite(v) && v > 0 ? v : null
}

export function parseEra(label: string): { from?: number; to?: number } {
  label = label.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+/g, '')
  const m = label.match(/\((?:[^()]*?)?(\d{4})\s*[–—-]\s*(present|\d{4}|)\s*\)/i) ?? label.match(/(\d{4})\s*[–—-]\s*(present|\d{4})/i)
  if (m) return { from: +m[1], to: !m[2] || /present/i.test(m[2]) ? 9999 : +m[2] }
  const single = label.match(/\((\d{4})\)/)
  if (single) return { from: +single[1], to: +single[1] }
  return {}
}

export function parseInfoboxLayouts(wikitext: string): WikiLayout[] {
  const block = infoboxBlock(wikitext)
  if (!block) return []
  const p = params(block)
  const out: WikiLayout[] = []
  for (let i = 1; i <= 30; i++) {
    const sfx = i === 1 ? (p['layout1'] !== undefined || p['record_time1'] !== undefined ? '1' : '') : String(i)
    const label = plain(p[`layout${sfx}`]).replace(/\s*class=[^|]*\|\s*\d+px/g, '').replace(/\s*\d+px\b/g, '').trim()
    const lenRaw = plain(p[sfx === '' ? 'length_km' : `length${sfx}_km`] ?? p[`length_km${sfx}`])
    const timeRaw = plain((p[`record_time${sfx}`] ?? '').replace(/<br\s*\/?>[\s\S]*$/i, ''))
    const time = (timeRaw.match(/^\s*(\d{1,2}:\d{2}(?:[.,]\d{1,4})?|\d{1,2}[.,]\d{1,4})\b/)?.[1] ?? '').replace(',', '.')
    if (!label && !lenRaw && !time) { if (i > 1) continue; else continue }
    const lengthKm = parseFloat(lenRaw.replace(',', '.')) || undefined
    const seconds = time ? parseLapTime(time) : null
    const rec: WikiRecord | undefined = time && seconds
      ? { time, seconds, driver: plain(p[`record_driver${sfx}`]), car: plain(p[`record_car${sfx}`]), year: plain(p[`record_year${sfx}`]), class: plain(p[`record_class${sfx}`]) }
      : undefined
    out.push({ index: i, label: label || (i === 1 ? 'Main circuit' : `Layout ${i}`), ...parseEra(label), lengthKm, record: rec })
  }
  return out
}
