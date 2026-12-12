// v1.5.6: CSP damage persistence (ApexDamagePersist Lua app: pit repairs off, tyres & fuel only; unrepaired Garage damage loaded
// at session start) and the repair cap (a full repair always costs less than the lowest race win).
import { describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  CAREER_CARS, CSP_DAMAGE_APP_ID, CSP_DAMAGE_NOTE, CUP_PRIZE, DAMAGE_ZONES, EVENT_TIERS, LOWEST_RACE_WIN, REPAIR_COST_CAP, STOCK_TRACKS,
  buyCar, buyGarage, careerCarById, clearedCspDamageState, cspDamageApplies, cspDamageState, damageOf, derivedEngineLife, derivedSuspension, emptyCareer,
  emptyZones, hasDamage, newSeason, parseCspDamageState, recordCarDamage, repairCar, repairQuote, serialiseCspDamageState, specForRound, startCareer, tx, zoneRepairCosts,
  type CareerState, type Zones
} from '../src/shared/career'
import { CSP_DAMAGE_FILES, cspDamageAppDir, cspDamageStatePath, disableCspDamageState, ensureCspDamageApp, prepareCspDamage, readCspDamageState, syncCspDamageAfterSave } from '../src/main/ac/cspDamageApp'
import type { LaunchSpec } from '../src/shared/career/acLaunch'

const LUA = join(__dirname, '..', 'resources', 'csp-lua', CSP_DAMAGE_APP_ID, CSP_DAMAGE_APP_ID + '.lua')
const MANIFEST = join(__dirname, '..', 'resources', 'csp-lua', CSP_DAMAGE_APP_ID, 'manifest.ini')
const Z = (front = 0, rear = 0, left = 0, right = 0, centre = 0): Zones => ({ front, rear, left, right, centre })
const tmp = () => mkdtempSync(join(tmpdir(), 'apex-csp-'))
const abarth = careerCarById('hh-abarth500')!
function career(credits = 100000): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  return buyCar(tx(st, credits, 'bonus', 'test funds'), abarth)
}
const spec = (kind: LaunchSpec['tag']['kind'], carDamage?: LaunchSpec['carDamage']) => ({ tag: { kind, id: 'r1:race', label: 'R1' }, session: 'race', car: { model: 'ABARTH500', skin: null }, track: { folder: 'magione' }, driverName: 'Liam', grid: [], aiLevel: 90, weather: '3_clear', timeMin: 780, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 1, fixedSetup: false, ...(carDamage ? { carDamage } : {}) }) as LaunchSpec

