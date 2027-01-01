import { describe, expect, it } from 'vitest'
import {
  REAL_GRIDS,
  STOCK_TRACKS,
  allCareerCars,
  buildGrid,
  buildInbox,
  buildRaceIni,
  buyCar,
  buyGarage,
  careerCarById,
  emptyCareer,
  startCareer,
  ensureRoster,
  governingBody,
  newSeason,
  parseIni,
  parseRaceOut,
  realDriverCarMap,
  realGridForSeries,
  resolveEmailBrand,
  rosterFor,
  sanitizeIniValue,
  type InstalledAcCar,
  type LaunchSpec,
} from '../src/shared/career'
import { FORMULA_TEAMS, formulaTeamById } from '../src/shared/career/formulaTeams'
import { judgeRace, parseStewardLog } from '../src/shared/career/stewards'

const TEST_TRACKS = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'gp' && (t.lengthM ?? 0) >= 3800)

describe('Real-world 2026 grids, strict driver-car matching, governing bodies, circuits & email branding', () => {
  it('provides verified 2026 driver/team/car entries for all 12 real-world disciplines and keeps fictional clubs fictional', () => {
    const realSeries = ['f1', 'f2', 'f3', 'formula', 'endurance', 'lmp2', 'lmp3', 'gt3', 'gt4', 'touring', 'rally', 'kart'] as const
    for (const s of realSeries) {
      const roster = realGridForSeries(s)
      expect(roster, s).not.toBeNull()
      expect(roster!.season).toBe(2026)
      expect(roster!.entries.length, s).toBeGreaterThanOrEqual(16)
      const seen = new Set<string>()
      for (const entry of roster!.entries) {
        expect(entry.driver.trim().length, `${s} driver`).toBeGreaterThan(2)
        expect(entry.team.trim().length, `${s} team`).toBeGreaterThan(1)
        expect(entry.carName.trim().length, `${s} car`).toBeGreaterThan(2)
        // Strict rule: non-exact matches must leave carIds empty so no driver gets a wrong car
        if (!entry.exactCarMatch) expect(entry.carIds).toEqual([])
        else expect(entry.carIds.length).toBeGreaterThan(0)
        expect(seen.has(entry.driver), `duplicate driver ${entry.driver} in ${s}`).toBe(false)
        seen.add(entry.driver)
      }
    }
    // 2026 F1 has 11 teams / 22 drivers including Audi & Cadillac
    expect(REAL_GRIDS.f1!.entries.length).toBe(22)
    expect(REAL_GRIDS.f1!.entries.some((e) => e.team === 'Audi Revolut F1 Team' && e.driver === 'Nico Hülkenberg')).toBe(true)
    expect(REAL_GRIDS.f1!.entries.some((e) => e.team === 'Cadillac Formula 1 Team' && e.driver === 'Sergio Pérez')).toBe(true)
    // Fictional / clubman series stay fictional
    expect(realGridForSeries('hothatch')).toBeNull()
    expect(realGridForSeries('transit')).toBeNull()
    expect(realGridForSeries('club-porsche')).toBeNull()
  })

  it('populates FORMULA_TEAMS with complete 2026 F3, F2 and F1 rosters (zero empty teams) and preserves legacy save compatibility', () => {
    for (const team of FORMULA_TEAMS) {
      expect(team.drivers.length, `${team.series}:${team.id}`).toBeGreaterThanOrEqual(2)
    }
    expect(formulaTeamById('f2-aix')?.name).toBe('AIX Racing')
    expect(formulaTeamById('f2-ln4')?.id).toBe('f2-aix') // legacy save alias
    expect(formulaTeamById('f2-invicta')?.drivers).toEqual(['Rafael Câmara', 'Joshua Dürksen'])
    expect(formulaTeamById('f1-haas')?.drivers).toEqual(['Oliver Bearman', 'Esteban Ocon'])
    expect(formulaTeamById('f1-redbull')?.drivers).toEqual(['Max Verstappen', 'Isack Hadjar'])
    expect(formulaTeamById('f1-audi')?.drivers).toEqual(['Nico Hülkenberg', 'Gabriel Bortoleto'])
    expect(formulaTeamById('f1-cadillac')?.drivers).toEqual(['Sergio Pérez', 'Valtteri Bottas'])
  })

  it('uses official governing bodies for every real series including LMP3, LMP2, Endurance, GT3/GT4, BTCC and WRC', () => {
    expect(governingBody('f1')).toMatchObject({ body: 'Fédération Internationale de l’Automobile', logo: 'fia', seriesLogo: 'f1' })
    expect(governingBody('endurance')).toMatchObject({ body: 'Automobile Club de l’Ouest · FIA WEC', logo: 'aco', seriesLogo: 'wec' })
    expect(governingBody('lmp2')).toMatchObject({ body: 'Automobile Club de l’Ouest · ELMS', logo: 'aco', seriesLogo: 'elms' })
    expect(governingBody('lmp3')).toMatchObject({ body: 'Automobile Club de l’Ouest · ELMS', logo: 'aco', seriesLogo: 'elms' })
    expect(governingBody('gt3')).toMatchObject({ body: 'SRO Motorsports Group', logo: 'sro' })
    expect(governingBody('touring')).toMatchObject({ body: 'TOCA · British Touring Car Championship', logo: 'btcc' })
    expect(governingBody('rally')).toMatchObject({ logo: 'fia', seriesLogo: 'wrc' })
    expect(governingBody('hothatch')).toMatchObject({ body: 'Motorsport UK', logo: 'motorsport-uk' })
  })

  it('uses official circuit names in STOCK_TRACKS', () => {
    const names = new Set(STOCK_TRACKS.map((t) => t.officialName ?? t.name))
    expect(names.has('Autodromo Nazionale Monza')).toBe(true)
    expect(names.has('Circuit de Spa-Francorchamps')).toBe(true)
    expect(names.has('WeatherTech Raceway Laguna Seca')).toBe(true)
    expect(names.has('Circuit Zandvoort')).toBe(true)
    expect(names.has('Silverstone Circuit (GP)')).toBe(true)
    expect(names.has('Brands Hatch Circuit (GP)')).toBe(true)
  })

  it('wires real 2026 drivers & teams into newSeason, maps ONLY exact 2026 cars into driverCars, and keeps stable ids', () => {
    let st = startCareer(emptyCareer(), '2027-01-01T00:00:00Z')
    st = { ...st, credits: 5_000_000, licences: ['club', 'national', 'international'], inbox: { ...st.inbox!, read: [], starred: [], archived: [], replies: {}, offers: { 'branch:hothatch-touring': { status: 'accepted', at: '2027-01-01' }, 'branch:touring-gt4': { status: 'accepted', at: '2027-01-01' }, 'branch:gt4-gt3': { status: 'accepted', at: '2027-01-01' } } } }
    st = buyGarage(st, 'unit')
    const gt3Car = careerCarById('rec-gt3-bmw-m4-gt3-evo') ?? allCareerCars().find((c) => c.series === 'gt3')!
    st = buyCar(st, gt3Car)
    const uid = st.cars[0].uid
    st = newSeason(st, {
      series: 'gt3',
      car: gt3Car,
      carUid: uid,
      tier: 1,
      tracks: TEST_TRACKS,
      fallback: false,
      level: 'semipro',
      startDate: '2027-01-05T10:00:00Z',
    })
    const season = st.seasons[0]
    const realGt3Drivers = new Set(REAL_GRIDS.gt3!.entries.map((e) => e.driver))
    expect(season.rivals.length).toBeGreaterThan(0)
    for (let i = 0; i < season.rivals.length; i++) {
      expect(season.rivals[i].id).toBe(`rv${i}`)
      expect(realGt3Drivers.has(season.rivals[i].name), season.rivals[i].name).toBe(true)
    }
    expect(season.teams?.some((t: { name: string }) => t.name === 'Team WRT')).toBe(true)

    // Strict car matching: exact 2026 GT3 cars get mapped; non-exact cars (296 GT3 Evo) stay unset
    const cars = allCareerCars()
    const links = {
      'rec-gt3-bmw-m4-gt3-evo': { sim: 'ac' as const, carId: 'bmw_m4_gt3_evo', name: 'BMW M4 GT3 EVO' },
      'rec-gt3-mercedes-amg-gt3-evo': { sim: 'ac' as const, carId: 'merc_amg_gt3_evo', name: 'Mercedes-AMG GT3 EVO' },
      'rec-gt3-ferrari-296-gt3': { sim: 'ac' as const, carId: 'ferrari_296_gt3', name: 'Ferrari 296 GT3' },
    }
    const pool = ['bmw_m4_gt3_evo', 'merc_amg_gt3_evo', 'ferrari_296_gt3']
    const driverCars = realDriverCarMap('gt3', ['Kelvin van der Linde', 'Daniel Juncadella', 'Alessio Rovera'], pool, cars, links)
    expect(driverCars['Kelvin van der Linde']).toBe('bmw_m4_gt3_evo')
    expect(driverCars['Daniel Juncadella']).toBe('merc_amg_gt3_evo')
    expect(driverCars['Alessio Rovera']).toBeUndefined() // 2026 Ferrari 296 GT3 Evo is not in catalogue -> unset

    // Strict F1 2026 check: Audi R26 & Cadillac MAC-26 map; 2026 W17 stays unset (never paired with 2025 W16)
    const f1Links = {
      'f1-audi-r26': { sim: 'ac' as const, carId: 'audi_r26', name: 'Audi R26' },
      'f1-cadillac-mac26': { sim: 'ac' as const, carId: 'cadillac_mac26', name: 'Cadillac MAC-26' },
      'f1-mercedes-w16': { sim: 'ac' as const, carId: 'merc_w16', name: 'Mercedes W16' },
    }
    const f1Pool = ['audi_r26', 'cadillac_mac26', 'merc_w16']
    const f1DriverCars = realDriverCarMap('f1', ['Nico Hülkenberg', 'Sergio Pérez', 'Kimi Antonelli'], f1Pool, cars, f1Links)
    expect(f1DriverCars['Nico Hülkenberg']).toBe('audi_r26')
    expect(f1DriverCars['Sergio Pérez']).toBe('cadillac_mac26')
    expect(f1DriverCars['Kimi Antonelli']).toBeUndefined()

    const installed: InstalledAcCar[] = pool.map((id) => ({ id, skins: ['00_default', '01_alt'], cls: 'gt3' }))
    const stRoster = ensureRoster(st, 'gt3', ['Kelvin van der Linde', 'Daniel Juncadella', 'Alessio Rovera'], '2027-01-05')
    const rivals = rosterFor(stRoster, 'gt3').filter((r) => ['Kelvin van der Linde', 'Daniel Juncadella', 'Alessio Rovera'].includes(r.name))
    const plan = buildGrid({
      series: 'gt3',
      playerModel: 'bmw_m4_gt3_evo',
      pool,
      installed,
      rivals,
      size: 3,
      suggested: 92,
      eventId: 'gt3-test',
      driverCars,
    })
    const byName = Object.fromEntries(plan.entries.map((e) => [e.driverName, e]))
    expect(byName['Kelvin van der Linde'].model).toBe('bmw_m4_gt3_evo')
    expect(byName['Daniel Juncadella'].model).toBe('merc_amg_gt3_evo')
    for (const entry of plan.entries) {
      expect(entry.aiLevel).toBeGreaterThanOrEqual(75)
      expect(entry.aiLevel).toBeLessThanOrEqual(100)
      expect(entry.aiAggression).toBeGreaterThanOrEqual(0)
      expect(entry.aiAggression).toBeLessThanOrEqual(100)
    }
  })

  it('handles accented, apostrophe, and hyphenated real 2026 driver names safely across race.ini, race_out.json, and stewarding', () => {
    const trickyNames = [
      'Nico Hülkenberg',
      'Théophile Naël',
      'Árón Taylor-Smith',
      'Noah Strømsted',
      'Mārtiņš Sesks',
      "Stefano d'Aste",
      'Rafael Câmara',
    ]
    expect(sanitizeIniValue('Nico Hülkenberg')).toBe('Nico Hülkenberg')
    expect(sanitizeIniValue("Stefano d'Aste")).toBe("Stefano d'Aste")
    expect(sanitizeIniValue('Árón Taylor-Smith')).toBe('Árón Taylor-Smith')
    expect(sanitizeIniValue('Bad;Name\n[HACK]=1#comment')).toBe('Bad Name HACK 1 comment')

    const spec: LaunchSpec = {
      tag: { kind: 'weekend', id: 's1r1', label: 'Monza Race' },
      session: 'race',
      car: { model: 'bmw_m4_gt3_evo', skin: '00_default' },
      track: { folder: 'monza', layout: null },
      driverName: 'Smokey Skunk',
      aiLevel: 92,
      laps: 5,
      fixedSetup: false,
      penalties: true,
      jumpStartPenalty: 0,
      ambientC: 22,
      roadC: 30,
      weather: '3_clear',
      timeMin: 840,
      grid: trickyNames.map((driverName, i) => ({
        model: 'bmw_m4_gt3_evo',
        skin: '00_default',
        driverName,
        aiLevel: 90 + (i % 5),
        aiAggression: 55,
        rivalId: `rv${i}`,
        band: 'mid' as const,
        duplicate: false,
      })),
    }

    const ini = buildRaceIni(spec)
    const parsedIni = parseIni(ini)
    expect(parsedIni.CAR_0.DRIVER_NAME).toBe('Smokey Skunk')
    trickyNames.forEach((name, i) => {
      expect(parsedIni[`CAR_${i + 1}`].DRIVER_NAME).toBe(name)
    })

    const raceOut = {
      track: 'monza',
      players: [
        { name: 'Smokey Skunk', car: 'bmw_m4_gt3_evo', skin: '00_default' },
        ...trickyNames.map((name) => ({ name, car: 'bmw_m4_gt3_evo', skin: '00_default' })),
      ],
      number_of_sessions: 1,
      sessions: [
        {
          name: 'Race',
          type: 3,
          lapsCount: 5,
          raceResult: [2, 0, 1, 3, 4, 5, 6, 7],
          laps: [
            { lap: 0, car: 0, cuts: 0, time: 108200 },
            { lap: 1, car: 0, cuts: 0, time: 107500 },
            { lap: 0, car: 2, cuts: 0, time: 107100 },
          ],
        },
      ],
    }
    const result = parseRaceOut(raceOut, { car: 'bmw_m4_gt3_evo', track: 'monza' })
    expect(result.ok).toBe(true)
    expect(result.position).toBe(2)
    expect(result.order[0].name).toBe('Théophile Naël')
    expect(result.order[1].name).toBe('Smokey Skunk')
    expect(result.bestSec).toBe(107.5)

    // Stewarding contact detection & points deduction works by car index regardless of accented driver names
    const log = [
      JSON.stringify({ t: 42.5, lap: 2, car: 0, other: 2, speedKmh: 165, otherSpeedKmh: 120, closingKmh: 45, offTrack: true, otherOffTrack: false }),
    ].join('\n')
    const contacts = parseStewardLog(log)
    expect(contacts.length).toBe(1)
    const offences = judgeRace(contacts, [])
    expect(Array.isArray(offences)).toBe(true)
    expect(offences.some((o) => o.offender === 0 && o.victim === 2)).toBe(true)
  })

  it('attaches real-world brand metadata (logo, org, display address, colour) to inbox emails without breaking actions', () => {
    let st = emptyCareer()
    st = { ...st, credits: 500_000, licences: ['club', 'national'], reputation: 12 }
    const mail = buildInbox(st)
    for (const m of mail) {
      expect(m.brand).toBeDefined()
      expect(m.brand!.org.length).toBeGreaterThan(0)
      expect(m.brand!.address).toMatch(/@.+\..+/)
      expect(m.brand!.colour).toMatch(/^#/)
    }
    const afBrand = resolveEmailBrand({
      id: 'offer:branch:lmp2-endurance',
      category: 'offer',
      filters: ['offers'],
      at: '2027-01-01T12:00:00Z',
      from: { name: 'AF Corse', role: 'Hypercar Programme Director' },
      subject: 'Endurance Hypercar Works Offer',
      preview: 'Seat offer',
      sections: [],
      actions: [],
      priority: 'high',
    }, st)
    expect(afBrand.logo).toBe('afcorse')
    expect(afBrand.address).toBe('contracts@afcorse.it')

    const audiBrand = resolveEmailBrand({
      id: 'offer:team:f1-audi',
      category: 'offer',
      filters: ['offers'],
      at: '2027-01-01T12:00:00Z',
      from: { name: 'Audi Revolut F1 Team', role: 'Team Principal' },
      subject: 'F1 Seat Offer',
      preview: 'Seat offer',
      sections: [],
      actions: [],
      priority: 'high',
    }, st)
    expect(audiBrand.logo).toBe('audi')
    expect(audiBrand.address).toBe('contracts@audif1.com')
  })
})
