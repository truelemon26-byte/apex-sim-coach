// v1.4.7 3D helmet viewer: pure logic (manifest, camera presets, orbit limits, fallback choice, tweening). No three.js import here,
// so it's unit-tested without WebGL. Coordinates are glTF (Y up); the helmet faces -Z. Preset angles reproduce the Blender stills
// (hero / side / rear): the Blender helmet was rotated by `az` about Z with a fixed camera, i.e. the camera orbits by -az.
import { HELMET_LIVERIES, type HelmetView } from './catalog'

export interface HelmetModelEntry { id: string; key: string; file: string }
/** One compact GLB per livery (meshopt-compressed geometry + webp textures), bundled with the app. */
export const HELMET_MODELS: HelmetModelEntry[] = HELMET_LIVERIES.map((h) => ({ id: h.id, key: h.key, file: `helmet_${h.key}.glb` }))
export const modelFor = (id: string) => HELMET_MODELS.find((m) => m.id === id)

/** Blender still settings: azimuth (deg, as in scene.py VIEWDEF), elevation (deg) and camera distance. */
export const CAMERA_PRESETS: Record<HelmetView, { azimuth: number; elevation: number; distance: number; label: string }> = {
  hero: { azimuth: -38, elevation: 12, distance: 11, label: 'Three-quarter' },
  side: { azimuth: -90, elevation: 4, distance: 10.8, label: 'Side' },
  rear: { azimuth: -150, elevation: 14, distance: 11, label: 'Rear' }
}
export const CAMERA_FOV = 18
export const ORBIT_LIMITS = { minDistance: 7.5, maxDistance: 16, minPolar: Math.PI * 0.12, maxPolar: Math.PI * 0.62, damping: 0.08, autoRotateSpeed: 1.1 } as const
export type Vec3 = [number, number, number]

/** Camera position (glTF axes, helmet at the origin) for a preset. */
export function presetPosition(view: HelmetView): Vec3 {
  const p = CAMERA_PRESETS[view]
  const a = (-p.azimuth * Math.PI) / 180, e = (p.elevation * Math.PI) / 180
  // Blender camera orbit (−az about +Z, start +Y) → glTF: (x, z, −y)
  return [-p.distance * Math.cos(e) * Math.sin(a), p.distance * Math.sin(e), -p.distance * Math.cos(e) * Math.cos(a)]
}
export interface Orbit { theta: number; phi: number; radius: number }
export function toOrbit([x, y, z]: Vec3): Orbit { const radius = Math.hypot(x, y, z); return { theta: Math.atan2(x, z), phi: Math.acos(Math.max(-1, Math.min(1, y / radius))), radius } }
export function fromOrbit(o: Orbit): Vec3 { const s = Math.sin(o.phi) * o.radius; return [s * Math.sin(o.theta), Math.cos(o.phi) * o.radius, s * Math.cos(o.theta)] }
export const presetOrbit = (view: HelmetView): Orbit => toOrbit(presetPosition(view))

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export function clampOrbit(o: Orbit): Orbit { return { theta: o.theta, phi: clamp(o.phi, ORBIT_LIMITS.minPolar, ORBIT_LIMITS.maxPolar), radius: clamp(o.radius, ORBIT_LIMITS.minDistance, ORBIT_LIMITS.maxDistance) } }
export const easeInOut = (t: number) => { const x = clamp(t, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 }
/** Orbit between two poses along the shortest azimuth, eased. t≥1 gives exactly `to`. */
export function lerpOrbit(from: Orbit, to: Orbit, t: number): Orbit {
  const k = easeInOut(t)
  let d = to.theta - from.theta
  d = ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
  return { theta: from.theta + d * k, phi: from.phi + (to.phi - from.phi) * k, radius: from.radius + (to.radius - from.radius) * k }
}
export const TWEEN_MS = 520

export type ViewerMode = 'still' | 'loading' | '3d'
/** What the shop shows: the still render always, until a model has loaded and WebGL works; any failure falls back to the stills. */
export function viewerMode(s: { webgl: boolean; modelKnown: boolean; failed: boolean; ready: boolean }): ViewerMode {
  if (!s.webgl || !s.modelKnown || s.failed) return 'still'
  return s.ready ? '3d' : 'loading'
}
/** Exposure: locked helmets are only slightly dimmed (the lock badge does the rest), never muddy. */
export const exposureFor = (locked: boolean) => (locked ? 0.82 : 1)
/** Reduced motion: no auto-rotate, no animated camera moves, no fade. */
export const motionFor = (reduce: boolean) => ({ autoRotate: !reduce, tweenMs: reduce ? 0 : TWEEN_MS, fadeMs: reduce ? 0 : 280 })
export const WEBGL_FALLBACK_NOTE = '3D view unavailable on this PC, showing the rendered stills instead.'
