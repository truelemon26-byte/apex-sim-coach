// Clean install of 2REAL 2.2.17, from the vendor's own steps (install.ps1 clears cache\lua* and replaces TrafficTool).
// The app zip is installed first. The carpack is a later, separate install and is never unpacked here.
import { join } from 'path'
import { TWO_REAL } from './twoReal'

export const TWO_REAL_APP_ZIP = TWO_REAL.appZip
export const TWO_REAL_CARPACK_ZIP = '2REAL_Carpack_2.2.zip'
/** App, then carpack. Never the other way round: the carpack expects TrafficTool to already be there. */
export const TWO_REAL_INSTALL_ORDER = ['app', 'carpack'] as const

export interface TwoRealCleanPaths {
  /** Entire previous app. Deleted only when the new app zip is actually being installed. */
  trafficTool: string
  /** CSP lua caches the vendor installer clears (`cache\lua`, `cache\lua_shaders`, anything else named lua*). */
  cacheLuaDirs: string[]
}

/** Folders a clean install removes. `cacheNames` is the list of directory names directly inside `cache`. */
export function twoRealCleanPaths(acRoot: string, cacheNames: string[] = ['lua', 'lua_shaders']): TwoRealCleanPaths {
  const luaish = cacheNames.filter((n) => n === 'lua' || n.startsWith('lua'))
  return {
    trafficTool: join(acRoot, 'apps', 'lua', 'TrafficTool'),
    cacheLuaDirs: luaish.map((n) => join(acRoot, 'cache', n))
  }
}

export const twoRealInstallNote = `Install ${TWO_REAL_APP_ZIP} first (old apps\\lua\\TrafficTool and cache\\lua* are removed). Install the carpack only after the app.`
