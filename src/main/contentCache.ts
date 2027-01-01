// Fingerprint of the Assetto Corsa content folders. A cached library stays valid while these
// folder mtimes are unchanged. A manual rescan ignores the fingerprint.
import { promises as fs } from 'fs'
import { join } from 'path'

export interface ContentFingerprint { cars: number; tracks: number; weather: number }

async function mtime(path: string): Promise<number> {
  try { return (await fs.stat(path)).mtimeMs } catch { return 0 }
}

export async function contentFingerprint(acRoot: string | null): Promise<ContentFingerprint> {
  if (!acRoot) return { cars: 0, tracks: 0, weather: 0 }
  const content = join(acRoot, 'content')
  return {
    cars: await mtime(join(content, 'cars')),
    tracks: await mtime(join(content, 'tracks')),
    weather: await mtime(join(content, 'weather'))
  }
}

export function fingerprintMatches(a: ContentFingerprint | null | undefined, b: ContentFingerprint): boolean {
  return !!a && a.cars === b.cars && a.tracks === b.tracks && a.weather === b.weather
}
