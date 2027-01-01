import { describe, expect, it } from 'vitest'
import {
  allCareerCars,
  carsForBrand,
  classPool,
  DEALER_BRANDS,
  emptyCareer,
  ensureRoster,
  specForRound,
  startCareer,
  type InstalledAcCar,
  type Season,
} from '../src/shared/career'
import {
  F1_2026_SPMOD_FOLDERS,
  F1_2026_SPMOD_TEAM_FOLDERS,
  FORMULA_TEAMS,
  formulaTeamById,
  formulaTeamsFor,
} from '../src/shared/career/formulaTeams'
import { resolveFormulaTeamCars, resolveTeamCar } from '../src/shared/career/formulaTeamCars'
import { MOD_DOWNLOADS } from '../src/shared/career/modDownloadFolders'

const EXPECTED_TEAMS: Record<string, { folder: string; carName: string; skins: string[] }> = {
  'f1-mercedes': { folder: 'f1_2026_w17', carName: 'Mercedes-AMG F1 W17', skins: ['Antonelli', 'Russell'] },
  'f1-mclaren': { folder: 'f1_2026_mcl40', carName: 'McLaren MCL40', skins: ['Norris', 'Piastri'] },
  'f1-redbull': { folder: 'f1_2026_rb22', carName: 'Red Bull RB22', skins: ['Verstappen', 'Hadjar'] },
  'f1-ferrari': { folder: 'f1_2026_sf26b', carName: 'Ferrari SF-26', skins: ['Leclerc', 'Hamilton'] },
  'f1-racingbulls': { folder: 'f1_2026_vcarb03', carName: 'Racing Bulls VCARB 03', skins: ['Lawson', 'Lindblad'] },
  'f1-williams': { folder: 'f1_2026_fw48', carName: 'Williams FW48', skins: ['Albon', 'Sainz'] },
  'f1-astonmartin': { folder: 'f1_2026_amr26b', carName: 'Aston Martin AMR26', skins: ['Alonso', 'Stroll'] },
  'f1-alpine': { folder: 'f1_2026_a526B', carName: 'Alpine A526', skins: ['Gasly', 'Colapinto'] },
  'f1-haas': { folder: 'f1_2026_vf26', carName: 'Haas VF-26', skins: ['Bearman', 'Ocon'] },
  'f1-audi': { folder: 'f1_2026_r26', carName: 'Audi R26', skins: ['Hulkenberg', 'Bortoleto'] },
  'f1-cadillac': { folder: 'f1_2026_mac26', carName: 'Cadillac MAC-26', skins: ['Perez', 'Bottas'] },
}

const INSTALLED_SPMOD: InstalledAcCar[] = Object.entries(EXPECTED_TEAMS).map(([, v]) => ({
  id: v.folder,
  name: `F1 2026 ${v.carName}`,
  skins: v.skins,
  cls: 'formula',
}))

