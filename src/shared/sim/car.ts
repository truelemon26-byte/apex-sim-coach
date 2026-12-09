export interface CarModel {
  name: string
  mass: number
  power: number        // W at wheels
  dragK: number        // decel = dragK * v^2
  roll: number         // m/s^2 rolling resistance
  latA: number; latB: number      // lateral grip g = latA + latB*v^2
  brkA: number; brkB: number      // braking g = brkA + brkB*v^2
  traction: number                // longitudinal traction g
  engineBrake: number             // m/s^2 off-throttle decel from engine
  ratios: number[]                // overall ratios (gearbox*final)
  tyreRadius: number
  maxRpm: number
  idleRpm: number
  wheelbase: number
  steerRatio: number
  wheelRangeDeg: number           // lock to lock
  fuelPerKm: number               // litres
}

export const GT3: CarModel = {
  name: 'GT3 Cup (demo)',
  mass: 1320,
  power: 385000,
  dragK: 0.00066,
  roll: 0.12,
  latA: 1.32, latB: 0.000115,
  brkA: 1.42, brkB: 0.000105,
  traction: 1.05,
  engineBrake: 0.9,
  ratios: [11.6, 8.7, 6.95, 5.8, 4.95, 4.2],
  tyreRadius: 0.345,
  maxRpm: 8600,
  idleRpm: 1200,
  wheelbase: 2.65,
  steerRatio: 13.5,
  wheelRangeDeg: 540,
  fuelPerKm: 0.62
}

export const MX5: CarModel = {
  name: 'Mazda MX-5 Cup (demo)',
  mass: 1050,
  power: 118000,
  dragK: 0.00042,
  roll: 0.12,
  latA: 1.12, latB: 0.00001,
  brkA: 1.15, brkB: 0.00001,
  traction: 0.95,
  engineBrake: 0.7,
  ratios: [15.2, 9.6, 6.9, 5.5, 4.4, 3.7],
  tyreRadius: 0.31,
  maxRpm: 7200,
  idleRpm: 900,
  wheelbase: 2.31,
  steerRatio: 15,
  wheelRangeDeg: 900,
  fuelPerKm: 0.18
}

export const CARS = [GT3, MX5]
