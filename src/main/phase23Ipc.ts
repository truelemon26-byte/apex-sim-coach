// Phase 2 & 3 IPC: Hall of Fame (A5), setup wizard (C1), mod dependency scan (C2), career export / import and rolling
// backups (C3) and the session index (C4). Registered from index.ts; every handler validates what the renderer sends.
import { app, dialog, ipcMain, shell, type BrowserWindow } from 'electron'
import { promises as fs } from 'fs'
import { join } from 'path'
import { careerBackups, dataDir, store } from './storage'
import { sha256 } from './careerBackups'
import { runSetupCheck } from './setupCheck'
import { scanAcContent } from './modScan'
import { findAcRoot } from './setupCheck'
import { acRootFrom, findContentManager } from './ac/launcher'
import { steamLibraries } from './tracks/scanner'
import { pureStatus } from './ac/pureWeather'
import { detectTwoReal } from './ac/twoReal'
import { trophyStatus } from './trophies/installer'
import { APP_VERSION } from '../shared/appVersion'
import { BUNDLE_EXT, buildBundle, careerShapeProblems, validateImport, isBackupName } from '../shared/career/saveBundle'
import { migrateCareer } from '../shared/career/engine'
import { normaliseHall, retireBlocker, type HallEntry } from '../shared/career/hallOfFame'
import { isPlainObject } from '../shared/safety'
import { setupState } from '../shared/setup/wizard'
import type { CarEntry } from '../shared/cars'

export interface Phase23Deps {
  win: () => BrowserWindow | null; cars: () => Promise<CarEntry[]>; trophyDir: () => string
  /** v1.5.39 full audit: called after a career is adopted (import, backup restore, retirement) so the save slots detach it. */
  onAdopt?: () => Promise<unknown>
}

const ok = <T>(value: T) => ({ ok: true as const, value })
const err = (e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : String(e) })

export function registerPhase23Ipc(d: Phase23Deps) {
  const setupDeps = async () => {
    const s = await store.settings()
    return {
      cars: await d.cars().catch(() => [] as CarEntry[]), documentsDir: app.getPath('documents'), acRootOverride: setupState(s).acRoot,
      findContentManager, acRootFrom, steamLibraries,
      pureInstalled: async (root: string, docs: string) => (await pureStatus(root, docs)).installed,
      twoReal: (root: string, docs: string) => detectTwoReal(root, docs),
      trophies: async () => { const t = await trophyStatus(d.trophyDir()); return { installed: Object.keys(t.installed ?? {}).length, total: t.total } }
    }
  }

  // ── C1 setup wizard
  ipcMain.handle('setup:check', async () => { try { return ok(await runSetupCheck(await setupDeps())) } catch (e) { return err(e) } })
  ipcMain.handle('setup:pickAcFolder', async () => {
    const w = d.win()
    const r = w ? await dialog.showOpenDialog(w, { title: 'Choose your Assetto Corsa folder (the one with acs.exe)', properties: ['openDirectory'] }) : { canceled: true, filePaths: [] as string[] }
    return r.canceled || !r.filePaths[0] ? null : r.filePaths[0]
  })

  // ── C2 mod dependencies
  ipcMain.handle('mods:scan', async () => {
    try { const { root } = await findAcRoot(await setupDeps()); return ok(await scanAcContent(root)) } catch (e) { return err(e) }
  })

  // ── C3 export / import / rolling backups
  ipcMain.handle('career:export', async (_e, driverName?: string) => {
    try {
      const career = await store.career()
      const bundle = buildBundle(career, { appVersion: APP_VERSION, driverName: typeof driverName === 'string' ? driverName.slice(0, 60) : '' }, sha256)
      const w = d.win()
      const stamp = bundle.exportedAt.slice(0, 10)
      const r = w ? await dialog.showSaveDialog(w, { title: 'Export career', defaultPath: join(app.getPath('documents'), `Apex career ${stamp}.${BUNDLE_EXT}`), filters: [{ name: 'Apex career save', extensions: ['json'] }] }) : { canceled: true, filePath: undefined }
      if (r.canceled || !r.filePath) return ok(null)
      const tmp = `${r.filePath}.${process.pid}.tmp`
      await fs.writeFile(tmp, JSON.stringify(bundle, null, 1))
      await fs.rename(tmp, r.filePath)
      return ok({ file: r.filePath, summary: bundle.summary, checksum: bundle.checksum })
    } catch (e) { return err(e) }
  })
  ipcMain.handle('career:import', async () => {
    try {
      const w = d.win()
      const r = w ? await dialog.showOpenDialog(w, { title: 'Import career', properties: ['openFile'], filters: [{ name: 'Apex career save', extensions: ['json'] }] }) : { canceled: true, filePaths: [] as string[] }
      if (r.canceled || !r.filePaths[0]) return ok(null)
      const st = await fs.stat(r.filePaths[0])
      if (st.size > 64 * 1024 * 1024) return err(new Error('That file is too large to be a career save.'))
      const check = validateImport(await fs.readFile(r.filePaths[0], 'utf8'), sha256)
      if (!check.ok) return err(new Error(check.error))
      const career = migrateCareer(check.career as unknown as Record<string, unknown>)
      // safety first: the current career is backed up before the renderer applies the import
      const safety = await careerBackups().snapshot(await store.career(), 'pre-import')
      return ok({ career, summary: check.summary, meta: check.meta, safety, file: r.filePaths[0] })
    } catch (e) { return err(e) }
  })
  ipcMain.handle('career:backups:list', async () => { try { return ok(await careerBackups().list()) } catch (e) { return err(e) } })
  ipcMain.handle('career:backups:restore', async (_e, file: string) => {
    try {
      if (!isBackupName(file)) throw new Error('Not a career backup.')
      const career = await careerBackups().read(file)
      const safety = await careerBackups().snapshot(await store.career(), 'pre-restore')
      return ok({ career, safety })
    } catch (e) { return err(e) }
  })
  ipcMain.handle('career:adopt', async (_e, c: unknown) => {
    try {
      const problems = careerShapeProblems(c)
      if (problems.length) throw new Error(problems.join('; '))
      await store.adoptCareer(migrateCareer(c as Record<string, unknown>))
      await d.onAdopt?.()
      return ok(true)
    } catch (e) { return err(e) }
  })
  ipcMain.handle('career:backups:open', async () => { const dir = join(dataDir(), 'backups', 'career'); await fs.mkdir(dir, { recursive: true }); await shell.openPath(dir); return true })

  // ── A5 Hall of Fame
  ipcMain.handle('hall:get', async () => { try { return ok(await store.hall()) } catch (e) { return err(e) } })
  ipcMain.handle('hall:add', async (_e, entry: HallEntry) => {
    try {
      if (!isPlainObject(entry)) throw new Error('Not a Hall of Fame entry.')
      const valid = normaliseHall({ entries: [entry] }).entries[0]
      if (!valid) throw new Error('Not a Hall of Fame entry.')
      const why = retireBlocker(await store.career())
      if (why) throw new Error(why)
      await careerBackups().snapshot(await store.career(), 'pre-retire')
      return ok(await store.addToHall(valid))
    } catch (e) { return err(e) }
  })

  // ── C4 session index
  ipcMain.handle('sessions:index', async () => store.visible(await store.sessionIndex()))
}
