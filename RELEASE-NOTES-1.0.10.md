# Apex Career Sim Beta 1.0.10

Hotfix for the light and dark flashing introduced in 1.0.9.

1.0.9 wrote `apex_field_damage.ini` into `Documents\Assetto Corsa\cfg\extension` every second. Custom Shaders Patch watches that folder, so each write reloaded Pure and the cloud cache. The picture flashed and the frame rate dropped.

1.0.10 writes that file to `Documents\Assetto Corsa\out\apex_field_damage.ini`, next to `race_out.json`, which CSP does not hot-reload. It is written only when a car's damage or crash flag changes, at most once every 2 seconds, plus once at session start and once when the session ends. Clean driving does not touch the disk. A leftover copy in `cfg\extension` is deleted.

Everything else from 1.0.9 is unchanged, including the 2REAL 2.2.17 app and Carpack 2.2 install order.

Installer: `Apex-Career-Sim-Beta-1.0.10-Setup.exe` (pre-release, so it does not replace the stable Latest release).
