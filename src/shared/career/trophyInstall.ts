// v1.5 full-detail trophy models: which original Meshy download belongs to which app model, and the shapes the installer,
// the manifest and the Trophy Room share. Pure data and rules (no file access), so it is unit-tested.
import { ACHIEVEMENT_TROPHY_MODELS } from './trophyModels'
import { AWARD_MODELS, COLLECTIBLES } from './trophyRoom'

export type TrophySourceKind = 'achievement' | 'award' | 'collectible'
export interface TrophySourceDef { id: string; name: string; /** app model, without .glb (also the installed file name) */ file: string; /** Meshy download name, e.g. Meshy_AI_RibbedSilverTrophy_20261211 */ meshy: string; kind: TrophySourceKind; /** v1.5.40: other names the same download can carry (e.g. a loose renamed FBX) */ aliases?: string[] }

const noExt = (f: string) => f.replace(/\.glb$/i, '')
export const TROPHY_SOURCES: TrophySourceDef[] = [
  ...ACHIEVEMENT_TROPHY_MODELS.filter((m) => m.file && m.meshy && !m.bundled).map((m) => ({ id: m.id, name: m.replicaOf ?? m.id, file: noExt(m.file!), meshy: m.meshy!, kind: 'achievement' as const })),
  ...Object.values(AWARD_MODELS).map((m) => ({ id: m.key, name: m.name, file: noExt(m.file), meshy: m.meshy, kind: 'award' as const })),
  ...COLLECTIBLES.map((c) => ({ id: c.id, name: c.name, file: noExt(c.file), meshy: c.meshy, kind: 'collectible' as const, ...(c.aliases ? { aliases: c.aliases } : {}) }))
]
export const trophySourceByFile = (file: string) => TROPHY_SOURCES.find((s) => s.file === noExt(file))

/** "Name (1).zip" / "Name (2)" are browser re-downloads of the same file. */
export const isDuplicateCopy = (fileName: string) => /\s\(\d+\)(\.[a-z0-9]+)?$/i.test(fileName.trim())
/** Drop the browser " (1)" suffix so a re-download can be matched to the same model. */
export const canonicalTrophyName = (fileName: string) => fileName.trim().replace(/\s\(\d+\)(?=\.[a-z0-9]+$)/i, '')
/** Reference packs on the source release: photos and index sheets, not installable models. */
export const isTrophyReferencePack = (fileName: string) => /^(trophy-refrence|trophy-reference|trophy-replicas-personal-use)(\.zip)?$/i.test(fileName.trim())

/** Which model a file or folder name belongs to ("Meshy_AI_<Name>_<date>_….zip", an extracted "…_fbx" folder, or a .glb). "(1)" copies and everything else → null; use classifyTrophyFile for the hash decision. */
export function matchTrophySource(fileName: string): TrophySourceDef | null {
  if (isDuplicateCopy(fileName) || isTrophyReferencePack(fileName)) return null
  return matchCanonicalTrophy(fileName)
}
function matchCanonicalTrophy(fileName: string): TrophySourceDef | null {
  const stem = canonicalTrophyName(fileName).replace(/\.(zip|glb)$/i, '')
  let best: TrophySourceDef | null = null
  for (const s of TROPHY_SOURCES) if ((stem === s.meshy || stem.startsWith(`${s.meshy}_`)) && (!best || s.meshy.length > best.meshy.length)) best = s
  // v1.5.40: renamed downloads (f1_funko_pop_model_20261217.fbx / _tex.zip) match their alias
  if (!best) for (const s of TROPHY_SOURCES) if (s.aliases?.some((a) => stem === a || stem.startsWith(`${a}_`))) { best = s; break }
  return best
}

export type TrophyFileDecision =
  | { action: 'install'; source: TrophySourceDef }
  | { action: 'ignore'; source: TrophySourceDef; reason: 'same-hash' | 'hash-clash' }
  | { action: 'reference' }
  | { action: 'unknown' }

/**
 * "(1)" copies are accepted or ignored by content, not by the suffix alone.
 * Same SHA-256 as the unsuffixed file → ignore. No sibling, or a different hash and no sibling → install.
 * A different hash while the original is present stays an ignore of the copy (the original is installed) and is reported as a hash clash by the caller when siblingHash is passed and differs... 
 * If siblingHash is null, the copy is the only file and is installed.
 * If siblingHash equals self, ignore.
 * If siblingHash differs, ignore the copy (original wins) — caller records the clash.
 */
