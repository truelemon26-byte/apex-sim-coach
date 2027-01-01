// @ts-nocheck
import { TYRE_PRESETS, defaultCarSetup } from '../../shared/career/carSetup'
import { S_CLASS_CARS } from '../../shared/career/sclass'
import { buildCarPhysicsSetupIni, parseAcSetupIni, parseAcTyreCompounds } from '../../shared/career/setupPhysics'
import { extractFromAcd } from './acd'
export /** Read a car data file (e.g. setup.ini or tyres.ini) from data/ or packed data.acd. */
async function readAcDataFile(carRoot, filename) {
  const unpacked = path.join(carRoot, "data", filename);
  if (fs.existsSync(unpacked)) try {
    return await fs.promises.readFile(unpacked, "utf8");
  } catch {}
  const acdPath = path.join(carRoot, "data.acd");
  if (!fs.existsSync(acdPath)) return null;
  try {
    return extractFromAcd(await fs.promises.readFile(acdPath), path.basename(carRoot), filename);
  } catch {
    return null;
  }
}
/** Read and parse a car's AC setup.ini + tyres.ini profile. */
export async function readCarSetupProfile(carRoot) {
  if (!carRoot || !fs.existsSync(carRoot)) return null;
  const [setupTxt, tyresTxt] = await Promise.all([readAcDataFile(carRoot, "setup.ini"), readAcDataFile(carRoot, "tyres.ini")]);
  if (!setupTxt && !tyresTxt) return null;
  return {
    params: setupTxt ? parseAcSetupIni(setupTxt) : {},
    tyres: tyresTxt ? parseAcTyreCompounds(tyresTxt) : []
  };
}
/** Recover CarSetup values from a renderer-generated setupIni string when CarSetup isn't passed separately. */
export function parseSetupIniValues(ini) {
  const vals = {};
  let exactIndex;
  let exactName;
  let sec = "";
  for (const raw of ini.split(/\r?\n/)) {
    const line = raw.trim();
    const m = line.match(/^\[([A-Z0-9_]+)\]$/);
    if (m) {
      sec = m[1];
      continue;
    }
    if (sec === "APEX_COMPOUND" && line.startsWith("NAME=")) {
      exactName = line.slice(5).trim() || void 0;
      continue;
    }
    if (sec && line.startsWith("VALUE=")) {
      const n = Number(line.slice(6));
      if (Number.isFinite(n)) {
        if (sec === "APEX_COMPOUND") exactIndex = n;else vals[sec] = n;
      }
    }
  }
  const d = defaultCarSetup();
  const tyrePreset = TYRE_PRESETS.find(t => t.index === vals.TYRES) ?? TYRE_PRESETS[1];
  const deg = (v, fb) => {
    if (v === void 0) return fb;
    return Math.abs(v) > 5 ? v / 10 : v;
  };
  return {
    ...d,
    compound: tyrePreset.id,
    ...(exactIndex !== void 0 && exactIndex >= 0 ? {
      compoundIndex: Math.round(exactIndex)
    } : {}),
    ...(exactName ? {
      compoundName: exactName
    } : {}),
    pressureLF: vals.PRESSURE_LF ?? d.pressureLF,
    pressureRF: vals.PRESSURE_RF ?? d.pressureRF,
    pressureLR: vals.PRESSURE_LR ?? d.pressureLR,
    pressureRR: vals.PRESSURE_RR ?? d.pressureRR,
    camberLF: deg(vals.CAMBER_LF, d.camberLF),
    camberRF: deg(vals.CAMBER_RF, d.camberRF),
    camberLR: deg(vals.CAMBER_LR, d.camberLR),
    camberRR: deg(vals.CAMBER_RR, d.camberRR),
    rideLF: vals.ROD_LENGTH_LF ?? d.rideLF,
    rideRF: vals.ROD_LENGTH_RF ?? d.rideRF,
    rideLR: vals.ROD_LENGTH_LR ?? d.rideLR,
    rideRR: vals.ROD_LENGTH_RR ?? d.rideRR,
    wingFront: vals.WING_1 ?? d.wingFront,
    wingRear: vals.WING_2 ?? d.wingRear
  };
}
/** Refine a launch spec's setupIni against the actual installed car's setup.ini & tyres.ini. */
export async function refineSetupIniForCar(carRoot, model, rawSetupIni) {
  try {
    const profile = await readCarSetupProfile(carRoot);
    return buildCarPhysicsSetupIni(parseSetupIniValues(rawSetupIni), profile, model);
  } catch {
    return rawSetupIni;
  }
}
new Set(S_CLASS_CARS.flatMap(c => c.sims.flatMap(s => s.sim === "ac" ? [...s.ids, ...Object.values(s.variants ?? {})] : [])).filter(x => !!x).map(x => x.toLowerCase()));
