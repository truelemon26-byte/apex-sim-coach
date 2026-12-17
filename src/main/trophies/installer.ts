// Trophy-model installer (Electron-free, so the same code runs in the app and from the laptop command line).
// Reads Liam's original Meshy downloads (zip / extracted folder / .glb), checks every extracted byte against the zip's own
// CRC-32, converts FBX + PNG maps to a full-detail GLB (nothing decimated), verifies the result by SHA-256 and writes
// <dest>/<app-model>.glb plus manifest.json. Staging lives under <dest>/.staging and is always cleaned up.
import { createHash } from 'crypto'
import { createReadStream, promises as fs } from 'fs'
import { join, basename, dirname } from 'path'
import {
  canonicalTrophyName, classifyTrophyFile, emptyManifest, isDuplicateCopy, isTrophyReferencePack, matchTrophySource, TROPHY_SOURCES, trophySourceByFile,
  type InstalledTrophy, type TrophyInstallResult, type TrophyManifest, type TrophyProgress, type TrophyScan, type TrophyScanItem, type TrophySourceFormat, type TrophyStatus, type TrophyVerifyResult
} from '../../shared/career/trophyInstall'
import { CONVERTER_VERSION, readGlbInfo, type ConvertInput, type ConvertResult } from './fbxToGlb'
import { extractEntry, readZipEntries } from './zip'

export type ConvertFn = (input: ConvertInput, onStep: (msg: string) => void, signal?: AbortSignal) => Promise<ConvertResult>
const MANIFEST = 'manifest.json'
const exists = (p: string) => fs.access(p).then(() => true, () => false)

export async function hashFile(file: string, o: { signal?: AbortSignal; onBytes?: (n: number) => void } = {}): Promise<string> {
  const h = createHash('sha256')
  for await (const c of createReadStream(file)) { if (o.signal?.aborted) throw new Error('Cancelled.'); h.update(c as Buffer); o.onBytes?.((c as Buffer).length) }
  return h.digest('hex')
}

export async function readManifest(destDir: string): Promise<TrophyManifest> {
  try { const m = JSON.parse(await fs.readFile(join(destDir, MANIFEST), 'utf8')) as TrophyManifest; return m?.version === 1 && m.models ? m : emptyManifest() } catch { return emptyManifest() }
}
async function writeManifest(destDir: string, m: TrophyManifest) {
  await fs.mkdir(destDir, { recursive: true })
  const tmp = join(destDir, `${MANIFEST}.tmp`); await fs.writeFile(tmp, JSON.stringify(m, null, 1)); await fs.rename(tmp, join(destDir, MANIFEST))
}

/** What is installed right now (only models whose GLB is really on disk). */
export async function trophyStatus(destDir: string): Promise<TrophyStatus> {
  const m = await readManifest(destDir)
  const installed: TrophyStatus['installed'] = {}
  for (const [file, t] of Object.entries(m.models)) {
    try { const st = await fs.stat(join(destDir, `${file}.glb`)); if (st.size === t.glb.bytes) installed[file] = { bytes: t.glb.bytes, triangles: t.triangles, vertices: t.vertices, textures: t.textures, sha256: t.glb.sha256 } } catch { /* not there */ }
  }
  return { dir: destDir, installed, total: TROPHY_SOURCES.length }
}

// ───────────────────────────── scan

