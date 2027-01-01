// Verified 2026 real-world driver, team, and car grids per career series.
// Sources & car-catalogue match notes are recorded in tools/real-grid-sources.json.
// Strict car-matching rule: carIds is populated ONLY when the exact car model raced by that
// team in 2026 exists in the AC catalogue. Otherwise carIds is empty (driverCars unset),
// so no driver is ever paired with a wrong car or a car from another season/team.
// Fictional/clubman series (hothatch, vwclub, supercar, hypercar, transit, offroad, pickup, suv, club-*)
// intentionally have no entry here and retain their fictional pools.
import type { CareerCar, SeriesId } from './catalog'
import type { CarLink } from './mapping'

export interface RealGridEntry {
  driver: string
  team: string
  teamId: string
  teamColour: string
  carName: string
  /** Matching CareerCar ids ONLY when the exact 2026 car exists in the AC catalogue; empty otherwise. */
  carIds: readonly string[]
  /** True iff the exact 2026 car model is in the AC catalogue. */
  exactCarMatch: boolean
  season: 2026
}

export interface RealSeriesRoster {
  series: SeriesId
  championship: string
  season: 2026
  governingBody: string
  entries: readonly RealGridEntry[]
}

const exact = (
  driver: string,
  team: string,
  teamId: string,
  teamColour: string,
  carName: string,
  carIds: readonly string[]
): RealGridEntry => ({ driver, team, teamId, teamColour, carName, carIds, exactCarMatch: true, season: 2026 })

const poolOnly = (
  driver: string,
  team: string,
  teamId: string,
  teamColour: string,
  carName: string
): RealGridEntry => ({ driver, team, teamId, teamColour, carName, carIds: [], exactCarMatch: false, season: 2026 })

