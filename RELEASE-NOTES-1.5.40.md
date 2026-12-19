# Apex Career Sim 1.5.40

Liam's ten collectible figures are now rare career achievements, with their own **Collectibles Room** beside the Trophy Room. Careers, saves, settings and laps carry over. This is a test build.

## Collectibles Room (new tab)

- **Career → Collectibles Room** sits right beside **Trophy Room**.
- It shows how many of the ten rare collectibles this career has earned, with a count for each rarity, and filters for All, Unlocked, Locked, Legendary, Epic and Rare.
- Earned figures are lit. Locked figures show as dark silhouettes with the exact unlock rule, a progress bar and the real career numbers behind it (for example "Wet-weather wins: 3 / 5").
- Click an earned figure, or **Inspect preview** on a locked one, to open the interactive full-detail 3D viewer: drag to turn, zoom, and three-quarter, side and rear views. A locked figure is shown as a silhouette. The viewer follows Reduce motion and frees its GPU memory when it closes.
- The **Personal use only** notice links to About & credits.
- The Trophy Room now covers achievements and championships & awards only. A **Collectibles Room · N / 10** button takes you straight to the figures.

## Rare career achievements

Each figure unlocks from a genuinely rare milestone. Unlocks are read only from real career records: settled, non-FIXTURE rounds, finished seasons and the storyline's nemesis bet. Earning one plays the unlock celebration, the narrator announces it, and it goes into the paddock news. It is saved in that career only, so it never carries over to another save slot or a new career. Retired careers list their collectibles in the Hall of Fame.

| Figure | Rarity | Unlock |
|---|---|---|
| Ayrton Senna figure | Legendary | Rain Master: win 5 rounds in wet conditions |
| Max Verstappen figure | Legendary | Era of Dominance: win 3 championships in a row |
| Mercedes black-livery figure | Legendary | Seven-Time Champion: win 7 championships in one career |
| Niki Lauda figure | Epic | The Comeback: win a championship in a season where you also retired (DNF) from a round |
| Mercedes-AMG Petronas F1 driver figure | Epic | Silver Arrows Streak: win 5 rounds in a row |
| Red Bull Racing F1 figure | Epic | Formula Champion: win a Formula series championship |
| Scuderia Ferrari F1 figure | Epic | Prancing Horse: win the Ferrari Club Challenge championship |
| Lotus-yellow racing driver figure | Rare | Grand Slam: pole, win and no incidents in the same round |
| Neon Mini Racer figure | Rare | Neon Nights: win 3 rounds raced at night |
| ’76 Title Rival figure | Rare | Nemesis Triumph: win the nemesis private bet and beat the same rival in 3 challenges |

## Full-detail 3D models

- All ten are converted from Liam's original Meshy downloads at full detail. Every source triangle is kept, with no decimation or simplification. The meshopt compression keeps attributes as floats, with no quantisation. Every model has 2048² maps.
- The figures range from 440 k to 1.95 M triangles, and the GLBs total 145 MB.
- They are bundled with the app in resources/collectibles, so they work in 3D straight away without the Trophy Pack install.
- The Trophy Pack scanner also looks in Desktop\Asseto\3D Models\Trophies and Collectables\Collectables, and recognises the renamed F1 and Ferrari downloads.
- New crisp studio stills for all ten.
- The Windows build check now fails if any of the ten collectible GLBs or their stills are missing, or if a GLB does not have every source triangle.

## Credits

Every figure was made by Liam Gate in Meshy and is for personal use only. Driver likenesses and the Funko, Formula 1, Ferrari, Mercedes-AMG Petronas, Red Bull Racing, Lotus, McLaren-era and sponsor marks belong to their owners. About & credits has a new "Collectibles Room · 3D figures" section.

New tests: tests/collectibles-1540.test.ts and tests/collectibles-room-ui-1540.test.tsx.
