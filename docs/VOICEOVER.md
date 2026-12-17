# Voice-over and sound effects (v1.5.2)

Apex Sim Coach ships **pre-recorded voice narration**. It was recorded **once, at build time**, with ElevenLabs, and
the MP3s are bundled inside the app. Playing it never contacts ElevenLabs and never spends credits. The app has no
ElevenLabs key and no ElevenLabs code.

**Sound effects** use Liam's own audio files (win, podium and purchase supplied so far). The earlier ElevenLabs-generated effects were removed. Each effect has a
named slot (see "Sound-effect slots" below). Until a file is added, a slot falls back to the app's earlier synthesised
sound where there was one, and otherwise stays silent.

## Credits

- **Voice:** generated with [ElevenLabs](https://elevenlabs.io) text-to-speech (voice ID `WrjxnKxK0m1uiaH0uteU`,
  "George", British English), model `eleven_multilingual_v2`, MP3 44.1 kHz / 128 kbps. Used under Liam Gate's ElevenLabs
  subscription, for personal use.

## What's where

| Path | What |
|---|---|
| `tools/voiceover/build-lines.mjs` | The narration script: every line, grouped by screen or event. Edit this. |
| `tools/voiceover/lines.json` | The lines manifest made from it (`id`, `text`, voice/model/settings defaults). |
| `tools/voiceover/generate.mjs` | The recorder (voice only): cache, dry run, budget, retries. |
| `resources/voiceover/<voiceId>/<id>.mp3` | The narration clips (133 for the default voice). |
| `resources/voiceover/sfx/<slot>.<ext>` | Sound-effect slots for Liam's own files (none yet). |
| `resources/voiceover/manifest.json` | One entry per voice clip: text (used for subtitles), hash, model and size. |
| `src/shared/voice/voiceover.ts` | Pure rules: settings defaults, which clips an event plays, the "sim running" check. |
| `src/renderer/src/lib/voiceover.ts` | The player: queue, ducking, subtitles and effects. |
| `src/renderer/src/lib/careerNarration.ts` | Hooks the career store and tutorial to the player (read-only subscriptions). |
| `src/renderer/src/components/VoiceoverSettings.tsx` | The Settings → **Career · Audio** card. |
| `src/renderer/src/components/Subtitles.tsx` | The subtitle strip. |

Vite bundles the audio into `out/renderer/assets`, so electron-builder ships it automatically. The narration is about
6.9 MiB (7.25 MB).

## Regenerating the voice

The key is read from the environment only. **Never commit it, print it, or put it in the app.**

```bash
node tools/voiceover/build-lines.mjs                 # after editing the script
node tools/voiceover/generate.mjs --dry-run          # what would be recorded, and its estimated credits
ELEVENLABS_API_KEY="$(cat ~/.secrets/elevenlabs_api_key)" node tools/voiceover/generate.mjs
```

- **Cache:** each clip stores a hash of text + voice + model + settings. A re-run records only new or changed lines.
  Lines removed from the script are deleted from the bundle. Files in `sfx/` are never touched.
- **Budget:** `--budget` defaults to 60,000 credits per run. `--hard-cap` defaults to 90,000 and counts what the
  account has already used this month. The script checks `/v1/user/subscription` before the run, every 25 clips, and
  after the run, and stops before going over.
- **Retries:** network errors, rate limits and 5xx responses retry with exponential backoff (up to 5 tries). A 401,
  403 or 422 stops the run.
- **Other voice:** `--voice <id>` records the whole script into `resources/voiceover/<id>/`. Then set that ID in
  Settings → Career · Audio → Voice ID. If a voice has no recordings, narration stays silent, and the generated voice
  still speaks as before.
- Other options: `--only id1,id2`, `--force`.
- The generator records **voice only**. It never generates sound effects.

First recording (11 Dec 2026): 133 lines (6,960 characters). The account used 3,521 credits in total that day,
including the effects that have since been removed and a few test clips.

## Settings (Settings → Career · Audio)

These live in Settings only, never on a career screen.

