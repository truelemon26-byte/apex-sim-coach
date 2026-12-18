// v1.5.42 AI field: fresh European / International rosters (promoted drivers kept), style-matched cars, region skill
// steps, the active rival's aggression boost and upgrade parity for the field (car performance only, never AI_LEVEL).
import { describe, expect, it } from 'vitest'
import fixture from './fixtures/laptop-ac-tracks.json'
import { parseTrackLength } from '../src/shared/tracklib/length'
import { trackKey, type TrackEntry } from '../src/shared/tracklib/library'
import {
  RIVAL_NAMES, RIVAL_NAMES_EXTRA, RIVAL_NAMES_EUROPEAN, RIVAL_NAMES_INTERNATIONAL, SERIES, TIER_AI_BASE, activeRivalName, assignStyleCars, buildGrid, buildPool, buildRaceIni, buyCar, buyGarage,
  careerAiLevel, careerCarById, emptyCareer, endSeason, ensureRoster, fieldReliefPct, fieldSetupFor, followersFor, newSeason, parseIni, poolForSeries, regionAiStep, rivalNamePool, specForRound,
  startCareer, suggestedAiLevel, RIVAL_AGGRESSION_BOOST, type CareerState, type InstalledAcCar, type SeriesId
} from '../src/shared/career'

const entries: TrackEntry[] = fixture.tracks.map((t) => {
  const len = parseTrackLength(t.length)
  return {
    key: trackKey('ac', t.folder, t.layout ?? undefined), sim: 'ac', name: t.name, folder: t.folder, layout: t.layout ?? undefined, source: t.kunos ? 'scanned' : 'mod',
    isMod: !t.kunos, author: t.author ?? undefined, lengthM: len.m, lengthRaw: len.raw, country: t.country ?? undefined,
    tags: t.tags ?? undefined, description: t.description ?? undefined, pitboxes: parseInt(String(t.pitboxes ?? ''), 10) || undefined,
    aiLine: /^dm_/.test(t.folder) ? undefined : `${t.folder}/ai/fast_lane.ai`, aliases: []
  } as TrackEntry
})
const pool = buildPool(entries)
const installedTracks = pool.filter((t) => t.sim === 'ac' && entries.some((e) => e.key === t.key))
const series = (id: SeriesId) => SERIES.find((s) => s.id === id)!
const car = careerCarById('hh-abarth500')!
const tracksIn = (r: 'british' | 'european' | 'international') => poolForSeries(series('hothatch'), installedTracks, ['ac'], r).tracks

function britishDone(): { st: CareerState; carUid: string } {
  let st = buyGarage({ ...startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), credits: 10_000_000, licences: ['club', 'national', 'international'] as never }, 'workshop')
  st = buyCar(st, car)
  const carUid = st.cars[0].uid
  st = newSeason(st, { series: 'hothatch', car, carUid, tier: 1, tracks: tracksIn('british'), fallback: false, level: 'semipro', startDate: '2027-02-01', region: 'british' })
  return { st, carUid }
}

/** Settle every round of the current season with the player winning, so the season counts (promotion needs a real result). */
function settleAll(st: CareerState): CareerState {
  const id = st.seasons.at(-1)!.id
  return { ...st, seasons: st.seasons.map((s) => s.id !== id ? s : {
    ...s, points: 999, rivals: s.rivals.map((rv, j) => ({ ...rv, points: 300 - j * 10 })),
    rounds: s.rounds.map((r) => ({ ...r, status: 'done' as const, result: { position: 1, points: 25, prize: 500, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: true } as never }))
  }) }
}

