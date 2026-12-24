import { app, BrowserWindow, ipcMain, dialog, protocol, net, shell } from 'electron'
import { join, resolve, basename, extname } from 'node:path'
import { promises as fsp, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { unzipSync } from 'fflate'
import { detectApexUserData, customStoreDir, readCatalog, saveToStore, removeFromStore, type SavePayload } from './store'
import { findBlender, runBlender, blenderCandidates } from './blender'
import { makeItemId } from '../shared/wardrobe'

protocol.registerSchemesAsPrivileged([{ scheme: 'wardrobe', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }])

app.setName('Apex Wardrobe Creator')

const resRoot = () => app.isPackaged ? process.resourcesPath : join(__dirname, '../../resources')
interface Settings { apexDir?: string; blenderPath?: string; reduceMotion?: boolean }
const settingsFile = () => join(app.getPath('userData'), 'settings.json')
async function readSettings(): Promise<Settings> { try { return JSON.parse(await fsp.readFile(settingsFile(), 'utf8')) } catch { return {} } }
async function writeSettings(s: Settings) { await fsp.writeFile(settingsFile(), JSON.stringify(s, null, 2)) }

async function apexStoreDir(): Promise<{ dir: string; apexUserData: string; detected: boolean; custom: boolean }> {
  const s = await readSettings()
  if (s.apexDir) return { dir: customStoreDir(s.apexDir), apexUserData: s.apexDir, detected: existsSync(s.apexDir), custom: true }
  const d = await detectApexUserData(app.getPath('appData'))
  return { dir: customStoreDir(d.path), apexUserData: d.path, detected: d.exists, custom: false }
}

const MODEL_EXT = new Set(['.glb', '.gltf', '.fbx', '.obj'])
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp'])

/** Reads a dropped/picked file. Meshy zips are unpacked: returns the model plus any textures found beside it. */
async function readModelFile(p: string): Promise<{ name: string; files: { name: string; data: Uint8Array }[] }> {
  const ext = extname(p).toLowerCase()
  if (ext === '.zip') {
    const zip = unzipSync(new Uint8Array(await fsp.readFile(p)))
    const files = Object.entries(zip).filter(([n, d]) => !n.endsWith('/') && !n.includes('__MACOSX') && (MODEL_EXT.has(extname(n).toLowerCase()) || IMAGE_EXT.has(extname(n).toLowerCase()) || extname(n).toLowerCase() === '.bin' || extname(n).toLowerCase() === '.mtl')).map(([n, d]) => ({ name: basename(n), data: d }))
    return { name: basename(p), files }
  }
  const files = [{ name: basename(p), data: new Uint8Array(await fsp.readFile(p)) }]
  if (ext === '.gltf' || ext === '.obj') {
    // sidecar buffers / materials / textures in the same folder
    try { for (const n of await fsp.readdir(resolve(p, '..'))) { const e = extname(n).toLowerCase(); if (n !== basename(p) && (IMAGE_EXT.has(e) || e === '.bin' || e === '.mtl')) files.push({ name: n, data: new Uint8Array(await fsp.readFile(join(resolve(p, '..'), n))) }) } } catch { /* ignore */ }
  }
  return { name: basename(p), files }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 980, minWidth: 1180, minHeight: 720, show: false, backgroundColor: '#0b0908', autoHideMenuBar: true,
    title: 'Apex Wardrobe Creator', icon: join(resRoot(), 'icon.png'),
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true }
  })
  win.once('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' } })
  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}

