// Track-pack installer (main process). Lists .zip/.7z/.rar packs, reads each track's ui_track.json straight from the
// archive, compares with content/tracks and installs only the track folders the driver ticked. Archives are never
// loaded into memory: the extractor streams them to a staging folder next to AC, then files are moved into
// content/tracks one by one — new files copied, identical files skipped, stock Kunos files never replaced, and any
// mod file that would be overwritten is backed up first.
import { spawn } from 'child_process'
import { createReadStream, existsSync, promises as fs } from 'fs'
import { basename, dirname, join, relative, sep } from 'path'
import { homedir } from 'os'
import zlib from 'zlib'
import { path7za } from '7zip-bin'
import {
  archiveFormat, compareTrack, detectTracks, extractorOrder, fileAction, heldReason, layoutHasAi, parse7zSlt, parseTarTv, parseUnrarLt, rawPrefix,
  type ArchiveFile, type DetectedTrack, type ExtractorId, type InstalledFile, type PackArchiveInfo, type PackInstallItem, type PackInstallResult,
  type PackLayoutInfo, type PackProgress, type PackScanResult, type PackTrackInfo
} from '../../shared/tracklib/packs'
import { parseTrackLength } from '../../shared/tracklib/length'
import { KUNOS_AC, lenientJson } from './scanner'
import { isRetiredTrack } from '../../shared/tracklib/retired'

export type Extractors = Partial<Record<ExtractorId, string>>
type Progress = (p: PackProgress) => void

const isWin = process.platform === 'win32'

/** Extractors on this machine: bundled 7za first, then an installed 7-Zip, WinRAR's console UnRAR, and tar (libarchive). */
export async function findExtractors(): Promise<Extractors> {
  const ex: Extractors = {}
  try {
    let p: string = path7za
    p = p.replace(`app.asar${sep}`, `app.asar.unpacked${sep}`)
    if (existsSync(p)) { if (!isWin) await fs.chmod(p, 0o755).catch(() => {}); ex['7za'] = p }
  } catch { /* not bundled */ }
  const first = (c: string[]) => c.find((x) => existsSync(x))
  if (isWin) {
    const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], 'C:\\Program Files', 'C:\\Program Files (x86)'].filter(Boolean) as string[]
    ex['7z'] = first(pf.map((d) => join(d, '7-Zip', '7z.exe')))
    ex.unrar = first(pf.map((d) => join(d, 'WinRAR', 'UnRAR.exe')))
    ex.tar = first([join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')])
  } else {
    ex['7z'] = first(['/usr/bin/7z', '/usr/local/bin/7z'])
    ex.unrar = first(['/usr/bin/unrar', '/usr/local/bin/unrar'])
    ex.tar = first(['/usr/bin/bsdtar', '/usr/local/bin/bsdtar'])
  }
  for (const k of Object.keys(ex) as ExtractorId[]) if (!ex[k]) delete ex[k]
  return ex
}

interface RunOpts { signal?: AbortSignal; onData?: (chunk: string) => void; maxOut?: number; binary?: boolean }
function run(cmd: string, args: string[], o: RunOpts = {}): Promise<{ code: number; out: Buffer; err: string }> {
  return new Promise((resolve, reject) => {
    const ch = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    const out: Buffer[] = []
    let outLen = 0
    let err = ''
    const max = o.maxOut ?? 64 * 1024 * 1024
    const abort = () => { try { ch.kill() } catch { /* gone */ } }
    o.signal?.addEventListener('abort', abort, { once: true })
    ch.stdout.on('data', (b: Buffer) => { if (o.onData) o.onData(b.toString('utf8')); if (outLen < max) { out.push(b); outLen += b.length } })
    ch.stderr.on('data', (b: Buffer) => { if (err.length < 20000) err += b.toString('utf8'); o.onData?.(b.toString('utf8')) })
    ch.on('error', reject)
    ch.on('close', (code) => { o.signal?.removeEventListener('abort', abort); resolve({ code: code ?? -1, out: Buffer.concat(out), err }) })
  })
}

