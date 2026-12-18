# Apex Sim Coach 1.5.46

## 1. Third Career Progression Branch: Rally → Touring Car → Endurance

- Added a **third independent career progression branch**: **Rally → Touring Car → Endurance**.
- Uses the exact same progression gate as the Hot Hatch and Karting branches:
  - Win **P1 (championship winner)** with real settled rounds at **National** (Home), **European**, and **International** levels in **Rally**, then accept the **Bramley Touring Motorsport** Team Offer to unlock **Touring Car** (`touring`).
  - Win **P1** at **National**, **European**, and **International** levels in **Touring Car**, then accept the **Halcyon Endurance Works** Team Offer to unlock **Endurance** (`endurance`).
- **Strict Independence:** all three branches (**Hot Hatch → Supercar/Hypercar/GT**, **Karting → F3 → F2 → F1**, and **Rally → Touring Car → Endurance**) are completely independent. Progress on one branch never bypasses another.
- **Rally Stages & Legacy Saves:** point-to-point rally stages remain allowed for Rally, complete-circuits-only race filtering (v1.5.44) and all 119 Assetto World circuits (v1.5.45) remain intact, and legacy saves that already raced Touring or Endurance keep those series unlocked.
- **Career Progression UI:** the **Career Progression Branches** card in the Season planner now shows the **Rally → Touring Car → Endurance** branch with National ✓/✗, European ✓/✗, and International ✓/✗ ticks and Team Offer actions.

## 2. Endurance End-Game Overhaul (Minimum 75 Laps + Top-Tier Prototypes)

- **Minimum 75-Lap Endurance Races:** Endurance races remain lap-based (`LAPS >= 75`, `DURATION_MINUTES = 0`) and now run **75 to 95 laps** across all event tiers and circuit lengths (previously 45 to 65 laps: novice base 50 + tier bonus 0–15 − length adjust 0–5; now novice base 80 with a hard floor of 75 laps). Applied dynamically to both new and existing Endurance saves without changing any other series' race length.
- **End-Game Endurance Prototype Roster:**
  - Verified Kunos stock prototypes added to the catalogue (Tier 3): **Porsche 919 Hybrid 2016** (`ks_porsche_919_hybrid_2016`), **Porsche 919 Hybrid 2015** (`ks_porsche_919_hybrid_2015`), **Toyota TS040 Hybrid** (`ks_toyota_ts040`), **Audi R18 e-tron quattro** (`ks_audi_r18_etron_quattro`), **Porsche 962C Long Tail** (`ks_porsche_962c_longtail`), **Mercedes-Benz C9** (`ks_mercedes_c9`), and **Mazda 787B** (`ks_mazda_787b`).
  - Assetto World Endurance mods kept in the catalogue: **Ferrari 499P LMH 2023**, **Toyota GR010 Hybrid**, **Cadillac V-LMDh**, **D_Peugeot 9X8 2022 LMH** (Tier 3), **Oreca 07 LMP2** (Tier 2), and **Adess Nissan 03 LMP3** (Tier 1).
- **Endurance is for the top prototypes / hypercars only:** only the 10 Tier 3 top prototypes are eligible for Endurance: **Mazda 787B**, **Mercedes-Benz C9**, **Porsche 962C Long Tail**, **Audi R18 e-tron quattro**, **Toyota TS040 Hybrid**, **Porsche 919 Hybrid 2015 / 2016**, **Ferrari 499P LMH 2023**, **D_Peugeot 9X8 2022 LMH**, **Toyota GR010 Hybrid** and **Cadillac V-LMDh**.
  - **Adess Nissan 03 LMP3** (Tier 1) and **Oreca 07 LMP2** (Tier 2) are no longer eligible for Endurance: they are not listed on the Endurance Dealership page, cannot be entered in an Endurance season, and are not used on Endurance AI grids. Their download entries stay in the catalogue, and saves that own them keep them.
  - Endurance AI grids match installed cars by the `hypercar` scanner class only (previously `lmp2`, `lmp3` and `hypercar`), and scanned LMP2 / LMP3 cars are left out even when linked to an Endurance catalogue car.
  - Hypercar series eligibility is unchanged.
