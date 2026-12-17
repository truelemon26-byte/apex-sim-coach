// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { ENGINE_PARTS, PART_MAX_LEVEL, PERF_STATS, buyCar, buyGarage, carStats, careerCarById, emptyCareer, startCareer, upgradePreview, type OwnedCar } from '../src/shared/career'
import { StatsCard } from '../src/renderer/src/components/career/EngineBay'

const def = careerCarById('hh-abarth500')!
const own = (): OwnedCar => buyCar(buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup'), def).cars[0]

describe('v1.5.9 Garage green upgrade preview', () => {
  it('nothing to preview with no part selected', () => {
    expect(upgradePreview(own(), def, null)).toBeNull()
    expect(upgradePreview(own(), def, undefined)).toBeNull()
  })
  it('every part previews exactly its next level: its own stat goes up by the real carStats difference', () => {
    const o = own()
    for (const p of ENGINE_PARTS) {
      const pv = upgradePreview(o, def, p.id)!
      expect(pv, p.id).not.toBeNull()
      expect(pv.level).toBe(1)
      const after = carStats({ ...o, parts: { ...(o.parts ?? {}), [p.id]: 1 } }, def)
      for (const k of PERF_STATS) expect(pv.delta[k]).toBe(Math.max(0, after.total[k] - carStats(o, def).total[k]))
      expect(pv.delta[p.stat]).toBeGreaterThan(0)
      expect(pv.delta[p.stat]).toBeLessThanOrEqual(p.gainPerLevel)
    }
  })
  it('no preview at the top level', () => {
    const o = own()
    for (const p of ENGINE_PARTS) expect(upgradePreview({ ...o, parts: { ...(o.parts ?? {}), [p.id]: PART_MAX_LEVEL } }, def, p.id)).toBeNull()
  })
  it('paddle-shift conversion previews Acceleration on a stick-shift car only, once', () => {
    const o = own()
    const pv = upgradePreview(o, def, 'paddle', { gearbox: 'h-pattern' })!
    expect(pv.delta.acceleration).toBeGreaterThan(0)
    expect(upgradePreview(o, def, 'paddle', { gearbox: 'paddle' })).toBeNull()
    expect(upgradePreview({ ...o, paddleShiftConverted: true }, def, 'paddle', { gearbox: 'h-pattern' })).toBeNull()
  })
  it('the Performance card shows green +N and a green segment only while previewing', () => {
    const o = own()
    const p = ENGINE_PARTS[0]
    const plain = renderToStaticMarkup(createElement(StatsCard, { own: o, def, gearbox: 'h-pattern' }))
    expect(plain).not.toContain('stat-preview-')
    const html = renderToStaticMarkup(createElement(StatsCard, { own: o, def, gearbox: 'h-pattern', preview: p.id }))
    expect(html).toContain('stat-preview-bar-' + p.stat)
    expect(html).toContain('stat-preview-delta-' + p.stat)
    const maxed = renderToStaticMarkup(createElement(StatsCard, { own: { ...o, parts: { [p.id]: PART_MAX_LEVEL } }, def, gearbox: 'h-pattern', preview: p.id }))
    expect(maxed).not.toContain('stat-preview-')
  })
})
