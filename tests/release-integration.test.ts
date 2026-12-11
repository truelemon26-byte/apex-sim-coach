// @vitest-environment jsdom
// release-demo (1.5.0-demo) integration: the wiring between the merged feature branches.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AWARD_MODELS, AWARD_RULES, awardSummary, cupAwardId, cupAwards, emptyCareer, type CareerState } from '../src/shared/career'
import { landingFor, type RendererSnapshot } from '../src/shared/trayMode'

const ROOT = join(__dirname, '..')
const src = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const trophy = (award: string, at: string, title = 'x') => ({ id: `t-${award}-${at}`, at, title, detail: 'Season 1, Clubman Cup', tier: 'gold' as const, seasonId: 's1', award })

describe('Clubman Cup awards in the Trophy Room', () => {
  it('maps every clubman-cup/<series>/<kind> award id onto the cup shelf with the Meshy victory cup; repeats are counted', () => {
    const st: CareerState = { ...emptyCareer(), trophies: [
      trophy(cupAwardId('hothatch', 'round-win'), '2027-02-01T10:00:00Z', 'Cup win — Magione'),
      trophy(cupAwardId('hothatch', 'round-win'), '2027-02-08T10:00:00Z', 'Cup win — Vallelunga'),
      trophy(cupAwardId('hothatch', 'champion'), '2027-03-01T10:00:00Z'),
      trophy(cupAwardId('vwclub', 'runner-up'), '2027-04-01T10:00:00Z'),
      trophy(cupAwardId('touring', 'perfect-season'), '2027-05-01T10:00:00Z'),
      { id: 'other', at: '2027-01-01T00:00:00Z', title: 'First win', detail: '', tier: 'gold' as const }
    ] }
    const a = cupAwards(st)
    expect(a.map((x) => x.awardId)).toEqual(['clubman-cup/touring/perfect-season', 'clubman-cup/hothatch/champion', 'clubman-cup/vwclub/runner-up', 'clubman-cup/hothatch/round-win'])
    expect(a.every((x) => x.kind === 'cup' && x.model === AWARD_MODELS.circuit)).toBe(true)
    expect(a.find((x) => x.awardId === 'clubman-cup/hothatch/round-win')!.count).toBe(2)
    expect(a.find((x) => x.awardId === 'clubman-cup/hothatch/champion')!.name).toBe('Hot Hatch Cup — champion')
    expect(awardSummary(st, []).cup).toHaveLength(4)
    expect(AWARD_RULES.cup.title).toBe('Clubman Cup awards')
  })
  it('no cup trophies → no cup shelf entries', () => {
    expect(cupAwards(emptyCareer())).toEqual([])
  })
})

