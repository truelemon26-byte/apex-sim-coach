import { contextBridge, ipcRenderer } from 'electron'

const on = (channel: string) => (cb: (payload: unknown) => void) => {
  const fn = (_: unknown, p: unknown) => cb(p)
  ipcRenderer.on(channel, fn)
  return () => ipcRenderer.removeListener(channel, fn)
}

const api = {
  settings: { get: () => ipcRenderer.invoke('settings:get'), set: (s: unknown) => ipcRenderer.invoke('settings:set', s) },
  sessions: {
    list: () => ipcRenderer.invoke('sessions:list'),
    get: (id: string) => ipcRenderer.invoke('sessions:get', id),
    all: () => ipcRenderer.invoke('sessions:all'),
    remove: (id: string) => ipcRenderer.invoke('sessions:delete', id),
    save: (s: unknown) => ipcRenderer.invoke('sessions:save', s),
    importIbt: () => ipcRenderer.invoke('sessions:importIbt'),
    removeDemo: () => ipcRenderer.invoke('sessions:removeDemo'),
    restoreDemo: () => ipcRenderer.invoke('sessions:restoreDemo'),
    onChanged: on('sessions:changed')
  },
  progress: { get: () => ipcRenderer.invoke('progress:get'), set: (p: unknown) => ipcRenderer.invoke('progress:set', p), onChanged: on('progress:changed') },
  telemetry: {
    status: () => ipcRenderer.invoke('telemetry:status'),
    startDemo: (trackId: string) => ipcRenderer.invoke('telemetry:startDemo', trackId),
    stopDemo: () => ipcRenderer.invoke('telemetry:stopDemo'),
    detected: () => ipcRenderer.invoke('telemetry:detected'),
    onFrame: on('telemetry:frame'),
    onLap: on('telemetry:lap'),
    onCallout: on('telemetry:callout'),
    onStatus: on('telemetry:status'),
    onDetected: on('telemetry:detected')
  },
  coach: { chat: (messages: unknown) => ipcRenderer.invoke('coach:chat', messages) },
  voice: {
    status: () => ipcRenderer.invoke('voice:status'),
    install: (voice: string) => ipcRenderer.invoke('voice:install', voice),
    speak: (req: unknown) => ipcRenderer.invoke('voice:speak', req),
    clearCache: () => ipcRenderer.invoke('voice:clearCache'),
    openPacks: () => ipcRenderer.invoke('voice:openPacks'),
    installKokoro: () => ipcRenderer.invoke('voice:installKokoro'),
    ensurePiper: (rawId: string) => ipcRenderer.invoke('voice:ensurePiper', rawId),
    onProgress: on('voice:progress'),
    onDownload: on('voice:download')
  },
  profile: { get: () => ipcRenderer.invoke('profile:get'), set: (p: unknown) => ipcRenderer.invoke('profile:set', p) },
  tracks: {
    list: () => ipcRenderer.invoke('tracks:list'),
    rescan: () => ipcRenderer.invoke('tracks:rescan'),
    aiLine: (key: string) => ipcRenderer.invoke('tracks:aiLine', key),
    outline: (key: string) => ipcRenderer.invoke('tracks:outline', key),
    rename: (key: string, patch: unknown) => ipcRenderer.invoke('tracks:rename', key, patch),
    pickFolder: (sim: string) => ipcRenderer.invoke('tracks:pickFolder', sim),
    onChanged: on('tracks:changed')
  },
  /** True only when launched by the screenshot scripts (APEX_SCREENSHOT=1): enables the fixture hook. */
  screenshotMode: process.env.APEX_SCREENSHOT === '1',
  career: { get: () => ipcRenderer.invoke('career:get'), set: (c: unknown) => ipcRenderer.invoke('career:set', c), skins: (carId: string) => ipcRenderer.invoke('career:skins', carId) as Promise<{ id: string; name: string; number?: string; preview?: string }[]>,
    carMedia: (carId: string, skin?: string | null) => ipcRenderer.invoke('career:carMedia', carId, skin) as Promise<{ preview?: string; skins: { id: string; preview: string }[] }>,
    trackMedia: (folder: string, layout?: string) => ipcRenderer.invoke('career:trackMedia', folder, layout) as Promise<{ preview?: string; outline?: string }> },
  challenges: { get: () => ipcRenderer.invoke('challenges:get'), set: (c: unknown) => ipcRenderer.invoke('challenges:set', c) },
  wheel: { acPreview: (v: unknown) => ipcRenderer.invoke('wheel:acPreview', v), acApply: (v: unknown) => ipcRenderer.invoke('wheel:acApply', v) },
  cars: { list: () => ipcRenderer.invoke('cars:list'), rescan: () => ipcRenderer.invoke('cars:rescan'), onChanged: on('cars:changed') },
  simhub: { test: (host: string, port: number) => ipcRenderer.invoke('simhub:test', host, port) },
  app: { info: () => ipcRenderer.invoke('app:info') }
}

contextBridge.exposeInMainWorld('apex', api)
export type ApexApi = typeof api
