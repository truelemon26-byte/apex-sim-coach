// v1.5.38: the cold-start intro splash window (frameless, dark).
// v1.5.41: the splash is borderless full-screen on the primary display. It uses the same recipe as the dashboard's
// windowed fullscreen in index.ts (pinWindowed): a normal, non-kiosk, frameless window filling the display's full
// `bounds` (taskbar included), always on top at the 'screen-saver' level. Because both windows occupy the identical
// rectangle with the same z-order level, the hand-off from the splash to the dashboard is seamless: no mode switch,
// no taskbar pop and no flash of desktop.
import { BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'path'
import type { IntroMode, VideoEnd } from '../shared/startup'

export interface SplashHandle {
  win: BrowserWindow
  setStatus(text: string): void
  focus(): void
  close(): void
}

export interface Rect { x: number; y: number; width: number; height: number }

/** v1.5.41: the full primary-display bounds (not the work area), so the splash covers the taskbar exactly like the dashboard. */
export function splashBounds(bounds: Rect): Rect {
  return { x: Math.round(bounds.x), y: Math.round(bounds.y), width: Math.max(1, Math.round(bounds.width)), height: Math.max(1, Math.round(bounds.height)) }
}

/** Pin a frameless window over the whole primary display, mirroring pinWindowed() for the dashboard. */
function pinFullscreen(win: BrowserWindow) {
  if (win.isDestroyed()) return
  if (win.isFullScreen()) win.setFullScreen(false)
  win.setBounds(splashBounds(screen.getPrimaryDisplay().bounds))
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  win.moveTop()
}

export function openSplash(o: { mode: Exclude<IntroMode, 'none'>; onEnded: (why: VideoEnd) => void }): SplashHandle {
  const bounds = splashBounds(screen.getPrimaryDisplay().bounds)
  const win = new BrowserWindow({
    ...bounds,
    frame: false,
    thickFrame: false, // no Windows resize border / drop shadow, so the video reaches every screen edge
    roundedCorners: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    show: true,
    alwaysOnTop: true,
    backgroundColor: '#000000',
    title: 'Apex Career Sim',
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: { preload: join(__dirname, '../preload/splash.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false }
  })
  pinFullscreen(win)
  win.once('ready-to-show', () => pinFullscreen(win))
  // keep covering the screen if the display resolution or scaling changes while the intro plays
  const onMetrics = () => pinFullscreen(win)
  screen.on('display-metrics-changed', onMetrics)
  let lastStatus = ''
  let ended = false
  const end = (why: VideoEnd) => { if (ended) return; ended = true; o.onEnded(why) }
  const onEnded = (e: Electron.IpcMainEvent, reason: unknown) => {
    if (win.isDestroyed() || e.sender !== win.webContents) return
    end(reason === 'ended' || reason === 'skip' ? reason : 'error')
  }
  ipcMain.on('splash:ended', onEnded)
  win.on('closed', () => { screen.removeListener('display-metrics-changed', onMetrics); ipcMain.removeListener('splash:ended', onEnded); end('closed') })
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
    focus() { if (!win.isDestroyed()) { win.show(); pinFullscreen(win); win.focus() } },
    close() { if (!win.isDestroyed()) win.close() }
  }
}
