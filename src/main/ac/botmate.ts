// BotMate for endurance races (main process): detection, install from the user's own download, and the
// endurance-only REJOIN setting. BotMate itself is not bundled (no licence allowing redistribution was found).
import { execFile } from 'child_process'
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { BOTMATE_APP_ID, parseBotMateHotkeys, type BotMateStatus } from '../../shared/career/botmate'
import { findExtractors } from '../tracks/packInstaller'

export const botMateDir = (acRoot: string) => join(acRoot, 'apps', 'lua', BOTMATE_APP_ID)
const extCfg = (docs: string) => join(docs, 'cfg', 'extension')
export const rejoinBackupDir = (docs: string) => join(docs, '..', 'ApexCareerSim_Backups', 'botmate-rejoin')

const read = (p: string) => fs.readFile(p, 'utf8').catch(() => null)

function iniGet(text: string | null, section: string, key: string): string | null {
  if (text == null) return null
  let cur = ''
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const m = /^\[(.+)\]$/.exec(line)
    if (m) { cur = m[1].trim().toUpperCase(); continue }
    const i = line.indexOf('=')
    if (i > 0 && !line.startsWith(';') && cur === section.toUpperCase() && line.slice(0, i).trim().toUpperCase() === key.toUpperCase()) return line.slice(i + 1).replace(/;.*$/, '').trim()
  }
  return null
}

/** Sets [section] key=value, keeping every other line. Adds the section or key when missing. */
export function iniSet(text: string, section: string, key: string, value: string): string {
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(/\r?\n/)
  let cur = '', secAt = -1, secEnd = -1
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    const m = /^\[(.+)\]$/.exec(line)
    if (m) {
      if (secAt >= 0 && secEnd < 0) secEnd = i
      cur = m[1].trim().toUpperCase()
      if (cur === section.toUpperCase() && secAt < 0) secAt = i
      continue
    }
    const eq = line.indexOf('=')
    if (secAt >= 0 && secEnd < 0 && eq > 0 && line.slice(0, eq).trim().toUpperCase() === key.toUpperCase()) {
      lines[i] = `${key}=${value}`
      return lines.join(nl)
    }
  }
  if (secAt >= 0) {
    let at = secEnd < 0 ? lines.length : secEnd
    while (at > secAt + 1 && lines[at - 1].trim() === '') at--
    lines.splice(at, 0, `${key}=${value}`)
    return lines.join(nl)
  }
  const base = text.length && !/\r?\n$/.test(text) ? text + nl : text
  return `${base}${base.length ? nl : ''}[${section}]${nl}${key}=${value}${nl}`
}

async function cspInfo(acRoot: string | null): Promise<BotMateStatus['csp']> {
  if (!acRoot || !existsSync(join(acRoot, 'extension'))) return { present: false, version: null, build: null }
  const log = await read(join(acRoot, 'extension', 'installed.log'))
  const version = log ? /^version:\s*(\S+)/m.exec(log)?.[1] ?? null : null
  const build = log ? Number(/^build:\s*(\d+)/m.exec(log)?.[1]) : NaN
  const present = existsSync(join(acRoot, 'dwrite.dll')) || existsSync(join(acRoot, 'extension', 'config'))
  return { present, version, build: Number.isFinite(build) ? build : null }
}

export async function detectBotMate(acRoot: string | null, docs: string): Promise<BotMateStatus> {
  const dir = acRoot ? botMateDir(acRoot) : null
  const installed = !!dir && existsSync(join(dir, 'BotMate.lua')) && existsSync(join(dir, 'manifest.ini'))
  const manifest = installed && dir ? await read(join(dir, 'manifest.ini')) : null
  const hotkeys = parseBotMateHotkeys(installed && dir ? await read(join(dir, 'Hotkeys.ini')) : null)
  const userGeneral = await read(join(extCfg(docs), 'general.ini'))
  const defGeneral = acRoot ? await read(join(acRoot, 'extension', 'config', 'general.ini')) : null
  const ep = iniGet(userGeneral, 'PHYSICS_EXPERIMENTS', 'EXTENDED_PHYSICS') ?? iniGet(defGeneral, 'PHYSICS_EXPERIMENTS', 'EXTENDED_PHYSICS')
  const userNb = await read(join(extCfg(docs), 'new_behaviour.ini'))
  const defNb = acRoot ? await read(join(acRoot, 'extension', 'config', 'new_behaviour.ini')) : null
  const rj = iniGet(userNb, 'AI_RACE_RETIREMENT', 'REJOIN') ?? iniGet(defNb, 'AI_RACE_RETIREMENT', 'REJOIN')
  return {
    acRoot, installed, version: manifest ? iniGet(manifest, 'ABOUT', 'VERSION') : null, hotkeys,
    csp: await cspInfo(acRoot),
    extendedPhysics: ep == null ? null : ep === '1',
    rejoin: rj == null ? null : rj === '1',
    physicsAccess: 'pending'
  }
}

/** PENDING HOOK: track physics access for BotMate. Intentionally does nothing until RARE vs surfaces.ini is decided. */
export async function prepareBotMatePhysicsAccess(_acRoot: string | null, _track: { folder: string; layout?: string | null }): Promise<{ pending: true }> {
  return { pending: true }
}

// ───────────── REJOIN, endurance sessions only

interface RejoinMarker { file: string; existed: boolean; backup: string | null; at: string }

