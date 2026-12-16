// v1.5.11 Pure handles career weather (main process). Pure (Peter Boese) is a WeatherFX script for Custom Shaders Patch; it is
// installed into <AC>\extension\weather\pure and chosen in Documents\Assetto Corsa\cfg\extension\weather_fx.ini
// ([BASIC] IMPLEMENTATION=pure). Before a career launch Apex makes sure that file selects Pure, WeatherFX is on, the weather
// controller is not a live-weather one, and the AI switch headlights with the light; CSP's seasonal track adjustments are switched
// on in track_adjustments.ini. The original files are backed up once (*.apex-backup) and never overwritten by a later backup.
// The weather itself (calendar date, season, CSP weather type, 24-hour time) travels in race.ini (acLaunch.ts cspConditionKeys).
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { NO_PURE, PURE, isLiveController, pureWeatherFxIni, readIniKey, seasonalTrackAdjustmentsIni, type PureStatus } from '../../shared/career/conditions'

const extDir = (docs: string) => join(docs, 'cfg', 'extension')
const readText = async (p: string) => { try { return await fs.readFile(p, 'utf8') } catch { return '' } }

export async function pureStatus(acRoot: string | null, docs: string): Promise<PureStatus> {
  if (!acRoot) return NO_PURE
  const installed = existsSync(join(acRoot, ...PURE.scriptDir.split('/')))
  const wfx = await readText(join(extDir(docs), 'weather_fx.ini'))
  const ta = await readText(join(extDir(docs), 'track_adjustments.ini'))
  const implementation = readIniKey(wfx, 'BASIC', 'IMPLEMENTATION')
  const controller = readIniKey(wfx, 'BASIC', 'CONTROLLER')
  const enabled = readIniKey(wfx, 'BASIC', 'ENABLED') !== '0'
  const st: PureStatus = { installed, implementation, enabled, controller, live: isLiveController(controller), headlightsWithAi: readIniKey(wfx, 'MISCELLANEOUS', 'SWITCH_HEADLIGHTS_WITH_AI') === '1', seasons: readIniKey(ta, 'SEASONS', 'ALLOW_ADJUSTMENTS') === '1', acRoot, note: '' }
  st.note = !installed ? 'Pure not found in extension\\weather\\pure. Install Pure (needs CSP ' + PURE.minCsp + '+); career races still get the calendar season, date and weather type.'
    : (implementation ?? '').toLowerCase() === PURE.implementation && enabled ? 'Pure is the WeatherFX style. Career launches set the calendar date, season and weather; live weather stays off.'
    : 'Pure is installed; Apex selects it as the WeatherFX style before every career launch.'
  return st
}

async function writeWithBackup(file: string, text: string) {
  const backup = file + '.apex-backup'
  if (existsSync(file) && !existsSync(backup)) { await fs.copyFile(file, backup + '.tmp'); await fs.rename(backup + '.tmp', backup) }
  await fs.mkdir(join(file, '..'), { recursive: true })
  await fs.writeFile(file + '.apex.tmp', text, 'utf8'); await fs.rename(file + '.apex.tmp', file)
}

/** Select Pure for career weather (only when Pure is installed). Returns what changed. */
export async function preparePureWeather(acRoot: string | null, docs: string): Promise<{ applied: boolean; changed: string[]; status: PureStatus }> {
  const status = await pureStatus(acRoot, docs)
  if (!status.installed) return { applied: false, changed: [], status }
  const wfxPath = join(extDir(docs), 'weather_fx.ini'), taPath = join(extDir(docs), 'track_adjustments.ini')
  const w = pureWeatherFxIni(await readText(wfxPath))
  const t = seasonalTrackAdjustmentsIni(await readText(taPath))
  if (w.changed.length) await writeWithBackup(wfxPath, w.text)
  if (t.changed.length) await writeWithBackup(taPath, t.text)
  return { applied: true, changed: [...w.changed, ...t.changed], status: await pureStatus(acRoot, docs) }
}
