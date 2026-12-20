import { describe, expect, it } from 'vitest'
import {
  AC_AI_MAX, AC_AI_MIN, AC_LAP_FRACTION_PER_POINT, AI_ADAPT_STEP, AI_ANCHOR_RANGE, AI_CALIBRATION_STEP, AI_CATCHUP_GAP, AI_CATCHUP_STEP, AI_SPIKE_GAP, AI_TRIM_MAX, AI_TRIM_MIN,
  FRONT_LEAD_MAX, BACK_LAG_MAX, ZTA_FRACTION_PER_POINT, adaptAiAfterRound, aiLevelFor, aiPointSeconds, anchoredLevel, applyClassAdaptation,
  buildGrid, buildRaceIni, buyCar, buyGarage, careerAiLevel, careerCarById, clampToField, cleanPace, difficultyReport, emptyCareer, ensureRoster,
  gridAiLevel, newSeason, paceDecision, parseIni, playedLevel, relatedSeries, seedClassLevel, setClassLock, setClassTrim, smoothStep, startCareer,
  top3Edge, RIVAL_NAMES, STOCK_TRACKS, type CareerState, type ClassAi, type RivalProfile, type Round, type SessionStandings
} from '../src/shared/career'
import type { LaunchSpec } from '../src/shared/career/acLaunch'

// Beta 1.0.8 formula, kept here so the regression is explicit:
//   centre = clamp(level + (tier − 1) + regionStep, 70, 92)
//   regionStep = 4 for International, front runners then sat up to +4 above that centre.
//   One AC point ≈ 0.7% of a lap ≈ 1 s on a 2:20 lap, so +10 points ≈ 10 seconds.
const oldCentre = (level: number, tier: number, regionStep: number) => Math.max(70, Math.min(92, Math.round(level + (tier - 1) + regionStep)))

const profile = (level: number, base = level, extra: Partial<CareerState['aiProfile']> = {}): CareerState['aiProfile'] => ({
  level, aggression: 30, base, source: 'tryout', updatedAt: '', history: [], ...extra
})

describe('the 1.0.8 ten-second spike is gone', () => {
  it('documents the old stack: tier 4 International on a ratcheted level was about ten seconds', () => {
    const centre = oldCentre(92, 4, 4)
    const leader = centre + 4
    expect(centre).toBe(92)
    expect(leader - 84).toBeGreaterThanOrEqual(10)
    expect(aiPointSeconds(leader - 84, 143)).toBeGreaterThanOrEqual(10)
    // The replacement: 1 AC point is 0.7%, and ZtA's 8-point cap (8 × 0.18%) is 2 AC points.
    expect(AI_ADAPT_STEP * AC_LAP_FRACTION_PER_POINT).toBeCloseTo(8 * ZTA_FRACTION_PER_POINT, 2)
  })

  it('tier and region no longer add points, and an inflated save is pulled back to the try-out band', () => {
    const fair = { aiProfile: profile(84) } as CareerState
    expect(careerAiLevel(fair, 1, 'street', 'british')).toBe(84)
    expect(careerAiLevel(fair, 4, 'street', 'international')).toBe(84)
    expect(careerAiLevel(fair, 4, 'race', 'european', 'gt3')).toBe(84)
    const inflated = { aiProfile: profile(92, 84) } as CareerState
    expect(anchoredLevel(inflated.aiProfile!)).toBe(84 + AI_ANCHOR_RANGE)
    expect(careerAiLevel(inflated, 4, 'street', 'international', 'hothatch')).toBe(84 + AI_ANCHOR_RANGE)
    const leader = careerAiLevel(inflated, 4, 'street', 'international', 'hothatch') + FRONT_LEAD_MAX
    expect(leader - 84).toBeLessThanOrEqual(AI_ANCHOR_RANGE + FRONT_LEAD_MAX)
    expect(aiPointSeconds(leader - 84, 160)).toBeLessThan(6)
    expect(aiPointSeconds(FRONT_LEAD_MAX, 143)).toBeLessThan(3)
    expect(aiPointSeconds(AI_ADAPT_STEP, 143)).toBeLessThan(3)
  })

  it('the fastest AI on a grid stays within the leader cap, including an old +6 delta and style pace', () => {
    const st = ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, 8))
    const rivals = st.rivalRoster!.map((p) => ({
      ...p,
      delta: p.band === 'front' ? 8 : p.delta,
      dev: 3,
      prog: { pace: 8, racecraft: 12, consistency: 10, races: 30, podiums: 4, wins: 2, seasonStart: 0 }
    }))
    for (const p of rivals) {
      expect(aiLevelFor(p, 85, 'evt')).toBeGreaterThanOrEqual(85 - BACK_LAG_MAX)
      expect(aiLevelFor(p, 85, 'evt')).toBeLessThanOrEqual(85 + FRONT_LEAD_MAX)
      expect(gridAiLevel(p, 85, 'evt', 1)).toBeLessThanOrEqual(85 + FRONT_LEAD_MAX)
    }
    const grid = buildGrid({
      series: 'hothatch', playerModel: 'abarth500', pool: ['abarth500'],
      installed: [{ id: 'abarth500', skins: ['a', 'b'] }], rivals, size: rivals.length, suggested: 85, eventId: 'evt', oneMake: true
    })
    const levels = grid.entries.map((e) => e.aiLevel)
    expect(Math.max(...levels)).toBeLessThanOrEqual(85 + FRONT_LEAD_MAX)
    expect(Math.min(...levels)).toBeGreaterThanOrEqual(Math.max(AC_AI_MIN, 85 - BACK_LAG_MAX))
    expect(levels.every((n) => n >= AC_AI_MIN && n <= AC_AI_MAX)).toBe(true)
    const spec: LaunchSpec = {
      tag: { kind: 'weekend', id: 'r', label: 'R' }, session: 'race', car: { model: 'abarth500', skin: 'a' },
      track: { folder: 'magione', layout: null }, driverName: 'Driver', grid: grid.entries, aiLevel: 85, laps: 6,
      weather: '3_clear', timeMin: 14 * 60, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 1, fixedSetup: false
    }
    const ini = parseIni(buildRaceIni(spec))
    const ai = Object.keys(ini).filter((k) => /^CAR_[1-9]/.test(k)).map((k) => Number(ini[k].AI_LEVEL))
    expect(Math.max(...ai) - Number(ini.RACE.AI_LEVEL)).toBeLessThanOrEqual(FRONT_LEAD_MAX)
    expect(ai.every((n) => n >= AC_AI_MIN && n <= AC_AI_MAX)).toBe(true)
  })
})

