// Venues used by Legends Challenge. `wiki` is the English Wikipedia article whose "Infobox race
// track" lap-record fields are fetched at build time (tools/legends/build.ts). Venues marked
// `fictional` are invented by a sim and never get a record. `kind` lets the UI explain why a real
// venue has no record (karting, rallycross, ovals, public-road courses).

export type VenueKind = 'circuit' | 'street' | 'oval' | 'kart' | 'rallycross' | 'hillclimb' | 'drift' | 'drag'

export interface LegendVenue {
  id: string
  name: string
  country?: string
  wiki?: string
  fictional?: boolean
  kind?: VenueKind
  /** Circuit id in shared/tracklib/circuits.ts, when the app already knows the venue. */
  circuit?: string
}

type V = [id: string, name: string, country: string | undefined, wiki: string | null, extra?: Partial<LegendVenue>]
const ROWS: V[] = [
  // UK
  ['brands', 'Brands Hatch', 'GB', 'Brands Hatch', { circuit: 'brands-gp' }],
  ['silverstone', 'Silverstone', 'GB', 'Silverstone Circuit', { circuit: 'silverstone' }],
  ['donington', 'Donington Park', 'GB', 'Donington Park', { circuit: 'donington' }],
  ['oulton', 'Oulton Park', 'GB', 'Oulton Park', { circuit: 'oulton' }],
  ['snetterton', 'Snetterton', 'GB', 'Snetterton Circuit', { circuit: 'snetterton' }],
  ['cadwell', 'Cadwell Park', 'GB', 'Cadwell Park', { circuit: 'cadwell' }],
  ['thruxton', 'Thruxton', 'GB', 'Thruxton Circuit', { circuit: 'thruxton' }],
  // Europe
  ['monza', 'Monza', 'IT', 'Monza Circuit', { circuit: 'monza' }],
  ['imola', 'Imola', 'IT', 'Imola Circuit', { circuit: 'imola' }],
  ['mugello', 'Mugello', 'IT', 'Mugello Circuit', { circuit: 'mugello' }],
  ['misano', 'Misano', 'IT', 'Misano World Circuit Marco Simoncelli', { circuit: 'misano' }],
  ['vallelunga', 'Vallelunga', 'IT', 'Vallelunga Circuit', { circuit: 'vallelunga' }],
  ['magione', 'Magione (Autodromo dell’Umbria)', 'IT', 'Autodromo dell\'Umbria'],
  ['trento', 'Trento–Bondone', 'IT', null, { kind: 'hillclimb' }],
  ['spa', 'Spa-Francorchamps', 'BE', 'Circuit de Spa-Francorchamps', { circuit: 'spa' }],
  ['zolder', 'Zolder', 'BE', 'Circuit Zolder', { circuit: 'zolder' }],
  ['nurburgring', 'Nürburgring', 'DE', 'Nürburgring', { circuit: 'nurburgring-gp' }],
  ['hockenheim', 'Hockenheimring', 'DE', 'Hockenheimring', { circuit: 'hockenheim' }],
  ['redbullring', 'Red Bull Ring', 'AT', 'Red Bull Ring', { circuit: 'red-bull-ring' }],
  ['zandvoort', 'Zandvoort', 'NL', 'Circuit Zandvoort', { circuit: 'zandvoort' }],
  ['paulricard', 'Paul Ricard', 'FR', 'Circuit Paul Ricard', { circuit: 'paul-ricard' }],
  ['lemans', 'Le Mans (Circuit de la Sarthe)', 'FR', 'Circuit de la Sarthe', { circuit: 'le-mans' }],
  ['bugatti', 'Le Mans Bugatti Circuit', 'FR', null],
  ['barcelona', 'Barcelona-Catalunya', 'ES', 'Circuit de Barcelona-Catalunya', { circuit: 'barcelona' }],
  ['valencia', 'Valencia (Ricardo Tormo)', 'ES', 'Circuit Ricardo Tormo', { circuit: 'valencia' }],
  ['jerez', 'Jerez', 'ES', 'Circuito de Jerez'],
  ['portimao', 'Portimão', 'PT', 'Algarve International Circuit', { circuit: 'portimao' }],
  ['estoril', 'Estoril', 'PT', 'Circuito do Estoril'],
  ['hungaroring', 'Hungaroring', 'HU', 'Hungaroring', { circuit: 'hungaroring' }],
  ['buskerud', 'Buskerud', 'NO', null, { kind: 'rallycross' }],
  ['tykki', 'Tykki', 'FI', null, { kind: 'rallycross' }],
  // Rest of world
  ['kyalami', 'Kyalami', 'ZA', 'Kyalami', { circuit: 'kyalami' }],
  ['suzuka', 'Suzuka', 'JP', 'Suzuka International Racing Course', { circuit: 'suzuka' }],
  ['fuji', 'Fuji Speedway', 'JP', 'Fuji Speedway', { circuit: 'fuji' }],
  ['okayama', 'Okayama', 'JP', 'Okayama International Circuit', { circuit: 'okayama' }],
  ['tsukuba', 'Tsukuba', 'JP', 'Tsukuba Circuit', { circuit: 'tsukuba' }],
  ['autopolis', 'Autopolis', 'JP', 'Autopolis', { circuit: 'autopolis' }],
  ['laguna', 'Laguna Seca', 'US', 'WeatherTech Raceway Laguna Seca', { circuit: 'laguna-seca' }],
  ['cota', 'Circuit of the Americas', 'US', 'Circuit of the Americas', { circuit: 'cota' }],
  ['watkins', 'Watkins Glen', 'US', 'Watkins Glen International', { circuit: 'watkins-glen' }],
  ['roadamerica', 'Road America', 'US', 'Road America', { circuit: 'road-america' }],
  ['roadatlanta', 'Road Atlanta', 'US', 'Michelin Raceway Road Atlanta', { circuit: 'road-atlanta' }],
  ['sebring', 'Sebring', 'US', 'Sebring International Raceway', { circuit: 'sebring' }],
  ['daytona', 'Daytona', 'US', 'Daytona International Speedway', { circuit: 'daytona-road' }],
  ['limerock', 'Lime Rock Park', 'US', 'Lime Rock Park', { circuit: 'lime-rock' }],
  ['indianapolis', 'Indianapolis', 'US', 'Indianapolis Motor Speedway', { circuit: 'indianapolis' }],
  ['miami', 'Miami', 'US', 'Miami International Autodrome', { circuit: 'miami', kind: 'street' }],
  ['lasvegas', 'Las Vegas', 'US', 'Las Vegas Strip Circuit', { circuit: 'las-vegas', kind: 'street' }],
  ['vir', 'Virginia International Raceway', 'US', 'Virginia International Raceway'],
  ['midohio', 'Mid-Ohio', 'US', 'Mid-Ohio Sports Car Course'],
  ['summitpoint', 'Summit Point', 'US', 'Summit Point Motorsports Park'],
  ['charlotte', 'Charlotte Motor Speedway', 'US', 'Charlotte Motor Speedway', { kind: 'oval' }],
  ['snm', 'Southern National Motorsports Park', 'US', 'Southern National Motorsports Park', { kind: 'oval' }],
  ['concord', 'Concord Speedway', 'US', 'Concord Speedway', { kind: 'oval' }],
  ['longbeach', 'Long Beach', 'US', 'Long Beach Street Circuit', { kind: 'street' }],
  ['cleveland', 'Cleveland (Burke Lakefront)', 'US', null, { kind: 'street' }],
  ['fontana', 'Auto Club Speedway (Fontana)', 'US', 'Auto Club Speedway'],
  ['gateway', 'World Wide Technology Raceway (Gateway)', 'US', 'World Wide Technology Raceway'],
  ['mosport', 'Canadian Tire Motorsport Park (Mosport)', 'CA', 'Canadian Tire Motorsport Park'],
  ['montreal', 'Circuit Gilles Villeneuve', 'CA', 'Circuit Gilles Villeneuve', { circuit: 'montreal' }],
  ['mexico', 'Autódromo Hermanos Rodríguez', 'MX', 'Autódromo Hermanos Rodríguez', { circuit: 'mexico' }],
  ['interlagos', 'Interlagos', 'BR', 'Interlagos Circuit', { circuit: 'interlagos' }],
  ['jacarepagua', 'Jacarepaguá', 'BR', 'Autódromo Internacional Nelson Piquet'],
  ['brasilia', 'Brasília', 'BR', 'Autódromo Internacional Nelson Piquet (Brasília)'],
  ['curitiba', 'Curitiba', 'BR', 'Autódromo Internacional de Curitiba'],
  ['goiania', 'Goiânia', 'BR', 'Autódromo Internacional Ayrton Senna (Goiânia)'],
  ['londrina', 'Londrina', 'BR', 'Autódromo Internacional Ayrton Senna (Londrina)'],
  ['cascavel', 'Cascavel', 'BR', null],
  ['campogrande', 'Campo Grande', 'BR', 'Autódromo Internacional Orlando Moura'],
  ['santacruz', 'Santa Cruz do Sul', 'BR', 'Autódromo Internacional de Santa Cruz do Sul'],
  ['taruma', 'Tarumã', 'BR', 'Autódromo Internacional de Tarumã'],
  ['velocitta', 'Velocitta', 'BR', null],
  ['velopark', 'Velopark', 'BR', 'Velopark (Brazil)'],
  ['guapore', 'Guaporé', 'BR', 'Autódromo Internacional de Guaporé'],
  ['curvelo', 'Curvelo', 'BR', 'Circuito dos Cristais'],
  ['salvador', 'Salvador Street Circuit', 'BR', null, { kind: 'street' }],
  ['galeao', 'Galeão Airport', 'BR', null, { kind: 'street' }],
  ['ascurra', 'Ascurra', 'BR', null, { kind: 'rallycross' }],
  ['foz', 'Foz do Iguaçu', 'BR', null, { kind: 'rallycross' }],
  ['granjaviana', 'Granja Viana (kart)', 'BR', null, { kind: 'kart' }],
  ['interlagoskart', 'Interlagos (kart)', 'BR', null, { kind: 'kart' }],
  ['londrinakart', 'Londrina (kart)', 'BR', null, { kind: 'kart' }],
  ['ortona', 'Ortona (kart)', 'BR', null, { kind: 'kart' }],
  ['speedland', 'Speedland (kart)', 'BR', null, { kind: 'kart' }],
  ['buenosaires', 'Buenos Aires (Oscar y Juan Gálvez)', 'AR', 'Autódromo Oscar y Juan Gálvez'],
  ['cordoba', 'Córdoba', 'AR', 'Autódromo Oscar Cabalén'],
  ['termas', 'Termas de Río Hondo', 'AR', 'Autódromo Termas de Río Hondo'],
  ['ibarra', 'Yahuarcocha (Ibarra)', 'EC', 'Autódromo Internacional de Yahuarcocha'],
  ['bathurst', 'Mount Panorama', 'AU', 'Mount Panorama Circuit', { circuit: 'bathurst' }],
  ['phillipisland', 'Phillip Island', 'AU', 'Phillip Island Grand Prix Circuit', { circuit: 'phillip-island' }],
  ['adelaide', 'Adelaide Street Circuit', 'AU', 'Adelaide Street Circuit', { kind: 'street' }],
  ['oranpark', 'Oran Park Raceway', 'AU', 'Oran Park Raceway'],
  ['melbourne', 'Albert Park', 'AU', 'Albert Park Circuit', { circuit: 'melbourne', kind: 'street' }],
  ['rudskogen', 'Rudskogen', 'NO', 'Rudskogen Motorsenter'],
  ['bahrain', 'Bahrain International Circuit', 'BH', 'Bahrain International Circuit', { circuit: 'bahrain' }],
  ['jeddah', 'Jeddah Corniche', 'SA', 'Jeddah Corniche Circuit', { circuit: 'jeddah', kind: 'street' }],
  ['lusail', 'Lusail', 'QA', 'Lusail International Circuit', { circuit: 'losail' }],
  ['yasmarina', 'Yas Marina', 'AE', 'Yas Marina Circuit', { circuit: 'abu-dhabi' }],
  ['baku', 'Baku City Circuit', 'AZ', 'Baku City Circuit', { circuit: 'baku', kind: 'street' }],
  ['shanghai', 'Shanghai International Circuit', 'CN', 'Shanghai International Circuit', { circuit: 'shanghai' }],
  ['singapore', 'Marina Bay', 'SG', 'Marina Bay Street Circuit', { circuit: 'singapore', kind: 'street' }],
  ['monaco', 'Monaco', 'MC', 'Circuit de Monaco', { circuit: 'monaco', kind: 'street' }],
  // Fictional venues shipped by sims
  ['highlands', 'Highlands', undefined, null, { fictional: true }],
  ['blackcat', 'Black Cat County', undefined, null, { fictional: true }],
  ['acdrift', 'Drift (AC)', undefined, null, { fictional: true, kind: 'drift' }],
  ['acdrag', 'Drag strip (AC)', undefined, null, { fictional: true, kind: 'drag' }],
  ['azure', 'Azure Circuit', undefined, null, { fictional: true, kind: 'street' }],
  ['kansai', 'Kansai', undefined, null, { fictional: true }],
  ['gt7-fictional', 'GT7 original circuit', undefined, null, { fictional: true }],
  ['forza-fictional', 'Forza original circuit', undefined, null, { fictional: true }]
]

export const VENUES: LegendVenue[] = ROWS.map(([id, name, country, wiki, extra]) => ({ id, name, country, wiki: wiki ?? undefined, ...extra }))
export const venueById = (id: string) => VENUES.find((v) => v.id === id)
export const wikiUrl = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/').replace(/%3A/g, ':')}`
