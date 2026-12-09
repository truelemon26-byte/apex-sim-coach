import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { readFileSync } from 'fs'
import { store } from './storage'
import { chat, ChatMessage } from './llm'
import { TelemetryManager } from './telemetry/manager'
import { parseIbt } from './telemetry/decoders/iracing'
import { LapRecorder } from '../shared/recorder'
import type { Session, Settings } from '../shared/types'
import { clearVoiceCache, installPiper, listPacks, packClip, packsDir, PIPER_VOICES, piperSpeak, piperStatus, PiperVoiceId, writeExamplePack } from './voice'

protocol.registerSchemesAsPrivileged([{ scheme: 'apexaudio', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } }])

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
    titleBarStyle: 'hidden',
    titleBarOverlay: process.platform === 'win32' ? { color: '#06070b', symbolColor: '#cfd3dc', height: 40 } : false,
    frame: process.platform === 'darwin' ? true : process.platform !== 'linux' ? true : false,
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
  await store.ensureSeeded()
  await writeExamplePack().catch(() => {})
  settings = await store.settings()
  manager = new TelemetryManager(settings, {
    frame: (f) => send('telemetry:frame', f),
    lap: async (lap, session) => { send('telemetry:lap', { lap: { ...lap, trace: undefined }, sessionId: session.id, laps: session.laps.length }); await store.saveSession(session); send('sessions:changed', null) },
    callout: (c) => send('telemetry:callout', c),
    session: async (s) => { if (s.laps.length) { await store.saveSession(s); send('sessions:changed', null) } },
    detected: (sim) => send('telemetry:detected', sim)
  })
  manager.start()
  setInterval(() => send('telemetry:status', manager?.statuses()), 1000)

  ipcMain.handle('settings:get', () => store.settings())
  ipcMain.handle('settings:set', async (_e, s: Settings) => {
    const portsChanged = JSON.stringify(s.ports) !== JSON.stringify(settings.ports) || s.gt7Ip !== settings.gt7Ip || s.autoDetect !== settings.autoDetect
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
  ipcMain.handle('voice:status', () => ({ piper: piperStatus(), voices: PIPER_VOICES, packs: listPacks().map(({ dir, ...p }) => ({ ...p, dir })), packsDir: packsDir() }))
  ipcMain.handle('voice:install', async (_e, voice: PiperVoiceId) => installPiper(voice, (label, pct) => send('voice:progress', { label, pct })))
  ipcMain.handle('voice:speak', async (_e, req: { text: string; key?: string; voice: PiperVoiceId; rate: number; pack: string }) => {
    const clip = req.pack && req.pack !== 'default' ? packClip(req.pack, req.key, req.text) : null
    const file = clip ?? (await piperSpeak(req.text, req.voice, req.rate).catch(() => null))
    return file ? `apexaudio://clip/?f=${encodeURIComponent(file)}` : null
  })
  ipcMain.handle('voice:clearCache', async () => { await clearVoiceCache(); return true })
  ipcMain.handle('voice:openPacks', () => shell.openPath(packsDir()))
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), platform: process.platform, dataDir: app.getPath('userData') }))
  await createWindow()
})

app.on('window-all-closed', () => { manager?.stop(); app.quit() })
