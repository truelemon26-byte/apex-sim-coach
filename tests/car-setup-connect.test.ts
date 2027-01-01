import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { buildRaceIni } from '../src/shared/career/acLaunch'
import { buildSetupIni, defaultCarSetup, SETUP_FILE } from '../src/shared/career/carSetup'
import { writeCareerSetupFile } from '../src/main/ac/launcher'

describe('Car setup editor connection (carSetup.ts -> apex_career.ini -> race.ini)', () => {
  it('writes valid AC setup INI to both generic and track folders', async () => {
    const docs = mkdtempSync(join(tmpdir(), 'apex-setup-'))
    try {
      const setup = { ...defaultCarSetup(), pressureLF: 27, brakeBias: 64, fuel: 42 }
      const written = await writeCareerSetupFile(docs, 'ks_porsche_911_gt3_r_2016', 'spa', setup)
      expect(written.length).toBe(2)
      const genericContent = readFileSync(join(docs, 'setups', 'ks_porsche_911_gt3_r_2016', 'generic', SETUP_FILE), 'utf8')
      const trackContent = readFileSync(join(docs, 'setups', 'ks_porsche_911_gt3_r_2016', 'spa', SETUP_FILE), 'utf8')
      expect(genericContent).toBe(buildSetupIni(setup))
      expect(trackContent).toContain('[FUEL]')
      expect(trackContent).toContain('VALUE=42')
    } finally {
      rmSync(docs, { recursive: true, force: true })
    }
  })

  it('writes SETUP=apex_career.ini into CAR_0 when provided, and empty when omitted', () => {
    const baseSpec: any = {
      session: 'race', laps: 5, fixedSetup: false, penalties: false, jumpStartPenalty: 1,
      track: { folder: 'spa' }, car: { model: 'ks_porsche_911_gt3_r_2016' },
      grid: [], aiLevel: 90, driverName: 'Alex', ambientC: 22, roadC: 28, weather: '3_clear', timeMin: 600,
      tag: { kind: 'race', id: 'r1' }
    }
    expect(buildRaceIni(baseSpec)).toContain('SETUP=\n')
    expect(buildRaceIni({ ...baseSpec, setup: SETUP_FILE })).toContain('SETUP=apex_career.ini')
  })
})