describe('state file (apex_damage.ini)', () => {
  it('serialises the zones, derived suspension / engine life, car model and PIT_REPAIR_DISABLED=1', () => {
    const s = cspDamageState({ carModel: 'KS_Peugeot_106', carUid: 'c1', zones: Z(40, 10, 25, 0, 5), at: '2026-12-12T18:00:00.000Z' })
    const ini = serialiseCspDamageState(s)
    expect(ini).toContain('[APEX_DAMAGE]')
    for (const l of ['ENABLED=1', 'PIT_REPAIR_DISABLED=1', 'CAR_MODEL=ks_peugeot_106', 'CAR_UID=c1', 'FRONT=40', 'REAR=10', 'LEFT=25', 'RIGHT=0', 'CENTRE=5', 'BODY_FULL_KMH=100', 'UPDATED_AT=2026-12-12T18:00:00.000Z']) expect(ini).toContain(l)
    expect(ini).toMatch(/SUSP_FL=0\.\d+/)
    expect(ini).toMatch(/ENGINE_LIFE=\d+/)
    const back = parseCspDamageState(ini)!
    expect(back).toEqual(s)
  })
  it('suspension (0..1 per wheel) follows where the car was hit; engine life (1000 new) falls with front damage', () => {
    const sp = derivedSuspension(Z(80, 0, 60, 0, 0))
    expect(sp.fl).toBeGreaterThan(sp.fr)
    expect(sp.fr).toBeGreaterThan(sp.rr)
    expect(sp.rl).toBeGreaterThan(sp.rr)
    expect(Math.max(...Object.values(derivedSuspension(Z(100, 100, 100, 100, 100))))).toBeLessThanOrEqual(0.9)
    expect(derivedSuspension(emptyZones())).toEqual({ fl: 0, fr: 0, rl: 0, rr: 0 })
    expect(derivedEngineLife(emptyZones())).toBe(1000)
    expect(derivedEngineLife(Z(50))).toBeLessThan(1000)
    expect(derivedEngineLife(Z(100))).toBeLessThan(derivedEngineLife(Z(50)))
    expect(derivedEngineLife(Z(100, 100, 100, 100, 100))).toBeGreaterThanOrEqual(150)
  })
  it('a Garage repair gives a clean zeroed state (1000 engine life) for the same car, pit repairs still disabled', () => {
    const c = clearedCspDamageState(cspDamageState({ carModel: 'abarth500', carUid: 'c1', zones: Z(70, 30, 20, 10, 40) }))
    expect(c.zones).toEqual(emptyZones())
    expect(c.susp).toEqual({ fl: 0, fr: 0, rl: 0, rr: 0 })
    expect(c.engineLife).toBe(1000)
    expect(c).toMatchObject({ carModel: 'abarth500', carUid: 'c1', enabled: true, pitRepairDisabled: true })
    expect(serialiseCspDamageState(c)).toContain('ENGINE_LIFE=1000')
  })
  it('clamps junk input and ignores scuffs below the noise floor', () => {
    const s = cspDamageState({ carModel: 'x', carUid: 'u', zones: { front: 250, rear: -4, left: Number.NaN, right: 0.2, centre: 12.34 } as Zones })
    expect(s.zones).toEqual(Z(100, 0, 0, 0, 12.3))
    expect(parseCspDamageState('garbage')).toBeNull()
  })
  it('only career sessions with your own car apply', () => {
    for (const k of ['weekend', 'stage', 'cup', 'rival']) expect(cspDamageApplies(k)).toBe(true)
    for (const k of ['hotlap', 'freeroam', 'tryout', 'bench', 'challenge', 'programme']) expect(cspDamageApplies(k)).toBe(false)
  })
})

describe('launch spec carries the Garage damage', () => {
  it('specForRound passes the owned car and its unrepaired damage (a FIXTURE starts clean)', () => {
    let st = career()
    st = newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
    st = recordCarDamage(st, st.cars[0].uid, Z(45, 0, 20), 'Qualifying')
    const s = st.seasons[0]
    const ctx = { driverName: 'Liam', installed: [{ id: 'abarth500', skins: ['01_white'], bhp: 135, weightKg: 1035, drivetrain: 'FWD' as const }], weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: '01_white' }
    const { spec: sp } = specForRound(st, s, s.rounds[0], 'race', ctx)
    expect(sp.carDamage).toEqual({ carUid: st.cars[0].uid, zones: damageOf(st.cars[0]) })
    expect(sp.carDamage!.zones.front).toBe(45)
    const fx = specForRound(st, s, s.rounds[0], 'race', { ...ctx, fixture: true }).spec
    expect(fx.carDamage!.zones).toEqual(emptyZones())
  })
})

