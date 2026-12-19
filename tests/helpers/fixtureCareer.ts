// FIXTURE career states for the Phase 2/3 tests (never written to a real profile; every name says FIXTURE).
import { emptyCareer, type CareerState } from '../../src/shared/career/engine'
import { emptyStory } from '../../src/shared/career/storyline'

export const AT = '2026-12-01T12:00:00.000Z'

export function fixtureRound(id: string, index: number, o: { pos?: number; rivalPos?: number | null; dnf?: boolean; done?: boolean; pole?: boolean; fixture?: boolean } = {}) {
  const done = o.done ?? true
  return {
    id, index, date: `2026-11-${String(index + 1).padStart(2, '0')}`, status: done ? 'done' : 'upcoming', track: { key: `ac:FIXTURE_track_${index}`, name: `FIXTURE Ring ${index + 1}`, sim: 'ac', folder: `FIXTURE_track_${index}` },
    ...(done ? { result: { position: o.pos ?? 5, points: 10, prize: 500, bonuses: [], costs: 0, basis: 'ac-result', dnf: !!o.dnf, clean: true, ...(o.fixture ? { fixture: true } : {}) } } : {}),
    ...(o.pole ? { qualifying: { position: 1 } } : {}),
    ...(o.rivalPos != null ? { rivalResults: [{ id: 'FIXTURE-s-rival', quali: 3, race: o.rivalPos, position: o.rivalPos, points: 5 }] } : {})
  }
}

export function fixtureSeason(rounds: unknown[], o: { id?: string; tier?: 1 | 2 | 3 | 4; done?: boolean; finalPosition?: number; number?: number; series?: string } = {}) {
  return { id: o.id ?? 'FIXTURE-season-1', number: o.number ?? 1, series: o.series ?? 'hothatch', carUid: 'FIXTURE-car', tier: o.tier ?? 2, startDate: AT, rounds, rivals: [{ id: 'FIXTURE-s-rival', name: 'FIXTURE Rival', pace: 0.5 }], done: !!o.done, points: 100, ...(o.finalPosition ? { finalPosition: o.finalPosition } : {}) }
}

/** A started career where the nemesis private bet (d5-wager) was accepted after `racesAt` real races. */
export function betCareer(seasons: unknown[], o: { racesAt?: number; credits?: number; recorded?: boolean } = {}): CareerState {
  const st = emptyCareer()
  const story = { ...emptyStory(), dilemmas: { 'd5-wager': { at: AT, choice: 'accept', resolvedAt: AT, racesAt: o.racesAt ?? 0 } },
    ...(o.recorded === false ? {} : { bet: { rivalId: 'FIXTURE-rival', rivalName: 'FIXTURE Rival', acceptedAt: AT, racesAt: o.racesAt ?? 0, seasonId: 'FIXTURE-season-1' } }) }
  return { ...st, started: true, startedAt: '2026-06-01T09:00:00.000Z', credits: o.credits ?? 5000, seasons: seasons as CareerState['seasons'], story, rivalRoster: [{ id: 'FIXTURE-rival', name: 'FIXTURE Rival', rivalry: 40 }] as unknown as CareerState['rivalRoster'] } as CareerState
}
