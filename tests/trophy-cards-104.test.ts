import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bundledTrophyUrl, podiumModelForSavedTrophy, podiumPlaceForSavedTrophy } from '../src/shared/career/bundledTrophies'

const root = join(__dirname, '..')

describe('Beta 1.0.4 race trophy cards', () => {
  it('maps wins, Championship P2 and 3rd place to the matching podium model', () => {
    expect(podiumPlaceForSavedTrophy({ title: 'Win — Highlands Drift', tier: 'gold' })).toBe(1)
    expect(podiumPlaceForSavedTrophy({ title: 'Championship P2 — Season 1', tier: 'silver' })).toBe(2)
    expect(podiumPlaceForSavedTrophy({ title: '2nd place — Vallelunga Club', tier: 'silver' })).toBe(2)
    expect(podiumPlaceForSavedTrophy({ title: '3rd place — Imola', tier: 'bronze' })).toBe(3)
    expect(podiumModelForSavedTrophy({ title: 'Championship P2 — Season 1', tier: 'silver' }).file).toBe('trophy_podium-2nd.glb')
    expect(podiumModelForSavedTrophy({ title: '3rd place — Imola', tier: 'bronze' }).file).toBe('trophy_podium-3rd.glb')
    expect(bundledTrophyUrl('trophy_podium-1st.glb')).toBe('apexaward://models/trophy_podium-1st.glb')
  })

  it('gives each race trophy card a real width so the viewer is not measured at zero', () => {
    const card = readFileSync(join(root, 'src/renderer/src/components/career/RaceTrophyModel.tsx'), 'utf8')
    expect(card).toMatch(/width:\s*'100%'/)
    expect(card).toMatch(/height:\s*size/)
    const page = readFileSync(join(root, 'src/renderer/src/pages/career/Trophies.tsx'), 'utf8')
    expect(page).toMatch(/justifyContent: 'center', marginBottom: 6, width: '100%'/)
  })

  it('ships Liam\'s 1st, 2nd and 3rd place models at the packaged resources/trophies path', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'resources/trophies/manifest.json'), 'utf8')) as {
      models: Record<string, { bytes: number; sha256: string; source: string }>
    }
    const expected: Record<string, string> = {
      'trophy_podium-1st.glb': 'Meshy_AI_Golden_Victory_Trophy_20261217_texture (2).zip',
      'trophy_podium-2nd.glb': '2nd Place Trophy',
      'trophy_podium-3rd.glb': 'Meshy_AI_Silver_Victory_Trophy_20261217_texture.zip'
    }
    for (const [file, source] of Object.entries(expected)) {
      const path = join(root, 'resources/trophies', file)
      const bytes = readFileSync(path)
      expect(statSync(path).size).toBe(manifest.models[file].bytes)
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(manifest.models[file].sha256)
      expect(manifest.models[file].source).toContain(source)
    }
    const main = readFileSync(join(root, 'src/main/index.ts'), 'utf8')
    expect(main).toContain("app.isPackaged ? [join(process.resourcesPath, 'trophies')]")
    expect(main).toContain("protocol.handle('apexaward'")
    const builder = readFileSync(join(root, 'electron-builder.yml'), 'utf8')
    expect(builder).toMatch(/from: resources\/trophies\n\s+to: trophies/)
  })
})