describe('tray mode covers every launch kind', () => {
  const snap = (p: Partial<RendererSnapshot> = {}): RendererSnapshot => ({ route: 'career', trackKey: null, selectedSessionId: null, careerTab: 'hub', careerSel: null, careerEntered: true, acLaunch: null, gridPlans: {}, ...p })
  it('Clubman Cup and Free Roam land on their own tabs after the race', () => {
    expect(landingFor(snap({ cupLaunch: { tagId: 'c1:race', roundId: 'c1', at: '' } }), 'cup', 'finished')).toEqual({ route: 'career', careerTab: 'cup', careerSel: 'c1' })
    expect(landingFor(snap({ acLaunch: { tagId: 'fr', label: 'Free Roam', freeroam: { mapKey: 'ac:x', carUid: 'u' }, at: '' } }), 'freeroam', 'finished')).toEqual({ route: 'career', careerTab: 'freeroam', careerSel: null })
    expect(landingFor(null, 'cup', 'closed-early').route).toBe('career')
  })
  it('the renderer waits for the cup and free-roam launch markers and carries the cup marker in its snapshot', () => {
    const t = src('src/renderer/src/lib/tray.ts')
    expect(t).toMatch(/NEEDS_LAUNCH_MARKER = new Set\(\[[^\]]*'cup'[^\]]*'freeroam'/)
    expect(t).toMatch(/cupLaunch: useCup\.getState\(\)\.launch/)
    expect(t).toMatch(/useCup\.setState\(\{ launch: s\.cupLaunch/)
  })
  it('every launch (career, try-out, benchmark, cup, free roam) goes through the one ac:launch handler that hands over to the tray', () => {
    const m = src('src/main/index.ts')
    expect(m.match(/raceTray\?\.begin\(/g)).toHaveLength(1)
    for (const f of ['src/renderer/src/lib/cup.ts', 'src/renderer/src/lib/career.ts']) expect(src(f)).toMatch(/api\.ac\.launch\(/)
    // tray begin() skips only fixtures and screenshot runs, never a kind
    expect(src('src/main/raceTray.ts')).not.toMatch(/tag\.kind === '(cup|freeroam|tryout|bench)'/)
  })
  it('Free Roam miles are also counted in the main process, so a drive in tray mode still records', () => {
    const m = src('src/main/index.ts')
    expect(m).toMatch(/freeRoamOdo\.odo = stepOdo\(/)
    expect(m).toMatch(/freeRoamMetres/)
    expect(src('src/renderer/src/lib/career.ts')).toMatch(/Math\.max\(odo\.metres, Number\(msg\.freeRoamMetres\) \|\| 0\)/)
  })
  it('2REAL settings are restored by the race watcher (tray or not)', () => {
    const m = src('src/main/index.ts')
    expect(m).toMatch(/watchRace\(h, env, bench, restore\)/)
    expect(m).toMatch(/if \(cleanup\) await cleanup\(\)/)
  })
})

describe('voiceover wiring', () => {
  it('registers a voiceover pause hook with the race tray and reopens the window with ?reopen=tray', () => {
    const m = src('src/main/index.ts')
    expect(m).toMatch(/raceTray\.registerHook\(\{ name: 'voiceover narration'/)
    expect(m).toMatch(/reopen: !o\.peek/)
    expect(src('src/renderer/src/lib/tray.ts')).toMatch(/markTrayReopen\(\)/)
  })
  it('screen lines stay quiet just after a tray reopen; events still play', async () => {
    class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(s: string) { this.src = s } play() { return Promise.resolve() } pause() {} }
    ;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio
    const vo = await import('../src/renderer/src/lib/voiceover')
    vo.setLaunchProbe(() => null); vo.stopVoiceover(); vo.resetTrayReopen()
    vo.markTrayReopen()
    expect(vo.screensQuiet()).toBe(true)
    expect(vo.narrateScreen('career.tab.hub')).toBe(true) // swallowed so the generated voice stays quiet too
    expect(vo.voBusy()).toBe(false)
    expect(vo.narrateEvent('race.win')).toBe(true)
    expect(vo.voBusy()).toBe(true)
    vo.stopVoiceover(); vo.resetTrayReopen()
    expect(vo.screensQuiet()).toBe(false)
    expect(vo.screensQuiet(Date.now() + 10000)).toBe(false)
  })
  it('announces the Cup invitation once per invitation and the Free Roam milestone when a drive earns one', async () => {
    const n = await import('../src/renderer/src/lib/careerNarration')
    localStorage.clear()
    expect(n.claimCupInviteAnnouncement('hothatch:s1')).toBe(true)
    expect(n.claimCupInviteAnnouncement('hothatch:s1')).toBe(false)
    expect(n.claimCupInviteAnnouncement('vwclub:s2')).toBe(true)
    expect(src('src/renderer/src/components/career/cup.tsx')).toMatch(/claimCupInviteAnnouncement\(inviteKey\)\) announceCupInvite\(\)/)
    expect(src('src/renderer/src/lib/careerNarration.ts')).toMatch(/nf\.sessions === \(pf\?\.sessions \?\? 0\) \+ 1\) announceFreeRoamMilestone\(\)/)
  })
})
