// v1.4.2 "Launch in Assetto Corsa" (main process). See src/shared/career/acLaunch.ts for the sources.
//
// Method 1 (preferred) — Content Manager, when installed: CM registers the acmanager: URL scheme under
//   HKCU\Software\Classes\acmanager\shell\open\command = "<Content Manager.exe>" "%1"
//   (AcManager.Tools/Helpers/CustomUriSchemeHelper.cs). We write the race.ini to the app's data folder
//   and open acmanager://race/config?configFile=<that file>, which CM reads and starts with its own
//   launcher settings (Steam handling, CSP, its own race.ini handling).
// Method 2 (fallback) — Assetto Corsa directly: back up Documents\Assetto Corsa\cfg\race.ini, write
//   ours, make sure steam_appid.txt (244210) exists in the AC folder, start acs.exe (acs_pro.exe if
//   present) with the AC folder as working directory — what CM's AppIdStarter does
//   (AcManager.Tools/Starters/AppIdStarter.cs). Steam must be running. The original race.ini is
//   restored when the game exits.
// Either way the result is read from Documents\Assetto Corsa\out\race_out.json once acs.exe has exited.
import { execFile, spawn } from 'child_process'
import { existsSync, promises as fs } from 'fs'
import { join, resolve } from 'path'
import type { CarEntry } from '../../shared/cars'
import { buildRaceIni, parseRaceOut, type LaunchSpec, type ParsedResult } from '../../shared/career/acLaunch'

export interface AcEnv { acRoot: string | null; docs: string; cmExe: string | null; steamRunning: boolean; weathers: string[]; method: 'cm' | 'direct' | 'unavailable'; notes: string[] }

const run = (cmd: string, args: string[]) => new Promise<string>((res) => execFile(cmd, args, { windowsHide: true, timeout: 8000 }, (_e, out) => res(String(out ?? ''))))
export async function processRunning(image: string) {
  if (process.platform !== 'win32') return false
  return (await run('tasklist', ['/FI', `IMAGENAME eq ${image}`, '/NH'])).toLowerCase().includes(image.toLowerCase())
}
/** CM's registered handler for acmanager: (see CustomUriSchemeHelper.RegisterClass). */
export async function findContentManager(): Promise<string | null> {
  if (process.platform !== 'win32') return null
  const out = await run('reg', ['query', 'HKCU\\Software\\Classes\\acmanager\\shell\\open\\command', '/ve'])
  const m = /"([^"]+\.exe)"/i.exec(out)
  return m && existsSync(m[1]) ? m[1] : null
}
/** Open Content Manager if it is installed and not already running. */
export async function ensureContentManager(): Promise<'opened' | 'running' | 'missing'> {
  const exe = await findContentManager()
  if (!exe) return 'missing'
  const image = exe.split(/[\\/]/).pop() ?? 'Content Manager.exe'
  if (await processRunning(image)) return 'running'
  const { spawn } = await import('child_process')
  spawn(exe, [], { detached: true, stdio: 'ignore' }).unref()
  return 'opened'
}

