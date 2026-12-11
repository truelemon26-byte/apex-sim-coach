// Track-pack installer: pure logic (no fs / child processes), so it can be unit-tested.
// Archives are listed with an extractor (7-Zip `l -slt`, UnRAR `lt`, bsdtar/tar.exe `-tv`); this module finds the AC
// track folders inside, works out what installing them would change, and plans a merge that never replaces a stock
// Kunos file and never overwrites anything without a backup first.

export type ArchiveFormat = 'zip' | '7z' | 'rar'
export const ARCHIVE_EXT: Record<string, ArchiveFormat> = { '.zip': 'zip', '.7z': '7z', '.rar': 'rar' }
export const archiveFormat = (file: string): ArchiveFormat | null => ARCHIVE_EXT[(file.match(/\.[^.\\/]+$/)?.[0] ?? '').toLowerCase()] ?? null

export interface ArchiveFile { path: string; size: number; crc?: string; dir?: boolean; /** Path exactly as the archive stores it (separators, ./ prefix), for the extractor. */ raw?: string }

export interface DetectedLayout { layout: string | null; uiPath: string }
export interface DetectedTrack {
  /** AC folder id, e.g. "moor" or "ks_highlands". */
  id: string
  /** Path of the track folder inside the archive ("content/tracks/moor" or "moor"), '/'-separated. */
  prefix: string
  /** true when the archive wraps tracks in content/tracks/. */
  wrapped: boolean
  layouts: DetectedLayout[]
  /** Files below the prefix, paths relative to it. */
  files: ArchiveFile[]
  bytes: number
}

/** '/'-separated, no leading "./" or "/", no trailing "/". */
export function normPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '').replace(/\/+$/, '')
}

/** A path that would escape the extraction folder (zip-slip) or is absolute. */
export function unsafePath(p: string): boolean {
  const n = p.replace(/\\/g, '/')
  return /^([a-z]:|\/)/i.test(n) || n.split('/').some((s) => s === '..')
}

const UI_RE = /^(?:(.*)\/)?([^/]+)\/ui\/(?:([^/]+)\/)?ui_track\.json$/i

/** Finds every AC track folder in an archive listing (a folder holding ui/ui_track.json or ui/<layout>/ui_track.json plus models). */
export function detectTracks(entries: ArchiveFile[]): DetectedTrack[] {
  const files = entries.filter((e) => !e.dir).map((e) => ({ ...e, path: normPath(e.path) }))
  const byPrefix = new Map<string, DetectedTrack>()
  for (const f of files) {
    const m = f.path.match(UI_RE)
    if (!m) continue
    const parent = m[1] ?? ''
    const id = m[2]
    // skins and other nested ui folders are not track roots
    if (/(^|\/)skins(\/|$)/i.test(parent) || /^(ui|skins|data|ai|extension)$/i.test(id)) continue
    const prefix = parent ? `${parent}/${id}` : id
    const t = byPrefix.get(prefix) ?? { id, prefix, wrapped: /(^|\/)content\/tracks$/i.test(parent), layouts: [], files: [], bytes: 0 }
    t.layouts.push({ layout: m[3] ?? null, uiPath: f.path })
    byPrefix.set(prefix, t)
  }
  // a prefix nested inside another detected track is part of that track
  const prefixes = [...byPrefix.keys()]
  for (const p of prefixes) if (prefixes.some((q) => q !== p && p.startsWith(q + '/'))) byPrefix.delete(p)
  const out: DetectedTrack[] = []
  for (const t of byPrefix.values()) {
    const under = files.filter((f) => f.path.toLowerCase().startsWith(t.prefix.toLowerCase() + '/'))
    t.files = under.map((f) => ({ ...f, path: f.path.slice(t.prefix.length + 1) }))
    t.bytes = t.files.reduce((a, f) => a + f.size, 0)
    // needs track geometry: a .kn5 or models*.ini (an add-on layout ships models_<layout>.ini and its own kn5)
    if (!t.files.some((f) => /\.kn5$/i.test(f.path) || /^models[^/]*\.ini$/i.test(f.path))) continue
    t.layouts.sort((a, b) => (a.layout ?? '').localeCompare(b.layout ?? ''))
    out.push(t)
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}

// ───────────────────────────── listing parsers

/** `7za l -slt -ba` (or full `l -slt`) output. */
export function parse7zSlt(text: string): ArchiveFile[] {
  const out: ArchiveFile[] = []
  for (const block of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const f: Record<string, string> = {}
    for (const line of block.split('\n')) { const m = line.match(/^([A-Za-z ]+?) = (.*)$/); if (m) f[m[1]] = m[2] }
    if (!f.Path || !('Size' in f || 'Attributes' in f || 'Folder' in f)) continue
    // the archive's own header block has Type = zip/7z and no Attributes/Folder
    if (f.Type && !('Attributes' in f) && !('Folder' in f)) continue
    const dir = f.Folder === '+' || /^D/.test(f.Attributes ?? '')
    out.push({ path: normPath(f.Path), raw: f.Path, size: parseInt(f.Size || '0', 10) || 0, crc: f.CRC ? f.CRC.toUpperCase() : undefined, dir })
  }
  return out
}

/** `UnRAR lt` (technical listing) output. */
export function parseUnrarLt(text: string): ArchiveFile[] {
  const out: ArchiveFile[] = []
  let cur: ArchiveFile | null = null
  const push = () => { if (cur && cur.path) out.push(cur); cur = null }
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const m = raw.match(/^\s*([A-Za-z0-9 ]+?):\s(.*)$/)
    if (!m) continue
    const [k, v] = [m[1].trim(), m[2].trim()]
    if (k === 'Name') { push(); cur = { path: normPath(v), raw: v, size: 0 } }
    else if (!cur) continue
    else if (k === 'Type') cur.dir = /directory/i.test(v)
    else if (k === 'Size') cur.size = parseInt(v, 10) || 0
    else if (k === 'CRC32') cur.crc = v.toUpperCase()
  }
  push()
  return out
}

