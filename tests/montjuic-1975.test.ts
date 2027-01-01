import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { scanAcTracks } from '../src/main/tracks/scanner'
import { buildRaceIni, parseIni, type LaunchSpec } from '../src/shared/career/acLaunch'
import { findInstalledTrack } from '../src/shared/career/contentMatch'
import { vintageCupById } from '../src/shared/career/vintage'

const dirs: string[] = []
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }) })

const montjuic = () => {
  const item = vintageCupById('1970')!.tracks.find((t: { name: string }) => t.name === 'Montjuïc 1975')
  if (!item) throw new Error('Montjuïc 1975 is missing from the 1970s vintage cup')
  return item
}

describe('Montjuïc 1975 vintage track', () => {
  it('detects the single-layout montjuich1975 folder and writes an empty AC layout', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'montjuic-'))
    dirs.push(dir)
    const root = join(dir, 'montjuich1975')
    for (const sub of ['ai', 'data', 'ui', '_extras']) mkdirSync(join(root, sub), { recursive: true })
    writeFileSync(join(root, 'models.ini'), '[MODEL_0]\nFILE=montjuich1975.kn5\n')
    writeFileSync(join(root, 'montjuich1975.kn5'), '')
    writeFileSync(join(root, 'ui', 'outline.png'), '')
    writeFileSync(join(root, 'ui', 'preview.png'), '')

    const item = montjuic()
    expect(item.stock).toBe(false)
    expect(item.layout).toBeUndefined()
    expect(item.url).toBe('https://www.assettoworld.com/track/montjuich-1975')
    expect(item.folder).toBe('montjuich1975')

    for (const meta of [{}, { name: 'Circuit de Montjuïc 1975' }, { name: 'Montjuïc 1975' }]) {
      writeFileSync(join(root, 'ui', 'ui_track.json'), JSON.stringify({ ...meta, pitboxes: 20 }))
      const entries = await scanAcTracks(dir)
      expect(entries).toHaveLength(1)
      const found = findInstalledTrack(item, entries)
      expect(found).toBeDefined()
      expect(found?.folder).toBe('montjuich1975')
      expect(found?.layout).toBeUndefined()

      // Rounds saved before the folder was added contain only the original track data.
      const saved = { kind: 'track', name: 'Montjuïc 1975', discipline: 'Grand Prix', url: item.url, stock: false }
      expect(findInstalledTrack(saved, entries)?.folder).toBe('montjuich1975')

      const spec: LaunchSpec = {
        tag: { kind: 'weekend', id: 'montjuic-test', label: 'Montjuïc 1975' }, session: 'race',
        car: { model: 'abarth500', skin: 'red_white' },
        track: { folder: found!.folder!, layout: found!.layout ?? item.layout ?? null },
        driverName: 'Test', grid: [], aiLevel: 87, laps: 3, weather: '3_clear', timeMin: 14 * 60,
        ambientC: 22, roadC: 28, penalties: true, jumpStartPenalty: 1, fixedSetup: false, startingPosition: 0
      }
      expect(parseIni(buildRaceIni(spec)).RACE).toMatchObject({ TRACK: 'montjuich1975', CONFIG_TRACK: '' })
    }
  })

  it('remains missing when the track is not installed or is installed for another sim', () => {
    const item = montjuic()
    expect(findInstalledTrack(item, [])).toBeUndefined()
    expect(findInstalledTrack(item, [{ folder: 'monza', name: 'Monza', sim: 'ac' }])).toBeUndefined()
    expect(findInstalledTrack(item, [{ folder: 'montjuich1975', name: 'Montjuich 1975', sim: 'acc' }])).toBeUndefined()
  })
})