export function acRootFrom(cars: CarEntry[]): string | null {
  const c = cars.find((x) => x.sim === 'ac' && x.path)
  if (!c?.path) return null
  const root = resolve(c.path, '..', '..', '..') // <root>/content/cars/<id>
  return existsSync(join(root, 'acs.exe')) || existsSync(join(root, 'acs_pro.exe')) ? root : null
}
export async function detectEnv(cars: CarEntry[], documentsDir: string): Promise<AcEnv> {
  const acRoot = acRootFrom(cars)
  const docs = join(documentsDir, 'Assetto Corsa')
  const cmExe = await findContentManager()
  const steamRunning = await processRunning('steam.exe')
  let weathers: string[] = []
  if (acRoot) try { weathers = (await fs.readdir(join(acRoot, 'content', 'weather'), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort() } catch { weathers = [] }
  const notes: string[] = []
  if (!acRoot) notes.push('Assetto Corsa folder not found from the car scan (needs acs.exe next to content\\cars).')
  if (cmExe) notes.push(`Content Manager found: ${cmExe}`); else notes.push('Content Manager not registered (acmanager: handler missing) — using the direct AC method.')
  if (!cmExe && !steamRunning) notes.push('Steam is not running — start Steam before launching AC directly.')
  return { acRoot, docs, cmExe, steamRunning, weathers, method: cmExe ? 'cm' : acRoot ? 'direct' : 'unavailable', notes }
}

export interface LaunchHandle { method: 'cm' | 'direct'; iniPath: string; startedAt: number; spec: LaunchSpec }

export async function launchAc(spec: LaunchSpec, env: AcEnv, o: { dataDir: string; openExternal: (url: string) => Promise<void>; preferDirect?: boolean }): Promise<LaunchHandle> {
  const ini = buildRaceIni(spec)
  const startedAt = Date.now()
  if (env.cmExe && !o.preferDirect) {
    const dir = join(o.dataDir, 'ac-launch'); await fs.mkdir(dir, { recursive: true })
    const iniPath = join(dir, `race-${spec.tag.kind}-${spec.tag.id.replace(/[^\w.-]/g, '_')}.ini`)
    await fs.writeFile(iniPath, ini, 'utf8')
    const { cmRaceConfigUri } = await import('../../shared/career/acLaunch')
    await o.openExternal(cmRaceConfigUri(iniPath))
    return { method: 'cm', iniPath, startedAt, spec }
  }
  if (!env.acRoot) throw new Error('Assetto Corsa folder not found. Scan your cars in Settings first.')
  if (!(await processRunning('steam.exe'))) throw new Error('Steam is not running. Start Steam, then press Launch again.')
  const cfg = join(env.docs, 'cfg'); await fs.mkdir(cfg, { recursive: true })
  const raceIni = join(cfg, 'race.ini'), backup = join(cfg, BACKUP_NAME)
  // v1.4.3: the backup is written (temp + rename) BEFORE race.ini is touched, and an existing backup from a
  // crashed run is never overwritten, so the user's original survives a crash at any point.
  if (existsSync(raceIni) && !existsSync(backup)) { await fs.copyFile(raceIni, backup + '.tmp'); await fs.rename(backup + '.tmp', backup) }
  await fs.writeFile(raceIni + '.apex.tmp', ini, 'utf8'); await fs.rename(raceIni + '.apex.tmp', raceIni)
  const appId = join(env.acRoot, 'steam_appid.txt')
  const createdAppId = !existsSync(appId)
  if (createdAppId) await fs.writeFile(appId, '244210', 'utf8')
  const exe = existsSync(join(env.acRoot, 'acs_pro.exe')) ? 'acs_pro.exe' : 'acs.exe'
  const child = spawn(join(env.acRoot, exe), [], { cwd: env.acRoot, detached: true, stdio: 'ignore' })
  const cleanup = async () => {
    await restoreRaceIni(env.docs)
    try { if (createdAppId) await fs.unlink(appId) } catch { /* ignore */ }
  }
  child.on('exit', () => { cleanup().catch(() => {}) })
  child.on('error', () => { cleanup().catch(() => {}) }) // acs.exe failed to start: put the original back straight away
  child.unref()
  return { method: 'direct', iniPath: raceIni, startedAt, spec }
}

/**
 * Wait for the session to finish and read race_out.json. Resolves null when the game was closed
 * without writing a newer result (the caller then falls back to telemetry-based settling).
 */
export async function waitForResult(h: LaunchHandle, env: AcEnv, o: { pollMs?: number; maxMs?: number; isCancelled?: () => boolean; isFinished?: () => boolean } = {}): Promise<{ parsed: ParsedResult; file: string } | null> {
  const poll = o.pollMs ?? 4000, max = o.maxMs ?? 6 * 3600 * 1000
  const exe = env.acRoot && existsSync(join(env.acRoot, 'acs_pro.exe')) ? 'acs_pro.exe' : 'acs.exe'
  let seenRunning = false
  const t0 = Date.now()
  while (Date.now() - t0 < max && !o.isCancelled?.()) {
    await new Promise((r) => setTimeout(r, poll))
    if (o.isFinished?.()) break
    const running = await processRunning(exe)
    if (running) { seenRunning = true; continue }
    if (!seenRunning && Date.now() - t0 < 180000) continue // CM / AC still loading
    break
  }
  return readRaceOut(h, env.docs)
}

/** Reads Documents\Assetto Corsa\out\race_out.json when it is newer than the launch. Null = AC wrote nothing for this session. */
export async function readRaceOut(h: Pick<LaunchHandle, 'startedAt' | 'spec'>, docs: string): Promise<{ parsed: ParsedResult; file: string } | null> {
  const file = join(docs, 'out', 'race_out.json')
  try {
    const st = await fs.stat(file)
    if (st.mtimeMs < h.startedAt) return null
    const parsed = parseRaceOut(JSON.parse(await fs.readFile(file, 'utf8')), { car: h.spec.car.model, track: h.spec.track.folder })
    return { parsed, file }
  } catch { return null }
}

/**
 * End a finished session so AC writes race_out.json and exits.
 * taskkill posts WM_CLOSE to every top-level window of acs.exe, including the ones Custom Shaders Patch
 * opens. That crashes Assetto Corsa instead of a normal exit, and the missing result is a DNF.
 * CloseMainWindow, then PostMessage, go to the game window only — the same as clicking its close button.
 * There is no taskkill fallback.
 */
export async function closeAcGracefully(): Promise<boolean> {
  if (process.platform !== 'win32') return false
  const out = await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', CLOSE_MAIN])
  return out.includes('ok')
}
const CLOSE_MAIN = `$sig = @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class ApexWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
}
'@
if (-not ('ApexWin' -as [type])) { Add-Type -TypeDefinition $sig }
$names = 'acs','acs_pro'
$closed = $false
foreach ($n in $names) {
  $procs = @(Get-Process -Name $n -ErrorAction SilentlyContinue)
  foreach ($p in $procs) {
    $target = [uint32]$p.Id
    $script:apexPid = $target
    if ($p.MainWindowHandle -ne 0) {
      if ($p.CloseMainWindow()) { $closed = $true }
      [ApexWin]::PostMessage($p.MainWindowHandle, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
    }
    try {
      [ApexWin]::EnumWindows({
        param($h, $l)
        $wp = [uint32]0
        [ApexWin]::GetWindowThreadProcessId($h, [ref]$wp) | Out-Null
        if ($wp -eq $script:apexPid -and [ApexWin]::IsWindowVisible($h)) {
          [ApexWin]::PostMessage($h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
        }
        return $true
      }, [IntPtr]::Zero) | Out-Null
    } catch {}
    $closed = $true
  }
}
if ($closed) { 'ok' } else { 'no' }`

export const BACKUP_NAME = 'race.ini.apex-backup'
/** Copies the backup over race.ini (temp + rename) and removes it. Returns true when something was restored. */
export async function restoreRaceIni(docs: string): Promise<boolean> {
  const cfg = join(docs, 'cfg'), raceIni = join(cfg, 'race.ini'), backup = join(cfg, BACKUP_NAME)
  if (!existsSync(backup)) return false
  try {
    await fs.copyFile(backup, raceIni + '.restore.tmp')
    await fs.rename(raceIni + '.restore.tmp', raceIni)
    await fs.unlink(backup)
    return true
  } catch { return false } // leave the backup in place for the next attempt
}
/**
 * v1.4.3 crash recovery, run at app start: if a backup is still there (Apex or the PC crashed while AC was
 * running from a direct launch) and AC isn't running now, the user's original race.ini is put back.
 */
export async function recoverRaceIni(docs: string, isRunning: (image: string) => Promise<boolean> = processRunning): Promise<'restored' | 'ac-running' | null> {
  if (!existsSync(join(docs, 'cfg', BACKUP_NAME))) return null
  if ((await isRunning('acs.exe')) || (await isRunning('acs_pro.exe'))) return 'ac-running'
  return (await restoreRaceIni(docs)) ? 'restored' : null
}

export const documentsAcDir = (documents: string) => join(documents, 'Assetto Corsa')

