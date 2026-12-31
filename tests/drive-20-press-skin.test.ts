import { describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { attitudeFit, attitudePayFactor, currentAttitude, setDriverAttitude } from '../src/shared/career/driverAttitude'
import { psychAnalysis } from '../src/shared/career/pressMind'
import { isolatePlayerSkin, PLAYER_SKIN, restoreFactorySkins } from '../src/main/cars/playerOnlySkin'
import { emptyCareer } from '../src/shared/career/engine'

describe('driver attitude and press analysis', () => {
  it('starts from the Driver & kit choice and scores a matching team higher', () => {
    const st = setDriverAttitude(emptyCareer(), 'humble')
    expect(currentAttitude(st)).toBe('humble')
    expect(attitudeFit('humble', 'humble')).toBe(1)
    expect(attitudePayFactor('humble', 'humble')).toBeGreaterThan(attitudePayFactor('rebellious', 'humble'))
  })

  it('writes a two-sentence read of the answer', () => {
    const text = psychAnalysis({ id: 'q:humble', tone: 'humble', text: 'We keep our heads down.' }, { track: 'Brands', series: 'club', car: 'car', round: 1, damagePct: 0, fault: 'none', position: 2 })
    expect(text.split('. ').length).toBeGreaterThanOrEqual(2)
    expect(text.toLowerCase()).toContain('humble')
  })
})

describe('player-only skin', () => {
  it('bakes the custom look into apex_player and leaves the factory skin alone', async () => {
    const root = await mkdtemp(join(tmpdir(), 'apex-skin-'))
    const factory = join(root, 'skins', 'red')
    await mkdir(factory, { recursive: true })
    await writeFile(join(factory, 'body.dds'), 'factory')
    await writeFile(join(root, 'skins', PLAYER_SKIN, '.keep').replace(PLAYER_SKIN, 'red'), '')
    await mkdir(join(root, 'skins', PLAYER_SKIN), { recursive: true })
    await writeFile(join(root, 'skins', PLAYER_SKIN, '.apex-custom.json'), JSON.stringify({ skin: PLAYER_SKIN, alloy: 'stock', tints: { exterior: '#112233' } }))
    const skin = await isolatePlayerSkin(root, 'red')
    expect(skin).toBe(PLAYER_SKIN)
    expect(await readFile(join(factory, 'body.dds'), 'utf8')).toBe('factory')
    expect(await readFile(join(root, 'skins', PLAYER_SKIN, 'ext_config.ini'), 'utf8')).toContain('apex_player')
    await restoreFactorySkins(root)
    expect(await readFile(join(factory, 'body.dds'), 'utf8')).toBe('factory')
  })
})
