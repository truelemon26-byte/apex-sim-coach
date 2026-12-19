import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  DamageTracker, SessionEndMonitor, adaptAiAfterRound, buyCar, buyGarage, careerCarById, emptyCareer, emptyZones, hasDamage, newSeason,
  parseFieldDamage, paceDecision, recordSessionHits, startCareer, STOCK_TRACKS, tx, type CareerState, type FieldHit, type Round, type SessionStandings
} from '../src/shared/career'
import { cspFieldDamagePath, cspLegacyFieldDamagePath, prepareCspDamage, removeLegacyFieldDamage } from '../src/main/ac/cspDamageApp'

const Z = (front = 0, rear = 0, left = 0, right = 0, centre = 0) => ({ front, rear, left, right, centre })
const abarth = careerCarById('hh-abarth500')!

function career(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(tx(st, 100000, 'bonus', 'test funds'), abarth)
  st = { ...st, aiProfile: { level: 84, aggression: 30, base: 84, source: 'tryout', updatedAt: '', history: [] } }
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  st = newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-02-01T10:00:00Z' })
  return st
}

const hit = (name: string, crashed: boolean): FieldHit => ({ index: 1, model: 'ks_alfa', name, front: crashed ? 40 : 0, rear: 0, left: 0, right: 0, crashed })