/** Looks through the given folders (not recursively) for the original Meshy downloads this app knows. Everything else in them is ignored and never opened. */
export async function scanTrophyFolders(folders: string[], destDir: string): Promise<TrophyScan> {
  const manifest = await readManifest(destDir)
  const picked = new Map<string, TrophyScanItem>(); const duplicatesSkipped: string[] = []; const references: string[] = []
  const rank: Record<TrophySourceFormat, number> = { zip: 0, folder: 1, glb: 2 }
  const seen: string[] = []
  for (const folder of folders) {
    let entries: import('fs').Dirent[] = []
    try { entries = await fs.readdir(folder, { withFileTypes: true }) } catch { continue }
    seen.push(folder)
    for (const e of entries) {
      const isZip = e.isFile() && /\.zip$/i.test(e.name), isGlb = e.isFile() && /\.glb$/i.test(e.name)
      if (!isZip && !isGlb && !e.isDirectory()) continue
      if (isTrophyReferencePack(e.name)) { references.push(e.name); continue }
      const full = join(folder, e.name)
      let selfHash: string | undefined
      let siblingHash: string | null | undefined
      if (isDuplicateCopy(e.name)) {
        selfHash = await hashFile(full)
        const sibling = join(folder, canonicalTrophyName(e.name))
        siblingHash = await exists(sibling) ? await hashFile(sibling) : null
      }
      const decision = classifyTrophyFile(e.name, { self: selfHash, sibling: siblingHash })
      if (decision.action === 'ignore') { duplicatesSkipped.push(e.name); continue }
      if (decision.action !== 'install') continue
      const def = decision.source
      const st = await fs.stat(full)
      const format: TrophySourceFormat = isZip ? 'zip' : isGlb ? 'glb' : 'folder'
      let bytes = st.size
      if (format === 'folder') bytes = await folderBytes(full)
      const have = manifest.models[def.file]
      const onDisk = have ? await exists(join(destDir, `${def.file}.glb`)) : false
      const same = have && onDisk && have.source.bytes === bytes && Math.abs(have.source.mtimeMs - st.mtimeMs) < 2000 && have.converter === CONVERTER_VERSION
      const item: TrophyScanItem = { file: def.file, id: def.id, name: def.name, kind: def.kind, source: full, format, bytes, mtimeMs: st.mtimeMs, state: same ? 'installed' : have && onDisk ? 'outdated' : 'new' }
      const prev = picked.get(def.file)
      if (!prev || rank[format] < rank[prev.format]) picked.set(def.file, item)
    }
  }
  const items = [...picked.values()].sort((a, b) => a.name.localeCompare(b.name))
  const missing = TROPHY_SOURCES.filter((s) => !picked.has(s.file)).map((s) => s.file)
  return { folders: seen, found: items.length > 0, items, duplicatesSkipped, references, missing, totalBytes: items.reduce((n, i) => n + i.bytes, 0), installedCount: Object.keys((await trophyStatus(destDir)).installed).length }
}
async function folderBytes(dir: string): Promise<number> {
  let n = 0
  for (const e of await fs.readdir(dir, { withFileTypes: true })) { const p = join(dir, e.name); n += e.isDirectory() ? await folderBytes(p) : (await fs.stat(p)).size }
  return n
}

// ───────────────────────────── install

interface Files { fbx: string; baseColor?: string; normal?: string; metallic?: string; roughness?: string; emission?: string }
const roleOf = (name: string): keyof Files | null => {
  const n = name.toLowerCase()
  if (!n.endsWith('.png')) return null
  if (n.endsWith('_metallic.png')) return 'metallic'
  if (n.endsWith('_roughness.png')) return 'roughness'
  if (n.endsWith('_normal.png')) return 'normal'
  if (n.endsWith('_emission.png') || n.endsWith('_emissive.png')) return 'emission'
  return 'baseColor'
}

