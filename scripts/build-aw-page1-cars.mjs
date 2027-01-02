// Build career catalogue rows from audited Assetto World page-1 crawls.
// Inputs live outside the repo under /tmp/aw-crawl. Output is src/shared/career/awPage1.ts
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = '/tmp/aw-crawl'
const matched = JSON.parse(readFileSync(join(root, 'matched.json'), 'utf8'))
const existing = JSON.parse(readFileSync(join(root, 'existing.json'), 'utf8'))

const folderOwner = new Map()
const urlOwner = new Map()
for (const car of existing) {
  for (const folder of car.folders || []) folderOwner.set(String(folder).toLowerCase(), car.id)
  if (car.url) urlOwner.set(String(car.url).replace(/\/$/, '').toLowerCase(), car.id)
}

const RIP = /(base model\s*[-:]\s*(?:gt\s*[67]|gran turismo|forza|gta|fh\s*\d)|model\s*[-:]\s*(?:gran turismo\s*\d|gt\s*[67]|forza|gta)|model from\s*:?\s*(?:the crew|forza|gran turismo|gt\s*[67]|nfs|fm4|dirt rally|rbr|grid)|conversion from\s+(?:forza|gran turismo|gt)|converted from\s+(?:rbr|dirt rally|forza|gran turismo|gt)|3d shell:\s*forza|3d:\s*forza|3d model from\s+(?:dirt rally|rbr|forza|gran turismo|gt)|detail base\s*:\s*gran turismo|ripped model|turn 10 studios\s*\(forza\)|gta v conversion|modelo do gta|gta mod|original model from nfs|model from fm4|from gt[67]\b|polyphony digital|csr\s*2|the crew\s*2|model:\s*turn 10|rbr evolution|3d model and other parts:\s*grid)/i
const LEAK = /\b(paid mod|this is a leak|leaked paid|leaked google drive)\b/i

function slugId(hero, url) {
  const slug = url.split('/').pop()
  const brand = hero.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return `aw-${brand}-${slug}`.slice(0, 80)
}

function seriesFor(row, audit) {
  const klass = `${row.class} ${audit.class || ''} ${row.body} ${row.title}`.toLowerCase()
  if (/kart/.test(klass) || row.hero === 'Go Karts') return 'kart'
  if (/formula|open-wheel|f1|single-seater/.test(klass) && /formula 1|\bf1\b/.test(klass)) return 'f1'
  if (/formula|open-wheel/.test(klass)) return 'formula'
  if (/rally/.test(klass)) return 'rally'
  if (/gt3|gt2|gte|group gt|class: gt\b|\bgt\b/.test(klass) && /gt/.test(klass)) return 'gt3'
  if (/prototype|lmp|lmdh|lmh/.test(klass)) return 'endurance'
  if (/pickup/.test(klass)) return 'pickup'
  if (/suv|crossover/.test(klass)) return 'suv'
  if (/drift/.test(klass)) return 'hothatch'
  return 'hothatch'
}

function klassFor(row, audit) {
  const text = `${row.class} ${audit.class || ''} ${row.title}`.toLowerCase()
  if (/kart/.test(text)) return 'kart'
  if (/drift/.test(text)) return 'drift'
  if (/gt3/.test(text)) return 'gt3'
  if (/gt4/.test(text)) return 'gt4'
  if (/formula|open-wheel|f1/.test(text)) return 'formula'
  if (/touring|tcr/.test(text)) return 'touring'
  if (/supercar|super/.test(text)) return 'road-sport'
  return 'road'
}

function bodyFor(row) {
  const body = `${row.body || ''}`.toLowerCase()
  if (/kart/.test(body) || row.hero === 'Go Karts') return 'kart'
  if (/single-seater|formula/.test(body)) return 'formula'
  if (/prototype/.test(body)) return 'proto'
  if (/hatch|liftback/.test(body)) return 'hatch'
  if (/rally/.test(`${row.class || ''} ${row.body || ''}`)) return 'rally'
  return 'coupe'
}

