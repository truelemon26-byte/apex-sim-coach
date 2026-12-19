// Installs 2REAL 2.2.17 from the two staged zips. The app zip is installed first; the carpack is second.
// Old apps\lua\TrafficTool, cache\lua and cache\lua_shaders are removed only when the app zip is present.
import { spawn } from 'child_process'
import { existsSync, promises as fs } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { TWO_REAL_APP_ZIP, TWO_REAL_CARPACK_ZIP, twoRealCleanPaths, twoRealInstallNote } from '../../shared/career/twoRealInstall'

export interface TwoRealInstallResult {
  ok: boolean
  cleaned: string[]
  installed: boolean
  carpack: boolean
  shutoko: string[]
  reason: string
}

async function listDir(dir: string): Promise<string[]> {
  try { return await fs.readdir(dir) } catch { return [] }
}

/** Delete the previous TrafficTool install and CSP's lua caches. Returns the paths that existed and were removed. */
export async function removeTwoRealLeftovers(acRoot: string): Promise<string[]> {
  const names = await listDir(join(acRoot, 'cache'))
  const paths = twoRealCleanPaths(acRoot, names.length ? names : ['lua', 'lua_shaders'])
  const removed: string[] = []
  for (const p of [paths.trafficTool, ...paths.cacheLuaDirs]) {
    if (!existsSync(p)) continue
    await fs.rm(p, { recursive: true, force: true })
    removed.push(p)
  }
  return removed
}

function unzip(zip: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('python3', ['-c', 'import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', zip, dest], { stdio: 'ignore' })
    child.on('error', reject)
    child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`unzip failed (${code})`)))
  })
}

async function copyTree(from: string, to: string) {
  await fs.mkdir(to, { recursive: true })
  await fs.cp(from, to, { recursive: true })
}

/** Move an existing CSP traffic mode aside once, the way 2REAL's installer does, then copy 2REAL's mode in. */
async function installTrafficMode(acRoot: string, modeSrc: string) {
  const dest = join(acRoot, 'extension', 'lua', 'new-modes', 'traffic')
  const disabled = join(dest, 'disabled')
  if (existsSync(dest) && !existsSync(disabled)) {
    await fs.mkdir(disabled, { recursive: true })
    for (const name of await listDir(dest)) {
      if (name === 'disabled') continue
      await fs.rename(join(dest, name), join(disabled, name)).catch(async () => {
        await fs.cp(join(dest, name), join(disabled, name), { recursive: true })
        await fs.rm(join(dest, name), { recursive: true, force: true })
      })
    }
  }
  await fs.mkdir(dest, { recursive: true })
  for (const name of await listDir(modeSrc)) {
    await fs.cp(join(modeSrc, name), join(dest, name), { recursive: true })
  }
}

/**
 * Shutoko traffic files, matching the 1.0.8 install: only onto a track that is already in content\\tracks,
 * only traffic.json (surfaces.ini is left to CSP), and never over an existing traffic.json.
 */
async function installShutoko(acRoot: string, modRoot: string): Promise<string[]> {
  const tracksRoot = join(modRoot, 'content', 'tracks')
  const copied: string[] = []
  for (const track of await listDir(tracksRoot)) {
    const installed = join(acRoot, 'content', 'tracks', track)
    if (!existsSync(installed)) continue
    const srcTrack = join(tracksRoot, track)
    for (const layout of await listDir(srcTrack)) {
      const traffic = join(srcTrack, layout, 'data', 'traffic.json')
      if (!existsSync(traffic)) continue
      if (!existsSync(join(installed, layout)) && layout !== 'data') continue
      const destDir = layout === 'data' ? join(installed, 'data') : join(installed, layout, 'data')
      if (!existsSync(join(installed, layout === 'data' ? '' : layout)) && layout !== 'data') continue
      const dest = join(destDir, 'traffic.json')
      if (existsSync(dest)) continue
      await fs.mkdir(destDir, { recursive: true })
      await fs.copyFile(traffic, dest)
      copied.push(dest)
    }
  }
  return copied
}