/** Lists an archive with the first extractor that can read it. */
export async function listArchive(file: string, ex: Extractors): Promise<{ files: ArchiveFile[]; tool: ExtractorId }> {
  const fmt = archiveFormat(file)
  if (!fmt) throw new Error('Not a .zip, .7z or .rar file.')
  const order = extractorOrder(fmt, Object.fromEntries(Object.keys(ex).map((k) => [k, true])))
  if (!order.length) throw new Error(fmt === 'rar' ? 'No RAR reader found. Install 7-Zip or WinRAR, or use Windows 10/11 tar.exe.' : 'No archive reader found.')
  const errors: string[] = []
  for (const tool of order) {
    try {
      const r = tool === 'unrar' ? await run(ex.unrar!, ['lt', '-p-', file])
        : tool === 'tar' ? await run(ex.tar!, ['-tvf', file])
        : await run(ex[tool]!, ['l', '-slt', '-ba', '-p-', '-sccUTF-8', file])
      const text = r.out.toString('utf8')
      const files = tool === 'unrar' ? parseUnrarLt(text) : tool === 'tar' ? parseTarTv(text) : parse7zSlt(text)
      if (files.length) return { files, tool }
      errors.push(`${tool}: ${r.err.trim().split('\n').pop() || `exit ${r.code}`}`)
    } catch (e) { errors.push(`${tool}: ${(e as Error).message}`) }
  }
  throw new Error(`Couldn't read the archive (${errors.join('; ')}).`)
}

/** Streams one small file (ui_track.json) out of an archive to memory. */
export async function readArchiveText(file: string, inner: ArchiveFile, tool: ExtractorId, ex: Extractors): Promise<string> {
  const name = inner.raw ?? inner.path
  const r = tool === 'unrar' ? await run(ex.unrar!, ['p', '-inul', '-p-', file, name], { maxOut: 4 * 1024 * 1024 })
    : tool === 'tar' ? await run(ex.tar!, ['-xOf', file, name], { maxOut: 4 * 1024 * 1024 })
    : await run(ex[tool]!, ['e', '-so', '-p-', file, name], { maxOut: 4 * 1024 * 1024 })
  return r.out.toString('utf8').replace(/^\uFEFF/, '')
}

// ───────────────────────────── installed side

async function walk(root: string, base = root, out = new Map<string, InstalledFile & { abs: string }>()): Promise<Map<string, InstalledFile & { abs: string }>> {
  let items: import('fs').Dirent[] = []
  try { items = await fs.readdir(root, { withFileTypes: true }) } catch { return out }
  for (const d of items) {
    const abs = join(root, d.name)
    if (d.isDirectory()) await walk(abs, base, out)
    else if (d.isFile()) { try { out.set(relative(base, abs).split(sep).join('/'), { size: (await fs.stat(abs)).size, abs }) } catch { /* vanished */ } }
  }
  return out
}

const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
function crcUpdate(crc: number, b: Buffer): number {
  const z = zlib as unknown as { crc32?: (d: Buffer, v?: number) => number }
  if (z.crc32) return z.crc32(b, crc)
  let c = ~crc >>> 0
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8)
  return ~c >>> 0
}
/** CRC32 of a file, streamed (never loads it whole). Upper-case hex, like 7-Zip and UnRAR print it. */
export function fileCrc(path: string, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    let crc = 0
    const s = createReadStream(path, { highWaterMark: 1 << 20 })
    signal?.addEventListener('abort', () => s.destroy(new Error('cancelled')), { once: true })
    s.on('data', (b) => { crc = crcUpdate(crc, b as Buffer) })
    s.on('end', () => resolve((crc >>> 0).toString(16).toUpperCase().padStart(8, '0')))
    s.on('error', reject)
  })
}

async function sameFile(a: string, b: string): Promise<boolean> {
  try {
    const [sa, sb] = await Promise.all([fs.stat(a), fs.stat(b)])
    if (sa.size !== sb.size) return false
    const [ca, cb] = await Promise.all([fileCrc(a), fileCrc(b)])
    return ca === cb
  } catch { return false }
}

const isStockFolder = (id: string) => KUNOS_AC.has(id.toLowerCase()) || /^ks_/i.test(id)

