// v1.5.38 Phase 1 audit · regression tests for every fix found while auditing v1.5.36–v1.5.38 (pure logic).
// All career data below is FIXTURE data built in the test; nothing here is real driver data.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  SALARY_BAND, SPONSORS, TEAMS, TIER_PROFILES, advanceStory, answerStoryEmail, buildInbox, clampSalary, emptyCareer, hasStoryFlag, inboxOf, isLaterTier,
  seatOffers, storyOf, tierKeyFor, tierPrizeScale, tierProfileFor, tierReputation, type CareerState, type Season
} from '../src/shared/career'
import { introMode, splashCloseDelay } from '../src/shared/startup'
import { recordExam, moduleExam, academyOf } from '../src/shared/programme/academy'
import { SFX_EVENTS, SFX_SLOTS } from '../src/shared/voice/voiceover'
import { disposeObject3D, disposeRenderer } from '../src/renderer/src/lib/threeDispose'
import type { Progress } from '../src/shared/types'

const AT = '2026-12-17T10:00:00.000Z'
function fixtureSeason(n: number, o: { done?: boolean; pos?: number; id?: string; number?: number } = {}): Season {
  const rounds = Array.from({ length: Math.max(n, 6) }, (_, i) => ({
    id: (o.id ?? 'S1') + 'r' + i, index: i + 1, status: i < n ? 'done' : 'upcoming', date: AT, fallback: false, track: { key: 't', name: 'FIXTURE Track', folder: 't' },
    ...(i < n ? { result: { position: o.pos ?? 1, points: 25, prize: 0, bonuses: [], costs: 0, basis: 'ac-result', clean: true }, rivalResults: [{ id: 'p1', quali: 2, race: 2, position: 2, points: 18 }] } : {})
  }))
  return { id: o.id ?? 'S1', number: o.number ?? 1, series: 'hothatch', carUid: 'c1', tier: 1, startDate: AT, rounds, rivals: [{ id: 'p1', name: 'FIXTURE Rival', points: 18 * n, colour: '#f00' }], done: !!o.done, finalPosition: o.done ? o.pos ?? 1 : undefined, points: 25 * n } as unknown as Season
}
function fixtureCareer(races: number, extra: Partial<CareerState> = {}): CareerState {
  return { ...emptyCareer(), started: true, startedAt: AT, credits: 1000, cars: [{ uid: 'c1' } as never], seasons: races ? [fixtureSeason(races)] : [], rivalRoster: [{ id: 'p1', name: 'FIXTURE Rival', series: 'hothatch', delta: 0, dev: 0, aggression: 0.5, rivalry: 60, meetings: 3, h2h: { won: 1, lost: 2 } } as never], licences: ['novice'], ...extra }
}

