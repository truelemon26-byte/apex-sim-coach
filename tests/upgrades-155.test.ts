// v1.5.5: Peugeot 106 AI braking/cornering, damage that survives AC zeroing carDamage, pinned car colour, Dealership
// selling at 50%, and Stage upgrades = more power for the whole field instead of stronger AI.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  AI_AGGRESSION_FLOOR, DamageTracker, STAGE_AI, STAGE_AI_BONUS, STAGE_RESTRICTOR, STAGE_RIVAL_PACE, STOCK_TRACKS, aiAggressionCap, buildRaceIni, buyCar, buyGarage,
  careerAiLevel, careerCarById, combineRestrictor, emptyCareer, mergeZones, newSeason, parseIni, pinSkin, resolvePlayerSkin, safeAiAggression, safeBalance,
  sellBlocker, sellCar, sellValue, specForRound, stagePower, stageRestrictorFor, startCareer, suggestedAiLevel, tx, upgradeCar, zonesFromAc,
  type CareerState, type Stage
} from '../src/shared/career'

const abarth = careerCarById('hh-abarth500')!
function owned(credits = 100000): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = buyCar(tx(st, credits, 'bonus', 'test funds'), abarth)
  return st
}
function season(stage: Stage = 'street') {
  let st = owned()
  st = newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  st = { ...st, cars: st.cars.map((c) => ({ ...c, stage })) }
  const s = st.seasons[0]
  const round = { ...s.rounds[0], stage }
  return { st, s, round }
}
const installed = [{ id: 'abarth500', skins: ['01_white', '02_black', '03_blue', '04_red'], bhp: 135, weightKg: 1035, drivetrain: 'FWD' as const }]

describe('#1 AI racecraft: confident, not cautious, progressive braking', () => {
  it('maps every rival into a band with a floor of 25 instead of clamping to 5..22', () => {
    const light = { model: 'dj_peugeot_106_rallye_s2_1996', trackType: 'gp' as const }
    expect(safeAiAggression(0, light)).toBe(AI_AGGRESSION_FLOOR)
    expect(safeAiAggression(5, light)).toBeGreaterThanOrEqual(25)
    expect(safeAiAggression(100, light)).toBe(aiAggressionCap(light).cap)
    expect(safeAiAggression(80, light)).toBeGreaterThan(safeAiAggression(20, light)) // field keeps its order
    expect(aiAggressionCap(light).cap).toBeLessThanOrEqual(55)
  })
  it('race.ini for a 106 grid never writes the 1.5.4 "cautious" values (5..22)', () => {
    const { st, s, round } = season()
    const { spec } = specForRound(st, s, round, 'race', { driverName: 'Liam', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: '01_white' })
    const ini = parseIni(buildRaceIni(spec))
    const aggr = Object.keys(ini).filter((k) => /^CAR_[1-9]/.test(k)).map((k) => Number(ini[k].AI_AGGRESSION))
    expect(aggr.length).toBeGreaterThan(0)
    for (const a of aggr) expect(a).toBeGreaterThanOrEqual(25)
  })
})

describe('#2 damage survives AC zeroing carDamage on return to pits', () => {
  it('keeps the peak after AC zeroes the zone at session end', () => {
    const t = new DamageTracker()
    t.push([0, 0, 0, 0, 0]); t.push([35, 0, 12, 0, 0]); t.push([0, 0, 0, 0, 0])
    expect(t.result()).toMatchObject({ front: 35, left: 12 })
  })
  it('banks each stint: crash, return to pits (reset), crash again = both counted, capped at 100', () => {
    const t = new DamageTracker()
    t.push([40, 0, 0, 0, 0]); t.push([0, 0, 0, 0, 0]); t.push([30, 10, 0, 0, 0])
    expect(t.result()!.front).toBe(70); expect(t.result()!.rear).toBe(10); expect(t.resets).toBe(1)
    t.push([0, 0, 0, 0, 0]); t.push([80, 0, 0, 0, 0])
    expect(t.result()!.front).toBe(100)
  })
  it('no frames = null (no telemetry), and the two trackers merge per zone', () => {
    expect(new DamageTracker().result()).toBeNull()
    expect(mergeZones(zonesFromAc([20, 0, 0, 0, 0]), zonesFromAc([5, 0, 30, 0, 0]))).toMatchObject({ front: 20, left: 30 })
    expect(mergeZones(null, null)).toBeNull()
  })
  it('the Windows build bundles koffi\'s win32-x64 native module (shared memory)', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
    expect(pkg.scripts['dist:win']).toBe('node scripts/dist-win.mjs')
    expect(readFileSync('scripts/dist-win.mjs', 'utf8')).toMatch(/ensure-win-natives\.mjs[\s\S]*electron-builder[\s\S]*verify-win-build\.mjs/)
    expect(readFileSync('electron-builder.yml', 'utf8')).toMatch(/"\*\*\/node_modules\/@koromix\/\*\*"/)
  })
})