/** Turns on [AI_RACE_RETIREMENT] REJOIN in the user's cfg\extension\new_behaviour.ini, after backing the file up. */
export async function applyEnduranceRejoin(docs: string, at = new Date().toISOString()): Promise<{ changed: boolean; backup: string | null }> {
  const file = join(extCfg(docs), 'new_behaviour.ini')
  const bdir = rejoinBackupDir(docs)
  const markerFile = join(bdir, 'active.json')
  if (existsSync(markerFile)) return { changed: false, backup: null } // already applied for a running session
  const cur = await read(file)
  if (iniGet(cur, 'AI_RACE_RETIREMENT', 'REJOIN') === '1') return { changed: false, backup: null }
  await fs.mkdir(bdir, { recursive: true })
  const stamp = at.replace(/[:.]/g, '-')
  let backup: string | null = null
  if (cur != null) { backup = join(bdir, `new_behaviour-${stamp}.ini`); await fs.writeFile(backup, cur, 'utf8') }
  const marker: RejoinMarker = { file, existed: cur != null, backup, at }
  await fs.writeFile(markerFile, JSON.stringify(marker), 'utf8')
  await fs.mkdir(extCfg(docs), { recursive: true })
  await fs.writeFile(file + '.apex.tmp', iniSet(cur ?? '', 'AI_RACE_RETIREMENT', 'REJOIN', '1'), 'utf8')
  await fs.rename(file + '.apex.tmp', file)
  return { changed: true, backup }
}

/** Puts new_behaviour.ini back as it was before the endurance session. The backup copy is kept. */
export async function restoreEnduranceRejoin(docs: string): Promise<boolean> {
  const bdir = rejoinBackupDir(docs)
  const markerFile = join(bdir, 'active.json')
  const raw = await read(markerFile)
  if (!raw) return false
  const m = JSON.parse(raw) as RejoinMarker
  if (m.existed && m.backup) {
    await fs.copyFile(m.backup, m.file + '.apex.tmp')
    await fs.rename(m.file + '.apex.tmp', m.file)
  } else if (!m.existed && existsSync(m.file)) {
    // the file did not exist before: keep our version in the backup folder instead of deleting it
    await fs.rename(m.file, join(bdir, `new_behaviour-created-${m.at.replace(/[:.]/g, '-')}.ini`))
  }
  await fs.rename(markerFile, join(bdir, `done-${m.at.replace(/[:.]/g, '-')}.json`))
  return true
}

// ───────────── install from the user's own download

async function findBotMateFolder(root: string, depth = 0): Promise<string | null> {
  if (existsSync(join(root, 'BotMate.lua')) && existsSync(join(root, 'manifest.ini'))) return root
  if (depth >= 3) return null
  for (const d of await fs.readdir(root, { withFileTypes: true }).catch(() => [])) {
    if (!d.isDirectory()) continue
    const hit = await findBotMateFolder(join(root, d.name), depth + 1)
    if (hit) return hit
  }
  return null
}

const run = (cmd: string, args: string[]) => new Promise<number>((res) => execFile(cmd, args, { windowsHide: true, timeout: 60000 }, (e) => res(e ? 1 : 0)))

export async function installBotMateFrom(source: string, acRoot: string, documents: string, workDir: string): Promise<{ ok: boolean; message: string; backup?: string | null }> {
  if (!existsSync(acRoot)) return { ok: false, message: 'Assetto Corsa folder not found.' }
  let folder: string | null = null
  const st = await fs.stat(source).catch(() => null)
  if (!st) return { ok: false, message: 'That file or folder was not found.' }
  if (st.isDirectory()) folder = await findBotMateFolder(source)
  else {
    const ext = source.toLowerCase().split('.').pop()
    const out = join(workDir, 'botmate-install-' + Date.now())
    await fs.mkdir(out, { recursive: true })
    const ex = await findExtractors()
    let code = 1
    if (ext === 'rar' && ex.unrar) code = await run(ex.unrar, ['x', '-o+', '-y', source, out + '\\'])
    else if (ext === 'rar' && ex['7z']) code = await run(ex['7z'], ['x', '-y', '-o' + out, source])
    else if ((ext === 'zip' || ext === '7z') && (ex['7za'] || ex['7z'])) code = await run((ex['7za'] ?? ex['7z'])!, ['x', '-y', '-o' + out, source])
    else return { ok: false, message: ext === 'rar' ? 'Reading .rar needs WinRAR or 7-Zip. Extract the download yourself and choose the extracted BotMate folder.' : 'Choose the BotMate .rar, .zip or .7z download, or the extracted folder.' }
    if (code !== 0) return { ok: false, message: 'The download could not be extracted.' }
    folder = await findBotMateFolder(out)
  }
  if (!folder) return { ok: false, message: 'No BotMate app (BotMate.lua and manifest.ini) was found in that download.' }
  const dest = botMateDir(acRoot)
  let backup: string | null = null
  if (existsSync(dest)) {
    backup = join(documents, 'ApexCareerSim_Backups', 'BotMate-' + new Date().toISOString().replace(/[:.]/g, '-'))
    await fs.mkdir(join(backup, '..'), { recursive: true })
    await fs.cp(dest, backup, { recursive: true })
  }
  await fs.mkdir(dest, { recursive: true })
  await fs.cp(folder, dest, { recursive: true, force: true })
  const manifest = await read(join(dest, 'manifest.ini'))
  return { ok: true, backup, message: `BotMate ${iniGet(manifest, 'ABOUT', 'VERSION') ?? ''} installed in apps\\lua\\BotMate.${backup ? ` The previous folder was backed up to ${backup}.` : ''}` }
}
