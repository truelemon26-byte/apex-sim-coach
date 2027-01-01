// @ts-nocheck
import { transitLayouts } from './layoutRotation'
import { tx } from './engine'
import { canEnterTournamentAlongsideFormula } from './formulaCalendar'
import { buildGrid, buildOneMakeGrid } from './grid'
import { allCareerCars } from './mapping'
import { careerAggressionOffset, careerAiLevel, ensureRoster } from './rivals'
import { OFFROAD_4X4_DEALER_CARS, TRANSIT_DEALER_CARS, isSpecialSeriesInstalledModel } from './specialSeriesCars'
export var TRANSIT_TROPHY_SLOT = {
  seriesId: "transit",
  name: "Ford Transit Series Trophy",
  awardPrefix: "transit/",
  podiumAwards: {
    1: "transit/podium/1",
    2: "transit/podium/2",
    3: "transit/podium/3"
  },
  championAward: "transit/champion",
  targetGlbDir: "resources/trophies",
  targetStillDir: "src/renderer/src/assets/trophies",
  expectedFiles: {
    championGlb: "trophy_transit-champion.glb",
    championStill: "trophy_transit-champion.webp",
    podiumGlbs: {
      1: "trophy_transit-podium-1st.glb",
      2: "trophy_transit-podium-2nd.glb",
      3: "trophy_transit-podium-3rd.glb"
    },
    podiumStills: {
      1: "trophy_transit-podium-1st.webp",
      2: "trophy_transit-podium-2nd.webp",
      3: "trophy_transit-podium-3rd.webp"
    }
  },
  ready: false
};
export var OFFROAD_4X4_TROPHY_SLOT = {
  seriesId: "offroad4x4",
  name: "4x4 Off-Road Series Trophy",
  awardPrefix: "offroad4x4/",
  podiumAwards: {
    1: "offroad4x4/podium/1",
    2: "offroad4x4/podium/2",
    3: "offroad4x4/podium/3"
  },
  championAward: "offroad4x4/champion",
  targetGlbDir: "resources/trophies",
  targetStillDir: "src/renderer/src/assets/trophies",
  expectedFiles: {
    championGlb: "trophy_offroad4x4-champion.glb",
    championStill: "trophy_offroad4x4-champion.webp",
    podiumGlbs: {
      1: "trophy_offroad4x4-podium-1st.glb",
      2: "trophy_offroad4x4-podium-2nd.glb",
      3: "trophy_offroad4x4-podium-3rd.glb"
    },
    podiumStills: {
      1: "trophy_offroad4x4-podium-1st.webp",
      2: "trophy_offroad4x4-podium-2nd.webp",
      3: "trophy_offroad4x4-podium-3rd.webp"
    }
  },
  ready: false
};
export var TRANSIT_CAR_IDS = new Set(TRANSIT_DEALER_CARS.map(c => c.id));
export var OFFROAD_4X4_CAR_IDS = new Set(OFFROAD_4X4_DEALER_CARS.map(c => c.id));
export var TRANSIT_TRACKS = [{
  kind: "track",
  name: "Brands Hatch Indy",
  discipline: "Club circuit",
  url: "",
  stock: true,
  folder: "ks_brands_hatch",
  layout: "indy"
}, {
  kind: "track",
  name: "Silverstone National",
  discipline: "Club circuit",
  url: "",
  stock: true,
  folder: "ks_silverstone",
  layout: "national"
}, {
  kind: "track",
  name: "Magione",
  discipline: "Club circuit",
  url: "",
  stock: true,
  folder: "magione"
}, {
  kind: "track",
  name: "Vallelunga Club",
  discipline: "Club circuit",
  url: "",
  stock: true,
  folder: "ks_vallelunga",
  layout: "club_circuit"
}, {
  kind: "track",
  name: "Monza Junior (1966)",
  discipline: "Club circuit",
  url: "",
  stock: true,
  folder: "ks_monza66",
  layout: "junior"
}, {
  kind: "track",
  name: "Nürburgring Sprint",
  discipline: "Circuit",
  url: "",
  stock: true,
  folder: "ks_nurburgring",
  layout: "layout_sprint_a"
}];
export var TRANSIT_SERIES = {
  id: "transit",
  name: "Ford Transit Series",
  kicker: "One-make van racing",
  classBadge: "Class D / C · One-Make",
  blurb: "Six door-to-door rounds in Ford Transit vans on classic club circuits.",
  colour: "#38bdf8",
  heroTrackName: "Nürburgring",
  entryFee: 1500,
  winPrize: 3500,
  podiumPrize: {
    1: 3500,
    2: 2e3,
    3: 1200
  },
  seasonPrize: 15e3,
  laps: 5,
  cars: TRANSIT_DEALER_CARS.map(c => ({
    kind: "car",
    name: c.name,
    discipline: "Van",
    url: c.modUrl ?? "",
    stock: false,
    carId: c.id
  })),
  tracks: TRANSIT_TRACKS,
  trophySlot: TRANSIT_TROPHY_SLOT
};
export var OFFROAD_4X4_TRACKS = [{
  kind: "track",
  name: "DiRT Rally - Rallycross Höljes, Sweden",
  discipline: "Dirt / Rallycross",
  url: "https://www.assettoworld.com/track/dirt-rally-rallycross-hoeljes-sweden",
  stock: false
}, {
  kind: "track",
  name: "gravel o3-CROSS",
  discipline: "Dirt / Rallycross",
  url: "https://www.assettoworld.com/track/gravel-o3-cross",
  stock: false,
  folder: "gravel-o3-oval",
  layout: "cross"
}, {
  kind: "track",
  name: "Rallycross Hell",
  discipline: "Dirt / Rallycross",
  url: "https://www.assettoworld.com/track/rallycross_hell",
  stock: false
}, {
  kind: "track",
  name: "Rallycross Riga",
  discipline: "Dirt / Rallycross",
  url: "https://www.assettoworld.com/track/rallycross_riga",
  stock: false
}, {
  kind: "track",
  name: "Kakucs Ring Rallycross",
  discipline: "Dirt / Rallycross",
  url: "https://www.assettoworld.com/track/kakucs-ring-rallycross",
  stock: false
}, {
  kind: "track",
  name: "Blackwood RallyCross",
  discipline: "Dirt / Rallycross",
  url: "https://www.assettoworld.com/track/blackwood-rallycross",
  stock: false
}, {
  kind: "track",
  name: "Bathurst (Mount Panorama) Gravel",
  discipline: "Gravel circuit",
  url: "https://www.assettoworld.com/track/bathurst-mount-panorama-gravel",
  stock: false
}, {
  kind: "track",
  name: "Versme Gravel SSS1",
  discipline: "Gravel circuit",
  url: "https://www.assettoworld.com/track/versme-gravel-sss1-v10-rc1-sim-traxx",
  stock: false
}];
export var OFFROAD_4X4_SERIES = {
  id: "offroad4x4",
  name: "4x4 Off-Road Series",
  kicker: "Pickups, SUVs & Dirt",
  classBadge: "Class D / C · 4x4",
  blurb: "Eight gravel and rallycross rounds for 4x4 pickups, SUVs and off-roaders.",
  colour: "#f59e0b",
  heroTrackName: "Highlands",
  entryFee: 2500,
  winPrize: 5500,
  podiumPrize: {
    1: 5500,
    2: 3200,
    3: 1800
  },
  seasonPrize: 24e3,
  laps: 6,
  cars: OFFROAD_4X4_DEALER_CARS.map(c => ({
    kind: "car",
    name: c.name,
    discipline: "4x4 / SUV",
    url: c.modUrl ?? "",
    stock: false,
    carId: c.id
  })),
  tracks: OFFROAD_4X4_TRACKS,
  trophySlot: OFFROAD_4X4_TROPHY_SLOT
};
export var PTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export var racePoints = pos => PTS[pos - 1] ?? 0;
export var seasonPoints = rounds => rounds.reduce((n, r) => n + (r.position ? racePoints(r.position) : 0), 0);
export function isTransitCar(car) {
  return TRANSIT_CAR_IDS.has(car.id) || /ford\s+transit/i.test(car.name);
}
export function isOffroad4x4Car(car) {
  return OFFROAD_4X4_CAR_IDS.has(car.id);
}
export function ownedTransitCars(st) {
  const cat = allCareerCars(st.modList);
  return st.cars.map(o => cat.find(c => c.id === o.carId)).filter(c => !!c && isTransitCar(c));
}
export function ownedOffroad4x4Cars(st) {
  const cat = allCareerCars(st.modList);
  return st.cars.map(o => cat.find(c => c.id === o.carId)).filter(c => !!c && isOffroad4x4Car(c));
}
export var activeTransit = st => st.transit?.seasons.find(s => !s.done) ?? null;
export var transitWon = st => !!st.transit?.seasons.some(s => s.champion);
export function transitEligible(st, at) {
  const cars = ownedTransitCars(st);
  if (!cars.length) return {
    ok: false,
    reason: "Buy a Ford Transit from the dealership to enter.",
    cars
  };
  if (activeTransit(st)) return {
    ok: false,
    reason: "A Ford Transit Series season is already underway.",
    cars
  };
  const checkDate = st.calendar?.date ?? at;
  if (checkDate) {
    const clash = canEnterTournamentAlongsideFormula(st.seasons, [{
      date: checkDate,
      name: TRANSIT_SERIES.name
    }]);
    if (!clash.ok) return {
      ok: false,
      reason: clash.reason,
      cars
    };
  }
  if (st.credits < TRANSIT_SERIES.entryFee) return {
    ok: false,
    reason: `Needs ${TRANSIT_SERIES.entryFee.toLocaleString("en-GB")} AC¢ to enter.`,
    cars
  };
  return {
    ok: true,
    reason: `Ready with ${cars[0].name}.`,
    cars
  };
}
export function startTransit(st, at = (/* @__PURE__ */new Date()).toISOString()) {
  const gate = transitEligible(st, at);
  if (!gate.ok) throw new Error(gate.reason);
  const id = `transit-${(st.transit?.seasons.length ?? 0) + 1}`;
  const season = {
    id,
    carId: gate.cars[0].id,
    startedAt: at,
    done: false,
    rounds: TRANSIT_TRACKS.map((track, i) => {
      const seasonNo = (st.transit?.seasons.length ?? 0) + 1
      const options = track.folder ? transitLayouts(track.folder) : []
      const pick = options.length > 1 ? options[(seasonNo - 1) % options.length] : null
      const chosen = pick ? { ...track, layout: pick.layout, name: pick.name } : track
      return {
      id: `${id}-r${i + 1}`,
      index: i + 1,
      track: chosen,
      laps: TRANSIT_SERIES.laps,
      status: "upcoming"
    }
    })
  };
  return {
    ...tx(st, -TRANSIT_SERIES.entryFee, "entry", `${TRANSIT_SERIES.name} entry`, id, at),
    transit: {
      seasons: [...(st.transit?.seasons ?? []), season]
    }
  };
}
export function settleTransitRound(st, roundId, position, at = (/* @__PURE__ */new Date()).toISOString()) {
  const seasons = (st.transit?.seasons ?? []).map(s => ({
    ...s,
    rounds: s.rounds.map(r => ({
      ...r
    }))
  }));
  const season = seasons.find(s => s.rounds.some(r => r.id === roundId));
  const round = season?.rounds.find(r => r.id === roundId);
  if (!season || !round) throw new Error("That Ford Transit Series round is not on the calendar.");
  if (round.status === "done") throw new Error("That Ford Transit Series round is already settled.");
  if (season.rounds.find(r => r.status !== "done")?.id !== round.id) throw new Error("Settle the next Ford Transit Series round first.");
  round.status = "done";
  round.position = position;
  round.at = at;
  let nextState = st;
  const trophies = [...st.trophies];
  if (position === 1 || position === 2 || position === 3) {
    const prize = TRANSIT_SERIES.podiumPrize[position];
    const tier = position === 1 ? "gold" : position === 2 ? "silver" : "bronze";
    nextState = tx(nextState, prize, "prize", `${TRANSIT_SERIES.name} P${position}`, round.id, at);
    trophies.push({
      id: `tr-transit-${round.id}`,
      at,
      title: `P${position} — ${TRANSIT_SERIES.name}`,
      detail: `Round ${round.index} · ${round.track.name}`,
      tier,
      seasonId: season.id,
      award: TRANSIT_TROPHY_SLOT.podiumAwards[position]
    });
  }
  if (season.rounds.every(r => r.status === "done")) {
    season.done = true;
    season.champion = seasonPoints(season.rounds) >= season.rounds.length * 12;
    if (season.champion) {
      nextState = tx(nextState, TRANSIT_SERIES.seasonPrize, "prize", `${TRANSIT_SERIES.name} champion`, season.id, at);
      trophies.push({
        id: `tr-transit-season-${season.id}`,
        at,
        title: `${TRANSIT_SERIES.name} champion`,
        detail: `${season.rounds.length} rounds · Ford Transit Series trophy`,
        tier: "championship",
        seasonId: season.id,
        award: TRANSIT_TROPHY_SLOT.championAward
      });
    }
  }
  return {
    ...nextState,
    trophies,
    transit: {
      seasons
    }
  };
}
export var activeOffroad4x4 = st => st.offroad4x4?.seasons.find(s => !s.done) ?? null;
export var offroad4x4Won = st => !!st.offroad4x4?.seasons.some(s => s.champion);
export function offroad4x4Eligible(st, at) {
  const cars = ownedOffroad4x4Cars(st);
  if (!cars.length) return {
    ok: false,
    reason: "Buy a 4x4 pickup or SUV from the dealership to enter.",
    cars
  };
  if (activeOffroad4x4(st)) return {
    ok: false,
    reason: "A 4x4 Off-Road Series season is already underway.",
    cars
  };
  const checkDate = st.calendar?.date ?? at;
  if (checkDate) {
    const clash = canEnterTournamentAlongsideFormula(st.seasons, [{
      date: checkDate,
      name: OFFROAD_4X4_SERIES.name
    }]);
    if (!clash.ok) return {
      ok: false,
      reason: clash.reason,
      cars
    };
  }
  if (st.credits < OFFROAD_4X4_SERIES.entryFee) return {
    ok: false,
    reason: `Needs ${OFFROAD_4X4_SERIES.entryFee.toLocaleString("en-GB")} AC¢ to enter.`,
    cars
  };
  return {
    ok: true,
    reason: `Ready with ${cars[0].name}.`,
    cars
  };
}
export function startOffroad4x4(st, at = (/* @__PURE__ */new Date()).toISOString()) {
  const gate = offroad4x4Eligible(st, at);
  if (!gate.ok) throw new Error(gate.reason);
  const id = `offroad4x4-${(st.offroad4x4?.seasons.length ?? 0) + 1}`;
  const season = {
    id,
    carId: gate.cars[0].id,
    startedAt: at,
    done: false,
    rounds: OFFROAD_4X4_TRACKS.map((track, i) => ({
      id: `${id}-r${i + 1}`,
      index: i + 1,
      track,
      laps: OFFROAD_4X4_SERIES.laps,
      status: "upcoming"
    }))
  };
  return {
    ...tx(st, -OFFROAD_4X4_SERIES.entryFee, "entry", `${OFFROAD_4X4_SERIES.name} entry`, id, at),
    offroad4x4: {
      seasons: [...(st.offroad4x4?.seasons ?? []), season]
    }
  };
}
export function settleOffroad4x4Round(st, roundId, position, at = (/* @__PURE__ */new Date()).toISOString()) {
  const seasons = (st.offroad4x4?.seasons ?? []).map(s => ({
    ...s,
    rounds: s.rounds.map(r => ({
      ...r
    }))
  }));
  const season = seasons.find(s => s.rounds.some(r => r.id === roundId));
  const round = season?.rounds.find(r => r.id === roundId);
  if (!season || !round) throw new Error("That 4x4 Off-Road Series round is not on the calendar.");
  if (round.status === "done") throw new Error("That 4x4 Off-Road Series round is already settled.");
  if (season.rounds.find(r => r.status !== "done")?.id !== round.id) throw new Error("Settle the next 4x4 Off-Road Series round first.");
  round.status = "done";
  round.position = position;
  round.at = at;
  let nextState = st;
  const trophies = [...st.trophies];
  if (position === 1 || position === 2 || position === 3) {
    const prize = OFFROAD_4X4_SERIES.podiumPrize[position];
    const tier = position === 1 ? "gold" : position === 2 ? "silver" : "bronze";
    nextState = tx(nextState, prize, "prize", `${OFFROAD_4X4_SERIES.name} P${position}`, round.id, at);
    trophies.push({
      id: `tr-4x4-${round.id}`,
      at,
      title: `P${position} — ${OFFROAD_4X4_SERIES.name}`,
      detail: `Round ${round.index} · ${round.track.name}`,
      tier,
      seasonId: season.id,
      award: OFFROAD_4X4_TROPHY_SLOT.podiumAwards[position]
    });
  }
  if (season.rounds.every(r => r.status === "done")) {
    season.done = true;
    season.champion = seasonPoints(season.rounds) >= season.rounds.length * 12;
    if (season.champion) {
      nextState = tx(nextState, OFFROAD_4X4_SERIES.seasonPrize, "prize", `${OFFROAD_4X4_SERIES.name} champion`, season.id, at);
      trophies.push({
        id: `tr-4x4-season-${season.id}`,
        at,
        title: `${OFFROAD_4X4_SERIES.name} champion`,
        detail: `${season.rounds.length} rounds · 4x4 Off-Road Series trophy`,
        tier: "championship",
        seasonId: season.id,
        award: OFFROAD_4X4_TROPHY_SLOT.championAward
      });
    }
  }
  return {
    ...nextState,
    trophies,
    offroad4x4: {
      seasons
    }
  };
}
/**
* Build an Assetto Corsa LaunchSpec for a Ford Transit Series or 4x4 Off-Road Series round.
*
* Transit Series ALWAYS runs a strict one-make grid on whichever van the player entered
* (76, 135 or 431 bhp depending on the van), so different vans are never mixed.
* 4x4 Off-Road Series draws AI rivals from installed 4x4 vehicles (falling back to one-make
* on the player's 4x4 if only one 4x4 model is installed).
*/
export function specForSpecialRound(st, seriesId, season, round, o) {
  const isTransit = seriesId === "transit";
  const meta = isTransit ? TRANSIT_SERIES : OFFROAD_4X4_SERIES;
  const carDef = (isTransit ? TRANSIT_DEALER_CARS : OFFROAD_4X4_DEALER_CARS).find(c => c.id === season.carId);
  const linkedModel = st.links[season.carId]?.sim === "ac" ? st.links[season.carId].carId : void 0;
  const byName = carDef ? o.installed.find(c => c.name && c.name.toLowerCase().includes(carDef.name.toLowerCase().split("(")[0].trim())) : void 0;
  const byFolder = carDef?.acFolderGuess ? o.installed.find(c => c.id.toLowerCase() === carDef.acFolderGuess.toLowerCase()) : void 0;
  const model = o.model ?? linkedModel ?? byFolder?.id ?? byName?.id;
  if (!model) throw new Error("Install and link " + (carDef?.name ?? season.carId) + " in Assetto Corsa before launching " + meta.name + ".");
  const folder = o.track?.folder ?? round.track.folder;
  const layout = o.track?.layout ?? round.track.layout ?? null;
  if (!folder) throw new Error("Install " + round.track.name + " in Assetto Corsa before launching Round " + round.index + ".");
  const weather = o.weathers[0] ?? "3_clear";
  if (!weather) throw new Error("No weather presets found in your AC content/weather folder.");
  const baseSeries = isTransit ? "hothatch" : "rally";
  const gridSize = Math.max(1, Math.min(11, o.gridSize ?? 9));
  const rivalNames = Array.from({
    length: gridSize
  }, (_, i) => (isTransit ? "Transit" : "4x4") + " Driver " + (i + 1));
  const rs = ensureRoster(st, baseSeries, rivalNames);
  const rivals = rivalNames.map(name => rs.rivalRoster.find(p => p.series === baseSeries && p.name === name)).filter(Boolean);
  const suggested = careerAiLevel(st, 1, "street", st.ladder?.region ?? "british", baseSeries);
  const eventId = season.id + "-" + round.id;
  const own = st.cars.find(c => c.carId === season.carId);
  const skin = o.skin ?? own?.activeSkin ?? null;
  let grid;
  if (isTransit) grid = buildOneMakeGrid({
    series: baseSeries,
    playerModel: model,
    playerSkin: skin,
    installed: o.installed,
    rivals,
    size: Math.min(gridSize, rivals.length),
    suggested,
    eventId,
    aggressionOffset: careerAggressionOffset(st),
    trackType: "gp"
  });else {
    const offroadPool = o.installed.filter(c => isSpecialSeriesInstalledModel(c) && !/\btransit\b/i.test(c.id + " " + (c.name ?? ""))).map(c => c.id.toLowerCase());
    const pool = offroadPool.length > 1 ? [... /* @__PURE__ */new Set([model.toLowerCase(), ...offroadPool])] : [model.toLowerCase()];
    grid = pool.length <= 1 ? buildOneMakeGrid({
      series: baseSeries,
      playerModel: model,
      playerSkin: skin,
      installed: o.installed,
      rivals,
      size: Math.min(gridSize, rivals.length),
      suggested,
      eventId,
      aggressionOffset: careerAggressionOffset(st),
      trackType: "rally"
    }) : buildGrid({
      series: baseSeries,
      playerModel: model,
      playerSkin: skin,
      pool,
      poolOnly: true,
      installed: o.installed,
      rivals,
      size: Math.min(gridSize, rivals.length),
      suggested,
      eventId,
      aggressionOffset: careerAggressionOffset(st),
      trackType: "rally"
    });
  }
  return {
    spec: {
      tag: {
        kind: "cup",
        id: seriesId + ":" + round.id,
        label: meta.name + " — Round " + round.index + " · " + round.track.name
      },
      session: "race",
      car: {
        model,
        skin
      },
      track: {
        folder,
        layout
      },
      driverName: o.driverName,
      grid: grid.entries,
      aiLevel: suggested,
      laps: round.laps,
      sessionName: meta.name,
      weather,
      timeMin: 660,
      ambientC: 18,
      roadC: 24,
      penalties: true,
      jumpStartPenalty: 1,
      fixedSetup: false,
      trackType: isTransit ? "gp" : "rally",
      dropPorsche: !seriesKeepsPorsche(baseSeries)
    },
    grid
  };
}
