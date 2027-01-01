import { describe, expect, it } from 'vitest'
import {
  activePenaltyPointTotal,
  advanceInjuryRecovery,
  applyLicencePenaltyPoints,
  checkMandatoryPitStop,
  defaultRacingRealismState,
  evaluateCrashInjury,
  evaluateMechanicalFailure,
  fitnessDebriefNote,
  pointsForSeriesResult,
  runTrainingSession,
  serveRaceBanRound
} from '../src/shared/career'

describe('Racing Realism: penalty points/bans, injuries, mechanical reliability, per-series points, pit strategy & training', () => {
  it('tracks rolling 12-month licence penalty points, warns at 8+, and triggers a 1-race ban at 12 points', () => {
    let st = defaultRacingRealismState()
    const heavy = [{ kind: 'contact', severity: 'heavy', offender: 0, victim: 1, points: 5 } as any]
    // 4 offences across 4 rounds -> 3+3+3+3 = 12 pts
    let r = applyLicencePenaltyPoints(st, heavy, 'r1', '2026-03-01')
    expect(r.added).toBe(3)
    expect(r.banTriggered).toBe(false)
    r = applyLicencePenaltyPoints(r.state, heavy, 'r2', '2026-04-01')
    r = applyLicencePenaltyPoints(r.state, heavy, 'r3', '2026-05-01')
    expect(r.total).toBe(9)
    expect(r.warning).toBe(true)
    r = applyLicencePenaltyPoints(r.state, heavy, 'r4', '2026-06-01')
    expect(r.total).toBe(12)
    expect(r.banTriggered).toBe(true)
    expect(r.state.raceBan?.active).toBe(true)

    // Serving the banned round clears the ban and resets the 12 points
    const afterBan = serveRaceBanRound(r.state)
    expect(afterBan.raceBan).toBeNull()
    expect(activePenaltyPointTotal(afterBan.penaltyPoints, '2026-06-08')).toBe(0)
  })

  it('expires penalty points older than 12 months', () => {
    let st = defaultRacingRealismState()
    const heavy = [{ kind: 'contact', severity: 'heavy', offender: 0, victim: 1, points: 5 } as any]
    const r = applyLicencePenaltyPoints(st, heavy, 'r1', '2026-03-01')
    expect(activePenaltyPointTotal(r.state.penaltyPoints, '2026-09-01')).toBe(3)
    expect(activePenaltyPointTotal(r.state.penaltyPoints, '2027-03-02')).toBe(0)
  })

  it('triggers rare short crash injuries only on severe crashes and clears via medical', () => {
    expect(evaluateCrashInjury(30, 50, '2026-04-01', 0.01)).toBeNull()
    const inj = evaluateCrashInjury(95, 160, '2026-04-01', 0.05)
    expect(inj).not.toBeNull()
    expect(inj!.roundsRemaining).toBe(2)
    let st = { ...defaultRacingRealismState(), injury: inj }
    const step1 = advanceInjuryRecovery(st)
    expect(step1.clearedNow).toBe(false)
    const step2 = advanceInjuryRecovery(step1.state)
    expect(step2.clearedNow).toBe(true)
    expect(step2.state.injury?.medicalCleared).toBe(true)
  })

  it('evaluates mechanical reliability post-race rulings fairly', () => {
    expect(evaluateMechanicalFailure(5, 5, 0.001).failed).toBe(false)
    const failRes = evaluateMechanicalFailure(80, 70, 0.01)
    expect(failRes.failed).toBe(true)
    expect(failRes.label).toContain('Post-race mechanical ruling')
  })

  it('calculates real per-series points for F2, F3, WEC, WRC and F1', () => {
    expect(pointsForSeriesResult('f2', 1, { sessionType: 'feature', pole: true, fastestLap: true })).toBe(28)
    expect(pointsForSeriesResult('f2', 1, { sessionType: 'sprint' })).toBe(10)
    expect(pointsForSeriesResult('f2', 2, { sessionType: 'sprint' })).toBe(8)
    expect(pointsForSeriesResult('f3', 2, { sessionType: 'sprint' })).toBe(9)
    expect(pointsForSeriesResult('endurance', 1, { enduranceMultiplier: 2, pole: true })).toBe(51)
    expect(pointsForSeriesResult('rally', 2)).toBe(17)
    expect(pointsForSeriesResult('rally', 1, { sessionType: 'power-stage' })).toBe(5)
  })

  it('enforces mandatory pit stops and tracks physical training', () => {
    expect(checkMandatoryPitStop('f2', 0, 'feature').compliant).toBe(false)
    expect(checkMandatoryPitStop('f2', 1, 'feature').compliant).toBe(true)
    expect(checkMandatoryPitStop('f2', 0, 'sprint').compliant).toBe(true)

    const tr = runTrainingSession(defaultRacingRealismState(), 'cardio', true, '2026-04-05')
    expect(tr.gain).toBe(3)
    expect(fitnessDebriefNote(35, 45)).toContain('Fitness')
    expect(fitnessDebriefNote(80, 45)).toBeNull()
  })
})
