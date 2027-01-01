import { describe, expect, it } from 'vitest'
import {
  AUCTION_LOTS_PER_MONTH,
  acceptAuctionInvite,
  allCareerCars,
  applyPlayerBidToLot,
  auctionCarDetails,
  auctionOf,
  auctionStartingPrice,
  buildInbox,
  buyCar,
  buyGarage,
  buySlot,
  CareerError,
  completeAuction,
  createLiveLot,
  declineAuctionInvite,
  emptyCareer,
  fastForwardLiveLot,
  garageCapacity,
  hammerCallout,
  isAuctionInviteExpired,
  minimumNextBid,
  placeAuctionBid,
  refundAuctionHold,
  seededRng,
  settleAuctionLot,
  simulateCalendar,
  startCareer,
  syncAuction,
  syncCalendar,
  tickLiveLot,
  tx,
  verifyLedger,
} from '../src/shared/career'

function makeCareerWithGarage(date = '2027-03-01', extraCredits = 200_000) {
  let st = startCareer(emptyCareer(), `${date}T09:00:00Z`, { hardcore: false })
  st = tx(st, extraCredits, 'bonus', 'Test bankroll')
  st = buyGarage(st, 'lockup') // 1 base bay, 0 cars -> 1 free bay
  st = syncCalendar(st, date)
  return st
}