describe('pace target, symmetric steps, and the spike guard', () => {
  const cls = (races: number, proposals: number[] = [], level = 86): ClassAi => ({
    level, trim: 0, locked: false, races, proposals, note: '', source: 'tryout'
  })
  const rows = (bests: number[], estimated = false): SessionStandings['rows'] => bests.map((best, i) => ({
    position: i + 1, name: `AI ${i}`, me: false, best, total: null, laps: 3, gap: 0, status: 'ok' as const, ...(estimated ? { estimated: true } : {})
  }))
  const stand = (kind: 'qualifying' | 'race', bests: number[], estimated = false): SessionStandings => ({
    key: kind, kind, label: kind, at: '2027-02-01T00:00:00Z', source: 'ac-result', timed: kind !== 'race', rows: rows(bests, estimated), runs: [], note: ''
  })
  const laps = (times: number[]) => times.map((time, n) => ({ n: n + 1, time, valid: true, timing: 'official' as const, sessionId: 's', car: 'abarth500', sim: 'ac' as const }))
  const round = (patch: Partial<Round>): Round => ({
    id: 'r1', index: 1, track: STOCK_TRACKS[0], date: '2027-02-01', fallback: false, status: 'done',
    result: { position: 4, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' },
    ...patch
  })

  it('clean pace is the best lap blended with the median, and the target is the slowest of the top 3', () => {
    expect(cleanPace(laps([100, 102, 104]))!.pace).toBeCloseTo(101, 5)
    expect(cleanPace(laps([110, 100, 108, 40]))!.n).toBe(3)
    expect(cleanPace(laps([100]))!.n).toBe(1)
    expect(top3Edge([104, 100, 103, 99, 110])).toBe(103)
  })

  it('a 2% gap steps the same distance up and down, and qualifying is the anchor', () => {
    const slower = paceDecision(round({
      qualifying: { kind: 'qualifying', laps: laps([102, 102, 102]), best: 102, avg: 102, spread: 0, invalid: 0, cleanRun: 3, total: 306, at: '' },
      race: { kind: 'race', laps: laps([90, 90, 90]), best: 90, avg: 90, spread: 0, invalid: 0, cleanRun: 3, total: 270, at: '' },
      standings: [stand('qualifying', [100, 100, 100]), stand('race', [90, 90, 90])]
    }), 16)
    const faster = paceDecision(round({
      qualifying: { kind: 'qualifying', laps: laps([98, 98, 98]), best: 98, avg: 98, spread: 0, invalid: 0, cleanRun: 3, total: 294, at: '' },
      standings: [stand('qualifying', [100, 100, 100])]
    }), 16)
    expect(slower.basis).toBe('pace')
    expect(slower.detail).toMatch(/qualifying/)
    expect(slower.gapPct).toBeCloseTo(0.02, 3)
    expect(faster.gapPct).toBeCloseTo(-0.02, 3)
    expect(faster.proposal).toBeCloseTo(-slower.proposal, 5)
    const down = smoothStep(cls(0), slower.proposal, true)
    const up = smoothStep(cls(0), faster.proposal, true)
    expect(down.step).toBe(-up.step)
    expect(Math.abs(down.step)).toBe(3)
    expect(Math.abs(down.step)).toBeLessThanOrEqual(AI_CALIBRATION_STEP)
  })

  it('a clean gap over 3% is clamped, and a thin sample over 3% is ignored', () => {
    const clean = paceDecision(round({
      race: { kind: 'race', laps: laps([108, 108.2, 108.1, 108.3, 108.4]), best: 108, avg: 108.2, spread: 0.4, invalid: 0, cleanRun: 5, total: 540, at: '' },
      standings: [stand('race', [100, 100.5, 101])]
    }), 16)
    expect(clean.anomalous).toBe(false)
    expect(clean.gapPct!).toBeGreaterThan(AI_SPIKE_GAP)
    expect(clean.detail).toMatch(/clamped/)
    expect(clean.proposal).toBeCloseTo(-AI_SPIKE_GAP / AC_LAP_FRACTION_PER_POINT, 5)
    const first = smoothStep(cls(0), clean.proposal, true)
    expect(first.step).toBe(-AI_CALIBRATION_STEP)
    expect(Math.abs(first.step)).toBeLessThan(8)
    const later = smoothStep(cls(AI_CALIBRATION_STEP, [clean.proposal, clean.proposal]), clean.proposal, true)
    expect(later.step).toBe(-AI_ADAPT_STEP)
    const thin = paceDecision(round({
      race: { kind: 'race', laps: laps([108]), best: 108, avg: 108, spread: null, invalid: 0, cleanRun: 1, total: 108, at: '' },
      standings: [stand('race', [100])],
      result: { position: 12, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' }
    }), 16)
    expect(thin.anomalous).toBe(true)
    expect(thin.proposal).toBe(0)
  })

  it('a clean qualifying gap over 5% faster catches up without matching the player in one race', () => {
    const fast = paceDecision(round({
      qualifying: { kind: 'qualifying', laps: laps([90, 90.2, 90.1, 90.4]), best: 90, avg: 90.2, spread: 0.3, invalid: 0, cleanRun: 4, total: 360, at: '' },
      standings: [stand('qualifying', [100, 100.4, 101])]
    }), 16)
    expect(fast.anomalous).toBe(false)
    expect(fast.gapPct!).toBeLessThan(-0.05)
    expect(fast.proposal).toBeCloseTo(AI_CATCHUP_GAP / AC_LAP_FRACTION_PER_POINT, 5)
    const step = smoothStep(cls(2), fast.proposal, true, true)
    expect(step.step).toBe(AI_CATCHUP_STEP)
    expect(step.step).toBeLessThan(fast.proposal)
  })

  it('one huge proposal cannot move the field by that many points, and a top-half finish adds nothing', () => {
    const smoothed = smoothStep(cls(5, [8, 8]), 8, true)
    expect(smoothed.smoothed).toBe(8)
    expect(smoothed.step).toBe(AI_ADAPT_STEP)
    const mid = paceDecision(round({ result: { position: 5, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' } }), 16)
    expect(mid.proposal).toBe(0)
    expect(mid.detail).toMatch(/does not make the leaders faster/)
    const wet = paceDecision(round({ raceConditions: { weather: 'rain', timeOfDay: 'day', at: '' } }), 16)
    expect(wet.anomalous).toBe(true)
    expect(wet.proposal).toBe(0)
    expect(paceDecision(round({ standings: [stand('race', [100, 101, 102], true)] }), 16).basis).not.toBe('pace')
  })

  it('levels stay inside 70–100 even if the spread is nonsense', () => {
    expect(clampToField(40, 20)).toBe(AC_AI_MIN + FRONT_LEAD_MAX)
    expect(clampToField(120, 5)).toBe(AC_AI_MAX)
    expect(clampToField(100, 2)).toBe(AC_AI_MAX)
    expect(clampToField(72, -20)).toBe(AC_AI_MIN)
  })
})

describe('one difficulty per class', () => {
  const raced = (level: number, races = 3): ClassAi => ({ level, trim: 0, locked: false, races, proposals: [], note: '', source: 'tryout' })

  it('a new class copies a related class, not a tier jump', () => {
    expect(relatedSeries('gt3')).toContain('gt4')
    expect(relatedSeries('f1')).toContain('f2')
    expect(relatedSeries('club-ferrari')).toContain('gt3')
    const st = { aiProfile: profile(84, 84, { classes: { gt4: raced(80), hothatch: raced(70) } }) } as CareerState
    const seed = seedClassLevel(st, 'gt3')
    expect(seed.source).toBe('related')
    expect(seed.relatedFrom).toBe('gt4')
    expect(seed.level).toBe(80)
    expect(careerAiLevel(st, 4, 'street', 'international', 'gt3')).toBe(80)
  })

  it('with no related class it uses the average of classes already raced', () => {
    const st = { aiProfile: profile(84, 84, { classes: { rally: raced(90), kart: raced(80) } }) } as CareerState
    const seed = seedClassLevel(st, 'f1')
    expect(seed.source).toBe('average')
    expect(seed.level).toBe(85)
  })

  it('trim is bounded to ±10 and a lock refuses the pace step', () => {
    let st = { aiProfile: profile(86), seasons: [], currentSeason: null } as unknown as CareerState
    st = setClassTrim(st, 'hothatch', 15)
    expect(st.aiProfile!.classes!.hothatch!.trim).toBe(AI_TRIM_MAX)
    st = setClassTrim(st, 'hothatch', -15)
    expect(st.aiProfile!.classes!.hothatch!.trim).toBe(AI_TRIM_MIN)
    expect(playedLevel(st.aiProfile!.classes!.hothatch!)).toBe(86 - 10)
    st = setClassLock(st, 'hothatch', true)
    const before = st.aiProfile!.classes!.hothatch!.level
    const round: Round = {
      id: 'lock1', index: 1, track: STOCK_TRACKS[0], date: '2027-02-01', fallback: false, status: 'done',
      result: { position: 1, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' }
    }
    const next = applyClassAdaptation(st, 'hothatch', round, 16, '2027-02-01T00:00:00Z')
    expect(next.aiProfile!.classes!.hothatch!.level).toBe(before)
    expect(next.aiProfile!.classes!.hothatch!.locked).toBe(true)
    expect(next.aiProfile!.history.at(-1)!.delta).toBe(0)
    expect(difficultyReport(next, 'hothatch').note).toMatch(/locked/i)
  })
})

describe('a season of top-5 finishes does not walk the leaders away', () => {
  it('eight P4s stay put, and a real 2% deficit steps down instead of up', () => {
    let st: CareerState = buyCar(buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup'), careerCarById('hh-abarth500')!)
    st = { ...st, aiProfile: profile(84) }
    const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
    st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-02-01T10:00:00Z' })
    const season = st.seasons[0]
    const put = (i: number, position: number, extra: Partial<Round> = {}) => ({
      ...st,
      seasons: st.seasons.map((se) => ({
        ...se,
        rounds: se.rounds.map((r, j) => (j === i ? { ...r, status: 'done' as const, result: { position, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' as const }, ...extra } : r))
      }))
    })
    const paceAt = Math.min(6, season.rounds.length - 1)
    for (let i = 0; i < paceAt; i++) {
      st = adaptAiAfterRound(put(i, 4), season.rounds[i].id, `2027-03-0${i + 1}T00:00:00Z`)
    }
    expect(st.aiProfile!.level).toBe(84)
    const ai = [100, 100.4, 100.8]
    const player = [102, 102, 102].map((time, n) => ({ n: n + 1, time, valid: true, timing: 'official' as const, sessionId: 's', car: 'abarth500', sim: 'ac' as const }))
    const idx = paceAt
    expect(idx).toBeGreaterThanOrEqual(0)
    st = adaptAiAfterRound(put(idx, 6, {
      qualifying: { kind: 'qualifying', laps: player, best: 102, avg: 102, spread: 0, invalid: 0, cleanRun: 3, total: 306, at: '' },
      standings: [{
        key: 'qualifying', kind: 'qualifying', label: 'Q', at: '', source: 'ac-result', timed: true,
        rows: ai.map((best, n) => ({ position: n + 1, name: `AI ${n}`, me: false, best, total: null, laps: 3, gap: 0, status: 'ok' as const })),
        runs: [], note: ''
      }]
    }), season.rounds[idx].id)
    expect(st.aiProfile!.level).toBeLessThan(84)
    expect(st.aiProfile!.level).toBeGreaterThanOrEqual(84 - AI_CALIBRATION_STEP)
    const report = difficultyReport(st, 'hothatch')
    expect(report.leader - report.played).toBeLessThanOrEqual(FRONT_LEAD_MAX)
    expect(report.note).toMatch(/→/)
  })
})

describe('rival spread helper', () => {
  it('a front-runner with a pre-1.0.5 delta of +6 cannot clear the leader cap', () => {
    const p = { id: 'x', name: 'X', series: 'hothatch' as const, delta: 6, dev: 3, aggression: 40, band: 'front' as const, prefers: [], format: 'sprint' as const, rivalry: 0, meetings: 0, h2h: { won: 0, lost: 0 }, createdAt: '', prog: { pace: 8, racecraft: 0, consistency: 0, races: 10, podiums: 0, wins: 0, seasonStart: 0 } }
    expect(aiLevelFor(p as RivalProfile, 90, 'e')).toBeLessThanOrEqual(90 + FRONT_LEAD_MAX)
  })
})
