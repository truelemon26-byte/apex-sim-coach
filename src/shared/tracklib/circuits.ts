// Real-world circuit catalogue used for built-in track lists and for matching names reported by
// sims to a known circuit. Lengths are the published lap lengths of the main/GP layout in metres
// (rounded); they are labelled "published" in the UI and never presented as measured.

export interface Circuit {
  id: string
  name: string
  country: string   // ISO alpha-2
  length?: number   // m, published GP/main layout
  aliases: string[] // extra names/folder ids sims use
  turns?: number
}

const C = (id: string, name: string, country: string, length: number | undefined, aliases: string[] = [], turns?: number): Circuit => ({ id, name, country, length, aliases, turns })

export const CIRCUITS: Circuit[] = [
  C('brands-indy', 'Brands Hatch Indy', 'GB', 1929, ['brands hatch indy', 'brands indy', 'brandshatch indy'], 6),
  C('brands-gp', 'Brands Hatch GP', 'GB', 3908, ['brands hatch', 'brands_hatch', 'ks_brands_hatch', 'brands hatch circuit', 'brands hatch gp'], 9),
  C('silverstone', 'Silverstone', 'GB', 5891, ['silverstone circuit', 'ks_silverstone', 'silverstone gp', 'silverstone grand prix'], 18),
  C('donington', 'Donington Park', 'GB', 4020, ['donington park racing circuit', 'donington_park'], 12),
  C('oulton', 'Oulton Park', 'GB', 4307, ['oulton_park', 'oulton park circuit'], 17),
  C('snetterton', 'Snetterton', 'GB', 4779, ['snetterton circuit', 'snetterton 300'], 12),
  C('cadwell', 'Cadwell Park', 'GB', 3480, ['cadwell park circuit']),
  C('thruxton', 'Thruxton', 'GB', 3792, ['thruxton circuit']),
  C('monza', 'Monza', 'IT', 5793, ['autodromo nazionale monza', 'ks_monza', 'monza gp'], 11),
  C('imola', 'Imola', 'IT', 4909, ['autodromo enzo e dino ferrari', 'ks_imola', 'autodromo internazionale enzo e dino ferrari'], 19),
  C('mugello', 'Mugello', 'IT', 5245, ['autodromo internazionale del mugello', 'ks_mugello'], 15),
  C('misano', 'Misano', 'IT', 4226, ['misano world circuit marco simoncelli', 'misano world circuit'], 16),
  C('vallelunga', 'Vallelunga', 'IT', 4085, ['ks_vallelunga', 'autodromo di vallelunga']),
  C('spa', 'Spa-Francorchamps', 'BE', 7004, ['circuit de spa-francorchamps', 'spa francorchamps', 'ks_spa', 'spa'], 19),
  C('zolder', 'Zolder', 'BE', 4011, ['circuit zolder', 'circuit heusden-zolder'], 10),
  C('nurburgring-gp', 'Nürburgring GP', 'DE', 5148, ['nurburgring', 'nürburgring grand-prix-strecke', 'ks_nurburgring', 'nurburgring gp'], 15),
  C('nordschleife', 'Nürburgring Nordschleife', 'DE', 20832, ['nordschleife', 'ks_nordschleife', 'nurburgring nordschleife', 'nurburgring_24h', 'green hell'], 154),
  C('hockenheim', 'Hockenheimring', 'DE', 4574, ['hockenheimring baden-württemberg', 'hockenheim'], 17),
  C('red-bull-ring', 'Red Bull Ring', 'AT', 4318, ['red_bull_ring', 'spielberg', 'austria', 'ks_red_bull_ring'], 10),
  C('zandvoort', 'Zandvoort', 'NL', 4259, ['circuit zandvoort', 'ks_zandvoort'], 14),
  C('paul-ricard', 'Paul Ricard', 'FR', 5842, ['paul_ricard', 'circuit paul ricard', 'le castellet'], 15),
  C('le-mans', 'Le Mans (Circuit de la Sarthe)', 'FR', 13626, ['circuit des 24 heures du mans', 'la sarthe', 'le mans'], 38),
  C('barcelona', 'Barcelona-Catalunya', 'ES', 4657, ['circuit de barcelona catalunya', 'catalunya', 'ks_barcelona', 'montmelo'], 14),
  C('valencia', 'Valencia (Ricardo Tormo)', 'ES', 4005, ['circuit ricardo tormo', 'valencia'], 14),
  C('portimao', 'Portimão', 'PT', 4653, ['algarve international circuit', 'portimao'], 15),
  C('hungaroring', 'Hungaroring', 'HU', 4381, ['hungary'], 14),
  C('kyalami', 'Kyalami', 'ZA', 4522, ['kyalami grand prix circuit'], 16),
  C('suzuka', 'Suzuka', 'JP', 5807, ['suzuka international racing course', 'suzuka circuit'], 18),
  C('fuji', 'Fuji Speedway', 'JP', 4563, ['fuji international speedway'], 16),
  C('okayama', 'Okayama', 'JP', 3703, ['okayama international circuit']),
  C('tsukuba', 'Tsukuba', 'JP', 2045, ['tsukuba circuit']),
  C('autopolis', 'Autopolis', 'JP', 4674, ['autopolis international racing course']),
  C('laguna-seca', 'Laguna Seca', 'US', 3602, ['weathertech raceway laguna seca', 'laguna_seca', 'ks_laguna_seca', 'mazda raceway laguna seca'], 11),
  C('cota', 'Circuit of the Americas', 'US', 5513, ['circuit of the americas', 'texas', 'austin'], 20),
  C('watkins-glen', 'Watkins Glen', 'US', 5552, ['watkins glen international', 'watkinsglen'], 11),
  C('road-america', 'Road America', 'US', 6515, [], 14),
  C('road-atlanta', 'Road Atlanta', 'US', 4088, ['michelin raceway road atlanta'], 12),
  C('sebring', 'Sebring', 'US', 6019, ['sebring international raceway'], 17),
  C('daytona-road', 'Daytona Road Course', 'US', 5729, ['daytona international speedway road course', 'daytona'], 12),
  C('lime-rock', 'Lime Rock Park', 'US', 2462, []),
  C('indianapolis', 'Indianapolis Road Course', 'US', undefined, ['indianapolis motor speedway', 'indianapolis']),
  C('miami', 'Miami', 'US', 5412, ['miami international autodrome']),
  C('las-vegas', 'Las Vegas', 'US', 6201, ['las vegas strip circuit']),
  C('montreal', 'Circuit Gilles Villeneuve', 'CA', 4361, ['montreal', 'circuit gilles-villeneuve']),
  C('mexico', 'Autódromo Hermanos Rodríguez', 'MX', 4304, ['mexico', 'mexico city']),
  C('interlagos', 'Interlagos', 'BR', 4309, ['autodromo jose carlos pace', 'brazil', 'sao paulo']),
  C('bathurst', 'Mount Panorama', 'AU', 6213, ['mount_panorama', 'mount panorama circuit', 'bathurst'], 23),
  C('phillip-island', 'Phillip Island', 'AU', 4445, ['phillip island grand prix circuit']),
  C('melbourne', 'Albert Park', 'AU', 5278, ['melbourne', 'albert park circuit']),
  C('bahrain', 'Bahrain International Circuit', 'BH', 5412, ['sakhir', 'sakhir (bahrain)', 'bahrain']),
  C('jeddah', 'Jeddah Corniche', 'SA', 6174, ['jeddah']),
  C('losail', 'Lusail', 'QA', 5419, ['losail', 'lusail international circuit']),
  C('abu-dhabi', 'Yas Marina', 'AE', 5281, ['abu dhabi', 'yas marina circuit']),
  C('baku', 'Baku City Circuit', 'AZ', 6003, ['baku']),
  C('shanghai', 'Shanghai International Circuit', 'CN', 5451, ['shanghai']),
  C('singapore', 'Marina Bay', 'SG', 4940, ['singapore', 'marina bay street circuit']),
  C('monaco', 'Monaco', 'MC', 3337, ['circuit de monaco']),
  C('sochi', 'Sochi Autodrom', 'RU', 5848, ['sochi']),
  C('hanoi', 'Hanoi', 'VN', 5607, ['hanoi street circuit'])
]