describe('startup intro (v1.5.38) audit fixes', () => {
  it('keeps the splash open when the reveal comes before the dashboard window exists (no accidental quit)', () => {
    expect(splashCloseDelay(false)).toBeNull()
    expect(splashCloseDelay(true)).toBe(120)
  })
  it('the OS reduced-motion preference shows the still launch card, like the app setting does', () => {
    expect(introMode({ coldStart: true, settings: {}, osReducedMotion: true })).toBe('card')
    expect(introMode({ coldStart: true, settings: { reducedMotion: true } })).toBe('card')
    expect(introMode({ coldStart: true, settings: {}, osReducedMotion: false })).toBe('video')
    // the intro toggle still wins, and a tray reopen never plays it
    expect(introMode({ coldStart: true, settings: { startupIntro: false }, osReducedMotion: true })).toBe('none')
    expect(introMode({ coldStart: true, reopen: true, osReducedMotion: true })).toBe('none')
  })
  it('the main process defers the splash close until createWindow finishes and guards window-all-closed', () => {
    const main = readFileSync('src/main/index.ts', 'utf8')
    expect(main).toContain('splashAwaitingWindow')
    expect(main).toMatch(/window-all-closed', \(\) => \{ if \(startupHeld \|\| splashAwaitingWindow\) return/)
    expect(main).toContain('getAnimationSettings')
  })
  it('the Windows build check also verifies the six licence models', () => {
    const v = readFileSync('scripts/verify-win-build.mjs', 'utf8')
    for (const m of ['rookie', 'class-d', 'class-c', 'class-b', 'class-a', 'pro']) expect(v).toContain("'" + m + "'")
    expect(v).toContain("'glTF'")
  })
})

describe('tier profiles: manufacturer clubs follow their parent series', () => {
  it('GT-parent clubs get the GT4 / GT3 profile, prize scaling and podium reputation', () => {
    expect(tierKeyFor('club-lotus')).toBe('gt4')
    expect(tierProfileFor('club-porsche').key).toBe('gt4')
    expect(tierProfileFor('club-ferrari').key).toBe('gt3')
    expect(tierPrizeScale('club-mclaren')).toBe(TIER_PROFILES.gt4.prizeScale)
    expect(tierReputation('club-ferrari', 1)).toBe(TIER_PROFILES.gt3.repPerPodium + 1)
    expect(isLaterTier('club-lotus')).toBe(true)
  })
  it('hot-hatch clubs stay Clubman and the base series are unchanged', () => {
    expect(tierProfileFor('club-audi').key).toBe('clubman')
    expect(tierPrizeScale('club-audi')).toBe(1)
    expect(tierPrizeScale('gt3')).toBe(TIER_PROFILES.gt3.prizeScale)
    expect(tierProfileFor('touring').key).toBe('touring')
    expect(tierReputation('gt4', 4)).toBe(0)
    expect(tierReputation('gt4', 0)).toBe(0)
  })
})

describe('seat renewals: salary stays within the band', () => {
  it('a huge existing contract is renewed at no more than 2× the team salary', () => {
    const team = TEAMS.find((t) => t.id === 'rw-dynamics')!
    const st = fixtureCareer(0, { seasons: [fixtureSeason(6, { done: true, pos: 1 })], team: { id: team.id, since: AT } as never, contract: { teamId: team.id, salary: team.salary * 50, podiumBonus: 100, since: AT, seasonId: 'S0' } })
    const renewal = seatOffers(st).find((o) => o.kind === 'renewal')!
    expect(renewal.salary).toBeLessThanOrEqual(team.salary * SALARY_BAND.max)
    expect(clampSalary(team, team.salary * 0.1)).toBe(team.salary * SALARY_BAND.min)
  })
  it('ten title-winning seasons in a row do not compound the salary without limit', () => {
    const team = TEAMS.find((t) => t.id === 'rw-dynamics')!
    let salary = team.salary
    for (let i = 0; i < 10; i++) {
      const st = fixtureCareer(0, { seasons: [fixtureSeason(6, { done: true, pos: 1, id: 'S' + i, number: i + 1 })], team: { id: team.id, since: AT } as never, contract: { teamId: team.id, salary, podiumBonus: 100, since: AT, seasonId: 'S' + (i - 1) } })
      salary = seatOffers(st).find((o) => o.kind === 'renewal')!.salary
    }
    expect(salary).toBeLessThanOrEqual(team.salary * SALARY_BAND.max)
    expect(salary).toBeGreaterThan(team.salary)
  })
})

describe('Academy exams keep the best attempt', () => {
  const base = { completedLessons: [], drillResults: [], quizzes: {} } as unknown as Progress
  const answers = (month: number, right: number) => Object.fromEntries(moduleExam(month).map((q, i) => [q.id, i < right ? q.correct : (q.correct + 1) % q.options.length]))
  it('a worse failed retake does not replace a better failed score', () => {
    const p1 = recordExam(base, 3, answers(3, 7), AT)
    const p2 = recordExam(p1, 3, answers(3, 2), AT)
    expect(academyOf(p2).exams['3'].score).toBe(7)
    expect(academyOf(p2).exams['3'].passed).toBe(false)
  })
  it('a better retake replaces it, and a pass is never lost to a later fail', () => {
    const p1 = recordExam(base, 3, answers(3, 5), AT)
    const p2 = recordExam(p1, 3, answers(3, 9), AT)
    expect(academyOf(p2).exams['3']).toMatchObject({ score: 9, passed: true })
    const p3 = recordExam(p2, 3, answers(3, 1), AT)
    expect(academyOf(p3).exams['3']).toMatchObject({ score: 9, passed: true })
  })
})

describe('story emails can be answered from the inbox', () => {
  it('open dilemmas carry one reply button per choice and the sponsor email names the real sponsor', () => {
    const st = advanceStory(fixtureCareer(1), AT)
    const mail = buildInbox(st).find((m) => m.id === 'story:d1-approach')!
    expect(mail).toBeTruthy()
    const choices = mail.actions.filter((a) => a.kind === 'story-choice')
    expect(choices.map((a) => (a as { choice: string }).choice)).toEqual(['data', 'feel'])
    expect(mail.actions.some((a) => a.kind === 'jump')).toBe(true)
    const withSponsor = advanceStory(fixtureCareer(4, { sponsors: [{ id: 'rw-bosch', since: AT, met: [] } as never] }), AT)
    const promo = buildInbox(withSponsor).find((m) => m.id === 'story:d2-promo')!
    expect(promo).toBeTruthy()
    expect(promo.from.name).toBe(SPONSORS.find((s) => s.id === 'rw-bosch')!.name)
  })
  it('answering applies the consequences, marks the email read and removes the reply buttons', () => {
    const st = advanceStory(fixtureCareer(1), AT)
    const next = answerStoryEmail(st, 'd1-approach', 'data', AT)
    expect(hasStoryFlag(next, 'dataDriven')).toBe(true)
    expect(storyOf(next).dilemmas['d1-approach'].choice).toBe('data')
    expect(inboxOf(next).read).toContain('story:d1-approach')
    const mail = buildInbox(next).find((m) => m.id === 'story:d1-approach')!
    expect(mail.actions.some((a) => a.kind === 'story-choice')).toBe(false)
    expect(() => answerStoryEmail(next, 'd1-approach', 'feel', AT)).toThrow()
  })
})

describe('SFX: chapter cards vs rival chapters', () => {
  it('rival chapters play the rival alert; other chapters play the chapter (invitation) chime', () => {
    expect(SFX_EVENTS['story.beat']).toBe('sfx.rival_alert')
    expect(SFX_EVENTS['story.chapter']).toBe('sfx.invite')
    expect(SFX_SLOTS.length).toBe(22)
    expect(new Set(Object.values(SFX_EVENTS)).size).toBeGreaterThan(10)
  })
})

describe('three.js viewers free GPU memory', () => {
  it('disposeObject3D frees every geometry, material and texture under the model', () => {
    const freed: string[] = []
    const tex = { isTexture: true, dispose: () => freed.push('tex') }
    const mesh = (n: string) => ({ geometry: { dispose: () => freed.push('geo-' + n) }, material: { map: tex, normalMap: null, dispose: () => freed.push('mat-' + n) } })
    const kids = [mesh('a'), { geometry: { dispose: () => freed.push('geo-b') }, material: [{ dispose: () => freed.push('mat-b1') }, { dispose: () => freed.push('mat-b2') }] }]
    const root = { traverse: (fn: (o: object) => void) => { fn(root); for (const k of kids) fn(k) } }
    disposeObject3D(root as never)
    expect(freed.sort()).toEqual(['geo-a', 'geo-b', 'mat-a', 'mat-b1', 'mat-b2', 'tex'].sort())
    expect(disposeObject3D(null)).toBe(0)
  })
  it('disposeRenderer releases the renderer and its WebGL context', () => {
    const calls: string[] = []
    disposeRenderer({ dispose: () => calls.push('dispose'), forceContextLoss: () => calls.push('lost'), renderLists: { dispose: () => calls.push('lists') }, domElement: { remove: () => calls.push('removed') } })
    expect(calls).toEqual(['lists', 'dispose', 'lost', 'removed'])
    expect(() => disposeRenderer(null)).not.toThrow()
  })
  it('both licence viewers use the disposal helpers and the app-wide reduced-motion hook', () => {
    for (const f of ['src/renderer/src/components/career/LicenceReveal.tsx', 'src/renderer/src/components/career/LicenceModelPreview.tsx']) {
      const src = readFileSync(f, 'utf8')
      expect(src, f).toContain('disposeObject3D(')
      expect(src, f).toContain('disposeRenderer(')
      expect(src, f).toContain('useCalm()')
      expect(src, f).not.toContain('__cleanup')
    }
  })
})

describe('reduced motion: ceremony components follow the app setting too', () => {
  it('no career ceremony component reads only the OS preference', () => {
    for (const f of ['fx.tsx', 'garage.tsx', 'rivals.tsx', 'helmet.tsx']) {
      const src = readFileSync('src/renderer/src/components/career/' + f, 'utf8')
      expect(src, f).not.toMatch(/const reduce = useReducedMotion\(\)/)
    }
    expect(readFileSync('src/renderer/src/pages/career/Trophies.tsx', 'utf8')).not.toMatch(/const reduce = useReducedMotion\(\)/)
    const parts = readFileSync('src/renderer/src/components/career/parts.tsx', 'utf8')
    expect(parts).toContain('initial={reduce ? false : { scale: 0.6, y: 40 }}')
  })
})

describe('credits', () => {
  it('Settings → Career · Audio credits every sound effect to Liam (not only win, podium and purchase)', () => {
    const src = readFileSync('src/renderer/src/components/VoiceoverSettings.tsx', 'utf8')
    expect(src).toContain('All 22 sound effects and the licence ceremony sounds supplied by Liam.')
    expect(src).toContain('{SOUNDTRACK_CREDIT}')
  })
})
