// v1.5.36 Phase 1 · zero runtime ElevenLabs calls: the main process blocks elevenlabs.io for fetch and for every
// Electron session request, the voice cache is disk-only, the quota check is offline, and no source file names the API.
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it, vi } from 'vitest'
import { BLOCKED_URL_PATTERNS, BlockedRequestError, guardFetch, installGlobalFetchGuard, installSessionGuard, isBlockedRuntimeUrl } from '../src/main/netGuard'
import { ElevenVoiceCache, elevenQuota } from '../src/main/elevenlabs'

const EL = 'https://api.' + 'elevenlabs.io/v1/text-to-speech/x'

describe('network guard', () => {
  it('recognises every ElevenLabs host and nothing else', () => {
    expect(isBlockedRuntimeUrl(EL)).toBe(true)
    expect(isBlockedRuntimeUrl('https://elevenlabs.io/')).toBe(true)
    expect(isBlockedRuntimeUrl(new URL(EL))).toBe(true)
    expect(isBlockedRuntimeUrl('https://github.com/x')).toBe(false)
    expect(isBlockedRuntimeUrl('https://notelevenlabs.io.example.com/')).toBe(false)
    expect(isBlockedRuntimeUrl('not a url')).toBe(false)
    expect(BLOCKED_URL_PATTERNS.length).toBeGreaterThan(0)
  })
  it('guarded fetch rejects ElevenLabs without calling the network, passes everything else', async () => {
    const spy = vi.fn(async () => new Response('ok'))
    const onBlock = vi.fn()
    const f = guardFetch(spy as unknown as typeof fetch, onBlock)
    await expect(f(EL)).rejects.toBeInstanceOf(BlockedRequestError)
    expect(spy).not.toHaveBeenCalled()
    expect(onBlock).toHaveBeenCalledWith(EL)
    await f('https://example.com/')
    expect(spy).toHaveBeenCalledTimes(1)
  })
  it('the global fetch guard wraps the target once', async () => {
    const spy = vi.fn(async () => new Response('ok'))
    const target = { fetch: spy as unknown as typeof fetch }
    expect(installGlobalFetchGuard(target)).toBe(true)
    await expect(target.fetch(EL)).rejects.toBeInstanceOf(BlockedRequestError)
    expect(spy).not.toHaveBeenCalled()
  })
  it('the session guard cancels ElevenLabs requests from any window', () => {
    let listener: ((d: { url: string }, cb: (r: { cancel?: boolean }) => void) => void) | null = null
    let filter: { urls: string[] } | null = null
    installSessionGuard({ webRequest: { onBeforeRequest: (f, l) => { filter = f; listener = l } } })
    expect(filter!.urls).toEqual([...BLOCKED_URL_PATTERNS])
    const res: { cancel?: boolean }[] = []
    listener!({ url: EL }, (r) => res.push(r))
    expect(res[0].cancel).toBe(true)
  })
})

describe('voice code never calls out', () => {
  it('cache speak and precache use the disk only; quota is offline (fetch spy never called)', async () => {
    const spy = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])))
    const cache = new ElevenVoiceCache({ dir: mkdtempSync(join(tmpdir(), 'apex-el-')), fetch: spy as never, getKey: () => 'FIXTURE-not-a-key' })
    const req = { text: 'Hello', voiceId: 'v', modelId: 'm', settings: {} as never, kind: 'line' as const }
    expect((await cache.speak(req, { mayCallApi: true })).source).toBe('miss')
    expect((await cache.precache([req], { mayCallApi: true })).generated).toBe(0)
    expect((await elevenQuota('FIXTURE-not-a-key', spy as never)).ok).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })
  it('the main process installs both guards and no source file names the ElevenLabs API host', () => {
    const main = readFileSync(join(__dirname, '../src/main/index.ts'), 'utf8')
    expect(main).toMatch(/installGlobalFetchGuard\(/)
    expect(main).toMatch(/installSessionGuard\(/)
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
    for (const f of walk(join(__dirname, '../src'))) if (/\.(ts|tsx)$/.test(f) && existsSync(f)) expect(readFileSync(f, 'utf8'), f).not.toMatch(/api\.elevenlabs\.io|xi-api-key/)
  })
})
