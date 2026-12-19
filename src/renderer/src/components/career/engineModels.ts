import type { EngineId } from '@shared/career'
import { engineById } from '@shared/career'

/** Load one engine GLB URL on demand. Other engines stay off disk until the bay asks for them. */
export async function loadEngineModelUrl(id: EngineId | string | null | undefined): Promise<string> {
  const file = engineById(id).file
  switch (file) {
    case 'engine_crimson-v8.glb': return (await import('../../assets/engine3d/engine_crimson-v8.glb?url')).default
    case 'engine_crimson-v12.glb': return (await import('../../assets/engine3d/engine_crimson-v12.glb?url')).default
    case 'engine_quantum-supercharged-v8.glb': return (await import('../../assets/engine3d/engine_quantum-supercharged-v8.glb?url')).default
    case 'engine_red-block-v8.glb': return (await import('../../assets/engine3d/engine_red-block-v8.glb?url')).default
    case 'engine_high-performance.glb': return (await import('../../assets/engine3d/engine_high-performance.glb?url')).default
    default: return (await import('../../assets/engine3d/race_engine.glb?url')).default
  }
}
