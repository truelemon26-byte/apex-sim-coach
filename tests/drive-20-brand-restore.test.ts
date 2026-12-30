import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { SPONSORS, TEAMS } from '../src/shared/career/catalog'
import { BRANCH_OFFERS } from '../src/shared/career/branches'
import { migrateCareer } from '../src/shared/career/engine'
import { SPONSOR_ID_MAP, TEAM_ID_MAP } from '../src/shared/career/brandRestore'
import { TEAM_NAMES } from '../src/shared/career/gridSize'

const FICTIONAL = ['Brakeline', 'Kerbside', 'Gridlock', 'Dust Devil', 'Pitstop', 'Redline Motorsport', 'Kestrel', 'Halcyon', 'Vortex GT', 'Gravelworks', 'Northern Lights', 'Apex Works', 'Bramley']

describe('drive-20 real teams and sponsors', () => {
  it('restores the drive-14 real catalogue', () => {
    expect(SPONSORS.map((s) => s.name)).toEqual(expect.arrayContaining(['Halfords', 'Brembo', 'Pirelli', 'Shell', 'Red Bull', 'Michelin', 'Rolex']))
    expect(TEAMS.map((t) => t.name)).toEqual(expect.arrayContaining(['Team WRT', 'Manthey Racing', 'PREMA Racing', 'ART Grand Prix', 'Scuderia Ferrari', 'Mercedes-AMG Petronas', 'M-Sport', 'Team Dynamics']))
    expect(BRANCH_OFFERS.map((o) => o.teamName)).toEqual(expect.arrayContaining(['PREMA Racing', 'ART Grand Prix', 'Mercedes-AMG Petronas', 'Team Dynamics', 'Manthey Racing', 'AF Corse']))
  })

  it('maps old fictional save ids onto the restored ids', () => {
    expect(SPONSOR_ID_MAP.brakeline).toBe('rw-brembo')
    expect(TEAM_ID_MAP.kestrel).toBe('rw-prema')
    const st = migrateCareer({ version: 2, sponsors: [{ id: 'brakeline', since: '2027-01-01', met: [] }], team: { id: 'kestrel', since: '2027-01-01' } })
    expect(st.sponsors[0]?.id).toBe('rw-brembo')
    expect(st.team?.id).toBe('rw-prema')
  })

  it('leaves no fictional team or sponsor names on the career screens', () => {
    const ui = ['src/shared/career/catalog.ts', 'src/shared/career/branches.ts', 'src/shared/career/socialFeed.ts', 'src/renderer/src/pages/career/Team.tsx', 'src/shared/career/gridSize.ts']
      .map((f) => readFileSync(f, 'utf8')).join('\n')
    for (const name of FICTIONAL) expect(ui, name).not.toContain(name)
    for (const name of TEAM_NAMES) expect(TEAMS.some((t) => t.name === name) || ['Hitech', 'MP Motorsport', 'Trident', 'Iron Lynx', 'Akkodis ASP', 'Garage 59'].includes(name)).toBe(true)
  })
})
