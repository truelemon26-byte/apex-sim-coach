# Voice-over and sound effects (v1.5.2)

Apex Sim Coach ships **pre-recorded** narration and sound effects. They were recorded **once, at build time**, with
ElevenLabs, and the MP3s are bundled inside the app. Playing them never contacts ElevenLabs and never spends credits.
The app has no ElevenLabs key and no ElevenLabs code.

## Credits

- **Voice:** generated with [ElevenLabs](https://elevenlabs.io) text-to-speech (voice ID `WrjxnKxK0m1uiaH0uteU`,
  "George", British English), model `eleven_multilingual_v2`, MP3 44.1 kHz / 128 kbps. Used under Liam Gate's ElevenLabs
  subscription, for personal use.
- **Sound effects:** generated with the [ElevenLabs](https://elevenlabs.io) sound-effects API (`eleven_text_to_sound_v2`)
  from our own prompts. They're styled after the sport category of the ElevenLabs sound library, but none of them were
  copied from it.

## What's where

| Path | What |
|---|---|
| `tools/voiceover/build-lines.mjs` | The script: every narration line and effect prompt, grouped by screen or event. Edit this. |
| `tools/voiceover/lines.json` | The lines manifest made from it (`id`, `text`, voice/model/settings defaults, effect durations). |
| `tools/voiceover/generate.mjs` | The recorder: cache, dry run, budget, retries. |
| `resources/voiceover/<voiceId>/<id>.mp3` | The narration clips (133 for the default voice). |
| `resources/voiceover/sfx/<id>.mp3` | The sound effects (14). |
| `resources/voiceover/manifest.json` | One entry per clip: text (used for subtitles), hash, model and size. |
| `src/shared/voice/voiceover.ts` | Pure rules: settings defaults, which clips an event plays, the "sim running" check. |
| `src/renderer/src/lib/voiceover.ts` | The player: queue, ducking, subtitles and effects. |
| `src/renderer/src/lib/careerNarration.ts` | Hooks the career store and tutorial to the player (read-only subscriptions). |
| `src/renderer/src/components/VoiceoverSettings.tsx` | The Settings → **Career · Audio** card. |
| `src/renderer/src/components/Subtitles.tsx` | The subtitle strip. |

Vite bundles the MP3s into `out/renderer/assets`, so electron-builder ships them automatically. The bundle is about
7.4 MiB (7.8 MB).

## Regenerating

The key is read from the environment only. **Never commit it, print it, or put it in the app.**

```bash
node tools/voiceover/build-lines.mjs                 # after editing the script
node tools/voiceover/generate.mjs --dry-run          # what would be recorded, and its estimated credits
ELEVENLABS_API_KEY="$(cat ~/.secrets/elevenlabs_api_key)" node tools/voiceover/generate.mjs
```

- **Cache:** each clip stores a hash of text + voice + model + settings (for effects, prompt + duration + influence).
  A re-run records only new or changed lines. Lines removed from the script are deleted from the bundle.
- **Budget:** `--budget` defaults to 60,000 credits per run. `--hard-cap` defaults to 90,000 and counts what the
  account has already used this month. The script checks `/v1/user/subscription` before the run, every 25 clips, and
  after the run, and stops before going over. Effects are estimated at 40 credits per second.
- **Retries:** network errors, rate limits and 5xx responses retry with exponential backoff (up to 5 tries). A 401,
  403 or 422 stops the run.
- **Other voice:** `--voice <id>` records the whole script into `resources/voiceover/<id>/`. Then set that ID in
  Settings → Career · Audio → Voice ID. If a voice has no recordings, narration stays silent, and the generated voice
  still speaks as before.
- Other options: `--only id1,id2`, `--tts-only`, `--sfx-only`, `--force`.

First recording (11 Dec 2026): 133 lines (6,960 characters) and 14 effects, 147 files in total. The account used
3,521 credits, which includes a few test and re-recorded clips. 127,479 credits were left of 131,000.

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
  telemetry within the last 4 s), no narration or effect plays. The synthesised cues are silenced too.
- **Generated voice:** while a recorded line plays, the Kokoro/Piper/system voice says nothing for that same moment.
  Its other lines wait until the recorded line ends, and its menu lines are dropped. Live corner callouts are never
  held back.
- **Dynamic values:** positions use recorded fragments: "You finished" or "You qualified", then "P1"–"P20".
  Beyond P20, only the generic follow-up line plays. Names, money and lap times are not recorded, so the generated voice
  and the on-screen text still cover them.
