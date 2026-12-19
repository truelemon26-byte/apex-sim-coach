import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PODIUM_TROPHIES, podiumModelForSavedTrophy, podiumPlaceForSavedTrophy } from '../src/shared/career/bundledTrophies'

describe('race and championship trophy models', () => {
  it('maps wins and championship P1 to the 1st model, P2 to the 2nd, P3 to the 3rd', () => {
    expect(podiumPlaceForSavedTrophy({ title: 'Win — Brands Hatch', tier: 'gold' })).toBe(1)
    expect(podiumPlaceForSavedTrophy({ title: 'Champion — Season 2', tier: 'championship' })).toBe(1)
    expect(podiumPlaceForSavedTrophy({ title: '2nd place — Spa', tier: 'silver' })).toBe(2)
    expect(podiumPlaceForSavedTrophy({ title: 'Championship P2 — Season 2', tier: 'silver' })).toBe(2)
    expect(podiumPlaceForSavedTrophy({ title: '3rd place — Monza', tier: 'bronze' })).toBe(3)
    expect(podiumPlaceForSavedTrophy({ title: 'Championship P3 — Season 2', tier: 'bronze' })).toBe(3)
    expect(podiumModelForSavedTrophy({ title: 'Win — Brands Hatch', tier: 'gold' }).file).toBe(PODIUM_TROPHIES[1].file)
    expect(podiumModelForSavedTrophy({ title: 'Championship P2 — Season 1', tier: 'silver' }).file).toBe('trophy_podium-2nd.glb')
    expect(podiumModelForSavedTrophy({ title: 'Championship P3 — Season 1', tier: 'bronze' }).file).toBe('trophy_podium-3rd.glb')
  })

  it('ships the same podium GLBs the Trophy Room uses', () => {
    for (const place of [1, 2, 3] as const) {
      expect(existsSync(join(__dirname, '..', 'resources', 'trophies', PODIUM_TROPHIES[place].file))).toBe(true)
    }
  })
})
