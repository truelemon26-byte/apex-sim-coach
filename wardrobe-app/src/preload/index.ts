import { contextBridge, ipcRenderer, webUtils } from 'electron'
const api = {
  openFiles: (kind: 'model' | 'driver' | 'animation') => ipcRenderer.invoke('files:open', kind),
  readFiles: (paths: string[]) => ipcRenderer.invoke('files:read', paths),
  pathForFile: (f: File) => { try { return webUtils.getPathForFile(f) } catch { return '' } },
  saveExport: (name: string, data: Uint8Array) => ipcRenderer.invoke('files:saveExport', name, data),
  settings: { get: () => ipcRenderer.invoke('settings:get'), set: (p: unknown) => ipcRenderer.invoke('settings:set', p) },
  apex: {
    status: () => ipcRenderer.invoke('apex:status'), pickFolder: () => ipcRenderer.invoke('apex:pickFolder'), resetFolder: () => ipcRenderer.invoke('apex:resetFolder'),
    save: (p: unknown) => ipcRenderer.invoke('apex:save', p), remove: (id: string) => ipcRenderer.invoke('apex:remove', id), openFolder: () => ipcRenderer.invoke('apex:openFolder')
  },
  blender: { status: () => ipcRenderer.invoke('blender:status'), pick: () => ipcRenderer.invoke('blender:pick'), run: (cmd: string, files: unknown, opts: unknown) => ipcRenderer.invoke('blender:run', cmd, files, opts) }
}
contextBridge.exposeInMainWorld('wardrobe', api)
