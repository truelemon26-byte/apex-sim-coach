// grok/apex-sim-coach-FIX: crash, telemetry and performance logs.
// Files land in <userData>/apex-data/logs/ and are kept for 14 days.
import { app } from 'electron'
import { APP_VERSION } from '../shared/appVersion'
import { appendFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'fs'
import { join } from 'path'

type Level = 'INFO' | 'WARN' | 'ERROR' | 'CRASH'

const KEEP_DAYS = 14
let dir: string | null = null

function logsDir(): string {
  if (dir) return dir
  const root = process.env.APEX_DATA_DIR || join(app.getPath('userData'), 'apex-data')
  dir = join(root, 'logs')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  prune(dir)
  return dir
}

function day() { return new Date().toISOString().slice(0, 10) }

function prune(d: string) {
  const cutoff = Date.now() - KEEP_DAYS * 86_400_000
  try {
    for (const name of readdirSync(d)) {
      const p = join(d, name)
      try { if (statSync(p).mtimeMs < cutoff) unlinkSync(p) } catch { /* keep */ }
    }
  } catch { /* first run */ }
}

function line(level: Level, channel: string, msg: string, extra?: unknown): string {
  const stamp = new Date().toISOString()
  const tail = extra == null ? '' : ' ' + (typeof extra === 'string' ? extra : safe(extra))
  return `${stamp} ${level} [${channel}] ${msg}${tail}`
}

function safe(v: unknown): string {
  try { return JSON.stringify(v) } catch { return String(v) }
}

function write(channel: string, level: Level, msg: string, extra?: unknown) {
  const text = line(level, channel, msg, extra)
  if (level === 'ERROR' || level === 'CRASH') console.error(text)
  else if (level === 'WARN') console.warn(text)
  else console.log(text)
  try { appendFileSync(join(logsDir(), `${channel}-${day()}.log`), text + '\n') } catch { /* disk full / early boot */ }
}

export const log = {
  info: (msg: string, extra?: unknown) => write('app', 'INFO', msg, extra),
  warn: (msg: string, extra?: unknown) => write('app', 'WARN', msg, extra),
  error: (msg: string, extra?: unknown) => write('app', 'ERROR', msg, extra),
  crash: (msg: string, extra?: unknown) => write('crash', 'CRASH', msg, extra),
  telem: (msg: string, extra?: unknown) => write('telemetry', 'INFO', msg, extra),
  perf: (msg: string, extra?: unknown) => write('perf', 'INFO', msg, extra),
  dir: logsDir,
}

export function installCrashHandlers() {
  process.on('uncaughtException', (err) => {
    log.crash('uncaughtException', { message: err.message, stack: err.stack })
  })
  process.on('unhandledRejection', (reason) => {
    const err = reason as Error
    log.crash('unhandledRejection', { message: err?.message ?? String(reason), stack: err?.stack })
  })
  app.on('render-process-gone', (_e, _wc, details) => {
    log.crash('render-process-gone', details)
  })
  app.on('child-process-gone', (_e, details) => {
    log.crash('child-process-gone', details)
  })
  log.info('crash handlers installed', { version: app.getVersion() || APP_VERSION, appVersion: APP_VERSION, electron: process.versions.electron })
}
