import { describe, expect, it, beforeEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { readFileSync } from 'fs'
import { beginContentScan, contentScanCount, setContentSessionActive, _resetContentGate } from '../src/main/contentGate'
import { contentFingerprint, fingerprintMatches } from '../src/main/contentCache'
import { CarLibraryService } from '../src/main/cars/service'
import { TrackLibraryService } from '../src/main/tracks/service'
import { scanAcContent } from '../src/main/modScan'

describe('content scans stay off while a session is live', () => {
  beforeEach(() => {
    _resetContentGate()
    process.env.APEX_DATA_DIR = mkdtempSync(join(tmpdir(), 'apex-data-'))
  })

  it('refuses car, track and mod scans during a session', async () => {
    setContentSessionActive(true)
    const before = contentScanCount()
    expect(beginContentScan('cars')).toBe(false)
    await new CarLibraryService().rescan([])
    await new TrackLibraryService().rescan([])
    await scanAcContent(null)
    expect(contentScanCount()).toBe(before)
  })

  it('allows a scan when no session is running', () => {
    expect(beginContentScan('cars')).toBe(true)
    expect(contentScanCount()).toBe(1)
  })

  it('invalidates the cache when a content folder mtime changes', async () => {
    const root = mkdtempSync(join(tmpdir(), 'apex-content-'))
    mkdirSync(join(root, 'content', 'cars'), { recursive: true })
    mkdirSync(join(root, 'content', 'tracks'), { recursive: true })
    mkdirSync(join(root, 'content', 'weather'), { recursive: true })
    const first = await contentFingerprint(root)
    expect(fingerprintMatches(first, await contentFingerprint(root))).toBe(true)
    const later = new Date(Date.now() + 5000)
    utimesSync(join(root, 'content', 'cars'), later, later)
    expect(fingerprintMatches(first, await contentFingerprint(root))).toBe(false)
  })

  it('process detection stops while a session is live', () => {
    const src = readFileSync(join(__dirname, '../src/main/telemetry/manager.ts'), 'utf8')
    expect(src).toMatch(/if \(this\.sessionLive\) return/)
    expect(src).toMatch(/if \(!this\.sessionLive\) this\.detectTimer/)
    expect(src).not.toMatch(/sessionLive \? 15000/)
  })

  it('the Lua app reads the career setup at session load, and keeps the 2 Hz damage read', () => {
    const lua = readFileSync(join(__dirname, '../resources/csp-lua/ApexDamagePersist/ApexDamagePersist.lua'), 'utf8')
    expect(lua).toMatch(/loadCareerSetupFile\(\)/)
    const update = lua.slice(lua.indexOf('function apexLoadCareerSetup'), lua.indexOf('function apexLoadCareerSetup') + 1800)
    expect(update).not.toMatch(/io\.fileExists/)
    expect(lua).toMatch(/SCAN_GAP = 0\.50/)
  })

  it('startup waits for the content scan and Settings can rescan', () => {
    const main = readFileSync(join(__dirname, '../src/main/index.ts'), 'utf8')
    expect(main).toMatch(/await refreshContentIfStale\('start-up'\)/)
    expect(main).toMatch(/content:rescan/)
    const settings = readFileSync(join(__dirname, '../src/renderer/src/pages/Settings.tsx'), 'utf8')
    expect(settings).toMatch(/Rescan content/)
  })
})