async function findInFolder(dir: string): Promise<Files> {
  const all: string[] = []
  const walk = async (d: string, depth: number) => { for (const e of await fs.readdir(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { if (depth < 3) await walk(p, depth + 1) } else all.push(p) } }
  await walk(dir, 0)
  const fbxs = (await Promise.all(all.filter((p) => /\.fbx$/i.test(p) && !/mixamo|animation/i.test(basename(p))).map(async (p) => ({ p, s: (await fs.stat(p)).size })))).sort((a, b) => b.s - a.s)
  if (!fbxs[0]) throw new Error('No .fbx model in this folder.')
  const f: Files = { fbx: fbxs[0].p }
  for (const p of all) { const r = roleOf(basename(p)); if (r && r !== 'fbx' && !f[r]) f[r] = p }
  return f
}

export interface InstallOpts { destDir: string; convert: ConvertFn; signal?: AbortSignal; onProgress?: (p: TrophyProgress) => void }

export async function installTrophyModels(items: TrophyScanItem[], o: InstallOpts): Promise<TrophyInstallResult> {
  const res: TrophyInstallResult = { ok: true, installed: [], skipped: [], errors: [], cancelled: false }
  await fs.mkdir(o.destDir, { recursive: true })
  const staging = join(o.destDir, '.staging')
  await fs.rm(staging, { recursive: true, force: true })
  const send = (p: TrophyProgress) => o.onProgress?.(p)
  const total = items.length
  let manifest = await readManifest(o.destDir)
  for (let i = 0; i < items.length; i++) {
    const it = items[i]!
    const def = trophySourceByFile(it.file)
    if (!def) { res.errors.push({ file: it.file, message: 'Not one of the app’s trophy models.' }); continue }
    if (o.signal?.aborted) { res.cancelled = true; break }
    const base = { index: i + 1, total, file: it.file, name: def.name }
    const work = join(staging, def.file)
    const part = join(o.destDir, `${def.file}.glb.part`)
    try {
      send({ ...base, phase: 'prepare', message: `${def.name}: checking…`, fraction: 0 })
      const st = await fs.stat(it.source)
      let sourceSha: string | null = null
      let record: InstalledTrophy
      if (it.format === 'glb') {
        send({ ...base, phase: 'extract', message: `${def.name}: copying the GLB…`, fraction: 0.2 })
        await fs.copyFile(it.source, part)
        sourceSha = await hashFile(it.source, { signal: o.signal })
        send({ ...base, phase: 'verify', message: `${def.name}: verifying…`, fraction: 0.8 })
        const sha = await hashFile(part, { signal: o.signal })
        if (sha !== sourceSha) throw new Error('The copy doesn’t match the original (hash mismatch).')
        const info = await readGlbInfo(part)
        await fs.rename(part, join(o.destDir, `${def.file}.glb`))
        record = { file: def.file, id: def.id, name: def.name, meshy: def.meshy, source: { name: basename(it.source), format: 'glb', bytes: st.size, mtimeMs: st.mtimeMs, sha256: sourceSha }, glb: { bytes: info.bytes, sha256: sha }, triangles: info.triangles, vertices: info.vertices, textures: [], installedAt: new Date().toISOString(), converter: CONVERTER_VERSION }
      } else {
        let files: Files
        const extractedSha: Record<string, string> = {}
        if (it.format === 'zip') {
          const entries = await readZipEntries(it.source)
          const fbx = entries.filter((e) => /\.fbx$/i.test(e.name) && !/mixamo|animation/i.test(e.name)).sort((a, b) => b.size - a.size)[0]
          if (!fbx) throw new Error('No .fbx model in this zip.')
          const want: { role: keyof Files; entry: (typeof entries)[number] }[] = [{ role: 'fbx', entry: fbx }]
          for (const e of entries) { const r = roleOf(e.name.split('/').pop()!); if (r && r !== 'fbx' && !want.some((w) => w.role === r)) want.push({ role: r, entry: e }) }
          const need = want.reduce((n, w) => n + w.entry.size, 0)
          const free = await fs.statfs(o.destDir).then((s) => Number(s.bavail) * Number(s.bsize)).catch(() => Infinity)
          if (free < need * 1.6) throw new Error(`Not enough disk space: needs about ${Math.round((need * 1.6) / 1e6)} MB free, ${Math.round(free / 1e6)} MB available.`)
          sourceSha = await hashFile(it.source, { signal: o.signal })
          let done = 0
          files = { fbx: '' }
          for (const w of want) {
            send({ ...base, phase: 'extract', message: `${def.name}: extracting ${w.entry.name.split('/').pop()}…`, fraction: 0.05 + 0.3 * (done / need) })
            const ex = await extractEntry(it.source, w.entry, join(work, w.entry.name.split('/').pop()!), { signal: o.signal, onBytes: (n) => { done += n } })
            extractedSha[w.role] = ex.sha256; (files as unknown as Record<string, string>)[w.role] = ex.dest
          }
        } else {
          files = await findInFolder(it.source)
          for (const [role, p] of Object.entries(files)) if (role !== 'fbx') extractedSha[role] = await hashFile(p, { signal: o.signal })
        }
        send({ ...base, phase: 'convert', message: `${def.name}: building the full-detail model…`, fraction: 0.4 })
        const r = await o.convert({ ...files, out: part }, (m) => send({ ...base, phase: 'convert', message: `${def.name}: ${m}`, fraction: 0.5 }), o.signal)
        // ── verify: the file on disk, by hash, and that every original map is inside it untouched
        send({ ...base, phase: 'verify', message: `${def.name}: verifying by hash…`, fraction: 0.85 })
        const sha = await hashFile(part, { signal: o.signal })
        if (sha !== r.sha256) throw new Error('The GLB written to disk doesn’t match what was built (hash mismatch).')
        const info = await readGlbInfo(part)
        if (info.triangles !== r.triangles) throw new Error(`Triangle count changed (${info.triangles} vs ${r.triangles}).`)
        for (const t of r.textures) {
          const inGlb = info.images.find((im) => im.sha256 === t.sha256)
          if (!inGlb) throw new Error(`The ${t.role} map isn’t in the GLB intact.`)
          const orig = ({ baseColor: 'baseColor', normal: 'normal', emissive: 'emission' } as const)[t.role as 'baseColor' | 'normal' | 'emissive']
          if (orig && extractedSha[orig] && extractedSha[orig] !== t.sha256) throw new Error(`The ${t.role} map was altered while building.`)
        }
        await fs.rename(part, join(o.destDir, `${def.file}.glb`))
        record = { file: def.file, id: def.id, name: def.name, meshy: def.meshy, source: { name: basename(it.source), format: it.format, bytes: it.bytes, mtimeMs: st.mtimeMs, sha256: sourceSha }, glb: { bytes: info.bytes, sha256: sha }, triangles: r.triangles, vertices: r.vertices, textures: r.textures, installedAt: new Date().toISOString(), converter: CONVERTER_VERSION }
      }
      manifest = { ...manifest, models: { ...manifest.models, [def.file]: record } }
      await writeManifest(o.destDir, manifest)
      res.installed.push(def.file)
      send({ ...base, phase: 'model-done', message: `${def.name}: installed (${record.triangles.toLocaleString('en-GB')} triangles).`, fraction: 1, model: record })
    } catch (e) {
      if (o.signal?.aborted) { res.cancelled = true } else { res.errors.push({ file: it.file, message: (e as Error).message }); res.ok = false }
    } finally {
      await fs.rm(work, { recursive: true, force: true }).catch(() => {}); await fs.rm(part, { force: true }).catch(() => {})
    }
    if (res.cancelled) break
  }
  await fs.rm(staging, { recursive: true, force: true }).catch(() => {})
  if (res.cancelled) res.ok = false
  send({ phase: res.cancelled ? 'cancelled' : 'done', index: total, total, message: res.cancelled ? 'Cancelled — nothing half-installed was left behind.' : res.errors.length ? `${res.installed.length} installed, ${res.errors.length} failed.` : `${res.installed.length} installed.` })
  return res
}

/** Re-hashes every installed GLB against the manifest. */
export async function verifyInstalled(destDir: string, o: { signal?: AbortSignal; onProgress?: (p: TrophyProgress) => void } = {}): Promise<TrophyVerifyResult> {
  const m = await readManifest(destDir)
  const files = Object.values(m.models)
  const out: TrophyVerifyResult = { ok: true, checked: 0, problems: [] }
  for (let i = 0; i < files.length; i++) {
    const t = files[i]!
    o.onProgress?.({ phase: 'verify', index: i + 1, total: files.length, file: t.file, name: t.name, message: `Verifying ${t.name}…`, fraction: i / files.length })
    const p = join(destDir, `${t.file}.glb`)
    if (!(await exists(p))) { out.problems.push({ file: t.file, problem: 'missing', message: 'The file is gone.' }); continue }
    try {
      const sha = await hashFile(p, { signal: o.signal })
      if (sha !== t.glb.sha256) { out.problems.push({ file: t.file, problem: 'changed', message: 'The file doesn’t match its recorded hash.' }); continue }
      const info = await readGlbInfo(p)
      if (info.triangles !== t.triangles) out.problems.push({ file: t.file, problem: 'damaged', message: 'The triangle count differs from the manifest.' })
      else out.checked++
    } catch (e) { out.problems.push({ file: t.file, problem: 'damaged', message: (e as Error).message }) }
  }
  out.ok = out.problems.length === 0
  return out
}

/** Folders to look in: the one Liam last chose, Desktop\\Asseto\\trophy, and the "Meshy" folder next to it (the figure collectibles live there). */
export const COLLECTABLES_FOLDER = ['Asseto', '3D Models', 'Trophies and Collectables', 'Collectables'] as const
export function trophyFolderCandidates(desktop: string, saved?: string): string[] {
  const base = [saved, join(desktop, 'Asseto', 'trophy')].filter((x): x is string => !!x)
  // v1.5.40: Desktop\Asseto\3D Models\Trophies and Collectables\Collectables (the rare collectible figures)
  return [...new Set([...base, ...base.map((b) => join(dirname(b), 'Meshy')), join(desktop, ...COLLECTABLES_FOLDER)])]
}
