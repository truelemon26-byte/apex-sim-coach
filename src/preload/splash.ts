// v1.5.38: preload for the cold-start intro splash window. Exposes only what the splash page needs.
import { contextBridge, ipcRenderer } from 'electron'

const api = {
  /** Status line updates from the main process ("Configuring telemetry…" → "Ready"). */
  onStatus: (cb: (text: string) => void) => {
    const fn = (_: unknown, t: unknown) => { if (typeof t === 'string') cb(t) }
    ipcRenderer.on('splash:status', fn)
    return () => ipcRenderer.removeListener('splash:status', fn)
  },
  /** The intro finished, was skipped (Esc / click) or failed to play. */
  ended: (reason: 'ended' | 'skip' | 'error') => ipcRenderer.send('splash:ended', reason)
}

contextBridge.exposeInMainWorld('apexSplash', api)
export type ApexSplashApi = typeof api
