export const DISPLAY_MODES = ['windowed', 'borderless', 'fullscreen'] as const
export type DisplayMode = (typeof DISPLAY_MODES)[number]
/** Missing / invalid = the app's long-standing behaviour: borderless windowed fullscreen filling the display. */
export const DEFAULT_DISPLAY_MODE: DisplayMode = 'borderless'
export const DISPLAY_MODE_LABEL: Record<DisplayMode, string> = {
  windowed: 'Windowed',
  borderless: 'Windowed Borderless',
  fullscreen: 'Fullscreen'
}
export function isDisplayMode(v: unknown): v is DisplayMode {
  return typeof v === 'string' && (DISPLAY_MODES as readonly string[]).includes(v)
}
export function normaliseDisplayMode(v: unknown): DisplayMode {
  return isDisplayMode(v) ? v : DEFAULT_DISPLAY_MODE
}
export interface WindowedBounds { x: number; y: number; width: number; height: number }
/** A saved normal (windowed) window rectangle, or null when missing / malformed. */
export function normaliseWindowedBounds(v: unknown): WindowedBounds | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Record<string, unknown>
  const n = (k: string) => typeof r[k] === 'number' && Number.isFinite(r[k]) ? Math.round(r[k] as number) : null
  const x = n('x')
  const y = n('y')
  const width = n('width')
  const height = n('height')
  if (x == null || y == null || width == null || height == null || width < 200 || height < 150) return null
  return { x, y, width, height }
}
