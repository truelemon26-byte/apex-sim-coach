import * as React from 'react'
import { Gavel, Clock, Users, Coins, CheckCircle2, XCircle, FastForward, ArrowLeft, Car, ShieldAlert } from 'lucide-react'
import {
  allCareerCars,
  applyPlayerBidToLot,
  auctionCarDetails,
  auctionOf,
  bidIncrementFor,
  carBayCheck,
  careerCarById,
  completeAuction,
  createLiveLot,
  fastForwardLiveLot,
  fmtCr,
  hammerCallout,
  minimumNextBid,
  placeAuctionBid,
  refundAuctionHold,
  settleAuctionLot,
  tickLiveLot,
  acModelFor,
  type CareerCar,
  type LiveLotState,
  type OptionalCarBio,
} from '@shared/career'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { api } from '../../lib/api'
import { Card } from '../../components/ui'
import { useCtx } from './ctx'

/** Embedded 3D showroom viewer for a single auction lot, reusing mountShowroom + careerAdapter's loader. */
function AuctionShowroomStage({ car }: { car: CareerCar }) {
  const hostRef = React.useRef<HTMLDivElement>(null)
  const { st } = useCareer()
  const [fallbackPhoto, setFallbackPhoto] = React.useState<string | null>(null)
  const [stageError, setStageError] = React.useState(false)

  React.useEffect(() => {
    let canceled = false
    let dispose: (() => void) | undefined
    let photoUrl: string | null = null
    setStageError(false)
    setFallbackPhoto(null)

    const host = hostRef.current
    if (!host) return

    const link = st.links?.[car.id]
    const acId = (link?.sim === 'ac' && link.carId) || acModelFor(car, link, 'street') || car.acFolderGuess || car.id

    const toBuf = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer

    const displayCar = {
      uid: acId,
      id: car.id,
      name: car.name,
      installed: true,
      load: async () => {
        try {
          const r = await api.career.showroomCar(acId, true)
          if (!r) return null
          const skins = await api.career.listShowroomSkins(acId, true)
          return {
            name: r.name,
            model: toBuf(r.model),
            textures: r.textures.map((t) => ({ name: t.name, data: toBuf(t.data) })),
            skin: r.skin,
            path: r.path,
            skins,
          }
        } catch {
          return null
        }
      },
      photo: async () => {
        try {
          const p = await api.career.showroomPhoto(acId, true)
          return p ? new Blob([new Uint8Array(p.data)], { type: p.type }) : null
        } catch {
          return null
        }
      },
    }

    // Attempt to mount the real 3D showroom viewer
    import('../../components/showroom/viewer.js')
      .then(({ mountShowroom }) => {
        if (canceled || !hostRef.current) return
        try {
          dispose = mountShowroom(hostRef.current, undefined, {
            profile: {
              label: 'Apex Coins',
              read: () => ({ balance: st.credits, owned: [], look: { theme: 'marine', floor: 'basalt', furniture: [] } } as never),
              commit: () => { throw new Error('Read-only auction preview') },
            },
            selected: acId,
            cars: [displayCar],
            installed: async () => [displayCar],
            purchase: null,
          })
        } catch {
          if (!canceled) setStageError(true)
        }
      })
      .catch(() => {
        if (!canceled) setStageError(true)
      })

    // Also try fetching a fallback photo in case WebGL/KN5 is unavailable
    api.career
      ?.showroomPhoto?.(acId, true)
      .then((p) => {
        if (canceled || !p) return
        const blob = new Blob([new Uint8Array(p.data)], { type: p.type })
        photoUrl = URL.createObjectURL(blob)
        setFallbackPhoto(photoUrl)
      })
      .catch(() => {})

    return () => {
      canceled = true
      try { dispose?.() } catch {}
      if (photoUrl) URL.revokeObjectURL(photoUrl)
    }
  }, [car.id])

  return (
    <div
      data-testid="auction-3d-stage"
      className="apex-auction-showroom-host"
      style={{
        position: 'relative',
        width: '100%',
        height: 340,
        borderRadius: 14,
        overflow: 'hidden',
        border: '1px solid var(--line)',
        background: 'radial-gradient(circle at 50% 35%, #1d2633 0%, #0d1219 72%, #070a0f 100%)',
      }}
    >
      <style>{AUCTION_STAGE_CSS}</style>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
      {stageError && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            textAlign: 'center',
            padding: 24,
            background: 'radial-gradient(circle at 50% 35%, #1d2633 0%, #0b1017 100%)',
          }}
        >
          {fallbackPhoto ? (
            <img src={fallbackPhoto} alt={car.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 10 }} />
          ) : (
            <div style={{ display: 'grid', gap: 8, placeItems: 'center' }}>
              <Car size={46} style={{ opacity: 0.45 }} />
              <div style={{ fontWeight: 700, fontSize: 15 }}>{car.name}</div>
              <div className="dim" style={{ fontSize: 12 }}>3D Showroom Stage · Live Auction Display</div>
            </div>
          )}
        </div>
      )}
      <div
        style={{
          position: 'absolute',
          left: 12,
          bottom: 10,
          zIndex: 5,
          pointerEvents: 'none',
          display: 'flex',
          gap: 8,
          alignItems: 'center',
        }}
      >
        <span className="chip" style={{ background: 'rgba(10,14,20,0.78)', backdropFilter: 'blur(6px)', fontSize: 11 }}>
          3D Showroom · Drag to orbit
        </span>
      </div>
    </div>
  )
}

