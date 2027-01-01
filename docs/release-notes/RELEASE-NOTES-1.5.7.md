# Apex Sim Coach 1.5.7

## Garage: Engine bay (3D)
- A new **Engine bay (3D)** tab on every car in the Garage shows a high-detail race engine you can orbit, zoom and auto-rotate. It has studio three-point lighting, room reflections (PBR) and ACES tone mapping, and renders at up to 2× your display's pixel density.
- **Model quality:** the 203 MB / 4.03M-triangle source became a 17.2 MB GLB with 1.6M triangles. It keeps the original-resolution 4096² albedo and normal maps and 2048² metallic/roughness maps (WebP), uses very light meshopt simplification and high-precision quantisation, and downscales no textures.
- **Hover a part** (turbo and intake, cylinder heads, exhaust headers, block, gearbox/bellhousing, ancillary drive) to make it glow. Click a part or its pin to get a card with the part's condition, upgrade level, stat boost, and **Repair** / **Upgrade** buttons.
- **Upgrades and stats:** parts raise Acceleration, Top speed or Handling and are saved on the car. Level 2 needs Stage 1 and level 3 needs Stage 2. Power parts take up to 4% off your own car's RESTRICTOR. The AI field keeps the stage spec and its skill is never raised.
- **Repairs:** part repairs use the same capped repair bill (never above 880 cr) and sponsor cover as 1.5.6.
- **Paddle-shift conversion:** cars that only have an H-pattern stick shift can be converted. In Assetto Corsa you shift with Gear up / Gear down on your paddles and keep Auto clutch on. AC lets any car shift on paddles, so the car's drivetrain.ini is not edited.

## AI drivers with personalities, and promotion
- Every AI driver has a driving style (Late Braker, Smooth Apex, Trail-Braker, Slipstream Hunter, Wet Specialist, Qualifier, Tyre Whisperer) with strengths and weaknesses. Each also has an aggression type (Clean → Relentless) read from their AI_AGGRESSION rating, still inside the safe 1.5.5 band, plus skill, tier, consistency and a bio.
- You can see personas in Rivals, the Hub standings and the Weekend briefing.
- The top 3 AI drivers each season are **promoted with you**. Their season history and head-to-head are kept and the promotion is announced, and they join your next grid as front-runners.

## Inbox
- Emails are built from real data: debriefs with stats tables, practice notes, standings, workshop quotes, scouting reports, promotion dispatches and R&D alerts.
- Offers have Accept / Negotiate (one try) / Decline. There are jump buttons to the Garage, Weekend, Dealership and Standings, and quick replies.
- Filters (All, Unread, Team, Sponsors, Rivals, Offers, Workshop, Starred, Archived), star, archive, a pulsing unread marker and animated drawers.

## Driver interviews (Press Room)
- After real races, journalists from Paddock Wire, Apex Autosport, Circuit Chronicle and others want a word. Their questions use your real position, grid slot, damage, closest rival, sponsor and its open objective, team and championship position.
- Every answer is a detailed 2–4 sentence quote with a real trade-off, and none is marked as the right one.
- Scoring reads the situation. Blaming the car after your own crash backfires. A natural sponsor mention while their objective is live pays extra. Composure under a rival's jab earns top marks. Contradicting the stewards costs you.
- Rewards are a media bonus, a sponsor bonus and a fan-buzz bonus, up to 650 cr in total, paid through the ledger with a breakdown. Each answer gets a headline and the press reaction; reputation and rivalry also shift. Each interview pays once.

## Paddock Feed
- A social timeline for the whole career world, covering every series: your season from real results, and the other classes from their own fictional drivers and teams.
- It has six account types:
  - media outlets
  - drivers, who post in a voice matching their persona
  - race teams, including new fictional teams for karting, touring, GT, prototypes and formula
  - fans
  - in-game bookmakers, with fictional odds from the live points table: title outrights, head-to-heads and podium specials (no real-money betting)
  - sponsors, whose ads are badged "Ad · Promoted"
- Your interviews are covered by the media and argued over in the replies.
- Filters (All, Breaking & Media, Drivers, Teams, Fans, Odds, Other Classes, Ads), search, series filter, trending topics, and like / repost / bookmark / follow, all saved in your career.
- **Profiles for every account:** a banner, an avatar (a helmet for drivers, a crest for teams, a broadcast mark for media, an odds ticker for bookmakers, an emblem for sponsors, a trackside crest for fans), bio, base, joined date, followers, an account-specific stats strip and Posts / Replies / Media tabs.
- All artwork and post graphics (results boards, odds boards, interview quote cards, sponsor campaigns, engine spy shots) are drawn on canvas at your display's resolution, so nothing is downloaded and nothing breaks in the packaged app.

## ElevenLabs race engineer
- **Your key:** Settings → Audio → ElevenLabs race engineer takes your own API key, stored encrypted by Windows (Electron safeStorage). The key never reaches the app window.
- **Your name:** the engineer calls you by your Driver Profile name. A database of 190+ names and nicknames has phonetic respellings for names TTS voices get wrong, and you can type your own pronunciation and preview it.
- **Permanent clip cache:** each clip is stored on disk under a SHA-256 of {voice, model, voice settings, normalised text}. A line is fetched once, ever; repeats, including after a restart, play from disk with **zero API calls**. Settings shows clips, size, API calls made and API calls saved.
- **Pre-record and offline:** a button pre-records your name and the core engineer phrases. Cache-only mode works offline, and Clear cache empties the store. One-off data lines are only sent to ElevenLabs if you opt in.
- **Fallbacks:** the bundled ElevenLabs clips and Kokoro / Piper still cover everything without a key.
- Practice, qualifying and race debriefs now have richer engineer lines.
