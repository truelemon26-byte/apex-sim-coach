// @vitest-environment jsdom
// v1.5.37: Liam's compiled SFX pack. Every one of the 22 effect slots has a real audio file, and the three licence
// ceremony clips (reveal, firework, celebrate) are bundled and played on a licence celebration.
import { describe, expect, it, vi } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
vi.setConfig({ testTimeout: 30000 })
class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio

const ROOT = join(__dirname, '..')
const SFX_DIR = join(ROOT, 'resources/voiceover/sfx')
const LIC_DIR = join(ROOT, 'resources/licences/sfx')
const vo = await import('../src/renderer/src/lib/voiceover')
const { SFX_IDS } = await import('../src/shared/voice/voiceover')
const { useApp } = await import('../src/renderer/src/lib/store')
const { DEFAULT_SETTINGS } = await import('../src/shared/types')

/** Minimal container check: MP3 (ID3 tag or MPEG frame sync), WAV (RIFF/WAVE), OGG (OggS). */
function audioKind(b: Buffer): string | null {
  if (b.subarray(0, 3).toString('latin1') === 'ID3') return 'mp3'
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return 'mp3'
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WAVE') return 'wav'
  if (b.subarray(0, 4).toString('latin1') === 'OggS') return 'ogg'
  return null
}
const slotFile = (id: string) => readdirSync(SFX_DIR).find((f) => f.replace(/\.[^.]+$/, '') === id)

describe('v1.5.37 SFX pack', () => {
  it('all 22 effect slots resolve through clipUrl / sfxFiles to a non-empty, valid audio file', () => {
    expect(SFX_IDS.length).toBe(22)
    expect(vo.sfxFiles().sort()).toEqual([...SFX_IDS].sort())
    for (const id of SFX_IDS) {
      expect(vo.clipUrl(id), id).toBeTruthy()
      const f = slotFile(id)!
      expect(f, id).toBeTruthy()
      const p = join(SFX_DIR, f)
      expect(statSync(p).size, f).toBeGreaterThan(1000)
      expect(audioKind(readFileSync(p)), f).not.toBeNull()
    }
  })
  it('the three original WAVs are unchanged', () => {
    for (const f of ['sfx.win.wav', 'sfx.podium.wav', 'sfx.purchase.wav']) expect(existsSync(join(SFX_DIR, f))).toBe(true)
  })
  it('licence ceremony clips reveal, firework and celebrate are bundled and play in sequence on a licence celebration', () => {
    vi.useFakeTimers()
    for (const n of ['reveal', 'firework', 'celebrate']) {
      const p = join(LIC_DIR, `${n}.mp3`)
      expect(existsSync(p), n).toBe(true)
      expect(statSync(p).size, n).toBeGreaterThan(1000)
      expect(audioKind(readFileSync(p)), n).toBe('mp3')
    }
    expect(vo.licenceSfxFiles()).toEqual(['reveal', 'firework', 'celebrate'])
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, voiceover: {} } })
    vo.setLaunchProbe(() => null)
    const played: string[] = []
    const Orig = globalThis.Audio
    ;(globalThis as unknown as { Audio: unknown }).Audio = class extends FakeAudio { constructor(src: string) { super(src); played.push(src) } }
    expect(vo.playLicenceCeremony()).toBe(true)
    expect(played).toHaveLength(1)
    vi.advanceTimersByTime(1000); expect(played).toHaveLength(2)
    vi.advanceTimersByTime(700); expect(played).toHaveLength(3)
    expect(played[0]).toMatch(/reveal/)
    expect(played[1]).toMatch(/firework/)
    expect(played[2]).toMatch(/celebrate/)
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, voiceover: { sfx: false } } })
    expect(vo.playLicenceCeremony()).toBe(false)
    ;(globalThis as unknown as { Audio: unknown }).Audio = Orig
    vi.useRealTimers()
  })
  it('the dead apex-sfx:// scheme is no longer used, and the credits still name Liam', () => {
    expect(readFileSync(join(ROOT, 'src/renderer/src/components/career/LicenceReveal.tsx'), 'utf8')).not.toContain('new Audio(`apex-sfx')
    expect(readFileSync(join(ROOT, 'src/renderer/src/lib/careerNarration.ts'), 'utf8')).toContain('playLicenceCeremony')
    expect(readFileSync(join(ROOT, 'src/renderer/src/pages/career/About.tsx'), 'utf8')).toMatch(/Sound effects:[^<]*Liam Gate/)
    expect(readFileSync(join(ROOT, 'docs/VOICEOVER.md'), 'utf8')).toMatch(/Liam/)
  })
})
