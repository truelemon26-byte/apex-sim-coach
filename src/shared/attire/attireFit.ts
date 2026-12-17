// Phase 2 (B5): attire GLB audit data and fit rules. The 17 attire models (10 suits, 4 glove sets, 3 boot sets) ship at
// FULL detail (Meshy source topology, meshopt-compressed + quantised, which is lossless for shape at this precision):
// NEVER decimate them. The baseline below is the measured source geometry; tests fail if a file ever drops below it.
// Every model shares the driver skeleton frame (Armature scale 0.01, rotated 90° on X), so all slots line up with the
// body without per-file offsets; the only per-slot adjustment is a small outward scale on the low-poly boots / gloves.
export type AttireSlot = 'suit' | 'boots' | 'gloves'
export type Vec3 = [number, number, number]

/** Outward scale per slot (hides ankle / wrist gaps on the low-poly source meshes; the suit is never stretched). */
export const ATTIRE_SLOT_SCALE: Readonly<Record<AttireSlot, number>> = { suit: 1, boots: 1.04, gloves: 1.03 }
export const slotScale = (slot: string) => ATTIRE_SLOT_SCALE[slot as AttireSlot] ?? 1

export interface AttireBaseline { vertices: number; triangles: number; size: Vec3; min: Vec3; max: Vec3 }
/** Measured from the shipped files in bind pose, metres (three.js Box3 over the skinned mesh). */
export const ATTIRE_BASELINE: Readonly<Record<AttireSlot, AttireBaseline>> = {
  suit: { vertices: 29806, triangles: 53424, size: [1.418, 1.48, 0.286], min: [-0.709, 0.075, -0.17], max: [0.709, 1.555, 0.116] },
  gloves: { vertices: 973, triangles: 866, size: [1.798, 0.072, 0.142], min: [-0.899, 1.337, -0.1], max: [0.899, 1.409, 0.042] },
  boots: { vertices: 720, triangles: 916, size: [0.52, 0.132, 0.249], min: [-0.26, 0.004, -0.103], max: [0.26, 0.136, 0.146] }
}
export const ATTIRE_FILE_COUNT: Readonly<Record<AttireSlot, number>> = { suit: 10, gloves: 4, boots: 3 }
export const ATTIRE_ARMATURE_SCALE = 0.01

export const slotOfFile = (file: string): AttireSlot | null => { const s = file.split('_')[0]; return s === 'suit' || s === 'boots' || s === 'gloves' ? s : null }

/** Box after the slot scale (scaled about the mesh origin, which is the skeleton root at the floor centre). */
export function scaledBox(b: { min: Vec3; max: Vec3 }, k: number): { min: Vec3; max: Vec3 } {
  return { min: b.min.map((v) => v * k) as Vec3, max: b.max.map((v) => v * k) as Vec3 }
}

/** Does a box fit the default driver camera (looking down -Z at target, vertical fov in degrees) at this aspect? */
export function fitsCamera(b: { min: Vec3; max: Vec3 }, cam: { fov: number; target: Vec3; distance: number }, aspect: number): { fits: boolean; vMargin: number; hMargin: number } {
  // conservative: measure at the near face of the box (closest to the camera)
  const d = cam.distance - Math.max(Math.abs(b.max[2] - cam.target[2]), Math.abs(b.min[2] - cam.target[2]))
  const halfV = Math.tan((cam.fov * Math.PI) / 360) * d
  const halfH = halfV * aspect
  const vMargin = Math.min(cam.target[1] + halfV - b.max[1], b.min[1] - (cam.target[1] - halfV))
  const hMargin = Math.min(cam.target[0] + halfH - b.max[0], b.min[0] - (cam.target[0] - halfH))
  return { fits: vMargin >= 0 && hMargin >= 0, vMargin: +vMargin.toFixed(3), hMargin: +hMargin.toFixed(3) }
}
