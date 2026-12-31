// @ts-nocheck
import { fmtCr } from './catalog'
import { CareerError, news, tx } from './engine'
export var SHOWROOM_DEFAULT_LOOK = {
  theme: "original",
  floor: "basalt",
  light: "day",
  furniture: [],
  wall: "#493685",
  trim: "#ff6948",
  beam: "#00e7ff",
  rim: "#ea42ff",
  resin: "#7381ac",
  intensity: 100,
  finish: 40
};
export var SHOWROOM_UPGRADES = [{
  id: "cabinet",
  slot: "furniture",
  name: "Illuminated trophy cabinet",
  price: 2600,
  color: "#e9b650",
  grant: "dc-trophy-shelf",
  cosmeticDecor: "dc-trophy-shelf",
  effect: "+10% sponsor retainers & +1 reputation per trophy won; displays silverware in 3D Showroom & Garage.",
  bonus: {
    sponsorBonus: .1,
    trophyRepBonus: 1
  }
}, {
  id: "lounge",
  slot: "furniture",
  name: "Driver lounge",
  price: 1900,
  color: "#ac856d",
  effect: "+8% sponsor retainers & +15% off-season sponsor signing bonuses.",
  bonus: {
    sponsorBonus: .08,
    signingBonus: .15
  }
}, {
  id: "bench",
  slot: "furniture",
  name: "Motorsport tool bench",
  price: 1450,
  color: "#d94a39",
  grant: "dc-tool-wall",
  cosmeticDecor: "dc-tool-wall",
  effect: "−10% car repair & maintenance costs (stacks with Parts store & Mechanic).",
  bonus: {
    repairDiscount: .1
  }
}, {
  id: "racks",
  slot: "furniture",
  name: "Wheel display",
  price: 1200,
  color: "#a2a8b1",
  effect: "−10% tyre set costs & +2 tyre stock capacity.",
  bonus: {
    tyreDiscount: .1,
    tyreStockBonus: 2
  }
}, {
  id: "original",
  slot: "theme",
  name: "Factory graphite",
  price: 0,
  color: "#242e39",
  accent: "#ff482f",
  effect: "Standard factory bay finish.",
  bonus: {}
}, {
  id: "marine",
  slot: "theme",
  name: "Midnight blue",
  price: 850,
  color: "#10284f",
  accent: "#20d6f3",
  grant: "th-midnight",
  cosmeticTheme: "th-midnight",
  effect: "+3% race prize money from pro paddock presentation.",
  bonus: {
    prizeBonus: .03
  }
}, {
  id: "rosso",
  slot: "theme",
  name: "Paddock red",
  price: 1050,
  color: "#771926",
  accent: "#ff8b52",
  grant: "th-paddock",
  cosmeticTheme: "th-paddock",
  effect: "+4% sponsor retainers from works-style branding.",
  bonus: {
    sponsorBonus: .04
  }
}, {
  id: "racing",
  slot: "theme",
  name: "British racing green",
  price: 1200,
  color: "#10412f",
  accent: "#e9c37a",
  effect: "+4% race prize money from heritage prestige.",
  bonus: {
    prizeBonus: .04
  }
}, {
  id: "ice",
  slot: "theme",
  name: "Alpine white",
  price: 1400,
  color: "#d9e1e8",
  accent: "#358fdb",
  effect: "−5% routine car maintenance & repair costs (clean-room bay).",
  bonus: {
    repairDiscount: .05
  }
}, {
  id: "champ",
  slot: "theme",
  name: "Champion gold",
  price: 1750,
  color: "#302820",
  accent: "#e5bb53",
  grant: "th-gold",
  cosmeticTheme: "th-gold",
  effect: "+6% race & championship prize money.",
  bonus: {
    prizeBonus: .06
  }
}, {
  id: "bespoke",
  slot: "theme",
  name: "Custom paint studio",
  price: 2650,
  color: "#493685",
  accent: "#ff6948",
  effect: "−15% livery design costs & +5% sponsor retainers; custom wall/trim palette.",
  bonus: {
    liveryDiscount: .15,
    sponsorBonus: .05
  }
}, {
  id: "day",
  slot: "light",
  name: "Daylight white",
  price: 0,
  color: "#f6faff",
  effect: "Standard workshop daylight.",
  bonus: {}
}, {
  id: "amber",
  slot: "light",
  name: "Amber hour",
  price: 550,
  color: "#ffae57",
  effect: "+5% training XP from focused evening prep.",
  bonus: {
    xpBonus: .05
  }
}, {
  id: "blue",
  slot: "light",
  name: "Glacier blue",
  price: 700,
  color: "#6ac6ff",
  effect: "−4% repair & inspection costs (high-CRI bay lighting).",
  bonus: {
    repairDiscount: .04
  }
}, {
  id: "crimson",
  slot: "light",
  name: "Pit lane red",
  price: 800,
  color: "#ff3833",
  effect: "+5% session performance payouts.",
  bonus: {
    sessionBonus: .05
  }
}, {
  id: "uv",
  slot: "light",
  name: "Ultraviolet",
  price: 900,
  color: "#bb6eff",
  effect: "−6% repair costs (UV crack & fluid leak detection).",
  bonus: {
    repairDiscount: .06
  }
}, {
  id: "rgb",
  slot: "light",
  name: "RGB lighting rig",
  price: 2200,
  color: "#00e7ff",
  effect: "+8% sponsor retainers & +5% session payouts (broadcast media rig).",
  bonus: {
    sponsorBonus: .08,
    sessionBonus: .05
  }
}, {
  id: "basalt",
  slot: "floor",
  name: "Honed basalt",
  price: 0,
  color: "#69727c",
  effect: "Standard workshop floor.",
  bonus: {}
}, {
  id: "slate",
  slot: "floor",
  name: "Obsidian satin",
  price: 750,
  color: "#283038",
  effect: "−4% routine maintenance & repair costs.",
  bonus: {
    repairDiscount: .04
  }
}, {
  id: "pearl",
  slot: "floor",
  name: "Porcelain white",
  price: 950,
  color: "#edf0ee",
  effect: "−5% repair costs (instant fluid-leak spotting).",
  bonus: {
    repairDiscount: .05
  }
}, {
  id: "copper",
  slot: "floor",
  name: "Burnished copper",
  price: 1e3,
  color: "#ae7756",
  effect: "+4% sponsor retainers.",
  bonus: {
    sponsorBonus: .04
  }
}, {
  id: "grid",
  slot: "floor",
  name: "Chequer tiles",
  price: 1600,
  color: "#e9ebee",
  accent: "#30353b",
  grant: "dc-chequer-floor",
  cosmeticDecor: "dc-chequer-floor",
  effect: "+5% race prize money (classic race bay).",
  bonus: {
    prizeBonus: .05
  }
}, {
  id: "resin",
  slot: "floor",
  name: "Custom epoxy lab",
  price: 2350,
  color: "#7381ac",
  effect: "−8% repair & maintenance costs & +5% training XP.",
  bonus: {
    repairDiscount: .08,
    xpBonus: .05
  }
}];
export var showroomUpgradeById = id => SHOWROOM_UPGRADES.find(u => u.id === id);
/** Normalised 3D Showroom state from CareerState (including legacy unlock grants). */
export function showroomStateOf(st) {
  const saved = st.apexStudio;
  const grants = (st.unlocked ?? []).map(u => u.id);
  const owned = SHOWROOM_UPGRADES.filter(u => u.price === 0 || (saved?.owned?.includes(u.id) ?? false) || !!u.grant && grants.includes(u.grant)).map(u => u.id);
  const look = {
    ...SHOWROOM_DEFAULT_LOOK,
    ...(saved?.look ?? {}),
    furniture: Array.isArray(saved?.look?.furniture) ? SHOWROOM_UPGRADES.filter(u => u.slot === "furniture" && owned.includes(u.id) && saved.look.furniture.includes(u.id)).map(u => u.id) : []
  };
  for (const slot of ["theme", "light", "floor"]) if (!owned.includes(look[slot]) || showroomUpgradeById(look[slot])?.slot !== slot) look[slot] = SHOWROOM_DEFAULT_LOOK[slot];
  if (!saved) {
    const theme = {
      "th-midnight": "marine",
      "th-paddock": "rosso",
      "th-gold": "champ"
    }[st.cosmetics?.theme ?? ""];
    if (theme && owned.includes(theme)) look.theme = theme;
    for (const [award, id] of [["dc-trophy-shelf", "cabinet"], ["dc-tool-wall", "bench"], ["dc-chequer-floor", "grid"]]) {
      if (!st.cosmetics?.decor?.includes(award) || !owned.includes(id)) continue;
      if (id === "grid") look.floor = "grid";else if (!look.furniture.includes(id)) look.furniture.push(id);
    }
  }
  return {
    owned,
    look
  };
}
export function isShowroomEquipped(look, id) {
  const u = showroomUpgradeById(id);
  if (!u) return false;
  return u.slot === "furniture" ? look.furniture.includes(id) : look[u.slot] === id;
}
export function showroomBonuses(st) {
  if (!st) return {
    repairDiscount: 0,
    sponsorBonus: 0,
    signingBonus: 0,
    prizeBonus: 0,
    xpBonus: 0,
    sessionBonus: 0,
    tyreDiscount: 0,
    tyreStockBonus: 0,
    liveryDiscount: 0,
    trophyRepBonus: 0,
    ownedPaidCount: 0
  };
  const studio = showroomStateOf({
    apexStudio: st.apexStudio,
    unlocked: st.unlocked ?? [],
    cosmetics: st.cosmetics ?? {
      title: null,
      badge: null,
      theme: null,
      decor: []
    }
  });
  let repairDiscount = 0,
    sponsorBonus = 0,
    signingBonus = 0,
    prizeBonus = 0,
    xpBonus = 0,
    sessionBonus = 0,
    tyreDiscount = 0,
    tyreStockBonus = 0,
    liveryDiscount = 0,
    trophyRepBonus = 0,
    ownedPaidCount = 0;
  for (const id of studio.owned) {
    const u = showroomUpgradeById(id);
    if (!u || u.price <= 0) continue;
    ownedPaidCount++;
    const b = u.bonus;
    if (b.repairDiscount) repairDiscount += b.repairDiscount;
    if (b.sponsorBonus) sponsorBonus += b.sponsorBonus;
    if (b.signingBonus) signingBonus += b.signingBonus;
    if (b.prizeBonus) prizeBonus += b.prizeBonus;
    if (b.xpBonus) xpBonus += b.xpBonus;
    if (b.sessionBonus) sessionBonus += b.sessionBonus;
    if (b.tyreDiscount) tyreDiscount += b.tyreDiscount;
    if (b.tyreStockBonus) tyreStockBonus += b.tyreStockBonus;
    if (b.liveryDiscount) liveryDiscount += b.liveryDiscount;
    if (b.trophyRepBonus) trophyRepBonus += b.trophyRepBonus;
  }
  return {
    repairDiscount: +Math.min(.35, repairDiscount).toFixed(4),
    sponsorBonus: +Math.min(.3, sponsorBonus).toFixed(4),
    signingBonus: +Math.min(.3, signingBonus).toFixed(4),
    prizeBonus: +Math.min(.2, prizeBonus).toFixed(4),
    xpBonus: +Math.min(.25, xpBonus).toFixed(4),
    sessionBonus: +Math.min(.2, sessionBonus).toFixed(4),
    tyreDiscount: +Math.min(.2, tyreDiscount).toFixed(4),
    tyreStockBonus,
    liveryDiscount: +Math.min(.25, liveryDiscount).toFixed(4),
    trophyRepBonus,
    ownedPaidCount
  };
}
/** Purchase (if not owned) and equip/toggle a 3D Showroom upgrade directly from the Garage UI. */
export function buyOrEquipShowroomUpgrade(st, id, at = (/* @__PURE__ */new Date()).toISOString()) {
  if (!st.garage) throw new CareerError("Buy a garage first.");
  const item = showroomUpgradeById(id);
  if (!item) throw new CareerError("Unknown showroom upgrade.");
  const studio = showroomStateOf(st);
  const alreadyOwned = studio.owned.includes(id);
  const cost = alreadyOwned ? 0 : item.price;
  if (cost > 0 && st.credits < cost) throw new CareerError(`You need ${fmtCr(cost)} and have ${fmtCr(st.credits)}.`);
  const nextOwned = alreadyOwned ? studio.owned : [...studio.owned, id];
  const nextLook = {
    ...studio.look,
    furniture: [...studio.look.furniture]
  };
  if (item.slot === "furniture") {
    const on = nextLook.furniture.includes(id);
    nextLook.furniture = alreadyOwned && on ? nextLook.furniture.filter(x => x !== id) : on ? nextLook.furniture : [...nextLook.furniture, id];
  } else nextLook[item.slot] = id;
  let s = cost > 0 ? tx(st, -cost, "garage", "Showroom upgrade: " + item.name, "showroom:" + id, at) : st;
  let cosmetics = {
    ...s.cosmetics,
    decor: [...(s.cosmetics?.decor ?? [])]
  };
  if (item.cosmeticTheme && nextLook.theme === id) cosmetics.theme = item.cosmeticTheme;
  if (item.cosmeticDecor) {
    const fitted = isShowroomEquipped(nextLook, id);
    if (fitted && !cosmetics.decor.includes(item.cosmeticDecor)) cosmetics.decor.push(item.cosmeticDecor);
    if (!fitted) cosmetics.decor = cosmetics.decor.filter(d => d !== item.cosmeticDecor);
  }
  let reputation = s.reputation;
  if (!alreadyOwned && item.bonus.trophyRepBonus && s.trophies.length > 0) reputation += Math.min(10, s.trophies.length * item.bonus.trophyRepBonus);
  s = {
    ...s,
    reputation,
    cosmetics,
    apexStudio: {
      owned: nextOwned,
      look: nextLook
    }
  };
  if (cost > 0) s = news(s, "purchase", `Installed ${item.name} in the garage & 3D showroom (${item.effect}).`, void 0, at);
  return s;
}
