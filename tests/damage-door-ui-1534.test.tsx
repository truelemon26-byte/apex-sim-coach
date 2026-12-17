// @vitest-environment jsdom
// v1.5.34: the damaged-car launch modal (three choices, shortfall, Escape) and the selectable garage door on the Garage hero.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import { careerCarById, damageLaunchCheck, doorById, buyGarage, buyCar, emptyCareer, startCareer, tx, type CareerState } from '../src/shared/career'

vi.mock('../src/renderer/src/lib/voice', () => ({ currentEngine: () => 'system', onSpeaking: () => () => {}, speak: () => {}, say: () => {} }))

const abarth = careerCarById('hh-abarth500')!
const AT = '2027-01-04T10:00:00Z'
function damaged(credits: number): CareerState {
  const st = buyCar(tx(buyGarage(startCareer(emptyCareer(), AT, { hardcore: false }), 'lockup'), 100000, 'bonus', 'FIXTURE'), abarth)
  return { ...st, credits, cars: st.cars.map((c) => ({ ...c, damage: { zones: { front: 45, rear: 0, left: 10, right: 0, centre: 20 }, updatedAt: AT, sessions: 1, log: [] } })) } as CareerState
}
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)) })

describe('damaged-car launch modal', () => {
  it('asks before launch and resolves with the chosen option; Escape cancels; a short bill shows the shortfall', async () => {
    MotionGlobalConfig.skipAnimations = true
    ;(window as unknown as { apex: unknown }).apex = { app: { openExternal: async () => true } }
    const { DamageLaunchModal } = await import('../src/renderer/src/components/career/DamageLaunchModal')
    const { askDamage } = await import('../src/renderer/src/lib/damagePrompt')
    const { useApp } = await import('../src/renderer/src/lib/store')
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: true } })
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(<DamageLaunchModal />) })
    expect(host.querySelector('[data-testid="damage-launch-modal"]')).toBeNull()

    const st = damaged(100000)
    const info = damageLaunchCheck(st, st.cars[0].uid, abarth, 'Brands Hatch — Race')!
    let p = askDamage(info); await tick()
    expect(host.querySelector('[data-testid="damage-launch-modal"]')).toBeTruthy()
    expect(host.textContent).toContain('Brands Hatch — Race')
    expect(host.querySelector('[data-testid="damage-launch-zones"]')!.children.length).toBe(info.zones.length)
    for (const id of ['damage-launch-repair', 'damage-launch-damaged', 'damage-launch-cancel']) expect(host.querySelector('[data-testid="' + id + '"]')).toBeTruthy()
    await act(async () => { (host.querySelector('[data-testid="damage-launch-repair"]') as HTMLButtonElement).click() })
    expect(await p).toBe('repair')
    await tick()
    expect(host.querySelector('[data-testid="damage-launch-modal"]')).toBeNull()

    p = askDamage(info); await tick()
    await act(async () => { (host.querySelector('[data-testid="damage-launch-damaged"]') as HTMLButtonElement).click() })
    expect(await p).toBe('launch')

    p = askDamage(info); await tick()
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })) })
    expect(await p).toBe('cancel')

    const poor = { ...damaged(1) }
    const short = damageLaunchCheck(poor, poor.cars[0].uid, abarth)!
    p = askDamage(short); await tick()
    expect(host.querySelector('[data-testid="damage-launch-short"]')).toBeTruthy()
    await act(async () => { (host.querySelector('[data-testid="damage-launch-cancel"]') as HTMLButtonElement).click() })
    expect(await p).toBe('cancel')
    await act(async () => { root.unmount() })
  })
})

describe('garage door on the Garage hero', () => {
  it('draws the chosen door style, and no rolling door with reduced motion', async () => {
    MotionGlobalConfig.skipAnimations = true
    const { GaragePhoto } = await import('../src/renderer/src/components/career/photos')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: false } })
    await act(async () => { root.render(<GaragePhoto height={200} tier="lockup" door={doorById('chequered')} />) })
    const door = host.querySelector('[data-testid="garage-door"]')
    expect(door).toBeTruthy()
    expect(door!.getAttribute('data-door')).toBe('chequered')
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: true } })
    await tick()
    expect(host.querySelector('[data-testid="garage-door"]')).toBeNull()
    await act(async () => { root.unmount() })
  })
})
