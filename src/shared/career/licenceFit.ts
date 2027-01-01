// Pure bounding-box framing math for 3D licence card models (GLB).
// Keeps every portrait/landscape licence model centred, unclipped at every Y-rotation angle,
// and filling a consistent share of the viewport across all container aspect ratios.

export interface Vec3Like {
  x: number
  y: number
  z: number
}

export interface LicenceFitInput {
  /** Model bounding-box size (box.getSize). */
  size: Vec3Like
  /** Model bounding-box centre (box.getCenter). */
  centre: Vec3Like
  /** Viewport aspect ratio (width / height). */
  aspect: number
  /** Perspective camera vertical FOV in degrees (default 32). */
  fovDeg?: number
  /** Target fraction of the limiting viewport axis occupied by the rotating model (default 0.78). */
  fill?: number
}

export interface LicenceFitResult {
  /** Uniform scale applied to the loaded model inside a pivot group. */
  scale: number
  /** Position offset applied to the loaded model inside the pivot so its bbox centre sits at (0,0,0). */
  offset: Vec3Like
  /** Camera Z distance along +Z looking at (0, 0, 0). */
  cameraZ: number
  /** Half-height of the scaled model along Y. */
  scaledHalfHeight: number
  /** Worst-case horizontal radius of the scaled model in XZ when spinning around Y. */
  scaledRotateRadius: number
}

export function fitLicenceModel(input: LicenceFitInput): LicenceFitResult {
  const { size, centre } = input
  const aspect = Math.max(0.25, Number.isFinite(input.aspect) && input.aspect > 0 ? input.aspect : 420 / 320)
  const fovDeg = Math.min(90, Math.max(10, input.fovDeg ?? 32))
  const fill = Math.min(0.95, Math.max(0.3, input.fill ?? 0.78))

  const sx = Math.max(0, size.x)
  const sy = Math.max(0, size.y)
  const sz = Math.max(0, size.z)
  const maxDim = Math.max(sx, sy, sz, 1e-6)
  const scale = 1 / maxDim

  const offset: Vec3Like = {
    x: -centre.x * scale,
    y: -centre.y * scale,
    z: -centre.z * scale
  }

  const scaledHalfHeight = (sy * scale) / 2
  const scaledRotateRadius = (Math.hypot(sx, sz) * scale) / 2

  const tanHalfV = Math.tan((fovDeg * Math.PI) / 360)
  const tanHalfH = tanHalfV * aspect

  // Frame against the front-most plane (z = +scaledRotateRadius) so corners never clip while spinning.
  const distV = scaledHalfHeight / (fill * tanHalfV) + scaledRotateRadius
  const distH = scaledRotateRadius / (fill * tanHalfH) + scaledRotateRadius
  const cameraZ = Math.max(distV, distH, scaledRotateRadius + 0.5)

  return { scale, offset, cameraZ, scaledHalfHeight, scaledRotateRadius }
}
