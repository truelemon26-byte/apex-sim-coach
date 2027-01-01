// @ts-nocheck
import { normaliseWindowedBounds } from '../shared/displayMode'
import { fitBounds } from '../shared/trayMode'
export var same = (a, b, tol = 2) => Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol && Math.abs(a.width - b.width) <= tol && Math.abs(a.height - b.height) <= tol;
/** True when the rectangle covers a whole display (or its work area): not a "normal" windowed size. */
export function fillsDisplay(b, displays) {
  return displays.some(d => same(b, d.bounds) || same(b, d.workArea));
}
/** The normal bounds to remember while the window is in Windowed mode (null if fullscreen / filled / minimised). */
export function captureWindowedBounds(w, screen) {
  if (w.isDestroyed() || w.isFullScreen() || w.isMinimized()) return null;
  const b = normaliseWindowedBounds(w.isMaximized() ? w.getNormalBounds() : w.getBounds());
  if (!b || fillsDisplay(b, screen.getAllDisplays())) return null;
  return b;
}
/** Default Windowed size when nothing was saved: 1560×960 (or the work area if smaller), centred on the primary display. */
export function defaultWindowedBounds(screen) {
  const wa = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1560, wa.width);
  const height = Math.min(960, wa.height);
  return {
    x: wa.x + Math.round((wa.width - width) / 2),
    y: wa.y + Math.round((wa.height - height) / 2),
    width,
    height
  };
}
/** Saved bounds fitted onto a connected display, else the default. */
export function windowedTarget(saved, screen) {
  const s = normaliseWindowedBounds(saved);
  const fit = s ? fitBounds(s, screen.getAllDisplays().map(d => d.workArea)) : null;
  if (fit && !fillsDisplay(fit, screen.getAllDisplays())) return fit;
  return defaultWindowedBounds(screen);
}
/**
* Apply a display mode to the main window.
* - windowed:   normal resizable window with the app's title bar overlay controls, restored to the saved normal bounds.
* - borderless: not OS fullscreen; fills the current display's full bounds (taskbar covered), fixed size, kept on top.
* - fullscreen: OS fullscreen (win.setFullScreen(true)).
* Returns the windowed bounds that should be remembered (unchanged unless leaving Windowed).
*/
export function applyDisplayMode(w, mode, screen, o = {}) {
  let saved = normaliseWindowedBounds(o.savedBounds);
  if (w.isDestroyed()) return {
    windowedBounds: saved
  };
  if (o.previousMode === "windowed" && mode !== "windowed") saved = captureWindowedBounds(w, screen) ?? saved;
  if (w.isMinimized()) w.restore();
  if (mode === "fullscreen") {
    w.setResizable(true);
    w.setMaximizable(true);
    if (!w.isFullScreen()) w.setFullScreen(true);
    return {
      windowedBounds: saved
    };
  }
  const wasFullScreen = w.isFullScreen();
  if (wasFullScreen) w.setFullScreen(false);
  if (mode === "borderless") {
    if (w.isMaximized()) w.unmaximize();
    w.setResizable(true);
    w.setMaximizable(false);
    w.setBounds(screen.getDisplayMatching(w.getBounds()).bounds);
    w.setResizable(false);
    w.setAlwaysOnTop(true, "screen-saver");
    w.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true
    });
    return {
      windowedBounds: saved
    };
  }
  const leavingFilled = o.previousMode === "borderless" || o.previousMode === "fullscreen" || wasFullScreen || o.previousMode == null;
  w.setResizable(true);
  w.setMaximizable(true);
  w.setAlwaysOnTop(false);
  w.setVisibleOnAllWorkspaces(false);
  if (w.isMaximized()) w.unmaximize();
  const current = w.getBounds();
  if (!(!leavingFilled && !fillsDisplay(current, screen.getAllDisplays()))) w.setBounds(windowedTarget(saved, screen));
  return {
    windowedBounds: saved
  };
}
