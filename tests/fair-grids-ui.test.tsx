// @vitest-environment jsdom
// v1.5.2 Grid balance panel (race briefing, information only) and the Settings → Career balancing card.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { buildGrid, buildOneMakeGrid, balanceOptionsFrom, ensureRoster, emptyCareer, rosterFor, RIVAL_NAMES } from '../src/shared/career'
import { realCars } from './helpers/realCars'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roster = () => rosterFor(ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, 11), '2027-01-01T00:00:00Z'), 'hothatch')
const HOT = ['abarth500', 'ks_alfa_mito_qv', 'j8_honda_civic_eg6', 'j8_honda_civic_ek9_type_r_98', 'pb_escort_rs_92', 'rs_focus_2003', 'ks_audi_a1s1']
async function mount(node: React.ReactNode) {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(node) })
  return { host, root }
}

describe('Grid balance panel', () => {
  it('shows every car’s index, ballast and restrictor, the spread, and that the player is untouched', async () => {
    const { installed } = await realCars()
    const plan = buildGrid({ series: 'hothatch', playerModel: 'abarth500', playerSkin: 'a', pool: HOT, installed: installed.map((c) => ({ ...c, skins: ['a', 'b', 'c', 'd'] })), rivals: roster(), size: 8, suggested: 85, eventId: 'ui' })
    const { GridBalancePanel } = await import('../src/renderer/src/components/career/GridBalancePanel')
    const { host } = await mount(<GridBalancePanel plan={plan} playerName="Liam Gate" names={{ abarth500: 'Abarth 500 EsseEsse' }} />)
    expect(host.querySelector('[data-testid="grid-balance"]')).toBeTruthy()
    expect(host.querySelectorAll('[data-testid="gb-row"]')).toHaveLength(8)
    const me = host.querySelector('[data-testid="gb-row-me"]')!
    expect(me.textContent).toContain('Liam Gate'); expect(me.textContent).toContain('Abarth 500 EsseEsse')
    expect(host.querySelector('[data-testid="gb-mode"]')!.textContent).toBe('Your car is the reference')
    expect(host.querySelector('[data-testid="gb-tol"]')!.textContent).toBe('Band ±4%')
    expect(host.querySelector('[data-testid="gb-spread"]')!.textContent).toMatch(/Spread \d+\.\d% → \d+\.\d%/)
    expect(host.querySelector('[data-testid="gb-player"]')!.textContent).toMatch(/no ballast, no restrictor/)
    expect(host.textContent).toContain('Settings → Career')
    expect(host.textContent).toMatch(/\+\d+ kg/) // at least one AI car is ballasted
  })
  it('one-make cups read as identical cars with nothing applied', async () => {
    const { installed } = await realCars()
    const plan = buildOneMakeGrid({ series: 'hothatch', playerModel: 'ks_alfa_mito_qv', installed: installed.map((c) => ({ ...c, skins: ['a', 'b', 'c', 'd', 'e', 'f'] })), rivals: roster(), size: 6, suggested: 85, eventId: 'cup' })
    const { GridBalancePanel } = await import('../src/renderer/src/components/career/GridBalancePanel')
    const { host } = await mount(<GridBalancePanel plan={plan} playerName="Liam" />)
    expect(host.querySelector('[data-testid="gb-mode"]')!.textContent).toBe('One-make: identical cars')
    expect(host.textContent).toContain('no ballast or restrictor')
    expect(host.textContent).not.toMatch(/\+\d+ kg/)
  })
})

describe('Settings → Career: Grid balance', () => {
  it('holds tolerance, ballast, restrictor and equalise options and writes them to settings.careerBalance', async () => {
    const { CareerBalanceCard } = await import('../src/renderer/src/pages/Settings')
    const calls: unknown[] = []
    const { host } = await mount(<CareerBalanceCard settings={{ careerBalance: { tolerancePct: 6 } } as never} set={(p) => calls.push(p)} />)
    expect(host.querySelector('[data-testid="settings-career-balance"]')).toBeTruthy()
    expect(host.textContent).toContain('Career · Grid balance')
    const sel = host.querySelector('select[aria-label="Matching tolerance"]') as HTMLSelectElement
    expect(sel.value).toBe('6')
    const sw = (n: string) => host.querySelector(`button[data-narrate^="${n}:"]`) as HTMLElement
    expect([sw('Ballast'), sw('Restrictor'), sw('Include my car when equalising'), sw('Balance AI cars by performance')].every(Boolean)).toBe(true)
    await act(async () => { sw('Ballast').click() })
    expect(calls.at(-1)).toMatchObject({ careerBalance: { tolerancePct: 6, ballast: false } })
    expect(balanceOptionsFrom({ tolerancePct: 6, ballast: false }).ballast).toBe(false)
  })
})
