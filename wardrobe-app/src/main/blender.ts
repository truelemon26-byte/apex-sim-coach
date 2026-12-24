// Optional local Blender engine: auto-detects Blender on Windows / macOS / Linux, runs the bundled headless script.
import { execFile } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export function blenderCandidates(platform = process.platform, env: NodeJS.ProcessEnv = process.env): string[] {
  const out: string[] = []
  if (platform === 'win32') {
    for (const base of [env['ProgramFiles'] || 'C:\\Program Files', env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)']) {
      const bf = join(base, 'Blender Foundation')
      try { for (const d of readdirSync(bf).filter((n) => /^Blender/i.test(n)).sort().reverse()) out.push(join(bf, d, 'blender.exe')) } catch { /* not installed there */ }
    }
    if (env['LOCALAPPDATA']) { const bf = join(env['LOCALAPPDATA'], 'Programs', 'Blender Foundation'); try { for (const d of readdirSync(bf)) out.push(join(bf, d, 'blender.exe')) } catch { /* none */ } }
    out.push('C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe')
  } else if (platform === 'darwin') out.push('/Applications/Blender.app/Contents/MacOS/Blender')
  else out.push('/usr/bin/blender', '/usr/local/bin/blender', '/snap/bin/blender')
  return [...new Set(out)]
}

export function findBlender(custom?: string | null): string | null {
  if (custom && existsSync(custom)) return custom
  return blenderCandidates().find((p) => existsSync(p)) ?? null
}

export function runBlender(exe: string, script: string, args: string[], timeoutMs = 15 * 60_000): Promise<{ ok: boolean; report: Record<string, unknown> | null; log: string }> {
  return new Promise((resolve) => {
    execFile(exe, ['--background', '--factory-startup', '--python', script, '--', ...args], { timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      const log = (stdout || '') + '\n' + (stderr || '')
      let report: Record<string, unknown> | null = null
      for (const line of (stdout || '').split(/\r?\n/)) if (line.startsWith('REPORT:')) { try { report = JSON.parse(line.slice(7)) } catch { /* ignore */ } }
      resolve({ ok: !err && !!report && report.ok !== false, report, log: log.slice(-6000) })
    })
  })
}
