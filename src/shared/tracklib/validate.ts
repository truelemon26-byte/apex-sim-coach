// Guards shared by every track scanner and by the stored-library clean-up: engine/system folder
// names that are never tracks, plus per-sim checks that a folder/file really is track content.
import type { SimId } from '../types'
import type { TrackEntry } from './library'
import { isRetiredTrack } from './retired'

/** Common engine / install / system folder names (lower-case). Never a track in any sim. */
export const ENGINE_FOLDERS = new Set([
  'audio', 'gui', 'languages', 'movies', 'pakfiles', 'pakfiles.x64', 'packfiles', 'render', 'resources', 'settings', 'support', 'textureoverrides',
  'tocfiles', 'userdata', 'vehicles', 'x64', 'x86', 'bin', 'bin32', 'bin64', 'binaries', 'core', 'engine', 'plugins', 'logs', 'log', 'crashdumps',
  'screenshots', 'replays', 'replay', 'setups', 'liveries', 'controllers', 'cfg', 'config', 'configs', 'cache', 'temp', 'tmp', 'docs', 'documentation',
  'manuals', 'redist', '_commonredist', 'directx', 'dotnet', 'steam_settings', 'mods', 'moddev', 'installed', 'backup', 'backups', 'savegames', 'saves',
  'shader', 'shaders', 'fonts', 'sound', 'sounds', 'music', 'telemetry', 'system', 'launcher'
])

export const isEngineFolder = (name: string) => ENGINE_FOLDERS.has(name.trim().toLowerCase())

/** rF2 / LMU location folder: must contain .mas or .mft files (packed location content). */
export function rf2LocationLooksReal(fileNames: string[], dirNames: string[]): boolean {
  return fileNames.some((f) => /\.(mas|mft|gdb|scn)$/i.test(f)) || dirNames.some((d) => /^(assets|gmts|maps)$/i.test(d))
}

/** iRacing track folder: content is stored as .dat files (directly or in layout sub-folders). */
export function iracingTrackLooksReal(fileNames: string[], subFolderFiles: string[][]): boolean {
  return fileNames.some((f) => /\.(dat|trk)$/i.test(f)) || subFolderFiles.some((fs) => fs.some((f) => /\.(dat|trk)$/i.test(f)))
}

/** Assetto Corsa track folder: ui metadata, models or the AI line. */
export function acTrackLooksReal(rootFiles: string[], hasUiTrackJson: boolean, layoutHasUi: boolean): boolean {
  return hasUiTrackJson || layoutHasUi || rootFiles.some((f) => /\.(kn5|ini)$/i.test(f))
}

/**
 * Clean-up for libraries cached by earlier versions: drops disk-"scanned"/"mod" entries that are
 * engine folders (e.g. AMS2 install-root folders such as AUDIO or GUI) and all AMS2/PC2 entries that
 * came from folder scanning (AMS2 is now built from its track paks + built-in list).
 * Auto-created entries (seen live) are kept unless they are engine folders.
 */
export function purgeBadEntries(entries: TrackEntry[]): { entries: TrackEntry[]; removed: TrackEntry[] } {
  const removed: TrackEntry[] = []
  const kept: TrackEntry[] = []
  for (const e of entries) {
    if (isRetiredTrack(e)) { removed.push(e); continue } // Redhall, Beehive Blast, Flookburgh — dropped from the app, files on disk untouched
    if (e.source === 'list' || e.sim === 'demo') { kept.push(e); continue } // built-in lists are curated
    const names = [e.folder, e.name, e.key.split(':')[1]?.replace(/_/g, ' ')].filter(Boolean) as string[]
    const engine = names.some((n) => isEngineFolder(n))
    const ams2FolderScan = (e.sim === 'ams2' || e.sim === 'pcars2') && (e.source === 'scanned' || e.source === 'mod') && !e.pakFile
    if (engine || ams2FolderScan) removed.push(e)
    else kept.push(e)
  }
  return { entries: kept, removed }
}
