// Phase 3 · C3 career save export / import. An exported career is one self-contained JSON bundle: format + version,
// the career save version, export time, app version, a short summary for the import preview, a SHA-256 checksum of the
// career payload and the career itself. Import validates all of it (format, versions, checksum, the career's shape)
// before anything is applied; the main process takes a safety backup of the current career first.
// Pure: the checksum function is passed in (node:crypto in the main process, a fake in tests).
import { CAREER_VERSION, migrateCareer, type CareerState } from './engine'

export const BUNDLE_FORMAT = 'apex-career-save'
export const BUNDLE_VERSION = 1
export const BUNDLE_EXT = 'apexcareer.json'
export type Checksum = (text: string) => string

export interface BundleSummary { started: boolean; seasons: number; races: number; wins: number; credits: number; licences: number; act: number | null }
export interface CareerBundle {
  format: typeof BUNDLE_FORMAT
  version: number
  careerVersion: number
  exportedAt: string
  appVersion: string
  driverName: string
  summary: BundleSummary
  checksum: string
  career: CareerState
}

export function bundleSummary(c: CareerState): BundleSummary {
  return { started: !!c.started, seasons: c.seasons?.length ?? 0, races: c.stats?.races ?? 0, wins: c.stats?.wins ?? 0, credits: Math.round(c.credits ?? 0), licences: c.licences?.length ?? 0, act: c.story?.act ?? null }
}
/** Canonical text the checksum is taken over. */
export const careerPayload = (c: CareerState) => JSON.stringify(c)

export function buildBundle(career: CareerState, o: { appVersion: string; driverName: string; exportedAt?: string }, sum: Checksum): CareerBundle {
  const c = { ...career, version: CAREER_VERSION }
  return { format: BUNDLE_FORMAT, version: BUNDLE_VERSION, careerVersion: CAREER_VERSION, exportedAt: o.exportedAt ?? new Date().toISOString(), appVersion: o.appVersion, driverName: o.driverName, summary: bundleSummary(c), checksum: `sha256:${sum(careerPayload(c))}`, career: c }
}

/** The minimum a career save must look like before it is migrated and applied. */
export function careerShapeProblems(c: unknown): string[] {
  const x = c as Partial<CareerState> | null
  if (!x || typeof x !== 'object' || Array.isArray(x)) return ['The file does not contain a career.']
  const p: string[] = []
  if (typeof x.started !== 'boolean') p.push('started is missing')
  if (typeof x.credits !== 'number' || !Number.isFinite(x.credits)) p.push('credits are missing or not a number')
  if (!Array.isArray(x.ledger)) p.push('the ledger is missing')
  if (!Array.isArray(x.seasons)) p.push('seasons are missing')
  if (!Array.isArray(x.cars)) p.push('the garage cars are missing')
  if (x.version != null && (typeof x.version !== 'number' || x.version > CAREER_VERSION)) p.push(`career save version ${String(x.version)} is newer than this app understands (${CAREER_VERSION})`)
  return p
}

export interface ImportMeta { exportedAt: string | null; appVersion: string | null; driverName: string | null; verified: boolean }
export type ImportCheck =
  | { ok: true; career: CareerState; summary: BundleSummary; meta: ImportMeta }
  | { ok: false; error: string }

/** Validate an imported file's text: a bundle (checksum verified) or a plain career.json (shape-checked, marked unverified). */
export function validateImport(text: string, sum: Checksum): ImportCheck {
  let raw: unknown
  try { raw = JSON.parse(String(text ?? '').replace(/^\uFEFF/, '')) } catch { return { ok: false, error: 'That file is not valid JSON.' } }
  const b = raw as Partial<CareerBundle> | null
  if (b && typeof b === 'object' && b.format === BUNDLE_FORMAT) {
    if (typeof b.version !== 'number' || b.version > BUNDLE_VERSION) return { ok: false, error: `This career was exported by a newer version of Apex (bundle v${String(b.version)}). Update the app first.` }
    if (typeof b.careerVersion !== 'number' || b.careerVersion > CAREER_VERSION) return { ok: false, error: `This career save (v${String(b.careerVersion)}) is newer than this app understands (v${CAREER_VERSION}).` }
    const problems = careerShapeProblems(b.career)
    if (problems.length) return { ok: false, error: `The career in that file is damaged: ${problems.join('; ')}.` }
    if (typeof b.checksum !== 'string' || b.checksum !== `sha256:${sum(careerPayload(b.career as CareerState))}`) return { ok: false, error: 'The checksum does not match: the file was changed or damaged after it was exported.' }
    const career = migrateCareer(b.career)
    return { ok: true, career, summary: bundleSummary(career), meta: { exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : null, appVersion: typeof b.appVersion === 'string' ? b.appVersion : null, driverName: typeof b.driverName === 'string' ? b.driverName : null, verified: true } }
  }
  const problems = careerShapeProblems(raw)
  if (problems.length) return { ok: false, error: problems.length === 1 && problems[0].startsWith('The file') ? problems[0] : `Not an Apex career save: ${problems.join('; ')}.` }
  const career = migrateCareer(raw)
  return { ok: true, career, summary: bundleSummary(career), meta: { exportedAt: null, appVersion: null, driverName: null, verified: false } }
}

// ───────────────────────────── rolling backups (names and pruning; the files are written by src/main/careerBackups.ts)

export const BACKUP_KEEP = 10
export const SAFETY_KEEP = 5
export type BackupKind = 'auto' | 'pre-import' | 'pre-restore' | 'pre-retire'
export interface BackupInfo { file: string; kind: BackupKind; savedAt: string; bytes: number; summary: BundleSummary | null }
const pad = (n: number, w = 2) => String(n).padStart(w, '0')
/** career-20261217-114700-123-auto.json (UTC, sorts by time). */
export function backupFileName(kind: BackupKind, at: Date): string {
  return `career-${at.getUTCFullYear()}${pad(at.getUTCMonth() + 1)}${pad(at.getUTCDate())}-${pad(at.getUTCHours())}${pad(at.getUTCMinutes())}${pad(at.getUTCSeconds())}-${pad(at.getUTCMilliseconds(), 3)}-${kind}.json`
}
const NAME = /^career-(\d{8})-(\d{6})-(\d{3})-(auto|pre-import|pre-restore|pre-retire)(?:-\d+)?\.json$/
export function parseBackupName(f: string): { kind: BackupKind; savedAt: string } | null {
  const m = NAME.exec(f)
  if (!m) return null
  const [d, t, ms, kind] = [m[1], m[2], m[3], m[4] as BackupKind]
  return { kind, savedAt: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}.${ms}Z` }
}
export const isBackupName = (f: string) => typeof f === 'string' && !/[\\/]/.test(f) && parseBackupName(f) !== null
/** Files to delete so that only the newest BACKUP_KEEP automatic and SAFETY_KEEP safety backups remain. */
export function backupsToPrune(files: string[], keep = BACKUP_KEEP, safetyKeep = SAFETY_KEEP): string[] {
  const parsed = files.map((f) => ({ f, p: parseBackupName(f) })).filter((x) => x.p) as { f: string; p: { kind: BackupKind; savedAt: string } }[]
  const newest = (xs: typeof parsed) => [...xs].sort((a, b) => b.f.localeCompare(a.f))
  const auto = newest(parsed.filter((x) => x.p.kind === 'auto'))
  const safety = newest(parsed.filter((x) => x.p.kind !== 'auto'))
  return [...auto.slice(keep), ...safety.slice(safetyKeep)].map((x) => x.f)
}
