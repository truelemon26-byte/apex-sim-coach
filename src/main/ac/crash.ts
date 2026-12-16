// v1.4.4: when AC exits without writing race_out.json, look at Documents\Assetto Corsa\logs\log.txt for signs
// of a crash so the "crash, not a restart" prompt can say what it found. Read-only.
import { promises as fs } from 'fs'
import { join } from 'path'

// "crash" on its own matches ordinary CSP lines ("crash guard", "crash helper") and was
// reported as a crash after a normal exit. Real crashes say crashed, or name an exception.
export const CRASH_PATTERNS = /(unhandled exception|access violation|\bcrashed\b|fatal error|exception code|minidump|stack trace)/i
export function crashFromLog(text: string): string | null {
  const lines = text.split(/\r?\n/).slice(-400)
  for (let i = lines.length - 1; i >= 0; i--) if (CRASH_PATTERNS.test(lines[i])) return lines[i].trim().slice(0, 160)
  return null
}
export async function crashHint(docs: string, since: number): Promise<string | null> {
  try {
    const file = join(docs, 'logs', 'log.txt')
    const st = await fs.stat(file)
    if (st.mtimeMs < since) return null
    const buf = await fs.readFile(file, 'utf8')
    return crashFromLog(buf.slice(-200_000))
  } catch { return null }
}
