import { describe, expect, it } from 'vitest'
import { GROUPS, SYSTEMS } from '../src/shared/mechanics/systems'

describe('Car Mechanics topic data completeness', () => {
  it('has 21 topics with unique ids', () => {
    expect(SYSTEMS).toHaveLength(21)
    expect(new Set(SYSTEMS.map((s) => s.id)).size).toBe(21)
  })
  for (const s of SYSTEMS) {
    it(`${s.id} has every field`, () => {
      expect(GROUPS).toContain(s.group)
      for (const k of ['name', 'short', 'what', 'more', 'less', 'tip', 'diagram'] as const) expect(String(s[k]).trim().length, `${s.id}.${k}`).toBeGreaterThan(1)
      expect(s.what.length).toBeGreaterThan(80)
      expect(s.how.length).toBeGreaterThanOrEqual(3)
      expect(s.symptoms.length).toBeGreaterThanOrEqual(3)
      for (const r of s.symptoms) { expect(r.symptom.length).toBeGreaterThan(5); expect(r.fix.length).toBeGreaterThan(5); expect(r.why.length).toBeGreaterThan(5) }
      expect(Object.keys(s.sims).length).toBeGreaterThan(0)
    })
  }
})
