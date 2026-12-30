// Drive-20: saves written while teams and sponsors were fictional keep their deals.
// Each old id maps onto the real team or sponsor restored from the drive-14 catalogue.

export const SPONSOR_ID_MAP: Record<string, string> = {
  'pitstop-cafe': 'rw-halfords',
  'village-motors': 'rw-demon',
  'local-tyres': 'rw-pirelli',
  brakeline: 'rw-brembo',
  kerbside: 'rw-halfords',
  gridlock: 'rw-bosch',
  dustdevil: 'rw-pirelli',
  pitlanepies: 'rw-halfords',
  sparkplug: 'rw-monster',
  telemetrix: 'rw-bosch',
  northfield: 'rw-castrol',
  ironbridge: 'rw-motul',
  pwmedia: 'rw-sparco',
  meridian: 'rw-rolex',
  redshift: 'rw-mobil1',
  castleford: 'rw-brembo',
  aurora: 'rw-shell',
  zenith: 'rw-redbull',
  albion: 'rw-michelin',
  vantage: 'rw-rolex'
}

export const TEAM_ID_MAP: Record<string, string> = {
  redline: 'rw-dynamics',
  northern: 'rw-wsr',
  gravelworks: 'rw-msport',
  apexworks: 'rw-motorbase',
  vortexgt: 'rw-wrt',
  kestrel: 'rw-prema',
  halcyon: 'rw-manthey',
  apexfactory: 'rw-mercedes-f1'
}

export const restoreSponsorId = (id: string) => SPONSOR_ID_MAP[id] ?? id
export const restoreTeamId = (id: string) => TEAM_ID_MAP[id] ?? id