/** bsdtar / Windows tar.exe `-tv` output: "-rw-r--r--  0 0 0  100 Dec 11 16:54 path". */
export function parseTarTv(text: string): ArchiveFile[] {
  const out: ArchiveFile[] = []
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = line.match(/^([-dlhrwxsStT]{10})\s+\S+\s+\S+\s+\S+\s+(\d+)\s+\w{3}\s+\d{1,2}\s+(?:\d{1,2}:\d{2}|\d{4})\s+(.+)$/)
    if (!m) continue
    out.push({ path: normPath(m[3]), raw: m[3], size: parseInt(m[2], 10) || 0, dir: m[1][0] === 'd' })
  }
  return out
}

// ───────────────────────────── status + plan

export type TrackStatus = 'new' | 'identical' | 'differs'
export interface InstalledFile { size: number; crc?: string }

export interface TrackComparison {
  status: TrackStatus
  /** Folder already exists and the archive only adds files (e.g. add-on layouts into ks_highlands). */
  addsToExisting: boolean
  newFiles: string[]
  sameFiles: string[]
  /** Files that exist with different content: backed up, then replaced (mod folders only). */
  changedFiles: string[]
  /** Files that differ inside a stock Kunos folder: always kept, never replaced. */
  protectedFiles: string[]
  /** Same size but no CRC on one side — compared by content during install. */
  uncertain: string[]
}

/**
 * Compares a detected track with what is installed. `installed` is null when the folder does not exist, otherwise the
 * files under it (relative paths, '/'-separated, compared case-insensitively as Windows does).
 */
export function compareTrack(t: DetectedTrack, installed: Map<string, InstalledFile> | null, stockFolder: boolean): TrackComparison {
  const c: TrackComparison = { status: 'new', addsToExisting: false, newFiles: [], sameFiles: [], changedFiles: [], protectedFiles: [], uncertain: [] }
  if (!installed) { c.newFiles = t.files.map((f) => f.path); return c }
  const lower = new Map([...installed].map(([k, v]) => [k.toLowerCase(), v]))
  for (const f of t.files) {
    const have = lower.get(f.path.toLowerCase())
    if (!have) { c.newFiles.push(f.path); continue }
    if (have.size !== f.size) { (stockFolder ? c.protectedFiles : c.changedFiles).push(f.path); continue }
    if (have.crc && f.crc) { if (have.crc.toUpperCase() === f.crc.toUpperCase()) c.sameFiles.push(f.path); else (stockFolder ? c.protectedFiles : c.changedFiles).push(f.path); continue }
    c.uncertain.push(f.path)
    c.sameFiles.push(f.path)
  }
  if (!c.newFiles.length && !c.changedFiles.length && !c.protectedFiles.length) c.status = 'identical'
  else if (!c.changedFiles.length && !c.protectedFiles.length) { c.status = 'new'; c.addsToExisting = true }
  else c.status = 'differs'
  return c
}

export const STATUS_LABEL: Record<TrackStatus, string> = { new: 'New', identical: 'Already installed (identical)', differs: 'Installed — differs' }

