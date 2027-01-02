// Main-process installer & telemetry reader for the ApexFreeRoam CSP Lua app.
// Bundles resources/csp-lua/ApexFreeRoam via Vite ?raw imports (same pattern as cspDamageApp.ts & cspStewardsApp.ts)
// so it works identically in dev and packaged Electron builds.
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import luaSource from '../../../resources/csp-lua/ApexFreeRoam/ApexFreeRoam.lua?raw'
import manifestSource from '../../../resources/csp-lua/ApexFreeRoam/manifest.ini?raw'
import {
  CSP_FREEROAM_APP_ID, CSP_FREEROAM_OUT_FILE, CSP_FREEROAM_STATE_FILE,
  parseCspFreeRoamTelemetry, serialiseCspFreeRoamState,
  type CspFreeRoamState, type FreeRoamCspTelemetry
} from '../../shared/career/cspFreeRoam'
import type { LaunchSpec } from '../../shared/career/acLaunch'

export const cspFreeRoamAppDir = (acRoot: string) => join(acRoot, 'apps', 'lua', CSP_FREEROAM_APP_ID)
export const cspFreeRoamStatePath = (docs: string) => join(docs, 'cfg', 'extension', CSP_FREEROAM_STATE_FILE)
export const cspFreeRoamOutPath = (docs: string) => join(docs, 'out', CSP_FREEROAM_OUT_FILE)

export async function ensureCspFreeRoamApp(acRoot: string): Promise<string[]> {
  const dst = cspFreeRoamAppDir(acRoot)
  await fs.mkdir(dst, { recursive: true })
  const files: readonly [string, string][] = [
    ['manifest.ini', manifestSource],
    [`${CSP_FREEROAM_APP_ID}.lua`, luaSource]
  ]
  const updated: string[] = []
  for (const [name, src] of files) {
    const target = join(dst, name)
    const cur = await fs.readFile(target, 'utf8').catch(() => null)
    if (cur !== src) {
      await fs.writeFile(target, src, 'utf8')
      updated.push(name)
    }
  }
  return updated
}

export async function prepareCspFreeRoam(
  acRoot: string | null,
  docs: string,
  spec: LaunchSpec,
  extra?: { carUid?: string; mapKey?: string; rivalTargetSec?: number | null; rivalDistanceM?: number | null },
  at = new Date().toISOString()
): Promise<{ installed: boolean; updated: string[]; stateFile: string | null; error?: string }> {
  if (!acRoot) return { installed: false, updated: [], stateFile: null, error: 'Assetto Corsa folder not found.' }
  try {
    const updated = await ensureCspFreeRoamApp(acRoot)
    const enabled = spec.tag.kind === 'freeroam'
    const state: CspFreeRoamState = {
      enabled,
      sessionId: spec.tag.id,
      mapFolder: spec.track.folder,
      mapKey: extra?.mapKey ?? '',
      carModel: spec.car.model,
      carUid: extra?.carUid ?? '',
      rivalTargetSec: extra?.rivalTargetSec ?? null,
      rivalDistanceM: extra?.rivalDistanceM ?? null,
      updatedAt: at
    }
    const stateFile = cspFreeRoamStatePath(docs)
    await fs.mkdir(join(docs, 'cfg', 'extension'), { recursive: true })
    await fs.writeFile(stateFile, serialiseCspFreeRoamState(state), 'utf8')
    if (enabled) {
      await fs.rm(cspFreeRoamOutPath(docs), { force: true }).catch(() => {})
    }
    return { installed: true, updated, stateFile }
  } catch (e) {
    return { installed: existsSync(join(cspFreeRoamAppDir(acRoot), `${CSP_FREEROAM_APP_ID}.lua`)), updated: [], stateFile: null, error: (e as Error).message }
  }
}

export async function readCspFreeRoamTelemetry(docs: string, expectedSessionId?: string): Promise<FreeRoamCspTelemetry | null> {
  const raw = await fs.readFile(cspFreeRoamOutPath(docs), 'utf8').catch(() => null)
  const parsed = parseCspFreeRoamTelemetry(raw)
  if (!parsed) return null
  if (expectedSessionId && parsed.sessionId && parsed.sessionId !== expectedSessionId) return null
  return parsed
}

export async function disableCspFreeRoamState(docs: string, at = new Date().toISOString()): Promise<void> {
  const stateFile = cspFreeRoamStatePath(docs)
  if (!existsSync(stateFile)) return
  const state: CspFreeRoamState = {
    enabled: false,
    sessionId: '',
    mapFolder: '',
    mapKey: '',
    carModel: '',
    carUid: '',
    updatedAt: at
  }
  await fs.writeFile(stateFile, serialiseCspFreeRoamState(state), 'utf8').catch(() => {})
}