/** Default packs folder: Liam keeps them in Desktop\Asseto\Tracks (sic); the usual spelling is checked too. */
export function defaultPacksFolder(desktop: string, remembered?: string | null): string | null {
  const c = [remembered, join(desktop, 'Asseto', 'Tracks'), join(desktop, 'Assetto', 'Tracks'), join(homedir(), 'Desktop', 'Asseto', 'Tracks'), join(homedir(), 'Desktop', 'Assetto', 'Tracks')].filter(Boolean) as string[]
  return c.find((p) => existsSync(p)) ?? null
}

/** Every .zip / .7z / .rar under a folder (recursive, a few levels deep). */
export async function findArchives(folder: string, depth = 6): Promise<string[]> {
  const out: string[] = []
  const go = async (d: string, n: number) => {
    let items: import('fs').Dirent[] = []
    try { items = await fs.readdir(d, { withFileTypes: true }) } catch { return }
    for (const it of items) {
      const p = join(d, it.name)
      if (it.isDirectory() && n < depth) await go(p, n + 1)
      else if (it.isFile() && archiveFormat(it.name)) out.push(p)
    }
  }
  await go(folder, 0)
  return out.sort((a, b) => a.localeCompare(b))
}

// ───────────────────────────── scan

export async function scanPacks(folder: string, tracksDir: string | null, onProgress: Progress, signal?: AbortSignal, ex?: Extractors): Promise<PackScanResult> {
  ex = ex ?? await findExtractors()
  const files = await findArchives(folder)
  const archives: PackArchiveInfo[] = []
  let i = 0
  for (const file of files) {
    if (signal?.aborted) break
    i++
    const name = basename(file)
    onProgress({ phase: 'scan', archive: name, pct: Math.round(((i - 1) / Math.max(1, files.length)) * 100), message: `Reading ${name} (${i} of ${files.length})…` })
    const size = (await fs.stat(file).catch(() => ({ size: 0 }))).size
    const info: PackArchiveInfo = { file, name, size, format: archiveFormat(file)!, tracks: [] }
    try {
      const { files: listing, tool } = await listArchive(file, ex)
      info.tool = tool
      if (listing.some((f) => f.raw && /^([a-z]:|\/)|(^|[\\/])\.\.([\\/]|$)/i.test(f.raw))) throw new Error('The archive contains unsafe paths (absolute or "..") and was skipped.')
      const tracks = detectTracks(listing)
      if (!tracks.length) info.error = 'No Assetto Corsa track folder inside (no ui/ui_track.json next to track models).'
      for (const t of tracks) {
        if (isRetiredTrack({ folder: t.id, name: t.id })) continue
        info.tracks.push(await describeTrack(file, name, t, tool, ex, tracksDir, onProgress, signal))
      }
    } catch (e) { info.error = (e as Error).message }
    archives.push(info)
  }
  return { folder, tracksDir, archives, extractors: (Object.entries(ex) as [ExtractorId, string][]).map(([id, path]) => ({ id, path })) }
}

