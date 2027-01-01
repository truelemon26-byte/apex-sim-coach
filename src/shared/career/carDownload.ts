// @ts-nocheck
export var STEAM_AC = "https://store.steampowered.com/app/244210/Assetto_Corsa/";
export var STEAM_AMS2 = "https://store.steampowered.com/app/1066890/Automobilista_2/";
/** Verified Assetto World pages for catalogue cars that had no link of their own. */
export var CAR_DOWNLOADS = {
  "hh-civic-ek9": "https://www.assettoworld.com/car/honda-civic-type-r-ek9-1",
  "hh-205": "https://www.assettoworld.com/car/peugeot-205-gti-tt-1",
  "hh-mini-jcw": "https://www.assettoworld.com/car/mini-john-cooper-works-r56-2009-1",
  "hh-polo-gts": "https://www.assettoworld.com/car/volkswagen-polo-gti-2014",
  "rally-205": "https://www.assettoworld.com/car/peugeot-205-rallye-1900-f2000",
  "vw-lupo": "https://www.assettoworld.com/car/volkswagen-fox-l2010",
  "vw-polo-classic": "https://www.assettoworld.com/car/volkswagen-polo-gti-2014",
  "kart-rental": "https://www.assettoworld.com/car/rental-kart-outdoor",
  "kart-race4t": "https://www.assettoworld.com/car/sodi-rt10-gx390",
  "kart-125": "https://www.assettoworld.com/car/kart-125-1",
  "kart-shifter": "https://www.assettoworld.com/car/kart-125-shifter",
  "kart-super": "https://www.assettoworld.com/car/superkart-250cc-international-1",
  "vin-alfa-158": "https://www.assettoworld.com/car/alfa-romeo-158-alfetta",
  "vin-jaguar-dtype": "https://www.assettoworld.com/car/jaguar-d-type",
  "vin-ferrari-500": "https://www.assettoworld.com/car/1952-ferrari-500-f2",
  "vin-jaguar-xk120": "https://www.assettoworld.com/car/jaguar-xk120",
  "vin-aston-db3s": "https://www.assettoworld.com/car/aston-martin-db3s-atcc-50s-sports-car-series",
  "vin-mercedes-w196": "https://www.assettoworld.com/car/f1-1955-mercedes-w196",
  "hh-s-scirocco-gts": "https://www.assettoworld.com/car/volkswagen-golf-gti-mk75-dsg",
  "hh-s-gr-yaris": "https://www.assettoworld.com/car/toyota-gr-yaris-1st-edition-rz-high-performance-20",
  "hh-s-a45-amg-awd": "https://www.assettoworld.com/car/mercedes-benz-a45-amg-w176"
};
export var http = url => typeof url === "string" && /^https?:\/\//i.test(url) ? url : null;
export function carDownloadUrl(car) {
  const aw = [car.modUrl, car.rec?.url].map(http).find(u => u && /assettoworld\.com\/car\//i.test(u));
  if (aw) return aw;
  if (CAR_DOWNLOADS[car.id]) return CAR_DOWNLOADS[car.id];
  if (car.rec?.stock || car.sims.some(s => s.sim === "ac" && (s.ownership === "base" || s.ownership === "dlc"))) return STEAM_AC;
  if (car.sims.some(s => s.sim === "ams2")) return STEAM_AMS2;
  return http(car.modUrl) ?? http(car.rec?.url) ?? "https://store.steampowered.com/app/244210/Assetto_Corsa/";
}
export function carDownloadLabel(url) {
  if (/assettoworld\.com/i.test(url)) return "Download";
  if (/steampowered\.com/i.test(url)) return "Steam";
  return "Download";
}
