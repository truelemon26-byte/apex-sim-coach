import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_ELEVEN, ELEVEN_ONLY, elevenSettings, elevenUsable } from '../src/shared/voice/eleven'

const SRC = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8')

describe('v1.5.12 narration is recorded clips plus local Kokoro', () => {
  it('never calls a voice API, even if an old save asked for it', () => {
    expect(ELEVEN_ONLY).toBe(false)
    expect(DEFAULT_ELEVEN.enabled).toBe(false)
    expect(elevenSettings({ eleven: { enabled: true, cacheOnly: false } }).enabled).toBe(false)
    expect(elevenUsable('line', DEFAULT_ELEVEN, true)).toEqual({ use: false, mayCallApi: false })
    expect(elevenUsable('name', { ...DEFAULT_ELEVEN, enabled: true, cacheOnly: false }, true).mayCallApi).toBe(false)
  })
  it('the renderer speaks dynamic lines with the local voice, not a network client', () => {
    const v = SRC('src/renderer/src/lib/voice.ts')
    const code = v.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
    expect(code).not.toMatch(/speechSynthesis|SpeechSynthesisUtterance|webSpeak/)
    expect(code).toMatch(/api\.voice\.speak/)
    expect(code).not.toMatch(/eleven\.speak/)
  })
  it('no renderer file uses Web Speech', () => {
    for (const f of ['src/renderer/src/lib/voice.ts', 'src/renderer/src/lib/voiceover.ts', 'src/renderer/src/lib/narrator.ts', 'src/renderer/src/pages/Settings.tsx']) expect(SRC(f)).not.toMatch(/new SpeechSynthesisUtterance|speechSynthesis\.speak/)
  })
  it('Settings describes the local narrator and has no ElevenLabs key field', () => {
    const s = SRC('src/renderer/src/pages/Settings.tsx')
    expect(s).toContain('narration-local')
    expect(s).not.toContain('ElevenLabsCard')
    expect(s).not.toMatch(/elevenlabs api|xi-api-key|ELEVENLABS_API_KEY/i)
  })
})