async function describeTrack(file: string, archiveName: string, t: DetectedTrack, tool: ExtractorId, ex: Extractors, tracksDir: string | null, onProgress: Progress, signal?: AbortSignal): Promise<PackTrackInfo> {
  const layouts: PackLayoutInfo[] = []
  for (const L of t.layouts) {
    let meta: Record<string, unknown> = {}
    const entry = t.files.find((f) => `${t.prefix}/${f.path}`.toLowerCase() === L.uiPath.toLowerCase())
    try { if (entry) meta = lenientJson(await readArchiveText(file, { ...entry, raw: entry.raw }, tool, ex)) ?? {} } catch { meta = {} }
    const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.replace(/<[^>]+>/g, '').trim() : undefined)
    const len = parseTrackLength(meta.length)
    layouts.push({
      layout: L.layout, name: str(meta.name) ?? t.id, lengthM: len.m, lengthRaw: len.raw, lengthNote: len.suspect ? len.note : undefined,
      author: str(meta.author), version: str(meta.version), country: str(meta.country),
      tags: Array.isArray(meta.tags) ? (meta.tags as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 10) : undefined,
      pitboxes: parseInt(String(meta.pitboxes ?? ''), 10) || undefined, ai: layoutHasAi(t, L.layout)
    })
  }
  const stockFolder = isStockFolder(t.id)
  let installed: Map<string, InstalledFile & { abs: string }> | null = null
  if (tracksDir && existsSync(join(tracksDir, t.id))) {
    onProgress({ phase: 'scan', archive: archiveName, track: t.id, message: `Comparing ${t.id} with the installed copy…` })
    installed = await walk(join(tracksDir, t.id))
    // CRC only where the archive gives one and the sizes already match (keeps the check quick on big tracks)
    const lower = new Map([...installed].map(([k, v]) => [k.toLowerCase(), v]))
    for (const f of t.files) {
      if (signal?.aborted) break
      const have = lower.get(f.path.toLowerCase())
      if (have && f.crc && have.size === f.size) have.crc = await fileCrc(have.abs, signal).catch(() => undefined)
    }
  }
  const cmp = compareTrack(t, installed, stockFolder)
  const held = layouts.map((l) => heldReason({ archiveName, tags: l.tags, name: l.name })).find(Boolean) ?? null
  return {
    archive: file, id: t.id, prefix: t.prefix, wrapped: t.wrapped, stockFolder, layouts, status: cmp.status, addsToExisting: cmp.addsToExisting,
    counts: { new: cmp.newFiles.length, same: cmp.sameFiles.length, changed: cmp.changedFiles.length, protected: cmp.protectedFiles.length },
    bytes: t.bytes, held, selectedByDefault: cmp.status !== 'identical' && !held
  }
}

// ───────────────────────────── install

async function dirSize(d: string): Promise<number> {
  let total = 0
  for (const v of (await walk(d)).values()) total += v.size
  return total
}

async function moveFile(src: string, dest: string) {
  await fs.mkdir(dirname(dest), { recursive: true })
  try { await fs.rename(src, dest) } catch { await fs.copyFile(src, dest); await fs.rm(src, { force: true }) }
}

/**
 * Installs the ticked tracks. `acRoot` holds the staging and backup folders (same drive as content/tracks, so moves
 * are instant). Returns what was copied, skipped, kept and backed up.
 */