describe('fresh European and International rosters', () => {
  it('each away region has its own 30 fictional names, none shared with the home pool or each other', () => {
    const home = new Set([...RIVAL_NAMES, ...RIVAL_NAMES_EXTRA])
    expect(new Set(RIVAL_NAMES_EUROPEAN).size).toBe(30)
    expect(new Set(RIVAL_NAMES_INTERNATIONAL).size).toBe(30)
    for (const n of [...RIVAL_NAMES_EUROPEAN, ...RIVAL_NAMES_INTERNATIONAL]) { expect(home.has(n), n).toBe(false); expect(n).not.toMatch(/^Liam\b/) }
    expect(RIVAL_NAMES_EUROPEAN.some((n) => RIVAL_NAMES_INTERNATIONAL.includes(n))).toBe(false)
    expect(rivalNamePool('british').main).toEqual(RIVAL_NAMES)
    expect(rivalNamePool('european').main).toEqual(RIVAL_NAMES_EUROPEAN.slice(0, 15))
    expect(rivalNamePool('international').extra).toEqual(RIVAL_NAMES_INTERNATIONAL.slice(15))
  })
  it('British → European → International: a new field each time, the promoted racers carried up', () => {
    const { st: s0, carUid } = britishDone()
    const brit = s0.seasons.at(-1)!
    const afterBrit = endSeason(settleAll(s0), brit.id, '2027-05-01T00:00:00Z')
    expect(afterBrit.ladder?.region).toBe('european')
    const fol1 = followersFor(afterBrit, 1).map((d) => d.name)
    expect(fol1.length).toBe(3)
    const eu = newSeason(afterBrit, { series: 'hothatch', car, carUid, tier: 1, tracks: tracksIn('european'), fallback: false, level: 'semipro', startDate: '2027-06-01', region: 'european' })
    const euS = eu.seasons.at(-1)!
    const euNames = euS.rivals.map((r) => r.name)
    expect(euS.region).toBe('european')
    for (const n of fol1) expect(euNames).toContain(n)
    const fresh = euNames.filter((n) => !fol1.includes(n))
    expect(fresh.length).toBe(euNames.length - fol1.length)
    for (const n of fresh) expect(RIVAL_NAMES_EUROPEAN).toContain(n)
    // nobody from the British field except the promoted three
    const britNames = new Set(brit.rivals.map((r) => r.name))
    expect(euNames.filter((n) => britNames.has(n)).sort()).toEqual([...fol1].sort())

    const afterEu = endSeason(settleAll(eu), euS.id, '2027-09-01T00:00:00Z')
    expect(afterEu.ladder?.region).toBe('international')
    const fol2 = followersFor(afterEu, 1).map((d) => d.name)
    const intl = newSeason(afterEu, { series: 'hothatch', car, carUid, tier: 1, tracks: tracksIn('international'), fallback: false, level: 'semipro', startDate: '2027-10-01', region: 'international' })
    const inS = intl.seasons.at(-1)!
    const inNames = inS.rivals.map((r) => r.name)
    for (const n of fol2.slice(0, inNames.length)) expect(inNames).toContain(n)
    for (const n of inNames.filter((x) => !fol2.includes(x))) expect(RIVAL_NAMES_INTERNATIONAL).toContain(n)
    const euSet = new Set(euNames)
    for (const n of inNames.filter((x) => euSet.has(x))) expect(fol2).toContain(n)
  })
})

describe('AI skill steps up at European and again at International', () => {
  it('suggested and try-out based levels: British 0, European +2, International +4, at every tier', () => {
    expect(regionAiStep('british')).toBe(0); expect(regionAiStep('european')).toBe(2); expect(regionAiStep('international')).toBe(4); expect(regionAiStep(undefined)).toBe(0)
    for (let tier = 1; tier <= 4; tier++) {
      const b = suggestedAiLevel(tier, 'street', 'british'), e = suggestedAiLevel(tier, 'street', 'european'), i = suggestedAiLevel(tier, 'street', 'international')
      expect(b).toBe(TIER_AI_BASE[tier - 1]); expect(e).toBe(b + 2); expect(i).toBe(b + 4)
      const st = { aiProfile: { level: 85, aggression: 30, base: 85, source: 'tryout', updatedAt: '', history: [] } } as unknown as CareerState
      expect(careerAiLevel(st, tier, 'street', 'european')).toBe(careerAiLevel(st, tier, 'street', 'british') + 2)
      expect(careerAiLevel(st, tier, 'street', 'international')).toBe(careerAiLevel(st, tier, 'street', 'british') + 4)
    }
  })
})

