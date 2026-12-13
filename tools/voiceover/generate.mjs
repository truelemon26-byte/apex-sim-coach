#!/usr/bin/env node
// Records the Apex Sim Coach narration ONCE with ElevenLabs, at build time. Voice only: sound effects are never
// generated (Liam supplies his own files for the sfx/ slots, see docs/VOICEOVER.md).
// The app only ever plays the MP3s written here; it never calls ElevenLabs at runtime.
//
//   node tools/voiceover/generate.mjs --dry-run            count characters/credits, record nothing
//   ELEVENLABS_API_KEY=… node tools/voiceover/generate.mjs  record new or changed lines only
//   options: --voice <id>  (record the whole script in another voice)  --budget <credits> (default 60000)
//            --hard-cap <credits> (default 90000, combined with what the account has already used this month)
//            --only <id,id>  --force
//
// Cache: each clip's file name stays <id>.mp3, and manifest.json stores a hash of text + voice + model + settings.
// A line whose hash is unchanged (and whose file exists) is skipped, so re-runs cost nothing.
// The key is read from the environment only. It is never printed, logged or written anywhere.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../..')
const OUT = join(ROOT, 'resources', 'voiceover')
const API = 'https://api.elevenlabs.io'


export function parseArgs(argv) {
  const a = { dryRun: false, force: false, budget: 60000, hardCap: 90000, voice: null, only: null }
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (k === '--dry-run') a.dryRun = true
    else if (k === '--force') a.force = true
    else if (k === '--budget') a.budget = +argv[++i]
    else if (k === '--hard-cap') a.hardCap = +argv[++i]
    else if (k === '--voice') a.voice = argv[++i]
    else if (k === '--only') a.only = new Set(argv[++i].split(','))
  }
  return a
}

const stable = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v))
export const hashOf = (o) => createHash('sha256').update(stable(o)).digest('hex').slice(0, 16)

/** Expand the manifest into recording jobs with resolved voice/model/settings, output path and cache hash. */
export function plan(manifest, o = {}) {
  const d = manifest.defaults
  const voice = o.voice ?? d.voice
  const jobs = []
  for (const l of manifest.lines) {
    const v = l.voice ?? voice, model = l.model ?? d.model, settings = { ...d.settings, ...(l.settings ?? {}) }, format = l.output_format ?? d.output_format
    jobs.push({ id: l.id, kind: 'tts', group: l.group, text: l.text, voice: v, model, settings, format, rel: `${v}/${l.id}.mp3`, hash: hashOf({ text: l.text, voice: v, model, settings, format }), cost: l.text.length })
  }
  return o.only ? jobs.filter((j) => o.only.has(j.id)) : jobs
}

/** Which jobs still need recording given the existing manifest (hash match + file on disk = cached). */
export function pending(jobs, existing, outDir, force = false) {
  return jobs.filter((j) => force || existing?.clips?.[j.rel]?.hash !== j.hash || !existsSync(join(outDir, j.rel)))
}

/** Take jobs in order until the next one would pass the budget. */
export function withinBudget(jobs, budget) {
  const take = []; let total = 0
  for (const j of jobs) { if (total + j.cost > budget) break; take.push(j); total += j.cost }
  return { take, total, skipped: jobs.length - take.length }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function withRetry(fn, label, tries = 6) {
  for (let i = 0; ; i++) {
    try { return await fn() } catch (e) {
      if (e.quota || e.fatal || i >= tries - 1) throw e
      const wait = e.retryAfter ?? Math.min(30000, 1000 * 2 ** i) + Math.round(Math.random() * 400)
      console.warn(`  retry ${i + 1}/${tries - 1} for ${label} in ${wait} ms (${e.message})`)
      await sleep(wait)
    }
  }
}

async function call(path, key, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { 'xi-api-key': key, 'Content-Type': 'application/json', ...(init.headers ?? {}) } })
  if (!r.ok) {
    const body = (await r.text()).slice(0, 300)
    const err = new Error(`HTTP ${r.status}: ${body}`)
    const retryAfter = Number(r.headers.get('retry-after'))
    if (Number.isFinite(retryAfter) && retryAfter > 0) err.retryAfter = Math.min(120000, retryAfter * 1000)
    err.quota = r.status === 401 && /quota/i.test(body)
    err.fatal = err.quota || r.status === 401 || r.status === 403 || r.status === 422 || (r.status === 400 && !/rate|busy/i.test(body))
    throw err
  }
  return r
}

async function record(j, key) {
  if (j.kind !== 'tts') throw new Error('Only voice lines are generated') // sound effects are never generated
  const path = `/v1/text-to-speech/${encodeURIComponent(j.voice)}?output_format=${j.format}`
  const body = { text: j.text, model_id: j.model, language_code: 'en', voice_settings: j.settings }
  const r = await call(path, key, { method: 'POST', body: JSON.stringify(body) })
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length < 512) throw new Error(`suspiciously small audio (${buf.length} bytes)`)
  const billed = Number(r.headers.get('character-cost') ?? r.headers.get('x-character-count') ?? NaN)
  return { buf, billed: Number.isFinite(billed) ? billed : j.cost }
}

