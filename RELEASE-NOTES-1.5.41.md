# Apex Career Sim 1.5.41

## Full-screen startup intro

- On a cold start, the intro video now plays **full-screen** across the primary display, covering the taskbar.
- The splash window is frameless, black and always on top. It uses the same borderless windowed-fullscreen method as the dashboard (it fills the display's full bounds rather than switching into OS fullscreen), so the handover from the intro to the dashboard is seamless, with no flash and no taskbar pop.
- The video fills the whole viewport (`100vw` × `100vh`) on black. It is fitted with `contain`: a standard 16:9 screen is filled edge to edge, and on 21:9 or 32:9 ultrawide screens the whole logo stays visible with black bars at the sides.
- The reduced-motion still card is full-screen too, with the wordmark scaled up for the larger canvas.
- Unchanged: the bottom status line and "Press Esc or click to skip" hint, Esc/Space/Enter/click to skip, the startup timeout guards, the **Settings → General → Play startup intro video** toggle, and no intro replay when reopening from the tray.
