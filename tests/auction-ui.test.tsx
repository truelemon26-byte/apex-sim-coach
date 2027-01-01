// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.setConfig({ testTimeout: 30000 })
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
;(window as unknown as { __apexMute: boolean }).__apexMute = true
;(window as unknown as { apex: unknown }).apex = {
  career: {
    set: async () => true,
    get: async () => ({}),
    skins: async () => [],
    showroomCar: async () => null,
    showroomPhoto: async () => null,
    listShowroomSkins: async () => [],
    carBio: async () => ({ tags: [], specs: {}, torqueCurve: [], powerCurve: [] }),
    slots: { autosave: async () => null },
  },
  telemetry: {},
  ac: {},
  voice: { speak: async () => null },
}

// Mock 3D showroom mount in jsdom (WebGL is not available in jsdom; note in report)
vi.mock('../src/renderer/src/components/showroom/viewer.js', () => ({
  mountShowroom: (parent: HTMLElement) => {
    const el = document.createElement('div')
    el.setAttribute('data-testid', 'mock-showroom-mounted')
    parent.appendChild(el)
    return () => { el.remove() }
  },
}))

const mount = async (el: React.ReactElement) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(el) })
  await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  return { host, root, unmount: async () => { await act(async () => { root.unmount() }); host.remove() } }
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('Monthly Car Auction UI flow', () => {
  it('shows the 5-car invite in Inbox, supports Decline without launching, and displays Expired after 1 in-game day', async () => {
    const E = await import('../src/shared/career')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { Inbox } = await import('../src/renderer/src/components/career/rivals')
    const { Ctx } = await import('../src/renderer/src/pages/career/ctx')

    let st = E.startCareer(E.emptyCareer(), '2027-04-01T09:00:00Z', { hardcore: false })
    st = E.tx(st, 300_000, 'bonus', 'Test bankroll')
    st = E.buyGarage(st, 'lockup')
    st = E.syncAuction(E.syncCalendar(st, '2027-04-01'))
    useCareer.setState({ st, loaded: true })

    const nav = vi.fn()
    const { host, unmount } = await mount(
      React.createElement(Ctx.Provider, { value: { ask: () => {}, go: nav, sel: null } }, React.createElement(Inbox)),
    )

    // Open the auction email
    const mailRow = host.querySelector('[data-testid="mail-auction:2027-04"]') as HTMLElement
    expect(mailRow).toBeTruthy()
    await act(async () => { (mailRow.firstElementChild as HTMLElement).click() })

    const pane = host.querySelector('[data-testid="inbox-reading-pane"]')!
    expect(pane.textContent).toContain('Monthly Car Auction')
    expect(pane.textContent).toContain('50% of Dealership')
    expect(pane.textContent).toContain('Accept & Attend Auction')
    expect(pane.textContent).toContain('Decline')

    // Click Decline -> no auction launched
    const declineBtn = Array.from(pane.querySelectorAll('button')).find((b) => b.textContent?.includes('Decline'))!
    await act(async () => { declineBtn.click() })
    expect(nav).not.toHaveBeenCalled()
    expect(E.auctionOf(useCareer.getState().st).invites[0].status).toBe('declined')

    await unmount()

    // Test Expired after +1 in-game day
    let st2 = E.syncAuction(E.syncCalendar(E.buyGarage(E.tx(E.startCareer(E.emptyCareer(), '2027-05-01T09:00:00Z', { hardcore: false }), 200_000, 'bonus', 'bank'), 'lockup'), '2027-05-01'))
    const nextDay = E.simulateCalendar(st2, { kind: 'day' }, { today: '2027-05-01' }).state
    st2 = E.syncAuction(nextDay)
    useCareer.setState({ st: st2, loaded: true })

    const m2 = await mount(
      React.createElement(Ctx.Provider, { value: { ask: () => {}, go: nav, sel: null } }, React.createElement(Inbox)),
    )
    const expRow = m2.host.querySelector('[data-testid="mail-auction:2027-05"]') as HTMLElement
    expect(expRow.textContent).toContain('[EXPIRED]')
    await act(async () => { (expRow.firstElementChild as HTMLElement).click() })
    const pane2 = m2.host.querySelector('[data-testid="inbox-reading-pane"]')!
    expect(pane2.textContent).toContain('EXPIRED')
    expect(pane2.textContent).not.toContain('Accept & Attend Auction')
    await m2.unmount()
  })

  it('Accept opens Auction screen with 3D stage, manufacturer/model/year/specs, live bidding, 5 lots in sequence, and returns to inbox', async () => {
    const E = await import('../src/shared/career')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { Auction } = await import('../src/renderer/src/pages/career/Auction')
    const { Ctx } = await import('../src/renderer/src/pages/career/ctx')

    let st = E.startCareer(E.emptyCareer(), '2027-06-01T09:00:00Z', { hardcore: false })
    st = E.tx(st, 2_000_000, 'bonus', 'High roller bankroll')
    st = E.buyGarage(st, 'unit') // multiple bays
    st = E.syncAuction(E.syncCalendar(st, '2027-06-01'))
    const inv = E.auctionOf(st).invites[0]
    st = E.acceptAuctionInvite(st, inv.id)
    useCareer.setState({ st, loaded: true })

    const nav = vi.fn()
    const { host, unmount } = await mount(
      React.createElement(Ctx.Provider, { value: { ask: () => {}, go: nav, sel: inv.id } }, React.createElement(Auction)),
    )

    // Verify Lot 1 of 5, 3D stage, manufacturer, model, specs, watchers
    expect(host.querySelector('[data-testid="auction-lot-counter"]')?.textContent).toContain('LOT 1 OF 5')
    expect(host.querySelector('[data-testid="auction-3d-stage"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="mock-showroom-mounted"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="auction-manufacturer"]')?.textContent?.trim().length).toBeGreaterThan(0)
    expect(host.querySelector('[data-testid="auction-model-name"]')?.textContent?.trim().length).toBeGreaterThan(0)
    expect(host.querySelector('[data-testid="auction-specs"]')?.textContent).toContain('Manufacturer')
    expect(host.querySelector('[data-testid="auction-watchers"]')?.textContent).toContain('watching')

    // Place a bid on Lot 1 -> reserves Apex Coins
    const beforeBal = useCareer.getState().st.credits
    const bidBtn = host.querySelector('[data-testid="auction-bid-btn"]') as HTMLButtonElement
    expect(bidBtn.disabled).toBe(false)
    await act(async () => { bidBtn.click() })
    expect(useCareer.getState().st.credits).toBeLessThan(beforeBal)
    expect(host.querySelector('[data-testid="auction-active-hold"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="auction-bid-feed"]')?.textContent).toContain(E.fmtCr(inv.lots[0].startingPrice))

    // Step through all 5 lots sequentially using Pass/Fast-Forward -> Next Lot -> Finish & Return to Inbox
    for (let lot = 1; lot <= 5; lot++) {
      expect(host.querySelector('[data-testid="auction-lot-counter"]')?.textContent).toContain(`LOT ${lot} OF 5`)
      const passBtn = host.querySelector('[data-testid="auction-pass-btn"]') as HTMLButtonElement | null
      if (passBtn) {
        await act(async () => { passBtn.click() })
        await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
      }
      const nextBtn = host.querySelector('[data-testid="auction-next-lot"]') as HTMLButtonElement
      expect(nextBtn).toBeTruthy()
      await act(async () => { nextBtn.click() })
      await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
    }

    // After Lot 5 finishes, auction closes and returns to inbox ('hub')
    expect(nav).toHaveBeenCalledWith('hub')
    expect(E.auctionOf(useCareer.getState().st).invites[0].status).toBe('completed')
    expect(E.verifyLedger(useCareer.getState().st).ok).toBe(true)

    await unmount()
  })
})
