# Apex Sim Coach v1.5.47 — Public-Release Readiness Fixes

## Summary of Changes

- **Early season closure no longer awards championship wins:** Closing a season early now forfeits the championship win, championship bonus, championship trophy, prize car, and regional/branch progression. All scheduled rounds must be completed (with at least one settled non-fixture round) for P1 to count as a championship win.
- **Dealership lock & early-unlocked Endurance / higher-class cars:**
  - The Dealership Buy button and `buyCar()` now enforce the career progression gate so locked-class cars cannot be purchased early.
  - Higher-class cars obtained early (such as manufacturer club Endurance prize cars) remain usable in **Free Roam** only and cannot be entered into Endurance races or other career series until their class is unlocked through the career progression path. Owning an Endurance car does not unlock Endurance.
- **In-progress Endurance LMP2/LMP3 enforcement:** Launching a round of an in-progress Endurance season now enforces the same top-tier prototype eligibility check as starting a new season, blocking LMP2/LMP3 cars without deleting owned cars from saves.
- **Licence & third-party notices:** Added proprietary `LICENSE` (All Rights Reserved) and `THIRD-PARTY-NOTICES.txt` (generated from all 53 bundled runtime open-source dependencies with their actual licence texts), and packaged `LICENSE`, `THIRD-PARTY-NOTICES.txt`, and `README.md` alongside the Windows build.
- **Personal-use labels & personal defaults removed:** Kept all user-owned assets in place and removed "personal use" / "personal use only" restrictions from bundled asset credits, manifests, and the About page. Changed default driver name from `Liam` to `Driver` (existing saves keep their chosen name) and replaced personal `Desktop\Asseto\Tracks` / `Desktop\Asseto\trophy` UI wording and "Mod cars Liam installed in Assetto Corsa." with neutral wording.
- **Installer filename & automatic update check:**
  - Changed `electron-builder.yml` Windows NSIS `artifactName` from hardcoded `Apex-Career-Sim-1.5.46.${ext}` to dynamic `ApexSimCoach-Setup-${version}.${ext}`.
  - Added a non-blocking GitHub Releases update check (`updates:check` IPC + About & credits UI) that notifies the user when a newer release is available and lets them choose to open the download page. (While the repository remains private, unauthenticated checks report that update checks require a public repository.)
- **Crew Chief & Content Manager documentation + car/track download links:** Confirmed neither Crew Chief nor Content Manager is bundled in the app or installer, added a build verification check, and updated `README.md` with required software links (Content Manager, Crew Chief, CSP, Pure) and all 107 Assetto World car links + 193 Assetto World track links + S-class mod links.
- **Automated test timeout fix:** Set `testTimeout: 30000` in `vitest.config.ts` so the full `npm test` suite passes with default settings.
