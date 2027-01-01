# Apex Sim Coach 1.5.11

## Night and dusk-to-night races
- Career seasons now include night races and dusk-to-night races. Round 1 stays a day race. Circuit seasons get at least one of each, street rounds and the Endurance series get extra night rounds, kart seasons get a floodlit kart night and rally closes with a twilight super-special.
- Night rounds are named events (for example "Under the Lights Classic") with a Night or Dusk-to-Night badge on the calendar, season planner and race briefing.
- Start times come from the real sunset for the track's country and the round's date (NOAA solar position, daylight saving included). A night race starts after nightfall (never later than 23:30). A dusk-to-night race starts about 20 minutes before sunset and runs at 2x time so it finishes in the dark. Practice and qualifying run 2 h and 1 h before the race.
- Launch keys written to race.ini for Assetto Corsa and Custom Shaders Patch: the true (unclamped) sun angle past 18:00, the calendar date (`USE_SPECIFIC_DATE=1`), the season, the Pure weather type, wind, and the track's geotag and time zone. AI headlights switch on with the light, and your headlights are on from the out-lap.
- Rival challenges are special events on the calendar too: about one in four is a night duel.

## Pure handles the weather, seasons follow the calendar
- Live weather is never used (`LIVE_WEATHER=0`, weather controller "base"). Every race takes its season from the round's calendar date and hemisphere, then draws season-weighted Pure weather (CSP weather type) from the weather presets you have installed, with matching air and track temperature, humidity, pressure and wind. Night is colder than day.
- Before every career launch Apex makes sure Pure is the WeatherFX style (`weather_fx.ini`: IMPLEMENTATION=pure, WeatherFX on, a live-weather controller replaced with "base", AI headlights with the light) and switches on CSP's seasonal track adjustments (`track_adjustments.ini`). The original files are backed up once as `*.apex-backup` and the first backup is never overwritten. If Pure is not installed nothing is touched.
- New Pre-Race Conditions card in the Weekend briefing: date, season, start time, sunset and dark times, Pure weather, air and track temperature, wind, humidity, and "Live weather: Off".
- New Settings, Career, Weather & time (Pure) card: Pure detection, the calendar date and season, what is sent with each race, and an on/off switch for the WeatherFX changes.

## Full career calendar with time simulation
- New **Calendar** career tab: a month grid (race days colour-coded Day, Dusk-to-Night and Night, with email and news counts), an Upcoming agenda with Pure forecasts, and a day panel.
- Simulate time: **+1 day**, **+1 week**, **Simulate to next race**, **Simulate to next major event** and **Simulate to this date**. An option pauses +1 week and Simulate to date on major emails and news. Race days always stop the clock, and time can never run past a round you have not raced.
- Every season publishes dated emails (team notices, stewards' night procedures, sponsor deals, contract offers, championship mail) and paddock news (previews, rival breakthroughs, transfer rumours, halfway and title-decider stories). When simulated time reaches their date, emails land in the Inbox as unread and news lands in the Paddock Feed as fresh. Each simulation shows a "What happened" report of everything that arrived.
- The Hub shows the in-game date. Older saves are migrated on load: the calendar starts on the next open round (or today) and the season's schedule is published without touching your results.

## Tests and fixes
- 47 new tests in `tests/calendar-pure-night-1511.test.ts` cover night and dusk generation, the race.ini launch keys, Pure INI rewriting and backup-once, the calendar, old-save migration and every simulation mode.
- Updated the existing launch, Settings navigation and route-render tests for the new weather and calendar behaviour.
- Fixed an invisible "What happened" card on the Calendar tab (a nested animation never played) and uneven month-grid columns, both found in the screenshot pass.
