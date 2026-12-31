/** Keep window chrome clear of the Windows caption buttons (minimise, maximise, close).
 *  Electron draws those in a titleBarOverlay of height 40. The overlay API reports the
 *  draggable title-bar rectangle; the caption buttons sit to its right. */
const FALLBACK_HEIGHT = 40
const FALLBACK_RIGHT = 138

type Overlay = {
  visible: boolean
  getTitlebarAreaRect: () => DOMRect
  addEventListener: (type: 'geometrychange', listener: () => void) => void
}

function overlay(): Overlay | null {
  const nav = navigator as Navigator & { windowControlsOverlay?: Overlay }
  return nav.windowControlsOverlay ?? null
}

function apply(): void {
  const root = document.documentElement
  const wco = overlay()
  const rect = wco?.visible ? wco.getTitlebarAreaRect() : null
  if (rect && rect.height > 0) {
    const right = Math.max(0, Math.round(window.innerWidth - rect.x - rect.width))
    root.dataset.captionOverlay = 'win'
    root.style.setProperty('--caption-safe-top', `${Math.round(rect.height)}px`)
    root.style.setProperty('--caption-safe-right', `${right || FALLBACK_RIGHT}px`)
    return
  }
  const windows = /Windows/i.test(navigator.userAgent) || navigator.platform.startsWith('Win')
  if (windows) {
    root.dataset.captionOverlay = 'win'
    root.style.setProperty('--caption-safe-top', `${FALLBACK_HEIGHT}px`)
    root.style.setProperty('--caption-safe-right', `${FALLBACK_RIGHT}px`)
    return
  }
  delete root.dataset.captionOverlay
  root.style.setProperty('--caption-safe-top', '0px')
  root.style.setProperty('--caption-safe-right', '0px')
}

export function installCaptionSafeArea(): void {
  apply()
  window.addEventListener('resize', apply)
  overlay()?.addEventListener('geometrychange', apply)
}
