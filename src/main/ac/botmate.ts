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
    physicsAccess: 'surfaces'
  }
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

// ───────────── track physics access for BotMate (surfaces.ini), endurance sessions only
//
// Sources:
//  • BotMate "Text_to_Insert_INI file.txt" (in the 0.90 archive): the block appended to surfaces.ini:
//      [_SCRIPTING_PHYSICS]
//      ALLOW_TRACK_SCRIPTS = 1 / ALLOW_DISPLAY_SCRIPTS = 1 / ALLOW_NEW_MODE_SCRIPTS = 1 / ALLOW_TOOLS = 1 /
//      ALLOW_APPS = 1 / ALLOW_TRACK_SCRIPTS_DYNAMIC_OBJECTS = 0
//      [_EXTRA_PERMISSIONS]
//      ALLOW_CUSTOM_AI_MANIPULATION = 1
//  • CSP docs "Enabling extended physics" (cup.acstuff.club/docs/csp/tracks/enabling-extended-physics):
//      "find WAV_PITCH of [SURFACE_0] section and add extended- to its value" → WAV_PITCH=extended-0
//  • CSP wiki "Tracks – General extended physics options", Permissions: ALLOW_APPS = Allow Lua apps to access physics API.
//  • CSP Lua SDK (ac_apps lib.lua): physics functions need the track to allow them; extended physics via WAV_PITCH=extended-0.

export const BOTMATE_SCRIPTING_FLAGS: [string, string][] = [
  ['ALLOW_TRACK_SCRIPTS', '1'],
  ['ALLOW_DISPLAY_SCRIPTS', '1'],
  ['ALLOW_NEW_MODE_SCRIPTS', '1'],
  ['ALLOW_TOOLS', '1'],
  ['ALLOW_APPS', '1'],
  ['ALLOW_TRACK_SCRIPTS_DYNAMIC_OBJECTS', '0']
]
export const surfacesBackupRoot = (docs: string) => join(docs, '..', 'ApexCareerSim_Backups', 'botmate-surfaces')

/** Returns the edited text, or the same text when everything is already set. */
export function botMateSurfacesEdit(text: string): string {
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.split(/\r?\n/)
  const sectionOf = (l: string) => { const m = /^\s*\[(.+)\]\s*$/.exec(l); return m ? m[1].trim().toUpperCase() : null }
  // [SURFACE_0] WAV_PITCH: add the extended- prefix to its current value
  let cur = '', s0 = -1, s0End = lines.length, wav = -1
  for (let i = 0; i < lines.length; i++) {
    const sec = sectionOf(lines[i])
    if (sec != null) { if (cur === 'SURFACE_0' && s0End === lines.length) s0End = i; cur = sec; if (sec === 'SURFACE_0' && s0 < 0) s0 = i; continue }
    if (cur === 'SURFACE_0' && wav < 0 && /^\s*WAV_PITCH\s*=/i.test(lines[i])) wav = i
  }
  if (s0 < 0) return text // no [SURFACE_0]: caller treats as unsupported
  if (wav >= 0) {
    const m = /^(\s*WAV_PITCH\s*=\s*)([^;\s]*)(.*)$/i.exec(lines[wav])!
    if (!/^extended-/i.test(m[2])) lines[wav] = m[1] + 'extended-' + m[2] + m[3]
  } else {
    lines.splice(s0End, 0, 'WAV_PITCH=extended-0')
    s0End++
  }
  let out = lines.join(nl)
  for (const [k, v] of BOTMATE_SCRIPTING_FLAGS) out = setInSection(out, '_SCRIPTING_PHYSICS', k, v)
  out = setInSection(out, '_EXTRA_PERMISSIONS', 'ALLOW_CUSTOM_AI_MANIPULATION', '1')
  return out
}

/** Like iniSet, but leaves a key alone when it already has the wanted value (keeps its comment/spacing). */
function setInSection(text: string, section: string, key: string, value: string): string {
  let cur = ''
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*\[(.+)\]\s*$/.exec(raw)
    if (m) { cur = m[1].trim().toUpperCase(); continue }
    const i = raw.indexOf('=')
    if (i > 0 && cur === section && raw.slice(0, i).trim().toUpperCase() === key) {
      if (raw.slice(i + 1).replace(/;.*$/, '').trim() === value) return text
    }
  }
  return iniSet(text, section, key, value)
}

