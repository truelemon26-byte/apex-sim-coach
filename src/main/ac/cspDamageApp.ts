// v1.5.6 CSP damage persistence (main process). See src/shared/career/cspDamage.ts for the state file and units.
//
//   install: <AC>\apps\lua\ApexDamagePersist\{manifest.ini, ApexDamagePersist.lua} (bundled from resources/csp-lua), rewritten
//            only when the bundled copy differs, so AC picks up updates and nothing else in apps\lua is touched.
//   state:   Documents\Assetto Corsa\cfg\extension\apex_damage.ini (ac.FolderID.ExtCfgUser in CSP), written before AC starts a career
//            session, cleared to zero damage when the car is repaired in the Garage, and switched to ENABLED=0 when the session ends
//            so a session started outside Apex is never touched.
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import luaSource from '../../../resources/csp-lua/ApexDamagePersist/ApexDamagePersist.lua?raw'
import manifestSource from '../../../resources/csp-lua/ApexDamagePersist/manifest.ini?raw'
import type { LaunchSpec } from '../../shared/career/acLaunch'
import { clearedCspDamageState, cspDamageApplies, cspDamageState, CSP_DAMAGE_APP_ID, CSP_DAMAGE_STATE_FILE, CSP_FIELD_DAMAGE_FILE, parseCspDamageState, parseFieldDamage, serialiseCspDamageState, type CspDamageState, type FieldDamageCar } from '../../shared/career/cspDamage'
import { DAMAGE_NOISE, DAMAGE_ZONES, damageOf, hasDamage } from '../../shared/career/damage'
import type { CareerState } from '../../shared/career/engine'

export const CSP_DAMAGE_FILES: Record<string, string> = { 'manifest.ini': manifestSource, [`${CSP_DAMAGE_APP_ID}.lua`]: luaSource }
export const cspDamageAppDir = (acRoot: string) => join(acRoot, 'apps', 'lua', CSP_DAMAGE_APP_ID)
export const cspDamageStatePath = (docs: string) => join(docs, 'cfg', 'extension', CSP_DAMAGE_STATE_FILE)
/** Beside race_out.json. CSP watches cfg/extension for .ini hot-reloads and must never see this file. */
export const cspFieldDamagePath = (docs: string) => join(docs, 'out', CSP_FIELD_DAMAGE_FILE)
/** v1.0.9 wrote the field file here. A leftover keeps CSP reloading Pure and the clouds. */
export const cspLegacyFieldDamagePath = (docs: string) => join(docs, 'cfg', 'extension', CSP_FIELD_DAMAGE_FILE)

const read = (p: string) => fs.readFile(p, 'utf8').catch(() => null)
async function writeAtomic(file: string, data: string) {
  await fs.mkdir(join(file, '..'), { recursive: true })
  await fs.writeFile(file + '.apex.tmp', data, 'utf8')
  await fs.rename(file + '.apex.tmp', file)
}

/** Installs / updates the Lua app. Returns the files that were (re)written; [] when it was already up to date. */
export async function ensureCspDamageApp(acRoot: string): Promise<string[]> {
  const dir = cspDamageAppDir(acRoot)
  const written: string[] = []
  for (const [name, body] of Object.entries(CSP_DAMAGE_FILES)) {
    const file = join(dir, name)
    if ((await read(file)) === body) continue
    await writeAtomic(file, body)
    written.push(file)
  }
  return written
}

export async function readCspDamageState(docs: string): Promise<CspDamageState | null> { return parseCspDamageState(await read(cspDamageStatePath(docs))) }
/** AI (and any non-player) crashes the Lua app saw in this Practice, Qualifying or Race. Read before the state file is disabled. */
export async function readFieldDamage(docs: string): Promise<FieldDamageCar[]> { return parseFieldDamage(await read(cspFieldDamagePath(docs))) }
/** Drop a v1.0.9 field file if one is still sitting in the folder CSP watches. */
export async function removeLegacyFieldDamage(docs: string): Promise<boolean> {
  const file = cspLegacyFieldDamagePath(docs)
  if (!existsSync(file)) return false
  await fs.rm(file, { force: true })
  return true
}
export async function writeCspDamageState(docs: string, s: CspDamageState): Promise<string> {
  const file = cspDamageStatePath(docs)
  await writeAtomic(file, serialiseCspDamageState(s))
  return file
}

export interface CspDamagePrep { installed: boolean; updated: string[]; stateFile: string | null; state: CspDamageState | null; error?: string }

/**
 * Before AC starts: make sure the app is installed and write this session's state. Career sessions with the player's own car get
 * ENABLED=1 and their Garage damage; anything else (hotlaps, free roam, try-outs, loaned cup cars) gets ENABLED=0 so the app idles.
 */
export async function prepareCspDamage(acRoot: string | null, docs: string, spec: LaunchSpec, at = new Date().toISOString()): Promise<CspDamagePrep> {
  if (!acRoot) return { installed: false, updated: [], stateFile: null, state: null, error: 'Assetto Corsa folder not found.' }
  try {
    const updated = await ensureCspDamageApp(acRoot)
    await removeLegacyFieldDamage(docs)
    const career = cspDamageApplies(spec.tag.kind) && !!spec.carDamage
    const state = cspDamageState({ carModel: spec.car.model, carUid: spec.carDamage?.carUid ?? '', zones: career ? spec.carDamage!.zones : null, enabled: career, at })
    const stateFile = await writeCspDamageState(docs, state)
    return { installed: true, updated, stateFile, state }
  } catch (e) {
    return { installed: existsSync(join(cspDamageAppDir(acRoot), `${CSP_DAMAGE_APP_ID}.lua`)), updated: [], stateFile: null, state: null, error: (e as Error).message }
  }
}

/** When the session is over: keep the data but stop the app acting on sessions Apex didn't start. */
export async function disableCspDamageState(docs: string, at = new Date().toISOString()): Promise<boolean> {
  await removeLegacyFieldDamage(docs).catch(() => false)
  const cur = await readCspDamageState(docs)
  if (!cur || !cur.enabled) return false
  await writeCspDamageState(docs, { ...cur, enabled: false, updatedAt: at })
  return true
}

/**
 * After the career is saved (e.g. a Garage repair): if the car named in the state file is now repaired, zero its damage in the file
 * straight away so the next session starts clean. Damage that is still there is never added here (only the launch writes damage).
 */
export async function syncCspDamageAfterSave(docs: string, career: Pick<CareerState, 'cars'>, at = new Date().toISOString()): Promise<'cleared' | 'repaired' | 'unchanged' | 'none'> {
  const cur = await readCspDamageState(docs)
  if (!cur || !cur.carUid) return 'none'
  const car = career.cars.find((c) => c.uid === cur.carUid)
  if (!car) return 'unchanged'
  const z = damageOf(car)
  if (!hasDamage(z)) {
    if (!hasDamage(cur.zones) && cur.engineLife >= 1000) return 'unchanged'
    await writeCspDamageState(docs, clearedCspDamageState(cur, at))
    return 'cleared'
  }
  // a part repair: lower just the zones that were fixed (never raise anything from here)
  const lowered = DAMAGE_ZONES.some((k) => z[k] < cur.zones[k] - DAMAGE_NOISE)
  if (!lowered) return 'unchanged'
  const zones = { ...cur.zones }
  for (const k of DAMAGE_ZONES) zones[k] = Math.min(cur.zones[k], z[k])
  await writeCspDamageState(docs, cspDamageState({ carModel: cur.carModel, carUid: cur.carUid, zones, enabled: cur.enabled, pitRepairDisabled: cur.pitRepairDisabled, at }))
  return 'repaired'
}
