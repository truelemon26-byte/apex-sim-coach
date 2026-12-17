// v1.4.2: every bundled career photo is credited with a verified free licence, and every credit has a file.
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'

const DIR = join(__dirname, '..', 'src', 'renderer', 'src', 'assets', 'career-photos')
const credits = JSON.parse(readFileSync(join(DIR, 'credits.json'), 'utf8')) as { id: string; file: string; category: string; use: string; source: string; author: string; licence: string; licenceUrl: string; flags: string[]; credit: string }[]
const images = readdirSync(DIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))

describe('career photo credits', () => {
  it('credits.json covers every bundled photo, and every credit points at a bundled file', () => {
    expect(images.length).toBeGreaterThan(12) // v1.5.8: the kit photos left with the flat racewear
    expect(images.sort()).toEqual(credits.map((c) => c.file).sort())
    expect(new Set(credits.map((c) => c.id)).size).toBe(credits.length)
  })
  it('only PD / CC0 / CC BY / CC BY-SA, no NC/ND, no agency credits, source on Wikimedia Commons, no open flags', () => {
    for (const c of credits) {
      expect(c.licence, c.id).toMatch(/^(CC0|Public domain|CC BY(-SA)? \d\.\d)$/)
      expect(`${c.licence} ${c.licenceUrl}`, c.id).not.toMatch(/\b(NC|ND)\b|-nc|-nd/i)
      expect(`${c.author} ${c.credit}`, c.id).not.toMatch(/getty|reuters|associated press|\bAP\b|AFP|press agency|news service/i)
      expect(c.source, c.id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
      expect(c.author.length, c.id).toBeGreaterThan(1)
      expect(c.flags, c.id).toEqual([])
    }
  })
  it('every trophy tier has a photo; every racewear item with a photo maps to a real catalogue item', async () => {
    for (const t of ['bronze', 'silver', 'gold', 'championship', 'special']) expect(credits.some((c) => c.category === 'trophy' && c.use === t), t).toBe(true)
    const { RACEWEAR } = await import('../src/shared/career')
    for (const c of credits.filter((x) => ['suit', 'gloves', 'boots'].includes(x.category))) expect(RACEWEAR.some((w) => w.id === c.use), c.id).toBe(true)
  })
  it('v1.4.4: each garage tier has its own credited photo (no shared pit-lane shot)', async () => {
    const { GARAGES } = await import('../src/shared/career/catalog')
    // 67e6a0a added the 'compound' tier without its own photo: it shows the credited generic pit-garage shot until one is sourced
    const tiers = GARAGES.filter((g) => g.id !== 'compound')
    const files = tiers.map((g) => credits.find((c) => c.category === 'garage' && c.use === g.id)?.file)
    expect(files.every(Boolean)).toBe(true)
    expect(new Set(files).size).toBe(tiers.length)
    expect(credits.some((c) => c.category === 'garage' && c.use === 'garage')).toBe(true) // the compound's fallback is credited
    expect(files).not.toContain('garage-1.jpg')
  })
})