describe('main process: install the Lua app, write on launch, clear on repair', () => {
  it('installs apps\\lua\\ApexDamagePersist and only rewrites files that changed', async () => {
    const ac = tmp()
    const first = await ensureCspDamageApp(ac)
    expect(first.length).toBe(2)
    expect(readFileSync(join(cspDamageAppDir(ac), CSP_DAMAGE_APP_ID + '.lua'), 'utf8')).toBe(readFileSync(LUA, 'utf8'))
    expect(readFileSync(join(cspDamageAppDir(ac), 'manifest.ini'), 'utf8')).toBe(readFileSync(MANIFEST, 'utf8'))
    expect(await ensureCspDamageApp(ac)).toEqual([])
    writeFileSync(join(cspDamageAppDir(ac), CSP_DAMAGE_APP_ID + '.lua'), '-- old version')
    expect((await ensureCspDamageApp(ac)).length).toBe(1)
  })
  it('a career launch writes ENABLED=1 with the Garage damage before AC starts; other launches leave the app idle', async () => {
    const ac = tmp(), docs = tmp()
    const p = await prepareCspDamage(ac, docs, spec('weekend', { carUid: 'c1', zones: Z(60, 0, 30) }), '2026-12-12T19:00:00.000Z')
    expect(p.installed).toBe(true)
    expect(p.stateFile).toBe(cspDamageStatePath(docs))
    expect(cspDamageStatePath(docs)).toBe(join(docs, 'cfg', 'extension', 'apex_damage.ini'))
    const ini = readFileSync(p.stateFile!, 'utf8')
    for (const l of ['ENABLED=1', 'PIT_REPAIR_DISABLED=1', 'CAR_MODEL=abarth500', 'FRONT=60', 'LEFT=30']) expect(ini).toContain(l)
    const hot = await prepareCspDamage(ac, docs, spec('hotlap'))
    expect(hot.state!.enabled).toBe(false)
    expect(readFileSync(p.stateFile!, 'utf8')).toContain('ENABLED=0')
    expect((await prepareCspDamage(null, docs, spec('weekend'))).installed).toBe(false)
  })
  it('repairing in the Garage zeroes the state file straight away; a part repair lowers just that zone', async () => {
    const ac = tmp(), docs = tmp()
    let st = career()
    const uid = st.cars[0].uid
    st = recordCarDamage(st, uid, Z(50, 20, 0, 10), 'Race')
    await prepareCspDamage(ac, docs, spec('weekend', { carUid: uid, zones: damageOf(st.cars[0]) }))
    expect(await syncCspDamageAfterSave(docs, st)).toBe('unchanged')
    const part = repairCar(st, uid, abarth, ['front'])
    expect(await syncCspDamageAfterSave(docs, part)).toBe('repaired')
    let cur = (await readCspDamageState(docs))!
    expect(cur.zones.front).toBe(0); expect(cur.zones.rear).toBe(20); expect(cur.enabled).toBe(true)
    const full = repairCar(part, uid, abarth)
    expect(hasDamage(damageOf(full.cars[0]))).toBe(false)
    expect(await syncCspDamageAfterSave(docs, full)).toBe('cleared')
    cur = (await readCspDamageState(docs))!
    expect(cur.zones).toEqual(emptyZones()); expect(cur.engineLife).toBe(1000); expect(cur.pitRepairDisabled).toBe(true)
    expect(await syncCspDamageAfterSave(docs, full)).toBe('unchanged')
  })
  it('the session ending switches the app off (ENABLED=0) but keeps the data', async () => {
    const ac = tmp(), docs = tmp()
    await prepareCspDamage(ac, docs, spec('cup', { carUid: 'c1', zones: Z(30) }))
    expect(await disableCspDamageState(docs)).toBe(true)
    const cur = (await readCspDamageState(docs))!
    expect(cur.enabled).toBe(false); expect(cur.zones.front).toBe(30)
    expect(await disableCspDamageState(docs)).toBe(false)
  })
})

