import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = { kokoro: true, piperEngine: true, piperVoices: new Set<string>(), kokoroFail: false }
const calls: string[] = []

vi.mock('electron', () => ({ app: { getPath: () => '/tmp/apex-test' }, utilityProcess: {} }))
vi.mock('../src/main/voice', () => ({
  kokoroStatus: () => ({ installed: state.kokoro }),
  kokoroSpeak: async (_t: string, v: string) => { calls.push(`kokoro:${v}`); if (state.kokoroFail) throw new Error('boom'); return `/cache/k-${v}.wav` },
  piperEngineInstalled: () => state.piperEngine,
  piperVoiceInstalled: (v: string) => state.piperVoices.has(v),
  piperSpeak: async (_t: string, v: string) => { calls.push(`piper:${v}`); return `/cache/p-${v}.wav` },
  installPiper: async (v: string, cb: (l: string, p: number) => void) => { calls.push(`download:${v}`); cb('Downloading', 1); state.piperEngine = true; state.piperVoices.add(v) },
  packClip: (_p: string, _k: string | undefined, text: string) => (text === 'packed' ? '/packs/clip.mp3' : null)
}))

import { synthesizeSpeech } from '../src/main/tts'

beforeEach(() => { state.kokoro = true; state.piperEngine = true; state.piperVoices = new Set(['en_GB-cori-high']); state.kokoroFail = false; calls.length = 0 })

describe('synthesizeSpeech routing', () => {
  it('uses the selected Kokoro voice', async () => {
    const r = await synthesizeSpeech('hi', 'bm_daniel', 'kokoro', { rate: 1.2 })
    expect(r.engine).toBe('kokoro'); expect(calls).toEqual(['kokoro:bm_daniel'])
  })
  it('uses the selected Piper voice when downloaded', async () => {
    state.piperVoices.add('en_GB-alba-medium')
    const r = await synthesizeSpeech('hi', 'en_GB-alba-medium', 'piper', { rate: 1.2 })
    expect(r.engine).toBe('piper'); expect(calls).toEqual(['piper:en_GB-alba-medium'])
  })
  it('auto-downloads a selected Piper model that is missing', async () => {
    const prog: string[] = []
    const r = await synthesizeSpeech('hi', 'en_GB-jenny_dioco-medium', 'piper', { rate: 1.2 }, (l) => prog.push(l))
    expect(calls).toEqual(['download:en_GB-jenny_dioco-medium', 'piper:en_GB-jenny_dioco-medium'])
    expect(r.engine).toBe('piper'); expect(prog).toEqual(['Downloading'])
  })
  it('falls back to the other neural engine, then system', async () => {
    state.kokoroFail = true
    state.piperVoices.add('en_GB-cori-high')
    const r = await synthesizeSpeech('hi', 'bf_emma', 'kokoro', { rate: 1, piperVoice: 'cori' })
    expect(r.engine).toBe('piper'); expect(calls).toEqual(['kokoro:bf_emma', 'piper:en_GB-cori-high'])
    state.piperEngine = false
    const r2 = await synthesizeSpeech('hi', 'bf_emma', 'kokoro', { rate: 1 })
    expect(r2.file).toBeNull(); expect(r2.engine).toBe('system')
  })
  it('does not auto-download the fallback Piper voice', async () => {
    state.kokoro = false
    const r = await synthesizeSpeech('hi', 'bf_emma', 'kokoro', { rate: 1, piperVoice: 'en_GB-alan-medium' })
    expect(calls).toEqual([])
    expect(r.engine).toBe('system')
  })
  it('voice-pack clips and the system engine setting win', async () => {
    expect((await synthesizeSpeech('packed', 'bf_emma', 'kokoro', { rate: 1, pack: 'mine' })).engine).toBe('pack')
    expect((await synthesizeSpeech('hi', 'bf_emma', 'system', { rate: 1 })).engine).toBe('system')
    expect(calls).toEqual([])
  })
})