- **Narration** on/off (default on)
- **Narration volume** (default 90%), with a Test button
- **Subtitles** on/off (default on)
- **Sound effects** on/off (default on)
- **Effects volume** (default 60%), with a Test button
- **Voice ID** (default `WrjxnKxK0m1uiaH0uteU`), with a note that a different voice has to be re-recorded at build time

They're stored in `settings.voiceover`. If it's missing, the defaults in `DEFAULT_VOICEOVER` apply.

## Player rules

- **One line at a time, never overlapping.** A screen line replaces the previous screen line. An event line (a
  purchase, result, save and so on) cuts a screen line short, and queues behind another event. The queue holds at
  most 6 lines and drops duplicates.
- **Race launch:** when a session launches in Assetto Corsa (`acLaunch` set), the current line fades out (or cuts at
  once with Reduce motion on), and the queue and subtitle clear. While AC is running (`acLaunch` set, or live
  telemetry within the last 4 s), no narration or effect plays.
- **Generated voice:** while a recorded line plays, the Kokoro/Piper/system voice says nothing for that same moment.
  Its other lines wait until the recorded line ends, and its menu lines are dropped. Live corner callouts are never
  held back.
- **Dynamic values:** positions use recorded fragments: "You finished" or "You qualified", then "P1"–"P20".
  Beyond P20, only the generic follow-up line plays. Names, money and lap times are not recorded, so the generated voice
  and the on-screen text still cover them.
