import { app, BrowserWindow, dialog, ipcMain, net, protocol, session as eSession, shell } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { readFileSync } from 'fs'
import { setTrackResolver, store } from './storage'
import { chat, ChatMessage } from './llm'
import { TelemetryManager } from './telemetry/manager'
import { parseIbt } from './telemetry/decoders/iracing'
import { LapRecorder } from '../shared/recorder'
import type { DriverProfile, Session, Settings, SimId } from '../shared/types'
import { clearVoiceCache, installKokoro, installPiper, KOKORO_VOICES, KokoroVoice, kokoroSpeak, kokoroStatus, listPacks, packClip, packsDir, PIPER_VOICES, piperSpeak, piperStatus, PiperVoiceId, stopKokoro, warmKokoro, writeExamplePack } from './voice'
import { ensurePiperVoice, synthesizeSpeech } from './tts'
import { TrackLibraryService } from './tracks/service'
import { CarLibraryService } from './cars/service'
import { testSimHub } from './telemetry/simhub'
import { applyAc, previewAc } from './wheel'
import { allowUserImage, carMedia, isAllowedImage, trackMedia } from './cars/media'
import { detectEnv, launchAc, waitForResult, type LaunchHandle } from './ac/launcher'
import type { LaunchSpec } from '../shared/career/acLaunch'
import { promises as fsp, existsSync as fexists } from 'fs'
import { listAcSkins } from './cars/skins'

const tracks = new TrackLibraryService()
const cars = new CarLibraryService()

/**
 * YouTube embeds refuse to play (error 153) when the embedding page sends no HTTP Referer, which is
 * what happens for a file:// page in Electron. We give requests to YouTube's embed hosts a
 * referrer + origin so the player initialises; everything else is untouched.
 */
export const YT_REFERER = 'https://apex-sim-coach.app/'
function installYouTubeReferer() {
  const filter = { urls: ['https://www.youtube-nocookie.com/*', 'https://www.youtube.com/*', 'https://*.youtube.com/*', 'https://*.googlevideo.com/*', 'https://*.ytimg.com/*'] }
  eSession.defaultSession.webRequest.onBeforeSendHeaders(filter, (details, cb) => {
    const h = details.requestHeaders
    if (!h.Referer || h.Referer.startsWith('file:') || h.Referer === 'null') h.Referer = YT_REFERER
    if (h.Origin === 'null' || h.Origin?.startsWith('file:')) h.Origin = YT_REFERER.replace(/\/$/, '')
    cb({ requestHeaders: h })
  })
}

protocol.registerSchemesAsPrivileged([{ scheme: 'apexaudio', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } }, { scheme: 'apeximg', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true } }])

let win: BrowserWindow | null = null
let manager: TelemetryManager | null = null
let settings: Settings

function send(channel: string, payload: unknown) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload)
}

async function createWindow() {
  win = new BrowserWindow({
    width: 1560,
    height: 960,
    minWidth: 1200,
    minHeight: 760,
    backgroundColor: '#06070b',
    show: false,
    ...(process.platform === 'win32' ? { titleBarStyle: 'hidden' as const, titleBarOverlay: { color: '#06070b', symbolColor: '#cfd3dc', height: 40 } } : {}),
    autoHideMenuBar: true,
    title: 'Apex Sim Coach',
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: false, contextIsolation: true }
  })
  win.once('ready-to-show', () => win?.show())
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
  if (process.env.ELECTRON_RENDERER_URL) await win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else await win.loadFile(join(__dirname, '../renderer/index.html'))
}