export async function installPacks(items: PackInstallItem[], o: { tracksDir: string; workRoot: string; onProgress: Progress; signal: AbortSignal; ex?: Extractors; logFile?: string }): Promise<PackInstallResult> {
  const ex = o.ex ?? await findExtractors()
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const stagingRoot = join(o.workRoot, 'apex-track-staging', stamp)
  const backupsDir = join(o.workRoot, 'apex-track-backups', stamp)
  const res: PackInstallResult = { ok: true, installed: [], cancelled: false, errors: [] }
  let backedUp = 0
  try {
    for (const [ai, item] of items.entries()) {
      if (o.signal.aborted) break
      const name = basename(item.file)
      const { files, tool } = await listArchive(item.file, ex)
      const wanted = detectTracks(files).filter((t) => item.ids.includes(t.id))
      if (!wanted.length) { res.errors.push(`${name}: none of the chosen tracks were found in the archive.`); continue }
      const need = wanted.reduce((a, t) => a + t.bytes, 0)
      // free-space check on the AC drive (staging + install share it)
      try { const sf = await fs.statfs(o.workRoot); if (sf.bavail * sf.bsize < need * 1.1) throw new Error(`Not enough free space on the Assetto Corsa drive for ${name}.`) } catch (e) { if (/free space/.test((e as Error).message)) throw e }
      const staging = join(stagingRoot, String(ai))
      await fs.mkdir(staging, { recursive: true })
      const label = `${name} (${ai + 1} of ${items.length})`
      o.onProgress({ phase: 'extract', archive: name, pct: 0, message: `Extracting ${label}…` })
      let lastPct = 0
      const poll = tool === 'unrar' || tool === 'tar' ? setInterval(() => { dirSize(staging).then((n) => { const pct = Math.min(99, Math.round((n / Math.max(1, tool === 'unrar' ? files.reduce((a, f) => a + f.size, 0) : need)) * 100)); if (pct !== lastPct) { lastPct = pct; o.onProgress({ phase: 'extract', archive: name, pct, message: `Extracting ${label}… ${pct}%` }) } }).catch(() => {}) }, 700) : null
      const onData = (s: string) => { const m = s.match(/(\d{1,3})%(?!.*\d%)/s); if (m) { const pct = Math.min(99, +m[1]); if (pct !== lastPct) { lastPct = pct; o.onProgress({ phase: 'extract', archive: name, pct, message: `Extracting ${label}… ${pct}%` }) } } }
      const prefixes = wanted.map((t) => rawPrefix(t))
      let r: { code: number; err: string }
      try {
        // RAR: UnRAR's folder masks differ between versions, so the (small) RAR is unpacked whole into staging and
        // only the chosen track folders are moved on. 7-Zip and tar extract just the chosen folders.
        r = tool === 'unrar' ? await run(ex.unrar!, ['x', '-o+', '-p-', '-y', '-idq', item.file, staging + sep], { signal: o.signal })
          : tool === 'tar' ? await run(ex.tar!, ['-xf', item.file, '-C', staging, ...prefixes], { signal: o.signal })
          : await run(ex[tool]!, ['x', '-y', '-p-', '-bsp1', '-bb0', `-o${staging}`, item.file, ...prefixes], { signal: o.signal, onData, maxOut: 1 })
      } finally { if (poll) clearInterval(poll) }
      if (o.signal.aborted) break
      if (r.code !== 0 && !(tool === '7za' || tool === '7z' ? r.code === 1 : false)) res.errors.push(`${name}: the extractor reported a problem (exit ${r.code}). ${r.err.trim().split('\n').slice(-2).join(' ')}`)
      for (const t of wanted) {
        if (o.signal.aborted) break
        const src = join(staging, ...t.prefix.split('/'))
        if (!existsSync(src)) { res.errors.push(`${name}: ${t.id} wasn't extracted, so it was not installed.`); continue }
        const destRoot = join(o.tracksDir, t.id)
        const stock = isStockFolder(t.id)
        const tr = { id: t.id, archive: name, copied: 0, replaced: 0, keptStock: 0, skipped: 0 }
        const all = [...(await walk(src)).entries()]
        let n = 0
        for (const [rel, f] of all) {
          if (o.signal.aborted) break
          if (++n % 25 === 0) o.onProgress({ phase: 'merge', archive: name, track: t.id, pct: Math.round((n / all.length) * 100), message: `Installing ${t.id}: ${n} of ${all.length} files…` })
          const dest = join(destRoot, ...rel.split('/'))
          const exists = existsSync(dest)
          const action = fileAction(exists, exists && await sameFile(f.abs, dest), stock)
          if (action === 'copy') { await moveFile(f.abs, dest); tr.copied++ }
          else if (action === 'skip-same') tr.skipped++
          else if (action === 'keep-stock') tr.keptStock++
          else {
            const bak = join(backupsDir, t.id, ...rel.split('/'))
            await fs.mkdir(dirname(bak), { recursive: true })
            await fs.copyFile(dest, bak)
            backedUp++
            await moveFile(f.abs, dest)
            tr.replaced++
          }
        }
        res.installed.push(tr)
      }
      await fs.rm(staging, { recursive: true, force: true }).catch(() => {})
    }
  } catch (e) {
    res.ok = false
    res.errors.push((e as Error).message)
  } finally {
    await fs.rm(stagingRoot, { recursive: true, force: true }).catch(() => {})
    await fs.rmdir(join(o.workRoot, 'apex-track-staging')).catch(() => {})
  }
  res.cancelled = o.signal.aborted
  if (backedUp) res.backupsDir = backupsDir
  if (res.errors.length) res.ok = false
  if (o.logFile) {
    try {
      const prev = JSON.parse(await fs.readFile(o.logFile, 'utf8').catch(() => '[]')) as unknown[]
      await fs.writeFile(o.logFile, JSON.stringify([...prev.slice(-49), { at: new Date().toISOString(), tracksDir: o.tracksDir, ...res }], null, 2))
    } catch { /* log is best-effort */ }
  }
  return res
}