function drivetrainFor(audit) {
  const text = String(audit.drivetrain || '')
  if (/front wheel drive/i.test(text)) return 'FWD'
  if (/rear wheel drive/i.test(text)) return 'RWD'
  if (/all wheel drive|four wheel drive/i.test(text)) return 'AWD'
  return undefined
}

const added = []
const merged = []
const skipped = []
const missingAudit = []
const seenUrl = new Set()
const seenFolder = new Set()

for (const row of matched) {
  const slug = row.url.split('/').pop()
  const auditPath = join(root, 'cars', `${slug}.json`)
  if (!existsSync(auditPath)) {
    missingAudit.push(row.url)
    continue
  }
  const audit = JSON.parse(readFileSync(auditPath, 'utf8'))
  if (!audit.fetchOk) {
    skipped.push({ url: row.url, title: row.title, hero: row.hero, reason: `Car page did not load: ${audit.error || 'fetch failed'}` })
    continue
  }
  const pageBrand = String(audit.brand || row.brand || '')
  const desc = `${audit.description || ''}`
  const rip = desc.match(RIP) || desc.match(LEAK)
  if (rip) {
    skipped.push({ url: row.url, title: row.title, hero: row.hero, reason: `Page says the model comes from another game or is a paid/leaked repost: ${rip[0]}` })
    continue
  }
  // The listing thumbnail folder is the car's own folder. Page audits sometimes picked a related-mod thumbnail.
  const folder = row.folder || audit.folder
  const existingId = (folder && folderOwner.get(folder.toLowerCase())) || urlOwner.get(row.url.replace(/\/$/, '').toLowerCase())
  if (existingId) {
    merged.push({ url: row.url, title: row.title, hero: row.hero, existingId, folder })
    continue
  }
  if (seenUrl.has(row.url) || (folder && seenFolder.has(folder.toLowerCase()))) {
    merged.push({ url: row.url, title: row.title, hero: row.hero, existingId: 'duplicate-in-crawl', folder })
    continue
  }
  seenUrl.add(row.url)
  if (folder) seenFolder.add(folder.toLowerCase())
  const year = /^\d{4}$/.test(audit.year || '') ? audit.year : (/^\d{4}$/.test(row.year) ? row.year : '')
  const drivetrain = drivetrainFor(audit)
  added.push({
    id: slugId(row.hero, row.url),
    series: seriesFor(row, audit),
    tier: 2,
    name: row.title,
    era: year,
    price: 0,
    manufacturer: row.hero === 'Go Karts' ? 'Go Karts' : row.hero,
    class: klassFor(row, audit),
    body: bodyFor(row),
    ...(drivetrain ? { drivetrain } : {}),
    sims: folder ? [{ sim: 'ac', ids: [folder], ownership: 'mod', dlcName: audit.dlcRequired && !/^no$/i.test(audit.dlcRequired) ? audit.dlcRequired : undefined }] : [],
    modUrl: row.url,
    downloadUrl: row.url,
    modNote: [
      audit.encrypted === 'Yes' ? 'Encrypted mod. Detection uses the folder id and does not read encrypted data.' : '',
      audit.dlcRequired && !/^no$/i.test(audit.dlcRequired) ? `DLC required: ${audit.dlcRequired}.` : '',
      audit.archiveType && audit.archiveSize ? `Archive: ${audit.archiveType} ${audit.archiveSize}.` : '',
    ].filter(Boolean).join(' '),
  })
}

const file = `// Generated from audited Assetto World page-1 rating searches. Do not hand-edit.
// Display prices come from catalogueOverlay.ts: a cited price first, otherwise a recorded comparable estimate.
import type { CareerCar } from './catalog'

export const AW_PAGE1_CARS: CareerCar[] = ${JSON.stringify(added, null, 2)}
`
writeFileSync('src/shared/career/awPage1.ts', file)
writeFileSync(join(root, 'catalogue-report.json'), JSON.stringify({ added: added.length, merged, skipped, missingAudit: missingAudit.length, missingAuditUrls: missingAudit }, null, 2))
console.log(JSON.stringify({ added: added.length, merged: merged.length, skipped: skipped.length, missingAudit: missingAudit.length }))
