// v1.5.36 runtime network guard: Apex Career Sim NEVER talks to ElevenLabs at runtime.
// Narration is pre-recorded at build time (tools/voiceover/generate.mjs, run by hand on the dev box) and bundled in
// resources/voiceover; sound effects are Liam's own files. The optional race-engineer cache in elevenlabs.ts only reads
// clips already on disk. This guard is the belt-and-braces layer on top: every request to an ElevenLabs host is cancelled,
// whether it comes from the renderer (Electron session webRequest), Electron's net.fetch, or Node's global fetch in the
// main process. No Electron imports here so it is unit-tested with fakes.

export const BLOCKED_RUNTIME_HOSTS: readonly string[] = ['elevenlabs.io']
/** Electron webRequest URL filters for the blocked hosts (apex and every subdomain, any scheme). */
export const BLOCKED_URL_PATTERNS: readonly string[] = BLOCKED_RUNTIME_HOSTS.flatMap((h) => [`*://${h}/*`, `*://*.${h}/*`])

/** True when a URL points at a host the app must never contact at runtime. */
export function isBlockedRuntimeUrl(url: unknown): boolean {
  let s: string
  if (typeof url === 'string') s = url
  else if (url && typeof url === 'object' && 'url' in url && typeof (url as { url: unknown }).url === 'string') s = (url as { url: string }).url
  else if (url && typeof (url as { href?: unknown }).href === 'string') s = (url as { href: string }).href
  else return false
  try {
    const h = new URL(s).hostname.toLowerCase().replace(/\.$/, '')
    return BLOCKED_RUNTIME_HOSTS.some((b) => h === b || h.endsWith('.' + b))
  } catch { return false }
}

export class BlockedRequestError extends Error {
  constructor(url: string) { super(`Blocked: Apex Career Sim never calls ElevenLabs at runtime (${url}).`); this.name = 'BlockedRequestError' }
}

type AnyFetch = (input: any, init?: any) => Promise<any>
/** Wrap a fetch so blocked hosts reject without touching the network. */
export function guardFetch<F extends AnyFetch>(f: F, onBlock?: (url: string) => void): F {
  const g = ((input: unknown, init?: unknown) => {
    if (isBlockedRuntimeUrl(input)) { const u = String((input as { url?: string })?.url ?? input); onBlock?.(u); return Promise.reject(new BlockedRequestError(u)) }
    return f(input, init)
  }) as F
  ;(g as unknown as { __apexGuarded: true }).__apexGuarded = true
  return g
}

/** Replace globalThis.fetch (Node in the main process) with the guarded version. Idempotent. */
export function installGlobalFetchGuard(target: { fetch?: AnyFetch } = globalThis as unknown as { fetch?: AnyFetch }, onBlock?: (url: string) => void): boolean {
  const f = target.fetch
  if (!f || (f as unknown as { __apexGuarded?: boolean }).__apexGuarded) return false
  target.fetch = guardFetch(f.bind(target), onBlock)
  return true
}

export interface WebRequestLike { onBeforeRequest(filter: { urls: string[] }, listener: (details: { url: string }, cb: (r: { cancel?: boolean }) => void) => void): void }
/** Cancel every ElevenLabs request made through an Electron session (renderer, net.fetch, downloads). */
export function installSessionGuard(ses: { webRequest: WebRequestLike }, onBlock?: (url: string) => void): void {
  ses.webRequest.onBeforeRequest({ urls: [...BLOCKED_URL_PATTERNS] }, (details, cb) => {
    const blocked = isBlockedRuntimeUrl(details.url)
    if (blocked) onBlock?.(details.url)
    cb({ cancel: blocked })
  })
}
