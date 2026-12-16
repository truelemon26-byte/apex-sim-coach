// Camera presets for the Trophy Room's per-trophy viewer. Same orbit idea as the helmet viewer
// (helmet3d.ts): three-quarter, side and rear, eased moves, reduced motion snaps. A trophy is
// centred on the origin (about 1.15 m tall) so it sits in the middle of the frame.
import { lerpOrbit, toOrbit, type Orbit } from './helmet3d'

export const TROPHY_VIEWS = ['hero', 'side', 'rear'] as const
export type TrophyView = (typeof TROPHY_VIEWS)[number]
export const TROPHY_VIEW_LABEL: Record<TrophyView, string> = {
  hero: 'Three-quarter',
  side: 'Side',
  rear: 'Rear'
}

/** Orbit limits for one trophy centred on the origin. */
export const TROPHY_ORBIT = {
  minDistance: 1.35,
  maxDistance: 4.4,
  minPolar: Math.PI * 0.18,
  maxPolar: Math.PI * 0.72,
  damping: 0.08,
  autoRotateSpeed: 1.15,
  fov: 30
} as const

const PRESET: Record<TrophyView, { azimuth: number; elevation: number; distance: number }> = {
  hero: { azimuth: -38, elevation: 12, distance: 2.55 },
  side: { azimuth: -90, elevation: 6, distance: 2.45 },
  rear: { azimuth: -155, elevation: 14, distance: 2.6 }
}

/** Camera position (glTF, Y up) for a preset, trophy centred at the origin. */
export function trophyPresetPosition(view: TrophyView): [number, number, number] {
  const p = PRESET[view]
  const a = (-p.azimuth * Math.PI) / 180
  const e = (p.elevation * Math.PI) / 180
  return [p.distance * Math.cos(e) * Math.sin(a), p.distance * Math.sin(e), p.distance * Math.cos(e) * Math.cos(a)]
}

export const trophyPresetOrbit = (view: TrophyView): Orbit => toOrbit(trophyPresetPosition(view))

export function clampTrophyOrbit(o: Orbit): Orbit {
  return {
    theta: o.theta,
    phi: Math.max(TROPHY_ORBIT.minPolar, Math.min(TROPHY_ORBIT.maxPolar, o.phi)),
    radius: Math.max(TROPHY_ORBIT.minDistance, Math.min(TROPHY_ORBIT.maxDistance, o.radius))
  }
}

export { lerpOrbit }
