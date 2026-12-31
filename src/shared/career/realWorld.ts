// @ts-nocheck
export var REAL_SPONSORS = [{
  id: "rw-halfords",
  name: "Halfords",
  colour: "#f97316",
  retainer: 180,
  minLicenceGrade: 0,
  tier: 1,
  archetype: "retainer",
  level: "grassroots",
  category: "retail",
  logo: "halfords",
  real: true,
  pitch: "The high-street motor store. A small retainer for a car they can point at.",
  objectives: [{
    id: "finish",
    label: "Finish the race",
    pay: 80,
    kind: "top-n",
    n: 16
  }]
}, {
  id: "rw-demon",
  name: "Demon Tweeks",
  colour: "#f97316",
  retainer: 220,
  minLicenceGrade: 1,
  tier: 1,
  archetype: "clean-driver",
  level: "club",
  category: "parts",
  logo: "demon",
  real: true,
  pitch: "Race parts supplier. They pay when the car comes home clean.",
  objectives: [{
    id: "clean3",
    label: "3 clean laps in a row",
    pay: 120,
    kind: "clean-run",
    n: 3
  }]
}, {
  id: "rw-motul",
  name: "Motul",
  colour: "#d71920",
  retainer: 700,
  minLicenceGrade: 2,
  tier: 2,
  archetype: "retainer",
  level: "national",
  category: "oil",
  logo: "motul",
  real: true,
  pitch: "Engine oil partner. Steady money for a full season of starts.",
  objectives: [{
    id: "all",
    label: "Start every round this season",
    pay: 1600,
    kind: "all-rounds",
    n: 0
  }]
}, {
  id: "rw-castrol",
  name: "Castrol",
  colour: "#0b6b3a",
  retainer: 800,
  minLicenceGrade: 2,
  tier: 2,
  archetype: "clean-driver",
  level: "national",
  category: "oil",
  logo: "castrol",
  real: true,
  pitch: "They want clean, tidy races and a car that finishes.",
  objectives: [{
    id: "cleanrace",
    label: "Finish a race with no incidents",
    pay: 900,
    kind: "clean-race",
    n: 0
  }]
}, {
  id: "rw-pirelli",
  name: "Pirelli",
  colour: "#ffd100",
  retainer: 650,
  minLicenceGrade: 2,
  tier: 2,
  archetype: "podium-bonus",
  level: "national",
  category: "tyres",
  logo: "pirelli",
  real: true,
  exclusive: true,
  pitch: "Tyre partner. Modest retainer, stronger money for a podium.",
  objectives: [{
    id: "podium",
    label: "Podium finish",
    pay: 1400,
    kind: "top-n",
    n: 3
  }]
}, {
  id: "rw-brembo",
  name: "Brembo",
  colour: "#c8102e",
  retainer: 1400,
  minLicenceGrade: 3,
  tier: 3,
  archetype: "clean-driver",
  level: "national",
  category: "brakes",
  logo: "brembo",
  real: true,
  pitch: "Brake partner. Clean laps and incident-free finishes pay.",
  objectives: [{
    id: "clean10",
    label: "10 clean laps in a row in a race",
    pay: 1200,
    kind: "clean-run",
    n: 10
  }]
}, {
  id: "rw-sparco",
  name: "Sparco",
  colour: "#e10600",
  retainer: 1100,
  minLicenceGrade: 3,
  tier: 3,
  archetype: "retainer",
  level: "national",
  category: "kit",
  logo: "sparco",
  real: true,
  pitch: "Racewear partner. A steady Expert-tier retainer.",
  objectives: [{
    id: "all",
    label: "Start every round this season",
    pay: 2400,
    kind: "all-rounds",
    n: 0
  }]
}, {
  id: "rw-mobil1",
  name: "Mobil 1",
  colour: "#0b1f4b",
  retainer: 1600,
  minLicenceGrade: 3,
  tier: 3,
  archetype: "podium-bonus",
  level: "international",
  category: "oil",
  logo: "mobil1",
  real: true,
  pitch: "They pay properly when you stand on the podium.",
  objectives: [{
    id: "podium",
    label: "Podium finish",
    pay: 2200,
    kind: "top-n",
    n: 3
  }, {
    id: "win",
    label: "Win the race",
    pay: 4e3,
    kind: "top-n",
    n: 1
  }]
}, {
  id: "rw-bosch",
  name: "Bosch",
  colour: "#e20015",
  retainer: 1300,
  minLicenceGrade: 3,
  tier: 3,
  archetype: "retainer",
  level: "international",
  category: "electronics",
  logo: "bosch",
  real: true,
  pitch: "Electronics partner. Consistent finishes keep the deal alive.",
  objectives: [{
    id: "top5",
    label: "Finish top 5",
    pay: 900,
    kind: "top-n",
    n: 5
  }]
}, {
  id: "rw-shell",
  name: "Shell",
  colour: "#ffd500",
  retainer: 3200,
  minLicenceGrade: 4,
  tier: 4,
  archetype: "retainer",
  level: "international",
  category: "fuel",
  logo: "shell",
  real: true,
  pitch: "Fuel partner at Masters level. A large retainer for a full season.",
  objectives: [{
    id: "all",
    label: "Start every round this season",
    pay: 6e3,
    kind: "all-rounds",
    n: 0
  }]
}, {
  id: "rw-redbull",
  name: "Red Bull",
  colour: "#1e3a8a",
  retainer: 1800,
  minLicenceGrade: 4,
  tier: 4,
  archetype: "podium-bonus",
  level: "international",
  category: "energy",
  logo: "redbull",
  real: true,
  pitch: "Win bonus first. The retainer is secondary.",
  objectives: [{
    id: "win",
    label: "Win the race",
    pay: 9e3,
    kind: "top-n",
    n: 1
  }, {
    id: "podium",
    label: "Podium finish",
    pay: 3500,
    kind: "top-n",
    n: 3
  }]
}, {
  id: "rw-michelin",
  name: "Michelin",
  colour: "#003da5",
  retainer: 2800,
  minLicenceGrade: 4,
  tier: 4,
  archetype: "clean-driver",
  level: "international",
  category: "tyres",
  logo: "michelin",
  real: true,
  exclusive: true,
  pitch: "Endurance tyre partner. Clean stints and finished races.",
  objectives: [{
    id: "cleanrace",
    label: "Finish a race with no incidents",
    pay: 2500,
    kind: "clean-race",
    n: 0
  }]
}, {
  id: "rw-rolex",
  name: "Rolex",
  colour: "#0b3d2e",
  retainer: 3600,
  minLicenceGrade: 4,
  tier: 4,
  archetype: "retainer",
  level: "international",
  category: "watch",
  logo: "rolex",
  real: true,
  pitch: "Timing partner. Masters money for showing up and finishing.",
  objectives: [{
    id: "all",
    label: "Start every round this season",
    pay: 7e3,
    kind: "all-rounds",
    n: 0
  }, {
    id: "top5",
    label: "Finish in the top 5",
    pay: 1800,
    kind: "top-n",
    n: 5
  }]
}, {
  id: "rw-monster",
  name: "Monster Energy",
  colour: "#84cc16",
  retainer: 1500,
  minLicenceGrade: 4,
  tier: 4,
  archetype: "podium-bonus",
  level: "international",
  category: "energy",
  logo: "monster",
  real: true,
  pitch: "Podium partner. The cheque follows the result.",
  objectives: [{
    id: "podium",
    label: "Podium finish",
    pay: 4e3,
    kind: "top-n",
    n: 3
  }]
}];
export var REAL_TEAMS = [{
  id: "rw-akkodis",
  name: "Akkodis ASP",
  colour: "#00a19c",
  series: ["gt3", "endurance", "gt4"],
  minGrade: 3,
  salary: 2800,
  coversEntry: true,
  clause: "Average finish P5 or better in the Mercedes.",
  logo: "akkodis",
  brand: "mercedes",
  carIds: ["rec-gt3-mercedes-amg-gt3-evo", "rec-gt3-mercedes-sls-gt3", "rec-gt4-mercedes-benz-amg-gt4"],
  drivers: ["Raffaele Marciello", "Jules Gounon"],
  real: true
}, {
  id: "rw-craft",
  name: "Craft-Bamboo Racing",
  colour: "#9ca3af",
  series: ["gt3", "endurance"],
  minGrade: 3,
  salary: 2600,
  coversEntry: true,
  clause: "Finish every GT race you start.",
  logo: "craft",
  brand: "mercedes",
  carIds: ["rec-gt3-mercedes-amg-gt3-evo", "rec-gt3-mercedes-sls-gt3"],
  drivers: ["Darryl O’Young", "Prince Jefri Ibrahim"],
  real: true
}, {
  id: "rw-afcorse",
  name: "AF Corse",
  colour: "#f5d000",
  series: ["gt3", "endurance", "supercar"],
  minGrade: 3,
  salary: 3e3,
  coversEntry: true,
  clause: "Podium in the championship.",
  logo: "afcorse",
  brand: "ferrari",
  carIds: ["rec-gt3-ferrari-296-gt3", "rec-gt3-ferrari-488-gt3", "sc-ferrari-488-gtb"],
  drivers: ["Alessandro Pier Guidi", "James Calado"],
  real: true
}, {
  id: "rw-manthey",
  name: "Manthey Racing",
  colour: "#e5e7eb",
  series: ["gt3", "endurance", "gt4"],
  minGrade: 3,
  salary: 3100,
  coversEntry: true,
  clause: "Beat your teammate in the championship.",
  logo: "manthey",
  brand: "porsche",
  carIds: ["rec-gt3-porsche-992-gt3-r", "rec-gt3-porsche-911-gt3-r-2016", "rec-gt4-porsche-cayman-gt4"],
  drivers: ["Kevin Estre", "Michael Christensen"],
  real: true
}, {
  id: "rw-wrt",
  name: "Team WRT",
  colour: "#1c69d4",
  series: ["gt3", "gt4", "endurance"],
  minGrade: 3,
  salary: 2900,
  coversEntry: true,
  clause: "Average finish P5 or better.",
  logo: "wrt",
  brand: "bmw",
  carIds: ["rec-gt3-bmw-m4-gt3", "rec-gt3-bmw-m4-gt3-evo", "rec-gt4-bmw-m4-gt4-evo"],
  drivers: ["Dries Vanthoor", "Charles Weerts"],
  real: true
}, {
  id: "rw-rowe",
  name: "Walkenhorst Motorsport",
  colour: "#1c69d4",
  series: ["gt3", "endurance"],
  minGrade: 3,
  salary: 2500,
  coversEntry: true,
  clause: "No more than 1 DNF in the season.",
  logo: "walkenhorst",
  brand: "bmw",
  carIds: ["rec-gt3-bmw-m4-gt3", "rec-gt3-bmw-m4-gt3-evo"],
  drivers: ["Sheldon van der Linde", "Marco Wittmann"],
  real: true
}, {
  id: "rw-ironlynx",
  name: "Iron Lynx",
  colour: "#f5d000",
  series: ["gt3", "endurance"],
  minGrade: 3,
  salary: 2700,
  coversEntry: true,
  clause: "Finish every race: no DNFs.",
  logo: "ironlynx",
  brand: "lamborghini",
  carIds: ["rec-gt3-lamborghini-huracan-gt3", "rec-gt3-ferrari-488-gt3"],
  drivers: ["Andrea Caldarelli", "Mirko Bortolotti"],
  real: true
}, {
  id: "rw-garage59",
  name: "Garage 59",
  colour: "#ff8000",
  series: ["gt3", "gt4"],
  minGrade: 3,
  salary: 2400,
  coversEntry: true,
  clause: "Average finish P6 or better.",
  logo: "garage59",
  brand: "mclaren",
  carIds: ["rec-gt3-mclaren-720s-gt3", "rec-gt4-mclaren-570s-gt4"],
  drivers: ["Marvin Kirchhöfer", "Benjamin Goethe"],
  real: true
}, {
  id: "rw-pfaff",
  name: "Pfaff Motorsports",
  colour: "#d5001c",
  series: ["gt3", "endurance"],
  minGrade: 3,
  salary: 2550,
  coversEntry: true,
  clause: "Podium at least twice in the season.",
  logo: "pfaff",
  brand: "porsche",
  carIds: ["rec-gt3-porsche-992-gt3-r", "rec-gt3-porsche-911-gt3-r-2016"],
  drivers: ["Laurens Vanthoor", "Matt Campbell"],
  real: true
}, {
  id: "rw-dynamics",
  name: "Team Dynamics",
  colour: "#e10600",
  series: ["touring"],
  minGrade: 2,
  salary: 900,
  coversEntry: true,
  clause: "Average finish P6 or better in touring cars.",
  logo: "dynamics",
  brand: "honda",
  carIds: ["rec-touring-honda-civic-type-r", "rec-touring-honda-accord-btcc"],
  drivers: ["Gordon Shedden", "Matt Neal"],
  real: true
}, {
  id: "rw-wsr",
  name: "West Surrey Racing",
  colour: "#1c69d4",
  series: ["touring"],
  minGrade: 2,
  salary: 950,
  coversEntry: true,
  clause: "Podium in the touring championship.",
  logo: "wsr",
  brand: "bmw",
  carIds: ["rec-touring-bmw-m235i-racing", "tc-audi-tt-cup"],
  drivers: ["Colin Turkington", "Jake Hill"],
  real: true
}, {
  id: "rw-motorbase",
  name: "Motorbase Performance",
  colour: "#1d4ed8",
  series: ["touring"],
  minGrade: 2,
  salary: 880,
  coversEntry: true,
  clause: "Finish every touring round you start.",
  logo: "motorbase",
  brand: "ford",
  carIds: ["rec-touring-ford-mondeo-btcc", "rec-touring-ford-sierra-rs500-cosworth-btcc"],
  drivers: ["Ash Sutton", "Tom Ingram"],
  real: true
}, {
  id: "rw-ferrari-f1",
  name: "Scuderia Ferrari",
  colour: "#dc0000",
  series: ["f1", "f2", "formula"],
  minGrade: 4,
  salary: 7e3,
  coversEntry: true,
  clause: "Podium in the championship.",
  logo: "ferrari",
  brand: "ferrari",
  carIds: ["rec-formula-ferrari-sf-25", "f1-ferrari-sf70h", "f1-ferrari-f2004"],
  drivers: ["Charles Leclerc", "Lewis Hamilton"],
  real: true
}, {
  id: "rw-mercedes-f1",
  name: "Mercedes-AMG Petronas",
  colour: "#00d2be",
  series: ["f1", "formula"],
  minGrade: 4,
  salary: 7200,
  coversEntry: true,
  clause: "Beat your teammate in the championship.",
  logo: "mercedes",
  brand: "mercedes",
  carIds: ["vin-mercedes-w196", "rec-formula-dallara-f2-2018"],
  drivers: ["George Russell", "Kimi Antonelli"],
  real: true
}, {
  id: "rw-redbull-f1",
  name: "Oracle Red Bull Racing",
  colour: "#1e3a8a",
  series: ["f1", "formula"],
  minGrade: 4,
  salary: 7400,
  coversEntry: true,
  clause: "Win the championship.",
  logo: "redbullteam",
  brand: "redbull",
  carIds: ["rec-formula-dallara-f2-2018", "f2-lotus-exos-125-s1"],
  drivers: ["Max Verstappen", "Yuki Tsunoda"],
  real: true
}, {
  id: "rw-mclaren-f1",
  name: "McLaren Formula 1 Team",
  colour: "#ff8000",
  series: ["f1", "formula"],
  minGrade: 4,
  salary: 7100,
  coversEntry: true,
  clause: "Podium in the championship.",
  logo: "mclaren",
  brand: "mclaren",
  carIds: ["rec-formula-dallara-f2-2018", "f2-lotus-exos-125-s1"],
  drivers: ["Lando Norris", "Oscar Piastri"],
  real: true
}];
export var REAL_TEAMMATES = Object.fromEntries(REAL_TEAMS.map(t => [t.id, {
  name: t.drivers[0],
  bio: `${t.name} driver. The team car is a ${t.brand} entry.`
}]));
export var REAL_SERIES = /* @__PURE__ */new Set(["gt3", "gt4", "touring", "endurance", "supercar", "hypercar", "f1", "f2", "f3", "formula"]);
export var REAL_DRIVERS = {
  gt3: ["Raffaele Marciello", "Jules Gounon", "Alessandro Pier Guidi", "James Calado", "Kevin Estre", "Dries Vanthoor", "Charles Weerts", "Sheldon van der Linde", "Marco Wittmann", "Mirko Bortolotti", "Andrea Caldarelli", "Laurens Vanthoor", "Matt Campbell", "Nicki Thiim", "Maro Engel", "Daniel Juncadella", "Robin Frijns", "Kelvin van der Linde", "Ricardo Feller", "Christopher Mies", "Franck Perera", "Jordan Pepper", "Ben Barnicoat", "Alex Albon"],
  gt4: ["Jamie Caroline", "Tom Gamble", "Michael Johnston", "Alain Valente", "Charlie Eastwood", "Matt Topham", "Ian Loggie", "Michael O’Brien", "Sennan Fielding", "Blake Angliss", "Jack Mitchell", "Finlay Hutchison"],
  touring: ["Ash Sutton", "Tom Ingram", "Colin Turkington", "Jake Hill", "Gordon Shedden", "Matt Neal", "Josh Cook", "Dan Cammish", "Tom Chilton", "Aiden Moffat", "Rory Butcher", "Árón Taylor-Smith", "Michael Crees", "Sam Osborne"],
  endurance: ["Sebastien Buemi", "Brendon Hartley", "Kamui Kobayashi", "Mike Conway", "Jose Maria Lopez", "Nyck de Vries", "Stoffel Vandoorne", "Nick Cassidy", "Sebastien Ogier", "Robert Kubica", "Antonio Fuoco", "Miguel Molina", "Earl Bamber", "Neel Jani", "Andre Lotterer"],
  f1: ["Max Verstappen", "Lando Norris", "Oscar Piastri", "Charles Leclerc", "Lewis Hamilton", "George Russell", "Carlos Sainz", "Fernando Alonso", "Lance Stroll", "Pierre Gasly", "Esteban Ocon", "Alex Albon", "Yuki Tsunoda", "Nico Hulkenberg", "Oliver Bearman", "Kimi Antonelli", "Liam Lawson", "Isack Hadjar", "Gabriel Bortoleto", "Franco Colapinto"],
  f2: ["Gabriel Bortoleto", "Isack Hadjar", "Paul Aron", "Zane Maloney", "Kush Maini", "Victor Martins", "Jak Crawford", "Richard Verschoor", "Enzo Fittipaldi", "Josep Maria Marti", "Dennis Hauger", "Roman Stanek"],
  f3: ["Luke Browning", "Arvid Lindblad", "Tim Tramnitz", "Noah Stromsted", "Charlie Wurz", "Santiago Ramos", "Martinius Stenshorne", "Nikola Tsolov", "Laurens van Hoepen", "Callum Voisin", "Tuukka Taponen", "Matias Zagazeta"],
  formula: ["Max Verstappen", "Lando Norris", "Charles Leclerc", "George Russell", "Oscar Piastri", "Lewis Hamilton", "Fernando Alonso", "Carlos Sainz"],
  supercar: ["Jenson Button", "Jimmie Johnson", "Romain Grosjean", "Scott Dixon", "Tony Kanaan", "Helio Castroneves", "Sebastien Bourdais", "Will Power"],
  hypercar: ["Sebastien Buemi", "Brendon Hartley", "Kamui Kobayashi", "Mike Conway", "Earl Bamber", "Neel Jani", "Andre Lotterer", "Nick Cassidy"]
};
export var isRealSeries = series => !!series && REAL_SERIES.has(series);
/** Real drivers first for GT, touring, endurance and single-seaters; fictional names fill any remaining seats. */
export function seasonDriverPool(region, series, fictional) {
  if (!isRealSeries(series)) return fictional;
  const real = REAL_DRIVERS[series] ?? REAL_DRIVERS.gt3;
  const seen = new Set(real);
  const fill = [...fictional.main, ...fictional.extra].filter(n => !seen.has(n));
  const all = [...real, ...fill];
  return {
    main: all.slice(0, 15),
    extra: all.slice(15)
  };
}
export function leagueTeamNames(series, fictional) {
  if (!isRealSeries(series)) return [...fictional];
  const real = REAL_TEAMS.filter(t => t.series.includes(series)).map(t => t.name);
  const seen = new Set(real);
  return [...real, ...fictional.filter(n => !seen.has(n))];
}
export var realTeamById = id => REAL_TEAMS.find(t => t.id === id);
