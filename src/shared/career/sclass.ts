// S-class hot hatches: Liam's mod cars (v1.5.2), a new top grade above the tier 1–3 hot hatches (the Giulietta QV is tier 2,
// the Audi S1 quattro tier 3 at 27,000 AC¢). Every figure below is copied from the car's own ui_car.json (see CarSpecs.raw);
// nothing is estimated. Prices are game-design numbers: the most expensive existing hot hatch is the Audi S1 (27,000 AC¢), and
// each S-class car is priced a little above it, in order of power: 238 bhp → 29,500; 272 bhp → 31,500; 360 bhp → 33,500.
// S-class cars only race S-class cars (grid.ts classPool) because 238–360 bhp hot hatches are not a fair fight for 100–200 bhp
// ones. Brand names (Volkswagen, Mercedes-Benz, Toyota) are trademarks of their owners: personal use only.
import type { CareerCar } from './catalog'

export const S_CLASS_PRICE_FLOOR = 27000 // the Audi S1 quattro (A1), the dearest tier 1–3 hot hatch

const mod = (folder: string, note: string) => [{ sim: 'ac' as const, ids: [folder], ownership: 'mod' as const, note }]

export const S_CLASS_CARS: CareerCar[] = [
  { id: 'hh-s-scirocco-gts', series: 'hothatch', tier: 4, grade: 'S', name: 'Volkswagen Scirocco GTS 2016', era: '2016', price: 29500, drivetrain: 'FWD', class: 'road', body: 'coupe',
    sims: mod('mnba_vw_scirocco_gts_2016', 'Mod car (MNBA Assetto Modding Group). Folder mnba_vw_scirocco_gts_2016 in content/cars.'),
    specs: { bhp: 238, torqueNm: 328, weightKg: 1394, kgPerBhp: 5.86, topSpeedKmh: 250, accel0to100: 6.5, curvePeakBhp: 238.3, curvePeakNm: 327.6,
      raw: { bhp: '238 bhp', torque: '328 Nm', weight: '1394 kg*', topspeed: '250+ km/h', acceleration: '6.5s 0-100', pwratio: '5.86 kg/hp' }, source: 'ui_car.json' },
    credit: { author: 'MNBA Assetto Modding Group', version: '1.0', url: 'https://www.facebook.com/groups/243673457111563', brand: 'Volkswagen', country: 'Germany', year: 2016, folder: 'mnba_vw_scirocco_gts_2016', trademark: true } },
  { id: 'hh-s-gr-yaris', series: 'hothatch', tier: 4, grade: 'S', name: "Toyota GR Yaris 1st Edition RZ High Performance '20", era: '2020', price: 31500, drivetrain: 'AWD', class: 'road', body: 'hatch',
    sims: mod('as_toyota_yaris_gr', 'Mod car (Adriaan Suy / MNBA). Folder as_toyota_yaris_gr in content/cars.'),
    specs: { bhp: 272, torqueNm: 396, weightKg: 1260, kgPerBhp: 4.63, topSpeedKmh: 230, accel0to100: 4.1, curvePeakBhp: 272.3, curvePeakNm: 395.9,
      raw: { bhp: '272bhp', torque: '396 Nm', weight: '1260kg', topspeed: '230km/h', acceleration: '4.1s 0-100', pwratio: '4.63kg/HP' }, source: 'ui_car.json' },
    credit: { author: 'Adriaan Suy (MNBA Assetto Modding Group)', version: '1.1', url: 'https://www.patreon.com/mnba', brand: 'Toyota', country: 'Japan', year: 2020, folder: 'as_toyota_yaris_gr', trademark: true } },
  { id: 'hh-s-a45-amg-awd', series: 'hothatch', tier: 4, grade: 'S', name: 'Mercedes-Benz A45 AMG AWD', era: 'W176', price: 33500, drivetrain: 'AWD', class: 'road', body: 'hatch',
    sims: mod('mercedes_a45amg_awd', 'Mod car. Folder mercedes_a45amg_awd in content/cars (its ui_car.json names a parent, mercedes_a45amg; it runs without it).'),
    specs: { bhp: 360, torqueNm: 461, weightKg: 1555, kgPerBhp: 4.32, topSpeedKmh: 250, accel0to100: 4.6, curvePeakBhp: 359.6, curvePeakNm: 460.7,
      raw: { bhp: '360 bhp', torque: '461 Nm', weight: '1555kg', topspeed: '250+km/h', acceleration: '4.6s 0-100', pwratio: '4.32 kg/hp' }, source: 'ui_car.json' },
    credit: { author: 'Author not named in the mod', authorNote: 'ui_car.json says "None"; the skins carry an ACModHub shortcut (acmodhub.com), so it was most likely shared there. The year is not stated either: W176 is the model code in the mod\'s own description.', url: 'http://www.acmodhub.com/', brand: 'Mercedes-Benz', country: 'Germany', folder: 'mercedes_a45amg_awd', trademark: true } }
]

/** Support app Liam sent with the cars. Its own files show it belongs to Horizon Life maps, not to these cars (see About → credits). */
export const HRL_SUPPORT_MOD = {
  name: 'HRL_Lods_Protect_V2', version: '2.2.0', author: 'HRL', description: 'LOD & activation Patreon - Horizon Life',
  note: 'A Custom Shaders Patch Lua app (apps/lua/HRL_Lods_Protect_V2) for Horizon Life maps: it reads each track\'s extension/hrl_lods.lua, offers LOD presets and checks a Patreon activation online. No car in this set refers to it.'
} as const
