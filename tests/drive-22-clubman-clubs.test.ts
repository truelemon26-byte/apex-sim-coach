// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

vi.mock('../src/renderer/src/lib/acCareer', () => ({
  acEnv: () => ({}),
  installedAcCars: () => [{ id: 'abarth500', sim: 'ac', source: 'scanned', name: 'Abarth 500', class: 'road', isMod: false }]
}))

describe('drive-22 clubman invite hosts', () => {
  it('puts a Hot Hatch Abarth invite on the Abarth manufacturer page', async () => {
    const E = await import('../src/shared/career')
    const { inviteCupClub, currentInviteClub, hostsInviteCup } = await import('../src/renderer/src/pages/career/Tournaments')
    const tracks = [...E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')]
    let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
    st = E.buyCar(E.tx(st, 100000, 'bonus', 'test'), E.careerCarById('hh-abarth500')!)
    st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'pro', startDate: '2027-01-05T10:00:00Z', seed: 'drive22' })
    const play = (s: typeof st, i: number) => {
      const r = s.seasons[0].rounds[i]
      const car = E.careerCarById('hh-abarth500')!
      s = E.enterRound(s, r.id, car, 'pro', new Date(Date.UTC(2027, 0, 5 + i * 7)))
      return E.settleRound(s, r.id, { position: 3, cleanLaps: 3, spreadOk: false, incidents: 0, cleanRun: 3, spread: 1 }, car)
    }
    for (let i = 0; i < 3; i++) st = play(st, i)
    expect(E.cupInvite(st).state).toBe('pending')
    expect(inviteCupClub(st, 'hothatch', 'hh-abarth500')).toBe('brand-abarth')
    expect(currentInviteClub(st)).toBe('brand-abarth')
    expect(hostsInviteCup(st, 'brand-abarth')).toBe(true)
    expect(hostsInviteCup(st, 'club-honda')).toBe(false)
  })
})
