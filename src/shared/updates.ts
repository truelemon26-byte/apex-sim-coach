// v1.5.47: Lightweight GitHub Releases update check (pure; main process performs the fetch).
// Never auto-downloads or auto-installs: notifies the user and lets them choose to open the release page.

export const UPDATE_REPO_OWNER = 'truelemon26-byte'
export const UPDATE_REPO_NAME = 'apex-sim-coach'
export const UPDATE_RELEASES_API_URL = `https://api.github.com/repos/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/releases/latest`
export const UPDATE_RELEASES_PAGE_URL = `https://github.com/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/releases`

export type UpdateCheckStatus = 'up-to-date' | 'update-available' | 'error'

export interface UpdateCheckResult {
  status: UpdateCheckStatus
  currentVersion: string
  latestVersion?: string
  releaseName?: string
  releaseUrl?: string
  downloadUrl?: string
  assetName?: string
  assetSize?: number
  publishedAt?: string
  notes?: string
  error?: string
  privateRepo?: boolean
}

export interface GitHubReleasePayload {
  tag_name?: string
  name?: string
  html_url?: string
  body?: string
  published_at?: string
  draft?: boolean
  prerelease?: boolean
  assets?: { name?: string; browser_download_url?: string; size?: number }[]
}

/** Parse a leading numeric semver triple (e.g. "v1.5.47" or "1.5.47-beta.1" -> [1, 5, 47]). Returns null if invalid. */
export function parseSemver(v: string | null | undefined): [number, number, number] | null {
  if (!v) return null
  const m = String(v).trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/)
  if (!m) return null
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

/** Return >0 if a > b, <0 if a < b, 0 if equal. */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return 0
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i]
  }
  return 0
}

/**
 * Beta 1.0: the public line was renamed from "Apex Sim Coach" 1.5.x to "Apex Career Sim Beta 1.0" (internal version 1.0.0).
 * The old 1.x releases (1.0.0-demo … 1.5.46) therefore sort ABOVE 1.0.0 numerically but are older builds.
 * A release counts as newer only if its version is higher AND it is not one of those old 1.x releases (1.x with minor >= 1).
 * Old releases are recognised by version number; a future Beta 1.0.x patch (1.0.x) still counts as newer.
 */
export const isLegacyPreBetaVersion = (v: string): boolean => {
  const p = parseSemver(v)
  return !!p && p[0] === 1 && p[1] >= 1
}

export function isNewerVersion(latest: string, current: string): boolean {
  if (isLegacyPreBetaVersion(current)) return compareSemver(latest, current) > 0
  if (isLegacyPreBetaVersion(latest)) return false
  return compareSemver(latest, current) > 0
}

/** Convert a GitHub Releases API payload into a structured UpdateCheckResult. */
export function evaluateReleasePayload(currentVersion: string, payload: GitHubReleasePayload): UpdateCheckResult {
  const rawTag = payload.tag_name || payload.name || ''
  const parsed = parseSemver(rawTag)
  if (!parsed) {
    return { status: 'error', currentVersion, error: 'Latest release did not contain a valid version tag.' }
  }
  const latestVersion = parsed.join('.')
  const installer = (payload.assets ?? []).find((a) => typeof a.name === 'string' && /\.exe$/i.test(a.name))
  const releaseUrl = payload.html_url || UPDATE_RELEASES_PAGE_URL
  const base = {
    currentVersion,
    latestVersion,
    releaseName: payload.name || `v${latestVersion}`,
    releaseUrl,
    downloadUrl: installer?.browser_download_url || releaseUrl,
    assetName: installer?.name,
    assetSize: installer?.size,
    publishedAt: payload.published_at,
    notes: typeof payload.body === 'string' ? payload.body.slice(0, 800) : undefined
  }
  if (isNewerVersion(latestVersion, currentVersion)) {
    return { status: 'update-available', ...base }
  }
  return { status: 'up-to-date', ...base }
}
