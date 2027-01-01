import { contextBridge, ipcRenderer, webUtils } from 'electron'

const on = (channel: string) => (cb: (payload: unknown) => void) => {
  const fn = (_: unknown, p: unknown) => cb(p)
  ipcRenderer.on(channel, fn)
  return () => ipcRenderer.removeListener(channel, fn)
}

type P23<T> = { ok: true; value: T } | { ok: false; error: string }
const api = {
  log: { write: (entry: unknown) => ipcRenderer.invoke('log:renderer', entry) },
  /** v1.5.38 cold-start intro hand-off: report the dashboard ready, and learn when it has been revealed. */
  startup: {
    rendererReady: () => ipcRenderer.invoke('startup:rendererReady') as Promise<{ revealed: boolean }>,
    state: () => ipcRenderer.invoke('startup:state') as Promise<{ revealed: boolean }>,
    onRevealed: on('startup:revealed')
  },
  settings: { get: () => ipcRenderer.invoke('settings:get'), set: (s: unknown) => ipcRenderer.invoke('settings:set', s) },
  // Phase 2 & 3 (src/main/phase23Ipc.ts). Every call answers { ok, value } or { ok: false, error }.
  setup: {
    check: () => ipcRenderer.invoke('setup:check') as Promise<P23<import('../shared/setup/wizard').SetupReport>>,
    pickAcFolder: () => ipcRenderer.invoke('setup:pickAcFolder') as Promise<string | null>
  },
  mods: { scan: () => ipcRenderer.invoke('mods:scan') as Promise<P23<import('../shared/career/modDeps').AcContentScan>> },
  saves: {
    exportCareer: (driverName?: string) => ipcRenderer.invoke('career:export', driverName) as Promise<P23<{ file: string; summary: import('../shared/career/saveBundle').BundleSummary; checksum: string } | null>>,
    importCareer: () => ipcRenderer.invoke('career:import') as Promise<P23<{ career: import('../shared/career/engine').CareerState; summary: import('../shared/career/saveBundle').BundleSummary; meta: import('../shared/career/saveBundle').ImportMeta; safety: string | null; file: string } | null>>,
    backups: () => ipcRenderer.invoke('career:backups:list') as Promise<P23<import('../shared/career/saveBundle').BackupInfo[]>>,
    restoreBackup: (file: string) => ipcRenderer.invoke('career:backups:restore', file) as Promise<P23<{ career: import('../shared/career/engine').CareerState; safety: string | null }>>,
    openBackups: () => ipcRenderer.invoke('career:backups:open') as Promise<boolean>,
    /** Make this the current career (import / restore / retire): career.json and the trophy sidecar both replaced. */
    adopt: (c: import('../shared/career/engine').CareerState) => ipcRenderer.invoke('career:adopt', c) as Promise<P23<boolean>>
  },
  hall: {
    get: () => ipcRenderer.invoke('hall:get') as Promise<P23<import('../shared/career/hallOfFame').HallState>>,
    add: (entry: import('../shared/career/hallOfFame').HallEntry) => ipcRenderer.invoke('hall:add', entry) as Promise<P23<import('../shared/career/hallOfFame').HallState>>
  },
  sessions: {
    list: () => ipcRenderer.invoke('sessions:list'),
    index: () => ipcRenderer.invoke('sessions:index') as Promise<import('../main/lapStore').IndexedSession[]>,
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
    /** v1.5.33 capture health: rate, repaired/rejected frames, errors, reconnects, log folder */
    health: () => ipcRenderer.invoke('telemetry:health') as Promise<Record<string, unknown> | null>,
    startDemo: (trackId: string) => ipcRenderer.invoke('telemetry:startDemo', trackId),
    stopDemo: () => ipcRenderer.invoke('telemetry:stopDemo'),
    detected: () => ipcRenderer.invoke('telemetry:detected'),
    onFrame: on('telemetry:frame'),
    onLap: on('telemetry:lap'),
    onCallout: on('telemetry:callout'),
    onStatus: on('telemetry:status'),
    onDetected: on('telemetry:detected'),
    onRestart: on('telemetry:restart')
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
  /** v1.5.7 ElevenLabs voice (key stays in the main process) */
  eleven: {
    status: () => ipcRenderer.invoke('eleven:status'),
    setKey: (key: string) => ipcRenderer.invoke('eleven:setKey', key),
    clearKey: () => ipcRenderer.invoke('eleven:clearKey'),
    speak: (req: { text: string; kind: string }) => ipcRenderer.invoke('eleven:speak', req),
    precache: (items: { text: string; kind: string }[]) => ipcRenderer.invoke('eleven:precache', items),
    clearCache: () => ipcRenderer.invoke('eleven:clearCache'),
    onProgress: on('eleven:progress')
  },
  profile: { get: () => ipcRenderer.invoke('profile:get'), set: (p: unknown) => ipcRenderer.invoke('profile:set', p) },
  content: { onChanged: on('content:changed'), onProgress: on('content:progress'), rescan: () => ipcRenderer.invoke('content:rescan') },
  tracks: {
    list: () => ipcRenderer.invoke('tracks:list'),
    rescan: () => ipcRenderer.invoke('tracks:rescan'),
    aiLine: (key: string) => ipcRenderer.invoke('tracks:aiLine', key),
    outline: (key: string) => ipcRenderer.invoke('tracks:outline', key),
    rename: (key: string, patch: unknown) => ipcRenderer.invoke('tracks:rename', key, patch),
    pickFolder: (sim: string) => ipcRenderer.invoke('tracks:pickFolder', sim),
    onChanged: on('tracks:changed')
  },
  /** v1.5 track-pack installer (.zip / .7z / .rar → AC content/tracks). */
  trophies: {
    status: () => ipcRenderer.invoke('trophies:status'),
    detect: () => ipcRenderer.invoke('trophies:detect'),
    dismissOffer: () => ipcRenderer.invoke('trophies:dismissOffer'),
    pickFolder: () => ipcRenderer.invoke('trophies:pickFolder'),
    scan: (folders?: string[]) => ipcRenderer.invoke('trophies:scan', folders),
    install: (sources: string[], force?: boolean) => ipcRenderer.invoke('trophies:install', sources, force === true),
    cancel: () => ipcRenderer.invoke('trophies:cancel'),
    verify: () => ipcRenderer.invoke('trophies:verify'),
    onProgress: on('trophies:progress')
  },
  packs: {
    defaultFolder: () => ipcRenderer.invoke('packs:defaultFolder'),
    pickFolder: () => ipcRenderer.invoke('packs:pickFolder'),
    scan: (folder: string) => ipcRenderer.invoke('packs:scan', folder),
    install: (items: unknown) => ipcRenderer.invoke('packs:install', items),
    cancel: () => ipcRenderer.invoke('packs:cancel'),
    onProgress: on('packs:progress')
  },
  /** True only when launched by the screenshot scripts (APEX_SCREENSHOT=1): enables the fixture hook. */
  screenshotMode: process.env.APEX_SCREENSHOT === '1' || process.env.APEX_TRAY_HARNESS === '1', // harness: the test hooks (__apexCareer…) are exposed for scripts/tray-measure.mjs
  /** v1.4.8: demo/fixture data may be shown only in dev or screenshot runs. */
  fixtureData: process.env.APEX_SCREENSHOT === '1' || process.env.APEX_SEED_DEMO === '1',
  bench: {
    latest: () => ipcRenderer.invoke('bench:latest'), graphics: () => ipcRenderer.invoke('bench:graphics'), recommend: (b: unknown) => ipcRenderer.invoke('bench:recommend', b),
    apply: (values: Record<string, string>, label: string) => ipcRenderer.invoke('bench:apply', values, label), revert: (id?: string) => ipcRenderer.invoke('bench:revert', id)
  },
  career: { enduranceReports: (roundId: string) => ipcRenderer.invoke('endurance:reports', roundId) as Promise<unknown>, get: () => ipcRenderer.invoke('career:get'), set: (c: unknown) => ipcRenderer.invoke('career:set', c), skins: (carId: string) => ipcRenderer.invoke('career:skins', carId) as Promise<{ id: string; name: string; number?: string; preview?: string }[]>,
    carMedia: (carId: string, skin?: string | null) => ipcRenderer.invoke('career:carMedia', carId, skin) as Promise<{ preview?: string; previewStamp?: number; skins: { id: string; preview: string }[] }>,
    listShowroomCars: () => ipcRenderer.invoke('career:listShowroomCars') as Promise<{ uid: string; id: string; name: string; disabled?: boolean }[]>,
    showroomCar: (uid: string, installed: boolean) => ipcRenderer.invoke('career:showroomCar', uid, installed) as Promise<{ name: string; model: Uint8Array; textures: { name: string; data: Uint8Array }[]; skin: string | null; path?: string } | null>,
    showroomPhoto: (uid: string, installed: boolean) => ipcRenderer.invoke('career:showroomPhoto', uid, installed) as Promise<{ data: Uint8Array; type: string } | null>,
    showroomSetupProfile: (carPath: string) => ipcRenderer.invoke('career:showroomSetupProfile', carPath),
    listShowroomSkins: (uid: string, installed: boolean) => ipcRenderer.invoke('career:listShowroomSkins', uid, installed) as Promise<string[]>,
    showroomSkin: (uid: string, installed: boolean, skin: string) => ipcRenderer.invoke('career:showroomSkin', uid, installed, skin) as Promise<{ name: string; model: Uint8Array; textures: { name: string; data: Uint8Array }[]; skin: string | null; path?: string } | null>,
    writeSkinTexture: (uid: string, installed: boolean, filename: string, base64: string, path?: string, skin?: string) => ipcRenderer.invoke('career:writeSkinTexture', uid, installed, filename, base64, path, skin) as Promise<boolean>,
    skinPlateInfo: (uid: string, installed: boolean, path?: string, skin?: string) => ipcRenderer.invoke('career:skinPlateInfo', uid, installed, path, skin) as Promise<{ diffuse: string; normals: string; width: number; height: number } | null>,
    restoreSkin: (uid: string, installed: boolean, path?: string, skin?: string) => ipcRenderer.invoke('career:restoreSkin', uid, installed, path, skin) as Promise<boolean>,
    createSkin: (uid: string, installed: boolean, newSkin: string, path?: string, skin?: string) => ipcRenderer.invoke('career:createSkin', uid, installed, newSkin, path, skin) as Promise<string | null>,
    listSkinFiles: (uid: string, installed: boolean, path?: string, skin?: string) => ipcRenderer.invoke('career:listSkinFiles', uid, installed, path, skin) as Promise<string[]>,
    saveCustomSkin: (uid: string, installed: boolean, spec: unknown, path?: string, skin?: string) => ipcRenderer.invoke('career:saveCustomSkin', uid, installed, spec, path, skin) as Promise<boolean>,
    applyCustomSkin: (uid: string, installed: boolean, spec: unknown, path?: string, skin?: string) => ipcRenderer.invoke('career:applyCustomSkin', uid, installed, spec, path, skin) as Promise<{ ok: boolean; wrote: string[]; skin: string }>,
    carBio: (carId: string) => ipcRenderer.invoke('career:carBio', carId) as Promise<import('../shared/cars/uiBio').CarBio>,
    trackMedia: (folder: string, layout?: string) => ipcRenderer.invoke('career:trackMedia', folder, layout) as Promise<{ preview?: string; outline?: string }>,
    pickDriverPhoto: () => ipcRenderer.invoke('career:pickDriverPhoto') as Promise<string | null>,
    saveDriverShot: (dataUrl: string) => ipcRenderer.invoke('career:saveDriverShot', dataUrl) as Promise<string | null>,
    allowDriverPhoto: (p: string) => ipcRenderer.invoke('career:allowDriverPhoto', p) as Promise<string | null>,
    slots: {
      list: () => ipcRenderer.invoke('career:slots:list'), save: (key: string, name?: string) => ipcRenderer.invoke('career:slots:save', key, name),
      autosave: (reason: string) => ipcRenderer.invoke('career:slots:autosave', reason), load: (key: string) => ipcRenderer.invoke('career:slots:load', key),
      newCareer: (key: string | null) => ipcRenderer.invoke('career:slots:new', key), rename: (key: string, name: string) => ipcRenderer.invoke('career:slots:rename', key, name),
      remove: (key: string) => ipcRenderer.invoke('career:slots:delete', key), restore: (file: string, key: string) => ipcRenderer.invoke('career:slots:restore', file, key)
    } },
  ac: { env: () => ipcRenderer.invoke('ac:env') as Promise<{ acRoot: string | null; docs: string; cmExe: string | null; steamRunning: boolean; weathers: string[]; method: 'cm' | 'direct' | 'unavailable'; notes: string[] }>,
    launch: (spec: unknown, preferDirect?: boolean) => ipcRenderer.invoke('ac:launch', spec, preferDirect) as Promise<{ ok: boolean; method?: 'cm' | 'direct'; iniPath?: string; twoReal?: boolean; botmate?: { message: string; rejoin: boolean } | null; error?: string }>,
    cancelWatch: () => ipcRenderer.invoke('ac:cancelWatch'),
    sessionState: () => ipcRenderer.invoke('ac:sessionState') as Promise<{ watching: boolean; finished: boolean; finishedReason: string | null; frames: number; waiting: string | null }>,
    hrlApp: () => ipcRenderer.invoke('freeRoam:hrlApp') as Promise<{ installed: boolean; version: string | null; id: string }>,
    /** v1.5.33: miles checkpointed from a Free Roam drive whose result never arrived (claimed once). */
    claimFreeRoamOrphan: () => ipcRenderer.invoke('freeRoam:claimOrphan') as Promise<{ tagId: string; mapKey: string | null; carUid: string | null; metres: number } | null>,
    twoRealStatus: (track?: { folder?: string; layout?: string | null }) => ipcRenderer.invoke('twoReal:status', track) as Promise<import('../shared/career/twoReal').TwoRealStatus>,
    botmateStatus: () => ipcRenderer.invoke('botmate:status') as Promise<import('../shared/career/botmate').BotMateStatus | null>,
    botmateInstall: () => ipcRenderer.invoke('botmate:install') as Promise<{ ok: boolean; message: string }>,
    pureStatus: () => ipcRenderer.invoke('ac:pureStatus') as Promise<import('../shared/career/conditions').PureStatus | null>,
    onResult: (cb: (r: { tag: { kind: string; id: string; label: string; fixture?: boolean }; method: 'cm' | 'direct'; result: unknown; file: string | null; crash?: string | null; damage?: Record<'front' | 'rear' | 'left' | 'right' | 'centre', number> | null; autoEnded?: string | null; telemetry?: { frames: number; damageFrames: number; resets: number; sharedMemory: boolean }; jumpStart?: string | null; stewardLog?: string | null }) => void) => { const h = (_e: unknown, r: Parameters<typeof cb>[0]) => cb(r); ipcRenderer.on('ac:result', h); return () => { ipcRenderer.removeListener('ac:result', h) } },
    onJump: (cb: (b: { phase: 'held' | 'clear'; message: string }) => void) => { const h = (_e: unknown, b: { phase: 'held' | 'clear'; message: string }) => cb(b); ipcRenderer.on('ac:jump', h); return () => { ipcRenderer.removeListener('ac:jump', h) } } },
  /** v1.5.2 tray during races (docs/TRAY-MODE.md) */
  tray: {
    restore: () => ipcRenderer.invoke('tray:restore') as Promise<{ snapshot: unknown; landing: { route: string; careerTab: string | null; careerSel: string | null }; outcome: 'finished' | 'closed-early' | null; kind: string; label: string } | null>,
    ready: () => ipcRenderer.invoke('tray:ready') as Promise<boolean>,
    peekInfo: () => ipcRenderer.invoke('tray:peekInfo') as Promise<{ label: string; kind: string; startedAt: number; phase: string; jump?: { phase: 'held' | 'clear'; message: string } | null } | null>,
    closePeek: () => ipcRenderer.invoke('tray:closePeek') as Promise<boolean>,
    onSnapshotRequest: (cb: (r: { id: string; tagId: string; kind: string }) => void) => { const h = (_e: unknown, r: { id: string; tagId: string; kind: string }) => cb(r); ipcRenderer.on('tray:snapshot-request', h); return () => { ipcRenderer.removeListener('tray:snapshot-request', h) } },
    reply: (id: string, snapshot: unknown) => ipcRenderer.send('tray:snapshot', id, snapshot),
    /** release-demo: the race tray's voiceover pause hook (stop narration, effects and music before the window goes) */
    onAudioStop: on('voiceover:stop')
  },
  challenges: { get: () => ipcRenderer.invoke('challenges:get'), set: (c: unknown) => ipcRenderer.invoke('challenges:set', c) },
  wheel: { acPreview: (v: unknown) => ipcRenderer.invoke('wheel:acPreview', v), acApply: (v: unknown) => ipcRenderer.invoke('wheel:acApply', v) },
  t300: {
    status: () => ipcRenderer.invoke('t300:status') as Promise<{ detected: boolean; name: string | null; fans: 'on' | 'off' }>,
    set: (on: boolean) => ipcRenderer.invoke('t300:set', on) as Promise<{ ok: boolean; fans: 'on' | 'off'; error?: string }>
  },
  cars: { list: () => ipcRenderer.invoke('cars:list'), rescan: () => ipcRenderer.invoke('cars:rescan'), onChanged: on('cars:changed') },
  simhub: { test: (host: string, port: number) => ipcRenderer.invoke('simhub:test', host, port) },
  spotify: {
    now: () => ipcRenderer.invoke('spotify:now') as Promise<import('../shared/spotifyMusic').NowPlaying>,
    duck: (on: boolean) => ipcRenderer.invoke('spotify:duck', on) as Promise<boolean>,
    onNow: on('spotify:now')
  },
  crewchief: {
    status: () => ipcRenderer.invoke('crewchief:status') as Promise<{ exe: string | null; configs: string[] }>,
    calibrate: (game: string) => ipcRenderer.invoke('crewchief:calibrate', game) as Promise<{ ok: boolean; exe?: string; game?: string; wrote: string[]; note: string }>
  },
  app: { info: () => ipcRenderer.invoke('app:info'), openData: () => ipcRenderer.invoke('app:openData'), openExternal: (url: string) => ipcRenderer.invoke('app:openExternal', url) as Promise<boolean> },
  updates: { check: () => ipcRenderer.invoke('updates:check') as Promise<import('../shared/updates').UpdateCheckResult> },
  /** grok/apex-sim-coach-FIX: pieces sent from the wardrobe tool, overriding bundled attire of the same name. */
  display: { onChanged: on('display:changed') },
  wardrobe: {
    list: () => ipcRenderer.invoke('wardrobe:list') as Promise<{ name: string; url: string }[]>,
    catalog: () => ipcRenderer.invoke('wardrobe:catalog'),
    importFile: (sourcePath: string) => ipcRenderer.invoke('wardrobe:import', sourcePath),
    save: (name: string, bytes: Uint8Array, catalog: unknown) => ipcRenderer.invoke('wardrobe:save', name, bytes, catalog),
    library: () => ipcRenderer.invoke('wardrobe:library'),
    pathForFile: (file: File) => webUtils.getPathForFile(file)
  }
}

contextBridge.exposeInMainWorld('apex', api)
export type ApexApi = typeof api