describe('#3 the purchased car keeps one AC skin', () => {
  it('pins a deterministic skin (never empty, never random) and keeps it', () => {
    const skins = ['04_red', '01_white', '03_blue', '02_black']
    const a = resolvePlayerSkin({ current: null, available: skins })
    expect(a).toMatchObject({ skin: '01_white', changed: true, reason: 'first' })
    expect(resolvePlayerSkin({ current: '03_blue', available: skins })).toMatchObject({ skin: '03_blue', changed: false })
    expect(resolvePlayerSkin({ current: null, available: skins, colourHex: '#1e3cc8' }).skin).toBe('03_blue')
  })
  it('pinSkin stores it for free and every launch path writes it to [RACE] and [CAR_0] SKIN=', () => {
    const { st, s, round } = season()
    const pinned = pinSkin(st, st.cars[0].uid, '03_blue')
    expect(pinned.credits).toBe(st.credits)
    expect(pinned.cars[0]).toMatchObject({ activeSkin: '03_blue', skins: ['03_blue'] })
    for (const kind of ['practice', 'qualifying', 'race'] as const) {
      const { spec, grid } = specForRound(pinned, s, round, kind, { driverName: 'Liam', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: pinned.cars[0].activeSkin })
      const ini = parseIni(buildRaceIni(spec))
      expect(ini.RACE.SKIN).toBe('03_blue'); expect(ini.CAR_0.SKIN).toBe('03_blue')
      expect(grid.entries.slice(0, 3).every((e) => e.skin !== '03_blue')).toBe(true) // AI use the other colours first
    }
  })
})

describe('#4 Dealership selling at 50%', () => {
  it('pays 50% of the purchase price (+50% of upgrades), records a sale and empties the bay', () => {
    let st = owned()
    const uid = st.cars[0].uid
    expect(sellValue(st.cars[0], abarth).total).toBe(Math.round(abarth.price * 0.5))
    st = upgradeCar(st, uid, abarth)
    const q = sellValue(st.cars[0], abarth)
    expect(q.upgradeValue).toBe(Math.round(q.upgradesSpent * 0.5))
    const before = st.credits
    const sold = sellCar(st, uid, abarth)
    expect(sold.credits).toBe(before + q.total)
    expect(sold.ledger.find((e) => e.kind === 'sale')).toMatchObject({ kind: 'sale', amount: q.total })
    expect(sold.cars).toHaveLength(0); expect(sold.activeCar).toBeNull()
  })
  it('reassigns the active car and refuses to sell the season car', () => {
    let st = buyGarage(owned(), 'unit')
    st = buyCar(st, careerCarById('hh-abarth500')!)
    const [a, b] = st.cars.map((c) => c.uid)
    st = { ...st, activeCar: a }
    expect(sellCar(st, a, abarth).activeCar).toBe(b)
    const { st: ss } = season()
    expect(sellBlocker(ss, ss.cars[0].uid)).toMatch(/current season/)
    expect(() => sellCar(ss, ss.cars[0].uid, abarth)).toThrow(/current season/)
  })
})

describe('#5 Stage 2 / Stage 3: more power for the whole field, no AI increase', () => {
  it('no AI uplift from any stage', () => {
    expect(Object.values(STAGE_AI_BONUS).every((v) => v === 0)).toBe(true)
    expect(new Set(Object.values(STAGE_AI)).size).toBe(1)
    expect(Object.values(STAGE_RIVAL_PACE).every((v) => v === 1)).toBe(true)
    expect(suggestedAiLevel(1, 'race')).toBe(suggestedAiLevel(1, 'street'))
    const st = { aiProfile: { level: 84, aggression: 24, base: 84, source: 'tryout' as const, updatedAt: '', history: [] } }
    expect(careerAiLevel(st, 1, 'stage2')).toBe(careerAiLevel(st, 1, 'street'))
    expect(careerAiLevel(st, 1, 'race')).toBe(careerAiLevel(st, 1, 'street'))
  })
  it('power ladder: Street 12% → Stage 1 8% → Stage 2 4% → Stage 3 0% restrictor, bhp rises', () => {
    expect(STAGE_RESTRICTOR).toEqual({ street: 12, stage1: 8, stage2: 4, race: 0 })
    expect(stagePower(103, 'street').bhp).toBe(91)
    expect(stagePower(103, 'stage2').bhp).toBe(99)
    expect(stagePower(103, 'race').bhp).toBe(103)
    expect(stagePower(103, 'race').gainVsStreetPct).toBeGreaterThan(13)
    expect(stageRestrictorFor('stage2', { variantUsed: true })).toBe(0)
    expect(combineRestrictor(12, 12)).toBe(23)
    expect(safeBalance(0, 12, false, null, 4).RESTRICTOR).toBe(16)
    expect(safeBalance(0, 0, true, null, 12).RESTRICTOR).toBe(0) // one-make cup stays stock
  })
  it('race.ini: the player and every AI car run the same stage restrictor; AI_LEVEL unchanged by the stage', () => {
    const lv: Record<string, number[]> = {}
    for (const stage of ['street', 'stage2', 'race'] as Stage[]) {
      const { st, s, round } = season(stage)
      const { spec } = specForRound(st, s, round, 'race', { driverName: 'Liam', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: '01_white' })
      const ini = parseIni(buildRaceIni(spec))
      const cars = Object.keys(ini).filter((k) => /^CAR_\d+$/.test(k))
      expect(cars.length).toBeGreaterThan(1)
      for (const k of cars) expect(Number(ini[k].RESTRICTOR)).toBe(STAGE_RESTRICTOR[stage])
      lv[stage] = cars.filter((k) => k !== 'CAR_0').map((k) => Number(ini[k].AI_LEVEL))
      expect(spec.stageRestrictorPct).toBe(STAGE_RESTRICTOR[stage])
    }
    expect(lv.stage2).toEqual(lv.street); expect(lv.race).toEqual(lv.street)
  })
})
