// Runs the converter in an Electron utility process (own heap, killable). Used by the app; the CLI converts in-process.
import { utilityProcess } from 'electron'
import { join } from 'path'
import type { ConvertFn } from './installer'
import type { ConvertResult } from './fbxToGlb'

export const workerConvert: ConvertFn = (input, onStep, signal) => new Promise<ConvertResult>((resolve, reject) => {
  if (signal?.aborted) return reject(new Error('Cancelled.'))
  const w = utilityProcess.fork(join(__dirname, 'convertWorker.js'), [], { serviceName: 'Apex trophy model builder', execArgv: ['--max-old-space-size=8192'], stdio: 'pipe' })
  let settled = false
  const finish = (fn: () => void) => { if (settled) return; settled = true; signal?.removeEventListener('abort', onAbort); try { w.kill() } catch { /* gone */ } fn() }
  const onAbort = () => finish(() => reject(new Error('Cancelled.')))
  signal?.addEventListener('abort', onAbort, { once: true })
  w.on('message', (m: { type: string; message?: string; result?: ConvertResult }) => {
    if (m.type === 'step') onStep(m.message ?? '')
    else if (m.type === 'done') finish(() => resolve(m.result!))
    else if (m.type === 'error') finish(() => reject(new Error(m.message)))
  })
  w.on('exit', (code) => finish(() => reject(new Error(`The model builder stopped unexpectedly (exit ${code}). The FBX may be too large for this PC's memory.`))))
  w.postMessage({ input })
})