describe('SP Mod F1 2026 career cars', () => {
  it('maps all 11 F1 teams to their exact SP Mod 2026 folders with real car names and SP Mod author credit', () => {
    const f1Teams = formulaTeamsFor('f1')
    expect(f1Teams).toHaveLength(11)
    expect(Object.keys(F1_2026_SPMOD_TEAM_FOLDERS).sort()).toEqual(Object.keys(EXPECTED_TEAMS).sort())

    const resolved = resolveFormulaTeamCars(INSTALLED_SPMOD, 'f1')
    expect(resolved).toHaveLength(11)
    for (const r of resolved) {
      const exp = EXPECTED_TEAMS[r.teamId]
      expect(exp, r.teamId).toBeTruthy()
      expect(r.installed, r.teamId).toBe(true)
      expect(r.model, r.teamId).toBe(exp.folder)
      expect(r.name, r.teamId).toBe(exp.carName)
      expect(r.author, r.teamId).toBe('SP Mod')
      expect(r.note, r.teamId).toContain('SP Mod')
      expect(exp.skins, r.teamId).toContain(r.skin)
    }
  })

  it('prefers the reworked Ferrari SF-26b folder over the original SF-26 folder and falls back to older F1 cars when SP Mod folders are missing', () => {
    const ferrari = formulaTeamById('f1-ferrari')
    const both = resolveTeamCar(ferrari, [
      { id: 'f1_2026_sf26', name: 'F1 2026 Ferrari SF-26', skins: ['Leclerc'] },
      { id: 'f1_2026_sf26b', name: 'F1 2026 Ferrari SF-26b', skins: ['Leclerc', 'Hamilton'] },
    ])
    expect(both.model).toBe('f1_2026_sf26b')
    expect(both.author).toBe('SP Mod')

    const legacyFerrari = resolveTeamCar(ferrari, [
      { id: 'ferrari_sf25', name: 'Ferrari SF-25', skins: ['Leclerc'] },
    ])
    expect(legacyFerrari.installed).toBe(true)
    expect(legacyFerrari.model).toBe('ferrari_sf25')

    const legacyMcLaren = resolveTeamCar(formulaTeamById('f1-mclaren'), [
      { id: 'mclaren_mcl39', name: 'McLaren MCL39', skins: ['mclaren'] },
    ])
    expect(legacyMcLaren.installed).toBe(true)
    expect(legacyMcLaren.model).toBe('mclaren_mcl39')
  })

  it('includes all 11 installed SP Mod F1 2026 cars in the F1 class pool and assigns each AI rival their team car on launch', () => {
    const catalog = allCareerCars([])
    const pool = classPool('f1', catalog, {}, INSTALLED_SPMOD)
    for (const v of Object.values(EXPECTED_TEAMS)) {
      expect(pool).toContain(v.folder.toLowerCase())
    }

    let st = startCareer(emptyCareer(), 'Test Driver')
    const rivals: Season['rivals'] = []
    for (const team of FORMULA_TEAMS.filter((t: { series: string }) => t.series === 'f1')) {
      for (const d of team.drivers) {
        if (team.id === 'f1-ferrari' && d === 'Charles Leclerc') continue // player takes this seat
        rivals.push({ id: `riv-${rivals.length}`, name: d, pace: 90, cons: 85, colour: team.colour, points: 0, teamId: team.id })
      }
    }
    st = ensureRoster(st, 'f1', rivals.map((r) => r.name), '2027-01-01')
    const season: Season = {
      id: 'season-f1-2026',
      number: 1,
      done: false,
      series: 'f1',
      region: 'international',
      tier: 4,
      carUid: 'loan:f1:f1-ferrari',
      startDate: '2027-03-01',
      points: 0,
      rivals,
      teams: FORMULA_TEAMS.filter((t: { series: string }) => t.series === 'f1').map((t: { id: string; name: string; colour: string }) => ({ id: t.id, name: t.name, colour: t.colour })),
      playerTeam: 'f1-ferrari',
      rounds: [{
        id: 'r1',
        index: 1,
        track: { key: 'ac:monza', origin: 'stock', name: 'Monza', sim: 'ac', folder: 'monza', pitboxes: 24, type: 'gp' },
        date: '2027-03-08', fallback: false, status: 'upcoming',
      }],
    }
    const { spec } = specForRound(st, season, season.rounds[0], 'race', {
      driverName: 'Test Driver',
      installed: INSTALLED_SPMOD.map((c) => ({ ...c, id: c.id.toLowerCase() })),
      weathers: ['3_clear'],
      pool,
      model: 'f1_2026_sf26b',
      skin: 'Leclerc',
    })

    expect(spec.car.model).toBe('f1_2026_sf26b')
    const byDriver = Object.fromEntries(spec.grid.map((e) => [e.driverName, e.model]))
    expect(byDriver['Lewis Hamilton']).toBe('f1_2026_sf26b')
    expect(byDriver['Lando Norris']).toBe('f1_2026_mcl40')
    expect(byDriver['Max Verstappen']).toBe('f1_2026_rb22')
    expect(byDriver['George Russell']).toBe('f1_2026_w17')
    expect(byDriver['Nico Hülkenberg']).toBe('f1_2026_r26')
    expect(byDriver['Sergio Pérez']).toBe('f1_2026_mac26')
    expect(byDriver['Fernando Alonso']).toBe('f1_2026_amr26b')
    expect(byDriver['Pierre Gasly']).toBe('f1_2026_a526b')
    expect(byDriver['Liam Lawson']).toBe('f1_2026_vcarb03')
    expect(byDriver['Oliver Bearman']).toBe('f1_2026_vf26')
    expect(byDriver['Alexander Albon']).toBe('f1_2026_fw48')
  })

  it('excludes every SP Mod F1 2026 folder and career-only F1 2026 id from all dealership listings', () => {
    // Also test that even if a user modList points at an SP Mod F1 2026 folder, it stays hidden from the dealership.
    const catalog = allCareerCars([
      { series: 'f1', tier: 3, carName: 'Ferrari SF-26 SP Mod', acFolderGuess: 'f1_2026_sf26b' },
      { series: 'f1', tier: 3, carName: 'McLaren MCL40 SP Mod', acFolderGuess: 'f1_2026_mcl40' },
    ])
    const shop = catalog.filter((c) => !c.dealerHidden)
    const forbiddenIds = new Set(['f1-audi-r26', 'f1-cadillac-mac26'])

    for (const car of shop) {
      expect(forbiddenIds.has(car.id), `dealership must not list ${car.id}`).toBe(false)
      expect(F1_2026_SPMOD_FOLDERS.has((car.acFolderGuess ?? '').toLowerCase()), car.id).toBe(false)
      for (const m of car.sims) {
        if (m.sim !== 'ac') continue
        for (const id of [...m.ids, ...Object.values(m.variants ?? {})]) {
          expect(F1_2026_SPMOD_FOLDERS.has((id ?? '').toLowerCase()), `${car.id} -> ${id}`).toBe(false)
        }
      }
      const dlFolder = MOD_DOWNLOADS[car.id]?.folder?.toLowerCase()
      if (dlFolder) {
        expect(F1_2026_SPMOD_FOLDERS.has(dlFolder), `MOD_DOWNLOADS[${car.id}] -> ${dlFolder}`).toBe(false)
      }
    }

    for (const b of DEALER_BRANDS) {
      const brandCars = carsForBrand(shop, b.brand)
      for (const car of brandCars) {
        expect(forbiddenIds.has(car.id), `${b.brand} brand page must not list ${car.id}`).toBe(false)
      }
    }
  })
})
