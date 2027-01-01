# Apex Career Sim

A desktop career-mode, race-management, and telemetry coaching app for **Assetto Corsa**, built with Electron, React, and TypeScript.

## Features

- **Realistic Motorsport Career Ladder**: Progress from clubman karting and grassroots series through national, regional, GT, prototype (LMP3/LMP2/Hypercar), rally, and formula tiers up to the pinnacle.
- **Real-World Grids, Teams & Logos**: 2026-season entry lists, teams, circuits, governing bodies, and clean transparent branding.
- **Driver Realism & Licensing**: Driver age and FIA/ASN age limits, FIA Driver Categorisation (Bronze–Platinum) with WEC crew rules, ARDS tests, annual medicals and licence renewals, Super Licence points, and FIA 12-point penalty bans.
- **Contracts, Budgets & Academies**: Season budgets, scholarships, pay-driver seats, driver managers, manufacturer junior academies, multi-year contracts with release clauses, reserve/simulator roles, seat shootouts, and team orders.
- **Dealership & Monthly Auctions**: Curated car catalogue with manufacturer descriptions, brand landing pages, auto-linking to installed AC cars, and a monthly 5-car online auction.
- **Connected Car Setup Editor**: Edit and save car setups directly to Assetto Corsa (`apex_career.ini`).
- **Telemetry, Stewarding & Coaching**: Live session detection, lap analysis, stewarding, post-race reliability rulings, mandatory pit-stop checks, and optional voiceover/coaching.
- **3D Showroom, Garage & Trophy Room**: Interactive 3D car showroom, driver attire, trophies, collectibles, and licence displays.

## Requirements

### Running the app
- **Windows 10 / 11** (64-bit)
- **Assetto Corsa** (Steam)
- **Content Manager & Custom Shaders Patch (CSP)**: https://acstuff.club/app/
- **Crew Chief** (optional race engineer): https://thecrewchief.org/

Apex Career Sim **does not ship** third-party Assetto Corsa car or track mods. Community cars and tracks used in the dealership and career ladder can be downloaded directly from [Assetto World Cars](https://www.assettoworld.com/car/) and [Assetto World Tracks](https://www.assettoworld.com/track/) (links are also shown inside the in-app dealership).

### Building from source
- **Node.js 22+** and **npm**
- **Go 1.23+** (only if building the Windows `updater.exe` patch tool)
- **Git LFS** (required for large `.glb` 3D assets tracked in `.gitattributes`)

## Installation & Updates

1. **Fresh install**: Download and run the Windows NSIS installer (`Apex-Career-Sim-*-Setup.exe`) from the [GitHub Releases](https://github.com/truelemon26-byte/apex-sim-coach/releases) page.
2. **Patch updater**: For patch releases targeting an existing `1.0.56` installation, close Apex Career Sim and run `updater.exe`.
   - The updater automatically detects your install folder and saves a backup of `resources\app.asar` to `Documents\ApexCareerSim_Backups\<timestamp>\`.
   - To roll back the most recent patch, run:
     ```powershell
     updater.exe --restore
     ```
   - To specify a custom install directory:
     ```powershell
     updater.exe --dir "C:\Path\To\Apex Career Sim"
     ```

## Development

```bash
# Install dependencies
npm ci

# Start Electron in development mode
npm run dev

# Typecheck
npm run typecheck

# Run the test suite (Vitest)
npm test

# Production build (main, preload, renderer -> out/)
npm run build

# Build the Windows NSIS installer
npm run dist:win
```

## Project Layout

```text
apex-sim-coach/
├── src/                  # Electron main, preload, renderer (React), and shared career/telemetry logic
│   ├── main/             # Main process, IPC, AC launcher, telemetry, audio, trophy installer
│   ├── preload/          # Context-isolated preload bridges
│   ├── renderer/         # React UI, 3D viewers, dealership, career hub, auction, garage
│   └── shared/           # Career engine, licensing, contracts, realism rules, grids, car data
├── tests/                # Vitest unit, integration, and jsdom UI tests + fixtures
├── resources/            # App icons, bundled 3D models (licences, collectibles, trophies), media, voiceover
├── assets/3d-models/     # High-resolution source 3D clothing models
├── scripts/              # Build, packaging, patch generation/verification, and screenshot scripts
│   ├── fixtures/         # Test/screenshot fixture packs
│   └── screenshots/      # Historical version-specific screenshot scripts
├── tools/                # Standalone helper tools
│   ├── dealer-patch/     # Go patch updater (updater.exe) source
│   ├── wardrobe-app/     # Standalone 3D driver wardrobe fitter tool
│   ├── trophies/         # Trophy & collectible asset conversion scripts
│   └── ...               # Asset/source data helpers and research source JSONs
├── spotwheel/            # Native SpotWheel companion helper source
├── stubs/                # Optional native dependency stubs for packaging
├── docs/                 # Feature documentation, audit reports, and release notes
│   └── release-notes/    # Historical per-version release notes
└── .github/workflows/    # CI test, Windows installer, and patch updater workflows
```

## Documentation & Notices

- [Changelog](CHANGELOG.md)
- [Feature Docs](docs/)
- [Historical Release Notes](docs/release-notes/)
- [Credits](CREDITS) & [Third-Party Notices](THIRD-PARTY-NOTICES.txt)
- [License](LICENSE)