export const circuitById = (id: string) => CIRCUITS.find((c) => c.id === id)

// Built-in lists for sims whose installs can't be scanned (console, encrypted or no per-track folders).
export const BUILTIN_LISTS: Partial<Record<string, { note: string; tracks: { circuit?: string; name: string; aliases?: string[] }[] }>> = {
  f1: {
    note: 'F1 games ship a fixed calendar — listed from the game’s track IDs.',
    tracks: [
      ['melbourne', 'Melbourne'], ['paul-ricard', 'Paul Ricard'], ['shanghai', 'Shanghai'], ['bahrain', 'Sakhir (Bahrain)'], ['barcelona', 'Catalunya'], ['monaco', 'Monaco'],
      ['montreal', 'Montreal'], ['silverstone', 'Silverstone'], ['hockenheim', 'Hockenheim'], ['hungaroring', 'Hungaroring'], ['spa', 'Spa'], ['monza', 'Monza'],
      ['singapore', 'Singapore'], ['suzuka', 'Suzuka'], ['abu-dhabi', 'Abu Dhabi'], ['cota', 'Texas'], ['interlagos', 'Brazil'], ['red-bull-ring', 'Austria'],
      ['mexico', 'Mexico'], ['baku', 'Baku'], ['zandvoort', 'Zandvoort'], ['imola', 'Imola'], ['portimao', 'Portimão'], ['jeddah', 'Jeddah'], ['miami', 'Miami'],
      ['las-vegas', 'Las Vegas'], ['losail', 'Losail']
    ].map(([circuit, name]) => ({ circuit, name }))
  },
  acc: {
    note: 'ACC tracks are packed in the game archive, so the official list is built in (incl. DLC).',
    tracks: [
      ['monza', 'monza'], ['zolder', 'zolder'], ['brands-gp', 'brands_hatch'], ['silverstone', 'silverstone'], ['paul-ricard', 'paul_ricard'], ['misano', 'misano'],
      ['spa', 'spa'], ['nurburgring-gp', 'nurburgring'], ['barcelona', 'barcelona'], ['hungaroring', 'hungaroring'], ['zandvoort', 'zandvoort'], ['kyalami', 'kyalami'],
      ['bathurst', 'mount_panorama'], ['suzuka', 'suzuka'], ['laguna-seca', 'laguna_seca'], ['imola', 'imola'], ['oulton', 'oulton_park'], ['donington', 'donington'],
      ['snetterton', 'snetterton'], ['cota', 'cota'], ['indianapolis', 'indianapolis'], ['watkins-glen', 'watkins_glen'], ['valencia', 'valencia'], ['red-bull-ring', 'red_bull_ring'],
      ['nordschleife', 'nurburgring_24h']
    ].map(([circuit, folder]) => ({ circuit, name: folder, aliases: [folder] }))
  },
  gt7: {
    note: 'GT7 runs on PlayStation, so there’s nothing to scan. Its telemetry doesn’t include the track name either — sessions are matched by lap length.',
    tracks: [
      ['brands-gp', 'Brands Hatch'], ['spa', 'Spa-Francorchamps'], ['nordschleife', 'Nürburgring Nordschleife'], ['nurburgring-gp', 'Nürburgring GP'], ['monza', 'Monza'],
      ['suzuka', 'Suzuka'], ['fuji', 'Fuji'], ['tsukuba', 'Tsukuba'], ['autopolis', 'Autopolis'], ['laguna-seca', 'Laguna Seca'], ['watkins-glen', 'Watkins Glen'],
      ['road-atlanta', 'Road Atlanta'], ['daytona-road', 'Daytona'], ['le-mans', 'Le Mans'], ['interlagos', 'Interlagos'], ['bathurst', 'Mount Panorama'],
      ['red-bull-ring', 'Red Bull Ring'], ['barcelona', 'Barcelona-Catalunya'], ['abu-dhabi', 'Yas Marina'], ['montreal', 'Gilles Villeneuve'],
      ['', 'Deep Forest Raceway'], ['', 'Trial Mountain'], ['', 'Dragon Trail'], ['', 'High Speed Ring'], ['', 'Grand Valley'], ['', 'Kyoto Driving Park'],
      ['', 'Lake Maggiore'], ['', 'Alsace'], ['', 'Sardegna Road Track'], ['', 'Tokyo Expressway'], ['', 'Broad Bean Raceway'], ['', 'Blue Moon Bay Speedway']
    ].map(([circuit, name]) => ({ circuit: circuit || undefined, name }))
  },
  forza: {
    note: 'Forza Motorsport tracks are locked inside the game package — listed from the game’s circuit roster.',
    tracks: [
      ['', 'Maple Valley'], ['suzuka', 'Suzuka'], ['mugello', 'Mugello'], ['', 'Hakone'], ['kyalami', 'Kyalami'], ['laguna-seca', 'Laguna Seca'], ['silverstone', 'Silverstone'],
      ['spa', 'Spa-Francorchamps'], ['nurburgring-gp', 'Nürburgring'], ['road-america', 'Road America'], ['road-atlanta', 'Road Atlanta'], ['watkins-glen', 'Watkins Glen'],
      ['le-mans', 'Le Mans'], ['lime-rock', 'Lime Rock'], ['', 'Grand Oak Raceway'], ['', 'Virginia International Raceway'], ['', 'Eaglerock Speedway'],
      ['indianapolis', 'Indianapolis'], ['sebring', 'Sebring'], ['', 'Mid-Ohio'], ['abu-dhabi', 'Yas Marina'], ['barcelona', 'Barcelona-Catalunya'],
      ['brands-gp', 'Brands Hatch'], ['daytona-road', 'Daytona'], ['hockenheim', 'Hockenheim'], ['bathurst', 'Mount Panorama']
    ].map(([circuit, name]) => ({ circuit: circuit || undefined, name }))
  },
  iracing: {
    note: 'iRacing content you own is scanned from the tracks folder; when the folder isn’t found, the popular free/base tracks are listed.',
    tracks: [
      ['lime-rock', 'Lime Rock Park'], ['laguna-seca', 'WeatherTech Raceway at Laguna Seca'], ['okayama', 'Okayama International Circuit'], ['', 'Summit Point Raceway'],
      ['', 'Charlotte Motor Speedway'], ['', 'Daytona International Speedway'], ['', 'Oran Park Raceway'], ['tsukuba', 'Tsukuba Circuit'], ['road-atlanta', 'Road Atlanta'],
      ['', 'Virginia International Raceway'], ['', 'Southern National Motorsports Park'], ['', 'Concord Speedway'], ['', 'Rudskogen Motorsenter'],
      ['spa', 'Circuit de Spa-Francorchamps'], ['monza', 'Autodromo Nazionale Monza'], ['silverstone', 'Silverstone Circuit'], ['brands-gp', 'Brands Hatch Circuit'],
      ['donington', 'Donington Park Racing Circuit'], ['oulton', 'Oulton Park Circuit'], ['snetterton', 'Snetterton Circuit'], ['suzuka', 'Suzuka International Racing Course'],
      ['nordschleife', 'Nürburgring Nordschleife'], ['nurburgring-gp', 'Nürburgring Grand-Prix-Strecke'], ['watkins-glen', 'Watkins Glen International'],
      ['road-america', 'Road America'], ['sebring', 'Sebring International Raceway'], ['bathurst', 'Mount Panorama Circuit'], ['zandvoort', 'Circuit Zandvoort'],
      ['imola', 'Autodromo Internazionale Enzo e Dino Ferrari'], ['red-bull-ring', 'Red Bull Ring'], ['barcelona', 'Circuit de Barcelona Catalunya'], ['fuji', 'Fuji International Speedway']
    ].map(([circuit, name]) => ({ circuit: circuit || undefined, name }))
  }
}
