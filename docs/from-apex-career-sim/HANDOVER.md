# Handover

Branch: `grok/apex-sim-coach-FIX` on `truelemon26-byte/apex-sim-coach`.
Latest commit at handover: `b6ba0d9`.

## Fixed in the app

- Telemetry: session end is detected. Ended frames reach the session monitor. Races finish without quitting to desktop.
- Coach data: telemetry is sent through to the coach.
- Saves: create, load and delete a save are back.
- Narrator: last-said tracking, so it does not repeat the welcome or talk over itself.
- Logging: crash, telemetry and performance logs, daily rotation.
- Packaging: sharp stub so the build does not fail on the missing module.
- Wardrobe loader: `apexwardrobe` serves `%APPDATA%/apex-sim-coach/wardrobe/` and overrides a bundled piece of the same name.

## 3D

- `3D-Models/` is the clothing source of truth. `attire3d/` in the app is the smaller meshopt copy.
- Boots in the source files are 720 vertices and stop at the foot. That is why the ankle looks poor.
- The refined mesh extends the boot to 0.30 m and pulls the armpit crease in. It is not yet swapped into `attire3d`.
- SODI overalls on the driver (see `screenshots/sodi-correct.png`) is the correct bind. The torn shots were a viewer that left clothing in its rest pose.

## Not in 1.5.2FIX.exe

- Send to wardrobe
- The wardrobe protocol
- The refined boot and armpit mesh
- The 3D Models folder

## Next installer

Build from `grok/apex-sim-coach-FIX`. Include the wardrobe protocol, the refined mesh once it is approved, and the telemetry, save and logging fixes already on the branch.
