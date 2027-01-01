// TEST HARNESS ONLY — loaded dynamically when APEX_TRAY_HARNESS=1 (scripts/tray-measure.mjs, scripts/screenshots-tray.mjs). Never active in a normal run.
// Stands in for Assetto Corsa / Content Manager on a machine that has neither: "AC is running" until <dir>/finish.json appears.
//   finish.json = { "mode": "result", "raceOut": <race_out.json contents> }  → the race ended normally
//               | { "mode": "crash" }                                        → AC exited without writing a result
// <dir>/ac-running exists while the fake AC is "running" (used by crash recovery after a restart).
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import type { AcEnv, LaunchHandle } from './ac/launcher'
import type { ActiveRace } from './raceTray'
import { parseRaceOut, type LaunchSpec } from '../shared/career/acLaunch'

const dir = () => process.env.APEX_TRAY_HARNESS_DIR || join(process.cwd(), '.tray-harness')

export const env = (): AcEnv => ({ acRoot: dir(), docs: dir(), cmExe: 'FIXTURE/Content Manager.exe', steamRunning: true, weathers: ['3_clear'], method: 'cm', notes: ['FIXTURE: tray harness stands in for Content Manager / AC.'] })
export async function launch(spec: LaunchSpec, _env: AcEnv): Promise<LaunchHandle> {
  await fs.mkdir(dir(), { recursive: true })
  await fs.rm(join(dir(), 'finish.json'), { force: true })
  await fs.writeFile(join(dir(), 'ac-running'), String(Date.now()))
  await fs.writeFile(join(dir(), 'launched.json'), JSON.stringify({ at: Date.now(), tag: spec.tag }))
  return { method: 'cm', iniPath: join(dir(), 'FIXTURE-race.ini'), startedAt: Date.now(), spec }
}
export async function acRunning(): Promise<boolean> { return existsSync(join(dir(), 'ac-running')) && !existsSync(join(dir(), 'finish.json')) }
const finished = async (spec: LaunchSpec): Promise<{ parsed: ReturnType<typeof parseRaceOut>; file: string } | null> => {
  const f = join(dir(), 'finish.json')
  const j = JSON.parse(await fs.readFile(f, 'utf8')) as { mode: string; raceOut?: unknown }
  await fs.rm(join(dir(), 'ac-running'), { force: true })
  if (j.mode !== 'result') return null
  return { parsed: parseRaceOut(j.raceOut, { car: spec.car.model, track: spec.track.folder, session: spec.session }), file: f }
}
export async function wait(h: LaunchHandle, _env: AcEnv) {
  while (!existsSync(join(dir(), 'finish.json'))) await new Promise((r) => setTimeout(r, 250))
  return finished(h.spec)
}
export async function readResult(race: ActiveRace) { return existsSync(join(dir(), 'finish.json')) ? finished(race.spec) : null }
