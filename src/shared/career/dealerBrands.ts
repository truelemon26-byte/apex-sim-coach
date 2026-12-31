import { MAKER_CLUBS } from './makerClubs'

type BrandCar = { name: string; series?: string; body?: string }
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
  id: "brand-go-karts",
  brand: "Go Karts",
  title: "Go Karts",
  colour: "#003b77"
}, {
  id: "brand-tatuus",
  brand: "Tatuus",
  title: "Tatuus",
  colour: "#c8102e"
}, {
  id: "brand-dallara",
  brand: "Dallara",
  title: "Dallara",
  colour: "#1d4ed8"
}, {
  id: "brand-mygale",
  brand: "Mygale",
  title: "Mygale",
  colour: "#0f766e"
}, {
  id: "brand-alpine",
  brand: "Alpine",
  title: "Alpine",
  colour: "#ff87bc"
}, {
  id: "brand-williams",
  brand: "Williams",
  title: "Williams",
  colour: "#1868db"
}, {
  id: "brand-haas",
  brand: "Haas",
  title: "Haas",
  colour: "#ffffff"
}, {
  id: "brand-red-bull",
  brand: "Red Bull",
  title: "Red Bull",
  colour: "#1e3a8a"
}, {
  id: "brand-racing-bulls",
  brand: "Racing Bulls",
  title: "Racing Bulls",
  colour: "#6692ff"
}, {
  id: "brand-tyrrell",
  brand: "Tyrrell",
  title: "Tyrrell",
  colour: "#1e3a8a"
}, {
  id: "brand-lola",
  brand: "Lola",
  title: "Lola",
  colour: "#c8102e"
}, {
  id: "brand-oreca",
  brand: "Oreca",
  title: "Oreca",
  colour: "#0d64ff"
}, {
  id: "brand-suzuki",
  brand: "Suzuki",
  title: "Suzuki",
  colour: "#e10600"
}, {
  id: "brand-lada",
  brand: "Lada",
  title: "Lada",
  colour: "#1d4ed8"
}, {
  id: "brand-mitsubishi",
  brand: "Mitsubishi",
  title: "Mitsubishi",
  colour: "#e10600"
}, {
  id: "brand-skip-barber",
  brand: "Skip Barber",
  title: "Skip Barber",
  colour: "#111111"
}, {
  id: "brand-lexus",
  brand: "Lexus",
  title: "Lexus",
  colour: "#1a1a1a"
}, {
  id: "brand-bentley",
  brand: "Bentley",
  title: "Bentley",
  colour: "#0b3d2e"
}, {
  id: "brand-dodge",
  brand: "Dodge",
  title: "Dodge",
  colour: "#c8102e"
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
  brand: "Go Karts",
  re: /kart/i
}, {
  brand: "Tatuus",
  re: /tatuus/i
}, {
  brand: "Dallara",
  re: /dallara/i
}, {
  brand: "Mygale",
  re: /mygale/i
}, {
  brand: "Oreca",
  re: /oreca/i
}, {
  brand: "Williams",
  re: /williams/i
}, {
  brand: "Haas",
  re: /\bhaas\b/i
}, {
  brand: "Red Bull",
  re: /red bull/i
}, {
  brand: "Racing Bulls",
  re: /racing bulls|vcarb/i
}, {
  brand: "Alpine",
  re: /alpine/i
}, {
  brand: "Tyrrell",
  re: /tyrrell/i
}, {
  brand: "Lola",
  re: /\blola\b/i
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
  brand: "Skip Barber",
  re: /skip barber/i
}];
export function carBrand(car: BrandCar & { manufacturer?: string }) {
  if (car.manufacturer) return car.manufacturer;
  if (car.series === "kart" || car.body === "kart" || /kart/i.test(car.name)) return "Go Karts";
  for (const rule of RULES) if (rule.re.test(car.name)) return rule.brand;
  return "Unassigned";
}
export function carsForBrand<T extends BrandCar>(cars: T[], brand: string) {
  return cars.filter(c => carBrand(c) === brand);
}
export var dealerBrandById = (id: string) => DEALER_BRANDS.find(b => b.id === id);
