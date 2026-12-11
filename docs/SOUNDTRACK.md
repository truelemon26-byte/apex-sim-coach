# Soundtrack (1.5.0-demo)

**Music: Dj Ap3Xxx** — supplied by Liam Gate, for personal use. Three tracks play in menus and career screens:

| Track | Album | Style | Length | File |
|---|---|---|---|---|
| Circle in the Smoke | Concrete Rituals | UK Drill-Garage Fusion | 2:48 | `resources/soundtrack/circle-in-the-smoke.mp3` |
| Midnight Velocity | Tarmac Theory | Modern Trap | 2:43 | `resources/soundtrack/midnight-velocity.mp3` |
| Midnight Tarmac Chase | London Night Velocity | Drum and Bass | 2:40 | `resources/soundtrack/midnight-tarmac-chase.mp3` |

The MP3s are bundled **unaltered** (SHA-256 checked in `tests/soundtrack.test.tsx`).

## Artwork

Each track came with a 1024² animated artwork MP4 (30 fps, with audio and subtitles). The animation is an exact 8.0 s
loop, so the first 8 s were cut to a **240 × 240 VP9 WebM, video only** (audio, subtitles and metadata stripped,
CRF 30), 28–40 KB each, plus a 256 × 256 WebP still (frame at 2 s) for reduced motion:
`resources/soundtrack/art/<id>.webm` and `<id>.webp`. Rebuild with:

```bash
ffmpeg -ss 0 -t 8 -i <id>-artwork.mp4 -map 0:v:0 -an -sn -dn -map_metadata -1 -vf scale=240:240:flags=lanczos \
  -c:v libvpx-vp9 -b:v 0 -crf 30 -row-mt 1 -pix_fmt yuv420p art/<id>.webm
ffmpeg -ss 2 -i <id>-artwork.mp4 -frames:v 1 -vf scale=256:256:flags=lanczos -c:v libwebp -quality 85 art/<id>.webp
```

Added size: about 11.4 MiB (11.95 MB) in total, almost all of it the three MP3s.

## Player (`src/renderer/src/lib/soundtrack.ts`, rules in `src/shared/soundtrack.ts`)

- Shuffle (default; a new random order each pass, never the same track twice in a row) or rotate in order.
- **Ducks** to 25% of the music volume while recorded narration or the generated voice is speaking.
- **Fades out and stops** as soon as a session launches in Assetto Corsa (career round, stage, try-out, benchmark,
  Clubman Cup, Free Roam, rival, hot lap) or live telemetry arrives; **never plays during a race**. It comes back
  after the race. In tray mode the race-tray audio-stop hook silences it before the window is destroyed, and the
  reopened window starts the soundtrack again.
- Not started in screenshot/harness runs.

## Now playing widget (`src/renderer/src/components/NowPlaying.tsx`)

Bottom-left of the content area (clear of the sidebar, the centred subtitle strip and the bottom-right toasts; it lifts
above a subtitle while one is showing). Broadcast lower-third: accent bar, "NOW PLAYING", the title in italic capitals
and "Dj Ap3Xxx", with the looping artwork. It slides in when a track starts, collapses to a compact artwork chip after
6 s (hover or focus opens it again), and has a small Skip button. **Reduced motion:** no slide, and the still poster
instead of the looping clip.

## Settings (Settings → Career · Audio)

Soundtrack on/off (default on) · Music volume (default 35%) · Shuffle (default on) · Skip track. Stored in
`settings.soundtrack`; missing values use `DEFAULT_SOUNDTRACK`.