describe('Monthly Car Auction (shared logic)', () => {
  it('sends an invite once per in-game month with 5 random cars starting at 50% of dealership price', () => {
    const base = makeCareerWithGarage('2027-03-01')
    const s1 = syncAuction(base)
    const a = auctionOf(s1)

    expect(a.invites).toHaveLength(1)
    expect(a.sentMonths).toEqual(['2027-03'])
    const inv = a.invites[0]
    expect(inv.month).toBe('2027-03')
    expect(inv.sentDate).toBe('2027-03-01')
    expect(inv.expiresOn).toBe('2027-03-01')
    expect(inv.status).toBe('open')
    expect(inv.lots).toHaveLength(AUCTION_LOTS_PER_MONTH)

    const catalog = new Map(allCareerCars().map((c) => [c.id, c]))
    const lotIds = new Set<string>()
    for (const lot of inv.lots) {
      lotIds.add(lot.carId)
      const car = catalog.get(lot.carId)!
      expect(car).toBeDefined()
      expect(lot.dealerPrice).toBe(car.price)
      expect(lot.startingPrice).toBe(auctionStartingPrice(car.price))
      expect(lot.startingPrice).toBe(Math.round(car.price * 0.5))
    }
    expect(lotIds.size).toBe(5)

    // Idempotent within the same in-game month
    expect(syncAuction(s1)).toBe(s1)

    // Appears in inbox with Accept & Decline actions
    const mail = buildInbox(s1).find((e) => e.id === 'auction:2027-03')
    expect(mail).toBeDefined()
    expect(mail!.actions.map((x) => x.kind)).toEqual(['accept-auction', 'decline-auction'])
  })

  it('gates email delivery on having at least one free garage bay', () => {
    // 1. No garage yet -> no invite
    let noGarage = startCareer(emptyCareer(), '2027-03-01T09:00:00Z', { hardcore: false })
    noGarage = syncCalendar(noGarage, '2027-03-01')
    expect(auctionOf(syncAuction(noGarage)).invites).toHaveLength(0)

    // 2. Garage full (1/1 bays used) -> no invite
    let full = makeCareerWithGarage('2027-03-01')
    const car = allCareerCars().find((c) => c.price > 0 && c.price < 20_000)!
    full = buyCar(full, car)
    expect(garageCapacity(full)?.free).toBe(0)
    expect(auctionOf(syncAuction(full)).invites).toHaveLength(0)

    // 3. Buy an extra bay -> now 1 free bay -> invite arrives for this month
    const withBay = buySlot(full)
    expect(garageCapacity(withBay)?.free).toBe(1)
    const after = syncAuction(withBay)
    expect(auctionOf(after).invites).toHaveLength(1)
  })

  it('runs for exactly one in-game day and expires when the in-game day passes (not real time)', () => {
    const s1 = syncAuction(makeCareerWithGarage('2027-04-10'))
    const inv = auctionOf(s1).invites[0]
    expect(isAuctionInviteExpired(inv, '2027-04-10')).toBe(false)
    expect(isAuctionInviteExpired(inv, '2027-04-11')).toBe(true)

    // Still live on the same in-game day
    expect(auctionOf(syncAuction(s1, { today: '2027-04-10' })).invites[0].status).toBe('open')

    // Advance in-game calendar by +1 day
    const { state: nextDay } = simulateCalendar(s1, { kind: 'day' }, { today: '2027-04-10' })
    const expired = syncAuction(nextDay)
    expect(auctionOf(expired).invites[0].status).toBe('expired')

    // Inbox shows as expired with no Accept button
    const mail = buildInbox(expired).find((e) => e.id === 'auction:2027-04')!
    expect(mail.subject).toContain('[EXPIRED]')
    expect(mail.actions).toHaveLength(0)

    // Attempting to accept after expiry throws CareerError
    expect(() => acceptAuctionInvite(expired, inv.id)).toThrow(CareerError)
  })

  it('handles Decline cleanly without launching an auction', () => {
    const s1 = syncAuction(makeCareerWithGarage('2027-05-01'))
    const inv = auctionOf(s1).invites[0]
    const declined = declineAuctionInvite(s1, inv.id)
    expect(auctionOf(declined).invites[0].status).toBe('declined')
    expect(auctionOf(declined).activeInviteId).toBeNull()

    const mail = buildInbox(declined).find((e) => e.id === 'auction:2027-05')!
    expect(mail.subject).toContain('[DECLINED]')
    expect(mail.actions).toHaveLength(0)
    expect(() => acceptAuctionInvite(declined, inv.id)).toThrow(CareerError)
  })

  it('never repeats an auctioned car across months and logs every auctioned car', () => {
    let st = makeCareerWithGarage('2027-01-01')
    const months = ['2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01', '2027-06-01']
    const seen = new Set<string>()
    for (const d of months) {
      st = { ...st, calendar: { ...st.calendar!, date: d } }
      st = syncAuction(st)
      const latest = auctionOf(st).invites[0]
      expect(latest.lots).toHaveLength(5)
      for (const lot of latest.lots) {
        expect(seen.has(lot.carId)).toBe(false)
        seen.add(lot.carId)
      }
    }
    expect(seen.size).toBe(30)
    expect(auctionOf(st).auctionedCarIds).toHaveLength(30)
    expect(auctionOf(st).history).toHaveLength(30)
  })

  it('holds Apex Coins on bid, refunds on outbid, permanently charges on win, and verifies ledger', () => {
    let st = syncAuction(makeCareerWithGarage('2027-03-01', 500_000))
    const inv = auctionOf(st).invites[0]
    st = acceptAuctionInvite(st, inv.id)
    const car = allCareerCars().find((c) => c.id === inv.lots[0].carId)!
    const startCredits = st.credits

    // Place bid -> held from balance
    const bid1 = inv.lots[0].startingPrice
    const afterBid = placeAuctionBid(st, inv.id, car, bid1)
    expect(afterBid.credits).toBe(startCredits - bid1)
    expect(auctionOf(afterBid).activeHold?.amount).toBe(bid1)
    expect(verifyLedger(afterBid).ok).toBe(true)

    // Outbid -> refunded in full
    const afterRefund = refundAuctionHold(afterBid)
    expect(afterRefund.credits).toBe(startCredits)
    expect(auctionOf(afterRefund).activeHold).toBeNull()
    expect(verifyLedger(afterRefund).ok).toBe(true)

    // Bid higher and win -> permanently removed & car delivered to garage
    const bid2 = bid1 + 500
    const held2 = placeAuctionBid(afterRefund, inv.id, car, bid2)
    const won = settleAuctionLot(held2, inv.id, car, { outcome: 'won', finalPrice: bid2, winnerName: 'You' })
    expect(won.credits).toBe(startCredits - bid2)
    expect(auctionOf(won).activeHold).toBeNull()
    expect(won.cars.some((c) => c.carId === car.id && c.spent === bid2)).toBe(true)
    expect(verifyLedger(won).ok).toBe(true)
  })

  it('rejects bids with insufficient Apex Coins or when the garage is full', () => {
    let st = syncAuction(makeCareerWithGarage('2027-03-01', 0))
    const inv = auctionOf(st).invites[0]
    const car = allCareerCars().find((c) => c.id === inv.lots[0].carId)!

    // Insufficient balance
    const tooHigh = st.credits + 10_000
    expect(() => placeAuctionBid(st, inv.id, car, tooHigh)).toThrow(/Insufficient Apex Coins/)
    expect(verifyLedger(st).ok).toBe(true)

    // Fill the single garage bay -> bid rejected due to no free bay
    let rich = syncAuction(makeCareerWithGarage('2027-03-01', 500_000))
    const cheap = allCareerCars().find((c) => c.price > 0 && c.price < 15_000)!
    rich = buyCar(rich, cheap)
    expect(garageCapacity(rich)?.free).toBe(0)
    expect(() => placeAuctionBid(rich, auctionOf(rich).invites[0].id, car, 1000)).toThrow(/No free bay/)
  })

  it('simulates lucrative competitor bidding with late-bid timer extensions and callouts', () => {
    const dealerPrice = 100_000
    const startingPrice = auctionStartingPrice(dealerPrice)
    let sumRatio = 0
    const N = 40
    for (let i = 0; i < N; i++) {
      const lot = createLiveLot({ carId: `c-${i}`, dealerPrice, startingPrice }, `sim-lot-${i}`)
      const { lot: done } = fastForwardLiveLot(lot, seededRng(`sim-ff-${i}`))
      expect(done.closed).toBe(true)
      expect(done.highBidderId).not.toBeNull()
      sumRatio += done.currentBid / dealerPrice
    }
    const avgRatio = sumRatio / N
    // Lucrative on average: well below dealership price (between 55% and 88%)
    expect(avgRatio).toBeGreaterThan(0.55)
    expect(avgRatio).toBeLessThan(0.88)

    // Late-bid extension & auctioneer callouts
    let lot = createLiveLot({ carId: 'ext', dealerPrice: 50_000, startingPrice: 25_000 }, 'ext-seed')
    lot = { ...lot, secondsLeft: 4 }
    expect(hammerCallout(lot).label).toBe('GOING ONCE…')
    const nextBid = minimumNextBid(lot)
    const extended = applyPlayerBidToLot(lot, nextBid, 'Smokey', 'UK')
    expect(extended.secondsLeft).toBe(7)
    expect(extended.extendedCount).toBe(1)
    expect(extended.feed[0].note).toBe('+Time extended')

    expect(hammerCallout({ ...extended, secondsLeft: 2 }).label).toBe('GOING TWICE…')
    expect(hammerCallout({ ...extended, secondsLeft: 1 }).label).toBe('FINAL CALL!')
    expect(hammerCallout({ ...extended, closed: true, secondsLeft: 0 }).label).toBe('SOLD!')
  })

  it('extracts real manufacturer, model, year, and specs without inventing missing fields', () => {
    const withSpecs = allCareerCars().find((c) => c.specs?.bhp && c.specs?.weightKg) ?? allCareerCars()[0]
    const d1 = auctionCarDetails(withSpecs)
    expect(d1.manufacturer.length).toBeGreaterThan(0)
    expect(d1.modelName).toBe(withSpecs.name)
    if (withSpecs.specs?.bhp) {
      expect(d1.specs.some((s) => s.label === 'Power')).toBe(true)
    }

    // Minimal car with no specs -> does not invent Power/Torque/Top Speed
    const minimal = { ...allCareerCars()[0], specs: undefined, era: 'mod', credit: undefined }
    const d2 = auctionCarDetails(minimal)
    expect(d2.year).toBeNull()
    expect(d2.specs.some((s) => s.label === 'Power')).toBe(false)
    expect(d2.specs.some((s) => s.label === 'Top Speed')).toBe(false)
  })

  it('stays compatible with old saves that have no auction property', () => {
    const oldSave = makeCareerWithGarage('2027-03-01')
    delete (oldSave as { auction?: unknown }).auction
    expect(auctionOf(oldSave).invites).toEqual([])
    expect(() => buildInbox(oldSave)).not.toThrow()
    const migrated = syncAuction(oldSave)
    expect(auctionOf(migrated).invites).toHaveLength(1)
    const closed = completeAuction(migrated, auctionOf(migrated).invites[0].id)
    expect(auctionOf(closed).invites[0].status).toBe('completed')
  })
})
