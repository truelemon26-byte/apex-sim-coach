// Installs 2REAL's app zip into an Assetto Corsa folder. The carpack is not part of this step.
// The old TrafficTool folder and cache\lua* are removed only when the zip is present, so a missing zip
// cannot leave the player with no 2REAL at all.
import { spawn } from 'child_process'
import { existsSync, promises as fs } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { TWO_REAL_APP_ZIP, twoRealCleanPaths, twoRealInstallNote } from '../../shared/career/twoRealInstall'

export interface TwoRealInstallResult { ok: boolean; cleaned: string[]; installed: boolean; reason: string }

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

async function findFile(root: string, name: string): Promise<string | null> {
  const entries = await listDir(root)
  for (const e of entries) {
    const p = join(root, e)
    const st = await fs.stat(p).catch(() => null)
    if (!st) continue
    if (st.isDirectory()) {
      const hit = await findFile(p, name)
      if (hit) return hit
    } else if (e === name) return p
  }
  return null
}

async function copyTree(from: string, to: string) {
  await fs.mkdir(to, { recursive: true })
  await fs.cp(from, to, { recursive: true })
}

/**
 * Clean-install the 2REAL app. Does nothing destructive when the zip is missing.
 * Looks inside the zip for apps/lua/TrafficTool and extension/lua/new-modes/traffic and copies those trees in.
 */
export async function installTwoRealApp(acRoot: string, zipPath: string | null | undefined): Promise<TwoRealInstallResult> {
  if (!zipPath || !existsSync(zipPath)) {
    return { ok: false, cleaned: [], installed: false, reason: `${TWO_REAL_APP_ZIP} is not on this PC yet. ${twoRealInstallNote}` }
  }
  const cleaned = await removeTwoRealLeftovers(acRoot)
  const stage = await fs.mkdtemp(join(tmpdir(), 'apex-2real-'))
  try {
    await unzip(zipPath, stage)
    const tool = await findFile(stage, 'TrafficTool.lua')
    const mode = await findFile(stage, 'mode.lua')
    if (!tool) return { ok: false, cleaned, installed: false, reason: 'The app zip has no TrafficTool.lua. It was not installed.' }
    const toolDir = join(tool, '..')
    await copyTree(toolDir, join(acRoot, 'apps', 'lua', 'TrafficTool'))
    if (mode && mode.includes(`${join('new-modes', 'traffic')}`)) {
      await copyTree(join(mode, '..'), join(acRoot, 'extension', 'lua', 'new-modes', 'traffic'))
    }
    return { ok: true, cleaned, installed: true, reason: `Installed ${TWO_REAL_APP_ZIP}. Install the carpack next, not before.` }
  } finally {
    await fs.rm(stage, { recursive: true, force: true }).catch(() => {})
  }
}