/** App zip: TrafficTool/ → apps\\lua\\TrafficTool, its CSP mode, then Shutoko only where the track is installed. */
export async function installTwoRealApp(acRoot: string, zipPath: string | null | undefined): Promise<TwoRealInstallResult> {
  if (!zipPath || !existsSync(zipPath)) {
    return { ok: false, cleaned: [], installed: false, carpack: false, shutoko: [], reason: `${TWO_REAL_APP_ZIP} is not on this PC yet. ${twoRealInstallNote}` }
  }
  const cleaned = await removeTwoRealLeftovers(acRoot)
  const stage = await fs.mkdtemp(join(tmpdir(), 'apex-2real-app-'))
  try {
    await unzip(zipPath, stage)
    const tool = join(stage, 'TrafficTool')
    if (!existsSync(join(tool, 'TrafficTool.lua'))) {
      return { ok: false, cleaned, installed: false, carpack: false, shutoko: [], reason: 'The app zip has no top-level TrafficTool/TrafficTool.lua. Nothing was installed.' }
    }
    await copyTree(tool, join(acRoot, 'apps', 'lua', 'TrafficTool'))
    const mode = join(tool, 'installer', 'mode')
    if (existsSync(join(mode, 'mode.lua'))) await installTrafficMode(acRoot, mode)
    const shutoko = await installShutoko(acRoot, join(stage, '2REAL_Shutoku_Traffic_Mod'))
    return { ok: true, cleaned, installed: true, carpack: false, shutoko, reason: `Installed ${TWO_REAL_APP_ZIP}. Install ${TWO_REAL_CARPACK_ZIP} next, not before.` }
  } finally {
    await fs.rm(stage, { recursive: true, force: true }).catch(() => {})
  }
}

/** Carpack zip already has apps/lua/TrafficTool/data/. It is copied onto the app, which must already be installed. */
export async function installTwoRealCarpack(acRoot: string, zipPath: string | null | undefined): Promise<TwoRealInstallResult> {
  const tool = join(acRoot, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua')
  if (!existsSync(tool)) {
    return { ok: false, cleaned: [], installed: false, carpack: false, shutoko: [], reason: `Install ${TWO_REAL_APP_ZIP} before ${TWO_REAL_CARPACK_ZIP}. The app folder is not there yet.` }
  }
  if (!zipPath || !existsSync(zipPath)) {
    return { ok: false, cleaned: [], installed: true, carpack: false, shutoko: [], reason: `${TWO_REAL_CARPACK_ZIP} is not on this PC yet. The app is already installed.` }
  }
  const stage = await fs.mkdtemp(join(tmpdir(), 'apex-2real-cars-'))
  try {
    await unzip(zipPath, stage)
    const data = join(stage, 'apps', 'lua', 'TrafficTool', 'data')
    if (!existsSync(data)) {
      return { ok: false, cleaned: [], installed: true, carpack: false, shutoko: [], reason: 'The carpack zip has no apps/lua/TrafficTool/data. It was not installed.' }
    }
    await copyTree(data, join(acRoot, 'apps', 'lua', 'TrafficTool', 'data'))
    return { ok: true, cleaned: [], installed: true, carpack: true, shutoko: [], reason: `Installed ${TWO_REAL_CARPACK_ZIP} into apps\\lua\\TrafficTool\\data.` }
  } finally {
    await fs.rm(stage, { recursive: true, force: true }).catch(() => {})
  }
}

/** Clean install: app zip first (wipe + TrafficTool + Shutoko), then the carpack into TrafficTool\\data. */
export async function installTwoReal(acRoot: string, zips: { appZip?: string | null; carpackZip?: string | null }): Promise<TwoRealInstallResult> {
  const app = await installTwoRealApp(acRoot, zips.appZip)
  if (!app.installed) return app
  if (!zips.carpackZip) return app
  const cars = await installTwoRealCarpack(acRoot, zips.carpackZip)
  return { ...cars, cleaned: app.cleaned, shutoko: app.shutoko, ok: app.ok && cars.ok, installed: true }
}
