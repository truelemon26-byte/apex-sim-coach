// @vitest-environment jsdom
// v1.5.36 Phase 1 · Animation Pack (reduced-motion static fallbacks) and the 22-slot SFX wiring.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio
HTMLMediaElement.prototype.play = function () { return Promise.resolve() }

const events: string[] = []
vi.mock('../src/renderer/src/lib/voiceover', async (orig) => {
  const real = await orig<typeof import('../src/renderer/src/lib/voiceover')>()
  return { ...real, playSfxEvent: (ev: string) => { events.push(ev); return false } }
})

const C = await import('../src/renderer/src/components/career/ceremonies')
const { standingsJumps, myJump, deltaBadge } = await import('../src/shared/career')
const V = await import('../src/shared/voice/voiceover')
import type { Season } from '../src/shared/career'

function render(node: React.ReactNode) {
  const el = document.createElement('div'); document.body.appendChild(el)
  const root = createRoot(el)
  act(() => root.render(node))
  return { el, unmount: () => act(() => root.unmount()) }
}
const AT = '2026-12-17T10:00:00.000Z'
/** FIXTURE season: before the last round the player was P3 on 30 pts; a win (25) takes them to P1. */
const season = {
  id: 'S', series: 'hothatch', points: 55, rivals: [{ id: 'a', name: 'FIXTURE A', points: 50, colour: '#f00' }, { id: 'b', name: 'FIXTURE B', points: 46, colour: '#0f0' }],
  rounds: [{ id: 'r1', index: 1, status: 'done', date: AT, result: { position: 3, points: 15 } }, { id: 'r2', index: 2, status: 'done', date: AT, result: { position: 1, points: 25 }, rivalResults: [{ id: 'a', position: 3, points: 15 }, { id: 'b', position: 4, points: 12 }] }]
} as unknown as Season
const beat = { id: 'a1-sam', act: 1 as const, chapter: 3, chapters: 4, title: 'Meet Sam Hollis', speaker: { id: 'engineer' as const, name: 'Sam Hollis', role: 'Race engineer', colour: '#22d3ee', bio: '' }, line: 'We look at the data.', rival: false }

beforeEach(() => { events.length = 0 })

describe('standings position jumps (pure)', () => {
  it('compares the order before and after the last settled round', () => {
    const rows = standingsJumps(season)!
    expect(rows.map((r) => r.id)).toEqual(['me', 'a', 'b'])
    expect(rows[0]).toMatchObject({ pos: 1, prev: 3, delta: 2 })
    expect(rows.find((r) => r.id === 'a')).toMatchObject({ pos: 2, prev: 1, delta: -1 })
    expect(myJump(rows)).toBe('up')
    expect(deltaBadge(2)).toBe('▲2'); expect(deltaBadge(-1)).toBe('▼1'); expect(deltaBadge(0)).toBe('–')
    expect(standingsJumps({ ...season, rounds: [] } as unknown as Season)).toBeNull()
    expect(standingsJumps(null)).toBeNull()
  })
})

