import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_ELEVEN, ELEVEN_ONLY, elevenSettings, elevenUsable } from '../src/shared/voice/eleven'

const SRC = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

describe('v1.5.9 ElevenLabs is the only narration voice', () => {
  it('is on by default and older saves with it switched off are forced on', () => {
    expect(ELEVEN_ONLY).toBe(true)
    expect(DEFAULT_ELEVEN.enabled).toBe(true)
    expect(elevenSettings({ eleven: { enabled: false } }).enabled).toBe(true)
    expect(elevenUsable('line', DEFAULT_ELEVEN, true)).toEqual({ use: true, mayCallApi: true })
    expect(elevenUsable('name', { ...DEFAULT_ELEVEN, enabled: false }, true).use).toBe(true)
  })
  it('without a key nothing calls the API (cached clips only, otherwise silence)', () => {
    expect(elevenUsable('phrase', DEFAULT_ELEVEN, false)).toEqual({ use: true, mayCallApi: false })
    expect(elevenUsable('phrase', { ...DEFAULT_ELEVEN, cacheOnly: true }, true).mayCallApi).toBe(false)
  })
  it('the renderer voice service has no browser / OS / Kokoro / Piper fallback', () => {
    const v = SRC('src/renderer/src/lib/voice.ts')
    const code = v.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
    expect(code).not.toMatch(/speechSynthesis|SpeechSynthesisUtterance|webSpeak/)
    expect(code).not.toMatch(/api\.voice\.speak/)
    expect(code).toMatch(/eleven\.speak/)
  })
  it('no renderer file uses Web Speech', () => {
    for (const f of ['src/renderer/src/lib/voice.ts', 'src/renderer/src/lib/voiceover.ts', 'src/renderer/src/lib/narrator.ts', 'src/renderer/src/pages/Settings.tsx']) expect(SRC(f)).not.toMatch(/new SpeechSynthesisUtterance|speechSynthesis\.speak/)
  })
  it('Settings presents ElevenLabs as the only narrator with a no-key notice', () => {
    const s = SRC('src/renderer/src/pages/Settings.tsx')
    expect(s).toContain('narration-eleven-only')
    expect(s).not.toContain('the system voice is the fallback')
    expect(SRC('src/renderer/src/components/ElevenLabsSettings.tsx')).toContain('eleven-no-key')
  })
})
