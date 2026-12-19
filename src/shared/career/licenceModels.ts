// v1.5.37: Liam's full-detail 3D licence models (Meshy FBX → meshopt GLB, no decimation).
// Files: resources/licences/models/<model>.glb, served by the main process as apexlicence://models/<model>.glb.

export type LicenceModelId = 'rookie' | 'class-d' | 'class-c' | 'class-b' | 'class-a' | 'pro'

export interface LicenceModelDef {
  model: LicenceModelId
  /** Name printed on Liam's model / source file. */
  label: string
  /** Career licence this model stands for, or null while Liam decides (Class B and Class A). */
  licenceId: string | null
  file: string
}

export const LICENCE_MODELS: readonly LicenceModelDef[] = [
  { model: 'rookie', label: 'Rookie Road Licence', licenceId: 'novice', file: 'rookie.glb' },
  { model: 'class-d', label: 'Class D Road Licence', licenceId: 'club', file: 'class-d.glb' },
  { model: 'class-c', label: 'Class C Road Licence', licenceId: 'national', file: 'class-c.glb' },
  { model: 'class-b', label: 'Class B Road Licence', licenceId: null, file: 'class-b.glb' },
  { model: 'class-a', label: 'Class A Road Licence', licenceId: null, file: 'class-a.glb' },
  { model: 'pro', label: 'Pro Road Licence', licenceId: 'international', file: 'pro.glb' }
]

export const licenceModelUrl = (model: LicenceModelId) => `apexlicence://models/${model}.glb`

/** Model shown for a career licence id (circuit ladder), or null for licences without a model yet (rally). */
export function licenceModelFor(licenceId: string): LicenceModelDef | null {
  return LICENCE_MODELS.find((m) => m.licenceId === licenceId) ?? null
}
