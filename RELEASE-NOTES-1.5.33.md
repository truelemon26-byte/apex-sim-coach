# Apex Career Sim 1.5.33

Telemetry no longer stops when something goes wrong. Each frame from Assetto Corsa is checked before use: NaN, infinite and out-of-range values are repaired or dropped, and a short or torn shared-memory page cannot throw. When the window is closed in tray mode, a renderer message that fails is dropped and capture carries on. A stale AC page is no longer replayed after AC closes. If the shared memory fails, the app reconnects with a backoff of 0.5 s to 8 s. A tasklist call that fails or times out is no longer read as "AC has exited".

A finished race stays finished. When the app sees the chequered flag (lap races, timed races including AC's extra lap, practice and qualifying clocks, the try-out race and Clubman Cup rounds), it writes a finish record to disk with the laps, lap times, best lap and position. If you then quit AC yourself, or race_out.json is late, half-written, empty or missing, the session settles as FINISHED from that record instead of a DNF. A genuine quit before the flag is still a DNF. A Hardcore restart can no longer fire on the results screen after the flag. A crash in the result code for practice, qualifying and stage sessions is fixed. race_out.json is now read up to 10 times, 1 s apart.

The coaching data is far more complete: tyre pressures, inner, middle and outer tyre temperatures, brake temperatures, wheel loads, suspension travel, slip, vertical G, turbo, ABS and TC activity, brake bias, position, compound and grip. Each lap stores a summary of these. The Coach page has a new "Corner by corner" card. It compares your best lap with your other valid laps and, for each corner, gives the braking point, apex speed and throttle pickup differences, lock-ups and wheelspin, and the time available. It needs at least two valid laps. There are no new voice callouts in the race.

Free Roam saves your mileage every 30 s, and again when you quit or exit from the tray. After a quit, the miles are recovered on the next start and counted once.

Telemetry logs roll at 5 MB, keeping 3, and write a health line every 30 s.

Nobody drove this build.
