// Electron glue for the race tray (system tray icon + menu). The logic lives in raceTray.ts / shared/trayMode.ts.
import { Menu, Tray, nativeImage } from 'electron'
import type { TrayUi } from './raceTray'
import { TRAY_TEXT, type TrayMenuItem } from '../shared/trayMode'

export function makeTrayUi(o: { icon: string; onShow: () => void; onQuit: () => void }): TrayUi {
  let tray: Tray | null = null
  const menu = (items: TrayMenuItem[]) => Menu.buildFromTemplate(items.map((i) => (i.id === 'status' ? { label: i.label, enabled: false } : { label: i.label, enabled: i.enabled !== false, click: i.id === 'show' ? o.onShow : o.onQuit })))
  return {
    show(items) {
      try {
        if (!tray || tray.isDestroyed()) {
          const img = nativeImage.createFromPath(o.icon)
          tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 }))
          tray.on('click', o.onShow)
          tray.on('double-click', o.onShow)
        }
        tray.setToolTip(TRAY_TEXT.tooltip)
        const m = menu(items); tray.setContextMenu(m); if (process.env.APEX_TRAY_HARNESS === '1') (globalThis as unknown as Record<string, unknown>).__apexTrayMenu = m // harness only: lets the screenshot script pop the real menu
        return true
      } catch { tray = null; return false }
    },
    update(items) { if (tray && !tray.isDestroyed()) { const m = menu(items); tray.setContextMenu(m); if (process.env.APEX_TRAY_HARNESS === '1') (globalThis as unknown as Record<string, unknown>).__apexTrayMenu = m } },
    hide() { if (tray && !tray.isDestroyed()) tray.destroy(); tray = null }
  }
}