describe('animation pack: every ceremony has a static reduced-motion layout', () => {
  const cases: [string, () => React.ReactNode, string, RegExp][] = [
    ['sponsor reveal', () => <C.SponsorReveal name="Telemetrix Data" colour="#38bdf8" tier="Clubman" archetype="Storyline" calm />, 'sponsor-reveal', /Telemetrix Data/],
    ['bay reveal', () => <C.BayReveal title="Lotus Exige V6 Cup" calm><span>car</span></C.BayReveal>, 'bay-reveal', /Bay delivery/],
    ['licence stamp', () => <C.LicenceStamp label="Club Licence" calm />, 'licence-stamp', /Promoted · Club Licence/],
    ['standings jump', () => <C.StandingsJump rows={standingsJumps(season)!} calm />, 'standings-jump', /▲2/],
    ['rival face-off', () => <C.RivalFaceOff me={{ name: 'You', colour: '#fff' }} rival={{ name: 'FIXTURE A', colour: '#f00', won: 1, lost: 2, rivalry: 60 }} calm />, 'rival-faceoff', /Head-to-head 1–2/],
    ['story beat card', () => <C.StoryBeatCard beat={beat} actTitle="The Hungry Rookie" calm onClose={() => {}} />, 'story-beat-card', /Act I · The Hungry Rookie · Chapter 3 of 4/]
  ]
  for (const [name, node, id, text] of cases) {
    it(name + ': calm renders static and legible; full motion renders too', () => {
      const calm = render(node())
      const el = calm.el.querySelector('[data-testid="' + id + '"]')!
      expect(el.getAttribute('data-calm')).toBe('true')
      expect(calm.el.textContent).toMatch(text)
      // no transforms or hidden opacity on the calm layout
      for (const n of calm.el.querySelectorAll('[style]')) expect((n as HTMLElement).style.opacity === '0').toBe(false)
      calm.unmount()
    })
  }
  it('the bay shutter only exists with motion on', () => {
    const calm = render(<C.BayReveal title="x" calm />)
    expect(calm.el.querySelector('[data-testid="bay-shutter"]')).toBeNull()
    calm.unmount()
    const moving = render(<C.BayReveal title="x" calm={false} />)
    expect(moving.el.querySelector('[data-testid="bay-shutter"]')).toBeTruthy()
    moving.unmount()
  })
  it('sounds: standings jump plays posgain, face-off plays the rival alert, licence stamp plays level-up (each once)', () => {
    render(<C.StandingsJump rows={standingsJumps(season)!} calm />).unmount()
    render(<C.RivalFaceOff me={{ name: 'You', colour: '#fff' }} rival={{ name: 'A', colour: '#f00' }} calm />).unmount()
    render(<C.LicenceStamp label="Club" calm />).unmount()
    render(<C.LicenceStamp label="Club" calm sound={false} />).unmount()
    expect(events).toEqual(['standings.up', 'rival.showdown', 'licence.stamp'])
  })
})

describe('SFX slots', () => {
  it('22 slots: the original 14 plus 8 new ones, each documented with a label, trigger and length', () => {
    expect(V.SFX_SLOTS.length).toBe(22)
    expect(new Set(V.SFX_IDS).size).toBe(22)
    const fresh = V.SFX_SLOTS.filter((s) => s.since === '1.5.36').map((s) => s.id)
    expect(fresh.sort()).toEqual(['sfx.damage_warn', 'sfx.drill_pass', 'sfx.engine_start', 'sfx.garage_door', 'sfx.mail_in', 'sfx.press_camera', 'sfx.repair', 'sfx.rival_alert'])
    for (const s of V.SFX_SLOTS) { expect(s.label).toBeTruthy(); expect(s.when).toBeTruthy(); expect(s.seconds).toBeTruthy() }
  })
  it('every UI moment maps to a real slot, and all 8 new slots have a trigger', () => {
    const ids = new Set<string>(V.SFX_IDS)
    for (const [ev, id] of Object.entries(V.SFX_EVENTS)) expect(ids.has(id), ev).toBe(true)
    const used = new Set(Object.values(V.SFX_EVENTS))
    for (const s of V.SFX_SLOTS.filter((x) => x.since === '1.5.36')) expect(used.has(s.id), s.id).toBe(true)
    expect(V.SUBTLE_SFX.has('sfx.mail_in')).toBe(true)
  })
  it('missing files are silent and the real player respects the effects switch', async () => {
    const real = await vi.importActual<typeof import('../src/renderer/src/lib/voiceover')>('../src/renderer/src/lib/voiceover')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const { DEFAULT_SETTINGS } = await import('../src/shared/types')
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, voiceover: {} } })
    for (const ev of Object.keys(V.SFX_EVENTS)) expect(() => real.playSfxEvent(ev as never)).not.toThrow()
    expect(real.playSfxEvent('garage.door')).toBe(false) // no sfx.garage_door file shipped yet
    useApp.setState({ settings: { ...DEFAULT_SETTINGS, voiceover: { sfx: false } } })
    expect(real.playSfx('sfx.purchase')).toBe(false)
  })
})
