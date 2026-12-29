import { describe, expect, it } from 'vitest'
import { championshipPrize } from '../src/shared/career/catalog'
import { championshipSundays, practiceDay, qualifyingDay, repairWeekendClock, weekendClockDay } from '../src/shared/career/seasonCalendar'
import { roundConditions } from '../src/shared/career/calendar'
import { podiumPlaceForSavedTrophy } from '../src/shared/career/bundledTrophies'
import { parseSpotWheelIni, spotifySessionTarget } from '../src/shared/spotWheel'
import { careerTimeline } from '../src/shared/career/careerTimeline'
import { sponsorSlotCount } from '../src/shared/career/sponsorCareer'
import { parcFermeReason } from '../src/shared/career/parcFerme'
import { emptyCareer } from '../src/shared/career/engine'
import { garageLook } from '../src/shared/career/garageLook'
import { readFileSync } from 'node:fs'

describe('Beta 1.0.3 calendar', () => {
  it('puts championship rounds on Sundays with Friday practice and Saturday qualifying', () => {
    const sundays = championshipSundays(2027, 4, '2027-03-01')
    expect(sundays).toHaveLength(4)
    for (const s of sundays) expect(new Date(s + 'T12:00:00Z').getUTCDay()).toBe(0)
    expect(practiceDay(sundays[0])).toBe('2027-03-05')
    expect(qualifyingDay('2027-03-21')).toBe('2027-03-20')
  })

  it('repairs a save stuck on Sunday before practice', () => {
    const st = emptyCareer()
    st.started = true
    st.calendar = { version: 1, date: '2027-03-21', scheduled: [], triggered: {}, reports: [], seeded: [] }
    st.seasons = [{ id: 'season1', number: 1, series: 'hothatch', carUid: 'c', tier: 1, startDate: '2027-03-01', done: false, points: 0, rivals: [], calendarYear: 1, rounds: [{ id: 'r4', index: 4, track: { key: 'ks', name: 'Barcelona-Catalunya', country: 'ES', type: 'gp', sim: 'ac', origin: 'stock', folder: 'ks_barcelona' }, fallback: false, date: '2027-03-21T10:00:00.000Z', status: 'entered' }] }]
    const fixed = repairWeekendClock(st)
    expect(fixed.calendar?.date).toBe('2027-03-19')
    expect(weekendClockDay(fixed.seasons[0].rounds[0])).toBe('2027-03-19')
  })

  it('uses Friday 10:00, Saturday 13:00 and Sunday 14:00', () => {
    const season = { id: 's', series: 'hothatch' as const, rounds: [] }
    const round = { id: 'r', index: 4, date: '2027-03-21T10:00:00.000Z', track: { country: 'ES' } } as never
    expect(roundConditions(season, round, 'practice').date).toBe('2027-03-19')
    expect(roundConditions(season, round, 'practice').startMin).toBe(10 * 60)
    expect(roundConditions(season, round, 'qualifying').startMin).toBe(13 * 60)
    expect(roundConditions(season, round, 'race').date).toBe('2027-03-21')
  })
})

describe('Beta 1.0.3 other fixes', () => {
  it('maps trophy place from the saved title', () => {
    expect(podiumPlaceForSavedTrophy({ title: 'Win — Highlands Drift', tier: 'gold' })).toBe(1)
    expect(podiumPlaceForSavedTrophy({ title: '2nd place — Club', tier: 'silver' })).toBe(2)
    expect(podiumPlaceForSavedTrophy({ title: '3rd place — Imola', tier: 'bronze' })).toBe(3)
  })

  it('keeps SpotWheel button defaults and caps session volume at 100%', () => {
    expect(parseSpotWheelIni('vol_up=128\nvol_down=130\nnext=129\nprev=131\nstep=5')).toEqual({ vol_up: 128, vol_down: 130, next: 129, prev: 131, step: 5 })
    expect(spotifySessionTarget(1.6)).toEqual({ session: 1, gain: 1.6 })
  })

  it('scales sponsor slots and locks the car during an entered weekend', () => {
    const st = emptyCareer()
    st.seasons = [{ id: 's', number: 1, series: 'hothatch', carUid: 'c', tier: 1, startDate: '2027-03-01', done: false, points: 0, rivals: [], rounds: [{ id: 'r', index: 1, track: { key: 'k', name: 'Barcelona', country: 'ES', type: 'gp', sim: 'ac', origin: 'stock', folder: 'ks_barcelona' }, fallback: false, date: '2027-03-21T10:00:00.000Z', status: 'entered' }] }]
    st.currentSeason = 's'
    expect(sponsorSlotCount(st)).toBe(2)
    expect(parcFermeReason(st, 'Upgrades')).toMatch(/parc fermé/)
  })

  it('builds a timeline without acts', () => {
    const st = emptyCareer()
    expect(careerTimeline(st).every((e) => !/Act /.test(e.title))).toBe(true)
  })

  it('reads a garage theme without a full-screen wash id', () => {
    const st = emptyCareer()
    st.cosmetics = { title: null, badge: null, theme: 'th-paddock', decor: ['dc-neon'] }
    expect(garageLook(st).theme?.id).toBe('th-paddock')
    expect(garageLook(st).decor).toContain('dc-neon')
  })

  it('ships the podium models and the replacement engine files', () => {
    expect(readFileSync('resources/trophies/trophy_podium-1st.glb').byteLength).toBeGreaterThan(1000)
    expect(readFileSync('src/renderer/src/assets/engine3d/crimson_v8.glb').byteLength).toBe(16741908)
    expect(readFileSync('src/renderer/src/assets/engine3d/v12.glb').byteLength).toBe(15526912)
  })

  it('pays a Clubman title more than a single race win scale', () => {
    expect(championshipPrize('hothatch', 1, 1)).toBe(16000)
    expect(championshipPrize('formula', 4, 1)).toBeGreaterThan(championshipPrize('hothatch', 1, 1))
  })
})