describe('ApexDamagePersist.lua', () => {
  const lua = readFileSync(LUA, 'utf8')
  const manifest = readFileSync(MANIFEST, 'utf8')
  it('bundled sources are what the installer writes', () => {
    expect(CSP_DAMAGE_FILES['manifest.ini']).toBe(manifest)
    expect(CSP_DAMAGE_FILES[CSP_DAMAGE_APP_ID + '.lua']).toBe(lua)
  })
  it('runs in the background every frame with its window closed, with an optional status window', () => {
    expect(manifest).toMatch(/\[CORE\]\s*\r?\nLAZY = NONE/)
    expect(manifest).toMatch(/FUNCTION_MAIN = windowMain/)
    expect(lua).toMatch(/function script\.update\(dt\)/)
    expect(lua).toMatch(/function windowMain\(dt\)/)
    expect(lua).toContain('Pit repairs: DISABLED (tyres & fuel allowed)')
  })
  it('uses the CSP physics API verified in the SDK and never touches fuel, tyres or pressures', () => {
    for (const f of ['physics.setCarBodyDamage', 'physics.setSuspensionDamage', 'physics.setCarEngineLife', 'physics.allowed', 'ac.getPitstopSpinners', 'ac.setPitstopSpinnerValue', 'ac.FolderID.ExtCfgUser', 'ac.INIConfig.load', 'ac.getCarID(0)', 'ac.onSessionStart']) expect(lua).toContain(f)
    expect(lua).not.toMatch(/setCarFuel|setTyres|blowTyres|resetCarState|setTyresPressure|setGripDecrease/)
    expect(lua).toMatch(/sp\.type == 'repair'/)
  })
  const luac = spawnSync('luac', ['-v']).status === 0 ? 'luac' : spawnSync('luac5.1', ['-v']).status === 0 ? 'luac5.1' : null
  it.skipIf(!luac)('compiles (luac -p)', () => {
    expect(() => execFileSync(luac!, ['-p', LUA])).not.toThrow()
  })
  const luajit = spawnSync('luajit', ['-v']).status === 0
  it.skipIf(!luajit)('loads Garage damage at session start, never spams, undoes pit repairs and zeroes repair spinners (luajit + mocked CSP API)', () => {
    const dir = tmp()
    copyFileSync(LUA, join(dir, CSP_DAMAGE_APP_ID + '.lua'))
    writeFileSync(join(dir, 'apex_damage.ini'), serialiseCspDamageState({ ...cspDamageState({ carModel: 'ks_peugeot_106', carUid: 'c1', zones: Z(40, 10, 25, 0, 5) }), susp: { fl: 0.3, fr: 0.2, rl: 0.1, rr: 0 }, engineLife: 800 }))
    const out = execFileSync('luajit', [join(__dirname, 'fixtures', 'csp-lua-harness.lua'), dir, join(dir, 'apex_damage.ini')], { encoding: 'utf8' })
    expect(out).toContain('after load: body 40.0 10.0 25.0 0.0 engine 800')
    expect(out).toContain('after pit repair: body 55.0 10.0 25.0 0.0 engine 800')
    expect(out).toMatch(/OK calls/)
  })
})

describe('repair cap: winning a race always pays more than a full repair', () => {
  it('finds the lowest race win across every tier and the one-make cups', () => {
    expect(LOWEST_RACE_WIN).toBe(Math.min(...EVENT_TIERS.map((t) => t.prize[0]), CUP_PRIZE[0]))
    expect(LOWEST_RACE_WIN).toBe(1100)
    expect(REPAIR_COST_CAP).toBeLessThan(LOWEST_RACE_WIN)
  })
  it('a 100%-damaged car (all five zones) costs less than the lowest race win for every career car, gross and net', () => {
    const st = career()
    const own = { damage: { zones: Z(100, 100, 100, 100, 100), updatedAt: '', sessions: 1, log: [] } }
    for (const car of CAREER_CARS) {
      const q = repairQuote(st, own, car)
      expect(q.items.length).toBe(5)
      expect(q.total).toBeLessThan(LOWEST_RACE_WIN)
      expect(q.total).toBeLessThanOrEqual(REPAIR_COST_CAP)
      expect(q.net).toBeLessThan(LOWEST_RACE_WIN)
      const zoneSum = DAMAGE_ZONES.reduce((a, k) => a + repairQuote(st, own, car, [k]).total, 0)
      expect(zoneSum).toBeLessThan(LOWEST_RACE_WIN)
      expect(zoneSum).toBeLessThanOrEqual(q.total)
      const gross = zoneRepairCosts(own.damage.zones, car.price)
      expect(DAMAGE_ZONES.reduce((a, k) => a + gross[k], 0)).toBeLessThanOrEqual(REPAIR_COST_CAP)
    }
  })
  it('zones scale proportionally and cheap repairs are unchanged', () => {
    const big = zoneRepairCosts(Z(100, 100, 100, 100, 100), 500000)
    expect(big.centre).toBeGreaterThan(big.left) // centre's rate (7%) > side (4%)
    const small = zoneRepairCosts(Z(5), 15000)
    expect(small.front).toBe(60) // REPAIR_MIN_ZONE, well under the cap
    expect(zoneRepairCosts(Z(100, 0, 0, 0, 0.1), 2_000_000).rear).toBe(0)
  })
  it('notes the cap and the CSP behaviour for the UI', () => {
    expect(CSP_DAMAGE_NOTE).toMatch(/tyres & fuel only/)
    expect(CSP_DAMAGE_NOTE).toMatch(/until you repair it/)
  })
})
