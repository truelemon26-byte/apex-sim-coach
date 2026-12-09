// "Apply to sim" for Assetto Corsa: edits Documents\Assetto Corsa\cfg\controls.ini (user file).
// Rules: preview a diff first, back the file up, and only write while AC (acs.exe) is closed.
import { app } from 'electron'
import { execFile } from 'child_process'
import { promises as fs, existsSync } from 'fs'
import { join } from 'path'
import { updateIni, type IniChange } from '../shared/wheel'

export const acControlsPath = () => join(app.getPath('documents'), 'Assetto Corsa', 'cfg', 'controls.ini')

/** Running processes that would overwrite controls.ini (AC itself, Content Manager). */
export function acRunning(): Promise<string[]> {
  if (process.platform !== 'win32') return Promise.resolve([])
  return new Promise((resolve) => execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true }, (err, out) => {
    if (err) return resolve([])
    const names = out.split(/\r?\n/).map((l) => l.split('","')[0]?.replace(/^"/, '') ?? '')
    resolve(names.filter((n) => /^(acs|acs_x86|AssettoCorsa|Content Manager)\.exe$/i.test(n)))
  }))
}

type Values = { section: string; key: string; value: string }[]
export interface AcPreview { path: string; exists: boolean; changes: IniChange[]; running: string[] }

export async function previewAc(values: Values): Promise<AcPreview> {
  const path = acControlsPath()
  const exists = existsSync(path)
  const text = exists ? await fs.readFile(path, 'utf8') : ''
  return { path, exists, changes: updateIni(text, values).changes, running: await acRunning() }
}

export async function applyAc(values: Values): Promise<{ ok: boolean; backup?: string; error?: string; changes?: IniChange[] }> {
  const path = acControlsPath()
  if (!existsSync(path)) return { ok: false, error: 'controls.ini not found — open AC once and set up your wheel in Options → Controls first.' }
  const running = await acRunning()
  if (running.length) return { ok: false, error: `Close ${running.join(', ')} first — it would overwrite controls.ini.` }
  const text = await fs.readFile(path, 'utf8')
  const { text: next, changes } = updateIni(text, values)
  if (!changes.length) return { ok: true, changes }
  const backup = `${path}.apex-backup-${new Date().toISOString().replace(/[:.]/g, '-')}`
  await fs.copyFile(path, backup)
  await fs.writeFile(path + '.tmp', next)
  await fs.rename(path + '.tmp', path)
  return { ok: true, backup, changes }
}
