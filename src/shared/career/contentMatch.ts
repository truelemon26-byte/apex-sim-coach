// Match catalogue cars and tracks to a scanned Assetto Corsa install.
// Folder ids, layout subfolders, Kunos ks_ prefixes, mod-pack prefixes and _v2 suffixes all count.
// A name fallback must match the model. Brand alone is never enough, and a known year must sit in the catalogue era.

export interface ScannedCar { id: string; name: string; sim?: string; year?: number; brand?: string }
export interface ScannedTrack { folder?: string; name: string; layout?: string; sim?: string }

const ALIASES: Record<string, string[]> = {
  'vin-lotus-25': ['ks_lotus_25'],
  'vin-lotus-49': ['lotus_49'],
  'vin-cobra-427': ['shelby_cobra_427sc'],
  'vin-porsche-904-6': ['ac_legends_gtc_porsche_904'],
  'rally-595': [],
  'vw-beetle': [],
}

const TRACK_ALIASES: Record<string, { folder: string; layout?: string }> = {
  'monza junior (1966)': { folder: 'ks_monza66', layout: 'junior' },
  'monza 1966 road': { folder: 'ks_monza66', layout: 'road' },
  'monza 1966 (wsc 10km)': { folder: 'ks_monza66', layout: 'wsc' },
  'nurburgring gp': { folder: 'ks_nurburgring', layout: 'layout_gp_a' },
  'nurburgring sprint': { folder: 'ks_nurburgring', layout: 'layout_sprint_a' },
  'targa florio (full circuit)': { folder: 'simtraxx_targa_florio', layout: 'full_circuit' },
  'spa-francorchamps 1966': { folder: 'spa_1966' },
  'rouen-les-essarts 1962': { folder: 'rouen_1962', layout: 'long' },
  'montjuic 1975': { folder: 'montjuich1975' },
  // Installed folders/layouts read from Liam's content/tracks on 1 Jan 2027.
  'reims-gueux 1950': { folder: 'rmi_reims1950' },
  'avus': { folder: 'avus' },
  'brooklands motor circuit': { folder: 'brooklands', layout: 'layout_long' },
  'daytona beach': { folder: 'aa_Daytona_Beach' },
  'spa-francorchamps 1938': { folder: 'rj_spa_1938' },
  'nordschleife 1967': { folder: '67nord' },
  'monaco 1966': { folder: 'monaco_1966' },
  'le mans 1967': { folder: 'rj_lemans_1967' },
  'brno 1965': { folder: 'gb_brno65' },
  'kyalami 1967': { folder: 'kyalami_1967' },
  'watkins glen 1967': { folder: 'glen_reworked' },
  'sebring 1970': { folder: 'seb70' },
  'long beach 1979': { folder: '79beach' },
  'dijon-prenois 1979': { folder: 'dijon-prenois1979', layout: 'gp' },
  'goodwood': { folder: 'goodwood_circuit', layout: 'dry' },
  'hockenheimring gp 1988': { folder: 'hockenheimring1988', layout: 'gp' },
  'paul ricard 1988': { folder: 'paul_ricard1988' },
  'adelaide 1988': { folder: 'adelaide_1988' },
  'hungaroring 1988': { folder: 'hungaroring1988' },
  'suzuka 1988 (no chicane)': { folder: 'suzuka1988', layout: 'no_chicane' },
  'jacarepagua 1988': { folder: 'jacarepagua1988' },
  'detroit 1988': { folder: 'detroit1988' },
}

const BRAND_WORDS = new Set([
  'alfa', 'romeo', 'aston', 'martin', 'mercedes', 'benz', 'chevrolet', 'chevy', 'jaguar', 'maserati',
  'ferrari', 'ford', 'bmw', 'porsche', 'lotus', 'toyota', 'nissan', 'honda', 'mazda', 'subaru',
  'volkswagen', 'vw', 'audi', 'mini', 'abarth', 'fiat', 'lancia', 'opel', 'vauxhall', 'renault',
  'peugeot', 'citroen', 'skoda', 'volvo', 'hyundai', 'lamborghini', 'mclaren', 'bugatti', 'cadillac',
  'shelby', 'lola', 'the', 'and', 'car', 'grand', 'prix', 'sports', 'roadster', 'spyder', 'coupe',
  'endurance', 'nascar', 'classic', 'tarmac', 'fantuzzi', 'uhlenhaut',
])

export function normContent(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
}

function stripFolder(id: string): string {
  return id.toLowerCase().replace(/^ks_/, '').replace(/_v\d+$/i, '').replace(/_s\d+$/i, '')
}

function folderHit(want: string, id: string): boolean {
  const a = want.toLowerCase()
  const b = id.toLowerCase()
  if (a === b) return true
  const sa = stripFolder(a)
  const sb = stripFolder(b)
  if (sa === sb) return true
  return b.endsWith('_' + a) || a.endsWith('_' + b) || sb.endsWith('_' + sa) || sa.endsWith('_' + sb)
}

function tokens(value: string): string[] {
  return normContent(value).split(' ').filter(Boolean)
}

/** Model tokens: everything that is not a manufacturer or a filler word. Single-letter codes such as D and C stay. */
export function modelTokens(name: string): string[] {
  return tokens(name).filter((t) => !BRAND_WORDS.has(t) && !/^(19|20)\d{2}$/.test(t))
}