export const REAL_GRIDS: Partial<Record<SeriesId, RealSeriesRoster>> = {
  // ── 2026 FIA Formula One World Championship (11 teams, 22 drivers — Audi replaces Sauber, Cadillac joins)
  f1: {
    series: 'f1',
    championship: '2026 FIA Formula One World Championship',
    season: 2026,
    governingBody: 'FIA',
    entries: [
      poolOnly('Kimi Antonelli', 'Mercedes-AMG Petronas F1 Team', 'f1-mercedes', '#27f4d2', 'Mercedes-AMG F1 W17'),
      poolOnly('George Russell', 'Mercedes-AMG Petronas F1 Team', 'f1-mercedes', '#27f4d2', 'Mercedes-AMG F1 W17'),
      poolOnly('Lando Norris', 'McLaren Mastercard F1 Team', 'f1-mclaren', '#ff8000', 'McLaren MCL40'),
      poolOnly('Oscar Piastri', 'McLaren Mastercard F1 Team', 'f1-mclaren', '#ff8000', 'McLaren MCL40'),
      poolOnly('Charles Leclerc', 'Scuderia Ferrari HP', 'f1-ferrari', '#e8002d', 'Ferrari SF-26'),
      poolOnly('Lewis Hamilton', 'Scuderia Ferrari HP', 'f1-ferrari', '#e8002d', 'Ferrari SF-26'),
      poolOnly('Max Verstappen', 'Oracle Red Bull Racing', 'f1-redbull', '#3671c6', 'Red Bull RB22'),
      poolOnly('Isack Hadjar', 'Oracle Red Bull Racing', 'f1-redbull', '#3671c6', 'Red Bull RB22'),
      poolOnly('Alexander Albon', 'Atlassian Williams F1 Team', 'f1-williams', '#64c4ff', 'Williams FW48'),
      poolOnly('Carlos Sainz Jr.', 'Atlassian Williams F1 Team', 'f1-williams', '#64c4ff', 'Williams FW48'),
      poolOnly('Fernando Alonso', 'Aston Martin Aramco F1 Team', 'f1-astonmartin', '#229971', 'Aston Martin AMR26'),
      poolOnly('Lance Stroll', 'Aston Martin Aramco F1 Team', 'f1-astonmartin', '#229971', 'Aston Martin AMR26'),
      poolOnly('Pierre Gasly', 'BWT Alpine F1 Team', 'f1-alpine', '#ff87bc', 'Alpine A526'),
      poolOnly('Franco Colapinto', 'BWT Alpine F1 Team', 'f1-alpine', '#ff87bc', 'Alpine A526'),
      poolOnly('Oliver Bearman', 'TGR Haas F1 Team', 'f1-haas', '#b6babd', 'Haas VF-26'),
      poolOnly('Esteban Ocon', 'TGR Haas F1 Team', 'f1-haas', '#b6babd', 'Haas VF-26'),
      poolOnly('Liam Lawson', 'Visa Cash App Racing Bulls F1 Team', 'f1-racingbulls', '#6692ff', 'Racing Bulls VCARB 03'),
      poolOnly('Arvid Lindblad', 'Visa Cash App Racing Bulls F1 Team', 'f1-racingbulls', '#6692ff', 'Racing Bulls VCARB 03'),
      exact('Nico Hülkenberg', 'Audi Revolut F1 Team', 'f1-audi', '#e11d48', 'Audi R26', ['f1-audi-r26']),
      exact('Gabriel Bortoleto', 'Audi Revolut F1 Team', 'f1-audi', '#e11d48', 'Audi R26', ['f1-audi-r26']),
      exact('Sergio Pérez', 'Cadillac Formula 1 Team', 'f1-cadillac', '#eab308', 'Cadillac MAC-26', ['f1-cadillac-mac26']),
      exact('Valtteri Bottas', 'Cadillac Formula 1 Team', 'f1-cadillac', '#eab308', 'Cadillac MAC-26', ['f1-cadillac-mac26']),
    ],
  },

  // ── 2026 FIA Formula 2 Championship (11 teams, 22 drivers — spec Dallara F2 2024 chassis)
  f2: {
    series: 'f2',
    championship: '2026 FIA Formula 2 Championship',
    season: 2026,
    governingBody: 'FIA',
    entries: [
      exact('Rafael Câmara', 'Invicta Racing', 'f2-invicta', '#facc15', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Joshua Dürksen', 'Invicta Racing', 'f2-invicta', '#facc15', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Ritomo Miyata', 'Hitech', 'f2-hitech', '#e2e8f0', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Colton Herta', 'Hitech', 'f2-hitech', '#e2e8f0', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Noel León', 'Campos Racing', 'f2-campos', '#f97316', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Nikola Tsolov', 'Campos Racing', 'f2-campos', '#f97316', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Dino Beganovic', 'DAMS Lucas Oil', 'f2-dams', '#38bdf8', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Roman Bilinski', 'DAMS Lucas Oil', 'f2-dams', '#38bdf8', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Gabriele Minì', 'MP Motorsport', 'f2-mp', '#f97316', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Oliver Goethe', 'MP Motorsport', 'f2-mp', '#f97316', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Sebastián Montoya', 'PREMA Racing', 'f2-prema', '#dc2626', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Mari Boya', 'PREMA Racing', 'f2-prema', '#dc2626', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Martinius Stenshorne', 'Rodin Motorsport', 'f2-rodin', '#10b981', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Alex Dunne', 'Rodin Motorsport', 'f2-rodin', '#10b981', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Kush Maini', 'ART Grand Prix', 'f2-art', '#cbd5e1', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Tasanapol Inthraphuvasak', 'ART Grand Prix', 'f2-art', '#cbd5e1', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Emerson Fittipaldi Jr.', 'AIX Racing', 'f2-aix', '#22c55e', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Cian Shields', 'AIX Racing', 'f2-aix', '#22c55e', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Nico Varrone', 'Van Amersfoort Racing', 'f2-var', '#ea580c', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Rafael Villagómez', 'Van Amersfoort Racing', 'f2-var', '#ea580c', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('Laurens van Hoepen', 'Trident', 'f2-trident', '#2563eb', 'Dallara F2 2024', ['f2-dallara-224']),
      exact('John Bennett', 'Trident', 'f2-trident', '#2563eb', 'Dallara F2 2024', ['f2-dallara-224']),
    ],
  },

  // ── 2026 FIA Formula 3 Championship (10 teams, 20 primary entries — spec Dallara F3 2025 not in catalogue)
  f3: {
    series: 'f3',
    championship: '2026 FIA Formula 3 Championship',
    season: 2026,
    governingBody: 'FIA',
    entries: [
      poolOnly('Théophile Naël', 'Campos Racing', 'f3-campos', '#f97316', 'Dallara F3 2025'),
      poolOnly('Ugo Ugochukwu', 'Campos Racing', 'f3-campos', '#f97316', 'Dallara F3 2025'),
      poolOnly('Freddie Slater', 'Trident', 'f3-trident', '#2563eb', 'Dallara F3 2025'),
      poolOnly('Noah Strømsted', 'Trident', 'f3-trident', '#2563eb', 'Dallara F3 2025'),
      poolOnly('Tuukka Taponen', 'MP Motorsport', 'f3-mp', '#f97316', 'Dallara F3 2025'),
      poolOnly('Mattia Colnaghi', 'MP Motorsport', 'f3-mp', '#f97316', 'Dallara F3 2025'),
      poolOnly('Taito Kato', 'ART Grand Prix', 'f3-art', '#cbd5e1', 'Dallara F3 2025'),
      poolOnly('Maciej Gładysz', 'ART Grand Prix', 'f3-art', '#cbd5e1', 'Dallara F3 2025'),
      poolOnly('Hiyu Yamakoshi', 'Van Amersfoort Racing', 'f3-var', '#ea580c', 'Dallara F3 2025'),
      poolOnly('Enzo Deligny', 'Van Amersfoort Racing', 'f3-var', '#ea580c', 'Dallara F3 2025'),
      poolOnly('Pedro Clerot', 'Rodin Motorsport', 'f3-rodin', '#10b981', 'Dallara F3 2025'),
      poolOnly('Brando Badoer', 'Rodin Motorsport', 'f3-rodin', '#10b981', 'Dallara F3 2025'),
      poolOnly('James Wharton', 'PREMA Racing', 'f3-prema', '#dc2626', 'Dallara F3 2025'),
      poolOnly('José Garfias', 'PREMA Racing', 'f3-prema', '#dc2626', 'Dallara F3 2025'),
      poolOnly('Fionn McLaughlin', 'Hitech', 'f3-hitech', '#e2e8f0', 'Dallara F3 2025'),
      poolOnly('Jin Nakamura', 'Hitech', 'f3-hitech', '#e2e8f0', 'Dallara F3 2025'),
      poolOnly('Yevan David', 'AIX Racing', 'f3-aix', '#22c55e', 'Dallara F3 2025'),
      poolOnly('Fernando Barrichello', 'AIX Racing', 'f3-aix', '#22c55e', 'Dallara F3 2025'),
      poolOnly('Nicola Lacorte', 'DAMS Lucas Oil', 'f3-dams', '#38bdf8', 'Dallara F3 2025'),
      poolOnly('Nandhavud Bhirombhakdi', 'DAMS Lucas Oil', 'f3-dams', '#38bdf8', 'Dallara F3 2025'),
    ],
  },

  // ── 2026 Formula Regional European Championship (FRECA — 10 teams, 20 drivers)
  formula: {
    series: 'formula',
    championship: '2026 Formula Regional European Championship (FRECA)',
    season: 2026,
    governingBody: 'FIA',
    entries: [
      poolOnly('Kean Nakamura-Berta', 'PREMA Racing', 'fr-prema', '#dc2626', 'Tatuus FR-19'),
      poolOnly('Tomass Štolcermanis', 'PREMA Racing', 'fr-prema', '#dc2626', 'Tatuus FR-19'),
      poolOnly('Rashid Al Dhaheri', 'R-ace GP', 'fr-racegp', '#facc15', 'Tatuus FR-19'),
      poolOnly('Yuki Sano', 'R-ace GP', 'fr-racegp', '#facc15', 'Tatuus FR-19'),
      poolOnly('Alex Ninovic', 'Rodin Motorsport', 'fr-rodin', '#10b981', 'Tatuus FR-19'),
      poolOnly('Reza Seewooruthun', 'Rodin Motorsport', 'fr-rodin', '#10b981', 'Tatuus FR-19'),
      poolOnly('Sebastian Wheldon', 'MP Motorsport', 'fr-mp', '#f97316', 'Tatuus FR-19'),
      poolOnly('Zhenrui Chi', 'MP Motorsport', 'fr-mp', '#f97316', 'Tatuus FR-19'),
      poolOnly('Kabir Anurag', 'ART Grand Prix', 'fr-art', '#cbd5e1', 'Tatuus FR-19'),
      poolOnly('Alexandre Munoz', 'ART Grand Prix', 'fr-art', '#cbd5e1', 'Tatuus FR-19'),
      poolOnly('Maximilian Popov', 'Trident Motorsport', 'fr-trident', '#2563eb', 'Tatuus FR-19'),
      poolOnly('Andrija Kostić', 'Trident Motorsport', 'fr-trident', '#2563eb', 'Tatuus FR-19'),
      poolOnly('Dion Gowda', 'Van Amersfoort Racing', 'fr-var', '#ea580c', 'Tatuus FR-19'),
      poolOnly('Andrea Dupé', 'Van Amersfoort Racing', 'fr-var', '#ea580c', 'Tatuus FR-19'),
      poolOnly('Jan Przyrowski', 'RPM', 'fr-rpm', '#22c55e', 'Tatuus FR-19'),
      poolOnly('Miguel Costa', 'RPM', 'fr-rpm', '#22c55e', 'Tatuus FR-19'),
      poolOnly('Jules Roussel', 'CL Motorsport', 'fr-cl', '#a855f7', 'Tatuus FR-19'),
      poolOnly('Reno Francot', 'CL Motorsport', 'fr-cl', '#a855f7', 'Tatuus FR-19'),
      poolOnly('Saqer Al-Maosherji', 'G4 Racing', 'fr-g4', '#38bdf8', 'Tatuus FR-19'),
      poolOnly('Marcus Sæter', 'G4 Racing', 'fr-g4', '#38bdf8', 'Tatuus FR-19'),
    ],
  },

  // ── 2026 FIA World Endurance Championship — Hypercar (exact AC matches for Ferrari 499P, Cadillac V-Series.R, Peugeot 9X8; others unset)
  endurance: {
    series: 'endurance',
    championship: '2026 FIA World Endurance Championship (Hypercar)',
    season: 2026,
    governingBody: 'ACO / FIA',
    entries: [
      exact('Antonio Fuoco', 'Ferrari AF Corse', 'wec-ferrari', '#dc2626', 'Ferrari 499P', ['rec-endurance-ferrari-499p-lmh-2023']),
      exact('Miguel Molina', 'Ferrari AF Corse', 'wec-ferrari', '#dc2626', 'Ferrari 499P', ['rec-endurance-ferrari-499p-lmh-2023']),
      exact('Alessandro Pier Guidi', 'Ferrari AF Corse', 'wec-ferrari', '#dc2626', 'Ferrari 499P', ['rec-endurance-ferrari-499p-lmh-2023']),
      exact('James Calado', 'Ferrari AF Corse', 'wec-ferrari', '#dc2626', 'Ferrari 499P', ['rec-endurance-ferrari-499p-lmh-2023']),
      exact('Robert Kubica', 'AF Corse', 'wec-afcorse', '#facc15', 'Ferrari 499P', ['rec-endurance-ferrari-499p-lmh-2023']),
      exact('Yifei Ye', 'AF Corse', 'wec-afcorse', '#facc15', 'Ferrari 499P', ['rec-endurance-ferrari-499p-lmh-2023']),
      exact('Norman Nato', 'Cadillac Hertz Team Jota', 'wec-cadillac', '#eab308', 'Cadillac V-Series.R', ['rec-endurance-cadillac-v-lmdh']),
      exact('Will Stevens', 'Cadillac Hertz Team Jota', 'wec-cadillac', '#eab308', 'Cadillac V-Series.R', ['rec-endurance-cadillac-v-lmdh']),
      exact('Earl Bamber', 'Cadillac Hertz Team Jota', 'wec-cadillac', '#eab308', 'Cadillac V-Series.R', ['rec-endurance-cadillac-v-lmdh']),
      exact('Sébastien Bourdais', 'Cadillac Hertz Team Jota', 'wec-cadillac', '#eab308', 'Cadillac V-Series.R', ['rec-endurance-cadillac-v-lmdh']),
      exact('Nick Cassidy', 'Peugeot TotalEnergies', 'wec-peugeot', '#38bdf8', 'Peugeot 9X8', ['rec-endurance-d-peugeot-9x8-2022-lmh']),
      exact('Paul di Resta', 'Peugeot TotalEnergies', 'wec-peugeot', '#38bdf8', 'Peugeot 9X8', ['rec-endurance-d-peugeot-9x8-2022-lmh']),
      poolOnly('Kamui Kobayashi', 'Toyota Racing', 'wec-tgr', '#e11d48', 'Toyota TR010 Hybrid'),
      poolOnly('Sébastien Buemi', 'Toyota Racing', 'wec-tgr', '#e11d48', 'Toyota TR010 Hybrid'),
      poolOnly('Kevin Magnussen', 'BMW M Team WRT', 'wec-wrt', '#2563eb', 'BMW M Hybrid V8'),
      poolOnly('Raffaele Marciello', 'BMW M Team WRT', 'wec-wrt', '#2563eb', 'BMW M Hybrid V8'),
      poolOnly('Pipo Derani', 'Genesis Magma Racing', 'wec-genesis', '#f97316', 'Genesis GMR-001'),
      poolOnly('André Lotterer', 'Genesis Magma Racing', 'wec-genesis', '#f97316', 'Genesis GMR-001'),
      poolOnly('Ferdinand Habsburg', 'Alpine Endurance Team', 'wec-alpine', '#0ea5e9', 'Alpine A424'),
      poolOnly('Tom Gamble', 'Aston Martin THOR Team', 'wec-aston', '#229971', 'Aston Martin Valkyrie'),
    ],
  },

  // ── 2026 European Le Mans Series — LMP2 (100% exact Oreca 07 match!)
  lmp2: {
    series: 'lmp2',
    championship: '2026 European Le Mans Series (LMP2)',
    season: 2026,
    governingBody: 'ACO',
    entries: [
      exact('Oliver Gray', 'Forestier Racing by Panis', 'lmp2-panis', '#2563eb', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Esteban Masson', 'Forestier Racing by Panis', 'lmp2-panis', '#2563eb', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Jamie Chadwick', 'IDEC Sport', 'lmp2-idec', '#dc2626', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Paul-Loup Chatin', 'IDEC Sport', 'lmp2-idec', '#dc2626', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Oliver Jarvis', 'United Autosports', 'lmp2-united', '#0ea5e9', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Ben Hanley', 'United Autosports', 'lmp2-united', '#0ea5e9', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Jake Hughes', 'Algarve Pro Racing', 'lmp2-apr', '#f97316', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Malthe Jakobsen', 'Algarve Pro Racing', 'lmp2-apr', '#f97316', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Pietro Fittipaldi', 'Vector Sport', 'lmp2-vector', '#14b8a6', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Cem Bölükbaşı', 'Vector Sport', 'lmp2-vector', '#14b8a6', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Sebastian Priaulx', 'Proton Competition', 'lmp2-proton', '#a855f7', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Mike Rockenfeller', 'Proton Competition', 'lmp2-proton', '#a855f7', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Sami Meguetounif', 'TDS Racing', 'lmp2-tds', '#22c55e', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Scott Huffaker', 'TDS Racing', 'lmp2-tds', '#22c55e', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Jean Glorieux', 'DKR Engineering', 'lmp2-dkr', '#facc15', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Marlon Hernandez', 'DKR Engineering', 'lmp2-dkr', '#facc15', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Manuel Espírito Santo', 'Rossa Racing by Virage', 'lmp2-virage', '#e11d48', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Rik Koen', 'Rossa Racing by Virage', 'lmp2-virage', '#e11d48', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Roy Nissany', 'Nielsen Racing', 'lmp2-nielsen', '#6366f1', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
      exact('Grégoire Saucy', 'United Autosports', 'lmp2-united', '#0ea5e9', 'Oreca 07', ['rec-endurance-oreca-07-lmp2']),
    ],
  },

  // ── 2026 European Le Mans Series — LMP3 (Gen3 Ligier JS P325 & Duqueine D09 not in AC catalogue)
  lmp3: {
    series: 'lmp3',
    championship: '2026 European Le Mans Series (LMP3)',
    season: 2026,
    governingBody: 'ACO',
    entries: [
      poolOnly('Romain Favre', 'DKR Engineering', 'lmp3-dkr', '#facc15', 'Ligier JS P325'),
      poolOnly('Antti Rammo', 'DKR Engineering', 'lmp3-dkr', '#facc15', 'Ligier JS P325'),
      poolOnly('Mikkel Gaarde Pedersen', 'Rinaldi Racing', 'lmp3-rinaldi', '#22c55e', 'Ligier JS P325'),
      poolOnly('Alvise Rodella', 'Rinaldi Racing', 'lmp3-rinaldi', '#22c55e', 'Ligier JS P325'),
      poolOnly('Daniel Nogales', 'Team Virage', 'lmp3-virage', '#0ea5e9', 'Ligier JS P325'),
      poolOnly('Matteo Quintarelli', 'Team Virage', 'lmp3-virage', '#0ea5e9', 'Ligier JS P325'),
      poolOnly('Matthew Richard Bell', 'EuroInternational', 'lmp3-euroint', '#dc2626', 'Ligier JS P325'),
      poolOnly('Douwe Dedecker', 'EuroInternational', 'lmp3-euroint', '#dc2626', 'Ligier JS P325'),
      poolOnly('Alexander Bukhantsov', 'Inter Europol Competition', 'lmp3-intereuropol', '#16a34a', 'Ligier JS P325'),
      poolOnly('Chun-Ting Chou', 'Inter Europol Competition', 'lmp3-intereuropol', '#16a34a', 'Ligier JS P325'),
      poolOnly('Paul Lanchère', 'CLX Motorsport', 'lmp3-clx', '#a855f7', 'Ligier JS P325'),
      poolOnly('Alexander Jacoby', 'CLX Motorsport', 'lmp3-clx', '#a855f7', 'Ligier JS P325'),
      poolOnly('Ralph Meichtry', 'Racing Spirit of Léman', 'lmp3-leman', '#059669', 'Ligier JS P325'),
      poolOnly('Lenny Ried', 'Racing Spirit of Léman', 'lmp3-leman', '#059669', 'Ligier JS P325'),
      poolOnly('Sebastian Gravlund', 'Ultimate', 'lmp3-ultimate', '#38bdf8', 'Ligier JS P325'),
      poolOnly('Lucas Fecury', 'Ultimate', 'lmp3-ultimate', '#38bdf8', 'Ligier JS P325'),
      poolOnly('Nick Adcock', 'M Racing', 'lmp3-mracing', '#f97316', 'Ligier JS P325'),
      poolOnly('Thomas Imbourg', 'M Racing', 'lmp3-mracing', '#f97316', 'Ligier JS P325'),
      poolOnly('Fabien Michal', 'R-ace GP', 'lmp3-racegp', '#eab308', 'Duqueine D09'),
      poolOnly('Hugo Schwarze', 'R-ace GP', 'lmp3-racegp', '#eab308', 'Duqueine D09'),
    ],
  },

  // ── 2026 GT World Challenge Europe & FIA WEC LMGT3 (exact matches for BMW M4 GT3 Evo, Mercedes-AMG GT3 Evo, Corvette Z06 GT3.R)
  gt3: {
    series: 'gt3',
    championship: '2026 GT World Challenge Europe & FIA WEC LMGT3',
    season: 2026,
    governingBody: 'SRO Motorsports Group',
    entries: [
      exact('Kelvin van der Linde', 'Team WRT', 'rw-wrt', '#2563eb', 'BMW M4 GT3 Evo', ['rec-gt3-bmw-m4-gt3-evo']),
      exact('Charles Weerts', 'Team WRT', 'rw-wrt', '#2563eb', 'BMW M4 GT3 Evo', ['rec-gt3-bmw-m4-gt3-evo']),
      exact('Valentino Rossi', 'Team WRT', 'rw-wrt', '#2563eb', 'BMW M4 GT3 Evo', ['rec-gt3-bmw-m4-gt3-evo']),
      exact('Max Hesse', 'Team WRT', 'rw-wrt', '#2563eb', 'BMW M4 GT3 Evo', ['rec-gt3-bmw-m4-gt3-evo']),
      exact('Jordan Pepper', 'Team WRT', 'rw-wrt', '#2563eb', 'BMW M4 GT3 Evo', ['rec-gt3-bmw-m4-gt3-evo']),
      exact('Augusto Farfus', 'Team WRT', 'rw-wrt', '#2563eb', 'BMW M4 GT3 Evo', ['rec-gt3-bmw-m4-gt3-evo']),
      exact('Daniel Juncadella', 'Mercedes-AMG Team Verstappen Racing', 'gt3-verstappen', '#38bdf8', 'Mercedes-AMG GT3 Evo', ['rec-gt3-mercedes-amg-gt3-evo']),
      exact('Chris Lulham', 'Mercedes-AMG Team Verstappen Racing', 'gt3-verstappen', '#38bdf8', 'Mercedes-AMG GT3 Evo', ['rec-gt3-mercedes-amg-gt3-evo']),
      exact('Maxime Martin', 'Iron Lynx', 'rw-ironlynx', '#facc15', 'Mercedes-AMG GT3 Evo', ['rec-gt3-mercedes-amg-gt3-evo']),
      exact('Lin Hodenius', 'Iron Lynx', 'rw-ironlynx', '#facc15', 'Mercedes-AMG GT3 Evo', ['rec-gt3-mercedes-amg-gt3-evo']),
      exact('Aurélien Panis', 'GetSpeed Team BartoneBros', 'gt3-getspeed', '#0ea5e9', 'Mercedes-AMG GT3 Evo', ['rec-gt3-mercedes-amg-gt3-evo']),
      exact('Fabian Schiller', 'GetSpeed Team Dubai', 'gt3-getspeed', '#0ea5e9', 'Mercedes-AMG GT3 Evo', ['rec-gt3-mercedes-amg-gt3-evo']),
      exact('Jonny Edgar', 'TF Sport', 'gt3-tfsport', '#eab308', 'Chevrolet Corvette Z06 GT3.R', ['rec-gt3-chevrolet-corvette-z06-gt3r-2024']),
      exact('Nicky Catsburg', 'TF Sport', 'gt3-tfsport', '#eab308', 'Chevrolet Corvette Z06 GT3.R', ['rec-gt3-chevrolet-corvette-z06-gt3r-2024']),
      exact('Charlie Eastwood', 'Racing Team Turkey by TF', 'gt3-tfsport', '#eab308', 'Chevrolet Corvette Z06 GT3.R', ['rec-gt3-chevrolet-corvette-z06-gt3r-2024']),
      poolOnly('Alessio Rovera', 'Vista AF Corse', 'rw-afcorse', '#dc2626', 'Ferrari 296 GT3 Evo'),
      poolOnly('Davide Rigon', 'Vista AF Corse', 'rw-afcorse', '#dc2626', 'Ferrari 296 GT3 Evo'),
      poolOnly('Marvin Kirchhöfer', 'Garage 59', 'rw-garage59', '#f97316', 'McLaren 720S GT3 Evo'),
      poolOnly('Benjamin Goethe', 'Garage 59', 'rw-garage59', '#f97316', 'McLaren 720S GT3 Evo'),
      poolOnly('Dorian Boccolacci', 'Boutsen VDS', 'gt3-boutsen', '#22c55e', 'Porsche 911 GT3 R (992.2)'),
      poolOnly('Gilles Magnus', 'Boutsen VDS', 'gt3-boutsen', '#22c55e', 'Porsche 911 GT3 R (992.2)'),
      poolOnly('Nicki Thiim', 'Comtoyou Racing', 'gt3-comtoyou', '#10b981', 'Aston Martin Vantage AMR GT3 Evo'),
      poolOnly('Kobe Pauwels', 'Comtoyou Racing', 'gt3-comtoyou', '#10b981', 'Aston Martin Vantage AMR GT3 Evo'),
      poolOnly('Matteo Cairoli', 'Emil Frey Racing', 'gt3-emilfrey', '#ef4444', 'Ferrari 296 GT3 Evo'),
    ],
  },

  // ── 2026 GT4 European Series (exact matches for BMW M4 GT4 Evo, Mercedes-AMG GT4, Ford Mustang GT4, Lotus Emira GT4)
  gt4: {
    series: 'gt4',
    championship: '2026 GT4 European Series',
    season: 2026,
    governingBody: 'SRO Motorsports Group',
    entries: [
      exact('Gabriele Piana', 'Borusan Otomotiv Motorsport', 'gt4-borusan', '#0ea5e9', 'BMW M4 GT4 Evo', ['rec-gt4-bmw-m4-gt4-evo']),
      exact('Thomas Rackl', 'Borusan Otomotiv Motorsport', 'gt4-borusan', '#0ea5e9', 'BMW M4 GT4 Evo', ['rec-gt4-bmw-m4-gt4-evo']),
      exact('Davide Meloni', 'W&D Racing Team', 'gt4-wd', '#2563eb', 'BMW M4 GT4 Evo', ['rec-gt4-bmw-m4-gt4-evo']),
      exact('Paolo Meloni', 'W&D Racing Team', 'gt4-wd', '#2563eb', 'BMW M4 GT4 Evo', ['rec-gt4-bmw-m4-gt4-evo']),
      exact('Daniel Drexel', 'Razoon – more than racing', 'gt4-razoon', '#38bdf8', 'BMW M4 GT4 Evo', ['rec-gt4-bmw-m4-gt4-evo']),
      exact('Chris Salkeld', 'Razoon – more than racing', 'gt4-razoon', '#38bdf8', 'BMW M4 GT4 Evo', ['rec-gt4-bmw-m4-gt4-evo']),
      exact('Lluc Ibáñez', 'NM Racing Team', 'gt4-nm', '#14b8a6', 'Mercedes-AMG GT4', ['rec-gt4-mercedes-benz-amg-gt4']),
      exact('Alexandre Papadopulos', 'NM Racing Team', 'gt4-nm', '#14b8a6', 'Mercedes-AMG GT4', ['rec-gt4-mercedes-benz-amg-gt4']),
      exact('Erik Evans', 'Academy Motorsport', 'gt4-academy', '#dc2626', 'Ford Mustang GT4', ['rec-gt4-ford-mustang-gt4']),
      exact('Nathan Vanspringel', 'Academy Motorsport', 'gt4-academy', '#dc2626', 'Ford Mustang GT4', ['rec-gt4-ford-mustang-gt4']),
      exact("Stefano d'Aste", 'Lotus PB Racing', 'gt4-lotuspb', '#facc15', 'Lotus Emira GT4', ['rec-gt4-lotus-lm-gt4-emira-2024']),
      exact('Massimo Abbati', 'Lotus PB Racing', 'gt4-lotuspb', '#facc15', 'Lotus Emira GT4', ['rec-gt4-lotus-lm-gt4-emira-2024']),
      poolOnly('Robert Consani', 'Team Speedcar', 'gt4-speedcar', '#ef4444', 'Audi R8 LMS GT4 Evo'),
      poolOnly('Benjamin Lariche', 'Team Speedcar', 'gt4-speedcar', '#ef4444', 'Audi R8 LMS GT4 Evo'),
      poolOnly('Hendrik Still', 'W&S Motorsport', 'gt4-ws', '#22c55e', 'Porsche 718 Cayman GT4 RS Clubsport'),
      poolOnly('Joachim Bölting', 'W&S Motorsport', 'gt4-ws', '#22c55e', 'Porsche 718 Cayman GT4 RS Clubsport'),
      poolOnly('Edvin Hellsten', 'Nova Racing', 'gt4-nova', '#f97316', 'Porsche 718 Cayman GT4 RS Clubsport'),
      poolOnly('Daniel Nilsson', 'Nova Racing', 'gt4-nova', '#f97316', 'Porsche 718 Cayman GT4 RS Clubsport'),
      poolOnly('Lachlan Evennett', 'Speedy Motorsport', 'gt4-speedy', '#a855f7', 'Toyota GR Supra GT4 Evo2'),
      poolOnly('Ruben del Sarte', 'Mirage Racing', 'gt4-mirage', '#10b981', 'Toyota GR Supra GT4 Evo2'),
    ],
  },

  // ── 2026 British Touring Car Championship (BTCC) & FIA TCR World Tour
  touring: {
    series: 'touring',
    championship: '2026 British Touring Car Championship (BTCC) & FIA TCR World Tour',
    season: 2026,
    governingBody: 'TOCA / FIA',
    entries: [
      poolOnly('Tom Ingram', 'Team VERTU', 'btcc-vertu', '#38bdf8', 'Hyundai i30 Fastback N Performance'),
      poolOnly('Tom Chilton', 'Team VERTU', 'btcc-vertu', '#38bdf8', 'Hyundai i30 Fastback N Performance'),
      poolOnly('Ricky Collard', 'Team VERTU', 'btcc-vertu', '#38bdf8', 'Hyundai i30 Fastback N Performance'),
      poolOnly('Ashley Sutton', 'NAPA Racing UK', 'rw-motorbase', '#facc15', 'Ford Focus Titanium Saloon'),
      poolOnly('Dan Cammish', 'NAPA Racing UK', 'rw-motorbase', '#facc15', 'Ford Focus Titanium Saloon'),
      poolOnly('Sam Osborne', 'NAPA Racing UK', 'rw-motorbase', '#facc15', 'Ford Focus Titanium Saloon'),
      poolOnly('Josh Cook', 'Speedworks Corolla Racing', 'btcc-speedworks', '#dc2626', 'Toyota Corolla GR Sport'),
      poolOnly('Ryan Bensley', 'Speedworks Corolla Racing', 'btcc-speedworks', '#dc2626', 'Toyota Corolla GR Sport'),
      poolOnly('Daniel Rowbottom', 'CPRL', 'btcc-cprl', '#94a3b8', 'Mercedes-AMG A35 Saloon'),
      poolOnly('Adam Morgan', 'CPRL', 'btcc-cprl', '#94a3b8', 'Mercedes-AMG A35 Saloon'),
      poolOnly('Daryl De Leon', 'West Surrey Racing', 'rw-wsr', '#2563eb', 'BMW 330i M Sport LCI'),
      poolOnly('Charles Rainford', 'West Surrey Racing', 'rw-wsr', '#2563eb', 'BMW 330i M Sport LCI'),
      poolOnly('Aiden Moffat', 'LKQ Euro Car Parts with Power Maxed Racing', 'btcc-pmr', '#f97316', 'Audi S3 Saloon'),
      poolOnly('Mikey Doble', 'LKQ Euro Car Parts with Power Maxed Racing', 'btcc-pmr', '#f97316', 'Audi S3 Saloon'),
      poolOnly('Chris Smiley', 'Restart Racing', 'btcc-restart', '#a855f7', 'Hyundai i30 Fastback N Performance'),
      poolOnly('Daniel Lloyd', 'Restart Racing', 'btcc-restart', '#a855f7', 'Hyundai i30 Fastback N Performance'),
      poolOnly('Árón Taylor-Smith', 'Laser Tools Racing with MB Motorsport', 'btcc-laser', '#1d4ed8', 'Toyota Corolla GR Sport'),
      poolOnly('Gordon Shedden', 'Laser Tools Racing with MB Motorsport', 'btcc-laser', '#1d4ed8', 'Toyota Corolla GR Sport'),
      poolOnly('Norbert Michelisz', 'BRC Hyundai N Squadra Corse', 'tcr-brc', '#0ea5e9', 'Hyundai Elantra N EV TCR'),
      poolOnly('Mikel Azcona', 'BRC Hyundai N Squadra Corse', 'tcr-brc', '#0ea5e9', 'Hyundai Elantra N EV TCR'),
      poolOnly('Aurélien Comte', 'SP Compétition', 'tcr-sp', '#22c55e', 'Cupra León VZ TCR'),
      poolOnly('Jean-Karl Vernay', 'SP Compétition', 'tcr-sp', '#22c55e', 'Cupra León VZ TCR'),
    ],
  },

  // ── 2026 FIA World Rally Championship (Rally1 & WRC2 — exact match for Ford Fiesta Rally2; Rally1 cars unset)
  rally: {
    series: 'rally',
    championship: '2026 FIA World Rally Championship (WRC Rally1 & WRC2)',
    season: 2026,
    governingBody: 'FIA',
    entries: [
      poolOnly('Sébastien Ogier', 'Toyota Gazoo Racing WRT', 'rw-tgr', '#dc2626', 'Toyota GR Yaris Rally1'),
      poolOnly('Elfyn Evans', 'Toyota Gazoo Racing WRT', 'rw-tgr', '#dc2626', 'Toyota GR Yaris Rally1'),
      poolOnly('Oliver Solberg', 'Toyota Gazoo Racing WRT', 'rw-tgr', '#dc2626', 'Toyota GR Yaris Rally1'),
      poolOnly('Takamoto Katsuta', 'Toyota Gazoo Racing WRT', 'rw-tgr', '#dc2626', 'Toyota GR Yaris Rally1'),
      poolOnly('Sami Pajari', 'Toyota Gazoo Racing WRT2', 'rw-tgr', '#dc2626', 'Toyota GR Yaris Rally1'),
      poolOnly('Thierry Neuville', 'Hyundai Shell Mobis WRT', 'rw-hyundai', '#0ea5e9', 'Hyundai i20 N Rally1'),
      poolOnly('Adrien Fourmaux', 'Hyundai Shell Mobis WRT', 'rw-hyundai', '#0ea5e9', 'Hyundai i20 N Rally1'),
      poolOnly('Esapekka Lappi', 'Hyundai Shell Mobis WRT', 'rw-hyundai', '#0ea5e9', 'Hyundai i20 N Rally1'),
      poolOnly('Dani Sordo', 'Hyundai Shell Mobis WRT', 'rw-hyundai', '#0ea5e9', 'Hyundai i20 N Rally1'),
      poolOnly('Hayden Paddon', 'Hyundai Shell Mobis WRT', 'rw-hyundai', '#0ea5e9', 'Hyundai i20 N Rally1'),
      poolOnly('Josh McErlean', 'M-Sport Ford WRT', 'rw-msport', '#2563eb', 'Ford Puma Rally1'),
      poolOnly('Jon Armstrong', 'M-Sport Ford WRT', 'rw-msport', '#2563eb', 'Ford Puma Rally1'),
      poolOnly('Mārtiņš Sesks', 'M-Sport Ford WRT', 'rw-msport', '#2563eb', 'Ford Puma Rally1'),
      exact('Romet Jürgenson', 'M-Sport Ford WRT', 'rw-msport', '#2563eb', 'Ford Fiesta Rally2', ['rec-rally-ford-fiesta-rally2']),
      exact('Mille Johansson', 'M-Sport Ford WRT', 'rw-msport', '#2563eb', 'Ford Fiesta Rally2', ['rec-rally-ford-fiesta-rally2']),
      poolOnly('Yohan Rossel', 'Lancia Corse HF', 'wrc2-lancia', '#ef4444', 'Lancia Ypsilon Rally2 HF Integrale'),
      poolOnly('Nikolay Gryazin', 'Lancia Corse HF', 'wrc2-lancia', '#ef4444', 'Lancia Ypsilon Rally2 HF Integrale'),
      poolOnly('Yuki Yamamoto', 'Printsport', 'wrc2-printsport', '#facc15', 'Toyota GR Yaris Rally2'),
      poolOnly('Jan Solans', 'PH.Ph', 'wrc2-phph', '#22c55e', 'Škoda Fabia RS Rally2'),
      poolOnly('Giovanni Trentin', 'MT Racing SRL', 'wrc2-mtracing', '#16a34a', 'Škoda Fabia RS Rally2'),
    ],
  },

  // ── 2026 FIA Karting World Championship (OK & KZ — brand-specific karts not separate AC mods)
  kart: {
    series: 'kart',
    championship: '2026 FIA Karting World Championship (OK & KZ)',
    season: 2026,
    governingBody: 'CIK-FIA',
    entries: [
      poolOnly('Dean Hoogendoorn', 'Parolin Motorsport', 'kart-parolin', '#2563eb', 'Parolin / TM Kart OK'),
      poolOnly('Henry Domain', 'MP Motorsport', 'kart-mp', '#f97316', 'MP / IAME OK'),
      poolOnly('Ilie Tristan Crisan', 'Tony Kart Racing Team', 'kart-tonykart', '#22c55e', 'Tony Kart / Vortex OK'),
      poolOnly('Bosco Arias', 'DPK Racing', 'kart-dpk', '#38bdf8', 'KR / IAME OK'),
      poolOnly('Lev Krutoholov', 'Energy Corse', 'kart-energy', '#ef4444', 'Energy / IAME OK'),
      poolOnly('Zac Drummond', 'Kart Republic (KR)', 'kart-kr', '#dc2626', 'KR / IAME OK'),
      poolOnly('Joe Turney', 'Kart Republic (KR)', 'kart-kr', '#dc2626', 'KR / IAME OK'),
      poolOnly('Niklas Schaufler', 'DPK Racing', 'kart-dpk', '#38bdf8', 'KR / IAME OK'),
      poolOnly('William Calleja', 'Forza Racing', 'kart-forza', '#a855f7', 'Exprit / TM Kart OK'),
      poolOnly('Bruno Blanco', 'Kart Republic (KR)', 'kart-kr', '#dc2626', 'KR / IAME OK'),
      poolOnly('Aston Sharp', 'Birel ART', 'kart-birel', '#e11d48', 'Birel ART / TM Kart OK'),
      poolOnly('Gilles Herman', 'VDK Racing', 'kart-vdk', '#0ea5e9', 'KR / IAME OK'),
      poolOnly('Viktor Gustafsson', 'CRG', 'kart-crg', '#e2e8f0', 'CRG / TM Kart KZ'),
      poolOnly('Anthony Abbasse', 'Sodi Kart', 'kart-sodi', '#facc15', 'Sodi / TM Kart KZ'),
      poolOnly('Antoine Sylva Venant', 'VDK Racing', 'kart-vdk', '#0ea5e9', 'KR / IAME OK-J'),
      poolOnly('Daniel Miron Lorente', 'DPK Racing', 'kart-dpk', '#38bdf8', 'KR / IAME OK-J'),
    ],
  },
}

/** Return the verified 2026 real-world roster for a series, or null for fictional/clubman series. */
export function realGridForSeries(series: SeriesId | string | undefined): RealSeriesRoster | null {
  if (!series) return null
  return REAL_GRIDS[series as SeriesId] ?? null
}

/**
 * Resolve a real driver's exact 2026 team car to an installed AC folder in `pool`, ONLY when
 * that exact 2026 car exists in the catalogue AND is installed. Otherwise returns null so the
 * driver uses the normal class pool and is never paired with a wrong car.
 */
export function realCarFolderForDriver(
  series: SeriesId | string,
  driverName: string,
  pool: readonly string[],
  careerCars: readonly CareerCar[],
  links: Record<string, CarLink>
): string | null {
  const roster = realGridForSeries(series)
  if (!roster || !pool.length) return null
  const entry = roster.entries.find((x) => x.driver === driverName)
  if (!entry || !entry.exactCarMatch || !entry.carIds.length) return null
  const poolSet = new Set(pool.map((p) => p.toLowerCase()))
  for (const cid of entry.carIds) {
    const linked = links[cid]?.sim === 'ac' ? links[cid].carId?.toLowerCase() : null
    if (linked && poolSet.has(linked)) return linked
    const car = careerCars.find((c) => c.id === cid)
    if (car) {
      const guess = car.acFolderGuess?.toLowerCase()
      if (guess && poolSet.has(guess)) return guess
      for (const sm of car.sims) {
        if (sm.sim !== 'ac') continue
        for (const fid of sm.ids) {
          if (poolSet.has(fid.toLowerCase())) return fid.toLowerCase()
        }
      }
    }
    if (poolSet.has(cid.toLowerCase())) return cid.toLowerCase()
  }
  return null
}

/** Map every driver in a real series whose exact 2026 car is installed in `pool` to that AC folder. */
export function realDriverCarMap(
  series: SeriesId | string,
  driverNames: readonly string[],
  pool: readonly string[],
  careerCars: readonly CareerCar[],
  links: Record<string, CarLink>
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const name of driverNames) {
    const folder = realCarFolderForDriver(series, name, pool, careerCars, links)
    if (folder) out[name] = folder
  }
  return out
}