- **Missing audio** (no clip, a file error, or a voice that isn't recorded) is skipped silently.
- **Reduced motion:** subtitles appear and disappear without animating, and a duck cuts instead of fading.
- **Effects:** big effects don't stack within 1.5 s, and subtle ones (confirm, back, position gained or lost) play
  quieter. All effects obey the Sound effects switch and the "never while AC runs" rule, including the earlier
  synthesised sounds.

## Sound-effect slots

**Supplied by Liam (1.5.0-demo):** three effects, all 48 kHz stereo 16-bit WAVs, bundled byte-for-byte unaltered
(SHA-256 checked by `tests/voiceover-player.test.tsx`). None had more than 0.3 s of true silence at either end, so
nothing was trimmed ("Ui alert" ends in a quiet −50 dB decay tail, kept as is).

- `sfx.win.wav` — "massive sport.wav" (10 s): race win (P1), including a Clubman Cup win
- `sfx.podium.wav` — "sound of cheering.wav" (4 s): P2 or P3, including a Cup podium
- `sfx.purchase.wav` — "Ui alert.wav" (2 s): garage, car, helmet, facility, livery, attire or upgrade bought

They obey the Sound effects switch and Effects volume, never play while AC runs, and fade with everything else
when a race launches. The other slots keep their earlier fallback (synth cue) or stay silent until Liam sends a file.

Put one file per slot in `resources/voiceover/sfx/`, named after the slot id, for example `sfx.win.wav`. **Liam can
send any audio format, and we'll convert it** if needed. The app reads mp3, wav, ogg, flac, m4a, aac, webm and opus
directly. Then rebuild (`npx electron-vite build`).

| Slot id | Plays when | Until a file arrives |
|---|---|---|
| `sfx.win` | race win (P1 result) | **Liam's file:** `sfx.win.wav` ("massive sport.wav", 10 s) |
| `sfx.podium` | podium (P2 or P3 result) | **Liam's file:** `sfx.podium.wav` ("sound of cheering.wav", 4 s) |
| `sfx.trophy` | trophy or unlockable revealed; free-roam milestone | earlier trophy or unlock synth cue |
| `sfx.championship` | championship won | earlier championship synth cue |
| `sfx.sponsor` | sponsor signed; team contract | earlier sign synth cue |
| `sfx.purchase` | garage, car, helmet, facility, livery or attire bought | **Liam's file:** `sfx.purchase.wav` ("Ui alert.wav", 2 s) |
| `sfx.levelup` | licence granted; season complete | earlier unlock or trophy synth cue |
| `sfx.posgain` | race finished ahead of the grid slot; championship position gained (Hub standings jump) | silent |
| `sfx.poslose` | race finished behind the grid slot; championship position lost (Hub standings jump) | silent |
| `sfx.tryout` | try-out result | silent |
| `sfx.invite` | Clubman Cup invite (after the clubman-cup merge); storyline chapter cards that are not rival chapters (1.5.38 audit) | silent |
| `sfx.confirm` | confirm in the purchase dialog | silent |
| `sfx.back` | cancel in the purchase dialog | silent |
| `sfx.lightsout` | lights out in the race weekend intro | earlier "go" synth cue |

**New in 1.5.36** (8 slots, all silent until Liam's file arrives; each falls back as listed, missing files fail silently):

| Slot id | Plays when | Until a file arrives |
|---|---|---|
| `sfx.garage_door` | garage bought (door reveal); garage door style fitted | `sfx.purchase` for a garage purchase, otherwise silent |
| `sfx.repair` | repair paid (diagnostics, or Repair & Launch in the damaged-car warning) | silent |
| `sfx.engine_start` | car delivered to your bay; race weekend intro before AC launches | `sfx.purchase` for a car delivery, otherwise silent |
| `sfx.press_camera` | Press Room interview opened; an answer given | silent |
| `sfx.damage_warn` | damaged-car warning before a session | silent |
| `sfx.rival_alert` | rival showdown face-off (Rivals tab, once per challenge); a rival story chapter beat card | silent |
| `sfx.drill_pass` | programme drill passed on telemetry; Academy module exam passed | silent |
| `sfx.mail_in` | new email arrives in simulated time; new story email (subtle volume) | silent |

Suggested lengths: garage door 2–2.5 s, repair 1.5–2 s, engine start 2–3 s, press camera 1 s, damage warning 1 s,
rival alert 1.5 s, drill pass 1–1.5 s, mail in under 1 s. No in-race callouts: none of these play while AC is running.

The five red-light beeps and the upgrade-install sound in the intro are the earlier synthesised cues, unchanged. They
never had a slot.

## Coverage

**App screens** (side menu): Dashboard, Driver profile, Live, Sessions, Analysis, Coach, Programme, Tracks, Track
breakdown, Tips, Garage & setup, Goals, Legends, Career, Challenges, Mechanics, Settings. There are also fixed
phrase-bank lines: profile welcome and done, greetings, weekly target met, quiz right and wrong, debrief open and close.

**Career screens:** the entry screen (Welcome back), the start screen (buy your first garage), the sponsor try-out
gate, and every career tab: Hub, Dealership, Garage, Driver & kit (racewear/attire shop), Helmets, Licence centre,
Calendar & logistics, Race weekend (pre-race when a round is entered), Rivals, Trophies & unlocks, Sponsors & teams,
Ledger, Saves, Try-out & benchmark, About & credits. All 12 guided-tutorial steps are covered too.

**Career events:**

| Event | Narration | Effect slot |
|---|---|---|
| Garage, car, helmet, facility, livery, attire, upgrade bought | yes | `sfx.purchase` |
| Car sold | yes | |
| Licence granted | yes | `sfx.levelup` |
| Rookie loan, sponsor bailout | yes | |
| Sponsor signed (Gridlock Insurance, Brakeline Pads, Kerbside Coffee, Dust Devil Tyres), team contract | yes | `sfx.sponsor` |
| Try-out result (elite, strong, developing, rookie, re-assessment), failed attempt | yes | `sfx.tryout` |
| Benchmark recorded or not recorded, graphics applied or reverted | yes | |
| Season start, round entered, practice done, qualifying forfeited | yes | |
| Qualified P*n* | fragments | |
| Race result P*n*: win, podium, points, outside the points | fragments + line | `sfx.win`, `sfx.podium`, or `sfx.posgain` / `sfx.poslose` (vs the grid slot) |
| Season end, champion, championship podium | yes | `sfx.levelup`, `sfx.championship` |
| Unlock or trophy reveal | yes | `sfx.trophy` |
| Rival challenge, AC closed mid-session | yes | |
| Saved, loaded, deleted, restored | yes | |
| Purchase confirm and cancel | | `sfx.confirm`, `sfx.back` |
| Race weekend intro lights out (in app, before launch) | | `sfx.lightsout` |

**Recorded, but hooked up only after the feature branches merge** (no code for these on `master` yet):

- `career.tab.cup`, `career.tab.freeroam` and `career.tab.trophyroom`: play automatically once those tabs exist.
- **Clubman Cup invite** (`cup.invite` + slot `sfx.invite`): call `announceCupInvite()` from
  `lib/careerNarration.ts` when the invite card first shows (clubman-cup branch, `components/career/cup.tsx`).
- **Free-roam milestone** (`freeroam.milestone`): call `announceFreeRoamMilestone()` when a mileage trophy is
  earned (free-roam branch).
- Trophy Room awards: the unlock and trophy reveal narration (`trophy.award`) already covers trophies earned through
  the unlock queue.

## 1.5.37: Liam's SFX pack

Every slot now holds one of Liam's files (supplied by Liam Gate, made with ElevenLabs). All sound effects are credited to Liam.

| Slot | File | Source folder on Liam's laptop |
|---|---|---|
| sfx.win | sfx.win.wav | earlier file, unchanged |
| sfx.podium | sfx.podium.wav | earlier file, unchanged |
| sfx.purchase | sfx.purchase.wav | earlier file, unchanged |
| sfx.trophy | sfx.trophy.mp3 | Trophy |
| sfx.championship | sfx.championship.mp3 | championship ("A powerful but elegant" brass) |
| sfx.sponsor | sfx.sponsor.mp3 | Sponsor |
| sfx.levelup | sfx.levelup.mp3 | Level Up |
| sfx.posgain | sfx.posgain.mp3 | Position Gain |
| sfx.poslose | sfx.poslose.mp3 | Position Lost (+18 dB gain, was very quiet) |
| sfx.tryout | sfx.tryout.mp3 | Tryout |
| sfx.invite | sfx.invite.mp3 | Invite |
| sfx.confirm | sfx.confirm.mp3 | Confirm Chime |
| sfx.back | sfx.back.mp3 | Back-exit chime (+16 dB gain, was very quiet) |
| sfx.lightsout | sfx.lightsout.mp3 | Lights Out |
| sfx.garage_door | sfx.garage_door.mp3 | Garage Door (+13 dB gain) |
| sfx.repair | sfx.repair.mp3 | Pit Repair (take #2) |
| sfx.engine_start | sfx.engine_start.mp3 | Engine (+12 dB gain) |
| sfx.press_camera | sfx.press_camera.mp3 | Camera Press confrence (take #4, 1.5 s) |
| sfx.damage_warn | sfx.damage_warn.mp3 | Damage Warning |
| sfx.rival_alert | sfx.rival_alert.mp3 | Rival |
| sfx.drill_pass | sfx.drill_pass.mp3 | Drill Pass |
| sfx.mail_in | sfx.mail_in.mp3 | Mail in |

Licence ceremony: resources/licences/sfx/reveal.mp3 (Reveal), firework.mp3 (Fireworks, take #3) and celebrate.mp3
(Cheers, studio applause, -2 dB to keep true peak below 0 dB). They play on a licence celebration: reveal, firework at
0.9 s, celebrate at 1.6 s, through playLicenceCeremony() in src/renderer/src/lib/voiceover.ts. The files are bundled
by Vite, so they work in the packaged app (the old apex-sfx:// URL was never served).


## Ambient paddock bed (Phase 2)

| Slot id | Plays when | Until a file arrives |
|---|---|---|
| `sfx.paddock_ambient` | loops quietly under menus and career screens once the start-up intro has finished | silent (no error) |

- File: `resources/voiceover/sfx/sfx.paddock_ambient.<ext>` (any supported format; 30–120 s, loop-clean).
- Settings → Career → Audio: **Paddock ambience** toggle (default on) and **Ambience volume** slider (default 25%), saved as `settings.paddockAmbient`.
- Pauses while Assetto Corsa runs (live telemetry or a career launch) and during the start-up splash/intro; resumes afterwards.
- Exactly one looping player for the whole app (`src/renderer/src/lib/paddockAmbient.ts`); it is never stacked and is released when the race tray stops audio or the app unmounts.
- No in-race audio of any kind (Crew Chief handles race calls). Sound credited to Liam.