function loadNames() {
  const f = join(HERE, 'names.json')
  if (!existsSync(f)) return []
  const raw = JSON.parse(readFileSync(f, 'utf8'))
  return (raw.lines ?? raw).map((n) => ({ id: n.id, text: n.text, group: 'names' }))
}

async function main() {
  const a = parseArgs(process.argv.slice(2))
  const script = JSON.parse(readFileSync(join(HERE, 'lines.json'), 'utf8'))
  const manifest = { ...script, lines: [...script.lines, ...loadNames()] }
  const mfile = join(OUT, 'manifest.json')
  const existing = existsSync(mfile) ? JSON.parse(readFileSync(mfile, 'utf8')) : { version: 1, clips: {} }
  const jobs = plan(manifest, a)
  const todo = pending(jobs, existing, OUT, a.force)
  const skipped = jobs.length - todo.length
  const ttsChars = todo.reduce((n, j) => n + j.cost, 0)
  const room = Math.min(a.budget, a.hardCap)
  console.log(`${jobs.length} voice lines in the script; ${skipped} already recorded; ${todo.length} new or changed.`)
  console.log(`Estimated cost: ${ttsChars} characters (${manifest.defaults.model}, 1 credit per character). Cap ${room}.`)
  if (a.dryRun) { for (const j of todo) console.log(`  ${j.kind}  ${String(j.cost).padStart(4)}  ${j.rel}`); return }

  const key = process.env.ELEVENLABS_API_KEY
  if (!key) { console.error('ELEVENLABS_API_KEY is not set.'); process.exit(2) }

  let spent = 0, n = 0, cursor = 0
  let quota = false
  const missing = []
  const save = () => writeFileSync(mfile, JSON.stringify(existing, null, 2) + '\n')
  const CONCURRENCY = 2
  async function worker() {
    for (;;) {
      if (quota) return
      const i = cursor++
      if (i >= todo.length) return
      const j = todo[i]
      if (spent + j.cost > room) { missing.push(j.id); quota = true; return }
      spent += j.cost
      try {
        const { buf, billed } = await withRetry(() => record(j, key), j.rel)
        spent += billed - j.cost
        mkdirSync(dirname(join(OUT, j.rel)), { recursive: true })
        writeFileSync(join(OUT, j.rel), buf)
        existing.clips[j.rel] = { id: j.id, kind: j.kind, voice: j.voice, text: j.text, hash: j.hash, model: j.model, bytes: buf.length }
        n++
        if (n % 10 === 0) save()
        console.log(`  ok ${j.rel} (${(buf.length / 1024).toFixed(0)} KB, ${billed} credits)`)
      } catch (e) {
        spent -= j.cost
        missing.push(j.id)
        if (e.quota) { quota = true; console.warn(`Quota reached on ${j.rel}. Stopping.`); return }
        console.warn(`  failed ${j.rel}: ${e.message}`)
        if (e.fatal) { quota = true; return }
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  if (quota) for (let i = cursor; i < todo.length; i++) missing.push(todo[i].id)
  // prune clips that left the script (whole-script runs only; other recorded voices are kept)
  if (!a.only) {
    const keep = new Set(jobs.map((j) => j.rel))
    const voices = new Set(jobs.filter((j) => j.voice).map((j) => j.voice))
    for (const rel of Object.keys(existing.clips)) {
      const c = existing.clips[rel]
      if (!keep.has(rel) && c.kind !== 'sfx' && voices.has(c.voice)) { // files Liam adds to sfx/ are never touched
        try { rmSync(join(OUT, rel)) } catch { /* already gone */ } delete existing.clips[rel]; console.log(`  - pruned ${rel}`) }
    }
  }
  existing.generatedAt = new Date().toISOString()
  existing.credit = 'Voice generated with ElevenLabs (elevenlabs.io).'
  save()
  const bytes = Object.keys(existing.clips).reduce((s, rel) => s + (existsSync(join(OUT, rel)) ? statSync(join(OUT, rel)).size : 0), 0)
  const uniqueMissing = [...new Set(missing)]
  console.log(`Recorded ${n} clip(s), skipped ${skipped}, characters used ${spent}.`)
  console.log(`Missing ${uniqueMissing.length}: ${uniqueMissing.slice(0, 40).join(', ')}${uniqueMissing.length > 40 ? '…' : ''}`)
  console.log(`Bundle: ${Object.keys(existing.clips).length} clips, ${(bytes / 1048576).toFixed(2)} MB in resources/voiceover.`)
  if (quota) process.exitCode = 3
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1) })