export interface SurfacesMarker { file: string; backup: string; at: string; track: string }
export interface PhysicsAccessResult { status: 'applied' | 'already' | 'packed' | 'missing' | 'no-surface0' | 'error'; file: string | null; backup: string | null; message: string }

/** surfaces.ini of the layout's data folder if it has one, otherwise of the track's data folder. */
export async function findSurfacesIni(acRoot: string, track: { folder: string; layout?: string | null }): Promise<{ file: string | null; packed: boolean; dir: string }> {
  const base = join(acRoot, 'content', 'tracks', track.folder)
  const dirs = track.layout ? [join(base, track.layout, 'data'), join(base, 'data')] : [join(base, 'data')]
  for (const d of dirs) {
    if (existsSync(join(d, 'surfaces.ini'))) return { file: join(d, 'surfaces.ini'), packed: false, dir: d }
    if (existsSync(join(d, 'data.acd'))) return { file: null, packed: true, dir: d }
  }
  return { file: null, packed: false, dir: dirs[dirs.length - 1] }
}

export async function prepareBotMatePhysicsAccess(acRoot: string | null, docs: string, track: { folder: string; layout?: string | null }, at = new Date().toISOString()): Promise<PhysicsAccessResult> {
  if (!acRoot) return { status: 'error', file: null, backup: null, message: 'Assetto Corsa folder not found, so track physics access for BotMate was not set.' }
  try {
    const root = surfacesBackupRoot(docs)
    const markerFile = join(root, 'active.json')
    const found = await findSurfacesIni(acRoot, track)
    const name = track.folder + (track.layout ? '-' + track.layout : '')
    if (found.packed) return { status: 'packed', file: null, backup: null, message: 'This track keeps its data packed (data.acd) and has no surfaces.ini, so BotMate physics access was not set for it. Apex does not unpack or change data.acd.' }
    if (!found.file) return { status: 'missing', file: null, backup: null, message: 'No surfaces.ini found for this track, so BotMate physics access was not set.' }
    const cur = await fs.readFile(found.file, 'latin1')
    if (!/^\s*\[SURFACE_0\]\s*$/im.test(cur)) return { status: 'no-surface0', file: found.file, backup: null, message: 'This track\'s surfaces.ini has no [SURFACE_0] section, so BotMate physics access was not set.' }
    const next = botMateSurfacesEdit(cur)
    const prev = await read(markerFile)
    if (prev) {
      const m = JSON.parse(prev) as SurfacesMarker
      if (m.file === found.file) return { status: 'already', file: found.file, backup: m.backup, message: 'BotMate physics access is already set for this track.' }
      await restoreBotMatePhysicsAccess(docs) // a different track left edited by an earlier session
    }
    if (next === cur) return { status: 'already', file: found.file, backup: null, message: 'This track already allows BotMate physics access.' }
    const stamp = at.replace(/[:.]/g, '-')
    const bdir = join(root, name.replace(/[^\w.-]/g, '_'), stamp)
    await fs.mkdir(bdir, { recursive: true })
    const backup = join(bdir, 'surfaces.ini')
    await fs.writeFile(backup, cur, 'latin1')
    const marker: SurfacesMarker = { file: found.file, backup, at, track: name }
    await fs.writeFile(markerFile, JSON.stringify(marker), 'utf8')
    await fs.writeFile(found.file + '.apex.tmp', next, 'latin1')
    await fs.rename(found.file + '.apex.tmp', found.file)
    return { status: 'applied', file: found.file, backup, message: 'BotMate physics access set for this track for this session (original backed up).' }
  } catch (e) {
    return { status: 'error', file: null, backup: null, message: 'BotMate physics access could not be set: ' + (e as Error).message }
  }
}

/** Puts the edited surfaces.ini back from its backup. The backup copy is kept. */
export async function restoreBotMatePhysicsAccess(docs: string): Promise<boolean> {
  const root = surfacesBackupRoot(docs)
  const markerFile = join(root, 'active.json')
  const raw = await read(markerFile)
  if (!raw) return false
  const m = JSON.parse(raw) as SurfacesMarker
  await fs.copyFile(m.backup, m.file + '.apex.tmp')
  await fs.rename(m.file + '.apex.tmp', m.file)
  await fs.rename(markerFile, join(root, 'done-' + m.at.replace(/[:.]/g, '-') + '.json'))
  return true
}