function yearOf(car: ScannedCar): number | undefined {
  if (typeof car.year === 'number' && car.year >= 1930 && car.year <= 2030) return car.year
  const hit = `${car.name} ${car.id}`.match(/\b(19[3-9]\d|20[0-2]\d)\b/)
  return hit ? Number(hit[1]) : undefined
}

function eraWindow(era?: string): { start: number; end: number } | undefined {
  if (!era) return undefined
  const decade = era.match(/\b(19\d0|20\d0)s\b/)
  if (decade) {
    const start = Number(decade[1])
    return { start: start === 1950 ? 1946 : start, end: start + 9 }
  }
  const year = era.match(/\b(19[3-9]\d|20[0-2]\d)\b/)
  if (!year) return undefined
  const y = Number(year[1])
  const start = Math.floor(y / 10) * 10
  return { start: start === 1950 ? 1946 : start, end: start + 9 }
}

export function eraFits(want: { era?: string; eraBand?: string; name?: string }, car: ScannedCar): boolean {
  const window = eraWindow(want.eraBand || want.era || want.name)
  if (!window) return true
  const year = yearOf(car)
  if (!year) return true
  return year >= window.start && year <= window.end
}

function nameHit(want: string, car: ScannedCar): boolean {
  const model = modelTokens(want)
  if (!model.length) return false
  const hay = new Set([...tokens(car.name), ...tokens(car.id.replace(/[_-]+/g, ' '))])
  return model.every((token) => hay.has(token) || [...hay].some((part) => part.replace(/\//g, '') === token.replace(/\//g, '')))
}

export function carFolderIds(car: { id?: string; sims?: { sim: string; ids: string[] }[]; acFolderGuess?: string }): string[] {
  const ids = [...(ALIASES[car.id ?? ''] ?? [])]
  for (const sim of car.sims ?? []) if (sim.sim === 'ac') ids.push(...sim.ids)
  if (car.acFolderGuess) ids.push(car.acFolderGuess)
  return [...new Set(ids.map((id) => id.toLowerCase()))]
}

export function findInstalledCar(want: { id?: string; name: string; era?: string; eraBand?: string; sims?: { sim: string; ids: string[] }[]; acFolderGuess?: string }, cars: ScannedCar[]): ScannedCar | undefined {
  const ac = cars.filter((c) => !c.sim || c.sim === 'ac')
  const ids = carFolderIds(want)
  const byFolder = ac.find((c) => ids.some((id) => folderHit(id, c.id)) && eraFits(want, c))
  if (byFolder) return byFolder
  if (want.id === 'rally-595') return ac.find((c) => nameHit(want.name, c) && eraFits(want, c) && !/595ss|595 ss/i.test(c.id + ' ' + c.name))
  if (want.id === 'vw-beetle') return ac.find((c) => /beetle/i.test(c.id + ' ' + c.name) && /cup/i.test(c.id + ' ' + c.name) && eraFits(want, c))
  // Keep the original mod-name match so this card does not pick up the 2001 Vanquish.
  if (want.id === 'road-aston-vanquish-v12') return ac.find((c) => (nameHit('Aston Martin Vanquish V12', c) || normContent(c.name) === normContent(want.name)) && eraFits(want, c))
  return ac.find((c) => nameHit(want.name, c) && eraFits(want, c))
}


/** Years written in a track name, folder or layout. A name fallback must not treat a different year as the same track. */
function yearsOf(value: string): string[] {
  return [...new Set((value.match(/\b(?:19|20)\d{2}\b/g) ?? []))]
}

function yearsAgree(want: string, track: ScannedTrack): boolean {
  const wanted = yearsOf(want)
  const found = yearsOf([track.name, track.folder ?? '', track.layout ?? ''].join(' '))
  if (!wanted.length) return found.length === 0
  return wanted.every((y) => found.includes(y)) && found.every((y) => wanted.includes(y))
}

export function findInstalledTrack(want: { name: string; folder?: string; layout?: string }, tracks: ScannedTrack[]): ScannedTrack | undefined {
  const ac = tracks.filter((t) => !t.sim || t.sim === 'ac')
  const alias = Object.entries(TRACK_ALIASES).find(([name]) => normContent(name) === normContent(want.name))?.[1]
  const folder = (want.folder || alias?.folder || '').toLowerCase()
  const layout = (want.layout || alias?.layout || '').toLowerCase()
  if (folder) {
    const hits = ac.filter((t) => t.folder && folderHit(folder, t.folder))
    if (layout) {
      const exact = hits.find((t) => (t.layout ?? '').toLowerCase() === layout)
      if (exact) return exact
    } else if (hits[0]) return hits[0]
  }
  return ac.find((t) => nameHit(want.name, { id: t.folder ?? '', name: t.name }) && yearsAgree(want.name, t) && (!layout || !t.layout || t.layout.toLowerCase() === layout))
}

/** Layout that TRACK_ALIASES records for a career track name, if any. */
export function trackAliasLayout(name: string): string | undefined {
  return Object.entries(TRACK_ALIASES).find(([n]) => normContent(n) === normContent(name))?.[1].layout
}