app.whenReady().then(async () => {
  protocol.handle('apexaudio', (req) => {
    const file = decodeURIComponent(new URL(req.url).searchParams.get('f') ?? '')
    return net.fetch(pathToFileURL(file).toString())
  })
  // career imagery: only previews/outlines resolved by career:media from the user's AC install
  protocol.handle('apeximg', (req) => {
    const file = decodeURIComponent(new URL(req.url).searchParams.get('f') ?? '')
    if (!isAllowedImage(file)) return new Response('not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })
  installYouTubeReferer()
  setTrackResolver((s) => tracks.resolve(s))
  await tracks.load()
  await store.ensureSeeded()
  await store.migrate().catch(() => {})
  await store.migrateDrivingTime().catch(() => {})
  await store.migrateTiming().catch(() => {})
  await writeExamplePack().catch(() => {})
  settings = await store.settings()
  manager = new TelemetryManager(settings, {
    frame: (f) => send('telemetry:frame', f),
    lap: async (lap, session) => {
      await store.saveSession(session)
      // challenges validate from this event: the sim's lap counter/time/validity plus where and in what it was driven
      send('telemetry:lap', { lap: { ...lap, trace: undefined }, sessionId: session.id, laps: session.laps.length, sim: session.sim, track: session.track, trackKey: session.trackKey, car: session.car, demo: !!session.demo || session.sim === 'demo' })
      send('sessions:changed', null)
    },
    callout: (c) => send('telemetry:callout', c),
    session: async (s) => { if (s.laps.length) { await store.saveSession(s); send('sessions:changed', null) } },
    detected: (sim) => send('telemetry:detected', sim)
  })
  manager.start()
  setInterval(() => send('telemetry:status', manager?.statuses()), 1000)
  // connected/driving time -> attendance, flushed to progress.json every few seconds
  setInterval(() => { flushDriving().catch(() => {}) }, 5000)

  ipcMain.handle('settings:get', () => store.settings())
  ipcMain.handle('settings:set', async (_e, s: Settings) => {
    const portsChanged = JSON.stringify(s.ports) !== JSON.stringify(settings.ports) || s.gt7Ip !== settings.gt7Ip || s.autoDetect !== settings.autoDetect || JSON.stringify(s.simhub) !== JSON.stringify(settings.simhub)
    settings = s
    await store.saveSettings(s)
    if (portsChanged) manager?.restart(s)
    return s
  })
  ipcMain.handle('sessions:list', () => store.index())
  ipcMain.handle('sessions:get', (_e, id: string) => store.session(id))
  ipcMain.handle('sessions:all', () => store.allSessions())
  ipcMain.handle('sessions:delete', async (_e, id: string) => { await store.deleteSession(id); return true })
  ipcMain.handle('sessions:save', async (_e, s: Session) => { await store.saveSession(s); return true })
  ipcMain.handle('sessions:removeDemo', async () => { await store.removeDemoData(); return true })
  ipcMain.handle('sessions:restoreDemo', async () => { await store.restoreDemoData(); return true })
  ipcMain.handle('sessions:importIbt', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Import iRacing telemetry', filters: [{ name: 'iRacing telemetry', extensions: ['ibt'] }], properties: ['openFile', 'multiSelections'] })
    if (r.canceled) return []
    const ids: string[] = []
    for (const file of r.filePaths) {
      const { frames } = parseIbt(readFileSync(file))
      const rec = new LapRecorder()
      frames.forEach((f) => rec.push({ ...f, sim: 'ibt' }))
      const s = rec.session
      if (s && s.laps.length) { s.id = `ibt_${Date.now().toString(36)}_${ids.length}`; s.sim = 'iracing'; await store.saveSession(s); ids.push(s.id) }
    }
    return ids
  })
  ipcMain.handle('progress:get', () => store.progress())
  ipcMain.handle('progress:set', async (_e, p) => { await store.saveProgress(p); return true })
  ipcMain.handle('telemetry:status', () => manager?.statuses())
  ipcMain.handle('telemetry:startDemo', (_e, trackId: string) => { manager?.startDemo(trackId); return true })
  ipcMain.handle('telemetry:stopDemo', () => { manager?.stopDemo(); return true })
  ipcMain.handle('telemetry:detected', () => manager?.detected ?? null)
  ipcMain.handle('coach:chat', async (_e, messages: ChatMessage[]) => chat(settings, messages))
  // voice
  ipcMain.handle('voice:status', () => ({ piper: piperStatus(), kokoro: kokoroStatus(), kokoroVoices: KOKORO_VOICES, voices: PIPER_VOICES, packs: listPacks().map(({ dir, ...p }) => ({ ...p, dir })), packsDir: packsDir() }))
  ipcMain.handle('voice:install', async (_e, voice: PiperVoiceId) => installPiper(voice, (label, pct) => send('voice:progress', { label, pct })))
  ipcMain.handle('voice:installKokoro', async () => installKokoro((label, pct) => send('voice:progress', { label, pct })))
  /** Unified TTS: voice-pack clip -> selected narrator -> other neural engine -> null (renderer uses the system voice). */
  ipcMain.handle('voice:speak', async (_e, req: { text: string; key?: string; voice: PiperVoiceId; rate: number; pack: string; engine?: 'kokoro' | 'piper' | 'system'; kokoroVoice?: KokoroVoice; narrator?: { engine: 'kokoro' | 'piper'; rawId: string } }) => {
    const narrator = req.engine === 'system' ? undefined : req.narrator
    const engine = req.engine === 'system' ? 'system' : narrator?.engine ?? req.engine
    const voiceId = narrator?.rawId ?? (engine === 'piper' ? req.voice : req.kokoroVoice)
    const r = await synthesizeSpeech(req.text, voiceId, engine, { key: req.key, pack: req.pack, rate: req.rate, kokoroVoice: req.kokoroVoice, piperVoice: req.voice }, (label, pct, voice) => send('voice:download', { label, pct, voice }))
    return r.file ? { url: `apexaudio://clip/?f=${encodeURIComponent(r.file)}`, engine: r.engine, notes: r.notes } : null
  })
  /** Download a Piper voice model on demand (when selected or previewed). */
  ipcMain.handle('voice:ensurePiper', async (_e, rawId: string) => {
    try {
      await ensurePiperVoice(rawId, (label, pct, voice) => send('voice:download', { label, pct, voice, state: 'downloading' }))
      send('voice:download', { voice: rawId, pct: 1, state: 'done' })
      return { ok: true, status: piperStatus() }
    } catch (e) {
      send('voice:download', { voice: rawId, state: 'error', error: (e as Error).message })
      return { ok: false, error: (e as Error).message }
    }
  })
  // challenges
  ipcMain.handle('challenges:get', () => store.challenges())
  ipcMain.handle('challenges:set', async (_e, c) => { await store.saveChallenges(c); return true })
  // career
  ipcMain.handle('career:get', () => store.career())
  ipcMain.handle('career:set', async (_e, c) => { await store.saveCareer(c); return true })
  ipcMain.handle('career:skins', async (_e, carId: string) => listAcSkins(carId, (await cars.load()).cars))
  ipcMain.handle('career:carMedia', async (_e, carId: string, skin?: string | null) => carMedia(carId, (await cars.load()).cars, skin))
  ipcMain.handle('career:trackMedia', async (_e, folder: string, layout?: string) => trackMedia(folder, layout, (await tracks.load()).entries))
  // v1.4.2 Launch in Assetto Corsa (Content Manager preferred, direct race.ini fallback)
  ipcMain.handle('ac:env', async () => detectEnv((await cars.load()).cars, app.getPath('documents')))
  let watching: LaunchHandle | null = null
  ipcMain.handle('ac:launch', async (_e, spec: LaunchSpec, preferDirect?: boolean) => {
    const env = await detectEnv((await cars.load()).cars, app.getPath('documents'))
    if (env.method === 'unavailable') return { ok: false, error: env.notes.join(' ') }
    try {
      const h = await launchAc(spec, env, { dataDir: app.getPath('userData'), openExternal: (u) => shell.openExternal(u), preferDirect })
      watching = h
      waitForResult(h, env, { isCancelled: () => watching !== h }).then((r) => { if (watching === h) { watching = null; send('ac:result', { tag: spec.tag, method: h.method, result: r?.parsed ?? null, file: r?.file ?? null }) } }).catch(() => {})
      return { ok: true, method: h.method, iniPath: h.iniPath }
    } catch (err) { return { ok: false, error: (err as Error).message } }
  })
  ipcMain.handle('ac:cancelWatch', () => { watching = null; return true })
  // v1.4.2 optional driver photo (picked from disk, copied into the app data folder)
  ipcMain.handle('career:pickDriverPhoto', async () => {
    const r = await dialog.showOpenDialog({ title: 'Choose a driver photo', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] })
    if (r.canceled || !r.filePaths[0]) return null
    const ext = (r.filePaths[0].split('.').pop() ?? 'jpg').toLowerCase()
    const dest = join(app.getPath('userData'), `driver-photo-${Date.now()}.${ext}`)
    await fsp.copyFile(r.filePaths[0], dest)
    return allowUserImage(dest)
  })
  ipcMain.handle('career:allowDriverPhoto', (_e, p: string) => (typeof p === 'string' && p.startsWith(app.getPath('userData')) && fexists(p) ? allowUserImage(p) : null))
  // profile
  ipcMain.handle('profile:get', () => store.profile())
  ipcMain.handle('profile:set', async (_e, p: DriverProfile) => { await store.saveProfile(p); return p })
  // track library
  ipcMain.handle('tracks:list', () => tracks.load())
  ipcMain.handle('tracks:rescan', () => tracks.rescan(settings.trackFolders ?? []))
  ipcMain.handle('tracks:aiLine', (_e, key: string) => tracks.aiLine(key))
  ipcMain.handle('tracks:outline', (_e, key: string) => tracks.outline(key))
  ipcMain.handle('tracks:rename', (_e, key: string, patch) => tracks.rename(key, patch))
  ipcMain.handle('tracks:pickFolder', async (_e, sim: SimId) => {
    const r = await dialog.showOpenDialog(win!, { title: 'Add a track folder', properties: ['openDirectory'] })
    if (r.canceled || !r.filePaths[0]) return null
    settings = { ...settings, trackFolders: [...(settings.trackFolders ?? []).filter((f) => !(f.sim === sim && f.path === r.filePaths[0])), { sim, path: r.filePaths[0] }] }
    await store.saveSettings(settings)
    return settings
  })
  // car library
  ipcMain.handle('cars:list', () => cars.load())
  ipcMain.handle('cars:rescan', () => cars.rescan(settings.trackFolders ?? []))
  // wheel: AC controls.ini (preview → confirm → backup → write, only while AC is closed)
  ipcMain.handle('wheel:acPreview', (_e, values) => previewAc(values))
  ipcMain.handle('wheel:acApply', (_e, values) => applyAc(values))
  // SimHub
  ipcMain.handle('simhub:test', (_e, host: string, port: number) => testSimHub(host, port))
  ipcMain.handle('voice:clearCache', async () => { await clearVoiceCache(); return true })
  ipcMain.handle('voice:openPacks', () => shell.openPath(packsDir()))
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), platform: process.platform, dataDir: app.getPath('userData') }))
  await createWindow()
  warmKokoro()
  // first run: build the track library in the background
  if (!tracks.lib.scannedAt) tracks.rescan(settings.trackFolders ?? []).then(() => send('tracks:changed', null)).catch(() => {})
  cars.load().then((l) => { if (!l.scannedAt) return cars.rescan(settings.trackFolders ?? []).then(() => send('cars:changed', null)) }).catch(() => {})
})

let flushing: Promise<void> | null = null
async function flushDriving() {
  if (!manager?.driving.hasPending()) return
  if (flushing) return flushing
  flushing = (async () => {
    const add = manager!.driving.drain()
    const list = Object.entries(add).map(([day, seconds]) => ({ day, seconds }))
    if (!list.length) return
    const p = await store.addDrivingTime(list)
    send('progress:changed', p)
  })().finally(() => { flushing = null })
  return flushing
}

app.on('window-all-closed', () => { manager?.stop(); stopKokoro(); app.quit() })
let quitFlushed = false
app.on('before-quit', (e) => {
  if (quitFlushed || !manager?.driving.hasPending()) return
  e.preventDefault()
  quitFlushed = true
  flushDriving().catch(() => {}).finally(() => app.quit())
})
