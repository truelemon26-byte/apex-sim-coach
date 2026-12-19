import { describe, expect, it } from 'vitest'
import { CREW_CHIEF_GAMES, crewChiefBoostUpdates, crewChiefGame, nameMappings, patchCrewChiefConfig, usableName } from '../src/shared/crewchief'

const xml = `<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <userSettings>
    <CrewChiefV4.Properties.Settings>
      <setting name="last_game_definition" serializeAs="String">
        <value>RACE_ROOM</value>
      </setting>
    </CrewChiefV4.Properties.Settings>
  </userSettings>
</configuration>`

describe('Crew Chief calibration', () => {
  it('knows the game ids Crew Chief accepts', () => {
    expect(crewChiefGame('ASSETTO_64BIT')?.name).toBe('Assetto Corsa')
    expect(crewChiefGame('nope')).toBeUndefined()
    expect(CREW_CHIEF_GAMES.every((g) => /^[A-Z0-9_]+$/.test(g.id))).toBe(true)
  })
  it('rewrites the selected game and adds an install path', () => {
    const next = patchCrewChiefConfig(xml, { last_game_definition: 'ASSETTO_64BIT', acs_install_path: 'C:\\Games\\assettocorsa' })
    expect(next).toMatch(/<value>ASSETTO_64BIT<\/value>/)
    expect(next).not.toMatch(/RACE_ROOM/)
    expect(next).toMatch(/name="acs_install_path"[\s\S]*<value>C:\\Games\\assettocorsa<\/value>/)
  })
  it('leaves a file that is not a Crew Chief config alone', () => {
    expect(patchCrewChiefConfig('not xml', { last_game_definition: 'ACC' })).toBe('not xml')
  })
  it('boosts Crew Chief past the normal volume ceiling', () => {
    expect(crewChiefBoostUpdates(1)).toEqual({ messages_volume: '1', tts_volume_boost: '2', spotter_volume_boost: '1' })
    expect(crewChiefBoostUpdates(2)).toEqual({ messages_volume: '1', tts_volume_boost: '4', spotter_volume_boost: '2' })
    expect(crewChiefBoostUpdates(9).tts_volume_boost).toBe('4')
    const next = patchCrewChiefConfig(xml, crewChiefBoostUpdates(1.5))
    expect(next).toMatch(/name="messages_volume"[\s\S]*<value>1<\/value>/)
    expect(next).toMatch(/name="tts_volume_boost"[\s\S]*<value>3<\/value>/)
  })
  it('maps a season grid to the last names Crew Chief speaks', () => {
    expect(usableName('Tommy Vance')).toBe('Vance')
    expect(nameMappings(['Tommy Vance', 'Priya Halden', 'Liam'])).toEqual([
      'Tommy Vance:Vance', 'Vance:Vance', 'Priya Halden:Halden', 'Halden:Halden', 'Liam:Liam'
    ])
  })
})
