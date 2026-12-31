// Cars referenced by tournaments, formula team offers and vintage cups that were missing from the dealership.
// IDs match the event carId so an owned car keeps resolving. Download pages were checked on Assetto World or the official Assetto Corsa Steam page.
import type { CareerCar } from './catalog'

type ExtraCar = CareerCar & { downloadUrl?: string; manufacturer?: string }
export const EVENT_DEALER_CARS: ExtraCar[] = [
  {
    "id": "vin-alfa-158",
    "name": "Alfa Romeo 158 Alfetta",
    "series": "formula",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/alfa-romeo-158-alfetta",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/alfa-romeo-158-alfetta"
  },
  {
    "id": "vin-maserati-250f",
    "name": "Maserati 250F",
    "series": "formula",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_maserati_250f_12cyl"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://www.assettoworld.com/car/maserati-250f-35-litre"
  },
  {
    "id": "vin-jaguar-dtype",
    "name": "Jaguar D-Type",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/jaguar-d-type",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/jaguar-d-type"
  },
  {
    "id": "vin-ferrari-500",
    "name": "Ferrari 500 F2",
    "series": "formula",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/1952-ferrari-500-f2",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/1952-ferrari-500-f2"
  },
  {
    "id": "vin-jaguar-xk120",
    "name": "Jaguar XK120",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/jaguar-xk120",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/jaguar-xk120"
  },
  {
    "id": "vin-aston-db3s",
    "name": "Aston Martin DB3S",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/aston-martin-db3s-atcc-50s-sports-car-series",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/aston-martin-db3s-atcc-50s-sports-car-series"
  },
  {
    "id": "vin-mercedes-w196",
    "name": "Mercedes-Benz W196",
    "series": "formula",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-1955-mercedes-w196",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-1955-mercedes-w196"
  },
  {
    "id": "vin-merc-300sl",
    "name": "Mercedes-Benz 300SL",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/mercedes-benz-300sl",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/mercedes-benz-300sl"
  },
  {
    "id": "vin-merc-300slr-uhlenhaut",
    "name": "Mercedes-Benz 300 SLR Uhlenhaut Coupe (W196S)",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/mercedes-benz-300-slr-uhlenhaut-coupe-w196s",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/mercedes-benz-300-slr-uhlenhaut-coupe-w196s"
  },
  {
    "id": "vin-merc-300sl-w194",
    "name": "Mercedes-Benz 300 SL W194",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/mercedes-benz-300-sl-w194-1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/mercedes-benz-300-sl-w194-1"
  },
  {
    "id": "vin-aston-dbr1",
    "name": "Aston Martin DBR1",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/aston-martin-dbr1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/aston-martin-dbr1"
  },
  {
    "id": "vin-jaguar-ctype",
    "name": "Jaguar C-Type S1",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/jaguar-c-type-s1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/jaguar-c-type-s1"
  },
  {
    "id": "vin-ferrari-250-tri",
    "name": "Ferrari 250 TRI 59/60 Spyder Fantuzzi",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ferrari-250-tri-5960-spyder-fantuzzi",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ferrari-250-tri-5960-spyder-fantuzzi"
  },
  {
    "id": "vin-bmw-507",
    "name": "BMW 507 Roadster",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/1958-bmw-507-roadster",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/1958-bmw-507-roadster"
  },
  {
    "id": "vin-chevy-corvette-c1",
    "name": "Chevrolet Corvette C1",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/chevrolet-corvette-c1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/chevrolet-corvette-c1"
  },
  {
    "id": "vin-chevy-belair-nascar",
    "name": "Chevrolet Bel Air 1957 Nascar",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/chevrolet-bel-air-1957-nascar",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/chevrolet-bel-air-1957-nascar"
  },
  {
    "id": "vin-cadillac-le-monstre",
    "name": "Cadillac Series 61 Le Monstre",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/nm-cadillac-series-61-le-monstre-1950",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/nm-cadillac-series-61-le-monstre-1950"
  },
  {
    "id": "vin-maserati-3500gt",
    "name": "Maserati 3500 GT",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/maserati-3500-gt-1959-1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/maserati-3500-gt-1959-1"
  },
  {
    "id": "vin-ford-thunderbird-58",
    "name": "Ford Thunderbird 1958",
    "series": "touring",
    "tier": 3,
    "era": "1950s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/rbrc-ford-thunderbird",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/rbrc-ford-thunderbird"
  },
  {
    "id": "vin-ferrari-250gto",
    "name": "Ferrari 250 GTO",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_ferrari_250_gto"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-lotus-25",
    "name": "Lotus 25",
    "series": "formula",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_lotus_25"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-lotus-49",
    "name": "Lotus 49",
    "series": "formula",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "lotus_49"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-ford-gt40",
    "name": "Ford GT40",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_ford_gt40"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-cobra-427",
    "name": "Shelby Cobra 427 SC",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "shelby_cobra_427sc"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-ferrari-312-67",
    "name": "Ferrari 312/67",
    "series": "formula",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_ferrari_312_67"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-alfa-33",
    "name": "Alfa Romeo 33 Stradale",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_alfa_33_stradale"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-ferrari-330p4",
    "name": "Ferrari 330 P4",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_ferrari_330_p4"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-porsche-908",
    "name": "Porsche 908 LH",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_porsche_908_lh"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-aston-db4-gt",
    "name": "Aston Martin DB4 GT",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/aston-martin-db4-gt-1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/aston-martin-db4-gt-1"
  },
  {
    "id": "vin-jaguar-etype-lw",
    "name": "Jaguar E-Type Lightweight",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/gtc60-jaguar-e-type-lightweight",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/gtc60-jaguar-e-type-lightweight"
  },
  {
    "id": "vin-porsche-904-6",
    "name": "Porsche 904/6 GTC60",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/gtc60-porsche-9046",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/gtc60-porsche-9046"
  },
  {
    "id": "vin-porsche-906-spyder",
    "name": "Porsche 906 Spyder",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/porsche-906-spyder",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/porsche-906-spyder"
  },
  {
    "id": "vin-alfa-tz2",
    "name": "Alfa Romeo Giulia TZ2 Endurance",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/alfa-romeo-giulia-tz2-endurance",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/alfa-romeo-giulia-tz2-endurance"
  },
  {
    "id": "vin-ford-cortina-lotus",
    "name": "Ford Cortina Lotus Mk2",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ford-cortina-lotus-mk2",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ford-cortina-lotus-mk2"
  },
  {
    "id": "vin-mini-cooper-s-66",
    "name": "MINI Cooper S 1966",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/austin-mini-cooper-s-1966",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/austin-mini-cooper-s-1966"
  },
  {
    "id": "vin-abarth-593-64",
    "name": "Abarth 593 1964",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/abarth-593-1964",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/abarth-593-1964"
  },
  {
    "id": "vin-ford-mustang-66",
    "name": "Ford Mustang 1966",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ford-mustang-1966-1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ford-mustang-1966-1"
  },
  {
    "id": "vin-chevy-camaro-69-z28",
    "name": "Chevrolet Camaro 1969 Z/28",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/chevrolet-camaro-1969-z28",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/chevrolet-camaro-1969-z28"
  },
  {
    "id": "vin-merc-300sel-63",
    "name": "Mercedes-Benz 300 SEL 6.3",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/mercedes-benz-300-sel-63-1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/mercedes-benz-300-sel-63-1"
  },
  {
    "id": "vin-lola-t70-mk2",
    "name": "Lola T70 MkII Spyder Chevrolet",
    "series": "touring",
    "tier": 3,
    "era": "1960s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/lola-t70-mkii-spyder-chevrolet-59",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/lola-t70-mkii-spyder-chevrolet-59"
  },
  {
    "id": "vin-lotus-72d",
    "name": "Lotus 72D",
    "series": "formula",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_lotus_72d"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-porsche-917k",
    "name": "Porsche 917 K",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_porsche_917_k"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-miura-sv",
    "name": "Lamborghini Miura SV",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_lamborghini_miura_sv"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-porsche-917-30",
    "name": "Porsche 917/30",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_porsche_917_30"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-porsche-911-rsr",
    "name": "Porsche 911 Carrera RSR",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_porsche_911_carrera_rsr"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-porsche-935",
    "name": "Porsche 935/78 Moby Dick",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_porsche_935_78_moby_dick"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-mclaren-m23",
    "name": "McLaren M23",
    "series": "formula",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1c75-mclaren",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1c75-mclaren"
  },
  {
    "id": "vin-tyrrell-p34",
    "name": "Formula 1 Tyrrell P34",
    "series": "formula",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1c75-tyrrell-p34",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1c75-tyrrell-p34"
  },
  {
    "id": "vin-ferrari-512m",
    "name": "Ferrari 512M",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ferrari-512m",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ferrari-512m"
  },
  {
    "id": "vin-bmw-30-csl",
    "name": "BMW 3.0 CSL (E9)",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/bmw-30-csl-e9",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/bmw-30-csl-e9"
  },
  {
    "id": "vin-bmw-m1-79",
    "name": "BMW M1 (E26)",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/bmw-e26-m1-79",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/bmw-e26-m1-79"
  },
  {
    "id": "vin-ford-capri-rs2600",
    "name": "Ford Capri RS 2600",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ford-capri-rs-2600",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ford-capri-rs-2600"
  },
  {
    "id": "vin-ford-escort-mk2-rally",
    "name": "Ford Escort MkII Rally Spec",
    "series": "rally",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ford-escort-mark-ii-rally-spec-night",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ford-escort-mark-ii-rally-spec-night"
  },
  {
    "id": "vin-fiat-131-abarth",
    "name": "Fiat 131 Abarth S1",
    "series": "rally",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/fiat-131-abarth-s1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/fiat-131-abarth-s1"
  },
  {
    "id": "vin-porsche-911-30-turbo",
    "name": "Porsche 911 3.0 Turbo",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/1976-porsche-911-30-turbo",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/1976-porsche-911-30-turbo"
  },
  {
    "id": "vin-nissan-240z",
    "name": "Nissan Fairlady 240Z (S30Z)",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/nissan-fairlady-240z-s30z",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/nissan-fairlady-240z-s30z"
  },
  {
    "id": "vin-ford-falcon-xb-atcc",
    "name": "Ford Falcon XB ATCC Group C",
    "series": "touring",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/atcc-grpc-ford-falcon-xb",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/atcc-grpc-ford-falcon-xb"
  },
  {
    "id": "vin-senna-dap-kart",
    "name": "Ayrton Senna DAP Kart 1978",
    "series": "kart",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "kart",
    "body": "kart",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ayrton-senna-dap-kart",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ayrton-senna-dap-kart"
  },
  {
    "id": "mod-skoda-130-rs-gr2",
    "name": "Škoda 130 RS Gr2",
    "series": "rally",
    "tier": 3,
    "era": "1970s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/skoda-130-rs-gr2",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/skoda-130-rs-gr2"
  },
  {
    "id": "vin-bmw-m3-e30",
    "name": "BMW M3 E30",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "bmw_m3_e30"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-ferrari-f40",
    "name": "Ferrari F40",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ferrari_f40"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-ferrari-288gto",
    "name": "Ferrari 288 GTO",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_ferrari_288_gto"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-toyota-ae86",
    "name": "Toyota AE86",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_toyota_ae86"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-countach",
    "name": "Lamborghini Countach",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_lamborghini_countach"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-audi-quattro",
    "name": "Audi Sport quattro",
    "series": "rally",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_audi_sport_quattro"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-ruf-yellowbird",
    "name": "Ruf Yellowbird",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ruf_yellowbird"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-bmw-m3-gra",
    "name": "BMW M3 E30 Group A",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "bmw_m3_e30_gra"
        ],
        "ownership": "base"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-mclaren-mp4-4",
    "name": "McLaren MP4/4",
    "series": "formula",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/mclaren-mp44-2",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/mclaren-mp44-2"
  },
  {
    "id": "vin-mclaren-mp4-1b",
    "name": "McLaren MP4/1B",
    "series": "formula",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/mclaren-mp41b",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/mclaren-mp41b"
  },
  {
    "id": "vin-lotus-101",
    "name": "Lotus 101",
    "series": "formula",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/lotus-101",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/lotus-101"
  },
  {
    "id": "vin-jaguar-xjr9",
    "name": "Jaguar XJR-9 LM",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/jaguar-xjr-9-lm-3",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/jaguar-xjr-9-lm-3"
  },
  {
    "id": "vin-porsche-935-80",
    "name": "Porsche 935/80",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/porsche-93580",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/porsche-93580"
  },
  {
    "id": "vin-toyota-celica-st165",
    "name": "Toyota Celica ST165 WRC (GrA)",
    "series": "rally",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/toyota-celica-st165-wrc-gra",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/toyota-celica-st165-wrc-gra"
  },
  {
    "id": "vin-audi-quattro-grb",
    "name": "Audi Sport Quattro (GrB)",
    "series": "rally",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/audi-sport-quattro-grb",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/audi-sport-quattro-grb"
  },
  {
    "id": "vin-audi-quattro-a2",
    "name": "Audi Quattro A2",
    "series": "rally",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/audi-quattro-a2",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/audi-quattro-a2"
  },
  {
    "id": "vin-volvo-240-wtcc87",
    "name": "Volvo 240 WTCC 1987",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/wtcc-1987-volvo-240",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/wtcc-1987-volvo-240"
  },
  {
    "id": "vin-opel-manta-400-grb",
    "name": "Opel Manta 400 GrB",
    "series": "rally",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/opel-manta-400-grb",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/opel-manta-400-grb"
  },
  {
    "id": "vin-nissan-silvia-s13",
    "name": "Nissan Silvia S13",
    "series": "touring",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/nissan-silvia-s13",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/nissan-silvia-s13"
  },
  {
    "id": "vin-peugeot-205-rally-88",
    "name": "Peugeot 205 Rally 1988",
    "series": "rally",
    "tier": 3,
    "era": "1980s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/peugeot-205-rally",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/peugeot-205-rally"
  },
  {
    "id": "vin-alfa-155",
    "name": "Alfa Romeo 155 V6 Ti",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_alfa_romeo_155_v6"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-skyline-r34",
    "name": "Nissan Skyline GT-R R34",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_nissan_skyline_r34"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-supra-mkiv",
    "name": "Toyota Supra MkIV",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_toyota_supra_mkiv"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-mclaren-f1-gtr",
    "name": "McLaren F1 GTR",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_mclaren_f1_gtr"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-merc-190e",
    "name": "Mercedes-Benz 190E Evo II",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_mercedes_190_evo2"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-porsche-911-gt1",
    "name": "Porsche 911 GT1",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_porsche_911_gt1"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-celica-st185",
    "name": "Toyota Celica ST185",
    "series": "rally",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_toyota_celica_st185"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-rx7-spirit",
    "name": "Mazda RX-7 FD",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [
      {
        "sim": "ac",
        "ids": [
          "ks_mazda_rx7_spirit_r"
        ],
        "ownership": "dlc"
      }
    ],
    "downloadUrl": "https://store.steampowered.com/app/244210/Assetto_Corsa/"
  },
  {
    "id": "vin-williams-fw14b",
    "name": "Formula 1 Williams FW14B 1992",
    "series": "formula",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-1992-williams-fw14b",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-1992-williams-fw14b"
  },
  {
    "id": "vin-nissan-r90ck",
    "name": "Nissan R90CK 1990 Le Mans",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/nissan-r90ck-1990-le-mans-spec",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/nissan-r90ck-1990-le-mans-spec"
  },
  {
    "id": "vin-toyota-gt-one-ts020",
    "name": "Toyota GT-One TS020 1999",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/lmp-toyota-gt-one-ts020-1999",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/lmp-toyota-gt-one-ts020-1999"
  },
  {
    "id": "vin-audi-r8r-99",
    "name": "Audi R8R LMP 1999",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/lmp-audi-r8r-1999",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/lmp-audi-r8r-1999"
  },
  {
    "id": "vin-honda-nsx-na1",
    "name": "Honda NSX NA1",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/honda-nsx-na1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/honda-nsx-na1"
  },
  {
    "id": "vin-ferrari-512-tr",
    "name": "Ferrari 512 Testarossa",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ferrari-512-testarossa",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ferrari-512-testarossa"
  },
  {
    "id": "vin-ruf-ctr2",
    "name": "Ruf CTR2",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/ruf-ctr2",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/ruf-ctr2"
  },
  {
    "id": "vin-lotus-carlton",
    "name": "Lotus Carlton",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/vauxhall-lotus-carlton",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/vauxhall-lotus-carlton"
  },
  {
    "id": "vin-volvo-850-btcc",
    "name": "Volvo 850 Estate BTCC 1994",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/btcc-1994-volvo-850-estate",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/btcc-1994-volvo-850-estate"
  },
  {
    "id": "vin-volvo-s40-btcc",
    "name": "Volvo S40 BTCC 1999",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/volvo-s40-btcc",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/volvo-s40-btcc"
  },
  {
    "id": "vin-nissan-primera-btcc",
    "name": "Nissan Primera BTCC 1999",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/btcc-1999-nissan-primera-1",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/btcc-1999-nissan-primera-1"
  },
  {
    "id": "vin-toyota-corolla-wrc",
    "name": "Toyota Corolla WRC (GrA)",
    "series": "rally",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/toyota-corolla-wrc-gra",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/toyota-corolla-wrc-gra"
  },
  {
    "id": "vin-subaru-impreza-wrx-99",
    "name": "Subaru Impreza WRX Type R STi",
    "series": "rally",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/subaru-impreza-coupe-wrx-type-r-sti-version-vi",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/subaru-impreza-coupe-wrx-type-r-sti-version-vi"
  },
  {
    "id": "vin-citroen-zx-kitcar",
    "name": "Citroën ZX KitCar",
    "series": "rally",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/citroen-zx-kitcar",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/citroen-zx-kitcar"
  },
  {
    "id": "vin-peugeot-306-kitcar",
    "name": "Peugeot 306 KitCar",
    "series": "rally",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/peugeot-306-kitcar",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/peugeot-306-kitcar"
  },
  {
    "id": "vin-renault-5-turbo-gr4",
    "name": "Renault 5 Turbo (Gr4)",
    "series": "rally",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/renault-5-turbo-gr4",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/renault-5-turbo-gr4"
  },
  {
    "id": "vin-opel-astra-gsi",
    "name": "Opel Astra GSi",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/opel-astra-gsi",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/opel-astra-gsi"
  },
  {
    "id": "vin-fiat-uno-turbo-rally",
    "name": "Fiat Uno Turbo Rally S AWD",
    "series": "rally",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road",
    "body": "rally",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/fiat-uno-turbo-rally-s-awd",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/fiat-uno-turbo-rally-s-awd"
  },
  {
    "id": "vin-mazda-rx7-fc3s",
    "name": "Mazda RX-7 FC3S",
    "series": "touring",
    "tier": 3,
    "era": "1990s",
    "price": 1,
    "class": "road-sport",
    "body": "coupe",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/mazda-rx7-fc3s",
    "modNote": "Free mod — install it in Assetto Corsa, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/mazda-rx7-fc3s"
  },
  {
    "id": "f1-mercedes-w16",
    "name": "Mercedes-AMG F1 W16 E Performance",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-mercedes-amg-w16-e-performance",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-mercedes-amg-w16-e-performance",
    "manufacturer": "Mercedes-Benz"
  },
  {
    "id": "f1-mclaren-mcl39",
    "name": "McLaren MCL39",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-mclaren-mcl39",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-mclaren-mcl39",
    "manufacturer": "McLaren"
  },
  {
    "id": "f1-redbull-rb21",
    "name": "Red Bull RB21",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-red-bull-rb21-s1",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-red-bull-rb21-s1",
    "manufacturer": "Red Bull"
  },
  {
    "id": "f1-racingbulls-vcarb02",
    "name": "Racing Bulls VCARB 02",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-visa-cash-app-rb-vcarb02",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-visa-cash-app-rb-vcarb02",
    "manufacturer": "Racing Bulls"
  },
  {
    "id": "f1-williams-fw47",
    "name": "Williams FW47",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-williams-fw47",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-williams-fw47",
    "manufacturer": "Williams"
  },
  {
    "id": "f1-aston-martin-amr25",
    "name": "Aston Martin AMR25",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-aston-martin-amr25",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-aston-martin-amr25",
    "manufacturer": "Aston Martin"
  },
  {
    "id": "f1-alpine-a525",
    "name": "Alpine A525",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-alpine-a525",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-alpine-a525",
    "manufacturer": "Alpine"
  },
  {
    "id": "f1-haas-vf25",
    "name": "Haas VF-25",
    "series": "formula",
    "tier": 3,
    "era": "2025",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-2025-haas-vf-25",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-2025-haas-vf-25",
    "manufacturer": "Haas"
  },
  {
    "id": "f1-audi-r26",
    "name": "Audi R26",
    "series": "formula",
    "tier": 3,
    "era": "2026",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-audi-r26-2026",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-audi-r26-2026",
    "manufacturer": "Audi"
  },
  {
    "id": "f1-cadillac-mac26",
    "name": "Cadillac MAC-26",
    "series": "formula",
    "tier": 3,
    "era": "2026",
    "price": 1,
    "class": "formula",
    "body": "formula",
    "sims": [],
    "modUrl": "https://www.assettoworld.com/car/f1-cadillac-mac-26-2026",
    "modNote": "Free mod on Assetto World — install it, then rescan cars.",
    "downloadUrl": "https://www.assettoworld.com/car/f1-cadillac-mac-26-2026",
    "manufacturer": "Cadillac"
  }
]
