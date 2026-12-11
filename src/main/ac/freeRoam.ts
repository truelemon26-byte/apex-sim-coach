// v1.5.3 Free Roam (main process): detect the optional Horizon Life companion app. Nothing is installed or changed here.
//   <AC>\apps\lua\HRL_Lods_Protect_V2\manifest.ini (+ the .lua) = the app; <AC>\content\tracks\<map>\extension\hrl_lods.lua = a map that uses it.
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { HRL_ADDON } from '../../shared/career/freeRoam'

export interface HrlAppStatus { installed: boolean; version: string | null; id: string }
export async function detectHrlApp(acRoot: string | null): Promise<HrlAppStatus> {
  if (!acRoot) return { installed: false, version: null, id: HRL_ADDON.id }
  const dir = join(acRoot, 'apps', 'lua', HRL_ADDON.id)
  const manifest = await fs.readFile(join(dir, 'manifest.ini'), 'utf8').catch(() => null)
  const installed = manifest != null && existsSync(join(dir, `${HRL_ADDON.id}.lua`))
  const version = manifest ? /^\s*VERSION\s*=\s*(.+?)\s*$/im.exec(manifest)?.[1] ?? null : null
  return { installed, version, id: HRL_ADDON.id }
}
