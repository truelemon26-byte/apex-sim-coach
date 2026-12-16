// Point the installed Crew Chief desktop app at one simulator and start it on that game.
import { spawn } from 'child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { crewChiefGame, patchCrewChiefConfig, type CrewChiefGame } from '../shared/crewchief'
import { processRunning } from './ac/launcher'

export interface CrewChiefStatus { exe: string | null; configs: string[] }
export interface CrewChiefResult { ok: boolean; exe?: string; game?: string; wrote: string[]; note: string }

const exeName = 'CrewChiefV4.exe'

function walkConfigs(dir: string, depth: number, out: string[]) {
  if (depth > 3 || !existsSync(dir)) return
  let names: string[] = []
  try { names = readdirSync(dir) } catch { return }
  for (const n of names) {
    const p = join(dir, n)
    let st: ReturnType<typeof statSync> | null = null
    try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) walkConfigs(p, depth + 1, out)
    else if (/^user\.config$/i.test(n) && /crewchief/i.test(p)) out.push(p)
  }
}

export function crewChiefConfigDirs(): string[] {
  const local = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
  return [join(local, 'Britton_IT_Ltd'), join(local, 'CrewChiefV4')]
}

export function findCrewChiefConfigs(): string[] {
  const found: string[] = []
  for (const d of crewChiefConfigDirs()) walkConfigs(d, 0, found)
  return found.sort((a, b) => { try { return statSync(b).mtimeMs - statSync(a).mtimeMs } catch { return 0 } })
}

export function findCrewChiefExe(override?: string): string | null {
  if (override && existsSync(override) && /CrewChiefV4\.exe$/i.test(override)) return override
  const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter((x): x is string => !!x)
  for (const r of roots) {
    const p = join(r, 'Britton IT Ltd', 'CrewChiefV4', exeName)
    if (existsSync(p)) return p
  }
  return null
}

export function crewChiefStatus(override?: string): CrewChiefStatus {
  return { exe: findCrewChiefExe(override), configs: findCrewChiefConfigs() }
}

export function calibrateCrewChief(gameId: string, o: { exe?: string; installPath?: string | null } = {}): CrewChiefResult {
  const game: CrewChiefGame | undefined = crewChiefGame(gameId)
  if (!game) return { ok: false, wrote: [], note: 'That simulator is not one Crew Chief can be set to.' }
  if (process.platform !== 'win32') return { ok: false, game: game.id, wrote: [], note: 'Crew Chief is a Windows app. Calibration runs on the PC where it is installed.' }
  const exe = findCrewChiefExe(o.exe)
  if (!exe) return { ok: false, game: game.id, wrote: [], note: 'Crew Chief was not found. Install it, or set the path to CrewChiefV4.exe below.' }
  const updates: Record<string, string> = { last_game_definition: game.id }
  if (game.pathKey && o.installPath && existsSync(o.installPath)) updates[game.pathKey] = o.installPath
  const wrote: string[] = []
  for (const file of findCrewChiefConfigs()) {
    try {
      const before = readFileSync(file, 'utf8')
      const after = patchCrewChiefConfig(before, updates)
      if (after !== before) { writeFileSync(file, after); wrote.push(file) }
    } catch { /* a locked or unreadable config is skipped; -game still selects the sim */ }
  }
  const child = spawn(exe, ['-game', game.id], { detached: true, stdio: 'ignore', windowsHide: false })
  child.unref()
  const pathNote = updates[game.pathKey ?? ''] ? ` Install path set to ${updates[game.pathKey!]}.` : ''
  return { ok: true, exe, game: game.id, wrote, note: `Crew Chief is set to ${game.name} and will start with Apex from now on.${pathNote}` }
}

/** Open Crew Chief on the calibrated game if it is not already running. Same idea as ensureContentManager. */
export async function ensureCrewChief(o: { game?: string; exe?: string; calibrated?: boolean }): Promise<'opened' | 'running' | 'missing' | 'not-calibrated' | 'unsupported'> {
  if (!o.calibrated || !o.game) return 'not-calibrated'
  if (process.platform !== 'win32') return 'unsupported'
  const game = crewChiefGame(o.game)
  if (!game) return 'not-calibrated'
  const exe = findCrewChiefExe(o.exe)
  if (!exe) return 'missing'
  if (await processRunning(exeName)) return 'running'
  const child = spawn(exe, ['-game', game.id], { detached: true, stdio: 'ignore', windowsHide: false })
  child.unref()
  return 'opened'
}