export function classifyTrophyFile(fileName: string, hashes?: { self?: string; sibling?: string | null }): TrophyFileDecision {
  if (isTrophyReferencePack(fileName)) return { action: 'reference' }
  const source = matchCanonicalTrophy(fileName)
  if (!source) return { action: 'unknown' }
  if (!isDuplicateCopy(fileName)) return { action: 'install', source }
  const self = hashes?.self
  const sibling = hashes?.sibling
  if (sibling == null) return { action: 'install', source }
  if (self && sibling === self) return { action: 'ignore', source, reason: 'same-hash' }
  return { action: 'ignore', source, reason: 'hash-clash' }
}

export type TrophySourceFormat = 'zip' | 'folder' | 'glb'
export interface TrophyScanItem { file: string; id: string; name: string; kind: TrophySourceKind; /** full path of the zip / folder / glb */ source: string; format: TrophySourceFormat; bytes: number; mtimeMs: number; state: 'new' | 'installed' | 'outdated' }
export interface TrophyScan { folders: string[]; found: boolean; items: TrophyScanItem[]; duplicatesSkipped: string[]; /** photo packs, not models */ references?: string[]; /** app models with no matching download in these folders */ missing: string[]; totalBytes: number; installedCount: number }

export interface InstalledTexture { role: 'baseColor' | 'normal' | 'metallicRoughness' | 'emissive'; width: number; height: number; bytes: number; sha256: string; origin: 'original' | 'packed from roughness + metallic' }
export interface InstalledTrophy {
  file: string; id: string; name: string; meshy: string
  source: { name: string; format: TrophySourceFormat; bytes: number; mtimeMs: number; sha256: string | null }
  glb: { bytes: number; sha256: string }
  triangles: number; vertices: number; textures: InstalledTexture[]; installedAt: string; converter: number
}
export interface TrophyManifest { version: 1; models: Record<string, InstalledTrophy> }
export const emptyManifest = (): TrophyManifest => ({ version: 1, models: {} })

export type TrophyPhase = 'scan' | 'prepare' | 'extract' | 'convert' | 'verify' | 'model-done' | 'done' | 'cancelled'
export interface TrophyProgress { phase: TrophyPhase; index: number; total: number; file?: string; name?: string; message: string; /** 0–1 within this model */ fraction?: number; model?: InstalledTrophy }
export interface TrophyInstallResult { ok: boolean; installed: string[]; skipped: string[]; errors: { file: string; message: string }[]; cancelled: boolean }
export interface TrophyVerifyResult { ok: boolean; checked: number; problems: { file: string; problem: 'missing' | 'changed' | 'damaged'; message: string }[] }

/** The status the renderer needs to decide which model to load: installed files by app-model name. */
export interface TrophyStatus { dir: string; installed: Record<string, { bytes: number; triangles: number; vertices: number; textures: InstalledTexture[]; sha256: string }>; total: number }

export const fmtBytes = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(0)} MB` : `${Math.round(n / 1e3)} kB`)
export const fmtCount = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n))

// ───────────────────────────── memory plan for the cabinet

/** Rough GPU bytes for one full-detail model once uploaded (32-byte vertices, 32-bit indices, RGBA maps with mip-maps). */
export function estimateGpuBytes(m: { vertices: number; triangles: number; textures: { width: number; height: number }[] }): number {
  return m.vertices * 32 + m.triangles * 12 + m.textures.reduce((a, t) => a + t.width * t.height * 4 * (4 / 3), 0)
}
/** The cabinet keeps full detail for this much model memory; the inspector always loads the one model you open in full. */
export const CABINET_GPU_BUDGET = 2.4e9
/** In order of priority, which installed models the cabinet can hold at full detail within the budget. The rest keep the bundled lower-detail copy there. */
export function planFullDetail(order: { file: string; gpuBytes: number }[], budget = CABINET_GPU_BUDGET): { full: string[]; lower: string[] } {
  const full: string[] = []; const lower: string[] = []; let used = 0
  for (const o of order) { if (used + o.gpuBytes <= budget) { full.push(o.file); used += o.gpuBytes } else lower.push(o.file) }
  return { full, lower }
}
/** URL the renderer uses for an installed model (served by the main process from <userData>\trophies, nothing else). */
export const trophyFullUrl = (file: string) => `apextrophy://m/${file.replace(/\.glb$/i, '')}.glb`
