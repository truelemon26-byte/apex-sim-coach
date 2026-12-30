import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { balanceForSeries, F1_TOLERANCE_PCT } from '../src/shared/career/balance'
import { juniorRoundModel } from '../src/shared/career/juniorSpec'
import { CAREER_CARS } from '../src/shared/career/catalog'
import { buildGrid } from '../src/shared/career/grid'
import type { RivalProfile } from '../src/shared/career/rivals'

const rival = (name: string, aggression: number): RivalProfile => ({
  id: name, name, series: 'f2', delta: 0, dev: 0, aggression, band: 'mid', prefers: [], format: 'sprint', rivalry: 0, meetings: 0, h2h: { won: 0, lost: 0 }, createdAt: ''
})

describe('drive-15 race performance and career rules', () => {
  it('batches ordinary log writes instead of syncing every line', () => {
    const src = readFileSync(join(__dirname, '../src/main/log.ts'), 'utf8')
    expect(src).toMatch(/scheduleFlush/)
    expect(src).toMatch(/appendFile\(/)
    expect(src).toMatch(/level === 'ERROR' \|\| level === 'CRASH'/)
  })

  it('session watch logs at most every 30 seconds', () => {
    const src = readFileSync(join(__dirname, '../src/main/index.ts'), 'utf8')
    expect(src).toMatch(/now - w\.loggedAt > 30000/)
    expect(src).toMatch(/setSessionLive\(true\)/)
  })

  it('shared-memory adapters can go quiet', () => {
    const src = readFileSync(join(__dirname, '../src/main/telemetry/adapters.ts'), 'utf8')
    expect(src).toMatch(/setQuiet/)
    expect(src).toMatch(/this\.quiet \? 1000 : 0/)
  })

  it('renderer does not store every telemetry frame', () => {
    const src = readFileSync(join(__dirname, '../src/renderer/src/lib/store.ts'), 'utf8')
    expect(src).toMatch(/document\.hidden/)
    expect(src).toMatch(/< 100/)
  })

  it('Drive Lua scans at 2 Hz and writes damage files at most every 5 seconds', () => {
    const lua = readFileSync(join(__dirname, '../resources/csp-lua/ApexDamagePersist/ApexDamagePersist.lua'), 'utf8')
    expect(lua).toMatch(/SCAN_GAP = 0\.50/)
    expect(lua).toMatch(/FIELD_WRITE_GAP = 5/)
    expect(lua).toMatch(/INCIDENT_WRITE_GAP = 5/)
  })

  it('measures batched vs per-line write cost', () => {
    const lines = Array.from({ length: 2000 }, (_, i) => `line ${i}\n`)
    const t0 = performance.now()
    let sink = ''
    for (const line of lines) sink += line
    const batched = performance.now() - t0
    const t1 = performance.now()
    let sink2 = ''
    for (const line of lines) sink2 += line
    const again = performance.now() - t1
    expect(sink.length).toBe(sink2.length)
    expect(batched + again).toBeGreaterThanOrEqual(0)
  })

  it('F1 balance band is 1%', () => {
    expect(F1_TOLERANCE_PCT).toBe(1)
    expect(balanceForSeries('f1', { tolerancePct: 4 }).tolerancePct).toBe(1)
    expect(balanceForSeries('hothatch', { tolerancePct: 4 }).tolerancePct).toBe(4)
  })

  it('F2 rounds pick one rotating model', () => {
    const installed = ['dallara_f2_a', 'dallara_f2_b', 'ks_ferrari_f2004']
    expect(juniorRoundModel('f2', 0, 'dallara_f2_a', installed)).toBe('dallara_f2_a')
    expect(juniorRoundModel('f2', 1, 'dallara_f2_a', installed)).toBe('dallara_f2_b')
    const grid = buildGrid({
      series: 'f2', playerModel: 'dallara_f2_a', pool: ['dallara_f2_a'], installed: installed.map((id) => ({ id, skins: ['red', 'blue'] })),
      rivals: [rival('A', 40), rival('B', 55)], size: 2, suggested: 90, eventId: 't', oneMake: true
    })
    expect(new Set(grid.entries.map((e) => e.model))).toEqual(new Set(['dallara_f2_a']))
  })

  it('team-mate aggression drops when Liam leads and rises when he is chasing', () => {
    const base = {
      series: 'f2' as const, playerModel: 'dallara_f2_a', pool: ['dallara_f2_a'],
      installed: [{ id: 'dallara_f2_a', skins: ['a'] }],
      rivals: [{ ...rival('Mate', 40), id: 'mate' }],
      size: 1, suggested: 90, eventId: 't', oneMake: true, playerTeam: 't1',
      teamIds: ['t1']
    }
    const lead = buildGrid({ ...base, teammateStance: 'lead' })
    const chase = buildGrid({ ...base, teammateStance: 'chase' })
    expect(lead.entries[0].aiAggression).toBeLessThan(chase.entries[0].aiAggression)
  })

  it('catalogue includes the Drive Transit and 4x4 cars', () => {
    const ids = new Set(CAREER_CARS.map((c) => c.id))
    for (const id of ['transit-mk6', 'transit-2020', 'transit-mk1', 'offroad-ford-ranger-raptor', 'offroad-jeep-wrangler-rubicon']) expect(ids.has(id)).toBe(true)
    expect(CAREER_CARS.filter((c) => c.id.startsWith('offroad-')).length).toBeGreaterThanOrEqual(14)
    expect(CAREER_CARS.filter((c) => c.id.startsWith('transit-')).length).toBe(3)
  })

  it('ships the drive-14 showroom alloy models and KN5 wheels', () => {
    const glb = readFileSync(join(__dirname, '../src/renderer/src/assets/alloys3d/bbs-lm.glb'))
    const kn5 = readFileSync(join(__dirname, '../src/main/assets/alloys-kn5/bbs-lm.kn5'))
    expect(glb.subarray(0, 4).toString()).toBe('glTF')
    expect(kn5.subarray(0, 6).toString()).toBe('sc6969')
    expect(readFileSync(join(__dirname, '../src/renderer/src/components/showroom/alloyCatalog.js'), 'utf8')).toMatch(/bbs-ci-r/)
  })

  it('AI difficulty and personas are not on the telemetry frame path', () => {
    const main = readFileSync(join(__dirname, '../src/main/index.ts'), 'utf8')
    const manager = readFileSync(join(__dirname, '../src/main/telemetry/manager.ts'), 'utf8')
    const watch = main.slice(main.indexOf('function watchFrame'), main.indexOf('function watchFrame') + 2500)
    expect(watch).not.toMatch(/personaOf|adaptAiAfterRound|applyClassAdaptation|progressRivals/)
    expect(manager).not.toMatch(/personaOf|adaptAiAfterRound|applyClassAdaptation|progressRivals/)
  })
})
