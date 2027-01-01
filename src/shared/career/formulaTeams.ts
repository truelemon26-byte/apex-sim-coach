// @ts-nocheck
export var style = (aggression, smoothness, braking, trailBraking, consistency, racecraft) => ({
  aggression,
  smoothness,
  braking,
  trailBraking,
  consistency,
  racecraft
});
export var target$1 = (championshipPosition, averageFinish, podiums, beatTeammate, label) => ({
  championshipPosition,
  averageFinish,
  podiums,
  beatTeammate,
  label
});
export var FORMULA_TIER_DEFAULTS = {
  f1: {
    1: {
      salary: {
        min: 9e3,
        max: 14e3
      },
      bonuses: {
        podium: 2500,
        win: 6e3,
        title: 4e4
      },
      requirements: {
        experience: 70,
        reputation: 65
      },
      target: target$1(2, 3, 8, true, "Fight for the championship: finish P2 or better and beat your teammate.")
    },
    2: {
      salary: {
        min: 6500,
        max: 9500
      },
      bonuses: {
        podium: 1800,
        win: 4e3,
        title: 25e3
      },
      requirements: {
        experience: 55,
        reputation: 50
      },
      target: target$1(5, 6, 3, true, "Finish in the top 5 of the championship and beat your teammate.")
    },
    3: {
      salary: {
        min: 4500,
        max: 7e3
      },
      bonuses: {
        podium: 1200,
        win: 2500,
        title: 15e3
      },
      requirements: {
        experience: 40,
        reputation: 35
      },
      target: target$1(8, 9, 1, false, "Score regular points and finish in the top 8 of the championship.")
    },
    4: {
      salary: {
        min: 3e3,
        max: 5e3
      },
      bonuses: {
        podium: 800,
        win: 1800,
        title: 1e4
      },
      requirements: {
        experience: 25,
        reputation: 20
      },
      target: target$1(12, 13, 0, false, "Finish races, beat your teammate when you can and stay in the top 12.")
    }
  },
  f2: {
    1: {
      salary: {
        min: 3e3,
        max: 4500
      },
      bonuses: {
        podium: 700,
        win: 1500,
        title: 9e3
      },
      requirements: {
        experience: 45,
        reputation: 40
      },
      target: target$1(3, 4, 4, true, "Challenge for the title: finish in the top 3 and beat your teammate.")
    },
    2: {
      salary: {
        min: 2200,
        max: 3400
      },
      bonuses: {
        podium: 500,
        win: 1100,
        title: 6500
      },
      requirements: {
        experience: 32,
        reputation: 28
      },
      target: target$1(6, 7, 2, true, "Finish in the top 6 of the championship and beat your teammate.")
    },
    3: {
      salary: {
        min: 1500,
        max: 2500
      },
      bonuses: {
        podium: 350,
        win: 800,
        title: 4500
      },
      requirements: {
        experience: 20,
        reputation: 18
      },
      target: target$1(10, 10, 1, false, "Score points regularly and finish in the top 10.")
    },
    4: {
      salary: {
        min: 900,
        max: 1700
      },
      bonuses: {
        podium: 250,
        win: 550,
        title: 3e3
      },
      requirements: {
        experience: 8,
        reputation: 5
      },
      target: target$1(15, 14, 0, false, "Finish races and learn the car; points are a bonus.")
    }
  },
  f3: {
    1: {
      salary: {
        min: 1400,
        max: 2200
      },
      bonuses: {
        podium: 300,
        win: 650,
        title: 4e3
      },
      requirements: {
        experience: 25,
        reputation: 22
      },
      target: target$1(3, 5, 3, true, "Challenge for the title: finish in the top 3 and beat your teammate.")
    },
    2: {
      salary: {
        min: 1e3,
        max: 1600
      },
      bonuses: {
        podium: 220,
        win: 480,
        title: 2800
      },
      requirements: {
        experience: 15,
        reputation: 12
      },
      target: target$1(7, 8, 1, false, "Finish in the top 7 of the championship.")
    },
    3: {
      salary: {
        min: 650,
        max: 1150
      },
      bonuses: {
        podium: 150,
        win: 330,
        title: 1900
      },
      requirements: {
        experience: 6,
        reputation: 5
      },
      target: target$1(12, 12, 0, false, "Score points and finish in the top 12.")
    },
    4: {
      salary: {
        min: 350,
        max: 750
      },
      bonuses: {
        podium: 100,
        win: 220,
        title: 1200
      },
      requirements: {
        experience: 0,
        reputation: 0
      },
      target: target$1(18, 16, 0, false, "Finish races cleanly and build experience.")
    }
  }
};
/** Exact SP Mod F1 2026 Assetto Corsa car folders per F1 career team (F1 career mode only; never in the dealership). */
export var F1_2026_SPMOD_TEAM_FOLDERS = {
  "f1-mercedes": "f1_2026_w17",
  "f1-mclaren": "f1_2026_mcl40",
  "f1-redbull": "f1_2026_rb22",
  "f1-ferrari": "f1_2026_sf26b",
  "f1-racingbulls": "f1_2026_vcarb03",
  "f1-williams": "f1_2026_fw48",
  "f1-astonmartin": "f1_2026_amr26b",
  "f1-alpine": "f1_2026_a526B",
  "f1-haas": "f1_2026_vf26",
  "f1-audi": "f1_2026_r26",
  "f1-cadillac": "f1_2026_mac26"
};
export var F1_2026_SPMOD_FOLDERS = new Set([
  ...Object.values(F1_2026_SPMOD_TEAM_FOLDERS).map(f => f.toLowerCase()),
  "f1_2026_sf26"
]);
export var isF12026SpModFolder = folder => typeof folder === "string" && F1_2026_SPMOD_FOLDERS.has(folder.trim().toLowerCase());
export var f1Car = (name, archives, modelPatterns, skinPatterns, author = "SP Mod") => ({
  kind: "team",
  name,
  author,
  archives,
  modelPatterns,
  skinPatterns,
  fallbackCarIds: []
});
/** F2 spec car: Dallara F2 2024. The catalogue's Dallara F2 2018 is the fallback until a 2024 car is installed. */
export var f2Car = (team, skinPatterns) => ({
  kind: "spec",
  name: "Formula 2 Spec (" + team + ")",
  archives: ["asw-f2-2024.zip", "asw-formula-3-1.zip", "asw-formula-argentina-20.zip", "asw-formula-nacional-2025.zip", "asw-formula-3-metropolitana.rar", "F2_2024_THS_v1.0.rar"],
  modelPatterns: ["f2_2024", "dallara224", "ks_formula_3", "reg_f3metro", "dallara.*f2.*20(2[4-9])", "f2.*2024", "dallara.*f3", "f3.*2025", "formula_argentina_2_0", "idm_crespi_tulia_27_fnacional", "dallara_f2", "formula.?3.*dallara"],
  skinPatterns,
  fallbackCarIds: ["rec-formula-dallara-f2-2018", "f2-lotus-exos-125-s1"]
});
/** F3 spec car: Dallara F3 2025. Catalogue F3 cars are the fallback until a Dallara F3 is installed. */
export var f3Car = (team, skinPatterns) => ({
  kind: "spec",
  name: "Formula 3 Spec (" + team + ")",
  archives: ["asw-f2-2024.zip", "asw-formula-3-1.zip", "asw-formula-argentina-20.zip", "asw-formula-nacional-2025.zip", "asw-formula-3-metropolitana.rar", "F2_2024_THS_v1.0.rar"],
  modelPatterns: ["f2_2024", "dallara224", "ks_formula_3", "reg_f3metro", "dallara.*f2.*20(2[4-9])", "f2.*2024", "dallara.*f3", "f3.*2025", "formula_argentina_2_0", "idm_crespi_tulia_27_fnacional", "dallara_f2", "formula.?3.*dallara"],
  skinPatterns,
  fallbackCarIds: ["f3-tatuus-fa01", "f3-lotus-exos-125", "mod-formula-3-metro"]
});
export var F1$1 = [{
  id: "f1-mercedes",
  name: "Mercedes-AMG Petronas F1 Team",
  shortName: "Mercedes",
  brand: "Mercedes",
  colour: "#00d2be",
  tier: 1,
  preferredStyle: style(55, 80, 55, 60, 85, 75),
  preferredAttitude: "professional",
  philosophy: "Data-led and methodical: clean execution, tyre management and a calm, professional public image.",
  drivers: ["Kimi Antonelli","George Russell"],
  car: f1Car("Mercedes-AMG F1 W17", ["F1 2026 W17 v1.5.rar", "asw-mercedes_2025.7z", "asw-f1-2026-mercedes-amg-w17-e-performance.zip"], ["^f1_2026_w17(?:\\s|$)", "f1_mercedes_202[5-9]", "mercedes_w17", "mercedes.*w17", "(^|[^a-z])w17([^0-9]|$)", "mercedes.*202[5-9]"], ["antonelli", "russell", "mercedes", "petronas"], "SP Mod")
}, {
  id: "f1-mclaren",
  name: "McLaren Mastercard F1 Team",
  shortName: "McLaren",
  brand: "McLaren",
  colour: "#ff8000",
  tier: 1,
  preferredStyle: style(60, 78, 60, 65, 82, 80),
  preferredAttitude: "loyal-team-player",
  philosophy: "Papaya rules: two equal drivers, fair racing between teammates and a collaborative, engineering-first culture.",
  drivers: ["Lando Norris","Oscar Piastri"],
  car: f1Car("McLaren MCL40", ["F1 2026 MCL40 v1.4.rar", "asw-f1-2025-mclaren-mcl39.zip"], ["^f1_2026_mcl40(?:\\s|$)", "mclaren_mcl39", "mcl39", "mclaren.*mcl3"], ["norris", "piastri", "mclaren"], "SP Mod")
}, {
  id: "f1-redbull",
  name: "Oracle Red Bull Racing",
  shortName: "Red Bull",
  brand: "Red Bull",
  colour: "#1e3a8a",
  tier: 1,
  preferredStyle: style(85, 60, 85, 55, 75, 85),
  preferredAttitude: "confident",
  philosophy: "Aggressive, high-commitment driving built around a lead driver; relentless standards and fast, decisive strategy.",
  drivers: ["Max Verstappen","Isack Hadjar"],
  car: f1Car("Red Bull RB22", ["F1 2026 RB22 v1.4.rar", "red_bull_rb21.rar"], ["^f1_2026_rb22(?:\\s|$)", "red_bull_rb2", "rb2[1-9]", "red.?bull.*rb"], ["verstappen", "hadjar", "red.?bull", "oracle"], "SP Mod")
}, {
  id: "f1-ferrari",
  name: "Scuderia Ferrari HP",
  shortName: "Ferrari",
  brand: "Ferrari",
  colour: "#dc0000",
  tier: 1,
  preferredStyle: style(70, 68, 70, 60, 72, 78),
  preferredAttitude: "confident",
  philosophy: "Passionate racing heritage with huge expectation: bold qualifying pace, racecraft and pride in the Scuderia.",
  drivers: ["Charles Leclerc","Lewis Hamilton"],
  car: f1Car("Ferrari SF-26", ["F1 2026 SF-26b.rar", "F1 2026 SF-26 v1.5.rar", "asw-f1-2025-ferrari-sf-25.zip"], ["^f1_2026_sf26b(?:\\s|$)", "^f1_2026_sf26(?:\\s|$)", "ferrari_sf[-_ ]?25", "sf[-_ ]?25", "ferrari.*sf[-_ ]?2[4-9]", "sf[-_ ]?24"], ["leclerc", "hamilton", "ferrari"], "SP Mod")
}, {
  id: "f1-racingbulls",
  name: "Visa Cash App Racing Bulls F1 Team",
  shortName: "Racing Bulls",
  brand: "Racing Bulls",
  colour: "#6692ff",
  tier: 2,
  preferredStyle: style(78, 58, 75, 50, 65, 72),
  preferredAttitude: "confident",
  philosophy: "Red Bull junior team: bold, attacking young drivers who take chances and learn fast.",
  drivers: ["Liam Lawson","Arvid Lindblad"],
  car: f1Car("Racing Bulls VCARB 03", ["F1 2026 VCARB03.rar"], ["^f1_2026_vcarb03(?:\\s|$)", "racing.?bulls", "vcarb", "alphatauri", "(^|[^a-z])rb(?!2[1-9])"], ["lawson", "lindblad", "racing.?bulls", "visa", "cash.?app"], "SP Mod")
}, {
  id: "f1-williams",
  name: "Atlassian Williams F1 Team",
  shortName: "Williams",
  brand: "Williams",
  colour: "#1868db",
  tier: 3,
  preferredStyle: style(55, 72, 55, 60, 78, 70),
  preferredAttitude: "professional",
  philosophy: "Rebuilding independent team: disciplined racecraft, consistency and steady development.",
  drivers: ["Alexander Albon","Carlos Sainz Jr."],
  car: f1Car("Williams FW48", ["F1 2026 FW48 v1.1.rar", "asw-f1-2025-williams-fw47.zip"], ["^f1_2026_fw48(?:\\s|$)", "fw4[7-9]", "williams.*fw"], ["albon", "sainz", "williams", "atlassian"], "SP Mod")
}, {
  id: "f1-astonmartin",
  name: "Aston Martin Aramco F1 Team",
  shortName: "Aston Martin",
  brand: "Aston Martin",
  colour: "#229971",
  tier: 3,
  preferredStyle: style(58, 74, 58, 62, 76, 72),
  preferredAttitude: "professional",
  philosophy: "Factory project aiming upward: technical feedback, consistency and measured racecraft.",
  drivers: ["Fernando Alonso","Lance Stroll"],
  car: f1Car("Aston Martin AMR26", ["F1 2026 AMR26 v2.rar", "asw-f1-2025-aston-martin-amr25.zip"], ["^f1_2026_amr26b(?:\\s|$)", "^f1_2026_amr26(?:\\s|$)", "amr2[5-9]", "aston.*amr"], ["alonso", "stroll", "aston", "aramco"], "SP Mod")
}, {
  id: "f1-alpine",
  name: "BWT Alpine F1 Team",
  shortName: "Alpine",
  brand: "Alpine",
  colour: "#ff87bc",
  tier: 3,
  preferredStyle: style(65, 66, 62, 58, 70, 72),
  preferredAttitude: "loyal-team-player",
  philosophy: "Works team that values clean execution, teamwork and opportunistic results on the right weekends.",
  drivers: ["Pierre Gasly","Franco Colapinto"],
  car: f1Car("Alpine A526", ["F1 2026 A526B.rar", "asw-f1-2026-alpine-a526b.rar", "asw-pack-f1-2024-alpine-a524.zip"], ["^f1_2026_a526b(?:\\s|$)", "f1_2026_a526", "a526", "alpine.*a526", "alpine_a524", "a524"], ["gasly", "colapinto", "alpine", "bwt"], "SP Mod")
}, {
  id: "f1-haas",
  name: "TGR Haas F1 Team",
  shortName: "Haas",
  brand: "Haas",
  colour: "#b6babd",
  tier: 4,
  preferredStyle: style(68, 60, 65, 52, 66, 68),
  preferredAttitude: "outspoken",
  philosophy: "Lean independent team: opportunistic strategy, robust racers and straight talking.",
  drivers: ["Oliver Bearman","Esteban Ocon"],
  car: f1Car("Haas VF-26", ["F1_2026_VF26_v1.2.rar", "asw-f1-2025-haas-vf-25.zip"], ["^f1_2026_vf26(?:\\s|$)", "vf[-_ ]?2[5-9]", "haas.*vf"], ["bearman", "ocon", "haas"], "SP Mod")
}, {
  id: "f1-audi",
  name: "Audi Revolut F1 Team",
  shortName: "Audi",
  brand: "Audi",
  colour: "#f50537",
  tier: 4,
  preferredStyle: style(55, 75, 55, 60, 78, 68),
  preferredAttitude: "professional",
  philosophy: "Manufacturer project building for the long term: structured development, consistency and composure.",
  drivers: ["Nico Hülkenberg","Gabriel Bortoleto"],
  car: f1Car("Audi R26", ["F1 2026 R26 v1.2.rar", "asw-f1-2026-audi-fom.rar"], ["^f1_2026_r26(?:\\s|$)", "f1_2026_audi", "audi.*fom", "audi.*f1", "f1.*audi"], ["hulkenberg", "bortoleto", "audi", "revolut"], "SP Mod")
}, {
  id: "f1-cadillac",
  name: "Cadillac Formula 1 Team",
  shortName: "Cadillac",
  brand: "Cadillac",
  colour: "#d4af37",
  tier: 4,
  preferredStyle: style(62, 68, 60, 55, 72, 70),
  preferredAttitude: "confident",
  philosophy: "New American works entry: ambitious, bold and building experience from the back of the grid.",
  drivers: ["Sergio Pérez","Valtteri Bottas"],
  car: f1Car("Cadillac MAC-26", ["F1 2026 MAC26.rar", "asw-grand-prix-2026-cad26.zip"], ["^f1_2026_mac26(?:\\s|$)", "gp_2026_cad26", "cad26", "cadillac"], ["perez", "bottas", "cadillac"], "SP Mod")
}];
export var F2 = [{
  id: "f2-prema",
  name: "PREMA Racing",
  shortName: "PREMA",
  brand: "PREMA",
  colour: "#d71920",
  tier: 1,
  preferredStyle: style(70, 72, 68, 60, 80, 80),
  preferredAttitude: "professional",
  philosophy: "Benchmark junior team: relentless preparation, race-winning pace and high expectations.",
  drivers: ["Sebastián Montoya","Mari Boya"],
  car: f2Car("PREMA Racing", ["prema"])
}, {
  id: "f2-campos",
  name: "Campos Racing",
  shortName: "Campos",
  brand: "Campos",
  colour: "#f5c400",
  tier: 1,
  preferredStyle: style(68, 70, 66, 58, 78, 76),
  preferredAttitude: "confident",
  philosophy: "Reigning teams' champion: aggressive racecraft and belief in young, fast drivers.",
  drivers: ["Noel León","Nikola Tsolov"],
  car: f2Car("Campos Racing", ["campos"])
}, {
  id: "f2-invicta",
  name: "Invicta Racing",
  shortName: "Invicta",
  brand: "Invicta",
  colour: "#111827",
  tier: 1,
  preferredStyle: style(66, 72, 64, 60, 80, 78),
  preferredAttitude: "professional",
  philosophy: "Former teams' champion: consistent weekends, strong strategy and polished racecraft.",
  drivers: ["Rafael Câmara","Joshua Dürksen"],
  car: f2Car("Invicta Racing", ["invicta", "redbulljuniorteam", "f3_evolution"])
}, {
  id: "f2-rodin",
  name: "Rodin Motorsport",
  shortName: "Rodin",
  brand: "Rodin",
  colour: "#0b3d91",
  tier: 2,
  preferredStyle: style(72, 66, 70, 56, 74, 78),
  preferredAttitude: "confident",
  philosophy: "Drivers' champion team: attacking racers who fight for wins.",
  drivers: ["Martinius Stenshorne","Alex Dunne"],
  car: f2Car("Rodin Motorsport", ["rodin", "carlin"])
}, {
  id: "f2-hitech",
  name: "Hitech",
  shortName: "Hitech",
  brand: "Hitech",
  colour: "#00a3e0",
  tier: 2,
  preferredStyle: style(64, 70, 62, 58, 74, 72),
  preferredAttitude: "professional",
  philosophy: "Engineering-led team: technical feedback, tyre management and steady points.",
  drivers: ["Ritomo Miyata","Colton Herta"],
  car: f2Car("Hitech", ["hitech", "hitech.?gp", "rs_racing"])
}, {
  id: "f2-art",
  name: "ART Grand Prix",
  shortName: "ART",
  brand: "ART",
  colour: "#e10600",
  tier: 2,
  preferredStyle: style(62, 74, 60, 62, 78, 74),
  preferredAttitude: "professional",
  philosophy: "Historic junior team: methodical development and consistent racecraft.",
  drivers: ["Kush Maini","Tasanapol Inthraphuvasak"],
  car: f2Car("ART Grand Prix", ["art.?grand", "(^|[^a-z])art([^a-z]|$)"])
}, {
  id: "f2-mp",
  name: "MP Motorsport",
  shortName: "MP",
  brand: "MP Motorsport",
  colour: "#ff6a00",
  tier: 3,
  preferredStyle: style(70, 64, 68, 54, 70, 74),
  preferredAttitude: "confident",
  philosophy: "Opportunistic racers: bold moves and capitalising on rivals' mistakes.",
  drivers: ["Gabriele Minì","Oliver Goethe"],
  car: f2Car("MP Motorsport", ["mp.?motorsport", "(^|[^a-z])mp([^a-z]|$)"])
}, {
  id: "f2-dams",
  name: "DAMS Lucas Oil",
  shortName: "DAMS",
  brand: "DAMS",
  colour: "#0057b8",
  tier: 3,
  preferredStyle: style(60, 72, 58, 60, 76, 70),
  preferredAttitude: "loyal-team-player",
  philosophy: "Experienced French team: teamwork, consistency and clean weekends.",
  drivers: ["Dino Beganovic","Roman Bilinski"],
  car: f2Car("DAMS Lucas Oil", ["dams", "lucas.?oil", "arden"])
}, {
  id: "f2-trident",
  name: "Trident",
  shortName: "Trident",
  brand: "Trident",
  colour: "#1d4ed8",
  tier: 3,
  preferredStyle: style(66, 66, 64, 56, 70, 70),
  preferredAttitude: "loyal-team-player",
  philosophy: "Family-run Italian team: hard-working, loyal drivers and steady improvement.",
  drivers: ["Laurens van Hoepen","John Bennett"],
  car: f2Car("TRIDENT", ["trident", "irondames"])
}, {
  id: "f2-var",
  name: "Van Amersfoort Racing",
  shortName: "VAR",
  brand: "Van Amersfoort Racing",
  colour: "#f97316",
  tier: 4,
  preferredStyle: style(62, 68, 60, 58, 70, 68),
  preferredAttitude: "loyal-team-player",
  philosophy: "Development-focused team: patient progress, clean racing and driver growth.",
  drivers: ["Nico Varrone","Rafael Villagómez"],
  car: f2Car("Van Amersfoort Racing", ["van.?amersfoort", "(^|[^a-z])var([^a-z]|$)"])
}, {
  id: "f2-aix",
  name: "AIX Racing",
  shortName: "AIX",
  brand: "AIX Racing",
  colour: "#c6f432",
  tier: 4,
  preferredStyle: style(64, 70, 62, 60, 72, 72),
  preferredAttitude: "confident",
  philosophy: "New entry for 2027: ambitious newcomers looking for hungry, confident drivers.",
  drivers: ["Emerson Fittipaldi Jr.","Cian Shields"],
  car: f2Car("LN4 Fusion", ["ln4", "fusion", "x44", "varandayellow"])
}];
export var F3 = [{
  id: "f3-campos",
  name: "Campos Racing",
  shortName: "Campos",
  brand: "Campos",
  colour: "#f5c400",
  tier: 1,
  preferredStyle: style(68, 68, 66, 56, 74, 74),
  preferredAttitude: "confident",
  philosophy: "Back-to-back teams' champion: fast, confident racers and aggressive racecraft.",
  drivers: ["Théophile Naël","Ugo Ugochukwu","Ernesto Rivera"],
  car: f3Car("Campos Racing", ["campos"])
}, {
  id: "f3-prema",
  name: "PREMA Racing",
  shortName: "PREMA",
  brand: "PREMA",
  colour: "#d71920",
  tier: 1,
  preferredStyle: style(70, 72, 68, 60, 78, 78),
  preferredAttitude: "professional",
  philosophy: "Benchmark junior team: preparation, consistency and winning standards.",
  drivers: ["James Wharton","José Garfias","Louis Sharp"],
  car: f3Car("PREMA Racing", ["prema"])
}, {
  id: "f3-trident",
  name: "Trident",
  shortName: "Trident",
  brand: "Trident",
  colour: "#1d4ed8",
  tier: 2,
  preferredStyle: style(66, 66, 64, 56, 70, 72),
  preferredAttitude: "loyal-team-player",
  philosophy: "Family-run team: loyal, hard-working drivers and steady progress.",
  drivers: ["Noah Strømsted","Freddie Slater","Matteo De Palo"],
  car: f3Car("Trident", ["trident", "irondames"])
}, {
  id: "f3-mp",
  name: "MP Motorsport",
  shortName: "MP",
  brand: "MP Motorsport",
  colour: "#ff6a00",
  tier: 2,
  preferredStyle: style(70, 62, 68, 54, 68, 72),
  preferredAttitude: "confident",
  philosophy: "Opportunistic racers who take chances in traffic.",
  drivers: ["Mattia Colnaghi","Tuukka Taponen","Alessandro Giusti"],
  car: f3Car("MP Motorsport", ["mp.?motorsport", "(^|[^a-z])mp([^a-z]|$)"])
}, {
  id: "f3-hitech",
  name: "Hitech",
  shortName: "Hitech",
  brand: "Hitech",
  colour: "#00a3e0",
  tier: 2,
  preferredStyle: style(62, 70, 60, 58, 74, 70),
  preferredAttitude: "professional",
  philosophy: "Engineering-led team: technical feedback and consistent weekends.",
  drivers: ["Fionn McLaughlin","Jin Nakamura","Michael Shin"],
  car: f3Car("Hitech", ["hitech", "rs_racing"])
}, {
  id: "f3-art",
  name: "ART Grand Prix",
  shortName: "ART",
  brand: "ART",
  colour: "#e10600",
  tier: 3,
  preferredStyle: style(60, 74, 58, 62, 76, 72),
  preferredAttitude: "professional",
  philosophy: "Historic junior team: methodical development of young drivers.",
  drivers: ["Taito Kato","Maciej Gładysz","Kanato Le"],
  car: f3Car("ART Grand Prix", ["art.?grand", "(^|[^a-z])art([^a-z]|$)"])
}, {
  id: "f3-rodin",
  name: "Rodin Motorsport",
  shortName: "Rodin",
  brand: "Rodin",
  colour: "#0b3d91",
  tier: 3,
  preferredStyle: style(70, 64, 68, 54, 68, 72),
  preferredAttitude: "confident",
  philosophy: "Attacking team that rewards bold racecraft.",
  drivers: ["Pedro Clerot","Brando Badoer","Christian Ho"],
  car: f3Car("Rodin Motorsport", ["rodin", "carlin"])
}, {
  id: "f3-var",
  name: "Van Amersfoort Racing",
  shortName: "VAR",
  brand: "Van Amersfoort Racing",
  colour: "#f97316",
  tier: 3,
  preferredStyle: style(60, 68, 58, 58, 70, 68),
  preferredAttitude: "loyal-team-player",
  philosophy: "Development-focused team: patience, clean racing and driver growth.",
  drivers: ["Hiyu Yamakoshi","Enzo Deligny","Bruno del Pino"],
  car: f3Car("Van Amersfoort Racing", ["van.?amersfoort", "(^|[^a-z])var([^a-z]|$)"])
}, {
  id: "f3-dams",
  name: "DAMS Lucas Oil",
  shortName: "DAMS",
  brand: "DAMS",
  colour: "#0057b8",
  tier: 4,
  preferredStyle: style(58, 70, 56, 60, 72, 66),
  preferredAttitude: "loyal-team-player",
  philosophy: "Teamwork and consistency while building experience in F3.",
  drivers: ["Nicola Lacorte","Nandhavud Bhirombhakdi","Gerrard Xie"],
  car: f3Car("DAMS Lucas Oil", ["dams"])
}, {
  id: "f3-aix",
  name: "AIX Racing",
  shortName: "AIX",
  brand: "AIX Racing",
  colour: "#6b7280",
  tier: 4,
  preferredStyle: style(60, 66, 58, 56, 68, 64),
  preferredAttitude: "reserved",
  philosophy: "Small team giving young drivers mileage: finish races, learn and stay out of trouble.",
  drivers: ["Yevan David","Fernando Barrichello","Brad Benavides"],
  car: f3Car("AIX Racing", ["aix", "x44", "varandablack"])
}];
export function build(series, seeds) {
  const tiers = FORMULA_TIER_DEFAULTS[series];
  return seeds.map(s => {
    const d = tiers[s.tier];
    return {
      id: s.id,
      ladder: "formula",
      series,
      name: s.name,
      shortName: s.shortName,
      brand: s.brand,
      colour: s.colour,
      tier: s.tier,
      salary: s.salary ?? {
        ...d.salary
      },
      bonuses: {
        ...d.bonuses,
        ...(s.bonuses ?? {})
      },
      requirements: {
        experience: s.requirements?.experience ?? d.requirements.experience,
        reputation: s.requirements?.reputation ?? d.requirements.reputation
      },
      target: {
        ...d.target,
        ...(s.target ?? {})
      },
      preferredStyle: s.preferredStyle,
      preferredAttitude: s.preferredAttitude,
      philosophy: s.philosophy,
      drivers: s.drivers,
      car: s.car
    };
  });
}
export var FORMULA_TEAMS = [...build("f3", F3), ...build("f2", F2), ...build("f1", F1$1)];
export var formulaTeamsFor = series => FORMULA_TEAMS.filter(t => t.series === series);
export var formulaTeamById = id => FORMULA_TEAMS.find(t => t.id === (id === "f2-ln4" ? "f2-aix" : id));
/** Attitude profiles teams compare against (see formulaDriverProfile.attitudeMatch). */
export var ATTITUDE_ARCHETYPES = {
  professional: {
    professionalism: 85,
    loyalty: 70,
    confidence: 60,
    fire: 20,
    openness: 55
  },
  "loyal-team-player": {
    professionalism: 70,
    loyalty: 90,
    confidence: 50,
    fire: 20,
    openness: 50
  },
  confident: {
    professionalism: 65,
    loyalty: 55,
    confidence: 90,
    fire: 45,
    openness: 70
  },
  fiery: {
    professionalism: 45,
    loyalty: 45,
    confidence: 85,
    fire: 85,
    openness: 75
  },
  outspoken: {
    professionalism: 50,
    loyalty: 45,
    confidence: 75,
    fire: 65,
    openness: 90
  },
  reserved: {
    professionalism: 70,
    loyalty: 70,
    confidence: 40,
    fire: 15,
    openness: 20
  }
};
