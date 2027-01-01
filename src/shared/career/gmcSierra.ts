// The three GMC Sierra 2012 dealership variants. Prices are the original values in specialSeriesCars.ts.
// Skins are folders verified in each car's content/cars/<car>/skins; drivetrains are from drivetrain.ini [TRACTION] TYPE.
export const GMC_SIERRA_DEALER: Readonly<Record<string, { folder: string; price: number; skin: string; drivetrainLabel: string }>> = {
  'offroad-gmc-sierra': { folder: 'mtn_sierra_12', price: 29500, skin: 'black', drivetrainLabel: 'RWD' },
  'offroad-gmc-sierra-4x4': { folder: 'mtn_sierra_12_4x4', price: 31500, skin: 'red', drivetrainLabel: '4x4 · AWD' },
  'offroad-gmc-sierra-balloon': { folder: 'mtn_sierra_12_balloon', price: 35000, skin: 'skyblue', drivetrainLabel: 'RWD · Balloon tyres' },
}

export function gmcSierraDealer(id: string) {
  return Object.prototype.hasOwnProperty.call(GMC_SIERRA_DEALER, id) ? GMC_SIERRA_DEALER[id] : undefined
}