const names = ['Henrik Aalto', 'Matteo Ferraro', 'Camille Durand', 'Jonas Weber', 'Lucía Navarro', 'Pieter de Graaf', 'Anouk Visser', 'Tomasz Kowal']
const roster = () => ensureRoster(emptyCareer(), 'hothatch', names).rivalRoster!.filter((p) => p.series === 'hothatch')
const cars: InstalledAcCar[] = [
  { id: 'car_power', skins: ['a', 'b'], bhp: 220, weightKg: 1250 },
  { id: 'car_light', skins: ['a', 'b'], bhp: 150, weightKg: 900 },
  { id: 'car_pw', skins: ['a', 'b'], bhp: 200, weightKg: 1000 },
  { id: 'car_mid', skins: ['a', 'b'], bhp: 180, weightKg: 1100 }
]
const base = { series: 'hothatch' as SeriesId, playerModel: 'car_mid', pool: cars.map((c) => c.id), installed: cars, size: names.length, suggested: 88, eventId: 'e1', balance: { enabled: false } as never }

describe('the active rival races harder while he is the rival', () => {
  it('activeRivalName = highest rivalry met at least once; nobody before a meeting', () => {
    const r = roster()
    expect(activeRivalName(r)).toBeNull()
    const met = r.map((p, i) => ({ ...p, meetings: i < 3 ? 2 : 0, rivalry: i === 2 ? 70 : i < 3 ? 20 : 99 }))
    expect(activeRivalName(met)).toBe(r[2].name)
  })
  it('boosted AI_AGGRESSION above every other driver; AI_LEVEL unchanged; back to normal once not the rival', () => {
    const rv = roster()
    const calm = [...rv].sort((a, b) => a.aggression - b.aggression)[0]
    const plain = buildGrid({ ...base, rivals: rv })
    const hot = buildGrid({ ...base, rivals: rv, rivalName: calm.name })
    const e = hot.entries.find((x) => x.driverName === calm.name)!
    expect(e.rival).toBe(true)
    for (const o of hot.entries.filter((x) => x !== e)) expect(e.aiAggression).toBeGreaterThan(o.aiAggression)
    expect(e.aiAggressionRaw!).toBeGreaterThanOrEqual(plain.entries.find((x) => x.driverName === calm.name)!.aiAggressionRaw! + RIVAL_AGGRESSION_BOOST - 0)
    expect(hot.entries.map((x) => x.aiLevel)).toEqual(plain.entries.map((x) => x.aiLevel))
    // everyone else is untouched, and with no rival the boost is gone
    expect(hot.entries.filter((x) => x !== e).map((x) => x.aiAggression)).toEqual(plain.entries.filter((x) => x.driverName !== calm.name).map((x) => x.aiAggression))
    expect(plain.entries.some((x) => x.rival)).toBe(false)
  })
})

