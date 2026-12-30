// Drive-19: install ApexStewards and read the collision log after a race.
import { promises as fs } from 'fs'
import { join } from 'path'
import luaSource from '../../../resources/csp-lua/ApexStewards/ApexStewards.lua?raw'
import manifestSource from '../../../resources/csp-lua/ApexStewards/manifest.ini?raw'

export const CSP_STEWARDS_APP_ID = 'ApexStewards'
export const STEWARD_LOG = 'apex_stewards.jsonl'

const files: Record<string, string> = { 'manifest.ini': manifestSource, 'ApexStewards.lua': luaSource }

async function writeAtomic(file: string, data: string) {
  await fs.mkdir(join(file, '..'), { recursive: true })
  await fs.writeFile(file + '.apex.tmp', data, 'utf8')
  await fs.rename(file + '.apex.tmp', file)
}

export async function ensureStewardsApp(acRoot: string): Promise<void> {
  const dir = join(acRoot, 'apps', 'lua', CSP_STEWARDS_APP_ID)
  for (const [name, body] of Object.entries(files)) {
    const file = join(dir, name)
    const prev = await fs.readFile(file, 'utf8').catch(() => null)
    if (prev !== body) await writeAtomic(file, body)
  }
}

export const stewardLogPath = (docs: string) => join(docs, 'out', STEWARD_LOG)

export async function clearStewardLog(docs: string): Promise<void> {
  await fs.mkdir(join(docs, 'out'), { recursive: true })
  await fs.writeFile(stewardLogPath(docs), '', 'utf8')
}

export async function readStewardLog(docs: string): Promise<string> {
  return fs.readFile(stewardLogPath(docs), 'utf8').catch(() => '')
}
