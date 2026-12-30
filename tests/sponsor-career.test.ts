import { describe, expect, it } from 'vitest'
import {
  SPONSORS, STOCK_TRACKS, acceptSponsorOffer, buildInbox, buyCar, buyGarage, careerCarById, chooseSponsorLength, emptyCareer, migrateCareer,
  negotiateSponsor, newSeason, settleRound, signSponsor, sponsorLengths, sponsorSlotCount, startCareer, tx,
  type CareerState
} from '../src/shared/career'

const abarth = careerCarById('hh-abarth500')!

function career(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  return buyCar(tx(st, 200000, 'bonus', 'test funds'), abarth)
}

function season(tier: 1 | 2 | 3 | 4 = 1): CareerState {
  const st = career()
  return newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as Parameters<typeof newSeason>[1])
}

describe('sponsor career', () => {
  it('opens grassroots offers early and scales slots by tier', () => {
    const st = career()
    expect(sponsorSlotCount(st)).toBe(2)
    expect(sponsorSlotCount({ ...st, seasons: [{ tier: 2 } as never] })).toBe(3)
    expect(sponsorSlotCount({ ...st, seasons: [{ tier: 3 } as never] })).toBe(3)
    expect(sponsorSlotCount({ ...st, seasons: [{ tier: 4 } as never] })).toBe(5)
    const mail = buildInbox(st)
    expect(mail.some((m) => m.id === 'offer:sponsor:rw-halfords')).toBe(true)
    expect(mail.some((m) => m.id === 'offer:sponsor:apexfuel')).toBe(false)
  })

  it('states contract lengths, pays a trial deal less, and lets the driver pick', () => {
    let st = career()
    const cafe = SPONSORS.find((s) => s.id === 'rw-halfords')!
    expect(sponsorLengths(cafe).map((x) => x.id)).toEqual(['trial', 'season'])
    const offer = buildInbox(st).find((m) => m.id === 'offer:sponsor:rw-halfords')!
    expect(offer.sections.some((s) => s.kind === 'terms' && s.rows.some((r) => r.label === 'Contract length' && /5-race deal|Single season/.test(r.value)))).toBe(true)
    expect(offer.actions.some((a) => a.kind === 'choose-sponsor-length' && a.length === 'trial')).toBe(true)
    st = chooseSponsorLength(st, 'rw-halfords', 'trial')
    st = acceptSponsorOffer(st, 'rw-halfords')
    const deal = st.sponsors.find((s) => s.id === 'rw-halfords')!
    expect(deal.lengthId).toBe('trial')
    expect(deal.roundsLeft).toBe(5)
    expect(deal.retainer).toBeLessThan(cafe.retainer)
  })

  it('counts a trial deal down by races and a season deal down by seasons', () => {
    let st = season(1)
    st = chooseSponsorLength(st, 'rw-halfords', 'trial')
    st = acceptSponsorOffer(st, 'rw-halfords')
    const round = st.seasons[0].rounds[0]
    st = { ...st, seasons: st.seasons.map((s) => ({ ...s, rounds: s.rounds.map((r) => r.id === round.id ? { ...r, status: 'entered' as const } : r) })) }
    st = settleRound(st, round.id, { position: 4, cleanLaps: 4, spreadOk: true, cleanRun: 4, incidents: 0, spread: 0.4 }, abarth)
    expect(st.sponsors.find((s) => s.id === 'rw-halfords')?.roundsLeft).toBe(4)
  })

  it('negotiation can move the offered length, and old saves keep their sponsors', () => {
    let st = career()
    const before = negotiateSponsor(st, 'rw-halfords', '2027-02-01T00:00:00Z')
    expect(before.state.inbox?.offers['offer:sponsor:rw-halfords']?.length).toBeTruthy()
    const migrated = migrateCareer({ ...st, sponsors: [{ id: 'kerbside', since: '2027-01-04T10:00:00Z', met: [] }] })
    expect(migrated.sponsors[0].id).toBe('rw-halfords')
    expect(migrateCareer({ ...st, team: { id: 'redline', since: '2027-01-04T10:00:00Z' } }).team?.id).toBe('rw-dynamics')
    expect(migrated.sponsors[0].lengthId).toBe('season')
    expect(migrated.sponsors[0].seasonsLeft).toBe(1)
  })

  it('refuses a third Clubman sponsor and a clashing category', () => {
    let st = career()
    st = signSponsor(st, 'rw-halfords')
    expect(() => signSponsor(st, 'rw-halfords')).toThrow(/Already sponsored/)
    st = signSponsor(st, 'rw-demon')
    expect(() => signSponsor(st, 'rw-brembo')).toThrow(/slot/)
  })
})