- **Missing audio** (no clip, a file error, or a voice that isn't recorded) is skipped silently.
- **Reduced motion:** subtitles appear and disappear without animating, and a duck cuts instead of fading.
- **Effects:** big effects don't stack within 1.5 s. Subtle ones (confirm, back, position gained or lost) play quieter.
  Each recorded effect replaces the matching synthesised cue in `lib/sfx.ts`. If the file is missing, the old synth
  cue plays.

## Coverage

**App screens** (side menu): Dashboard, Driver profile, Live, Sessions, Analysis, Coach, Programme, Tracks, Track
breakdown, Tips, Garage & setup, Goals, Legends, Career, Challenges, Mechanics, Settings. There are also fixed
phrase-bank lines: profile welcome and done, greetings, weekly target met, quiz right and wrong, debrief open and close.

**Career screens:** the entry screen (Welcome back), the start screen (buy your first garage), the sponsor try-out
gate, and every career tab: Hub, Dealership, Garage, Driver & kit (racewear/attire shop), Helmets, Licence centre,
Calendar & logistics, Race weekend (pre-race when a round is entered), Rivals, Trophies & unlocks, Sponsors & teams,
Ledger, Saves, Try-out & benchmark, About & credits. All 12 guided-tutorial steps are covered too.

**Career events:**

| Event | Narration | Effect |
|---|---|---|
| Garage, car, helmet, facility, livery, attire, upgrade bought | yes | cash register |
| Car sold | yes | |
| Licence granted | yes | level/tier up |
| Rookie loan, sponsor bailout | yes | |
| Sponsor signed (Gridlock Insurance, Brakeline Pads, Kerbside Coffee, Dust Devil Tyres), team contract | yes | sponsor signed |
| Try-out result (elite, strong, developing, rookie, re-assessment), failed attempt | yes | try-out result |
| Benchmark recorded or not recorded, graphics applied or reverted | yes | |
| Season start, round entered, practice done, qualifying forfeited | yes | |
| Qualified P*n* | fragments | |
| Race result P*n*: win, podium, points, outside the points | fragments + line | win fanfare, podium, or position gained/lost (vs the grid slot) |
| Season end, champion, championship podium | yes | level up, championship |
| Unlock or trophy reveal | yes | trophy unlocked |
| Rival challenge, AC closed mid-session | yes | |
| Saved, loaded, deleted, restored | yes | |
| Purchase confirm and cancel | | subtle UI confirm and back |
| Race weekend intro lights out (in app, before launch) | | lights-out sting |

**Recorded, but hooked up only after the feature branches merge** (no code for these on `master` yet):

- `career.tab.cup` and `career.tab.freeroam`: play automatically once those tabs exist.
- `career.tab.trophyroom`: plays automatically once the Trophy Room tab exists.
- **Clubman Cup invite** (`cup.invite` + `sfx.invite`): call `announceCupInvite()` from
  `lib/careerNarration.ts` when the invite card first shows (clubman-cup branch, `components/career/cup.tsx`).
- **Free-roam milestone** (`freeroam.milestone`): call `announceFreeRoamMilestone()` when a mileage trophy is
  earned (free-roam branch).
- Trophy Room awards: the unlock and trophy reveal narration (`trophy.award`) already covers trophies earned through
  the unlock queue.

## Effects list

| ID | Length | Used for |
|---|---|---|
| `sfx.win` | 4.5 s | race win: victory fanfare and crowd |
| `sfx.podium` | 3.5 s | podium |
| `sfx.trophy` | 2.5 s | trophy or unlockable revealed |
| `sfx.championship` | 5 s | championship won |
| `sfx.sponsor` | 2.5 s | sponsor or team signed |
| `sfx.purchase` | 1.5 s | purchase (cash register) |
| `sfx.levelup` | 2 s | licence / tier up, season complete |
| `sfx.posgain` / `sfx.poslose` | 1 s | finished ahead of / behind the grid slot (subtle) |
| `sfx.tryout` | 3 s | try-out result |
| `sfx.invite` | 2.5 s | Clubman Cup invite |
| `sfx.confirm` / `sfx.back` | 0.6 s | confirm / cancel in the purchase dialog (subtle) |
| `sfx.lightsout` | 3 s | lights out in the race weekend intro |