describe('crashes are kept in practice, qualifying and race', () => {
  it('records the player and a crashed AI car for every session, and a fixture records nothing', () => {
    const st = career()
    const uid = st.cars[0].uid
    const id = st.seasons[0].rounds[0].id
    for (const key of ['practice', 'qualifying', 'race']) {
      const next = recordSessionHits(st, { roundId: id, carUid: uid, key, label: key, player: Z(30), field: [hit('Rival A', true)], at: '2027-02-02T00:00:00Z' })
      const round = next.seasons[0].rounds[0]
      expect(round.sessionDamage?.find((d) => d.key === key)?.zones.front).toBe(30)
      expect(round.fieldDamage?.[0].name).toBe('Rival A')
      expect(round.fieldDamage?.[0].crashed).toBe(true)
      expect(hasDamage(next.cars[0].damage!.zones)).toBe(true)
    }
    const fx = recordSessionHits(st, { roundId: id, carUid: uid, key: 'race', label: 'race', player: Z(80), field: [hit('Rival A', true)], fixture: true })
    expect(fx).toBe(st)
  })

  it('a DNF still keeps the damage that was on the car when the session stopped', () => {
    const st = career()
    const uid = st.cars[0].uid
    const id = st.seasons[0].rounds[0].id
    const entered = { ...st, seasons: st.seasons.map((s) => ({ ...s, rounds: s.rounds.map((r) => r.id === id ? { ...r, status: 'entered' as const } : r) })) }
    const next = recordSessionHits(entered, { roundId: id, carUid: uid, key: 'qualifying', label: 'Qualifying DNF', player: Z(0, 55), field: [hit('Rival B', true)] })
    expect(next.cars[0].damage!.zones.rear).toBe(55)
    expect(next.seasons[0].rounds[0].fieldDamage?.[0].crashed).toBe(true)
  })

  it('a wrecked AI car is left out of the pace sample, so a crash cannot move difficulty by ten seconds', () => {
    const rows: SessionStandings['rows'] = [
      { position: 1, name: 'Wrecked', me: false, best: 140, total: null, laps: 1, gap: 0, status: 'ok' },
      { position: 2, name: 'Healthy', me: false, best: 100, total: null, laps: 3, gap: 20, status: 'ok' },
      { position: 3, name: 'You', me: true, best: 101, total: null, laps: 3, gap: 21, status: 'ok' }
    ]
    const round = {
      id: 'r', index: 1, track: STOCK_TRACKS[0], date: '', fallback: false, status: 'done' as const,
      result: { position: 3, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' as const },
      race: { kind: 'race' as const, laps: [100.5, 101, 101.2].map((time, n) => ({ n: n + 1, time, valid: true, timing: 'official' as const, sessionId: 's', car: 'abarth500', sim: 'ac' as const })), best: 100.5, avg: 101, spread: 1, invalid: 0, cleanRun: 3, total: 300, at: '' },
      standings: [{ key: 'race', kind: 'race' as const, label: 'Race', at: '', source: 'ac-result' as const, timed: false, rows, runs: [], note: '' }],
      fieldDamage: [hit('Wrecked', true)]
    } as Round
    const d = paceDecision(round, 12)
    expect(d.basis).toBe('pace')
    expect(d.detail).not.toMatch(/140\.00/)
    expect(Math.abs(d.gapPct ?? 1)).toBeLessThan(0.03)
    let st = career()
    st = { ...st, seasons: st.seasons.map((s, i) => i ? s : { ...s, rounds: s.rounds.map((r, j) => j ? r : { ...round, id: r.id, track: r.track, index: r.index }) }) }
    const id = st.seasons[0].rounds[0].id
    const adapted = adaptAiAfterRound(st, id)
    expect(Math.abs(adapted.aiProfile!.level - 84)).toBeLessThanOrEqual(4)
  })
})

describe('field damage file stays out of the folder CSP watches', () => {
  const lua = readFileSync(join(__dirname, '..', 'resources', 'csp-lua', 'ApexDamagePersist', 'ApexDamagePersist.lua'), 'utf8')
  it('the path Apex reads is Documents/Assetto Corsa/out, never cfg/extension', () => {
    const docs = join('C:', 'Users', 'Driver', 'Documents', 'Assetto Corsa')
    const out = cspFieldDamagePath(docs)
    expect(out.replace(/\\/g, '/')).toBe(join(docs, 'out', 'apex_field_damage.ini').replace(/\\/g, '/'))
    expect(out.replace(/\\/g, '/')).not.toMatch(/cfg\/extension/)
    expect(cspLegacyFieldDamagePath(docs).replace(/\\/g, '/')).toMatch(/cfg\/extension\/apex_field_damage\.ini$/)
  })
  it('the Lua app writes out/apex_field_damage.ini and never cfg/extension/apex_field_damage.ini', () => {
    expect(lua).toContain('\\\\out\\\\apex_field_damage.ini')
    expect(lua).not.toContain('cfg\\\\extension\\\\apex_field_damage')
    expect(lua).not.toContain('cfg/extension/apex_field_damage')
    expect(lua).toContain('FIELD_WRITE_GAP = 2')
    expect(lua).toContain('function script.shutdown')
    expect(lua).not.toMatch(/fieldNoted/)
  })
  it('a leftover cfg/extension field file is removed before the next launch', async () => {
    const docs = mkdtempSync(join(tmpdir(), 'apex-field-'))
    const legacy = cspLegacyFieldDamagePath(docs)
    mkdirSync(join(legacy, '..'), { recursive: true })
    writeFileSync(legacy, '[FIELD]\nCOUNT=0\n')
    expect(await removeLegacyFieldDamage(docs)).toBe(true)
    expect(existsSync(legacy)).toBe(false)
    expect(await removeLegacyFieldDamage(docs)).toBe(false)
    writeFileSync(legacy, '[FIELD]\n')
    const ac = mkdtempSync(join(tmpdir(), 'apex-ac-'))
    await prepareCspDamage(ac, docs, { tag: { kind: 'hotlap', id: 'h', label: 'h' }, session: 'hotlap', car: { model: 'abarth500', skin: null }, track: { folder: 'magione' }, driverName: 'D', grid: [], aiLevel: 80, weather: '3_clear', timeMin: 600, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 0, fixedSetup: false } as never)
    expect(existsSync(legacy)).toBe(false)
    expect(existsSync(cspFieldDamagePath(docs))).toBe(false)
  })
})

describe('field damage file', () => {
  it('reads AI crashes and ignores the player car (index 0)', () => {
    const ini = [
      '[FIELD]',
      '0_INDEX=0', '0_MODEL=abarth500', '0_NAME=You', '0_FRONT=10', '0_REAR=0', '0_LEFT=0', '0_RIGHT=0', '0_CRASH=0',
      '1_INDEX=1', '1_MODEL=ks_alfa', '1_NAME=Rival A', '1_FRONT=62.5', '1_REAR=0', '1_LEFT=4', '1_RIGHT=0', '1_CRASH=1'
    ].join('\n')
    const cars = parseFieldDamage(ini)
    expect(cars).toHaveLength(1)
    expect(cars[0]).toMatchObject({ index: 1, name: 'Rival A', crashed: true, front: 62.5 })
    expect(parseFieldDamage('')).toEqual([])
  })
})

describe('a crash does not turn a finished session into a DNF', () => {
  it('practice, qualifying and race still finish on the clock or the laps while damage is recorded separately', () => {
    const practice = new SessionEndMonitor({ kind: 'practice' })
    practice.push({ sim: 'ac', time: 1, lap: 1, speed: 20, inPit: false, track: 'magione', car: 'abarth500', paused: false, sessionTimeLeft: 20, flag: 0 })
    expect(practice.state.finished).toBe(false)
    practice.push({ sim: 'ac', time: 2, lap: 1, speed: 0, inPit: true, inPitLane: true, track: 'magione', car: 'abarth500', paused: false, sessionTimeLeft: 0, flag: 0 })
    expect(practice.state.finishedReason).toMatch(/session time up/)
    const race = new SessionEndMonitor({ kind: 'race', laps: 6 })
    const frame = { sim: 'ac' as const, time: 10, lap: 6, speed: 30, inPit: false, track: 'magione', car: 'abarth500', paused: false, sessionTimeLeft: 0, numberOfLaps: 6, flag: 0 as const, simStatus: 2 as const }
    race.push(frame)
    expect(race.state.finished).toBe(false)
    race.push({ ...frame, time: 20, lap: 7 })
    expect(race.state.finished).toBe(true)
    expect(race.state.finishedReason).toMatch(/race distance/)
    const tracker = new DamageTracker()
    tracker.push([80, 0, 0, 0, 0])
    expect(tracker.result()?.front).toBeGreaterThan(0)
    expect(race.state.finished).toBe(true)
    expect(emptyZones().front).toBe(0)
  })
})
