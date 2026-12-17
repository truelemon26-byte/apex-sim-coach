// v1.5.38: the cold-start intro splash window (frameless, dark, centred on the primary display, 16:9).
import { BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'path'
import type { IntroMode, VideoEnd } from '../shared/startup'

export interface SplashHandle {
  win: BrowserWindow
  setStatus(text: string): void
  focus(): void
  close(): void
}

/** 16:9 size for the splash: 60% of the primary work area width, capped at 1280×720, never larger than the screen. */
export function splashSize(area: { width: number; height: number }): { width: number; height: number } {
  let width = Math.min(1280, Math.round(area.width * 0.6))
  let height = Math.round((width * 9) / 16)
  if (height > area.height * 0.8) { height = Math.round(area.height * 0.8); width = Math.round((height * 16) / 9) }
  return { width: Math.max(480, width), height: Math.max(270, height) }
}

export function openSplash(o: { mode: Exclude<IntroMode, 'none'>; onEnded: (why: VideoEnd) => void }): SplashHandle {
  const area = screen.getPrimaryDisplay().workArea
  const size = splashSize(area)
  const win = new BrowserWindow({
    ...size,
    x: Math.round(area.x + (area.width - size.width) / 2),
    y: Math.round(area.y + (area.height - size.height) / 2),
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: true,
    alwaysOnTop: true,
    backgroundColor: '#05060a',
    title: 'Apex Career Sim',
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: { preload: join(__dirname, '../preload/splash.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false }
  })
  let lastStatus = ''
  let ended = false
  const end = (why: VideoEnd) => { if (ended) return; ended = true; o.onEnded(why) }
  const onEnded = (e: Electron.IpcMainEvent, reason: unknown) => {
    if (win.isDestroyed() || e.sender !== win.webContents) return
    end(reason === 'ended' || reason === 'skip' ? reason : 'error')
  }
  ipcMain.on('splash:ended', onEnded)
  win.on('closed', () => { ipcMain.removeListener('splash:ended', onEnded); end('closed') })
  win.webContents.on('render-process-gone', () => end('error'))
  win.webContents.on('did-fail-load', () => end('error'))
  win.webContents.on('did-finish-load', () => { if (lastStatus) win.webContents.send('splash:status', lastStatus) })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  const dev = process.env.ELECTRON_RENDERER_URL
  const query = { mode: o.mode }
  ;(dev ? win.loadURL(`${dev}/splash.html?${new URLSearchParams(query)}`) : win.loadFile(join(__dirname, '../renderer/splash.html'), { query })).catch(() => end('error'))
  return {
    win,
    setStatus(text) { lastStatus = text; if (!win.isDestroyed() && !win.webContents.isLoading()) win.webContents.send('splash:status', text) },
    focus() { if (!win.isDestroyed()) { win.show(); win.focus() } },
    close() { if (!win.isDestroyed()) win.close() }
  }
}