describe('style-matched cars in European / International grids', () => {
  it('each style gets the car that suits it; cars spread before any repeat', () => {
    const pick = assignStyleCars(['topSpeed', 'handling', 'acceleration', 'balanced'], cars.map((c) => ({ model: c.id, bhp: c.bhp, weightKg: c.weightKg })))
    expect(pick).toEqual(['car_power', 'car_light', 'car_pw', 'car_mid'])
    const eight = assignStyleCars(Array(8).fill('topSpeed'), cars.map((c) => ({ model: c.id, bhp: c.bhp, weightKg: c.weightKg })))
    for (const m of cars.map((c) => c.id)) expect(eight.filter((x) => x === m).length).toBe(2)
  })
  it('buildGrid with styleCars: every driver has a style + car bias, all 4 cars used, AI levels unchanged', () => {
    const rv = roster()
    const plain = buildGrid({ ...base, rivals: rv })
    const styled = buildGrid({ ...base, rivals: rv, styleCars: true })
    expect(new Set(styled.entries.map((e) => e.model)).size).toBe(4)
    expect(styled.entries.every((e) => e.style && e.carBias)).toBe(true)
    expect(styled.entries.map((e) => e.aiLevel)).toEqual(plain.entries.map((e) => e.aiLevel))
  })
  it('fieldSetupFor turns style cars on only for European / International seasons', () => {
    const st = emptyCareer()
    expect(fieldSetupFor(st, { region: 'european', carUid: 'x' }, 0).styleCars).toBe(true)
    expect(fieldSetupFor(st, { region: 'international', carUid: 'x' }, 0).styleCars).toBe(true)
    expect(fieldSetupFor(st, { region: 'british', carUid: 'x' }, 0).styleCars).toBe(false)
  })
})

describe('upgrade parity: the field keeps up with your power parts, AI skill never moves', () => {
  it('similar but not identical relief per style, never more than yours', () => {
    expect([fieldReliefPct(4, 'topSpeed'), fieldReliefPct(4, 'acceleration'), fieldReliefPct(4, 'balanced'), fieldReliefPct(4, 'handling')]).toEqual([4, 4, 3, 3])
    expect([fieldReliefPct(1, 'topSpeed'), fieldReliefPct(1, 'balanced'), fieldReliefPct(1, 'handling')]).toEqual([1, 1, 0])
    expect(fieldReliefPct(0, 'topSpeed')).toBe(0)
    for (const r of [1, 2, 3, 4]) for (const b of ['topSpeed', 'acceleration', 'balanced', 'handling'] as const) expect(fieldReliefPct(r, b)).toBeLessThanOrEqual(r)
  })
  it('player relief changes AI car RESTRICTOR in race.ini, never AI_LEVEL; one-make stays 0/0', () => {
    const rv = roster()
    const g0 = buildGrid({ ...base, rivals: rv })
    const g4 = buildGrid({ ...base, rivals: rv, playerReliefPct: 4 })
    expect(g4.entries.map((e) => e.aiLevel)).toEqual(g0.entries.map((e) => e.aiLevel))
    expect(g4.entries.every((e) => (e.fieldReliefPct ?? 0) >= 3 && (e.fieldReliefPct ?? 0) <= 4)).toBe(true)
    // a real launch spec, then the field with and without the player's parts
    const { st } = britishDone()
    const s = st.seasons.at(-1)!
    const { spec } = specForRound(st, s, s.rounds[0], 'race', { driverName: 'L', installed: [], weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null })
    const ini0 = parseIni(buildRaceIni({ ...spec, grid: g0.entries, stageRestrictorPct: 12 }))
    const ini4 = parseIni(buildRaceIni({ ...spec, grid: g4.entries, stageRestrictorPct: 12, playerPartsReliefPct: 4 }))
    g4.entries.forEach((e, i) => {
      const k = `CAR_${i + 1}`
      expect(Number(ini0[k].AI_LEVEL)).toBe(Number(ini4[k].AI_LEVEL))
      expect(Number(ini4[k].RESTRICTOR)).toBe(12 - (e.fieldReliefPct ?? 0))
      expect(Number(ini0[k].RESTRICTOR)).toBe(12)
    })
    const one = parseIni(buildRaceIni({ ...spec, grid: g4.entries, stageRestrictorPct: 12, oneMake: true }))
    expect(Object.keys(one).filter((k) => /^CAR_\d+$/.test(k)).every((k) => Number(one[k].RESTRICTOR) === 0 && Number(one[k].BALLAST) === 0)).toBe(true)
  })
})
