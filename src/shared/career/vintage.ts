// @ts-nocheck
import { careerCarById } from './catalog'
import { canEnterTournamentAlongsideFormula, vintageRaceLaps } from './formulaCalendar'
import { allCareerCars } from './mapping'
import { STOCK_TRACKS } from './tracks'
export var car = (name, discipline, url, carId, stock = false) => ({
  kind: "car",
  name,
  discipline,
  url,
  stock,
  carId
});
export var track = (name, discipline, url, folder, layout, stock = false) => ({
  kind: "track",
  name,
  discipline,
  url,
  stock,
  folder,
  layout
});
/** Decade cups named for a driver who defined that era. Cars and tracks use catalogue entries or existing mod-list pages. */
export var VINTAGE_CUPS = [{
  id: "1950",
  name: "Fangio Cup",
  driver: "Juan Manuel Fangio",
  years: "1950s",
  colour: "#d6b25e",
  prize: 2200,
  cars: [car("Alfa Romeo 158 Alfetta", "Grand Prix", "https://www.assettoworld.com/car/alfa-romeo-158-alfetta", "vin-alfa-158"), car("Maserati 250F", "Grand Prix", "", "vin-maserati-250f"), car("Jaguar D-Type", "Sports car", "https://www.assettoworld.com/car/jaguar-d-type", "vin-jaguar-dtype"), car("Ferrari 500 F2", "Grand Prix", "", "vin-ferrari-500"), car("Jaguar XK120", "Sports car", "", "vin-jaguar-xk120"), car("Aston Martin DB3S", "Sports car", "", "vin-aston-db3s"), car("Mercedes-Benz W196", "Grand Prix", "", "vin-mercedes-w196"), car("Mercedes-Benz 300SL", "Sports car", "https://www.assettoworld.com/car/mercedes-benz-300sl", "vin-merc-300sl"), car("Mercedes-Benz 300 SLR Uhlenhaut Coupe (W196S)", "Sports car", "https://www.assettoworld.com/car/mercedes-benz-300-slr-uhlenhaut-coupe-w196s", "vin-merc-300slr-uhlenhaut"), car("Mercedes-Benz 300 SL W194", "Endurance", "https://www.assettoworld.com/car/mercedes-benz-300-sl-w194-1", "vin-merc-300sl-w194"), car("Aston Martin DBR1", "Endurance", "https://www.assettoworld.com/car/aston-martin-dbr1", "vin-aston-dbr1"), car("Jaguar C-Type S1", "Sports car", "https://www.assettoworld.com/car/jaguar-c-type-s1", "vin-jaguar-ctype"), car("Ferrari 250 TRI 59/60 Spyder Fantuzzi", "Endurance", "https://www.assettoworld.com/car/ferrari-250-tri-5960-spyder-fantuzzi", "vin-ferrari-250-tri"), car("BMW 507 Roadster", "Sports car", "https://www.assettoworld.com/car/1958-bmw-507-roadster", "vin-bmw-507"), car("Chevrolet Corvette C1", "Sports car", "https://www.assettoworld.com/car/chevrolet-corvette-c1", "vin-chevy-corvette-c1"), car("Chevrolet Bel Air 1957 Nascar", "Touring", "https://www.assettoworld.com/car/chevrolet-bel-air-1957-nascar", "vin-chevy-belair-nascar"), car("Cadillac Series 61 Le Monstre", "Endurance", "https://www.assettoworld.com/car/nm-cadillac-series-61-le-monstre-1950", "vin-cadillac-le-monstre"), car("Maserati 3500 GT", "GT", "https://www.assettoworld.com/car/maserati-3500-gt-1959-1", "vin-maserati-3500gt"), car("Ford Thunderbird 1958", "Sports car", "https://www.assettoworld.com/car/rbrc-ford-thunderbird", "vin-ford-thunderbird-58")],
  tracks: [track("Brands Hatch GP", "Grand Prix", "", "ks_brands_hatch", "gp", true), track("Monza", "Grand Prix", "", "monza", void 0, true), track("Monza 1966 Full (with banking)", "Grand Prix", "", "ks_monza66", "full", true), track("Silverstone 1967", "Grand Prix", "", "ks_silverstone1967", void 0, true), track("Nordschleife", "Grand Prix", "", "ks_nordschleife", "nordschleife", true), track("Reims-Gueux 1950", "Grand Prix", "https://www.assettoworld.com/track/reims-gueux-1950", "rmi_reims1950"), track("Avus", "Grand Prix", "https://www.assettoworld.com/track/avus", "avus"), track("Brooklands Motor Circuit", "Historic circuit", "https://www.assettoworld.com/track/brooklands-motor-circuit", "brooklands", "layout_long"), track("Daytona Beach", "Touring", "https://www.assettoworld.com/track/daytona-beach", "aa_Daytona_Beach"), track("Spa-Francorchamps 1938", "Grand Prix", "https://www.assettoworld.com/track/spa-francorchamps-1938", "rj_spa_1938"), track("Targa Florio (Full Circuit)", "Endurance", "https://www.assettoworld.com/track/targa-florio-full-circuit-2", "simtraxx_targa_florio", "full_circuit")]
}, {
  id: "1960",
  name: "Clark Cup",
  driver: "Jim Clark",
  years: "1960s",
  colour: "#c45c26",
  prize: 2600,
  cars: [car("Fiat-Abarth 595 (classic tarmac)", "Rally", "", "rally-595", true), car("Volkswagen New Beetle Cup", "Touring", "https://www.overtake.gg/downloads/volkswagen-new-beetle-cup.55455/", "vw-beetle"), car("Ferrari 250 GTO", "GT", "", "vin-ferrari-250gto"), car("Lotus 25", "Grand Prix", "", "vin-lotus-25"), car("Lotus 49", "Grand Prix", "", "vin-lotus-49"), car("Ford GT40", "GT", "", "vin-ford-gt40"), car("Shelby Cobra 427 SC", "GT", "", "vin-cobra-427"), car("Ferrari 312/67", "Grand Prix", "", "vin-ferrari-312-67", true), car("Alfa Romeo 33 Stradale", "Sports car", "", "vin-alfa-33", true), car("Ferrari 330 P4", "Endurance", "", "vin-ferrari-330p4", true), car("Porsche 908 LH", "Endurance", "", "vin-porsche-908", true), car("Aston Martin DB4 GT", "GT", "https://www.assettoworld.com/car/aston-martin-db4-gt-1", "vin-aston-db4-gt"), car("Jaguar E-Type Lightweight", "GT", "https://www.assettoworld.com/car/gtc60-jaguar-e-type-lightweight", "vin-jaguar-etype-lw"), car("Porsche 904/6 GTC60", "Endurance", "https://www.assettoworld.com/car/gtc60-porsche-9046", "vin-porsche-904-6"), car("Porsche 906 Spyder", "Endurance", "https://www.assettoworld.com/car/porsche-906-spyder", "vin-porsche-906-spyder"), car("Alfa Romeo Giulia TZ2 Endurance", "Endurance", "https://www.assettoworld.com/car/alfa-romeo-giulia-tz2-endurance", "vin-alfa-tz2"), car("Ford Cortina Lotus Mk2", "Touring", "https://www.assettoworld.com/car/ford-cortina-lotus-mk2", "vin-ford-cortina-lotus"), car("MINI Cooper S 1966", "Touring", "https://www.assettoworld.com/car/austin-mini-cooper-s-1966", "vin-mini-cooper-s-66"), car("Abarth 593 1964", "Touring", "https://www.assettoworld.com/car/abarth-593-1964", "vin-abarth-593-64"), car("Ford Mustang 1966", "GT", "https://www.assettoworld.com/car/ford-mustang-1966-1", "vin-ford-mustang-66"), car("Chevrolet Camaro 1969 Z/28", "Touring", "https://www.assettoworld.com/car/chevrolet-camaro-1969-z28", "vin-chevy-camaro-69-z28"), car("Mercedes-Benz 300 SEL 6.3", "Touring", "https://www.assettoworld.com/car/mercedes-benz-300-sel-63-1", "vin-merc-300sel-63"), car("Lola T70 MkII Spyder Chevrolet", "Endurance", "https://www.assettoworld.com/car/lola-t70-mkii-spyder-chevrolet-59", "vin-lola-t70-mk2")],
  tracks: [track("Monza Junior (1966)", "Club circuit", "", "ks_monza66", "junior", true), track("Spa-Francorchamps", "Grand Prix", "", "spa", void 0, true), track("Monza 1966 Road", "Grand Prix", "", "ks_monza66", "road", true), track("Nürburgring GP", "Grand Prix", "", "ks_nurburgring", "layout_gp_a", true), track("Silverstone 1967", "Grand Prix", "", "ks_silverstone1967", void 0, true), track("Reims-Gueux 1950", "Grand Prix", "https://www.assettoworld.com/track/reims-gueux-1950", "rmi_reims1950"), track("Targa Florio (Full Circuit)", "Endurance", "https://www.assettoworld.com/track/targa-florio-full-circuit-2", "simtraxx_targa_florio", "full_circuit"), track("Nordschleife 1967", "Grand Prix", "https://www.assettoworld.com/track/nordschleife-1967", "67nord"), track("Monaco 1966", "Grand Prix", "https://www.assettoworld.com/track/monaco-1966", "monaco_1966"), track("Le Mans 1967", "Endurance", "https://www.assettoworld.com/track/le-mans-1967", "rj_lemans_1967"), track("Spa-Francorchamps 1966", "Grand Prix", "https://www.assettoworld.com/track/spa-1966", "spa_1966"), track("Rouen-les-Essarts 1962", "Grand Prix", "https://www.assettoworld.com/track/rouen-les-essarts-1962-long", "rouen_1962", "long"), track("Brno 1965", "Historic circuit", "https://www.assettoworld.com/track/brno-1965", "gb_brno65"), track("Kyalami 1967", "Grand Prix", "https://www.assettoworld.com/track/kyalami-1967-1", "kyalami_1967"), track("Watkins Glen 1967", "Grand Prix", "https://www.assettoworld.com/track/watkins-glen-1967-reworked", "glen_reworked"), track("Monza 1966 (WSC 10km)", "Endurance", "https://www.assettoworld.com/track/monza-1966-world-sportscar-championship", "ks_monza66", "wsc")]
}, {
  id: "1970",
  name: "Lauda Cup",
  driver: "Niki Lauda",
  years: "1970s",
  colour: "#c8102e",
  prize: 3e3,
  cars: [car("Ford Escort RS1600 (Mk1)", "Rally", "", "rally-escort", true), car("VW Golf Mk1 GTI", "Hot hatch", "", "vw-golf-mk1", true), car("Ferrari 312T", "Grand Prix", "", "f1-ferrari-312t", true), car("Lotus 72D", "Grand Prix", "", "vin-lotus-72d"), car("Porsche 917 K", "Endurance", "", "vin-porsche-917k"), car("Lamborghini Miura SV", "GT", "", "vin-miura-sv"), car("Porsche 917/30", "Endurance", "", "vin-porsche-917-30", true), car("Porsche 911 Carrera RSR", "GT", "", "vin-porsche-911-rsr", true), car("Porsche 935/78 Moby Dick", "GT", "", "vin-porsche-935", true), car("McLaren M23", "Grand Prix", "https://www.assettoworld.com/car/f1c75-mclaren", "vin-mclaren-m23"), car("Formula 1 Tyrrell P34", "Grand Prix", "https://www.assettoworld.com/car/f1c75-tyrrell-p34", "vin-tyrrell-p34"), car("Ferrari 512M", "Endurance", "https://www.assettoworld.com/car/ferrari-512m", "vin-ferrari-512m"), car("BMW 3.0 CSL (E9)", "Touring", "https://www.assettoworld.com/car/bmw-30-csl-e9", "vin-bmw-30-csl"), car("BMW M1 (E26)", "GT", "https://www.assettoworld.com/car/bmw-e26-m1-79", "vin-bmw-m1-79"), car("Ford Capri RS 2600", "Touring", "https://www.assettoworld.com/car/ford-capri-rs-2600", "vin-ford-capri-rs2600"), car("Ford Escort MkII Rally Spec", "Rally", "https://www.assettoworld.com/car/ford-escort-mark-ii-rally-spec-night", "vin-ford-escort-mk2-rally"), car("Fiat 131 Abarth S1", "Rally", "https://www.assettoworld.com/car/fiat-131-abarth-s1", "vin-fiat-131-abarth"), car("Porsche 911 3.0 Turbo", "GT", "https://www.assettoworld.com/car/1976-porsche-911-30-turbo", "vin-porsche-911-30-turbo"), car("Nissan Fairlady 240Z (S30Z)", "GT", "https://www.assettoworld.com/car/nissan-fairlady-240z-s30z", "vin-nissan-240z"), car("Ford Falcon XB ATCC Group C", "Touring", "https://www.assettoworld.com/car/atcc-grpc-ford-falcon-xb", "vin-ford-falcon-xb-atcc"), car("Ayrton Senna DAP Kart 1978", "Karting", "https://www.assettoworld.com/car/ayrton-senna-dap-kart", "vin-senna-dap-kart"), car("Škoda 130 RS Gr2", "Rally", "https://www.assettoworld.com/car/skoda-130-rs-gr2", "mod-skoda-130-rs-gr2")],
  tracks: [track("Brands Hatch GP", "Grand Prix", "", "ks_brands_hatch", "gp", true), track("Nürburgring Sprint", "Club circuit", "", "ks_nurburgring", "layout_sprint_a", true), track("Nürburgring GP", "Grand Prix", "", "ks_nurburgring", "layout_gp_a", true), track("Nordschleife", "Grand Prix", "", "ks_nordschleife", "nordschleife", true), track("Zandvoort", "Grand Prix", "", "ks_zandvoort", void 0, true), track("Targa Florio (Full Circuit)", "Endurance", "https://www.assettoworld.com/track/targa-florio-full-circuit-2", "simtraxx_targa_florio", "full_circuit"), track("Nordschleife 1967", "Grand Prix", "https://www.assettoworld.com/track/nordschleife-1967", "67nord"), track("Kyalami 1967", "Grand Prix", "https://www.assettoworld.com/track/kyalami-1967-1", "kyalami_1967"), track("Watkins Glen 1967", "Grand Prix", "https://www.assettoworld.com/track/watkins-glen-1967-reworked", "glen_reworked"), track("Monaco 1975", "Grand Prix", "https://www.assettoworld.com/track/monaco-1975"), track("Sebring 1970", "Endurance", "https://www.assettoworld.com/track/sebring-1970", "seb70"), track("Montjuïc 1975", "Grand Prix", "https://www.assettoworld.com/track/montjuich-1975", "montjuich1975"), track("Long Beach 1979", "Grand Prix", "https://www.assettoworld.com/track/long-beach-1979", "79beach"), track("Dijon-Prenois 1979", "Grand Prix", "https://www.assettoworld.com/track/dijon-prenois-1979", "dijon-prenois1979", "gp")]
}, {
  id: "1980",
  name: "Senna Cup",
  driver: "Ayrton Senna",
  years: "1980s",
  colour: "#f5d000",
  prize: 3600,
  cars: [car("Peugeot 205 GTI", "Hot hatch", "", "hh-205", true), car("Audi Sport quattro (rally)", "Rally", "", "rally-quattro", true), car("Ford Sierra RS500 Cosworth BTCC", "Touring", "https://www.overtake.gg/downloads/ford-sierra-cosworth-rs500-pack.24027/"), car("Fiat Uno Turbo i.e 1985", "Hot hatch", "https://www.assettoworld.com/car/fiat-uno-turbo-ie-1985-1"), car("Lotus 98T", "Grand Prix", "", "f2-lotus-98t", true), car("BMW M3 E30", "Touring", "", "vin-bmw-m3-e30", true), car("Ferrari F40", "GT", "", "vin-ferrari-f40", true), car("Mercedes-Benz C9", "Endurance", "", "rec-endurance-mercedes-benz-c9", true), car("Porsche 962C Long Tail", "Endurance", "", "end-porsche-962c-lt", true), car("Ferrari 288 GTO", "GT", "", "vin-ferrari-288gto", true), car("Toyota AE86", "Touring", "", "vin-toyota-ae86", true), car("Lamborghini Countach", "GT", "", "vin-countach", true), car("Audi Sport quattro", "Rally", "", "vin-audi-quattro", true), car("Ruf Yellowbird", "GT", "", "vin-ruf-yellowbird", true), car("BMW M3 E30 Group A", "Touring", "", "vin-bmw-m3-gra", true), car("McLaren MP4/4", "Grand Prix", "https://www.assettoworld.com/car/mclaren-mp44-2", "vin-mclaren-mp4-4"), car("McLaren MP4/1B", "Grand Prix", "https://www.assettoworld.com/car/mclaren-mp41b", "vin-mclaren-mp4-1b"), car("Lotus 101", "Grand Prix", "https://www.assettoworld.com/car/lotus-101", "vin-lotus-101"), car("Jaguar XJR-9 LM", "Endurance", "https://www.assettoworld.com/car/jaguar-xjr-9-lm-3", "vin-jaguar-xjr9"), car("Porsche 935/80", "Endurance", "https://www.assettoworld.com/car/porsche-93580", "vin-porsche-935-80"), car("Toyota Celica ST165 WRC (GrA)", "Rally", "https://www.assettoworld.com/car/toyota-celica-st165-wrc-gra", "vin-toyota-celica-st165"), car("Audi Sport Quattro (GrB)", "Rally", "https://www.assettoworld.com/car/audi-sport-quattro-grb", "vin-audi-quattro-grb"), car("Audi Quattro A2", "Rally", "https://www.assettoworld.com/car/audi-quattro-a2", "vin-audi-quattro-a2"), car("Volvo 240 WTCC 1987", "Touring", "https://www.assettoworld.com/car/wtcc-1987-volvo-240", "vin-volvo-240-wtcc87"), car("Opel Manta 400 GrB", "Rally", "https://www.assettoworld.com/car/opel-manta-400-grb", "vin-opel-manta-400-grb"), car("Nissan Silvia S13", "Touring", "https://www.assettoworld.com/car/nissan-silvia-s13", "vin-nissan-silvia-s13"), car("Peugeot 205 Rally 1988", "Rally", "https://www.assettoworld.com/car/peugeot-205-rally", "vin-peugeot-205-rally-88")],
  tracks: [track("Goodwood", "Historic circuit", "https://www.assettoworld.com/track/goodwood-2", "goodwood_circuit", "dry"), track("Imola", "Grand Prix", "", "imola", void 0, true), track("Silverstone GP", "Grand Prix", "", "ks_silverstone", "gp", true), track("Brands Hatch GP", "Grand Prix", "", "ks_brands_hatch", "gp", true), track("Spa-Francorchamps", "Grand Prix", "", "spa", void 0, true), track("Monaco 1988", "Grand Prix", "https://www.assettoworld.com/track/monaco-1988-mon"), track("Hockenheimring GP 1988", "Grand Prix", "https://www.assettoworld.com/track/hockenheimring-gp-1988", "hockenheimring1988", "gp"), track("Paul Ricard 1988", "Grand Prix", "https://www.assettoworld.com/track/paul-ricard-1988-le-castellet-fra", "paul_ricard1988"), track("Adelaide 1988", "Grand Prix", "https://www.assettoworld.com/track/adelaide-1988", "adelaide_1988"), track("Hungaroring 1988", "Grand Prix", "https://www.assettoworld.com/track/hungaroring-1988-1", "hungaroring1988"), track("Le Mans 1985", "Endurance", "https://www.assettoworld.com/track/le-mans-1985"), track("Suzuka 1988 (No Chicane)", "Grand Prix", "https://www.assettoworld.com/track/suzuka-circuit-1988-no-chicane", "suzuka1988", "no_chicane"), track("Jacarepaguá 1988", "Grand Prix", "https://www.assettoworld.com/track/jacarepagua-1988", "jacarepagua1988"), track("Detroit 1988", "Grand Prix", "https://www.assettoworld.com/track/detroit-1988", "detroit1988")]
}, {
  id: "1990",
  name: "Schumacher Cup",
  driver: "Michael Schumacher",
  years: "1990s",
  colour: "#e10600",
  prize: 4200,
  cars: [car("Honda Civic Type R (EK9)", "Hot hatch", "", "hh-civic-ek9", true), car("Mazda 787B", "Endurance", "", "rec-endurance-mazda-787b", true), car("Alfa Romeo 155 V6 Ti", "Touring", "", "vin-alfa-155"), car("Nissan Skyline GT-R R34", "GT", "", "vin-skyline-r34"), car("Toyota Supra MkIV", "GT", "", "vin-supra-mkiv"), car("McLaren F1 GTR", "GT", "", "vin-mclaren-f1-gtr"), car("Mercedes-Benz 190E Evo II", "Touring", "", "vin-merc-190e", true), car("Porsche 911 GT1", "GT", "", "vin-porsche-911-gt1", true), car("Toyota Celica ST185", "Rally", "", "vin-celica-st185", true), car("Mazda RX-7 FD", "GT", "", "vin-rx7-spirit", true), car("Formula 1 Williams FW14B 1992", "Grand Prix", "https://www.assettoworld.com/car/f1-1992-williams-fw14b", "vin-williams-fw14b"), car("Nissan R90CK 1990 Le Mans", "Endurance", "https://www.assettoworld.com/car/nissan-r90ck-1990-le-mans-spec", "vin-nissan-r90ck"), car("Toyota GT-One TS020 1999", "Endurance", "https://www.assettoworld.com/car/lmp-toyota-gt-one-ts020-1999", "vin-toyota-gt-one-ts020"), car("Audi R8R LMP 1999", "Endurance", "https://www.assettoworld.com/car/lmp-audi-r8r-1999", "vin-audi-r8r-99"), car("Honda NSX NA1", "GT", "https://www.assettoworld.com/car/honda-nsx-na1", "vin-honda-nsx-na1"), car("Ferrari 512 Testarossa", "GT", "https://www.assettoworld.com/car/ferrari-512-testarossa", "vin-ferrari-512-tr"), car("Ruf CTR2", "GT", "https://www.assettoworld.com/car/ruf-ctr2", "vin-ruf-ctr2"), car("Lotus Carlton", "Touring", "https://www.assettoworld.com/car/vauxhall-lotus-carlton", "vin-lotus-carlton"), car("Volvo 850 Estate BTCC 1994", "Touring", "https://www.assettoworld.com/car/btcc-1994-volvo-850-estate", "vin-volvo-850-btcc"), car("Volvo S40 BTCC 1999", "Touring", "https://www.assettoworld.com/car/volvo-s40-btcc", "vin-volvo-s40-btcc"), car("Nissan Primera BTCC 1999", "Touring", "https://www.assettoworld.com/car/btcc-1999-nissan-primera-1", "vin-nissan-primera-btcc"), car("Toyota Corolla WRC (GrA)", "Rally", "https://www.assettoworld.com/car/toyota-corolla-wrc-gra", "vin-toyota-corolla-wrc"), car("Subaru Impreza WRX Type R STi", "Rally", "https://www.assettoworld.com/car/subaru-impreza-coupe-wrx-type-r-sti-version-vi", "vin-subaru-impreza-wrx-99"), car("Citroën ZX KitCar", "Rally", "https://www.assettoworld.com/car/citroen-zx-kitcar", "vin-citroen-zx-kitcar"), car("Peugeot 306 KitCar", "Rally", "https://www.assettoworld.com/car/peugeot-306-kitcar", "vin-peugeot-306-kitcar"), car("Renault 5 Turbo (Gr4)", "Rally", "https://www.assettoworld.com/car/renault-5-turbo-gr4", "vin-renault-5-turbo-gr4"), car("Opel Astra GSi", "Hot hatch", "https://www.assettoworld.com/car/opel-astra-gsi", "vin-opel-astra-gsi"), car("Fiat Uno Turbo Rally S AWD", "Rally", "https://www.assettoworld.com/car/fiat-uno-turbo-rally-s-awd", "vin-fiat-uno-turbo-rally"), car("Mazda RX-7 FC3S", "GT", "https://www.assettoworld.com/car/mazda-rx7-fc3s", "vin-mazda-rx7-fc3s")],
  tracks: [track("Goodwood", "Historic circuit", "https://www.assettoworld.com/track/goodwood-2", "goodwood_circuit", "dry"), track("Spa-Francorchamps", "Grand Prix", "", "spa", void 0, true), track("Silverstone GP", "Grand Prix", "", "ks_silverstone", "gp", true), track("Imola", "Grand Prix", "", "imola", void 0, true), track("Suzuka", "Grand Prix", "https://www.assettoworld.com/track/suzuka-international-circuit-gp-gt4"), track("Le Mans 1998-1999", "Endurance", "https://www.assettoworld.com/track/le-mans-1998-1999"), track("Monaco F1 1992", "Grand Prix", "https://www.assettoworld.com/track/f1-1992-round-06-monaco"), track("Imola 1994", "Grand Prix", "https://www.assettoworld.com/track/imola-1994"), track("Spa-Francorchamps 1998", "Grand Prix", "https://www.assettoworld.com/track/spa-1998"), track("Hockenheimring 1998", "Grand Prix", "https://www.assettoworld.com/track/hockenheimring-1998"), track("Avus '91 DTM", "Touring", "https://www.assettoworld.com/track/avus-91-dtm"), track("Interlagos F1 1992", "Grand Prix", "https://www.assettoworld.com/track/f1-1992-round-03-interlagos"), track("Adelaide F1 1992", "Grand Prix", "https://www.assettoworld.com/track/f1-1992-round-16-adelaide")]
}];
export var vintageCupById = id => VINTAGE_CUPS.find(c => c.id === id);
export var vintageOf = st => st.vintage ?? {
  seasons: []
};
export var activeVintage = st => vintageOf(st).seasons.find(s => !s.done) ?? null;
/** Years named by a car's era or name. A range such as 1976–83 covers every year in between. */
export function carYears(car) {
  const text = `${car.era} ${car.name}`;
  const years = /* @__PURE__ */new Set();
  for (const m of text.matchAll(/\b(19\d{2}|20\d{2})\b/g)) years.add(Number(m[1]));
  for (const m of text.matchAll(/\b(19\d0)s\b/g)) {
    const start = Number(m[1]);
    for (let y = start; y < start + 10; y++) years.add(y);
  }
  const range = text.match(/\b(19\d{2})\s*[–-]\s*(\d{2}|\d{4})\b/);
  if (range) {
    const start = Number(range[1]);
    const end = range[2].length === 2 ? Math.floor(start / 100) * 100 + Number(range[2]) : Number(range[2]);
    for (let y = start; y <= end; y++) years.add(y);
  }
  return [...years];
}
export function carFitsDecade(car, decade) {
  const start = Number(decade);
  return carYears(car).some(y => y >= start && y < start + 10);
}
export var ERA_FILTERS = [{
  id: "all",
  label: "All eras"
}, {
  id: "1950",
  label: "1950s"
}, {
  id: "1960",
  label: "1960s"
}, {
  id: "1970",
  label: "1970s"
}, {
  id: "1980",
  label: "1980s"
}, {
  id: "1990",
  label: "1990s"
}, {
  id: "2000",
  label: "2000s"
}, {
  id: "2010",
  label: "2010s"
}, {
  id: "2020",
  label: "2020s"
}, {
  id: "other",
  label: "Other"
}];
export function carEraKey(car) {
  const years = carYears(car);
  if (!years.length) return "other";
  const y = Math.min(...years);
  if (y < 2e3) return String(Math.floor(y / 10) * 10);
  if (y < 2010) return "2000";
  if (y < 2020) return "2010";
  return "2020";
}
export function carFitsEra(car, era) {
  return era === "all" || carEraKey(car) === era;
}
export function vintageRoundLaps(car, track) {
  const folder = track.folder;
  const stock = folder ? STOCK_TRACKS.find(t => t.folder === folder && (!track.layout || t.layout === track.layout)) : void 0;
  return vintageRaceLaps("kind" in car ? {
    discipline: car.discipline
  } : car, {
    type: stock?.type,
    lengthM: stock?.lengthM
  });
}
/** True when the car belongs to any Vintage decade from the 1950s to the 1990s. */
export function isVintageCar(car) {
  return ["1950", "1960", "1970", "1980", "1990"].some(d => carFitsDecade(car, d));
}
export function ownedEraCars(st, decade) {
  const catalog = allCareerCars(st.modList);
  return st.cars.map(c => catalog.find(x => x.id === c.carId) ?? careerCarById(c.carId)).filter(c => !!c && carFitsDecade(c, decade));
}
export function vintageEligible(st, decade, at) {
  const cup = vintageCupById(decade);
  if (!cup) return {
    ok: false,
    reason: "Unknown cup."
  };
  const owned = ownedEraCars(st, decade).filter((c) => carFitsDecade(c, decade));
  if (!owned.length) return {
    ok: false,
    reason: `Own a ${cup.years} car before entering the ${cup.name}.`
  };
  if (activeVintage(st)) return {
    ok: false,
    reason: "A Vintage cup is already running."
  };
  const checkDate = st.calendar?.date ?? at;
  if (checkDate) {
    const clash = canEnterTournamentAlongsideFormula(st.seasons, [{
      date: checkDate,
      name: cup.name
    }]);
    if (!clash.ok) return {
      ok: false,
      reason: clash.reason
    };
  }
  return {
    ok: true,
    reason: `Entry open in the ${owned[0].name}.`
  };
}
export function startVintage(st, decade, at = (/* @__PURE__ */new Date()).toISOString()) {
  const gate = vintageEligible(st, decade, at);
  if (!gate.ok) throw new Error(gate.reason);
  const cup = vintageCupById(decade);
  const owned = ownedEraCars(st, decade)[0];
  const rounds = cup.tracks.map((tr, i) => {
    const eraCars = cup.cars.filter((c) => !c.carId || carFitsDecade(careerCarById(c.carId) ?? { era: cup.years, name: c.name }, decade));
    const need = eraCars[i % Math.max(1, eraCars.length)] ?? cup.cars[i % Math.max(1, cup.cars.length)] ?? {
      kind: "car",
      name: `${cup.years} car`,
      discipline: "Vintage",
      url: "",
      stock: false
    };
    return {
      id: `v-${decade}-${i + 1}`,
      index: i + 1,
      discipline: tr.discipline,
      car: need,
      track: tr,
      status: "upcoming",
      laps: vintageRoundLaps(owned ?? need, tr)
    };
  });
  const season = {
    id: `vintage-${decade}-${vintageOf(st).seasons.length + 1}`,
    decade,
    startedAt: at,
    rounds,
    done: false
  };
  return {
    ...st,
    vintage: {
      seasons: [...vintageOf(st).seasons, season]
    }
  };
}
export var VINTAGE_POINTS = [0, 10, 8, 6, 5, 4, 3, 2, 1];
export function vintageRoundPoints(position) {
  return position && position >= 1 && position <= 8 ? VINTAGE_POINTS[position] : 0;
}
export function vintageSeasonPoints(season) {
  return season.rounds.reduce((n, r) => n + vintageRoundPoints(r.position), 0);
}
/** Season winner: every round settled, and an average of P2 or better (8 points a round). */
export function vintageSeasonChampion(season) {
  return season.done && season.rounds.length > 0 && season.rounds.every(r => r.status === "done" && r.position != null) && vintageSeasonPoints(season) >= season.rounds.length * 8;
}
export function vintageWon(st, decade) {
  return vintageOf(st).seasons.some(s => s.decade === decade && vintageSeasonChampion(s));
}
export var PLACE_TITLE = {
  1: "1st place",
  2: "2nd place",
  3: "3rd place"
};
export var PLACE_TIER = {
  1: "gold",
  2: "silver",
  3: "bronze"
};
/** Record a Vintage round finish. Podium places award the Vintage race trophy; winning the season awards the decade trophy. */
export function settleVintageRound(st, roundId, position, at = (/* @__PURE__ */new Date()).toISOString()) {
  if (!Number.isInteger(position) || position < 1) throw new Error("A Vintage result needs a finishing position.");
  const seasons = vintageOf(st).seasons.map(s => ({
    ...s,
    rounds: s.rounds.map(r => ({
      ...r
    }))
  }));
  const season = seasons.find(s => s.rounds.some(r => r.id === roundId));
  const round = season?.rounds.find(r => r.id === roundId);
  if (!season || !round) throw new Error("That Vintage round is not on the calendar.");
  if (round.status === "done") throw new Error("That Vintage round is already settled.");
  if (season.rounds.find(r => r.status !== "done")?.id !== round.id) throw new Error("Settle the next Vintage round first.");
  round.status = "done";
  round.position = position;
  round.at = at;
  if (season.rounds.every(r => r.status === "done")) season.done = true;
  const cup = vintageCupById(season.decade);
  const trophies = [...(st.trophies ?? [])];
  if (position === 1 || position === 2 || position === 3) trophies.push({
    id: `tr-vintage-${round.id}`,
    at,
    title: `${PLACE_TITLE[position]} — ${cup?.name ?? "Vintage Series"}`,
    detail: `Round ${round.index} at ${round.track.name}`,
    tier: PLACE_TIER[position],
    seasonId: season.id,
    award: `vintage/podium/${position}`
  });
  if (vintageSeasonChampion(season) && !trophies.some(t => t.award === `vintage/season/${season.decade}` && t.seasonId === season.id)) trophies.push({
    id: `tr-vintage-season-${season.id}`,
    at,
    title: `${cup?.name ?? "Vintage"} champion`,
    detail: `${cup?.years ?? season.decade} season winner · ${vintageSeasonPoints(season)} points`,
    tier: "championship",
    seasonId: season.id,
    award: `vintage/season/${season.decade}`
  });
  return {
    ...st,
    vintage: {
      seasons
    },
    trophies
  };
}
