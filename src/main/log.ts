// grok/apex-sim-coach-FIX: crash, telemetry and performance logs.
// Files land in <userData>/apex-data/logs/ and are kept for 14 days.
import { app } from 'electron'
import { APP_VERSION } from '../shared/appVersion'
import { appendFile, appendFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from 'fs'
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

/** v1.5.33: one log file never grows past this; it rolls to .1, .2, .3 (oldest dropped). */
export const LOG_MAX_BYTES = 5 * 1024 * 1024
export const LOG_KEEP_ROLLED = 3
const sizes = new Map<string, number>()

/** Exposed for tests. Rolls file → file.1 → file.2 … when the next write would pass the cap. */
export function rollIfNeeded(file: string, adding: number, max = LOG_MAX_BYTES, keep = LOG_KEEP_ROLLED) {
  let size = sizes.get(file)
  if (size === undefined) { try { size = statSync(file).size } catch { size = 0 } }
  if (size + adding > max) {
    try {
      for (let i = keep; i >= 1; i--) {
        const from = i === 1 ? file : `${file}.${i - 1}`
        const to = `${file}.${i}`
        if (existsSync(from)) { if (existsSync(to)) unlinkSync(to); renameSync(from, to) }
      }
    } catch { /* a locked file: keep appending rather than lose the line */ }
    size = 0
  }
  sizes.set(file, size + adding)
}

/** Console output can throw (EPIPE / EBADF when the app has no console attached). Logging must never crash the app. */
function consoleSafe(fn: (t: string) => void, text: string) { try { fn(text) } catch { /* no console */ } }

/** Pending log lines, flushed in one write. A race used to appendFileSync on the telemetry thread. */
const pending = new Map<string, string[]>()
let flushTimer: ReturnType<typeof setTimeout> | null = null
let writes = 0
let syncWrites = 0

export function logWriteStats() { return { writes, syncWrites, pending: [...pending.values()].reduce((n, a) => n + a.length, 0) } }

export function flushLogs() {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null }
  if (!pending.size) return
  const batch = [...pending.entries()]
  pending.clear()
  for (const [file, lines] of batch) {
    const out = lines.join('')
    try {
      rollIfNeeded(file, Buffer.byteLength(out))
      appendFile(file, out, () => {})
      writes++
    } catch { /* disk full / early boot */ }
  }
}

function scheduleFlush() {
  if (flushTimer) return
  flushTimer = setTimeout(() => { flushTimer = null; flushLogs() }, 1000)
  flushTimer.unref?.()
}

function write(channel: string, level: Level, msg: string, extra?: unknown) {
  const text = line(level, channel, msg, extra)
  if (level === 'ERROR' || level === 'CRASH') consoleSafe(console.error, text)
  else if (level === 'WARN') consoleSafe(console.warn, text)
  else consoleSafe(console.log, text)
  try {
    const file = join(logsDir(), `${channel}-${day()}.log`)
    const out = text + '\n'
    // Crashes still hit the disk immediately. Everything else is batched so a session cannot stall the sim.
    if (level === 'ERROR' || level === 'CRASH') {
      rollIfNeeded(file, Buffer.byteLength(out))
      appendFileSync(file, out)
      syncWrites++
      return
    }
    const q = pending.get(file) ?? []
    q.push(out)
    pending.set(file, q)
    scheduleFlush()
  } catch { /* disk full / early boot */ }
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
