import { MAKER_CLUBS } from './makerClubs'

type BrandCar = { id?: string; name: string; series?: string; body?: string; brand?: string; credit?: { brand?: string } }
export var EXTRA = [{
  id: "brand-abarth",
  brand: "Abarth",
  title: "Abarth",
  colour: "#c8102e"
}, {
  id: "brand-fiat",
  brand: "Fiat",
  title: "Fiat",
  colour: "#8b1e3f"
}, {
  id: "brand-mini",
  brand: "MINI",
  title: "MINI",
  colour: "#111111"
}, {
  id: "brand-mazda",
  brand: "Mazda",
  title: "Mazda",
  colour: "#9b1b30"
}, {
  id: "brand-jaguar",
  brand: "Jaguar",
  title: "Jaguar",
  colour: "#1f4d3a"
}, {
  id: "brand-land-rover",
  brand: "Land Rover",
  title: "Land Rover",
  colour: "#0b4f3a"
}, {
  id: "brand-jeep",
  brand: "Jeep",
  title: "Jeep",
  colour: "#4d6b2a"
}, {
  id: "brand-gmc",
  brand: "GMC",
  title: "GMC",
  colour: "#b91c1c"
}, {
  id: "brand-aston",
  brand: "Aston Martin",
  title: "Aston Martin",
  colour: "#0b3d2e"
}, {
  id: "brand-chevrolet",
  brand: "Chevrolet",
  title: "Chevrolet",
  colour: "#d4a017"
}, {
  id: "brand-subaru",
  brand: "Subaru",
  title: "Subaru",
  colour: "#1d4ed8"
}, {
  id: "brand-citroen",
  brand: "Citroën",
  title: "Citroën",
  colour: "#c8102e"
}, {
  id: "brand-skoda",
  brand: "Škoda",
  title: "Škoda",
  colour: "#4caf50"
}, {
  id: "brand-volvo",
  brand: "Volvo",
  title: "Volvo",
  colour: "#1c3f6e"
}, {
  id: "brand-maserati",
  brand: "Maserati",
  title: "Maserati",
  colour: "#0b1f4b"
}, {
  id: "brand-ruf",
  brand: "Ruf",
  title: "Ruf",
  colour: "#f5d000"
}, {
  id: "brand-shelby",
  brand: "Shelby",
  title: "Shelby",
  colour: "#1d4ed8"
}, {
  id: "brand-cadillac",
  brand: "Cadillac",
  title: "Cadillac",
  colour: "#8b1e3f"
}, {
  id: "brand-ginetta",
  brand: "Ginetta",
  title: "Ginetta",
  colour: "#f97316"
}, {
  id: "brand-ktm",
  brand: "KTM",
  title: "KTM",
  colour: "#ff6a00"
}, {
  id: "brand-praga",
  brand: "Praga",
  title: "Praga",
  colour: "#c8102e"
}, {
  id: "brand-glickenhaus",
  brand: "Glickenhaus",
  title: "Glickenhaus",
  colour: "#111111"
}, {
  id: "brand-suzuki",
  brand: "Suzuki",
  title: "Suzuki",
  colour: "#e30613"
}, {
  id: "brand-lada",
  brand: "Lada",
  title: "Lada",
  colour: "#d52b1e"
}, {
  id: "brand-mitsubishi",
  brand: "Mitsubishi",
  title: "Mitsubishi",
  colour: "#e60012"
}, {
  id: "brand-tatuus",
  brand: "Tatuus",
  title: "Tatuus",
  colour: "#1d4ed8"
}, {
  id: "brand-mygale",
  brand: "Mygale",
  title: "Mygale",
  colour: "#0f766e"
}, {
  id: "brand-dallara",
  brand: "Dallara",
  title: "Dallara",
  colour: "#b91c1c"
}, {
  id: "brand-oreca",
  brand: "Oreca",
  title: "Oreca",
  colour: "#111827"
}, {
  id: "brand-adess",
  brand: "Adess",
  title: "Adess",
  colour: "#e5e7eb"
}];
export var DEALER_BRANDS = [{
  id: "vwclub",
  brand: "Volkswagen",
  title: "Volkswagen",
  colour: "#3b82f6"
}, ...MAKER_CLUBS.map(c => ({
  id: c.id,
  brand: c.brand,
  title: c.brand,
  colour: c.colour
})), ...EXTRA];
export var RULES = [{
  brand: "Volkswagen",
  re: /volkswagen|\bvw\b/i
}, {
  brand: "Alfa Romeo",
  re: /alfa/i
}, {
  brand: "Abarth",
  re: /abarth/i
}, {
  brand: "Fiat",
  re: /\bfiat\b/i
}, {
  brand: "Honda",
  re: /honda/i
}, {
  brand: "Peugeot",
  re: /peugeot/i
}, {
  brand: "Audi",
  re: /audi/i
}, {
  brand: "Shelby",
  re: /shelby/i
}, {
  brand: "Ford",
  re: /ford/i
}, {
  brand: "Toyota",
  re: /toyota/i
}, {
  brand: "Mercedes-Benz",
  re: /mercedes|\bamg\b/i
}, {
  brand: "Hyundai",
  re: /hyundai/i
}, {
  brand: "Renault",
  re: /renault/i
}, {
  brand: "Opel",
  re: /opel/i
}, {
  brand: "BMW",
  re: /\bbmw\b/i
}, {
  brand: "Lotus",
  re: /lotus/i
}, {
  brand: "McLaren",
  re: /mclaren/i
}, {
  brand: "Ruf",
  re: /\bruf\b/i
}, {
  brand: "Porsche",
  re: /porsche/i
}, {
  brand: "Ferrari",
  re: /ferrari/i
}, {
  brand: "Lamborghini",
  re: /lamborghini/i
}, {
  brand: "Pagani",
  re: /pagani/i
}, {
  brand: "Adess",
  re: /adess/i
}, {
  brand: "Nissan",
  re: /nissan/i
}, {
  brand: "MINI",
  re: /\bmini\b/i
}, {
  brand: "Mazda",
  re: /mazda/i
}, {
  brand: "Jaguar",
  re: /jaguar/i
}, {
  brand: "Land Rover",
  re: /land\s*rover|range\s*rover/i
}, {
  brand: "Jeep",
  re: /\bjeep\b/i
}, {
  brand: "GMC",
  re: /\bgmc\b/i
}, {
  brand: "Aston Martin",
  re: /aston/i
}, {
  brand: "Chevrolet",
  re: /chevrolet|corvette/i
}, {
  brand: "Subaru",
  re: /subaru/i
}, {
  brand: "Citroën",
  re: /citro/i
}, {
  brand: "Škoda",
  re: /skoda|škoda/i
}, {
  brand: "Volvo",
  re: /volvo/i
}, {
  brand: "Maserati",
  re: /maserati/i
}, {
  brand: "Cadillac",
  re: /cadillac/i
}, {
  brand: "Ginetta",
  re: /ginetta/i
}, {
  brand: "KTM",
  re: /\bktm\b|x-bow/i
}, {
  brand: "Praga",
  re: /praga/i
}, {
  brand: "Glickenhaus",
  re: /glickenhaus/i
}, {
  brand: "Suzuki",
  re: /suzuki/i
}, {
  brand: "Lada",
  re: /\blada\b/i
}, {
  brand: "Mitsubishi",
  re: /mitsubishi/i
}, {
  brand: "Tatuus",
  re: /tatuus/i
}, {
  brand: "Mygale",
  re: /mygale/i
}, {
  brand: "Dallara",
  re: /dallara/i
}, {
  brand: "Oreca",
  re: /oreca/i
}, {
  brand: "Adess",
  re: /adess/i
}];
const BRAND_ALIAS: Record<string, string> = {
  vw: "Volkswagen",
  volkswagen: "Volkswagen",
  mercedes: "Mercedes-Benz",
  "mercedes-benz": "Mercedes-Benz",
  "mercedes benz": "Mercedes-Benz",
  "mercedes-amg": "Mercedes-Benz",
  "mercedes amg": "Mercedes-Benz",
  amg: "Mercedes-Benz",
  skoda: "Škoda",
  škoda: "Škoda",
  citroen: "Citroën",
  citroën: "Citroën",
  mini: "MINI",
  bmw: "BMW",
  gmc: "GMC",
  ktm: "KTM",
  ruf: "Ruf",
  "lotus classic cars": "Lotus",
  "scuderia glickenhaus": "Glickenhaus",
  lada: "Lada"
};
const NOT_A_MANUFACTURER = new Set(["other", "unknown", "n/a", "none", "various", "formula", "formula ultra", "kart", "karting"]);
function brandFromField(text: string) {
  const raw = text.trim();
  if (!raw || NOT_A_MANUFACTURER.has(raw.toLowerCase())) return null;
  const alias = BRAND_ALIAS[raw.toLowerCase()];
  if (alias) return alias;
  const exact = DEALER_BRANDS.find((b) => b.brand.toLowerCase() === raw.toLowerCase());
  if (exact) return exact.brand;
  for (const rule of RULES) if (rule.re.test(raw)) return rule.brand;
  return raw;
}
/** Manufacturer for the dealership. Uses the catalogue brand, the mod credit brand, or a scanned ui_car.json brand. The car name is not used. */
export function carBrand(car: BrandCar) {
  const explicit = (car.brand || car.credit?.brand || "").trim();
  if (!explicit) return null;
  return brandFromField(explicit);
}
export function carsForBrand<T extends BrandCar>(cars: T[], brand: string) {
  return cars.filter(c => carBrand(c) === brand);
}
export function carsWithoutBrand<T extends BrandCar>(cars: T[]) {
  return cars.filter(c => !carBrand(c));
}
export var dealerBrandById = (id: string) => DEALER_BRANDS.find(b => b.id === id);
/** Brand tiles for the dealership: known manufacturers, plus any other real brand named in the car data. */
export function dealerHeroes<T extends BrandCar>(cars: T[]) {
  const known = DEALER_BRANDS.filter((b) => carsForBrand(cars, b.brand).length > 0);
  const seen = new Set(known.map((b) => b.brand));
  const extra: { id: string; brand: string; title: string; colour: string }[] = [];
  for (const car of cars) {
    const brand = carBrand(car);
    if (!brand || seen.has(brand)) continue;
    seen.add(brand);
    extra.push({ id: "brand-" + brand.toLowerCase().replace(/[^a-z0-9]+/g, "-"), brand, title: brand, colour: "#94a3b8" });
  }
  return [...known, ...extra];
}
