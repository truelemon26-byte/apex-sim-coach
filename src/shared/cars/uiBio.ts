// The fields Content Manager shows from a car's own ui/ui_car.json. Nothing is filled in when the file omits it.

export interface CurvePoint { rpm: number; value: number }
export interface CarBio {
  name?: string
  tags: string[]
  brand?: string
  class?: string
  country?: string
  year?: number
  parent?: string
  author?: string
  specs: { bhp?: string; torque?: string; weight?: string; pwratio?: string; topspeed?: string; acceleration?: string }
  description?: string
  torqueCurve: CurvePoint[]
  powerCurve: CurvePoint[]
}

const text = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined
  const s = v.trim()
  if (!s || /^(none|null|n\/a|undefined)$/i.test(s)) return undefined
  return s
}

/** <br> becomes a line break; other tags are dropped. The author's words are kept. */
export function stripHtml(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function curve(v: unknown): CurvePoint[] {
  if (!Array.isArray(v)) return []
  const out: CurvePoint[] = []
  for (const p of v) {
    if (!Array.isArray(p) || p.length < 2) continue
    const rpm = Number(p[0]), value = Number(p[1])
    if (Number.isFinite(rpm) && Number.isFinite(value) && rpm >= 0 && value >= 0) out.push({ rpm, value })
  }
  return out
}

/** Parse one ui_car.json object. Missing fields stay absent. */
export function parseUiCar(raw: unknown): CarBio {
  const o = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const specsIn = o.specs && typeof o.specs === 'object' ? o.specs as Record<string, unknown> : {}
  const spec = (k: string) => text(typeof specsIn[k] === 'number' ? String(specsIn[k]) : specsIn[k])
  const specs: CarBio['specs'] = {}
  for (const k of ['bhp', 'torque', 'weight', 'pwratio', 'topspeed', 'acceleration'] as const) {
    const v = spec(k)
    if (v) specs[k] = v
  }
  const yearN = typeof o.year === 'number' ? o.year : parseInt(String(o.year ?? ''), 10)
  const desc = text(o.description)
  const tags = Array.isArray(o.tags) ? o.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim()) : []
  return {
    name: text(o.name),
    tags,
    brand: text(o.brand),
    class: text(o.class),
    country: text(o.country),
    year: Number.isFinite(yearN) && yearN > 1800 && yearN < 2100 ? yearN : undefined,
    parent: text(o.parent),
    author: text(o.author),
    specs,
    description: desc ? stripHtml(desc) : undefined,
    torqueCurve: curve(o.torqueCurve),
    powerCurve: curve(o.powerCurve)
  }
}

/** Regional-indicator flag for a country name we already know. Unknown countries get no flag. */
const FLAGS: Record<string, string> = {
  germany: '🇩🇪', 'united kingdom': '🇬🇧', uk: '🇬🇧', england: '🇬🇧', scotland: '🇬🇧', wales: '🇬🇧', britain: '🇬🇧', 'great britain': '🇬🇧',
  france: '🇫🇷', italy: '🇮🇹', spain: '🇪🇸', japan: '🇯🇵', usa: '🇺🇸', 'united states': '🇺🇸', 'united states of america': '🇺🇸',
  australia: '🇦🇺', belgium: '🇧🇪', netherlands: '🇳🇱', sweden: '🇸🇪', austria: '🇦🇹', switzerland: '🇨🇭', canada: '🇨🇦', brazil: '🇧🇷',
  portugal: '🇵🇹', finland: '🇫🇮', norway: '🇳🇴', denmark: '🇩🇰', poland: '🇵🇱', china: '🇨🇳', 'south korea': '🇰🇷', korea: '🇰🇷',
  mexico: '🇲🇽', argentina: '🇦🇷', 'south africa': '🇿🇦', 'new zealand': '🇳🇿', ireland: '🇮🇪', 'czech republic': '🇨🇿', czechia: '🇨🇿'
}
export const countryFlag = (country?: string): string | undefined => country ? FLAGS[country.trim().toLowerCase()] : undefined
