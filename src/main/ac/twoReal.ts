// v1.5.2 2REAL Traffic (main process): detect the install, and apply / restore the traffic mode's settings file for
// one career race. Nothing of 2REAL is copied or changed — see src/shared/career/twoReal.ts for what is written and why.
//
//   detect:  <AC>\apps\lua\TrafficTool\TrafficTool.lua + manifest.ini VERSION, <AC>\extension\lua\new-modes\traffic\mode.lua
//            (2REAL's mode sets 'newmode.2REAL.traffic.active'), CSP build from Documents\Assetto Corsa\cfg\extension\state\version.ini,
//            <track>\[<layout>\]data\traffic.json
//   apply:   Documents\Assetto Corsa\cfg\extension\state\lua\new_modes\traffic__settings.ini  (the user's own copy is
//            backed up first; a run that crashed can't overwrite an older backup)
//   restore: when AC closes (waitForResult), and again at app start if a backup is still there and AC isn't running.
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { modeSettingsIni, NO_TWO_REAL, sanitiseTwoRealSettings, type TwoRealSettings, type TwoRealStatus } from '../../shared/career/twoReal'

const NO_ORIGINAL = '; apex: there was no traffic__settings.ini before this race\n'
export const modeSettingsPath = (docs: string) => join(docs, 'cfg', 'extension', 'state', 'lua', 'new_modes', 'traffic__settings.ini')
const backupPath = (backupDir: string) => join(backupDir, 'traffic__settings.ini.apex-backup')
const read = (p: string) => fs.readFile(p, 'utf8').catch(() => null)

export async function detectTwoReal(acRoot: string | null, docs: string, track?: { folder?: string; layout?: string | null }): Promise<TwoRealStatus> {
  if (!acRoot) return NO_TWO_REAL
  const app = join(acRoot, 'apps', 'lua', 'TrafficTool')
  const manifest = await read(join(app, 'manifest.ini'))
  const installed = existsSync(join(app, 'TrafficTool.lua')) && manifest != null
  const version = manifest ? /^\s*VERSION\s*=\s*(.+?)\s*$/im.exec(manifest)?.[1] ?? null : null
  const modeLua = await read(join(acRoot, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'))
  const modeInstalled = !!modeLua && modeLua.includes('newmode.2REAL.traffic.active')
  const ver = await read(join(docs, 'cfg', 'extension', 'state', 'version.ini'))
  const build = ver ? Number(/^\s*BUILD\s*=\s*(\d+)/im.exec(ver)?.[1]) || null : null
  const present = existsSync(join(acRoot, 'dwrite.dll')) && existsSync(join(acRoot, 'extension', 'lua'))
  let trackTraffic: boolean | null = null
  if (track?.folder && /^[\w .+()-]+$/.test(track.folder) && (!track.layout || /^[\w .+()-]+$/.test(track.layout))) {
    const base = join(acRoot, 'content', 'tracks', track.folder)
    trackTraffic = existsSync(join(base, ...(track.layout ? [track.layout] : []), 'data', 'traffic.json'))
  }
  return { installed, version, modeInstalled, csp: { present, build }, trackTraffic }
}

/** Back the user's mode settings up (once) and write this race's. Returns the file written. */
export async function applyTwoReal(docs: string, backupDir: string, raw: unknown): Promise<{ file: string; settings: TwoRealSettings }> {
  const settings = sanitiseTwoRealSettings(raw)
  if (!settings) throw new Error('Invalid 2REAL settings.')
  const file = modeSettingsPath(docs), bak = backupPath(backupDir)
  await fs.mkdir(backupDir, { recursive: true })
  await fs.mkdir(join(file, '..'), { recursive: true })
  if (!existsSync(bak)) { // a backup left by a crashed run is the user's real original: never overwrite it
    const cur = await read(file)
    await fs.writeFile(bak + '.tmp', cur ?? NO_ORIGINAL, 'utf8'); await fs.rename(bak + '.tmp', bak)
  }
  await fs.writeFile(file + '.apex.tmp', modeSettingsIni(settings), 'utf8'); await fs.rename(file + '.apex.tmp', file)
  return { file, settings }
}

/** Put the user's own file back (or remove ours if they had none). True when something was restored. */
export async function restoreTwoReal(docs: string, backupDir: string): Promise<boolean> {
  const file = modeSettingsPath(docs), bak = backupPath(backupDir)
  const orig = await read(bak)
  if (orig == null) return false
  try {
    if (orig === NO_ORIGINAL) await fs.rm(file, { force: true })
    else { await fs.writeFile(file + '.restore.tmp', orig, 'utf8'); await fs.rename(file + '.restore.tmp', file) }
    await fs.unlink(bak)
    return true
  } catch { return false } // keep the backup for the next attempt
}

export async function recoverTwoReal(docs: string, backupDir: string, isRunning: (image: string) => Promise<boolean>): Promise<'restored' | 'ac-running' | null> {
  if (!existsSync(backupPath(backupDir))) return null
  if ((await isRunning('acs.exe')) || (await isRunning('acs_pro.exe'))) return 'ac-running'
  return (await restoreTwoReal(docs, backupDir)) ? 'restored' : null
}
