// Phase 3 · C3 rolling career backups: whenever the career is saved a timestamped snapshot goes into
// <data>/backups/career (atomic temp-file + rename), identical consecutive saves are skipped, and only the newest 10
// automatic snapshots (plus the newest 5 safety snapshots taken before an import, a restore or a retirement) are kept.
import { createHash } from 'crypto'
import { promises as fs, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { CareerState } from '../shared/career/engine'
import { BACKUP_KEEP, SAFETY_KEEP, backupFileName, backupsToPrune, bundleSummary, careerShapeProblems, isBackupName, parseBackupName, type BackupInfo, type BackupKind } from '../shared/career/saveBundle'
import { migrateCareer } from '../shared/career/engine'

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

export class CareerBackups {
  private lastHash: string | null = null
  private lastAutoAt = 0
  private chain: Promise<unknown> = Promise.resolve()
  constructor(private dir: string, private now: () => Date = () => new Date(), private keep = BACKUP_KEEP, private safetyKeep = SAFETY_KEEP) {}
  private ensure() { if (!existsSync(this.dir)) mkdirSync(this.dir, { recursive: true }) }
  private async files(): Promise<string[]> { try { return (await fs.readdir(this.dir)).filter(isBackupName) } catch { return [] } }

  /** Snapshot the career (serialised: two quick saves never race). Returns the file written, or null when skipped. */
  snapshot(career: CareerState, kind: BackupKind = 'auto'): Promise<string | null> {
    const run = async () => {
      if (!career || typeof career !== 'object') return null
      const body = JSON.stringify(career)
      const h = sha256(body)
      if (kind === 'auto') {
        const nowMs = this.now().getTime()
        if (nowMs - this.lastAutoAt < 30000) return null // at most one auto backup every 30s
        // Stable hash: ignore volatile timestamps so identical career state is skipped
        const stable = JSON.stringify({ ...career, updatedAt: undefined, version: undefined })
        const hs = sha256(stable)
        if (hs === this.lastHash) return null
        if (this.lastHash === null) { const newest = (await this.list()).find((b) => b.kind === 'auto'); if (newest) { try { if (sha256(JSON.stringify({ ...JSON.parse(await fs.readFile(join(this.dir, newest.file), 'utf8')), updatedAt: undefined, version: undefined })) === hs) { this.lastHash = hs; return null } } catch { /* unreadable: write a new one */ } } }
        this.lastAutoAt = nowMs
      }
      this.ensure()
      let name = backupFileName(kind, this.now())
      for (let i = 1; existsSync(join(this.dir, name)); i++) name = name.replace(/(-\d+)?\.json$/, `-${i}.json`)
      const tmp = join(this.dir, `.${name}.${process.pid}.tmp`)
      await fs.writeFile(tmp, body)
      await fs.rename(tmp, join(this.dir, name))
      if (kind === 'auto') this.lastHash = (kind === 'auto' ? sha256(JSON.stringify({ ...career, updatedAt: undefined, version: undefined })) : h)
      for (const f of backupsToPrune(await this.files(), this.keep, this.safetyKeep)) await fs.rm(join(this.dir, f), { force: true })
      return name
    }
    const p = this.chain.then(run, run)
    this.chain = p.catch(() => null)
    return p
  }

  async list(): Promise<BackupInfo[]> {
    const out: BackupInfo[] = []
    for (const f of (await this.files()).sort().reverse()) {
      const p = parseBackupName(f)!
      let bytes = 0, summary: BackupInfo['summary'] = null
      try { const st = await fs.stat(join(this.dir, f)); bytes = st.size; summary = bundleSummary(JSON.parse(await fs.readFile(join(this.dir, f), 'utf8'))) } catch { /* damaged backup: listed without a summary */ }
      out.push({ file: f, kind: p.kind, savedAt: p.savedAt, bytes, summary })
    }
    return out
  }

  /** Read a backup for restoring (only names this class writes; validated and migrated). */
  async read(file: string): Promise<CareerState> {
    if (!isBackupName(file)) throw new Error('Not a career backup.')
    const raw = JSON.parse(await fs.readFile(join(this.dir, file), 'utf8'))
    const problems = careerShapeProblems(raw)
    if (problems.length) throw new Error(`That backup is damaged: ${problems.join('; ')}.`)
    return migrateCareer(raw)
  }
}
