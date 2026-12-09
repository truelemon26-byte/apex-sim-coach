import { describe, expect, it } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { join } from 'path'
import { DEFAULT_VOICE, VOICE_GROUPS, VOICE_REGISTRY, engineOrder, findVoice, normalisePiperId, piperModelUrls, voiceLabel, voicesInGroup } from '../src/shared/voice/registry'

describe('voice registry', () => {
  it('has the 8 Kokoro and 5 Piper British voices with polished display names', () => {
    const k = VOICE_REGISTRY.filter((v) => v.engine === 'kokoro').map((v) => v.rawId).sort()
    expect(k).toEqual(['bf_alice', 'bf_emma', 'bf_isabella', 'bf_lily', 'bm_daniel', 'bm_fable', 'bm_george', 'bm_lewis'])
    const p = VOICE_REGISTRY.filter((v) => v.engine === 'piper').map((v) => v.rawId).sort()
    expect(p).toEqual(['en_GB-alan-medium', 'en_GB-alba-medium', 'en_GB-cori-high', 'en_GB-jenny_dioco-medium', 'en_GB-northern_english_male-medium'])
    expect(voiceLabel(findVoice({ rawId: 'bm_george' })!)).toBe('George — British Studio (Male)')
    expect(voiceLabel(findVoice({ rawId: 'en_GB-northern_english_male-medium' })!)).toBe('Northern UK — Regional (Male)')
    expect(voiceLabel(findVoice({ rawId: 'en_GB-jenny_dioco-medium' })!)).toBe('Jenny (Dioco) — British Clear (Female)')
  })

  it('groups voices: Kokoro, Piper, Regional UK (Northern UK + Alba)', () => {
    expect(VOICE_GROUPS).toEqual(['British English — Kokoro', 'British English — Piper', 'Regional UK'])
    expect(voicesInGroup('British English — Kokoro')).toHaveLength(8)
    expect(voicesInGroup('British English — Piper')).toHaveLength(5)
    expect(voicesInGroup('Regional UK').map((v) => v.name)).toEqual(['Northern UK', 'Alba'])
  })

  it('every Kokoro voice id exists in the shipped kokoro-js voice list and its embedding is bundled', () => {
    const src = readFileSync(join(__dirname, '..', 'node_modules', 'kokoro-js', 'dist', 'kokoro.js'), 'utf8')
    for (const v of VOICE_REGISTRY.filter((x) => x.engine === 'kokoro')) {
      expect(src).toContain(`${v.rawId}:{name:`)
      expect(existsSync(join(__dirname, '..', 'node_modules', 'kokoro-js', 'voices', `${v.rawId}.bin`))).toBe(true)
    }
  })

  it('Piper model URLs point at the v1.0.0 Hugging Face paths', () => {
    expect(piperModelUrls(findVoice({ rawId: 'en_GB-alba-medium' })!)).toEqual({
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_GB/alba/medium/en_GB-alba-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_GB/alba/medium/en_GB-alba-medium.onnx.json'
    })
    for (const v of VOICE_REGISTRY.filter((x) => x.engine === 'piper')) expect(v.hfPath).toBeTruthy()
  })

  it('flags Alan as non-commercial and maps legacy Piper ids', () => {
    expect(findVoice({ rawId: 'en_GB-alan-medium' })!.nonCommercial).toBe(true)
    expect(normalisePiperId('cori')).toBe('en_GB-cori-high')
    expect(normalisePiperId('northern_male')).toBe('en_GB-northern_english_male-medium')
    expect(DEFAULT_VOICE).toEqual({ engine: 'kokoro', rawId: 'bf_emma' })
  })

  it('routes selected engine first, then the other neural engine, then system', () => {
    expect(engineOrder({ engine: 'piper', rawId: 'en_GB-alba-medium' }, { kokoroVoice: 'bm_george' })).toEqual([
      { engine: 'piper', rawId: 'en_GB-alba-medium' }, { engine: 'kokoro', rawId: 'bm_george' }, { engine: 'system' }
    ])
    expect(engineOrder({ engine: 'kokoro', rawId: 'bf_lily' }).map((s) => s.engine)).toEqual(['kokoro', 'piper', 'system'])
  })
})
