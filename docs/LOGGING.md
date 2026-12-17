# Logging

Logs live in `<userData>/apex-data/logs/` (Windows: `%APPDATA%/apex-sim-coach/apex-data/logs/`).
Files older than 14 days are deleted on startup.

| File | What it records |
|---|---|
| `app-YYYY-MM-DD.log` | Startup, settings, renderer info |
| `crash-YYYY-MM-DD.log` | Uncaught exceptions, unhandled rejections, renderer/child process gone, React error-boundary crashes |
| `telemetry-YYYY-MM-DD.log` | Status changes (live / pause / ended), a 5-second sample (sim, source, Hz, lap, speed, time left, pit), idle flush |
| `perf-YYYY-MM-DD.log` | Telemetry frame rate and UI FPS (sampled every 10 s) |

A crash entry includes the message and stack. A telemetry sample is enough to see whether frames reached the coach and whether status left live at session end.

To open the folder from a terminal:

```
%APPDATA%\apex-sim-coach\apex-data\logs
```
