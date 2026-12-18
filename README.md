# Apex Sim Coach

**Zero to pro sim racing driver in 12 months.** *(v1.1)* A desktop app that reads live telemetry from your sim, records every lap, breaks each session down corner by corner, and coaches you with specific advice based on the data. A 48-week programme with drills that are checked automatically keeps you progressing.

![Driver profile](screenshots-1.1/03-profile.png)

| | |
|---|---|
| ![Track breakdown](screenshots-1.1/10-track-breakdown.png) | ![Track library](screenshots-1.1/09-track-library.png) |
| ![Lesson with video](screenshots-1.1/14-lesson-video.png) | ![SimHub](screenshots-1.1/16-simhub-setup.png) |
| ![Onboarding](screenshots-1.1/01-onboarding.png) | ![Lap analysis](screenshots-final/02-lap-analysis.png) |

Screenshots come from the real built app (`npm run screenshots` for v1.0's set in `screenshots-final/`, `scripts/screenshots-1.1.mjs` for `screenshots-1.1/`). The data is the seeded demo history; the AC mod tracks shown in the library are a **generated fixture folder** (“Fixture Raceway”/“Fixture Park”), because the build machine has no sims installed.

---

## Required Software (Not Bundled)

Apex Sim Coach **does not ship** Content Manager or Crew Chief. Both must be installed separately on your Windows PC for Career Mode to work correctly:

- **Assetto Corsa** (Steam) — required for all career races, benchmarks, and live telemetry.
- **Content Manager** — required; Apex Sim Coach launches every career session through Content Manager (including VR when configured there). Download from the official site: <https://acstuff.club/app/>
- **Crew Chief** — required for live spotter / race engineer callouts and driver-name calibration. Download from the official site: <https://thecrewchief.org/>
- **Custom Shaders Patch (CSP)** — required for Pure weather, damage persistence, and optional traffic. Install directly inside Content Manager (`Settings → Custom Shaders Patch`).
- **Pure (WeatherFX)** — required for calendar-driven career weather and time-of-day lighting.
- **2REAL Traffic** *(optional)* — adds road traffic on street/rally rounds and Free Roam: <https://2real.ac/>
- **Horizon Life Free Roam Maps** *(optional)* — open-world maps used from your own Assetto Corsa install: <https://patreon.com/Horizon_Life>

## Career Car & Track Download Links

The career catalogue uses stock Assetto Corsa content plus **107 mod cars** and **193 mod tracks** from Assetto World (plus the optional S-class hot hatch mods below). Download the cars and tracks for the series you want to race and install them via Content Manager (drag-and-drop the archives into Content Manager, or use **Settings → Install track packs** for track archives).

### Additional S-Class Hot Hatch Mod Sources

- **Volkswagen Golf 8 R** (MNBA Assetto Modding Group): <https://www.facebook.com/groups/243673457111563>
- **Toyota GR Yaris 1st Edition RZ High Performance '20** (Adriaan Suy / MNBA): <https://www.patreon.com/mnba>

### Karts

**Cars (6)**

- [Kart 125 Shifter](https://www.assettoworld.com/car/kart-125-shifter)
- [Kart 125](https://www.assettoworld.com/car/kart-125-1)
- [Rental Kart Outdoor](https://www.assettoworld.com/car/rental-kart-outdoor)
- [Shifter Kart 125](https://www.assettoworld.com/car/shifter-kart-125)
- [Modular Kart Class 3 - DD2](https://www.assettoworld.com/car/modular-kart-class-3-dd2)
- [Superkart 250cc International](https://www.assettoworld.com/car/superkart-250cc-international-1)

**Tracks (7)**

- [Lutech Karting Arena](https://www.assettoworld.com/track/lutech-karting-arena) *(GB, british)*
- [Kart - Green Kart Echirolles](https://www.assettoworld.com/track/kart-green-kart-echirolles) *(FR, european)*
- [Adria kart](https://www.assettoworld.com/track/adria-kart) *(IT, european)*
- [Wackersdorf Karting Indoor](https://www.assettoworld.com/track/wackersdorf-karting-indoor) *(DE, european)*
- [Karting Genk](https://www.assettoworld.com/track/karting_genk) *(BE, european)*
- [Vallelunga (Club layout) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(IT, european)*
- [Highlands (Short layout) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*

### Hot hatch street

**Cars (18)**

- [Honda Civic Type-R (FL5)](https://www.assettoworld.com/car/honda-civic-type-r-fl5-1) *(Hot hatch - modern)*
- [Volkswagen Golf GTI DSG MrN](https://www.assettoworld.com/car/volkswagen-golf-gti-dsg-mrn-desings) *(Hot hatch - modern)*
- [Hyundai i20N](https://www.assettoworld.com/car/hyundai-i20n) *(Hot hatch - modern)*
- [Renault Clio IV RS EDC Trophy 2016 Track](https://www.assettoworld.com/car/renault-clio-iv-rs-edc-trophy-2016-track) *(Hot hatch - modern)*
- [Peugeot 208 GTi by Peugeot Sport 2016](https://www.assettoworld.com/car/peugeot-208-gti-by-peugeot-sport-2016) *(Hot hatch - modern)*
- [Ford Focus RS MK2](https://www.assettoworld.com/car/ford-focus-rs-mk2) *(Hot hatch - modern)*
- [Peugeot 106 Rallye S2](https://www.assettoworld.com/car/peugeot-106-rallye-s2) *(Hot hatch - 90s/00s)*
- [Renault Clio Williams](https://www.assettoworld.com/car/renault-clio-williams) *(Hot hatch - 90s/00s)*
- [Renault Clio III RS Track Spec](https://www.assettoworld.com/car/renault-clio-iii-rs-track-spec) *(Hot hatch - 90s/00s)*
- [Honda Civic Type R EP3 Track](https://www.assettoworld.com/car/honda-civic-type-r-ep3-track) *(Hot hatch - 90s/00s)*
- [Fiat Uno Turbo i.e 1985](https://www.assettoworld.com/car/fiat-uno-turbo-ie-1985-1) *(Hot hatch - 90s/00s)*
- [GA Opel Corsa B 1.4i 16v](https://www.assettoworld.com/car/ga-opel-corsa-b-14i-16v) *(Hot hatch - 90s/00s)*
- [Peugeot 206 GTI Turbo](https://www.assettoworld.com/car/peugeot-206-gti-turbo) *(Hot hatch - 90s/00s)*
- [Abarth 500 EsseEsse / 595 EsseEsse (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Hot hatch - modern)*
- [Audi S1 (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Hot hatch - modern)*
- [BMW 1M (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Hot hatch - modern)*
- [Alfa Romeo Giulietta QV (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Hot hatch - modern)*
- [Abarth 500 Assetto Corse (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Hot hatch - 90s/00s)*

**Tracks (10)**

- [High Force - Hotel](https://www.assettoworld.com/track/high-force-hotel) *(GB, british)*
- [High Force - Langdon Beck](https://www.assettoworld.com/track/high-force-langdon-beck) *(GB, british)*
- [WINTER - High Force - Hotel](https://www.assettoworld.com/track/winter-high-force-hotel) *(GB, british)*
- [Tamworth UK Streets](https://www.assettoworld.com/track/tamworth-uk-streets-full) *(GB, british)*
- [Yorkshire Moors](https://www.assettoworld.com/track/yorkshire-moors) *(GB, british)*
- [west yorkshire loop](https://www.assettoworld.com/track/west-yorkshire-loop) *(GB, british)*
- [Okawa Touge Outbound](https://www.assettoworld.com/track/okawa-touge-outbound) *(JP, fareast)*
- [Highlands (Normal / Long) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Black Cat County (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(US, americas)*
- [Trento-Bondone Hill Climb (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(IT, european)*

### VW Club Classic

**Cars (7)**

- [VOLKSWAGEN GOLF GTI MK1](https://www.assettoworld.com/car/volkswagen-golf-gti-mk1-1)
- [Volkswagen Golf Mk2 GTI](https://www.assettoworld.com/car/volkswagen-golf-mk2-gti)
- [Volkswagen Golf Mk2 Tuned](https://www.assettoworld.com/car/volkswagen-golf-mk2-tuned)
- [Volkswagen Scirocco MK1 Street](https://www.assettoworld.com/car/volkswagen-scirocco-mk1-street-1)
- [Volkswagen Corrado 2.9 VR6 Rieger](https://www.assettoworld.com/car/volkswagen-corrado-29-vr6-rieger)
- [Volkswagen Polo 6N](https://www.assettoworld.com/car/volkswagen-polo-6n-1)
- [Volkswagen Golf Mk2 GTI Rallye Turbo Quattro](https://www.assettoworld.com/car/volkswagen-golf-mk2-gti-rallye-turbo-quattro)

**Tracks (16)**

- [Cadwell Park 2022](https://www.assettoworld.com/track/cadwell-park-2022) *(GB, british)*
- [Thruxton 1990s](https://www.assettoworld.com/track/thruxton-1990s) *(GB, british)*
- [Oulton Park - International 2022](https://www.assettoworld.com/track/oulton-park-international-2022-2) *(GB, british)*
- [Donington Park GP](https://www.assettoworld.com/track/donington-park-gp-1) *(GB, british)*
- [Lydden Hill Race Circuit](https://www.assettoworld.com/track/lydden-hill-race-circuit) *(GB, british)*
- [Brands Hatch (Indy / GP) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Silverstone National (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Magione (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(IT, european)*
- [Goodwood](https://www.assettoworld.com/track/goodwood-2) *(GB, british)*
- [Mallory Park 2022 - Car Circuit](https://www.assettoworld.com/track/mallory-park-2022-car-circuit) *(GB, british)*
- [Anglesey Coastal](https://www.assettoworld.com/track/anglesey-coastal) *(GB, british)*
- [Varano](https://www.assettoworld.com/track/varano) *(IT, european)*
- [Circuit Jules Tacheny Mettet](https://www.assettoworld.com/track/circuit-jules-tacheny-mettet) *(BE, european)*
- [Knutstorp](https://www.assettoworld.com/track/knutstorp) *(SE, european)*
- [Tsukuba Circuit Full](https://www.assettoworld.com/track/tsukuba-circuit-full) *(JP, fareast)*
- [Shanghai Tianma Circuit](https://www.assettoworld.com/track/shanghai-tianma-circuit) *(CN, fareast)*

### Rally

**Cars (19)**

- [Peugeot 208 R2](https://www.assettoworld.com/car/peugeot-208-r2) *(Rally - R2 / starter)*
- [R2 Opel Adam Sport](https://www.assettoworld.com/car/r2-opel-adam-sport) *(Rally - R2 / starter)*
- [Peugeot 106 Rallye S2](https://www.assettoworld.com/car/peugeot-106-rallye-s2) *(Rally - R2 / starter)*
- [Citroen Saxo KitCar](https://www.assettoworld.com/car/citroen-saxo-kitcar) *(Rally - R2 / starter)*
- [Peugeot 208 Rally 4](https://www.assettoworld.com/car/peugeot-208-rally-4-1) *(Rally - Rally4/Rally3)*
- [R2 Ford Fiesta Rally3](https://www.assettoworld.com/car/r2-ford-fiesta-rally3) *(Rally - Rally4/Rally3)*
- [Citroen C3 R5 Rally](https://www.assettoworld.com/car/citroen-c3-r5-rally) *(Rally - R5/Rally2)*
- [Peugeot 208 R5 Track Edition](https://www.assettoworld.com/car/peugeot-208-r5-track-edition) *(Rally - R5/Rally2)*
- [R5 Hyundai i20](https://www.assettoworld.com/car/r5-hyundai-i20) *(Rally - R5/Rally2)*
- [Skoda fabia R5](https://www.assettoworld.com/car/skoda-fabia-r5) *(Rally - R5/Rally2)*
- [Ford Fiesta Rally2](https://www.assettoworld.com/car/ford-fiesta-rally2-1) *(Rally - R5/Rally2)*
- [WRC Subaru Impreza 99](https://www.assettoworld.com/car/wrc-subaru-impreza-99) *(Rally - WRC / Rally1)*
- [Subaru Impreza S12 WRC](https://www.assettoworld.com/car/subaru-impreza-s12-wrc) *(Rally - WRC / Rally1)*
- [Toyota Yaris 2017 WRC](https://www.assettoworld.com/car/toyota-yaris-2017-wrc-2) *(Rally - WRC / Rally1)*
- [Ford Fiesta WRC+ 2019 / Extralights](https://www.assettoworld.com/car/ford-fiesta-wrc-2019-extralights) *(Rally - WRC / Rally1)*
- [Audi Sport quattro S1 E2 (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Rally - WRC / Rally1)*
- [Ford Escort RS1600 (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Rally - R2 / starter)*
- [Toyota Celica ST185 Turbo (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Rally - R5/Rally2)*
- [Opel Astra GSi 16v Gr.A](https://www.assettoworld.com/car/opel-astra-gsi-16v-gra) *(Rally - R2 / starter)*

**Tracks (9)**

- [Alpine Rally](https://www.assettoworld.com/track/alpine-rally)
- [Shakedown Rally La Nucia](https://www.assettoworld.com/track/shakedown-rally-la-nucia) *(ES, european)*
- [Rally Islas Canarias - Las Vallas](https://www.assettoworld.com/track/rally-islas-canarias-las-vallas) *(ES, european)*
- [Puy du Lac / Rally 2 (SIM TRAXX)](https://www.assettoworld.com/track/puy-du-lac-rally-2-sim-traxx) *(FR, european)*
- [Forest Rally: Stage 2](https://www.assettoworld.com/track/fr-s2)
- [Goodwood Hillclimb HQ](https://www.assettoworld.com/track/goodwood-hillclimb-hq) *(GB, british)*
- [Batang Kali Hillclimb](https://www.assettoworld.com/track/batang-kali-hillclimb) *(MY, fareast)*
- [Transfagarasan North DN7C / Hill Climb](https://www.assettoworld.com/track/transfagarasan-north-dn7c-hill-climb) *(RO, european)*
- [Trento-Bondone Hill Climb (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(IT, european)*

### Touring / BTCC

**Cars (12)**

- [Renault Laguna BTCC](https://www.assettoworld.com/car/renault-laguna-btcc)
- [Ford Mondeo BTCC](https://www.assettoworld.com/car/btcc-ford-mondeo)
- [Honda Accord BTCC](https://www.assettoworld.com/car/honda-accord-btcc)
- [Volvo 850 BTCC](https://www.assettoworld.com/car/volvo-850-btcc)
- [Ford Sierra RS500 Cosworth BTCC](https://www.assettoworld.com/car/ford-sierra-rs500-cosworth-btcc)
- [Honda Civic Type R](https://www.assettoworld.com/car/honda-civic-type-r-5)
- [BMW M3 E30 Group A (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [BMW M3 E30 DTM (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Alfa Romeo 155 Ti V6 1993 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Mercedes-Benz 190E Evo II (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [BMW M235i Racing (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Hyundai i30 N TCR](https://www.assettoworld.com/car/hyundai-i30-n-tcr-4)

**Tracks (40)**

- [Oulton Park - International 2022](https://www.assettoworld.com/track/oulton-park-international-2022-2) *(GB, british)*
- [Donington Park GP](https://www.assettoworld.com/track/donington-park-gp-1) *(GB, british)*
- [Thruxton](https://www.assettoworld.com/track/thruxton) *(GB, british)*
- [Knockhill 2017](https://www.assettoworld.com/track/knockhill2017) *(GB, british)*
- [Snetterton 200](https://www.assettoworld.com/track/snetterton-200-2) *(GB, british)*
- [Brands Hatch (GP / Indy) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Silverstone (International / National) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Croft 2019](https://www.assettoworld.com/track/croft-2019) *(GB, british)*
- [castle combe](https://www.assettoworld.com/track/castle-combe) *(GB, british)*
- [Ledenon 2011](https://www.assettoworld.com/track/ledenon-2011) *(FR, european)*
- [Circuit de PAU - 31 pits](https://www.assettoworld.com/track/circuit-de-pau-31-pits) *(FR, european)*
- [Lausitzring DTM](https://www.assettoworld.com/track/lausitzring-dtm) *(DE, european)*
- [Norisring](https://www.assettoworld.com/track/norisring) *(DE, european)*
- [Sachsenring 2022](https://www.assettoworld.com/track/sachsenring-2022) *(DE, european)*
- [Circuito del Jarama](https://www.assettoworld.com/track/circuito-del-jarama) *(ES, european)*
- [Navarra](https://www.assettoworld.com/track/navarra) *(ES, european)*
- [Circuito Internacional de Vila Real](https://www.assettoworld.com/track/circuito-internacional-de-vila-real-1) *(PT, european)*
- [Salzburgring](https://www.assettoworld.com/track/salzburgring) *(AT, european)*
- [Autodrom Most 2019](https://www.assettoworld.com/track/autodrom-most-2019) *(CZ, european)*
- [Mantorp Park](https://www.assettoworld.com/track/mantorp-park) *(SE, european)*
- [Mondello Park](https://www.assettoworld.com/track/mondello-park) *(IE, european)*
- [Tor Poznań](https://www.assettoworld.com/track/tor-poznan-1) *(PL, european)*
- [Ahvenisto Race Circuit](https://www.assettoworld.com/track/ahvenisto-race-circuit-1) *(FI, european)*
- [Jyllands-Ringen GP](https://www.assettoworld.com/track/acf-jyllands-ringen-gp) *(DK, european)*
- [Vålerbanen F1](https://www.assettoworld.com/track/valerbanen-f1) *(NO, european)*
- [Sonoma Raceway Indy Circuit](https://www.assettoworld.com/track/sonoma-raceway-indy-circuit) *(US, americas)*
- [Circuit de Trois-Rivières](https://www.assettoworld.com/track/circuit-de-trois-rivieres) *(CA, americas)*
- [Parque Fundidora Monterrey](https://www.assettoworld.com/track/parque-fundidora-monterrey) *(MX, americas)*
- [Goiânia](https://www.assettoworld.com/track/goiania) *(BR, americas)*
- [Cascavel](https://www.assettoworld.com/track/cascavel) *(BR, americas)*
- [Ningbo International Speedpark](https://www.assettoworld.com/track/ningbo-international-speedpark-1) *(CN, fareast)*
- [Macau Grand Prix](https://www.assettoworld.com/track/macau-grand-prix-1) *(MO, fareast)*
- [Adelaide 2021](https://www.assettoworld.com/track/adelaide-2021) *(AU, oceania)*
- [Sandown Raceway](https://www.assettoworld.com/track/sandown-raceway) *(AU, oceania)*
- [Surfers Paradise 2004](https://www.assettoworld.com/track/surfers-paradise-2004) *(AU, oceania)*
- [Taupo Motorsport Park](https://www.assettoworld.com/track/taupo-motorsport-park) *(NZ, oceania)*
- [Pukekohe Park 2013](https://www.assettoworld.com/track/pukekohe-park-2013) *(NZ, oceania)*
- [Zwartkops Raceway](https://www.assettoworld.com/track/zwartkops-raceway) *(ZA, africa)*
- [Killarney RaceTrack FREE VERSION](https://www.assettoworld.com/track/free_version_killarney_racetrack) *(ZA, africa)*
- [Marrakech 2010](https://www.assettoworld.com/track/marrakech-2010-1) *(MA, africa)*

### GT4

**Cars (10)**

- [Ford Mustang GT4](https://www.assettoworld.com/car/ford-mustang-gt4-2)
- [BMW M4 GT4 Evo](https://www.assettoworld.com/car/bmw-m4-gt4-evo)
- [Lotus LM GT4 Emira 2024](https://www.assettoworld.com/car/lotus-lm-gt4-emira-2024)
- [McLaren 570S GT4](https://www.assettoworld.com/car/mclaren-570s-gt4)
- [Ginetta GT4 SuperCup](https://www.assettoworld.com/car/ginetta-gt4-supercup-1)
- [Mercedes-Benz AMG GT4](https://www.assettoworld.com/car/mercedes-benz-amg-gt4-1)
- [Porsche Cayman GT4 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Porsche Cayman GT4 Clubsport (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Lotus 2-Eleven GT4 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Maserati GranTurismo MC GT4 (stock)](https://solox.gg/assetto-corsa-cars-list/)

**Tracks (37)**

- [Suzuka International Circuit GP - GT4](https://www.assettoworld.com/track/suzuka-international-circuit-gp-gt4) *(JP, fareast)*
- [Donington Park GP](https://www.assettoworld.com/track/donington-park-gp-1) *(GB, british)*
- [Oulton Park - International 2022](https://www.assettoworld.com/track/oulton-park-international-2022-2) *(GB, british)*
- [Snetterton 200](https://www.assettoworld.com/track/snetterton-200-2) *(GB, british)*
- [Thruxton](https://www.assettoworld.com/track/thruxton) *(GB, british)*
- [Brands Hatch (GP / Indy) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Silverstone (GP / International / National) (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Zandvoort (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(NL, european)*
- [Dijon-Prenois GP](https://www.assettoworld.com/track/dijon-prenois-gp) *(FR, european)*
- [Paul Armagnac Nogaro 2024](https://www.assettoworld.com/track/paul-armagnac-nogaro-2024) *(FR, european)*
- [Oschersleben GP](https://www.assettoworld.com/track/oschersleben-gp) *(DE, european)*
- [Bilster Berg](https://www.assettoworld.com/track/bilster-berg) *(DE, european)*
- [Circuit Ricardo Tormo 2023](https://www.assettoworld.com/track/circuit-ricardo-tormo-2023) *(ES, european)*
- [Jerez GP](https://www.assettoworld.com/track/jerez-gp-1) *(ES, european)*
- [Estoril](https://www.assettoworld.com/track/estoril) *(PT, european)*
- [Assen TT Circuit](https://www.assettoworld.com/track/assen-tt-circuit) *(NL, european)*
- [Balaton Park Circuit](https://www.assettoworld.com/track/balaton-park-circuit-1) *(HU, european)*
- [Pannonia-ring 2019 final version](https://www.assettoworld.com/track/pannonia-ring-2019-final-version) *(HU, european)*
- [Anderstorp 2007](https://www.assettoworld.com/track/anderstorp-2007) *(SE, european)*
- [Silesia Ring](https://www.assettoworld.com/track/silesia-ring) *(PL, european)*
- [Botniaring](https://www.assettoworld.com/track/botniaring) *(FI, european)*
- [Rudskogen Motorsenter](https://www.assettoworld.com/track/rudskogen-motorsenter) *(NO, european)*
- [Laguna Seca](https://www.assettoworld.com/track/laguna-seca-2) *(US, americas)*
- [Mont Tremblant GP](https://www.assettoworld.com/track/mont-tremblant-gp) *(CA, americas)*
- [Autódromo Monterrey - Full Circuit](https://www.assettoworld.com/track/autodromo-monterrey-full-circuit) *(MX, americas)*
- [Curitiba](https://www.assettoworld.com/track/curitiba) *(BR, americas)*
- [Villicum](https://www.assettoworld.com/track/villicum) *(AR, americas)*
- [Okayama Grand Prix](https://www.assettoworld.com/track/okayama-grand-prix-2) *(JP, fareast)*
- [Sportsland SUGO](https://www.assettoworld.com/track/sportsland_sugo) *(JP, fareast)*
- [Zhuhai International Circuit](https://www.assettoworld.com/track/zhuhai) *(CN, fareast)*
- [Inje Speedium](https://www.assettoworld.com/track/inje-speedium) *(KR, fareast)*
- [Sentul International Circuit](https://www.assettoworld.com/track/sentul-international-circuit-1) *(ID, fareast)*
- [Hampton Downs](https://www.assettoworld.com/track/hampton-downs) *(NZ, oceania)*
- [Highlands Motorsport Park GT Layout](https://www.assettoworld.com/track/highlands-motorsport-park-gt-layout) *(NZ, oceania)*
- [Manfeild - Full](https://www.assettoworld.com/track/manfeild-full) *(NZ, oceania)*
- [East London Grand Prix Circuit](https://www.assettoworld.com/track/east-london-grand-prix-circuit) *(ZA, africa)*
- [Phakisa Freeway Grand Prix Circuit](https://www.assettoworld.com/track/phakisa-freeway-grand-prix-circuit) *(ZA, africa)*

### GT3

**Cars (13)**

- [BMW M4 GT3 EVO](https://www.assettoworld.com/car/bmw-m4-gt3-evo)
- [Porsche 992 GT3 R](https://www.assettoworld.com/car/porsche-992-gt3-r-2)
- [Ferrari 296 GT3](https://www.assettoworld.com/car/ferrari-296-gt3-1)
- [McLaren 720S GT3](https://www.assettoworld.com/car/mclaren-720s-gt3-2)
- [Mercedes-AMG GT3 EVO](https://www.assettoworld.com/car/mercedes-amg-gt3-evo)
- [Chevrolet Corvette Z06 GT3R 2024](https://www.assettoworld.com/car/chevrolet-corvette-z06-gt3r-2024)
- [BMW M4 GT3](https://www.assettoworld.com/car/bmw-m4-gt3-5)
- [Mercedes SLS GT3 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [BMW Z4 GT3 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [McLaren MP4-12C GT3 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Ferrari 488 GT3 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Lamborghini Huracan GT3 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Porsche 911 GT3 R 2016 (stock)](https://solox.gg/assetto-corsa-cars-list/)

**Tracks (30)**

- [Bathurst (Mount Panorama)](https://www.assettoworld.com/track/bathurst-mount-panorama) *(AU, oceania)*
- [ACF Portimao 2021](https://www.assettoworld.com/track/acf-portimao-2021) *(PT, european)*
- [Circuit of The Americas](https://www.assettoworld.com/track/circuit-of-the-americas-national) *(US, americas)*
- [Interlagos - National](https://www.assettoworld.com/track/interlagos-national) *(BR, americas)*
- [Suzuka International Circuit GP - GT4](https://www.assettoworld.com/track/suzuka-international-circuit-gp-gt4) *(JP, fareast)*
- [Spa-Francorchamps (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(BE, european)*
- [Nurburgring GP (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(DE, european)*
- [Monza (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(IT, european)*
- [Barcelona-Catalunya (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(ES, european)*
- [Brands Hatch - GP](https://www.assettoworld.com/track/brands-hatch-gp-1) *(GB, british)*
- [Paul Ricard 2021](https://www.assettoworld.com/track/paul-ricard-2021) *(FR, european)*
- [Magny Cours](https://www.assettoworld.com/track/magny-cours) *(FR, european)*
- [Misano World Circuit](https://www.assettoworld.com/track/misano-world-circuit-3) *(IT, european)*
- [Autodromo del Mugello](https://www.assettoworld.com/track/mugello) *(IT, european)*
- [Motorland Aragon Speed](https://www.assettoworld.com/track/motorland-aragon-speed-1) *(ES, european)*
- [Zolder](https://www.assettoworld.com/track/zolder-1) *(BE, european)*
- [Automotodrom Brno](https://www.assettoworld.com/track/automotodrom-brno-1) *(CZ, european)*
- [Road America](https://www.assettoworld.com/track/blckbox-road-america) *(US, americas)*
- [Watkins Glen Boot](https://www.assettoworld.com/track/watkins-glen-boot) *(US, americas)*
- [Mosport](https://www.assettoworld.com/track/mosport) *(CA, americas)*
- [Potrero de los Funes Circuit](https://www.assettoworld.com/track/potrero-de-los-funes-circuit) *(AR, americas)*
- [Autódromo Internacional de Termas de Río Hondo](https://www.assettoworld.com/track/autodromo-internacional-de-termas-de-rio-hondo) *(AR, americas)*
- [motegi](https://www.assettoworld.com/track/motegi) *(JP, fareast)*
- [Fuji Speedway - GP 2017](https://www.assettoworld.com/track/fuji_speedway-gp_2017) *(JP, fareast)*
- [Autopolis International Racing Course - Full Course](https://www.assettoworld.com/track/autopolis-international-racing-course-full-course) *(JP, fareast)*
- [Chang International Circuit](https://www.assettoworld.com/track/chang-international-circuit-1) *(TH, fareast)*
- [Mandalika International Circuit](https://www.assettoworld.com/track/mandalika-international-circuit) *(ID, fareast)*
- [Sydney Motorsport Park - Gardner GP Circuit](https://www.assettoworld.com/track/blckbox-sydney-motorsport-park-gardner-gp-circuit) *(AU, oceania)*
- [Phillip Island Circuit](https://www.assettoworld.com/track/phillip-island-circuit) *(AU, oceania)*
- [Kyalami 2022](https://www.assettoworld.com/track/kyalami-2022-2) *(ZA, africa)*

### Endurance / prototype

**Cars (11)**

- [Adess Nissan 03 LMP3](https://www.assettoworld.com/car/adess-nissan-03-lmp3)
- [Oreca 07 LMP2](https://www.assettoworld.com/car/oreca-07-lmp2)
- [Ferrari 499P LMH 2023](https://www.assettoworld.com/car/ferrari-499p-lmh-2023)
- [D_Peugeot 9X8 2022 LMH](https://www.assettoworld.com/car/d_peugeot-9x8-2022-lmh)
- [Toyota GR010 Hybrid](https://www.assettoworld.com/car/toyota-gr010-hybrid)
- [Cadillac V-LMDh](https://www.assettoworld.com/car/cadillac-v-lmdh)
- [Audi R18 e-tron quattro (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Toyota TS040 Hybrid (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Porsche 919 Hybrid 2015 / 2016 (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Mazda 787B (stock)](https://solox.gg/assetto-corsa-cars-list/)
- [Mercedes-Benz C9 (stock)](https://solox.gg/assetto-corsa-cars-list/)

**Tracks (12)**

- [Circuit de la Sarthe - Le Mans](https://www.assettoworld.com/track/circuit-de-la-sarthe-le-mans) *(FR, european)*
- [Le Mans 24h ACF](https://www.assettoworld.com/track/acf-le-mans-24h) *(FR, european)*
- [Spa-Francorchamps - Endurance](https://www.assettoworld.com/track/spa-francorchamps-endurance) *(BE, european)*
- [Daytona 2024 - Nascar Road Course](https://www.assettoworld.com/track/daytona-2024-nascar-road-course) *(US, americas)*
- [ACF Portimao 2021](https://www.assettoworld.com/track/acf-portimao-2021) *(PT, european)*
- [Nurburgring Nordschleife (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(DE, european)*
- [Spa-Francorchamps (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(BE, european)*
- [Monza (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(IT, european)*
- [Sebring International Raceway (Raceday)](https://www.assettoworld.com/track/sebring-international-raceway-raceday) *(US, americas)*
- [Road Atlanta](https://www.assettoworld.com/track/road-atlanta) *(US, americas)*
- [Bahrain International Circuit Endurance Circuit](https://www.assettoworld.com/track/bahrain-international-circuit-endurance-circuit) *(BH, middleeast)*
- [Dubai Autodrome GP](https://www.assettoworld.com/track/dubai-autodrome-gp) *(AE, middleeast)*

### Formula ladder

**Cars (11)**

- [Tatuus SMP Formula 4](https://www.assettoworld.com/car/smp-formula-4) *(Formula - F4)*
- [Mygale-21 Formule 4 GEN 2](https://www.assettoworld.com/car/mygale-21-formule-4-gen-2) *(Formula - F4)*
- [Skip Barber Formula 2000 (Regional)](https://www.assettoworld.com/car/skip-barber-formula-2000-regional-1) *(Formula - F4)*
- [Dallara 320](https://www.assettoworld.com/car/dallara-320-1) *(Formula - F3)*
- [Dallara F2 2018](https://www.assettoworld.com/car/dallara-f2-2018) *(Formula - F2/F1)*
- [Ferrari SF-25](https://www.assettoworld.com/car/f1-2025-ferrari-sf-25) *(Formula - F2/F1)*
- [Tatuus FA01 (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Formula - F4)*
- [Lotus Exos T125 (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Formula - F3)*
- [Ferrari SF15-T (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Formula - F2/F1)*
- [Ferrari F2004 (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Formula - F2/F1)*
- [Ferrari SF70H (stock)](https://solox.gg/assetto-corsa-cars-list/) *(Formula - F2/F1)*

**Tracks (32)**

- [Monaco F1 Grand Prix 2022](https://www.assettoworld.com/track/2022-monaco-f1-grand-prix) *(MC, european)*
- [Suzuka F1 2023](https://www.assettoworld.com/track/suzuka-f1-2023) *(JP, fareast)*
- [Interlagos - GP](https://www.assettoworld.com/track/interlagos-gp) *(BR, americas)*
- [Circuit of The Americas](https://www.assettoworld.com/track/circuit-of-the-americas-national) *(US, americas)*
- [Silverstone 2005 Grand Prix](https://www.assettoworld.com/track/silverstone-2005-grand-prix) *(GB, british)*
- [Silverstone GP (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(GB, british)*
- [Monza GP (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(IT, european)*
- [Red Bull Ring (stock)](https://traxion.gg/complete-assetto-corsa-track-list/) *(AT, european)*
- [Hockenheim - GP](https://www.assettoworld.com/track/hockenheim-gp) *(DE, european)*
- [Imola Circuit 2024](https://www.assettoworld.com/track/imola-circuit-2024) *(IT, european)*
- [Barcelona 2023](https://www.assettoworld.com/track/barcelona-2023-1) *(ES, european)*
- [Dutch GP - Zandvoort](https://www.assettoworld.com/track/dutch-gp-zandvoort) *(NL, european)*
- [Red bull Ring 2021](https://www.assettoworld.com/track/red-bull-ring-2021) *(AT, european)*
- [Hungaroring ACC 2024](https://www.assettoworld.com/track/hungaroring-acc-2024-1) *(HU, european)*
- [Istanbul Park 2021 - GP Circuit](https://www.assettoworld.com/track/istanbul-park-2021-gp-circuit) *(TR, european)*
- [Bremgarten](https://www.assettoworld.com/track/bremgarten) *(CH, european)*
- [Miami International Autodrome](https://www.assettoworld.com/track/miami-international-autodrome-2) *(US, americas)*
- [Las Vegas 2023](https://www.assettoworld.com/track/las-vegas-2023) *(US, americas)*
- [Montreal](https://www.assettoworld.com/track/montreal) *(CA, americas)*
- [Mexico 2026](https://www.assettoworld.com/track/mexico-2026) *(MX, americas)*
- [Jacarepagua (GP Layout)](https://www.assettoworld.com/track/jacarepagua-gp-layout) *(BR, americas)*
- [Buenos Aires 1979](https://www.assettoworld.com/track/buenos-aires-1979) *(AR, americas)*
- [Bahrain International Circuit Grand Prix Circuit](https://www.assettoworld.com/track/bahrain-international-circuit-grand-prix-circuit) *(BH, middleeast)*
- [Abu Dhabi 2022](https://www.assettoworld.com/track/abu-dhabi-2022) *(AE, middleeast)*
- [Jeddah Corniche Circuit](https://www.assettoworld.com/track/jeddah-corniche-circuit) *(SA, middleeast)*
- [Losail 2021](https://www.assettoworld.com/track/losail-2021) *(QA, middleeast)*
- [Baku GP 2022](https://www.assettoworld.com/track/baku-gp-2022) *(AZ, middleeast)*
- [Shanghai International Circuit](https://www.assettoworld.com/track/blckbox-shanghai-international-circuit-advanced) *(CN, fareast)*
- [Singapore Grand Prix 2020](https://www.assettoworld.com/track/singapore-grand-prix-2020) *(SG, fareast)*
- [Sepang International Circuit](https://www.assettoworld.com/track/sepang-international-circuit) *(MY, fareast)*
- [Korea 2024 - Grand Prix Circuit](https://www.assettoworld.com/track/korea-2024-grand-prix-circuit) *(KR, fareast)*
- [Albert Park - Melbourne F1 2025](https://www.assettoworld.com/track/albert-park-melbourne-f1-2025) *(AU, oceania)*

---

## Features

- **Dashboard:** your current programme week, best-lap progression, driver rating, practice streak, skill radar compared with your first session, the coach's headline, this week's drill and a tip of the day.
- **Live telemetry:** auto-detects the running sim and shows a broadcast-style tacho with shift lights, lap timer, live delta to your best lap, sector bar, a rolling speed/throttle/brake strip, track position, pedals, steering wheel, G-force, tyre temperatures, fuel and lock/spin/ABS/TC flags. After each lap the coach speaks the corner where you lost the most time.
- **Sessions:** the full history, with laps and sectors (purple = best sector), theoretical best, consistency, lap-time bars and `.ibt` import for iRacing.
- **Lap analysis:** overlay any two laps, or compare against the coach's *physics-optimal reference lap*:
  - Speed, throttle, brake, steering and gear traces against distance, with a synced crosshair.
  - Time-delta trace.
  - Track map coloured by speed or by inputs (brake / coast / part throttle / full throttle).
  - Corner table: braking point, minimum speed, exit speed and time lost per corner.
- **Race coach:** an offline analytical engine. For every corner it measures:
  - entry and exit
  - braking point, peak and release
  - trail-braking ratio and coasting time
  - minimum speed and its location
  - throttle pick-up point and full-throttle point
  - lock-ups, wheelspin, steering corrections, throttle lifts and gear choice

  It compares your median lap with your best lap and with the physics reference, then writes ranked findings. Each finding has an estimated time gain, the telemetry evidence and a concrete instruction (for example "brake 5 m later each run…"). You also get a skill radar, strengths and next-session focus.
  - **Ask the coach:** chat that works offline and is grounded in the findings. You can optionally connect any OpenAI-compatible API with your own key.
- **12-month programme:** 12 months × 4 weeks. Each week has a lesson (you can listen to it) and a drill with telemetry targets that are checked automatically against any session (e.g. "coasting ≤ 0.4 s per corner", "lap σ ≤ 0.8 %", skill scores). The page also shows an iRacing licence/iRating path.
- **Tips library:** about 75 tips in 13 categories, filterable by level.
- **Goals & planner:** goals with auto-progress for lap-time goals, a weekly practice planner, streaks and 14 achievements.
- **Garage:** per-sim connection guides, an FOV calculator (single or triple screens, in each sim's own FOV convention), wheel rotation and FFB/pedal guidance, and a symptom → setup-change table.
- **Voice:** a natural British voice narrates menus and screens and speaks as the coach. Details are in the [Voice](#voice) section.
- Everything is stored locally as JSON. A new profile starts completely empty: nothing is seeded, and every score is zero until you record real laps. (Developers can set `APEX_SEED_DEMO=1` to get sample data.)

## New in 1.4.9: 3D Meshy driver, unlockable Renault driver, attire, Iridium Charger helmet

- **Your driver in 3D.** Career Hub and Driver & kit now show a skinned, animated 3D racing driver in a white suit (drag to rotate, scroll to zoom). He greets you on reveal, breathes and looks around on an idle loop, and plays a fist pump once after each new win. With reduced motion (the OS setting or Settings → Reduce motion) he holds a still pose and nothing plays on its own.
- **One driver body.** Driver & kit shows Liam’s finger-rigged Apex driver (`driver_158.glb`) only. Suits, gloves, boots and helmets are worn on that body.
- **One-file default.** The default driver is `DEFAULT_DRIVER_MODEL_ID` in `src/shared/career/driver3d.ts`; changing that one line swaps it.
- **Attire (prototype).** Suit, gloves, boots and helmet are separate pieces on the shared Mixamo skeleton, bound by bone name, so pieces from either driver can be mixed. The equipped livery helmet sits on the driver's head, and racewear bought in the shop recolours his kit. How to make new pieces in Meshy and drop them in: [docs/MESHY-ATTIRE-GUIDE.md](docs/MESHY-ATTIRE-GUIDE.md).
- **Iridium Charger helmet.** A seventh 3D helmet (Signature tier, 6,500 AC¢, needs the Apex National Licence): gloss white with red and navy flashes and an iridium gold-to-red mirrored visor.
- **Credits.** Both driver models and the Iridium Charger helmet were made by Liam Gate in Meshy. The Renault suit and the Iridium Charger paint carry real sponsor marks, so they are for personal use only.

## New in 1.4.8: honest Dashboard, per-sim tabs, broadcast-style motion

- **No more made-up data.** Older builds seeded 11 sample sessions (plus sample lessons, goals and a back-dated programme start) on first run, which is where a Dashboard full of laps you never drove came from. Nothing is seeded now. Sample data exists only when `APEX_SEED_DEMO=1` or in the screenshot scripts, and Live-tab demo laps are never saved or counted.
- **Careful clean-up of existing saves.** On first start of 1.4.8 only records that provably equal the built-in generator's output (or carry the seed marker) are removed, after being copied to `backup-1.4.8-seed-cleanup/` with a report. Your own telemetry, Career, credits, purchases and helmets are untouched; progress that only came from the sample data (achievement cache, seeded programme start) is reset.
- **Dashboard tabs.** All sims plus one tab per supported sim (Assetto Corsa, ACC, iRacing, rFactor 2, Le Mans Ultimate, AMS2, F1, Forza, Gran Turismo 7, BeamNG, DiRT / EA WRC): best laps per track and car, laps, sessions, time driven, rating, skill profile, progression and recent sessions.
- **More Driver Data Needed.** A sim with no recorded laps shows zeros and dashes, no charts, and a working action (launch Assetto Corsa from the Dashboard; setup steps for the others). Streak, weekly target and programme progress come only from real activity. Sessions, Lap Analysis and Profile show the same honest empty state.
- **Motion.** Staggered card entrances, count-up numbers, sweeping gauges, a self-drawing line chart, a radar that grows out, a sliding tab underline with a cross-fade, hover lift and glow, and a gentle pulse on the empty state. Reduced motion (the OS setting or Settings → Reduce motion) shows everything instantly.

## New in 1.4.7: 3D helmets, one helmet shop, tidy attributes

- **Grab and rotate the helmet.** The Helmets shop's big view is now a live 3D model of each livery (three.js, all assets bundled, nothing remote). Drag to orbit with damping, scroll or pinch to zoom (clamped), double-click to reset. The Three-quarter / Side / Rear buttons glide the camera to the same angles as the stills, and a slow idle turn stops the moment you touch it. Visor, chin vent and chrome parts use the same materials as the renders; studio lighting is built in.
- **Locked helmets are clear.** A locked livery is only slightly dimmed with a Locked badge, no more dark and muddy (the card stills were brightened too).
- **Reduced motion.** No idle turn, no camera glide and no fade; the view buttons snap.
- **Fallbacks.** The model loads lazily with the still shown meanwhile; if WebGL or a model fails you keep the still renders (with a note). GPU resources are freed when you switch helmet or leave the tab. Six GLBs, about 13 MB in total (meshopt-compressed, webp textures).
- **One helmet system.** The old photo helmets are gone: Driver & kit → Helmets now shows the same six 3D liveries. Anyone who had bought a photo helmet is refunded its full price through the ledger ("Photo helmet retired, refund"); free and unlock-earned photo helmets are simply removed; an equipped photo helmet falls back to your equipped livery (Rookie by default). Their Wikimedia Commons credits are removed from About.
- **Attributes are rounded.** Pace, Consistency, Racecraft and the other attribute values show as whole numbers wherever they appear (no more 22.97380760909486).
- **Security.** The renderer's Content-Security-Policy gained only `'wasm-unsafe-eval'` (the mesh decoder), `worker-src blob:`, and `blob:` for textures; no remote sources were added.

## New in 1.4.6: helmet liveries

- **Helmets tab in Career.** Six original helmet liveries rendered in Blender on a GT3 helmet model (not photos; labelled as renders): Grid Start (Rookie), Chevron Club, Heritage Green (National), Carbon Strike (Pro), Pearl Inferno (Elite) and Gold Leaf Champion. Flip between three-quarter, side and rear views; buy, equip and see what unlocks each one.
- **Prices (Apex Credits) and unlock rules.** Rookie is free and issued with every career. Club 1,800 (hold the Club Licence or better), National 4,500 (National licence, grade 3), Pro 9,000 (International licence, grade 4), Elite 16,000 (win any season championship), Champion 28,000 (win a Masters tier 4 championship). Only real results count; FIXTURE results never unlock anything.
- **Equipped helmet is shown** on the Driver card, as a badge on every driver portrait (hub, race-weekend debrief, podium, contracts) and on the Profile page.
- **Saves.** Older saves migrate cleanly: the free Rookie livery is owned and equipped, nothing is charged. Purchases go through the ledger as "helmet" entries.
- **Render polish.** Softer visor reflections and a satin-black chin vent instead of flat grey.
- **In-game AC helmet: not implemented.** See `docs/AC-HELMET-INVESTIGATION.md` for why (UV layouts differ per driver model) and the safe, reversible plan.

## New in 1.4.5

- **F1 at Monaco.** Recognised FIA / championship street circuits now count as eligible circuits for every circuit-only class except karts: Monaco, Macau (Guia), Baku, Singapore (Marina Bay), Jeddah, Long Beach, Adelaide, Pau, Las Vegas, Miami and Valencia street. They are matched by AC folder, track name or alias, including variants like `rt_monaco` and "Monte Carlo". Public-road maps stay excluded (s2s_*, point-to-point, touge, freeroam, Howdon Road), and ambiguous tracks still count as non-circuits. "Circuit-only class" chips now mention that championship street circuits such as Monaco are included.

## New in 1.4.4: honest debriefs, garages, livelier voices, live content, circuit rules and Hardcore mode

**Race Coach debrief (single AC lap on a mod track)**
- A completed timed lap now always counts and is analysed. The recorder keeps reading AC while it's paused (Esc after the line), so the official lap time still arrives. Paused time no longer inflates the lap. A lap waiting for its time is finished when frames stop, when AC closes or when Apex quits. A brief "in pit" flag at racing speed on mod tracks no longer turns a flying lap into an in-lap.
- No more "−0.00" and no more "1 lap analysed" next to "not enough laps". If none of your laps count, the Coach says exactly why each one didn't (out-lap from the pit box, in-lap, flagged invalid by the sim, timing unreliable) and still gives a **partial debrief**, clearly labelled as coming from laps that didn't count.

**Garage photos**
- Each garage tier has its own real, credited Wikimedia Commons photo: lock-up garage, industrial unit, race workshop. They appear on the start cards, the garage tab (including the "Move to" upgrade row) and the hub.

**Voices**
- Kokoro (British voices) stays the engine, with Piper and then Windows speech as fallbacks. Delivery now fits the moment: **excited** for a PB or a win, **calm** for coaching, **urgent** for warnings. It uses speed, variation and pitch, because none of the engines support SSML.
- Coach and announcer lines get a **room reverb** (Web Audio ConvolverNode with a generated impulse response and a wet/dry mix). Spotter calls stay short and dry.
- New settings: **Voice reverb** (off / subtle / arena, default subtle) and **Expressiveness** (off / natural / lively).

**Live content and seasons**
- Apex rescans your AC / Content Manager cars and tracks at every start-up, every time Career opens, from the new **Rescan content** button, and when it sees the `content/cars` or `content/tracks` folders change.
- A **New content detected** notice lists what's new. New cars are marked "New" in the Dealership.
- **A season's calendar is locked once it's published.** A track you install mid-season joins the pool for the next season, for example "Howdon Road North joins the calendar pool from Season 3". If no season is scheduled, the next calendar simply uses the latest installed pool.
- The one exception: if a future round's track is uninstalled, only that round moves to a suitable installed track, and you're told why. If your season car is uninstalled, you're warned and the calendar stays as it is.

**Circuit-only classes**
- GT1/GT2/GT3, F1/F2/F3, junior single-seaters (F4, Formula Ford and similar), karts (kart circuits only) and the Le Mans classes (LMP1/2/3, Hypercar/LMH/LMDh, Group C, GTE/GTLM) only race at recognised race circuits. They never race on streets, public-road mods, point-to-point roads, touge, drift, freeroam or rally maps.
- How a track is judged: its ui_track.json tags, description and pit boxes, a curated list of real circuits, and a denylist of words (road, street, touge, freeroam, drift, rally, highway, pass…). Anything ambiguous counts as not a circuit.
- Where it applies: season calendars, rival challenges (an unsuitable track is re-picked), time trials, the Coach's "Next challenge" and the Dealership. The UI says **Circuit-only class** and explains why a track was left out. Hot hatches and club cars can still race street circuits like Howdon Road.

**Hardcore mode** (chosen when you start a career, default on; you can change it in Settings)
- Before every hardcore event: **"Hardcore: restarting or quitting = DNF"**.
- Restarting a race or event, quitting mid-race or AC closing early is a **DNF**: 0 points, recorded as a retirement, no prize money, and rivals and standings move on. Practice restarts are fine. A qualifying restart forfeits your time, so you start from the back. A rival challenge is a single attempt.
- Restarts are detected from AC's shared memory (completed laps or distance driven resetting, the session clock jumping back, the current-lap clock jumping back) and from race_out.json (fewer laps than Apex saw, or short of the race distance).
- **AC crash:** if AC closes without writing a result, you get a "crash, not a restart" prompt showing what AC's log says. You have **one appeal per season**.
- **Hardcore off:** restarts are allowed, but the result gets a "restarted" badge, −10% prize per restart (max −30%) and −1 reputation. Switching Hardcore off mid-career needs confirmation, and the career, its badge and later trophies are marked **non-hardcore** for good.

## New in 1.4.3: full audit, safety and polish

A full audit of every screen, tab, topic and the main-process code. The full report is in `AUDIT.md` (copied from `/workspace/apex-audit/AUDIT.md`).

**Safety (you and your wheel)**
- **Direct-drive safety.** Apex never recommends more than **15 Nm** of real torque, whatever the base can do. A second-year driver isn't moved straight to pro torque. Typed custom torque or rotation values are kept sane (0.5–50 Nm, 180–2520°). Accepted telemetry refinements stay inside each setting's range.
- **First-use DD safety note** in Garage → Wheel & pedals: thumbs on top of the rim, where the emergency stop is, and set a strength limit in the wheel's own software. You acknowledge it once.
- **Break reminders.** While a sim is connected, a reminder appears after 60 minutes by default (45, 60, 90 or 120, or off, in Settings). Race Coach has a **Healthy practice** card.
- **race.ini is never lost.** On a direct AC launch, the backup is written before race.ini is touched. If Apex or the PC crashes while AC is running, your original race.ini is put back the next time Apex starts.
- **Corrupt saves are kept.** If a save file can't be read, Apex copies it to `*.corrupt-<time>.json` instead of overwriting it on the next save.

**Security**
- The window is sandboxed. Links only open in your browser if they are http(s), and the app window can't be navigated away.
- `apexaudio://` only serves clips the app generated. Every IPC call checks its inputs, and session ids can't reach outside the sessions folder.
- The optional AI-chat API key is encrypted with your Windows account (DPAPI). `controls.ini` writes only touch the four known keys and keep the last 5 backups.

**No dead ends, same depth everywhere**
- Every screen has an error boundary with *Try again* and *Back to dashboard*.
- Career **Start**, **Race weekend** (before a season) and **Rivals** now have step-by-step guides with buttons onward, in the same style as the Car Mechanics explainers.
- Garage → Car setup basics has a *Why* column and links to the explainers.
- Every disabled button says why, for example how many credits you still need, or "Finish the previous round first".

**Fixes**
- Layout at 1280×720: the Sessions page no longer runs off the right edge, the dashboard gauges fit, the programme month strip wraps instead of cutting off titles, page headers wrap, and the hub credits no longer overlap the driver card.
- Switching the Legends filter left an invisible copy of the whole grid on the page each time, so the page grew. Fixed.
- **Reduce motion** now applies to every animation in the app, and the Windows "Show animations" setting is respected too.
- Icon buttons have accessible names, and keyboard focus is visible.
- Telemetry ports only save when valid (1024–65535). Clearing the programme start date no longer crashes Settings. Settings → Data shows the real data folder and has an **Open data folder** button.
- One bad .ibt file no longer stops the rest of an import. Session loading is de-duplicated, and deleted sessions leave memory.

**Tests:** a whole-app render test visits every route and all 12 career tabs, and checks for no console errors and no empty screens. There are also tests for the safety caps, IPC guards, break reminders, race.ini recovery and the corrupt-save quarantine.

## New in 1.4.2 — Real pictures only, Assetto Corsa career, rivals

- **No clipart in career mode.** Cars and tracks are shown only from your own Assetto Corsa / Content Manager content (`content/cars/<car>/skins/<skin>/preview.jpg`, `content/tracks/<track>/ui[/<layout>]/preview.png` with `outline.png` as an overlay). When a car or track isn't installed you get a plain text tile ("Install in Content Manager to see preview"), with the Assetto World link for recommended mods.
- **Trophies, racewear and the garage use real photos.** There are 34 photos from Wikimedia Commons under free licences only: CC BY-SA ×23, CC BY ×10 and public domain ×1. None are NC/ND or press photos. Each one is credited on the new **About & credits** tab, and `credits.json` sits next to the photos.
- **No avatar.** You can pick an optional driver photo from your computer; it stays in the app's data folder. Without one, the app shows your name and initials. Racewear appears as a kit display of real photos.
- **Liveries:** the car you see and drive is always a real AC skin. Apex colourways are now text labels with colour chips, and the paint-booth animation is gone.
- **Career is Assetto Corsa only.** Every weekend session, rally stage, hotlap, rival challenge and Challenge stage has a **Launch in Assetto Corsa** button. See [How launching works](#how-launching-works).
- **Class-matched grids:** opponents use only installed cars of your car's class. If too few are installed, cars are repeated with different skins and the app shows an "install more" hint. Classes are never mixed.
- **Variable AI:** rivals are persistent and named, and each has a rating that sets their own AI_LEVEL and AI_AGGRESSION. Roughly 18% are front-runners, 20% are backmarkers and the rest are midfield. Each driver's form changes from event to event, and ratings develop over the season. The briefing shows each driver's rating band.
- **Rival challenges:** formats are 1v1 sprint, best of 3, hotlap duel, stage time-off and mini grid. Stakes are credits held in escrow, reputation, or a title.
  - Declining or letting a challenge expire costs reputation. Challenges arrive in an inbox.
  - Results settle from AC's `race_out.json`. A FIXTURE result never pays.
  - You get head-to-head records and rival trophies.
  - Only rivals within ±3 AI points of your level, worked out from your real results, can challenge you.
- **Hub:** full-bleed imagery with the next event, standings, inbox (team, sponsors, paddock and rivals), garage collection and rivals. There is also a Licence Centre, an R&D tree and a Rivals tab.
- **Fixes:**
  - Car Mechanics explainers no longer go blank after you switch topics.
  - Quick back-to-back saves no longer race on a shared temp file.
  - The season calendar only uses tracks the scan actually found.

### How launching works

1. Apex writes a `race.ini` covering your car and skin, the track and layout, the session type and the AI field. Each opponent gets their own AI_LEVEL and AI_AGGRESSION. The file also sets laps or duration, weather (installed presets only), time of day, penalties and your grid slot.
2. **Content Manager first.** If CM is registered (the `acmanager:` handler in `HKCU\Software\Classes\acmanager`), Apex hands the file over with CM's documented `acmanager://race/config?configFile=<path>` command. CM then starts AC with your usual launcher settings.
3. **Fallback without CM.** Apex backs up `Documents\Assetto Corsa\cfg\race.ini` to `race.ini.apex-backup` and writes its own file. It checks that Steam is running and creates `steam_appid.txt` (244210) only if it's missing. Then it starts `acs.exe` (or `acs_pro.exe`) from your AC folder. When AC closes, Apex restores your original `race.ini` and removes the `steam_appid.txt` it created.
4. Apex doesn't change assists; whatever you have set in AC/CM stays.
5. When AC closes, Apex reads `Documents\Assetto Corsa\out\race_out.json`, but only if it was written after the launch and matches the same car and track. The session then settles from AC's own laps and finishing order. If no file matches, weekend sessions fall back to live-telemetry laps. Rival challenges stay open, because the rival's result is unknown without the file.
6. Primary sources for the file formats and launch steps are the open-source Content Manager / AcTools code (gro-ove/actools). They're cited at the top of `src/shared/career/acLaunch.ts`.

> **Untested on real hardware.** The launch path is built from Content Manager's published source and is unit-tested against labelled FIXTURE `race_out.json` files. It has not yet been run end-to-end on a real AC install.

## New in 1.4.1 — Animated, immersive career with trophies & unlockables

- **Trophies & unlocks tab** — a glass trophy cabinet with 19 trophies across Bronze, Silver, Gold, Championship and Special tiers, plus 26 unlockables (liveries, racewear, helmets, garage décor, car badges, driver titles, garage themes). Locked items show as silhouettes with a progress bar and a hint.
- **Earned only from real career events** — unlock rules read settled, non-fixture rounds, licences, garage/upgrades and real prize money. FIXTURE data never unlocks anything (covered by `tests/unlocks.test.ts`).
- **Unlock reveals** — each unlock plays a reveal with light rays, a shine sweep, sparkle particles, a synthesised sound cue (follows the voice volume; silent at 0) and a spoken line.
- **Your own AC images** — the dealership, garage, calendar and race weekend show your installed Assetto Corsa skin previews (`skins/*/preview.jpg`) and track `ui/preview.png` + `outline.png` through a restricted `apeximg:` protocol (badges/logos are never served). Without AC content, original illustrated cars and tracks are used.
- **Animated everywhere (Framer Motion)** — page transitions, dealership turntable + parallax, garage roller door, ceiling lights and cars rolling in, credit tickers, ledger slide-in, licence card issue with holographic seal, race intro flyover + five grid lights, results reveal and podium, sponsor signing, upgrade install progress and a livery paint booth. Reduced-motion settings are respected.

## New in 1.4.0 — Career Mode

A racing career sim built on your real laps. Apex Credits (AC¢) are fictional; nothing costs real money.

- **Start:** 19,000 AC¢. Buy a garage first (lock-up 12,000 / unit 45,000 / race workshop 140,000), then a car. The cheapest garage plus the cheapest starter car leaves 3–6% change.
- **Series:** Hot Hatch Max Power Cup (street/town tracks), Apex Kart Championship (kart tracks), Classic Dub Club Challenge (short club circuits) and Gravel & Tarmac Rally Trophy (stages/hillclimbs, own licence path). Later-career series need licences: Touring (Club), GT4 and GT3 (National), Endurance (International), Single-Seater Ladder (Club). Series names are fictional fan names you can edit.
- **Real content only:** every car maps to stock AC/AMS2 content (verified lists) or says "needs mod". The recommended list (`src/shared/career/data/career-mods.json`: 122 Assetto World picks + 57 stock Kunos entries, minus 30 flagged exclusions) feeds the dealerships and track pools. Installed mods are matched loosely by name or the exact folder where the list gives one, and auto-linked. Anything unmatched stays unknown; folder names are never guessed. Hot hatch street leads with Brun's High Force (Hotel, Langdon Beck; needs CSP).
- **Tracks match the series:** each series draws from a type-tagged pool (street/club/kart/GP/rally/hillclimb/rallycross). You can override any track's type, and fallbacks are labelled.
- **Upgrades:** Street → Stage 1 → Stage 2 → Race. Each stage unlocks a higher event tier, faster rivals, a higher suggested AI level and more setup advice from the setup engine, and uses stock AC step variants where they exist (e.g. abarth500_s1). Apex never edits physics files; every effect is labelled *In-sim* or *Career*.
- **Garage:** extra bays, garage trade-ups, sim & data room (+25% training XP), parts store, paint booth, tyre bay, all shown in an animated isometric garage.
- **Looks:** Apex SVG liveries plus your installed AC skins (read from content/cars/<car>/skins). An animated driver avatar with a racewear shop for helmets, suits, gloves and boots.
- **Weekends:** practice/qualifying/race, or rally stages, driven in the sim and checked by telemetry track and car id. Results are vs pace targets against a fictional field. The engineer gives a briefing and debrief in the coach voice.
- **Money:** entry fees, travel by distance, tyres, fuel, maintenance, repairs and staff wages, against prize money, clean-lap and consistency bonuses, sponsor objectives and challenge/programme-test bonuses. Every transaction goes in a verified ledger. A rookie loan and a sponsor bailout mean you can't go broke for good.
- **Licences:** a fictional ladder bought with credits plus real requirements from the Challenge ladder and career races.
- Saved in `apex-data/career.json` (versioned, migrated, old version backed up).

## New in 1.3.0 — Challenges

- **Challenges hub** (sidebar → Challenges; also a "Next challenge" card on the Race Coach and a test card on each Programme month). Animated tier map with locked / unlocked / passed nodes, stage detail with requirements, track outline, target working and attempt history, animated Start/End buttons, a floating live HUD during an attempt, and a reward celebration (XP count-up, badge, title, unlocks) on a pass. The narrator announces arming, resets, passes and fails.
- **Ladder:** 34 stages over 5 tiers — Rookie (road / track-day cars), Bronze (GT4), Silver (GT3), Gold (GT3 on hard tracks, wet, 30–60 min), Pro (formula cars, Nordschleife). Difficulty ramps by car speed, track type (flowing → technical → street-style → Nordschleife), weather (dry → changing → wet), and distance (sprints → 30-minute stint → 1-hour endurance). Any car the sim classes the same way counts.
- **12 programme tests**, one per month (e.g. Month 3: one lap of Monza in a GT4). Passing a test opens the next programme month. Months that were already open when you installed 1.3.0 stay open. Each passed test adds +0.5 to the academy score (max +5). The driver score stays telemetry-only; XP shows as a separate level.
- **How targets are set** (shown on every stage):
  - *Record method:* published lap record for the layout × class pace factor (record class → stage class, Apex estimates) × tier factor (Rookie 1.12, Bronze 1.08, Silver 1.05, Gold 1.03, Pro 1.015). Programme tests are also scaled by level (Casual 1.03, Semi-Pro 1.00, Pro 0.985). Total limits = laps × lap target × 1.01.
  - *Baseline method:* once you have a session of 3+ laps on that layout in the right class, the target becomes your best lap improved by 1–3% (by tier). A baseline can ease a record target by no more than 8%.
  - When you pass a stage, its target is frozen. Targets on stages you haven't passed only change when your data changes. Every change is logged on the stage and shown as a toast.
- **Live validation** uses the 1.2 timing model. Only laps with official timing count, and demo laps and "timing unreliable" laps never count. On consecutive stages, an invalid lap, a pit visit or an out-lap resets the count. There are lap budgets, total time limits, consistency bands, pit and no-pit rules, and fuel saving (relative to two calibration laps).
- **What can be verified:**
  - Assetto Corsa publishes no weather data and no lap-validity flag. On AC, a lap is counted as a cut when 3 or more wheels are off the track, and weather works on the honour system (labelled as such).
  - ACC weather is checked from rain intensity and track grip. Wet and changing-weather stages are ACC-only.
  - AMS2 reports rain density only. LMU and rF2 need the rF2 shared-memory plugin.
- **Career mode** is planned and not built yet. See the release notes.

## New in 1.2.0

### Legends Challenge (Drive → Legends Challenge)
An animated gallery of every vanilla track/layout in the supported sims. Each card draws the layout outline and shows the real-world lap record (time, driver, car, year) **only where it can be verified** from a pinned English Wikipedia revision (permalink shown on the card, CC BY-SA). Where no record can be verified for that exact layout the card says "No verified record" — nothing is estimated or invented. Your best lap (overall and per car) sits next to the record with the gap. The **Feedback** button appears only when you have a timed lap there; it speaks the advice through the coach voice and shows it as text.

Data: `src/shared/legends/data.json` is built by `node tools/legends/run.mjs build` from the raw sources kept in `tools/legends/wiki-raw` (Wikipedia revisions) and `tools/legends/osm-raw` (OpenStreetMap, © OpenStreetMap contributors, ODbL — outlines drawn by Apex from that data). A record is attached only when the article's layout matches the sim layout (name and length within 3%).

### Car Mechanics (Improve → Car Mechanics)
21 animated explainers (brake bias, brake pressure/ducts, engine/fuel maps, TC, ABS, differential, gearing, tyre pressures/temps, camber, toe, caster, springs, anti-roll bars, dampers, ride height, wing, splitter, fuel load): what it does, more/less, symptom → fix table, and which sims expose it. Linked from the academy weeks.
**Setup by track & car:** animated track and car pickers (mods included — car folders are scanned and validated) give a setup direction per system, derived from the track's corner profile and your own telemetry on that track. Exact numbers are shown only when a published source exists (e.g. ACC tyre pressures/temperatures from Kunos' v1.9 physics notes); otherwise it's directions only.

### Lap timing now comes from the sim
Lap boundaries come from the sim's lap counter, lap times from its last-lap time (AC/ACC `iLastTime`, iRacing `LapLastLapTime`, rF2/LMU `mLastLapTime`, AMS2 `lastLapTime`, SimHub when it provides them) and sectors from the sim's own splits (AC/ACC). If Apex's own trace disagrees by more than 1% the sim time is kept and the trace is flagged. Out laps and in laps are labelled and excluded from bests. A one-off migration rechecks old sessions: laps whose trace doesn't match the track are marked **Timing unreliable** (cause found on Howdon Road: the mod's AI spline jumps mid-lap).

### Wheel & pedals (Garage → Rig & Setup → Wheel & pedals)
Pick your wheelbase (gear/belt/direct drive, torque and max rotation; custom entry supported), its age, your age and years of sim driving. Apex gives **starting points** per sim in that sim's own terms (AC gain/filter/min force, ACC gain/min force/dynamic damping, iRacing max force Nm with Auto, AMS2, LMU/rF2), the wheel software values (strength %, rotation) and rotation per car type — each adjustable with a slider/stepper. Direct-drive strength is capped for newer, younger and older drivers, with safety notes.
**Apply to AC** edits only `Documents\Assetto Corsa\cfg\controls.ini` (`[STEER] LOCK, FF_GAIN, FILTER_FF`, `[FF_TWEAKS] MIN_FF`): it shows a diff, asks you to confirm, backs the file up (`controls.ini.apex-backup-<time>`) and refuses while AC or Content Manager is running. Other sims and vendor apps: values are shown to enter by hand (their files are undocumented). AC damping lives in the install folder and is shown, not edited.
**Refine from telemetry** measures FFB clipping per lap and per corner (AC/ACC `finalFF`, iRacing steering torque), lock hits and steering sawing, suggests a change (e.g. "clipping 18% (T3, T7) — drop gain 10%"), keeps a dated history and applies a suggestion in one click.

## New in 1.1.2

**Shared memory never connected inside Electron (fixed).** `koffi.view()` returns an external ArrayBuffer, which Electron's V8 memory cage forbids ("This runtime does not support external buffers"). `SharedMemory.read()` therefore always returned null, so iRacing, AC/ACC, rF2/LMU and AMS2 never connected even with the sim running. Reads now copy with `RtlMoveMemory` into a Buffer (offset/length honoured), with `koffi.decode(view, offset, 'uint8_t', len)` as a fallback. iRacing's ~1.1 MB mapping is no longer copied every tick: the header is read first, the variable-header + session-info regions only when the session info changes, and only the latest variable buffer each tick. Read errors are logged (`[shm] …`) and shown in the connector status as "Shared memory read failed: …" instead of a silent "Waiting for the sim". A test fails if `koffi.view` / `k.view` is used anywhere in `src/main`.

**AC mod track IDs.** AC's static `track` is the `content/tracks` folder name (e.g. `s2s_howdon_road_north_3d406fd3`). Live matching now compares that against the library entry's folder directly, and the layout comes from the static page's `trackConfiguration` field (offset 524) when present. Unknown tracks still auto-create an entry.

## New in 1.1.1

**AMS2 track library.** The v1.1 scanner fell back to the AMS2 install root when there was no `Tracks` folder, so every install folder (Audio, GUI, Pakfiles, Vehicles, x64 …) showed up as a track. AMS2 has no top-level Tracks folder: every layout is a `.bff` pak in `<install>/Pakfiles/TRACKS/`, with a matching `<layout>_Physics.bff`.
- The AMS2 library is now a **built-in catalogue of 194 layouts** (base game + DLC, file names taken from a full AMS2 v1.6.3 file listing), each mapped to a venue and layout display name.
- **Disk detection is also used**: the scanner reads `Pakfiles/TRACKS/*.bff` (the install root, the `Pakfiles` folder or the `TRACKS` folder can be added manually). A layout counts as on disk only if it has both its layout pak and its `_Physics.bff`; seasonal copies (`SPR_/SUM_/AUT_/WIN_`), `[Group]` paks and shared assets (`CommonTreeTextures`, `livegrassmeshes`) are ignored. Layouts on disk get a green **On disk** chip; disk layouts that aren't in the catalogue (mods / new DLC) are added as mods. The install root itself is never listed.
- Tracks seen live through shared memory that aren't in the list still get an auto-created entry.

**Guard for every scanner.** A denylist of engine/system folder names (`src/shared/tracklib/validate.ts`) plus a per-sim content check: rF2/LMU locations must contain `.mas`/`.mft` content and are only read from `Installed/Locations` / `ModDev/Locations`; iRacing tracks (only from `<install>/tracks`) must contain `.dat`/`.trk` files; BeamNG level zips must contain `levels/<name>/`; AC keeps its ui/model checks and only uses `content/tracks`.
- **Clean-up:** on load, cached library entries that fail the new validation (the AMS2 folder-scan entries, engine folders) are removed and the library is saved. Auto-created live entries are kept unless they are engine folders.

**Attendance is based on driving.** A day only counts while a sim is connected and sending live telemetry.
- The main process measures connected time from the live frame stream (`DrivingTimeTracker`): sim-clock deltas when the adapter provides a clock (so a paused sim with a frozen clock adds nothing), otherwise wall-clock deltas; gaps over 3 s are ignored. Frames the sim marks as paused / loading / not on track are excluded (GT7 flags; AMS2, ACC/AC, iRacing and Forza already stop emitting frames outside live driving). Demo mode never counts.
- Attendance, weekly targets, daily/weekly streaks, "days learned", the dashboard practice streak and streak badges all use these minutes. A day counts toward the weekly target when driving time ≥ the level minimum (Casual 20, Semi-Pro 30, Pro 45 min).
- Recorded real sessions' lap time still counts for days where live tracking wasn't available (imported `.ibt`, older sessions), using the larger of the two so nothing is double counted.
- Migration: old app-open days (`progress.logins`) no longer count; they're kept as `legacyLogins`. Past days are backfilled from non-demo recorded sessions' lap time.

**Narrator / System Voice.** Settings → Voice (Profile Settings) has a new animated dropdown grouped as *British English — Kokoro*, *British English — Piper* and *Regional UK*, with a **Preview Voice** button. The choice is `{ engine, rawId }`, saved in the profile config, loaded on startup and kept in sync with the engine/voice controls in Settings → Voice. The voice list is one registry (`src/shared/voice/registry.ts`). All narration and coach speech goes through `synthesizeSpeech(text, voiceId, engine)` in the main process. A Piper model that isn't downloaded is fetched automatically from Hugging Face when selected or previewed, with a progress bar and Downloaded / Download / Downloading % badges; on failure a clear error is shown and the fallback chain (other neural engine → system voice) is used.

## New in 1.1

### Driver profile
- First-run **onboarding** (6 animated steps: you, nation, sims & rig, racing style, learning level, goals). Edit it any time from the profile page. Optional photo is downscaled and stored locally.
- **Driver Score (0–100)** from your telemetry, weighted: pace 24 %, consistency 18 %, clean driving 14 %, braking 12 %, throttle 9 %, cornering 9 %, car control 6 %, racecraft 4 %, trend 4 %. Recency-weighted over your last 10 sessions.
  - Pace is measured against a reference lap where one exists (built-in circuits); otherwise it's *estimated* from your own theoretical best, and the profile says so.
  - Racecraft is estimated from consistency and clean driving until you record race sessions — also labelled.
- **Apex Rating**: an iRating-*style* number (1350 = new driver), Elo-smoothed per session, with classes Rookie / Club / National / International / Pro. It's Apex's own scale, not an official iRacing figure.
- **Academy Score** = lessons due 30 % + drills passed 25 % + lesson quizzes 15 % + weekly attendance 30 %, minus a penalty for missed weekly targets.
- Stats: days learned, current/best daily streak, seat time, laps, sessions, tracks. Skill radar, rating/score timeline, 16-week attendance bars and 18 badges.

### Learning level
- **Casual** 2 days/week (20 min+ sessions), **Semi-Pro** 4 days/week (30 min+), **Professional** 6 days/week (45 min+). Pick it in onboarding or Settings → Learning level.
- A day counts when you open Apex or drive; a *practice* day needs a session of at least the level's minimum. Missing a week's target costs Academy Score and resets your weekly streak.
- Drills scale with the level (lap counts ×0.7 / ×1 / ×1.5, targets loosened or tightened). The coach pitches its plans at your level.
- Optional spoken nudges at launch ("one more day to hit your target…").

### Track library
- **Auto-detects installs** from Steam (registry, `libraryfolders.vdf`, common paths on C–H) and lets you add folders manually per sim.
- **Scanned from disk** (including mods): Assetto Corsa (`content/tracks`, every layout's `ui_track.json`, mod vs Kunos detection, `fast_lane.ai`, `outline.png`), rFactor 2 and Le Mans Ultimate (`Installed/Locations`), Automobilista 2 (`Tracks`), BeamNG.drive (levels + mod zips), iRacing (`tracks` folder).
- **Built-in lists** for sims whose tracks can't be read from disk: ACC, EA SPORTS F1, Forza Motorsport, Gran Turismo 7 and iRacing (as a fallback). ~60 real circuits with published lengths are used for matching.
- Live sessions are matched to library entries (folder id, name, layout, length); unknown tracks get an entry automatically.

### Track breakdown
Animated, speed-coloured ideal line with brake points and a ghost car; length, sectors, average/top/slowest speed, full-throttle and braking share; a corner table with type, gear, entry/apex/exit speed, brake point and marker board, next-straight length, your numbers and loss vs reference; and a personalised **strategy** ranked by time gain plus a level-scaled practice plan.

Every breakdown carries a **data label**, best source first:
1. **Measured — your telemetry** (your best laps / best sectors stitched together).
2. **AC AI line** — speeds from the track's own `fast_lane.ai`.
3. **Estimated — physics on the AI-line geometry** (GT3-class car model) when the AI file has no speed data.
4. **Estimated — circuit model** for built-in circuits you haven't driven.
5. No data — drive it and the breakdown fills in.

### SimHub
Apex reads SimHub's own web API (`GET http://127.0.0.1:8888/api/getgamedata`, keep-alive polling at up to 30 Hz, backs off when SimHub isn't running), so any of SimHub's 90+ games can feed Apex. Native connectors take priority if both run. Garage → SimHub has a step-by-step guide, a live **Test connection** and UDP-forwarding notes. Limits: SimHub's feed has no normalised steering angle or world position, so maps are rebuilt from heading.

### YouTube in lessons and tips
Every lesson, tip category and the two built-in circuits have hand-picked videos. **Every video ID was checked against YouTube's oEmbed endpoint** (`tools/youtube/verify.py`, result in `src/shared/programme/videos.json`); nothing is invented. Videos load only when you click (privacy-enhanced `youtube-nocookie.com`), and every player has an **Open on YouTube** fallback. Electron's "error 153" (missing Referer from `file://`) is fixed by adding a Referer/Origin to YouTube requests in the main process; verified in the built app under Xvfb — the player loaded and played.

### Lesson quick checks
Each lesson ends with a three-question check generated from its own key points (wrong answers are key points from other lessons). Results count toward the Academy Score.

### Coach
The offline coach and the optional AI chat now know your profile, level, attendance, scores and the current track's breakdown (gears, brake boards, speeds, strategy), and say when numbers are estimates. The debrief is read out conversationally rather than as a numbered list.

### Honest limitations (1.1)
- No sim, Steam install or SimHub was available on the build machine. The scanners, SimHub client and live track matching are unit-tested against fixtures, but **untested on a real Windows install**. Expect the odd path or field to need a tweak.
- The track map for AC AI lines uses the x / −z plane; whether it appears mirrored or rotated compared with AC's own outline hasn't been checked against a real track.
- Gears in breakdowns are *measured* only from your own laps; otherwise they're estimates for a GT3-class car (labelled “est.”). Marker boards are the nearest 50/100/150/200 m to the reference brake point, not surveyed boards.
- ACC, F1, Forza, GT7 tracks come from built-in lists (those games don't expose track files). iRacing is scanned from its `tracks` folder when present, otherwise listed.
- Kokoro speed depends on your CPU; the first line after launch takes a few seconds while the model loads.

## Stack and why

| | |
|---|---|
| **Electron 45 + electron-vite** | Reading sim telemetry needs native access: Windows shared memory (iRacing, ACC/AC, rF2/LMU, AMS2/PC2) and raw UDP sockets (F1, Forza, GT7, OutGauge, Codemasters). A browser or PWA can do neither. Electron gives Node (`dgram`, file system, child processes for Piper) plus Chromium for an animated, GPU-accelerated UI. Tauri would need every decoder rewritten in Rust and a second toolchain, with no real benefit for a single-user desktop app. |
| **React 19 + TypeScript** | Typed, shared data model (`src/shared`) used by the main process, the renderer and the tests. |
| **Framer Motion** | Page transitions, layout animations (sliding nav and tab highlights), spring micro-interactions and animated SVG charts and gauges. |
| **Custom SVG charts** | Synced crosshairs across five traces, a track map coloured per segment, a radar, and a tacho drawn exactly as wanted, with no heavy chart library. |
| **koffi** | FFI to `OpenFileMappingW` / `MapViewOfFile` for zero-copy shared-memory reads on Windows without compiling a native addon. |
| **zustand** | A tiny state store. |
| **vitest** | Decoder, analysis and coach tests. |
| **electron-builder** | Windows NSIS installer and Linux AppImage. |

## Getting started (development)

Requirements: Node 20+ (tested with Node 24) and npm 10+.

```bash
npm install
npm run dev          # launches the app with hot reload
npm test             # 38 unit tests (decoders, analysis, coach)
npm run typecheck
npm run build        # production bundle in out/
```

If Electron complains its binary is missing (e.g. after `npm install --ignore-scripts`), run `node node_modules/electron/install.js`.

### Packaging

```bash
npm run dist:win     # Windows x64 NSIS installer  -> release-artifacts/ApexSimCoach-Setup-1.1.0.exe
npm run dist:linux   # Linux x64 AppImage          -> release-artifacts/ApexSimCoach-1.1.0.AppImage
```

- On **Windows**, `npm run dist:win` works as is.
- Cross-building the Windows installer **from Linux** needs Wine. You also need koffi's Windows binary package, because npm only installs the one for the host platform:
  ```bash
  npm install --no-save --force @koromix/koffi-win32-x64
  npm run dist:win
  ```

### Screenshots

```bash
npm run screenshots  # builds, launches the app under xvfb with a temp data dir, saves PNGs to screenshots-final/
```

## Installing on Windows (for Liam)

1. Run `release-artifacts/ApexSimCoach-Setup-1.1.0.exe`. The installer is unsigned, so SmartScreen will warn: click **More info → Run anyway**.
2. Choose an install folder and launch **Apex Sim Coach** from the desktop shortcut.
3. When Windows Firewall asks, **allow private networks**. UDP sims (F1, Forza, GT7, BeamNG, DiRT) need this.
4. Fill in the driver-profile onboarding (or skip it and come back from Driver Profile → Edit profile).
5. Settings → Voice → Kokoro → **Download** to install the offline British voice (one-off, ~92 MB). Until then the app uses the Windows voice.
6. Track Library → **Rescan** runs automatically on first launch; use **Add folder** if a sim lives somewhere unusual.
7. Optional: install SimHub and follow Garage → SimHub.
8. Start any sim, using the setup below. Apex detects it and starts recording when you leave the pits. With no sim to hand, go to Live → **Start demo**.

Your data is kept in `%APPDATA%\Apex Sim Coach\apex-data` (profile.json, progress.json, sessions, tracklib.json, voice). Upgrading from 1.0 keeps all of it.

## Per-sim setup

| Sim | Transport | What to do |
|---|---|---|
| **iRacing** | Shared memory (irsdk) | Nothing to configure. For offline analysis, press Alt+L in the car to record `.ibt` files to `Documents\iRacing\telemetry`, then use Sessions → Import .ibt. |
| **ACC / Assetto Corsa** | Shared memory `Local\acpmf_physics/graphics/static` | Nothing to configure. The broadcasting API is not needed. |
| **rFactor 2 / Le Mans Ultimate** | Shared memory plugin | Install `rF2SharedMemoryMapPlugin64.dll` (TheIronWolf) into `Bin64\Plugins` (LMU ships with it), then enable it in `UserData\player\CustomPluginVariables.JSON` (`" Enabled": 1`). |
| **Automobilista 2 / Project CARS 2** | Shared memory `$pcars2$` | Options → System → **Shared Memory = "Project CARS 2"**. |
| **EA F1 23 / 24 / 25** | UDP **20777** | Telemetry Settings: UDP Telemetry **On**, Broadcast **Off**, IP **127.0.0.1**, Port **20777**, Send Rate **60 Hz**, Format **2023/2024/2025**. |
| **Forza Motorsport / Horizon 4–5** | UDP **5300** | Gameplay & HUD → Data Out **On**, IP **127.0.0.1** (or this PC's LAN IP from an Xbox), Port **5300**. FM2023: packet format "Car Dash". |
| **Gran Turismo 7** | UDP heartbeat → **33739**, receive on **33740** | Enter the PlayStation's IP in Settings. Both devices must be on the same LAN. No in-game setting is needed. Packets are Salsa20-decrypted locally. |
| **BeamNG.drive / Live for Speed** | OutGauge UDP **4444** | BeamNG: Options → Other → OutGauge on, IP 127.0.0.1, port 4444. LFS: `cfg.txt` OutGauge Mode 1, IP 127.0.0.1, Port 4444. |
| **DiRT Rally 2.0 / DiRT 4 / GRID** | UDP **20778** | In `Documents\My Games\<game>\hardwaresettings\hardware_settings_config.xml` set `<udp enabled="true" extradata="3" ip="127.0.0.1" port="20778" delay="1" />`. |

You can change every port in Settings → Telemetry.

## Connector status

| Connector | Decoder | Verified how | Real hardware |
|---|---|---|---|
| F1 23/24/25 UDP | Real (header, motion, session, lap data 2023/2024+, car telemetry, damage incl. 2025) | Unit tests on fixture packets built from the published spec | **Untested** on a live game |
| Forza (FM7, FH4/5, FM2023) | Real (232/311/324/331-byte formats) | Unit tests | **Untested** |
| GT7 | Real (Salsa20 decrypt, type-A packet, heartbeat) | Unit test on a packet encrypted independently with pycryptodome | **Untested** |
| OutGauge (BeamNG / LFS) | Real | Unit tests | **Untested** |
| Codemasters legacy (DiRT Rally 2.0, DiRT 4, GRID) | Real (extradata=3) | Unit tests | **Untested** |
| ACC / AC shared memory | Real | Struct offsets cross-checked against a C reconstruction of the SDK structs; unit tests on fixture buffers | **Untested on Windows** (Windows-only) |
| rF2 / LMU shared memory | Real | Offsets verified with `offsetof` against the real `rF2State.h` (pack 4); fixtures generated from the real structs | **Untested on Windows** |
| AMS2 / PC2 shared memory | Real (v14 layout) | Offsets verified against `SharedMemory.h`; fixture from the real struct | **Untested on Windows** |
| iRacing shared memory + .ibt | Real (irsdk header, var headers, triple buffers; .ibt parser) | Unit test on a synthetic .ibt laid out per irsdk spec | **Untested on Windows** (`.ibt` import works on any OS) |
| SimHub (any SimHub game) | Real (`/api/getgamedata` JSON; TimeSpan/percent/gear normalisation) | Unit tests on a sample body; connection test against a closed port | **Untested** against a running SimHub |
| EA SPORTS WRC | Not specifically supported | — | Only the legacy Codemasters format, or via SimHub |

The Windows installer was cross-built on Linux. Under Wine, the packaged `Apex Sim Coach.exe` started: the main process loaded, including koffi's Windows binary, and created and seeded its data folder. Wine can't render Electron's window, though, so the first real Windows launch is on you.

All of this was developed on Linux without the games. The decoders follow the official SDKs and specs and pass tests on independently built fixtures. Even so, expect to fix the odd field on first contact with a real game. Process auto-detection (`tasklist`) runs on Windows only.

## Voice

One voice speaks both the menus and the coach. Lines are varied (several wordings per event, never the same one twice in a row), contractions and lap times are rewritten for speech ("1:23.4" → "one twenty-three point four"), long text is split into sentences and the next sentence is synthesised while the current one plays. Default speed is **1.2×**, adjustable 0.8–1.6× in Settings.

- **Default engine: Kokoro-82M** (offline neural TTS, **Apache-2.0** model weights by hexgrad; run via `kokoro-js` and Transformers.js on ONNX Runtime, Apache-2.0 / MIT). Four British voices: **Emma** (female, default), **Isabella** (female), **George** (male), **Lewis** (male). Settings → Voice → **Download** fetches the 8-bit model once (~92 MB from Hugging Face, `onnx-community/Kokoro-82M-v1.0-ONNX`) into `apex-data/voice/kokoro`; after that it's fully offline. It runs in a background utility process so the UI never stalls.
  - Measured on the (slow, shared) build server: ~2.3–2.8 s to synthesise a 3–4 s line, and lines are cached, so repeats are instant. A desktop gaming CPU should be noticeably faster.
  - Kokoro's phonemiser bundles **eSpeak NG, which is GPL-3.0**. That's fine for your own copy; if you ever distribute Apex publicly, GPL obligations would apply to that component (or swap the phonemiser).
- **Fallback engine: Piper** (MIT engine by the Rhasspy project) with five British voices (v1.1.1):
  - **Cori**, female, `en_GB-cori-high`. Trained on LibriVox recordings, **public domain**.
  - **Northern English male**, `en_GB-northern_english_male-medium`. OpenSLR SLR83 dataset, **CC BY-SA 4.0**. Attribution: *Google, "Crowdsourced high-quality UK and Ireland English Dialect speech data set" (OpenSLR 83)*.
  - **Alan**, male, `en_GB-alan-medium`. Dataset: Mycroft AI Mimic 3 *apope* voice, whose LICENSE reads "Copyright 2022 Mycroft AI, All Rights Reserved". **Not licensed for commercial use** (marked in the dropdown).
  - **Alba**, Scottish female, `en_GB-alba-medium`. University of Edinburgh dataset, **CC BY 4.0** (attribution required).
  - **Jenny (Dioco)**, female, `en_GB-jenny_dioco-medium`. Jenny TTS Dataset licence: attribution required (call the voice "Jenny", where practical "Jenny (Dioco)"); commercial use permitted. The dataset's author describes Jenny as Irish.
  - The v1.0.0 files of all five voices (`.onnx` and `.onnx.json`) were checked to exist (HTTP 200, 2026-12-09). The app stays on `v1.0.0` because the newer `main` retrains say they need Piper 1.5+, which the bundled 2023.11 engine may not be.
- **Kokoro voices (v1.1.1):** George, Daniel, Lewis, Fable (male) and Emma, Alice, Lily, Isabella (female). All 8 are in the kokoro-js 1.2.x voice list, and their embeddings (`voices/<id>.bin`) ship inside the kokoro-js package that is bundled with the app, so no extra download is needed for a voice.
- Order tried for each line: voice-pack clip → chosen engine (Kokoro or Piper) → the other engine → OS voice via Web Speech (en-GB preferred).
- Synthesised lines are cached as WAV (`apex-data/voice/cache`).
- No real person's voice is imitated; the Kokoro and Piper voices are stock synthetic voices.

### Voice packs (drop-in recorded clips)

Put a folder in `apex-data/voice-packs/<pack-id>/` (Settings → Voice → folder icon opens it) containing a `manifest.json`:

```json
{
  "id": "my-pack",
  "name": "My recorded voice",
  "author": "Liam",
  "licence": "Own recordings",
  "description": "Optional",
  "lines": {
    "nav.dashboard": "nav/dashboard.mp3",
    "menu.coach": "menu/coach.wav"
  },
  "phrases": {
    "Drill passed. Brilliant work.": "coach/drill-passed.ogg"
  }
}
```

Then pick the pack in Settings → Voice. For each line, the app tries:

1. A pack clip by **key**.
2. A pack clip by exact **text**.
3. The chosen engine (Kokoro by default), then the other one.
4. OS / Web Speech (en-GB).

Any audio format Chromium plays works: mp3, wav, ogg, m4a. An `example-pack` template is created on first run.

**Line keys**

- Screens: `nav.dashboard`, `nav.profile`, `nav.tracks`, `nav.live`, `nav.sessions`, `nav.analysis`, `nav.coach`, `nav.programme`, `nav.tips`, `nav.garage`, `nav.goals`, `nav.settings`. These are spoken on page change; default text is in `src/renderer/src/lib/voice.ts`.
- Sidebar hover/focus: `menu.<page>`, using the same page ids.
- Coach lines use keys from `src/shared/voice/phrases.ts` (e.g. `drill.pass`, `quiz.right`, `nudge.at-risk`, `greet.morning`). Each variant has its own key (`drill.pass.2`); a pack can supply the base key (`drill.pass`) to cover all variants.
- Any other narrated element can carry a `data-narrate-key`. Unkeyed buttons are matched by their spoken text through `phrases`.

## AI coach (optional)

Settings → AI coach chat. Enter any OpenAI-compatible base URL, your own API key and a model name. When enabled, the chat sends only a system prompt containing the engine's findings and metrics for the selected session, your profile basics (name, rig, level, goals, scores) and the track breakdown, plus your messages. The key is stored only in your local `settings.json` and is never hard-coded. Without a key, the offline engine answers.

## Project layout

```
src/shared/      data model, tracks, physics sim, analysis, coach engine, curriculum, tips, achievements
src/main/        Electron main: telemetry decoders + adapters (incl. SimHub) + manager, storage, track scanner,
                 Kokoro worker + Piper voice, YouTube referer fix, LLM bridge
src/shared/profile/   scores, levels, attendance
src/shared/tracklib/  circuits, library matching, fast_lane.ai reader, breakdown + strategy
src/shared/voice/     varied coach phrases and speech text shaping
src/preload/     typed IPC bridge (window.apex)
src/renderer/    React UI (pages, components, voice service)
tests/           vitest suites + binary fixtures
tools/headers/   SDK headers and offset/fixture generators used to verify struct layouts
scripts/         screenshot automation and the v1.1 built-app smoke test (YouTube + Kokoro)
tools/youtube/   oEmbed verifier for every video ID
release-artifacts/  installers (git-ignored)
```

## Licences

Apex Sim Coach is proprietary software (see `LICENSE`, All Rights Reserved). Full third-party open-source dependency licences are listed in `THIRD-PARTY-NOTICES.txt`. Kokoro-82M: Apache-2.0; kokoro-js, Transformers.js, phonemizer.js: Apache-2.0; ONNX Runtime: MIT; eSpeak NG (inside phonemizer): GPL-3.0. Piper engine: MIT. Voices: see above. Flags: country-flag-icons (MIT). YouTube videos belong to their creators and are embedded, not downloaded. Fonts: Inter, Barlow Condensed and JetBrains Mono (SIL OFL). Icons: Lucide (ISC). rF2 and AMS2 headers in `tools/headers` belong to their respective authors and are used only to verify struct offsets.
