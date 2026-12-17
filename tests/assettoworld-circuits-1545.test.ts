import { describe, it, expect } from 'vitest'
import rawMods from '../src/shared/career/data/career-mods.json'
import {
  RECS,
  FLAGGED,
  loadRecommended,
  isAssettoWorldPage,
  isFlagged,
  recTracksFor,
  missingRecTracksForRegion,
  recTrackCountries,
  countryLabel,
  isCompleteCircuit,
  type Area,
  type RecEntry,
  type RegionId
} from '../src/shared/career'

const AREAS: Area[] = ['british', 'european', 'americas', 'middleeast', 'fareast', 'oceania', 'africa']

describe('v1.5.45 Assetto World complete circuits per country', () => {
  const mods = rawMods as RecEntry[]
  const added1545 = mods.filter(
    (m) => m.kind === 'track' && /as of 17 Dec 2026/i.test(m.notes ?? '')
  )

  it('loads career-mods.json cleanly with all 119 new live-verified Assetto World circuits', () => {
    const loaded = loadRecommended()
    expect(loaded.errors).toEqual([])
    expect(added1545.length).toBe(119)

    const seenUrls = new Set<string>()
    for (const entry of added1545) {
      expect(entry.url.startsWith('https://www.assettoworld.com/track/')).toBe(true)
      expect(isAssettoWorldPage(entry.url)).toBe(true)
      expect(isFlagged(entry)).toBe(false)
      expect(entry.country).toMatch(/^[A-Z]{2}$/)
      expect(AREAS).toContain(entry.region)

      const key = entry.url.toLowerCase().replace(/\/$/, '')
      expect(seenUrls.has(key), `Duplicate URL in v1.5.45 additions: ${entry.url}`).toBe(false)
      seenUrls.add(key)

      // Every added circuit must also appear in RECS with normalized country/region
      const rec = RECS.find((r) => r.kind === 'track' && r.url === entry.url)
      expect(rec, `Missing in RECS: ${entry.url}`).toBeDefined()
      expect(rec!.country).toBe(entry.country)
      expect(rec!.region).toBe(entry.region)

      // Every added circuit must pass the complete-circuits-only filter
      const slug = entry.url.split('/track/')[1] ?? ''
      const verdict = isCompleteCircuit({ name: entry.name, folder: slug, type: 'gp' })
      expect(verdict.complete, `${entry.name} failed isCompleteCircuit: ${verdict.reason}`).toBe(true)
    }

    // Zero overlap with flagged list
    const flaggedUrls = new Set(FLAGGED.map((f) => f.url.toLowerCase()))
    for (const u of seenUrls) expect(flaggedUrls.has(u)).toBe(false)
  })

  it('provides multiple complete Assetto World circuit downloads for every career region and 40+ countries', () => {
    const awCircuits = RECS.filter(
      (r) =>
        r.kind === 'track' &&
        !r.stock &&
        isAssettoWorldPage(r.url) &&
        r.seriesId !== 'rally' &&
        r.seriesId !== 'hothatch' &&
        isCompleteCircuit({ name: r.cleanName, folder: r.url.split('/track/')[1] ?? '', type: 'gp' }).complete
    )

    const byArea = new Map<Area, Set<string>>()
    const countries = new Set<string>()
    for (const r of awCircuits) {
      if (r.country) countries.add(r.country)
      if (r.region) {
        const set = byArea.get(r.region) ?? new Set<string>()
        set.add(r.url.toLowerCase())
        byArea.set(r.region, set)
      }
    }

    expect(countries.size).toBeGreaterThanOrEqual(40)
    for (const area of AREAS) {
      const count = byArea.get(area)?.size ?? 0
      expect(count, `Region ${area} has too few Assetto World circuits (${count})`).toBeGreaterThanOrEqual(6)
    }
  })

  it('prioritises missing Assetto World recommended tracks for the selected career region', () => {
    const gt3Tracks = recTracksFor('gt3', [])
    const formulaTracks = recTracksFor('formula', [])
    const touringTracks = recTracksFor('touring', [])

    const checkRegion = (tracks: ReturnType<typeof recTracksFor>, region: RegionId, expectedArea: Area) => {
      const split = missingRecTracksForRegion(tracks, region)
      expect(split.inRegion.length, `Expected in-region tracks for ${region}`).toBeGreaterThan(0)
      for (const r of split.inRegion) expect(r.rec.region).toBe(expectedArea)
      // All in-region items come first in split.all
      expect(split.all.slice(0, split.inRegion.length)).toEqual(split.inRegion)
    }

    checkRegion(gt3Tracks, 'european', 'european')
    checkRegion(gt3Tracks, 'americas', 'americas')
    checkRegion(gt3Tracks, 'fareast', 'fareast')
    checkRegion(gt3Tracks, 'oceania', 'oceania')
    checkRegion(gt3Tracks, 'africa', 'africa')
    checkRegion(formulaTracks, 'middleeast', 'middleeast')
    checkRegion(touringTracks, 'british', 'british')

    const intl = missingRecTracksForRegion(formulaTracks, 'international')
    expect(intl.other).toEqual([])
    expect(intl.inRegion.length).toBe(intl.all.length)
  })

  it('groups recommended tracks by country cleanly for UI filtering', () => {
    const formulaCountries = recTrackCountries(recTracksFor('formula', []))
    expect(formulaCountries.length).toBeGreaterThanOrEqual(15)
    expect(countryLabel('GB')).toBe('United Kingdom')
    expect(countryLabel('ZA')).toBe('South Africa')
    expect(countryLabel('JP')).toBe('Japan')
  })
})