/** Tracks held back by default (shown, unticked, with a warning): development previews and pre-release builds. */
export function heldReason(o: { archiveName: string; tags?: string[]; name?: string; description?: string }): string | null {
  const tags = (o.tags ?? []).map((t) => t.toLowerCase())
  const text = `${o.archiveName} ${o.name ?? ''}`.toLowerCase()
  if (/pre-?release|prerelease/.test(text)) return 'Pre-release build — the author marks it as not finished.'
  if (tags.some((t) => /^(development|dev|preview|wip|beta|alpha)$/.test(t))) return `Tagged “${tags.find((t) => /^(development|dev|preview|wip|beta|alpha)$/.test(t))}” by its author — a development preview.`
  if (/\b(wip|work in progress)\b/.test(`${o.description ?? ''}`.toLowerCase())) return 'Described as a work in progress.'
  return null
}

/** What the installer will do with one file when merging into content/tracks/<id>. */
export type FileAction = 'copy' | 'skip-same' | 'backup-replace' | 'keep-stock'
export function fileAction(exists: boolean, same: boolean, stockFolder: boolean): FileAction {
  if (!exists) return 'copy'
  if (same) return 'skip-same'
  return stockFolder ? 'keep-stock' : 'backup-replace'
}

export const fmtBytes = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`)

/** Which extractor to try first for a format, given what is available. Bundled 7-Zip (7za) reads zip and 7z but not RAR. */
export type ExtractorId = '7za' | '7z' | 'unrar' | 'tar'
export function extractorOrder(fmt: ArchiveFormat, have: Partial<Record<ExtractorId, boolean>>): ExtractorId[] {
  const pref: ExtractorId[] = fmt === 'rar' ? ['7z', 'unrar', 'tar'] : ['7za', '7z', 'tar']
  return pref.filter((x) => have[x])
}

/** The track folder's path as stored in the archive (original separators), from any file below it. */
export function rawPrefix(t: DetectedTrack): string {
  const f = t.files.find((x) => x.raw)
  if (!f?.raw) return t.prefix
  return f.raw.slice(0, Math.max(0, f.raw.length - f.path.length - 1))
}

/** Does a layout ship an AI line? (London Circuit ships an empty 100/ai folder → no.) */
export function layoutHasAi(t: DetectedTrack, layout: string | null): boolean {
  const want = (layout ? `${layout}/ai/fast_lane.ai` : 'ai/fast_lane.ai').toLowerCase()
  return t.files.some((f) => f.path.toLowerCase() === want && f.size > 0)
}

// ───────────────────────────── IPC shapes (main ⇄ renderer)

export interface PackLayoutInfo { layout: string | null; name: string; lengthM?: number; lengthRaw?: string; lengthNote?: string; author?: string; version?: string; country?: string; tags?: string[]; pitboxes?: number; ai: boolean }
export interface PackTrackInfo {
  archive: string
  id: string
  prefix: string
  wrapped: boolean
  /** The destination is a stock Kunos folder (only new files are added; stock files are never replaced). */
  stockFolder: boolean
  layouts: PackLayoutInfo[]
  status: TrackStatus
  addsToExisting: boolean
  counts: { new: number; same: number; changed: number; protected: number }
  bytes: number
  held: string | null
  selectedByDefault: boolean
}
export interface PackArchiveInfo { file: string; name: string; size: number; format: ArchiveFormat; tool?: ExtractorId; error?: string; tracks: PackTrackInfo[] }
export interface PackScanResult { folder: string; tracksDir: string | null; tracksDirNote?: string; archives: PackArchiveInfo[]; extractors: { id: ExtractorId; path: string }[] }
export interface PackProgress { phase: 'scan' | 'extract' | 'merge' | 'rescan' | 'done' | 'cancelled' | 'error'; archive?: string; track?: string; pct?: number; message: string }
export interface PackInstallItem { file: string; ids: string[] }
export interface PackInstallTrackResult { id: string; archive: string; copied: number; replaced: number; keptStock: number; skipped: number }
export interface PackInstallResult { ok: boolean; installed: PackInstallTrackResult[]; backupsDir?: string; cancelled: boolean; errors: string[] }

export const EXTRACTOR_LABEL: Record<ExtractorId, string> = {
  '7za': '7-Zip (7za, bundled — zip and 7z)',
  '7z': '7-Zip (installed — zip, 7z and RAR)',
  unrar: 'UnRAR (from WinRAR — RAR)',
  tar: 'Windows tar.exe (libarchive — zip, 7z, RAR)'
}
