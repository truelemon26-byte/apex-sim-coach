import { APP_VERSION } from '../shared/appVersion'
import { evaluateReleasePayload, UPDATE_RELEASES_API_URL, type GitHubReleasePayload, type UpdateCheckResult } from '../shared/updates'

export async function checkForUpdates(currentVersion = APP_VERSION, fetchImpl: typeof fetch = globalThis.fetch): Promise<UpdateCheckResult> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10_000)
  try {
    const res = await fetchImpl(UPDATE_RELEASES_API_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `ApexSimCoach/${currentVersion}`
      },
      signal: ctrl.signal
    })
    if (res.status === 404 || res.status === 403) {
      return {
        status: 'error',
        currentVersion,
        privateRepo: true,
        error: 'Update check unavailable (GitHub repository is private or rate-limited; automatic update checks work once the repository is public).'
      }
    }
    if (!res.ok) {
      return { status: 'error', currentVersion, error: `GitHub Releases returned HTTP ${res.status}.` }
    }
    const payload = (await res.json()) as GitHubReleasePayload
    return evaluateReleasePayload(currentVersion, payload)
  } catch (err) {
    const msg = err instanceof Error ? (err.name === 'AbortError' ? 'Update check timed out.' : err.message) : String(err)
    return { status: 'error', currentVersion, error: `Could not check for updates: ${msg}` }
  } finally {
    clearTimeout(timer)
  }
}
