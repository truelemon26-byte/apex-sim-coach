// @ts-nocheck
import { AC_STOCK_BASE } from './acStock'
import { calendarDate } from './calendar'
import { specForHotlap } from './careerLaunch'
import { SPONSORS } from './catalog'
import { addDays, weekendSessionDate } from './conditions'
import { news, rng, tx } from './engine'
export var SPONSOR_TRACK_DAY_LORE = [{
  id: "heritage-dtm",
  title: "Homologation Special Hot-Lap Showcase",
  hospitalityPackage: "Pit-Lane Heritage Suite · 20 VIP guests · open-bonnet paddock walk & timed demo run",
  lore: "Built when touring car rules forced factories to sell road-going race cars to the public, these boxy icons still draw a crowd the moment the starter motor turns. Your sponsor rented a freshly prepared chassis for a midweek boardroom showcase — guests expect kerbs hopped and tyres warm.",
  category: "Touring Legend",
  preferredCars: [{
    model: "bmw_m3_e30_dtm",
    name: "BMW M3 E30 DTM"
  }, {
    model: "bmw_m3_e30_gra",
    name: "BMW M3 E30 Group A"
  }, {
    model: "ks_mercedes_190_evo2",
    name: "Mercedes 190E Evo II"
  }, {
    model: "ks_alfa_romeo_155_v6",
    name: "Alfa Romeo 155 V6 TI"
  }],
  paceFactor: .96
}, {
  id: "maranello-turbo",
  title: "Analog Icon Executive Track Day",
  hospitalityPackage: "Red-Carpet Pit Garage · 16 corporate partners · espresso bar & telemetry screen wall",
  lore: "No traction control, no paddle shift, and boost that arrives like a freight train out of second-gear hairpins. The sponsor pulled strings with a private collector to put you in an analog 1980s supercar for one timed benchmark lap in front of their biggest regional accounts.",
  category: "Analog Supercar",
  preferredCars: [{
    model: "ferrari_f40",
    name: "Ferrari F40"
  }, {
    model: "ruf_yellowbird",
    name: "RUF CTR Yellowbird"
  }, {
    model: "ks_ferrari_288_gto",
    name: "Ferrari 288 GTO"
  }, {
    model: "ks_lamborghini_countach",
    name: "Lamborghini Countach"
  }],
  paceFactor: .93
}, {
  id: "gt3-customer",
  title: "Paddock Club GT3 Hot-Lap Experience",
  hospitalityPackage: "Hospitality Unit 2 · 24 guests · pit-wall headset briefing & timed flyer",
  lore: "Customer GT3 racing keeps modern circuits alive between championship weekends, with privateer crews running slicks and carbon brakes from dawn to dusk. Your sponsor booked a full hospitality track slot and a rental GT3 seat so their clients can watch a pro-level flyer from the pit wall.",
  category: "GT3 Customer Spec",
  preferredCars: [{
    model: "bmw_z4_gt3",
    name: "BMW Z4 GT3"
  }, {
    model: "mclaren_mp412c_gt3",
    name: "McLaren MP4-12C GT3"
  }, {
    model: "mercedes_sls_gt3",
    name: "Mercedes SLS AMG GT3"
  }, {
    model: "ks_ferrari_488_gt3",
    name: "Ferrari 488 GT3"
  }],
  paceFactor: .86
}, {
  id: "golden-era-gp",
  title: "Cigar-Tube Grand Prix Heritage Run",
  hospitalityPackage: "Clubhouse Terrace · 14 collectors & press · champagne toast & heritage hot lap",
  lore: "Before wings and wind tunnels, Grand Prix drivers steered with the throttle on narrow treaded tyres and balanced a V8 or flat-12 on four-wheel drifts through fast sweepers. Your sponsor secured a historic demonstration car for a midweek media & hospitality shoot — keep it out of the Armco and set a respectable banker.",
  category: "Historic Grand Prix",
  preferredCars: [{
    model: "lotus_49",
    name: "Lotus Type 49"
  }, {
    model: "ferrari_312t",
    name: "Ferrari 312T"
  }, {
    model: "lotus_98t",
    name: "Lotus 98T"
  }, {
    model: "ks_lotus_72d",
    name: "Lotus 72D"
  }],
  paceFactor: .88
}, {
  id: "lightweight-club",
  title: "Track-Day Featherweight Shootout",
  hospitalityPackage: "Trackside Marquee · 30 retail guests · pit-lane Q&A & hot-lap leaderboard",
  lore: "Clubman motorsport folklore says adding lightness beats adding horsepower every time on a technical circuit. The sponsor rented a stripped-out track-day featherweight for their guests to time from the pit balcony — tidy apex speed will impress the engineers and the marketing team alike.",
  category: "Lightweight Track Weapon",
  preferredCars: [{
    model: "lotus_2_eleven",
    name: "Lotus 2-Eleven"
  }, {
    model: "ktm_xbow_r",
    name: "KTM X-Bow R"
  }, {
    model: "lotus_exige_v6_cup",
    name: "Lotus Exige V6 Cup"
  }, {
    model: "ks_praga_r1",
    name: "Praga R1"
  }],
  paceFactor: .94
}, {
  id: "v12-screamer",
  title: "Midweek Acoustics & Carbon Showcase",
  hospitalityPackage: "Pit-Roof Lounge · 18 VIP guests · ear-protection kits & timed demonstration",
  lore: "Nothing sells a motorsport hospitality package faster than an unmuffled high-revving engine echoing off the main grandstand on a quiet Wednesday morning. The sponsor leased a track-only exotic for a one-off filming and hot-lap day — give the guests a lap they will talk about until next season.",
  category: "Track-Only Exotic",
  preferredCars: [{
    model: "pagani_zonda_r",
    name: "Pagani Zonda R"
  }, {
    model: "ferrari_599xxevo",
    name: "Ferrari 599XX Evo"
  }, {
    model: "ks_mazda_787b",
    name: "Mazda 787B"
  }, {
    model: "ks_lamborghini_sesto_elemento",
    name: "Lamborghini Sesto Elemento"
  }],
  paceFactor: .82
}, {
  id: "sixties-sports",
  title: "Le Mans Dawn-to-Dusk Tribute Day",
  hospitalityPackage: "Classic Paddock Pavilion · 15 executive guests · vintage timekeeping board",
  lore: "Sixties endurance racing was built on big torque, thin steering rims, and brave braking into long straights. Your sponsor arranged a classic sports-prototype rental for a private hospitality track day celebrating endurance heritage — smooth inputs will get the best out of the chassis.",
  category: "Classic Sports Car",
  preferredCars: [{
    model: "shelby_cobra_427sc",
    name: "Shelby Cobra 427 S/C"
  }, {
    model: "ks_alfa_33_stradale",
    name: "Alfa Romeo 33 Stradale"
  }, {
    model: "ks_lamborghini_miura_sv",
    name: "Lamborghini Miura S.V."
  }, {
    model: "ks_ford_gt40",
    name: "Ford GT40"
  }],
  paceFactor: 1
}, {
  id: "italian-v8",
  title: "Midweek Client Track Experience",
  hospitalityPackage: "Pit-Lane VIP Lounge · 22 guests · lunch service, onboard camera & timed lap",
  lore: "Factory track-day programmes turned road-going V8 supercars into razor-sharp circuit tools with carbon-ceramic stoppers and screaming flat-plane cranks. Your sponsor booked a midweek circuit hire and rented a prancing-horse special so their clients can watch a clean hot lap on live timing.",
  category: "Track-Focused Supercar",
  preferredCars: [{
    model: "ferrari_458_s3",
    name: "Ferrari 458 Italia Stage 3"
  }, {
    model: "ks_lamborghini_huracan_performante",
    name: "Lamborghini Huracan Performante"
  }, {
    model: "ks_audi_r8_plus",
    name: "Audi R8 V10 Plus"
  }, {
    model: "ks_nissan_gtr",
    name: "Nissan GT-R Nismo"
  }],
  paceFactor: .91
}, {
  id: "hot-hatch-promo",
  title: "Grassroots Media & Dealer Hot-Lap Day",
  hospitalityPackage: "Paddock Cafe & Garage · 28 regional dealers · livestreamed hot-lap challenge",
  lore: "Every works driver remembers throwing a front-wheel-drive pocket rocket over the kerbs on a cold midweek morning. Your sponsor hired a fleet of punchy hot hatches for their dealer network — lift-off oversteer and a tidy sector three will keep the livestream chat buzzing.",
  category: "Hot Hatch / Club",
  preferredCars: [{
    model: "abarth500_s1",
    name: "Abarth 500 EsseEsse S1"
  }, {
    model: "alfa_romeo_giulietta_qv",
    name: "Alfa Romeo Giulietta QV"
  }, {
    model: "ks_toyota_gt86",
    name: "Toyota GT86"
  }, {
    model: "ks_mazda_miata",
    name: "Mazda MX-5 NA"
  }],
  paceFactor: 1.12
}, {
  id: "junior-single-seater",
  title: "Sponsor Academy Benchmark Shootout",
  hospitalityPackage: "Race Control Briefing Room · 12 academy guests · sector split comparison",
  lore: "Single-seater aero teaches brutal honesty: carry speed into the apex or lose half a second down the straight. Your sponsor rented a formula car to set an official benchmark time for their junior hospitality academy — clean kerbs and late braking will make the stopwatch sing.",
  category: "Formula Benchmark",
  preferredCars: [{
    model: "tatuusfa1",
    name: "Tatuus FA01"
  }, {
    model: "lotus_exos_125",
    name: "Lotus Exos 125"
  }],
  paceFactor: .9
}];
export var FALLBACK_TRACKS = [{
  key: "ac:magione",
  name: "Autodromo dell'Umbria (Magione)",
  folder: "magione",
  lengthM: 2507
}, {
  key: "ac:ks_vallelunga:classic_circuit",
  name: "Autodromo di Vallelunga (Classic)",
  folder: "ks_vallelunga",
  layout: "classic_circuit",
  lengthM: 3228
}, {
  key: "ac:imola",
  name: "Autodromo Enzo e Dino Ferrari (Imola)",
  folder: "imola",
  lengthM: 4909
}, {
  key: "ac:mugello",
  name: "Autodromo Internazionale del Mugello",
  folder: "mugello",
  lengthM: 5245
}, {
  key: "ac:monza",
  name: "Autodromo Nazionale Monza",
  folder: "monza",
  lengthM: 5793
}, {
  key: "ac:ks_silverstone:national",
  name: "Silverstone National",
  folder: "ks_silverstone",
  layout: "national",
  lengthM: 2638
}];
export var sponsorTrackDayStateOf = st => ({
  events: [...(st.sponsorTrackDays?.events ?? [])],
  evaluated: [...(st.sponsorTrackDays?.evaluated ?? [])]
});
export function runningSeason(st) {
  return [...st.seasons].reverse().find(s => s.rounds.some(r => r.status !== "done"));
}
export function clampMeter(n) {
  return Math.max(0, Math.min(100, Math.round(n)));
}
export function adjustSponsorMorale(st, delta) {
  if (!st.story || !delta) return st;
  return {
    ...st,
    story: {
      ...st.story,
      meters: {
        ...st.story.meters,
        sponsorMorale: clampMeter(st.story.meters.sponsorMorale + delta)
      }
    }
  };
}
export function estimateTargetLapSec(lengthM, paceFactor) {
  const raw = (lengthM && lengthM >= 1e3 && lengthM <= 25e3 ? lengthM : 3800) / 42 * paceFactor * 1.04;
  return Math.round(Math.max(45, Math.min(480, raw)) * 10) / 10;
}
export function pickRentedCar(tpl, installed, r) {
  const byLower = new Map(installed.map(c => [c.id.toLowerCase(), c]));
  const matchedInstalled = tpl.preferredCars.filter(c => byLower.has(c.model.toLowerCase()));
  if (matchedInstalled.length) {
    const pick = matchedInstalled[Math.floor(r() * matchedInstalled.length)];
    const inst = byLower.get(pick.model.toLowerCase());
    return {
      model: inst.id,
      name: inst.name || pick.name,
      category: tpl.category
    };
  }
  if (installed.length) {
    const pick = installed[Math.floor(r() * installed.length)];
    return {
      model: pick.id,
      name: pick.name,
      category: tpl.category
    };
  }
  const stockSet = new Set(AC_STOCK_BASE.map(x => x.toLowerCase()));
  const basePref = tpl.preferredCars.filter(c => stockSet.has(c.model.toLowerCase()));
  const pool = basePref.length ? basePref : tpl.preferredCars;
  const fallback = pool[Math.floor(r() * pool.length)];
  return {
    model: fallback.model,
    name: fallback.name,
    category: tpl.category
  };
}
export function pickHospitalityTrack(season, round, installedTracks, r) {
  const acInstalled = installedTracks.filter(t => t.sim === "ac" && t.folder && t.type !== "rally" && t.type !== "hillclimb");
  if (acInstalled.length) {
    const others = acInstalled.filter(t => t.key !== round.track.key);
    const pool = others.length ? others : acInstalled;
    const t = pool[Math.floor(r() * pool.length)];
    return {
      key: t.key,
      name: t.name,
      folder: t.folder,
      layout: t.layout,
      lengthM: t.lengthM
    };
  }
  const seasonAc = season.rounds.map(x => x.track).filter(t => t.sim === "ac" && t.folder);
  if (seasonAc.length) {
    const t = seasonAc[Math.floor(r() * seasonAc.length)];
    return {
      key: t.key,
      name: t.name,
      folder: t.folder,
      layout: t.layout,
      lengthM: t.lengthM
    };
  }
  return FALLBACK_TRACKS[Math.floor(r() * FALLBACK_TRACKS.length)];
}
/**
* Sync occasional midweek obligatory sponsor track days for the running season:
* - Schedules ~2–3 midweek events per season when active sponsors exist and there is room before an upcoming round.
* - Expires any unattended obligatory event once the calendar moves past it (or the round it precedes is raced),
*   applying the contractual sponsor breach impact once.
*/
export function syncSponsorTrackDays(st, opts = {}) {
  if (!st.started) return st;
  const today = calendarDate(st);
  const cur = sponsorTrackDayStateOf(st);
  const events = [...cur.events];
  const evaluated = new Set(cur.evaluated);
  let changed = false;
  let out = st;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.status !== "scheduled") continue;
    const round = out.seasons.find(s => s.id === ev.seasonId)?.rounds.find(r => r.id === ev.beforeRoundId);
    const roundPassed = !round || round.status === "done";
    const datePassed = today > addDays(ev.date, 1);
    if (roundPassed || datePassed) {
      const fine = out.credits >= ev.breachFine ? ev.breachFine : 0;
      if (fine > 0) out = tx(out, -fine, "fine", `Sponsor hospitality breach: missed ${ev.sponsorName} track day (${ev.title})`, `std-miss:${ev.id}`, `${today}T18:00:00.000Z`);
      out = {
        ...out,
        reputation: Math.max(0, (out.reputation ?? 0) - 2),
        sponsors: out.sponsors.map(sp => sp.id === ev.sponsorId ? {
          ...sp,
          misses: (sp.misses ?? 0) + 1
        } : sp)
      };
      out = adjustSponsorMorale(out, -10);
      out = news(out, "sponsor", `${ev.sponsorName} are furious after you missed the obligatory midweek hospitality track day at ${ev.track.name}.${fine ? ` Contractual penalty: -${fine} cr.` : ""}`, ev.seasonId, `${today}T18:00:00.000Z`);
      events[i] = {
        ...ev,
        status: "missed",
        result: {
          at: `${today}T18:00:00.000Z`,
          bestSec: null,
          laps: 0,
          validLaps: 0,
          beatTarget: false,
          credits: -fine,
          rep: -2,
          sponsorMorale: -10,
          skipped: true
        }
      };
      changed = true;
    }
  }
  const season = runningSeason(out);
  if (season && out.sponsors.length > 0) {
    const seasonCount = events.filter(e => e.seasonId === season.id).length;
    const maxPerSeason = Math.min(3, Math.max(1, Math.floor(season.rounds.length / 2)));
    let addedForSeason = seasonCount;
    for (let idx = 0; idx < season.rounds.length; idx++) {
      if (addedForSeason >= maxPerSeason) break;
      const round = season.rounds[idx];
      if (round.status === "done") continue;
      const key = `${season.id}:${round.id}`;
      if (evaluated.has(key)) continue;
      evaluated.add(key);
      changed = true;
      const midweekDay = addDays(weekendSessionDate(round.date, "race"), -4);
      if (midweekDay < today) continue;
      if (events.some(e => Math.abs(Date.parse(e.date) - Date.parse(midweekDay)) < 864e6)) continue;
      const r = rng(`sponsor-track-day|${season.id}|${round.id}`);
      if (!(addedForSeason === 0 && round.index >= 2) && r() > .45) continue;
      const activeSp = out.sponsors[Math.floor(r() * out.sponsors.length)];
      const spDef = SPONSORS.find(x => x.id === activeSp.id);
      if (!spDef) continue;
      const tpl = SPONSOR_TRACK_DAY_LORE[Math.floor(r() * SPONSOR_TRACK_DAY_LORE.length)];
      const car = pickRentedCar(tpl, opts.installedCars ?? [], r);
      const track = pickHospitalityTrack(season, round, opts.installedTracks ?? [], r);
      const targetLapSec = estimateTargetLapSec(track.lengthM, tpl.paceFactor);
      const baseFee = 350 + Math.min(300, Math.round(spDef.retainer * .6));
      events.push({
        id: `std:${season.id}:${round.id}`,
        seasonId: season.id,
        beforeRoundId: round.id,
        beforeRoundIndex: round.index,
        date: midweekDay,
        obligatory: true,
        sponsorId: spDef.id,
        sponsorName: spDef.name,
        sponsorColour: spDef.colour,
        title: tpl.title,
        hospitalityPackage: tpl.hospitalityPackage,
        lore: tpl.lore,
        car,
        track,
        targetLapSec,
        baseFee,
        targetBonus: 250,
        breachFine: 150,
        status: "scheduled"
      });
      addedForSeason++;
    }
  }
  if (!changed) return st;
  events.sort((a, b) => a.date.localeCompare(b.date));
  return {
    ...out,
    sponsorTrackDays: {
      events,
      evaluated: [...evaluated]
    }
  };
}
/** Pending (scheduled) obligatory sponsor track days, chronological. */
export function pendingSponsorTrackDays(st) {
  return (st.sponsorTrackDays?.events ?? []).filter(e => e.status === "scheduled").sort((a, b) => a.date.localeCompare(b.date));
}
/** The next obligatory sponsor track day that is due now or upcoming. */
export function nextSponsorTrackDay(st) {
  return pendingSponsorTrackDays(st)[0] ?? null;
}
/** True when a scheduled obligatory sponsor track day is due today (or already arrived and waiting). */
export function dueSponsorTrackDay(st) {
  const today = calendarDate(st);
  return pendingSponsorTrackDays(st).find(e => e.date <= today) ?? null;
}
/** Build the AC solo hot-lap LaunchSpec for a midweek sponsor track day, safely resolving installed car/track. */
export function specForSponsorTrackDay(ev, o) {
  const installedCars = o.installedCars ?? [];
  const byLower = new Map(installedCars.map(c => [c.id.toLowerCase(), c.id]));
  let model = o.carModelOverride || ev.car.model;
  if (installedCars.length && !byLower.has(model.toLowerCase())) model = installedCars[0].id;else if (byLower.has(model.toLowerCase())) model = byLower.get(model.toLowerCase());
  const installedTracks = (o.installedTracks ?? []).filter(t => t.sim === "ac" && t.folder);
  let track = {
    key: ev.track.key,
    sim: "ac",
    name: ev.track.name,
    type: "club",
    origin: "stock",
    folder: ev.track.folder,
    layout: ev.track.layout,
    lengthM: ev.track.lengthM
  };
  if (installedTracks.length) {
    const exact = installedTracks.find(t => t.folder.toLowerCase() === ev.track.folder.toLowerCase() && (!ev.track.layout || (t.layout ?? "").toLowerCase() === ev.track.layout.toLowerCase()));
    if (exact) track = exact;else track = installedTracks[0];
  }
  return specForHotlap({
    id: ev.id,
    label: `${ev.sponsorName} Hospitality · ${ev.car.name} at ${track.name}`,
    kind: "sponsor-day",
    model,
    skin: null,
    track,
    driverName: o.driverName || "Driver",
    weathers: [...o.weathers],
    durationMin: 15
  });
}
/** Complete an obligatory sponsor track day after the AC hot-lap session finishes. */
export function completeSponsorTrackDay(st, eventId, o) {
  const cur = sponsorTrackDayStateOf(st);
  const idx = cur.events.findIndex(e => e.id === eventId);
  if (idx < 0) throw new Error("Sponsor track day not found.");
  const ev = cur.events[idx];
  if (ev.status !== "scheduled") throw new Error("That sponsor track day is already settled.");
  const at = o.at ?? (/* @__PURE__ */new Date()).toISOString();
  const hasValid = o.validLaps > 0 && o.bestSec != null && o.bestSec > 0;
  const beatTarget = hasValid && o.bestSec <= ev.targetLapSec;
  const credits = ev.baseFee + (beatTarget ? ev.targetBonus : hasValid ? 100 : 0);
  const rep = beatTarget ? 4 : hasValid ? 3 : 1;
  const sponsorMorale = beatTarget ? 12 : hasValid ? 8 : 4;
  let out = tx(st, credits, "media", `${ev.sponsorName} midweek hospitality track day (${ev.car.name} at ${ev.track.name}${beatTarget ? " · beat VIP target" : ""})`, `std:${ev.id}`, at);
  out = {
    ...out,
    reputation: (out.reputation ?? 0) + rep,
    sponsors: out.sponsors.map(sp => sp.id === ev.sponsorId ? {
      ...sp,
      hits: (sp.hits ?? 0) + 1
    } : sp)
  };
  out = adjustSponsorMorale(out, sponsorMorale);
  const fmtLap = s => {
    const m = Math.floor(s / 60);
    return `${m}:${(s - m * 60).toFixed(3).padStart(6, "0")}`;
  };
  const lapNote = o.bestSec != null ? ` Best lap ${fmtLap(o.bestSec)}${beatTarget ? ` (beat the ${fmtLap(ev.targetLapSec)} VIP target!)` : ""}.` : "";
  out = news(out, "sponsor", `${ev.sponsorName} hospitality track day complete at ${ev.track.name} in the rented ${ev.car.name}.${lapNote} Earned +${credits} cr, +${rep} rep, +${sponsorMorale} sponsor morale.`, ev.seasonId, at);
  const events = [...cur.events];
  events[idx] = {
    ...ev,
    status: "completed",
    result: {
      at,
      bestSec: o.bestSec,
      laps: o.laps,
      validLaps: o.validLaps,
      beatTarget,
      credits,
      rep,
      sponsorMorale
    }
  };
  return {
    ...out,
    sponsorTrackDays: {
      ...cur,
      events
    }
  };
}
/** Explicitly skip an obligatory sponsor track day (takes the contractual sponsor breach penalty so the player is never soft-locked). */
export function skipSponsorTrackDay(st, eventId, at = (/* @__PURE__ */new Date()).toISOString()) {
  const cur = sponsorTrackDayStateOf(st);
  const idx = cur.events.findIndex(e => e.id === eventId);
  if (idx < 0) throw new Error("Sponsor track day not found.");
  const ev = cur.events[idx];
  if (ev.status !== "scheduled") throw new Error("That sponsor track day is already settled.");
  const fine = st.credits >= ev.breachFine ? ev.breachFine : 0;
  let out = fine > 0 ? tx(st, -fine, "fine", `Skipped obligatory ${ev.sponsorName} hospitality track day (${ev.title})`, `std-skip:${ev.id}`, at) : st;
  out = {
    ...out,
    reputation: Math.max(0, (out.reputation ?? 0) - 2),
    sponsors: out.sponsors.map(sp => sp.id === ev.sponsorId ? {
      ...sp,
      misses: (sp.misses ?? 0) + 1
    } : sp)
  };
  out = adjustSponsorMorale(out, -10);
  out = news(out, "sponsor", `Skipped ${ev.sponsorName}'s obligatory midweek track day at ${ev.track.name}.${fine ? ` Breach penalty: -${fine} cr.` : ""} Sponsor morale dropped.`, ev.seasonId, at);
  const events = [...cur.events];
  events[idx] = {
    ...ev,
    status: "missed",
    result: {
      at,
      bestSec: null,
      laps: 0,
      validLaps: 0,
      beatTarget: false,
      credits: -fine,
      rep: -2,
      sponsorMorale: -10,
      skipped: true
    }
  };
  return {
    ...out,
    sponsorTrackDays: {
      ...cur,
      events
    }
  };
}