const AUCTION_STAGE_CSS = `
.apex-auction-showroom-host .apx-sidebar-wrap,
.apex-auction-showroom-host .apx-nav,
.apex-auction-showroom-host .apx-top,
.apex-auction-showroom-host .apx-bottom,
.apex-auction-showroom-host .apx-show,
.apex-auction-showroom-host .apx-drop,
.apex-auction-showroom-host .apx-part-offer,
.apex-auction-showroom-host .apx-decal-pop {
  display: none !important;
}
`

export function Auction() {
  const { st, act } = useCareer()
  const { profile } = useApp()
  const { go, sel } = useCtx()

  const auction = auctionOf(st)
  const invite = React.useMemo(() => {
    const id = sel || auction.activeInviteId
    if (id) return auction.invites.find((x) => x.id === id) ?? null
    return auction.invites.find((x) => x.status === 'accepted' || x.status === 'open') ?? null
  }, [sel, auction.activeInviteId, auction.invites])

  const catalog = React.useMemo(() => allCareerCars(st.modList), [st.modList])
  const carById = React.useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog])

  const [lotIndex, setLotIndex] = React.useState(0)
  const [liveLot, setLiveLot] = React.useState<LiveLotState | null>(null)
  const [bio, setBio] = React.useState<OptionalCarBio | null>(null)
  const [settledLots, setSettledLots] = React.useState<Record<number, boolean>>({})
  const [finished, setFinished] = React.useState(false)
  const [bidError, setBidError] = React.useState<string | null>(null)

  const currentSnap = invite?.lots[lotIndex] ?? null
  const currentCar: CareerCar | null = currentSnap
    ? (carById.get(currentSnap.carId) ?? careerCarById(currentSnap.carId) ?? null)
    : null

  // Initialise live lot state whenever invite or lotIndex changes
  React.useEffect(() => {
    if (!invite || !currentSnap) {
      setLiveLot(null)
      return
    }
    setBidError(null)
    setLiveLot(createLiveLot(currentSnap, `${invite.id}:lot:${lotIndex}:${currentSnap.carId}`))
  }, [invite?.id, lotIndex, currentSnap?.carId])

  // Fetch optional installed car bio for real specs enrichment
  React.useEffect(() => {
    let canceled = false
    setBio(null)
    if (!currentCar) return
    api.career
      ?.carBio?.(currentCar.id)
      .then((b) => {
        if (!canceled && b) setBio(b as OptionalCarBio)
      })
      .catch(() => {})
    return () => { canceled = true }
  }, [currentCar?.id])

  // Live 1-second auction tick
  React.useEffect(() => {
    if (!invite || !currentCar || !liveLot || liveLot.closed || finished) return
    const timer = window.setInterval(() => {
      setLiveLot((prev) => {
        if (!prev || prev.closed) return prev
        const { lot: next, playerWasOutbid } = tickLiveLot(prev, 1)
        if (playerWasOutbid) {
          act((s) => refundAuctionHold(s))
        }
        return next
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [invite?.id, currentCar?.id, liveLot?.closed, finished, act])

  // Settle lot when hammer falls (liveLot.closed transitions to true)
  React.useEffect(() => {
    if (!invite || !currentCar || !liveLot || !liveLot.closed || settledLots[lotIndex]) return
    setSettledLots((m) => ({ ...m, [lotIndex]: true }))
    const outcome = liveLot.outcome ?? 'unsold'
    const finalPrice = liveLot.highBidderId ? liveLot.currentBid : 0
    const winnerName = liveLot.highBidderName ?? 'No bids'
    act((s) => settleAuctionLot(s, invite.id, currentCar, { outcome, finalPrice, winnerName }))
  }, [invite?.id, currentCar?.id, liveLot?.closed, lotIndex, settledLots, act])

  // Auto-advance to next lot (or close and return to inbox after Lot 5) shortly after hammer falls
  const advanceFromLot = React.useCallback(() => {
    if (!invite) return
    if (lotIndex + 1 < invite.lots.length) {
      setLotIndex((i) => i + 1)
    } else {
      setFinished(true)
      act((s) => completeAuction(s, invite.id))
      go('hub')
    }
  }, [invite, lotIndex, act, go])

  React.useEffect(() => {
    if (!invite || !liveLot?.closed || !settledLots[lotIndex] || finished) return
    const delay = lotIndex + 1 >= invite.lots.length ? 2200 : 1800
    const t = window.setTimeout(() => {
      advanceFromLot()
    }, delay)
    return () => window.clearTimeout(t)
  }, [invite?.id, liveLot?.closed, settledLots[lotIndex], lotIndex, finished, advanceFromLot])

  // Safety cleanup if unmounting with an active hold
  React.useEffect(() => {
    return () => {
      const cur = useCareer.getState().st
      if (auctionOf(cur).activeHold) {
        useCareer.getState().act((s) => refundAuctionHold(s))
      }
    }
  }, [])

  if (!invite || !currentSnap || !currentCar || !liveLot) {
    return (
      <Card style={{ padding: 24, display: 'grid', gap: 12 }}>
        <div className="eyebrow">Apex Auction House</div>
        <h2 style={{ margin: 0 }}>No active auction session</h2>
        <p className="dim" style={{ margin: 0 }}>
          Monthly car auction invites arrive in your Inbox once per in-game month when you have a free garage bay.
        </p>
        <div>
          <button className="btn primary" onClick={() => go('hub')}>
            <ArrowLeft size={14} /> Return to Inbox
          </button>
        </div>
      </Card>
    )
  }

  const details = auctionCarDetails(currentCar, bio)
  const bay = carBayCheck(st)
  const inc = bidIncrementFor(Math.max(liveLot.currentBid, liveLot.dealerPrice))
  const minBid = minimumNextBid(liveLot)
  const callout = hammerCallout(liveLot)
  const activeHold = auction.activeHold
  const savingsPct = Math.round(((liveLot.dealerPrice - liveLot.currentBid) / liveLot.dealerPrice) * 100)
  const playerHandle = profile.name || 'You'

  const handlePlaceBid = (amount: number) => {
    if (liveLot.closed) return
    if (liveLot.playerLeading) {
      setBidError('You are already the highest bidder on this lot.')
      return
    }
    if (!bay.ok) {
      setBidError(bay.reason || 'No free garage bay available.')
      return
    }
    if (st.credits < amount) {
      setBidError(`Insufficient Apex Coins: need ${fmtCr(amount)}, you have ${fmtCr(st.credits)}.`)
      return
    }
    setBidError(null)
    const ok = act((s) => placeAuctionBid(s, invite.id, currentCar, amount))
    if (ok) {
      setLiveLot((prev) => (prev ? applyPlayerBidToLot(prev, amount, playerHandle, 'Paddock') : prev))
    }
  }

  const handleFastForward = () => {
    if (liveLot.closed) {
      advanceFromLot()
      return
    }
    setLiveLot((prev) => {
      if (!prev || prev.closed) return prev
      const { lot: done, playerWasOutbid } = fastForwardLiveLot(prev)
      if (playerWasOutbid) {
        act((s) => refundAuctionHold(s))
      }
      return done
    })
  }

  const handleLeave = () => {
    act((s) => completeAuction(s, invite.id))
    go('hub')
  }

  const calloutColor =
    callout.tone === 'hot'
      ? '#ff4d4f'
      : callout.tone === 'warn'
        ? '#f59e0b'
        : callout.tone === 'sold'
          ? '#3ddc84'
          : '#38bdf8'

  const canBidMin = !liveLot.closed && !liveLot.playerLeading && bay.ok && st.credits >= minBid
  const canBid2x = !liveLot.closed && !liveLot.playerLeading && bay.ok && st.credits >= minBid + inc
  const canBid5x = !liveLot.closed && !liveLot.playerLeading && bay.ok && st.credits >= minBid + inc * 4

  return (
    <div data-testid="auction-screen" style={{ display: 'grid', gap: 14 }}>
      {/* Live Online Auction Top Bar */}
      <Card style={{ padding: '12px 16px' }}>
        <div className="row spread" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <span
              className="chip"
              style={{
                background: 'rgba(239,68,68,0.16)',
                borderColor: 'rgba(239,68,68,0.5)',
                color: '#f87171',
                fontWeight: 800,
              }}
            >
              ● LIVE ONLINE AUCTION
            </span>
            <span data-testid="auction-lot-counter" className="chip mono" style={{ fontWeight: 800 }}>
              LOT {lotIndex + 1} OF {invite.lots.length}
            </span>
            <span data-testid="auction-watchers" className="chip" style={{ fontSize: 11.5 }}>
              <Users size={12} /> {liveLot.watchers} watching · {liveLot.bidders.length} active bidders
            </span>
          </div>

          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <span data-testid="auction-balance" className="chip mono" style={{ fontWeight: 800, color: 'var(--accent)' }}>
              <Coins size={13} /> {fmtCr(st.credits)}
            </span>
            {activeHold && (
              <span data-testid="auction-active-hold" className="chip mono" style={{ borderColor: '#f59e0b', color: '#fbbf24' }}>
                Held: {fmtCr(activeHold.amount)}
              </span>
            )}
            <span className="chip mono" style={{ fontSize: 11.5 }}>
              Garage: {bay.cap ? `${bay.cap.free} free (${bay.cap.used}/${bay.cap.capacity})` : 'No garage'}
            </span>
            <button className="btn ghost sm" data-testid="auction-leave" onClick={handleLeave}>
              <ArrowLeft size={13} /> Exit to Inbox
            </button>
          </div>
        </div>

        {/* Lot Progress Strip */}
        <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          {invite.lots.map((l, idx) => {
            const c = carById.get(l.carId) ?? careerCarById(l.carId)
            const active = idx === lotIndex
            const label = c ? c.name : l.carId
            return (
              <div
                key={l.carId}
                data-testid={`auction-lot-pill-${idx + 1}`}
                style={{
                  flex: '1 1 130px',
                  padding: '6px 10px',
                  borderRadius: 10,
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
                  background: active ? 'rgba(255,90,31,0.12)' : 'rgba(255,255,255,0.02)',
                  fontSize: 11.5,
                  minWidth: 0,
                }}
              >
                <div className="row spread" style={{ gap: 4 }}>
                  <span className="mono dim">#{idx + 1}</span>
                  {l.outcome === 'won' && <span style={{ color: '#3ddc84', fontWeight: 700 }}>WON</span>}
                  {l.outcome === 'lost' && <span className="dim">SOLD</span>}
                  {l.outcome === 'unsold' && <span className="dim">UNSOLD</span>}
                  {!l.outcome && active && <span style={{ color: 'var(--accent)', fontWeight: 700 }}>LIVE</span>}
                </div>
                <div style={{ fontWeight: active ? 800 : 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {label}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Main Split: 3D Showroom + Real Specs (Left) | Live Bidding Console (Right) */}
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.35fr) minmax(320px, 0.95fr)', gap: 14, alignItems: 'start' }}>
        {/* Left Column: Vehicle Identity, 3D Showroom, Full Specs */}
        <div style={{ display: 'grid', gap: 14 }}>
          <Card style={{ padding: 16, display: 'grid', gap: 12 }}>
            <div className="row spread" style={{ alignItems: 'flex-start', gap: 10 }}>
              <div>
                <div data-testid="auction-manufacturer" className="eyebrow" style={{ color: 'var(--accent)' }}>
                  {details.manufacturer}
                </div>
                <h2 data-testid="auction-model-name" style={{ margin: '2px 0 4px', fontSize: 24, lineHeight: 1.15 }}>
                  {details.modelName}
                </h2>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {details.year && (
                    <span data-testid="auction-year" className="chip mono" style={{ fontWeight: 700 }}>
                      {details.year}
                    </span>
                  )}
                  {details.racingClass && <span className="chip">{details.racingClass}</span>}
                  {details.pi != null && <span className="chip mono">PI {details.pi}</span>}
                  {details.seriesName && <span className="chip">{details.seriesName}</span>}
                  {details.category && <span className="chip">{details.category}</span>}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="dim" style={{ fontSize: 11 }}>Dealership Value</div>
                <div data-testid="auction-dealer-price" className="mono" style={{ fontWeight: 800, fontSize: 16 }}>
                  {fmtCr(liveLot.dealerPrice)}
                </div>
                <div className="dim" style={{ fontSize: 11 }}>
                  Start (50%): <b className="mono">{fmtCr(liveLot.startingPrice)}</b>
                </div>
              </div>
            </div>

            <AuctionShowroomStage car={currentCar} />

            {/* Full Catalogue Specs (Only real data, never invented) */}
            <div data-testid="auction-specs">
              <div className="eyebrow" style={{ marginBottom: 6 }}>Vehicle Specifications</div>
              <div
                className="grid"
                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 8 }}
              >
                <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
                  <div className="dim" style={{ fontSize: 10.5 }}>Manufacturer</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{details.manufacturer}</div>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
                  <div className="dim" style={{ fontSize: 10.5 }}>Model</div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{details.modelName}</div>
                </div>
                {details.year && (
                  <div style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
                    <div className="dim" style={{ fontSize: 10.5 }}>Year</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>{details.year}</div>
                  </div>
                )}
                {details.specs.map((sp) => (
                  <div
                    key={sp.label}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1px solid var(--line)',
                      background: 'rgba(255,255,255,0.02)',
                    }}
                  >
                    <div className="dim" style={{ fontSize: 10.5 }}>{sp.label}</div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 13 }}>{sp.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Live Bid Ticker, Countdown, Bid Controls, Live Bidder Feed */}
        <div style={{ display: 'grid', gap: 14 }}>
          <Card style={{ padding: 16, display: 'grid', gap: 12 }}>
            {/* Auctioneer Callout & Countdown */}
            <div className="row spread" style={{ alignItems: 'center' }}>
              <span
                data-testid="auction-callout"
                className="chip"
                style={{
                  borderColor: calloutColor,
                  color: calloutColor,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                }}
              >
                <Gavel size={13} /> {callout.label}
              </span>
              <div className="row" style={{ gap: 6 }}>
                {liveLot.extendedCount > 0 && !liveLot.closed && (
                  <span className="chip" style={{ fontSize: 10, borderColor: '#f59e0b', color: '#fbbf24' }}>
                    +EXTENDED ({liveLot.extendedCount})
                  </span>
                )}
                <span
                  data-testid="auction-timer"
                  className="chip mono"
                  style={{
                    fontWeight: 900,
                    fontSize: 15,
                    borderColor: calloutColor,
                    color: calloutColor,
                  }}
                >
                  <Clock size={13} /> {Math.ceil(liveLot.secondsLeft)}s
                </span>
              </div>
            </div>

            {/* Countdown Progress Bar */}
            <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(0, Math.min(100, (liveLot.secondsLeft / 18) * 100))}%`,
                  background: calloutColor,
                  transition: 'width 0.3s linear',
                }}
              />
            </div>

            {/* Current Bid Ticker */}
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                border: `1px solid ${liveLot.playerLeading ? 'rgba(61,220,132,0.55)' : 'var(--line)'}`,
                background: liveLot.playerLeading ? 'rgba(61,220,132,0.08)' : 'rgba(255,255,255,0.025)',
                display: 'grid',
                gap: 6,
              }}
            >
              <div className="row spread">
                <span className="dim" style={{ fontSize: 11.5 }}>
                  {liveLot.highBidderId ? 'Current Highest Bid' : 'Opening Bid (50% Reserve)'}
                </span>
                {savingsPct > 0 ? (
                  <span className="chip mono" style={{ fontSize: 10.5, color: '#3ddc84', borderColor: 'rgba(61,220,132,0.4)' }}>
                    {savingsPct}% below dealership
                  </span>
                ) : (
                  <span className="chip mono" style={{ fontSize: 10.5, color: '#fbbf24' }}>
                    {Math.abs(savingsPct)}% above dealership
                  </span>
                )}
              </div>
              <div data-testid="auction-current-bid" className="mono" style={{ fontSize: 30, fontWeight: 900, letterSpacing: '-0.02em' }}>
                {fmtCr(liveLot.currentBid)}
              </div>
              <div className="dim" style={{ fontSize: 12 }}>
                {liveLot.highBidderId ? (
                  <>
                    High bidder: <b style={{ color: liveLot.playerLeading ? '#3ddc84' : '#fff' }}>{liveLot.highBidderName}</b>
                    {liveLot.highBidderLocation ? ` · ${liveLot.highBidderLocation}` : ''}
                  </>
                ) : (
                  'No bids yet — place the opening bid at 50% of dealership price!'
                )}
              </div>
            </div>

            {/* Hammer Outcome Banner */}
            {liveLot.closed && (
              <div
                data-testid="auction-lot-result"
                style={{
                  padding: 12,
                  borderRadius: 12,
                  border: `1px solid ${liveLot.outcome === 'won' ? '#3ddc84' : 'var(--line)'}`,
                  background: liveLot.outcome === 'won' ? 'rgba(61,220,132,0.12)' : 'rgba(255,255,255,0.04)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div className="row" style={{ gap: 8 }}>
                  {liveLot.outcome === 'won' ? <CheckCircle2 size={18} color="#3ddc84" /> : <XCircle size={18} />}
                  <div style={{ fontSize: 13 }}>
                    {liveLot.outcome === 'won' ? (
                      <b>SOLD TO YOU for {fmtCr(liveLot.currentBid)} — delivered to your garage!</b>
                    ) : liveLot.outcome === 'lost' ? (
                      <span>Sold to <b>{liveLot.highBidderName}</b> for {fmtCr(liveLot.currentBid)}.</span>
                    ) : (
                      <span>Lot closed unsold.</span>
                    )}
                  </div>
                </div>
                <button className="btn primary sm" data-testid="auction-next-lot" onClick={advanceFromLot}>
                  {lotIndex + 1 < invite.lots.length ? 'Next Lot →' : 'Finish & Return to Inbox'}
                </button>
              </div>
            )}

            {/* Bidding Action Buttons */}
            {!liveLot.closed && (
              <div style={{ display: 'grid', gap: 8 }}>
                <button
                  type="button"
                  className="btn primary"
                  data-testid="auction-bid-btn"
                  disabled={!canBidMin}
                  onClick={() => handlePlaceBid(minBid)}
                  style={{ padding: '12px 16px', fontSize: 15, fontWeight: 800, justifyContent: 'center' }}
                >
                  <Gavel size={16} />{' '}
                  {liveLot.highBidderId ? `Bid ${fmtCr(minBid)}` : `Open Bid · ${fmtCr(minBid)}`}
                </button>

                <div className="row" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="btn sm"
                    style={{ flex: 1, justifyContent: 'center' }}
                    data-testid="auction-bid-2x"
                    disabled={!canBid2x}
                    onClick={() => handlePlaceBid(minBid + inc)}
                  >
                    +{fmtCr(inc)} ({fmtCr(minBid + inc)})
                  </button>
                  <button
                    type="button"
                    className="btn sm"
                    style={{ flex: 1, justifyContent: 'center' }}
                    data-testid="auction-bid-5x"
                    disabled={!canBid5x}
                    onClick={() => handlePlaceBid(minBid + inc * 4)}
                  >
                    +{fmtCr(inc * 4)} ({fmtCr(minBid + inc * 4)})
                  </button>
                </div>

                {!bay.ok && (
                  <div data-testid="auction-garage-blocker" className="row" style={{ gap: 6, fontSize: 12, color: '#f87171' }}>
                    <ShieldAlert size={14} /> {bay.reason}
                  </div>
                )}
                {bay.ok && !liveLot.playerLeading && st.credits < minBid && (
                  <div data-testid="auction-balance-blocker" className="row" style={{ gap: 6, fontSize: 12, color: '#f87171' }}>
                    <ShieldAlert size={14} /> Insufficient Apex Coins for minimum bid ({fmtCr(minBid)}).
                  </div>
                )}
                {liveLot.playerLeading && (
                  <div data-testid="auction-leading-note" style={{ fontSize: 12, color: '#3ddc84' }}>
                    You hold the leading bid ({fmtCr(liveLot.currentBid)} reserved from Apex Coins).
                  </div>
                )}
                {bidError && (
                  <div style={{ fontSize: 12, color: '#f87171' }}>{bidError}</div>
                )}

                <button
                  type="button"
                  className="btn ghost sm"
                  data-testid="auction-pass-btn"
                  onClick={handleFastForward}
                  style={{ justifyContent: 'center' }}
                >
                  <FastForward size={13} /> Pass / Fast-Forward Lot
                </button>
              </div>
            )}
          </Card>

          {/* Live Bidder Feed */}
          <Card style={{ padding: 14, display: 'grid', gap: 8 }}>
            <div className="row spread">
              <div className="eyebrow">Live Bid Feed</div>
              <span className="dim mono" style={{ fontSize: 11 }}>{liveLot.feed.length} bid{liveLot.feed.length === 1 ? '' : 's'}</span>
            </div>
            <div
              data-testid="auction-bid-feed"
              style={{ display: 'grid', gap: 6, maxHeight: 230, overflowY: 'auto', paddingRight: 2 }}
            >
              {liveLot.feed.length === 0 && (
                <div className="dim" style={{ fontSize: 12.5, padding: '8px 0' }}>
                  Waiting for opening bid at {fmtCr(liveLot.startingPrice)}…
                </div>
              )}
              {liveLot.feed.map((b, i) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 10,
                    border: `1px solid ${i === 0 ? (b.isPlayer ? 'rgba(61,220,132,0.5)' : 'var(--accent)') : 'var(--line)'}`,
                    background: b.isPlayer ? 'rgba(61,220,132,0.08)' : 'rgba(255,255,255,0.02)',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: b.isPlayer ? '#3ddc84' : '#fff' }}>
                      {b.handle} {b.note && <span className="dim" style={{ fontSize: 10.5, fontWeight: 500 }}>· {b.note}</span>}
                    </div>
                    <div className="dim" style={{ fontSize: 11 }}>{b.location}</div>
                  </div>
                  <div className="mono" style={{ fontWeight: 800, flex: 'none' }}>{fmtCr(b.amount)}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
