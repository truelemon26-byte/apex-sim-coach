// @ts-nocheck
export var TYRE_PRESETS = [{
  id: "ST",
  label: "ST",
  name: "Street",
  index: 0
}, {
  id: "SM",
  label: "SM",
  name: "Soft / semislick",
  index: 1
}, {
  id: "M",
  label: "M",
  name: "Medium",
  index: 2
}, {
  id: "H",
  label: "H",
  name: "Hard",
  index: 3
}, {
  id: "WET",
  label: "WET",
  name: "Wet",
  index: 4
}];
export var SETUP_FILE = "apex_career.ini";
export var defaultCarSetup = () => ({
  compound: "SM",
  pressureLF: 26,
  pressureRF: 26,
  pressureLR: 26,
  pressureRR: 26,
  camberLF: -1.8,
  camberRF: -1.8,
  camberLR: -1.2,
  camberRR: -1.2,
  toeLF: 0,
  toeRF: 0,
  toeLR: .1,
  toeRR: .1,
  brakeBias: 66,
  brakePower: 100,
  rideLF: 50,
  rideRF: 50,
  rideLR: 55,
  rideRR: 55,
  springLF: 80,
  springRF: 80,
  springLR: 70,
  springRR: 70,
  bumpLF: 6,
  bumpRF: 6,
  bumpLR: 6,
  bumpRR: 6,
  reboundLF: 8,
  reboundRF: 8,
  reboundLR: 8,
  reboundRR: 8,
  arbFront: 4,
  arbRear: 3,
  wingFront: 1,
  wingRear: 3,
  diffPower: 45,
  diffCoast: 30,
  diffPreload: 20,
  tractionControl: 2,
  abs: 2,
  fuel: 30,
  engineMap: 1
});
export var clamp$4 = (n, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
export var tyreOf = id => TYRE_PRESETS.find(t => t.id === id) ?? TYRE_PRESETS[1];
export function normaliseCarSetup(raw) {
  const s = {
    ...defaultCarSetup(),
    ...(raw ?? {})
  };
  const out = {
    ...s,
    compound: tyreOf(s.compound).id,
    pressureLF: clamp$4(s.pressureLF, 15, 40),
    pressureRF: clamp$4(s.pressureRF, 15, 40),
    pressureLR: clamp$4(s.pressureLR, 15, 40),
    pressureRR: clamp$4(s.pressureRR, 15, 40),
    camberLF: clamp$4(s.camberLF, -5, 1),
    camberRF: clamp$4(s.camberRF, -5, 1),
    camberLR: clamp$4(s.camberLR, -5, 1),
    camberRR: clamp$4(s.camberRR, -5, 1),
    toeLF: clamp$4(s.toeLF, -1, 1),
    toeRF: clamp$4(s.toeRF, -1, 1),
    toeLR: clamp$4(s.toeLR, -1, 1),
    toeRR: clamp$4(s.toeRR, -1, 1),
    brakeBias: clamp$4(s.brakeBias, 50, 80),
    brakePower: clamp$4(s.brakePower, 70, 100),
    rideLF: clamp$4(s.rideLF, 20, 120),
    rideRF: clamp$4(s.rideRF, 20, 120),
    rideLR: clamp$4(s.rideLR, 20, 120),
    rideRR: clamp$4(s.rideRR, 20, 120),
    springLF: clamp$4(s.springLF, 20, 200),
    springRF: clamp$4(s.springRF, 20, 200),
    springLR: clamp$4(s.springLR, 20, 200),
    springRR: clamp$4(s.springRR, 20, 200),
    bumpLF: clamp$4(s.bumpLF, 0, 20),
    bumpRF: clamp$4(s.bumpRF, 0, 20),
    bumpLR: clamp$4(s.bumpLR, 0, 20),
    bumpRR: clamp$4(s.bumpRR, 0, 20),
    reboundLF: clamp$4(s.reboundLF, 0, 20),
    reboundRF: clamp$4(s.reboundRF, 0, 20),
    reboundLR: clamp$4(s.reboundLR, 0, 20),
    reboundRR: clamp$4(s.reboundRR, 0, 20),
    arbFront: clamp$4(s.arbFront, 0, 10),
    arbRear: clamp$4(s.arbRear, 0, 10),
    wingFront: clamp$4(s.wingFront, 0, 20),
    wingRear: clamp$4(s.wingRear, 0, 20),
    diffPower: clamp$4(s.diffPower, 0, 100),
    diffCoast: clamp$4(s.diffCoast, 0, 100),
    diffPreload: clamp$4(s.diffPreload, 0, 100),
    tractionControl: clamp$4(Math.round(s.tractionControl), 0, 10),
    abs: clamp$4(Math.round(s.abs), 0, 10),
    fuel: clamp$4(s.fuel, 1, 120),
    engineMap: clamp$4(Math.round(s.engineMap), 0, 8)
  };
  const ci = raw?.compoundIndex;
  if (ci !== void 0 && ci !== null && Number.isFinite(Number(ci)) && Number(ci) >= 0) out.compoundIndex = Math.round(Number(ci));else delete out.compoundIndex;
  if (typeof raw?.compoundName === "string" && raw.compoundName.trim()) out.compoundName = raw.compoundName.trim();else delete out.compoundName;
  return out;
}
export var row = (key, value) => `[${key}]\r\nVALUE=${value}\r\n`;
/** Assetto Corsa setup.ini text for the garage sheet. */
export function buildSetupIni(setup) {
  const s = normaliseCarSetup(setup);
  const tyre = tyreOf(s.compound);
  const exact = s.compoundIndex !== void 0;
  return [row("TYRES", exact ? s.compoundIndex : tyre.index), ...(exact ? ["[APEX_COMPOUND]\r\nVALUE=" + s.compoundIndex + (s.compoundName ? "\r\nNAME=" + s.compoundName.replace(/[\r\n\[\]]/g, " ") : "") + "\r\n"] : []), row("PRESSURE_LF", s.pressureLF), row("PRESSURE_RF", s.pressureRF), row("PRESSURE_LR", s.pressureLR), row("PRESSURE_RR", s.pressureRR), row("CAMBER_LF", Math.round(s.camberLF * 10)), row("CAMBER_RF", Math.round(s.camberRF * 10)), row("CAMBER_LR", Math.round(s.camberLR * 10)), row("CAMBER_RR", Math.round(s.camberRR * 10)), row("TOE_OUT_LF", s.toeLF), row("TOE_OUT_RF", s.toeRF), row("TOE_OUT_LR", s.toeLR), row("TOE_OUT_RR", s.toeRR), row("FRONT_BIAS", s.brakeBias), row("BRAKE_POWER_MULT", s.brakePower), row("ROD_LENGTH_LF", s.rideLF), row("ROD_LENGTH_RF", s.rideRF), row("ROD_LENGTH_LR", s.rideLR), row("ROD_LENGTH_RR", s.rideRR), row("SPRING_RATE_LF", s.springLF), row("SPRING_RATE_RF", s.springRF), row("SPRING_RATE_LR", s.springLR), row("SPRING_RATE_RR", s.springRR), row("DAMP_BUMP_LF", s.bumpLF), row("DAMP_BUMP_RF", s.bumpRF), row("DAMP_BUMP_LR", s.bumpLR), row("DAMP_BUMP_RR", s.bumpRR), row("DAMP_REBOUND_LF", s.reboundLF), row("DAMP_REBOUND_RF", s.reboundRF), row("DAMP_REBOUND_LR", s.reboundLR), row("DAMP_REBOUND_RR", s.reboundRR), row("ARB_FRONT", s.arbFront), row("ARB_REAR", s.arbRear), row("WING_1", s.wingFront), row("WING_2", s.wingRear), row("DIFF_POWER", s.diffPower), row("DIFF_COAST", s.diffCoast), row("DIFF_PRELOAD", s.diffPreload), row("TRACTION_CONTROL", s.tractionControl), row("ABS", s.abs), row("FUEL", s.fuel), row("ENGINE_MAPS", s.engineMap)].join("\r\n");
}
export function setupOf(car) {
  return normaliseCarSetup(car?.setup);
}
