import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PHRASES } from '../src/shared/voice/phrases'
import {
  VOICE_CHAR_CAP, bankOf, chooseIndex, joinSpoken, newVoiceLines, playbackPlan, resetDialogueMemory, spokenLine, voiceBreakdown, voiceCharTotal,
} from '../src/shared/voice/dialogue'

const EVENTS = [
  ...Object.keys(PHRASES),
  'session.start', 'session.end', 'practice.end', 'quali.end', 'quali.forfeit', 'race.end',
  'career.win', 'career.podium', 'career.promotion', 'career.sponsor', 'career.damage', 'career.tyres', 'career.fuel', 'career.weather', 'career.pit',
  'brief.practice', 'brief.quali', 'brief.race', 'debrief.practice', 'debrief.quali', 'debrief.race',
  'encourage.bad', 'milestone', 'onboard',
]

describe('richer pre-recorded dialogue', () => {
  const lines = newVoiceLines()
  const chars = voiceCharTotal(lines)

  it('stays inside the 50,000 character cap and matches lines.json', () => {
    expect(chars).toBeLessThanOrEqual(VOICE_CHAR_CAP)
    expect(chars).toBeGreaterThan(40_000)
    const script = JSON.parse(readFileSync(join(__dirname, '../tools/voiceover/lines.json'), 'utf8'))
    const byId = new Map(script.lines.map((l: { id: string; text: string }) => [l.id, l.text]))
    for (const l of lines) expect(byId.get(l.id), l.id).toBe(l.text)
    expect(lines.some((l) => l.text.includes('{'))).toBe(false)
    expect(lines.some((l) => l.id === 'seg.x' || l.text === '\u2014')).toBe(false)
    const prose = lines.map((l) => l.text).join('\n')
    expect(prose).not.toMatch(/\b(color|favorite|checkered|tires|tire|center|gotten|awesome|buddy|dude|gonna|wanna)\b/i)
  })

  it('gives every common event 6 to 10 rotating variants', () => {
    for (const event of EVENTS) {
      const n = bankOf(event).length
      expect(n, event).toBeGreaterThanOrEqual(6)
      expect(n, event).toBeLessThanOrEqual(10)
    }
  })

  it('does not repeat a variant inside the recent window', () => {
    const memory = new Map<string, number[]>()
    const picks: number[] = []
    for (let i = 0; i < 8; i++) picks.push(chooseIndex('demo', 8, () => 0, memory))
    expect(picks.slice(0, 6)).toEqual([0, 1, 2, 3, 4, 5])
    expect(new Set(picks.slice(0, 6)).size).toBe(6)
    expect(picks[6]).not.toBe(picks[5])
  })

  it('plays a name, a number and a shell in order, and leaves a missing segment silent', () => {
    resetDialogueMemory()
    const seq = spokenLine('call.pb', { name: 'Liam', time: 83.45 }, () => 0)
    expect(seq).toBeTruthy()
    expect(seq!.text).toContain('Liam')
    expect(seq!.text).toContain('eighty-three')
    expect(seq!.text).toContain('point')
    const plan = playbackPlan(seq!.parts, (id) => id === 'name.liam' || id.startsWith('val.n.') || id === 'val.point')
    expect(plan.map((p) => p.kind)).toContain('clip')
    expect(plan.map((p) => p.kind)).toContain('silent')
    const clips = plan.filter((p) => p.kind === 'clip').map((p) => p.id)
    expect(clips[0]).toBe('name.liam')
    expect(joinSpoken(seq!.parts)).toBe(seq!.text)
  })

  it('leaves genuinely open debrief prose silent and keeps the recorded shell', () => {
    resetDialogueMemory()
    const seq = spokenLine('debrief.first', { text: 'You braked early at the hairpin because the board moved.' }, () => 0)
    expect(seq).toBeTruthy()
    const plan = playbackPlan(seq!.parts, () => true)
    const open = plan.filter((p) => p.text.includes('hairpin'))
    expect(open).toHaveLength(1)
    expect(open[0].kind).toBe('silent')
    expect(plan.some((p) => p.kind === 'clip')).toBe(true)
  })

  it('uses a pause for a dash instead of a spoken clip', () => {
    resetDialogueMemory()
    const seq = spokenLine('track.intro', { track: 'Monza', corners: 8, length: 5.2 }, () => 0.99)
    expect(seq!.text).toContain('Monza')
    const plan = playbackPlan(seq!.parts, () => true)
    expect(plan.some((p) => p.kind === 'pause')).toBe(true)
    expect(plan.some((p) => p.id === 'seg.x')).toBe(false)
    expect(seq!.parts.some((p) => p.id === 'seg.x')).toBe(false)
  })

  it('reports a category breakdown that adds up', () => {
    const rows = voiceBreakdown(lines)
    expect(rows.reduce((n, r) => n + r.chars, 0)).toBe(chars)
    expect(rows.some((r) => r.group === 'numbers' && r.lines === 101)).toBe(true)
  })
})