app.whenReady().then(async () => {
  protocol.handle('wardrobe', async (req) => {
    const u = new URL(req.url)
    const name = decodeURIComponent(u.pathname.replace(/^\//, ''))
    let file: string | null = null
    if (u.hostname === 'models' && /^[a-z0-9_.-]+\.glb$/i.test(name)) file = join(resRoot(), 'models', name)
    if (u.hostname === 'store' && /^wc-[a-z0-9-]+\.(glb|webp|png)$/i.test(name)) file = join((await apexStoreDir()).dir, name)
    if (!file || !existsSync(file)) return new Response('not found', { status: 404 })
    const r = await net.fetch(pathToFileURL(file).toString())
    const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*')
    return new Response(r.body, { status: r.status, headers: h })
  })

  ipcMain.handle('files:open', async (e, kind: 'model' | 'driver' | 'animation') => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const r = await dialog.showOpenDialog(win!, { title: kind === 'animation' ? 'Import a Mixamo animation clip' : kind === 'driver' ? 'Import a driver model' : 'Import clothing or a driver model', properties: ['openFile', 'multiSelections'], filters: [{ name: '3D models and Meshy zips', extensions: ['glb', 'gltf', 'fbx', 'obj', 'zip'] }] })
    if (r.canceled) return []
    return Promise.all(r.filePaths.map(readModelFile))
  })
  ipcMain.handle('files:read', async (_e, paths: string[]) => Promise.all((paths ?? []).filter((p) => typeof p === 'string' && existsSync(p)).map(readModelFile)))
  ipcMain.handle('files:saveExport', async (e, suggested: string, data: Uint8Array) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const r = await dialog.showSaveDialog(win!, { title: 'Export GLB', defaultPath: join(app.getPath('desktop'), suggested), filters: [{ name: 'glTF binary', extensions: ['glb'] }] })
    if (r.canceled || !r.filePath) return null
    await fsp.writeFile(r.filePath, data)
    return r.filePath
  })

  ipcMain.handle('settings:get', async () => readSettings())
  ipcMain.handle('settings:set', async (_e, patch: Settings) => { const s = { ...(await readSettings()), ...patch }; await writeSettings(s); return s })
  ipcMain.handle('apex:status', async () => {
    const s = await apexStoreDir()
    const cat = await readCatalog(s.dir)
    return { ...s, items: cat.items }
  })
  ipcMain.handle('apex:pickFolder', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const r = await dialog.showOpenDialog(win!, { title: 'Choose the Apex Career Sim data folder (the one containing trophies, wardrobe…)', properties: ['openDirectory'] })
    if (r.canceled || !r.filePaths[0]) return null
    let p = r.filePaths[0]
    if (basename(p).toLowerCase() === 'custom-store') p = resolve(p, '..')
    const s = { ...(await readSettings()), apexDir: p }; await writeSettings(s)
    return p
  })
  ipcMain.handle('apex:resetFolder', async () => { const s = await readSettings(); delete s.apexDir; await writeSettings(s); return true })
  ipcMain.handle('apex:save', async (_e, payload: SavePayload) => {
    const s = await apexStoreDir()
    const fix = (u: unknown) => u instanceof Uint8Array ? u : new Uint8Array(u as ArrayBuffer)
    return saveToStore(s.dir, { ...payload, glb: fix(payload.glb), still: fix(payload.still), combined: payload.combined ? fix(payload.combined) : undefined }, makeItemId)
  })
  ipcMain.handle('apex:remove', async (_e, id: string) => removeFromStore((await apexStoreDir()).dir, id))
  ipcMain.handle('apex:openFolder', async () => { const s = await apexStoreDir(); await fsp.mkdir(s.dir, { recursive: true }); return shell.openPath(s.dir) })

  ipcMain.handle('blender:status', async () => {
    const s = await readSettings()
    const exe = findBlender(s.blenderPath)
    return { available: !!exe, path: exe, custom: s.blenderPath ?? null, searched: blenderCandidates() }
  })
  ipcMain.handle('blender:pick', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const r = await dialog.showOpenDialog(win!, { title: 'Choose blender.exe', properties: ['openFile'], filters: [{ name: 'Blender', extensions: process.platform === 'win32' ? ['exe'] : ['*'] }] })
    if (r.canceled || !r.filePaths[0]) return null
    await writeSettings({ ...(await readSettings()), blenderPath: r.filePaths[0] })
    return r.filePaths[0]
  })
  ipcMain.handle('blender:run', async (_e, cmd: 'convert' | 'rig' | 'bake' | 'render', files: { name: string; data: Uint8Array }[], opts: Record<string, string>) => {
    const s = await readSettings()
    const exe = findBlender(s.blenderPath)
    if (!exe) return { ok: false, error: 'Blender was not found. Choose blender.exe in Settings, or use the built-in tools.' }
    const work = await fsp.mkdtemp(join(app.getPath('temp'), 'apex-wardrobe-'))
    try {
      const args: string[] = [cmd]
      for (const f of files as { role: string; name: string; data: Uint8Array }[]) { const p = join(work, basename(f.name)); await fsp.writeFile(p, f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data as ArrayBuffer)); args.push('--' + f.role, p) }
      const outExt = cmd === 'render' ? '.png' : '.glb'
      const out = join(work, 'out' + outExt)
      args.push('--out', out)
      for (const [k, v] of Object.entries(opts ?? {})) args.push('--' + k, String(v))
      const r = await runBlender(exe, join(resRoot(), 'blender', 'wardrobe_blender.py'), args)
      const data = existsSync(out) ? new Uint8Array(await fsp.readFile(out)) : null
      return { ok: r.ok && !!data, data, report: r.report, log: r.ok ? undefined : r.log, error: r.ok ? undefined : String((r.report as { error?: string } | null)?.error ?? 'Blender did not finish.') }
    } finally { await fsp.rm(work, { recursive: true, force: true }).catch(() => undefined) }
  })

  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
