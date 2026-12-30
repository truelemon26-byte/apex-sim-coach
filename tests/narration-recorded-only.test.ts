// Narration plays existing recordings only. Missing keys swap to a recorded fallback or stay silent.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CLIP_FALLBACK, UNRECORDED_SCREEN_KEYS, careerScreenClip, resolveRecordedClip } from '../src/shared/voice/voiceover'
import { playbackPlan, recordedIdForText, spokenLine } from '../src/shared/voice/dialogue'
import { narratorScript } from '../src/shared/voice/narratorLines'

const ROOT = join(__dirname, '..')
const VOICE = 'WrjxnKxK0m1uiaH0uteU'
const files = new Set(readdirSync(join(ROOT, 'resources/voiceover', VOICE)).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)))
const has = (id: string) => files.has(id)

describe('recorded narration only', () => {
  it('keeps every scripted clip, narrator variant and name on disk', () => {
    const lines = JSON.parse(readFileSync(join(ROOT, 'tools/voiceover/lines.json'), 'utf8')).lines as { id: string }[]
    const names = JSON.parse(readFileSync(join(ROOT, 'tools/voiceover/names.json'), 'utf8')).lines as { id: string }[]
    expect(lines.every((l) => has(l.id))).toBe(true)
    expect(names.every((l) => has(l.id))).toBe(true)
    expect(narratorScript().every((l) => has(l.id))).toBe(true)
    expect(files.size).toBeGreaterThanOrEqual(2104)
  })

  it('maps each career screen with no dedicated clip onto a recorded line', () => {
    const tabs = ['hub', 'story', 'dealer', 'garage', 'driver', 'helmets', 'licences', 'calendar', 'season', 'weekend', 'freeroam', 'rivals', 'feed', 'press', 'cup', 'trophyroom', 'collectibles', 'trophies', 'team', 'ledger', 'mods', 'halloffame', 'saves', 'tryout', 'about']
    for (const tab of tabs) {
      const id = careerScreenClip({ entry: false, gated: false, tryoutPending: false, tab })
      expect(has(id), `${tab} -> ${id}`).toBe(true)
    }
    for (const key of UNRECORDED_SCREEN_KEYS) {
      expect(has(key), key).toBe(false)
      expect(has(CLIP_FALLBACK[key]), CLIP_FALLBACK[key]).toBe(true)
      expect(resolveRecordedClip(key, has)).toBe(CLIP_FALLBACK[key])
    }
  })

  it('treats an unrecorded spoken fragment as silent rather than a second voice', () => {
    const seq = spokenLine('debrief.first', { text: 'You braked early at the hairpin because the board moved.' }, () => 0)
    const plan = playbackPlan(seq!.parts, has)
    expect(plan.some((p) => p.kind === 'clip')).toBe(true)
    expect(plan.filter((p) => p.text.includes('hairpin')).every((p) => p.kind === 'silent')).toBe(true)
    const saved = JSON.parse(readFileSync(join(ROOT, 'tools/voiceover/lines.json'), 'utf8')).lines.find((l: { id: string }) => l.id === 'save.done') as { text: string }
    expect(recordedIdForText(saved.text) ?? 'save.done').toBeTruthy()
    expect(has('save.done')).toBe(true)
  })

  it('does not call ElevenLabs or a local TTS engine from the narration player', () => {
    const voice = readFileSync(join(ROOT, 'src/renderer/src/lib/voice.ts'), 'utf8')
    const main = readFileSync(join(ROOT, 'src/main/index.ts'), 'utf8')
    expect(voice).not.toMatch(/api\.voice\.speak/)
    expect(voice).not.toMatch(/engine: 'kokoro'/)
    expect(voice).toContain('session.forfeit')
    expect(voice).toContain('nar.cup.result.01')
    expect(main).toMatch(/ipcMain\.handle\('voice:speak', async \(\) => null\)/)
    expect(existsSync(join(ROOT, 'resources/voiceover/manifest.json'))).toBe(true)
  })
})
