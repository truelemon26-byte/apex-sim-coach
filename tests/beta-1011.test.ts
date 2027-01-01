import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FRONT_LEAD_MAX, RACEWEAR, SPONSOR_GIFT_CHANCE, STYLE_PACE, STOCK_TRACKS, answerInterview, buildFeed, buyCar, buyGarage,
  calendarEntries, careerCarById, emptyCareer, enterRound, expireStaleInterviews, newSeason, paceDecision, pendingInterviews, postRaceDeadline,
  preRaceOpens, roundConditions, settleRound, sponsorGift, startCareer, tx, utcWeekday, weekendSessionDate, type CareerState, type Round
} from '../src/shared/career'
import { buildRaceIni, parseIni, type LaunchSpec } from '../src/shared/career/acLaunch'
import { PODIUM_TROPHIES, podiumModelForSavedTrophy, podiumPlaceForSavedTrophy } from '../src/shared/career/bundledTrophies'

const abarth = careerCarById('hh-abarth500')!
const root = join(__dirname, '..')

function career(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(tx(st, 200000, 'bonus', 'test funds'), abarth)
  return newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as Parameters<typeof newSeason>[1])
}
function onDay(st: CareerState, day: string): CareerState {
  return { ...st, calendar: { version: 1, date: day, scheduled: [], triggered: {}, reports: [], seeded: [] } }
}
function settle(st: CareerState, i: number, pos: number): CareerState {
  const s = st.seasons[0]
  const rounds = s.rounds.map((r, k) => k === i ? { ...r, status: 'done' as const, result: { position: pos, points: 10, prize: 500, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: true } } : r)
  return { ...st, seasons: [{ ...s, rounds }, ...st.seasons.slice(1)] }
}
const bare = (position: number): Round => ({ result: { position, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' } } as unknown as Round)

describe('v1.0.10 AI is unchanged', () => {
  it('keeps the v1.0.10 position fallback: a win is +1, the bottom half is -1, last is not -3', () => {
    expect(paceDecision(bare(1), 16).proposal).toBe(1)
    expect(paceDecision(bare(5), 16).proposal).toBe(0)
    expect(paceDecision(bare(12), 16).proposal).toBe(-1)
    expect(paceDecision(bare(16), 16).proposal).toBe(-1)
    expect(FRONT_LEAD_MAX).toBe(2)
    expect(STYLE_PACE['late-braker']).toBe(1)
    expect(STYLE_PACE['smooth-apex']).toBe(0)
  })
})

describe('v1.0.6 kit, hub pose and track card', () => {
  it('sells all 10 suits, 4 glove pairs and 3 boot pairs, including the Renault pieces', () => {
    const slot = (s: string) => RACEWEAR.filter((w) => w.slot === s)
    expect(slot('suit')).toHaveLength(10)
    expect(slot('gloves')).toHaveLength(4)
    expect(slot('boots')).toHaveLength(3)
    expect(RACEWEAR.map((w) => w.id)).toEqual(expect.arrayContaining(['s-renault-blue', 'g-renault', 'b-renault-blue']))
    expect(RACEWEAR.every((w) => w.driver == null)).toBe(true)
  })
  it('puts the track title and car clear of the outline, and the hub driver in the idle pose', () => {
    const weekend = readFileSync(join(root, 'src/renderer/src/pages/career/Weekend.tsx'), 'utf8')
    const hub = readFileSync(join(root, 'src/renderer/src/pages/career/Hub.tsx'), 'utf8')
    expect(weekend).toContain('left: 24, top: 16')
    expect(weekend).toContain('right: 16, top: 14')
    expect(weekend).not.toContain('bottom: 18')
    expect(hub).toContain('moment="idle"')
    expect(hub).toContain('<DriverViewer')
  })
})

describe('v1.0.7 ideal line and sponsor gifts', () => {
  it('writes the ideal line on for practice and qualifying and off for the race', () => {
    const spec = (session: LaunchSpec['session']): LaunchSpec => ({
      tag: { kind: 'weekend', id: 'r', label: 'r' }, session, car: { model: 'abarth500', skin: null },
      track: { folder: 'magione', layout: null }, driverName: 'Liam Gate', grid: [], aiLevel: 84, laps: 6,
      weather: '3_clear', timeMin: 600, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 0, fixedSetup: false
    })
    expect(parseIni(buildRaceIni(spec('practice'))).RACE.IDEAL_LINE).toBe('1')
    expect(parseIni(buildRaceIni(spec('qualifying'))).RACE.IDEAL_LINE).toBe('1')
    expect(parseIni(buildRaceIni(spec('race'))).RACE.IDEAL_LINE).toBe('0')
    expect(readFileSync(join(root, 'src/shared/career/weekend.ts'), 'utf8')).toContain('always off in the race')
  })
  it('gifts on about 1 in 16 real race podiums, charges nothing, and skips a non-podium', () => {
    expect(SPONSOR_GIFT_CHANCE).toBeCloseTo(1 / 16)
    let st = career()
    st = { ...st, sponsors: [{ id: 'rw-monster', since: '2027-01-01T00:00:00Z', met: [] }] }
    let gifts = 0
    for (let i = 0; i < 160; i++) {
      const next = sponsorGift(st, st.seasons[0], abarth, `gift-probe-${i}`, '2027-02-01T00:00:00Z')
      if (next !== st && next.news.some((n) => n.text.includes('gifted'))) gifts++
    }
    expect(gifts).toBeGreaterThanOrEqual(4)
    expect(gifts).toBeLessThanOrEqual(24)
    const before = st.credits
    const season = st.seasons[0]
    const round = season.rounds[0]
    st = enterRound(st, round.id, abarth, 'semipro', new Date('2027-01-05T10:00:00Z'))
    const p4 = settleRound(st, round.id, { position: 4, basis: 'ac-result', cleanLaps: 4, incidents: 0, spreadOk: true, cleanRun: 4, spread: 0.3 }, abarth, [], '2027-01-05T12:00:00Z')
    expect(p4.news.some((n) => n.text.includes('gifted'))).toBe(false)
    expect(p4.credits).toBeGreaterThanOrEqual(before)
  })
})

describe('race and championship trophies use the 3D podium models', () => {
  it('maps P1/P2/P3 and ships the GLBs, and the cabinet no longer uses a photo', () => {
    expect(podiumPlaceForSavedTrophy({ title: 'Win — Brands Hatch', tier: 'gold' })).toBe(1)
    expect(podiumPlaceForSavedTrophy({ title: 'Champion — Season 2', tier: 'championship' })).toBe(1)
    expect(podiumModelForSavedTrophy({ title: '2nd place — Spa', tier: 'silver' }).file).toBe('trophy_podium-2nd.glb')
    expect(podiumModelForSavedTrophy({ title: 'Championship P3 — Season 1', tier: 'bronze' }).file).toBe(PODIUM_TROPHIES[3].file)
    for (const place of [1, 2, 3] as const) {
      const file = join(root, 'resources', 'trophies', PODIUM_TROPHIES[place].file)
      const buf = readFileSync(file)
      expect(buf.subarray(0, 4).toString('ascii')).toBe('glTF')
      expect(statSync(file).size).toBeGreaterThan(1_000_000)
    }
    const page = readFileSync(join(root, 'src/renderer/src/pages/career/Trophies.tsx'), 'utf8')
    const team = readFileSync(join(root, 'src/renderer/src/pages/career/Team.tsx'), 'utf8')
    expect(page).toContain('<RaceTrophyModel')
    expect(page).not.toContain('TrophyPhoto')
    expect(team).toContain('<RaceTrophyModel')
    expect(team).not.toContain('TrophyPhoto')
  })
})

describe('press conferences', () => {
  it('opens a pre-race media day the day before the round and a post-race session after the result', () => {
    const fresh = career()
    const round = fresh.seasons[0].rounds[0]
    const pre = pendingInterviews(onDay(fresh, preRaceOpens(round))).find((x) => x.id.startsWith('ivpre:'))
    expect(pre?.tag).toBe('Pre-Race Media Day')
    expect(pre?.questions.length).toBe(3)
    const raced = onDay(settle(fresh, 0, 2), round.date.slice(0, 10))
    const post = pendingInterviews(raced).find((x) => x.id.startsWith('iv:'))
    expect(post?.questions.length).toBe(4)
    expect(post?.title).toMatch(/^P2/)
  })
  it('expires the post-race conference once the next round\'s weekend has arrived, with no penalty', () => {
    let st = settle(career(), 0, 1)
    const season = st.seasons[0]
    const deadline = postRaceDeadline(season, season.rounds[0])
    st = onDay(st, deadline)
    const iv = pendingInterviews(st).find((x) => x.id.startsWith('iv:'))!
    expect(iv).toBeTruthy()
    const credits = st.credits
    const rep = st.reputation ?? 0
    const nextDay = new Date(Date.parse(deadline + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10)
    const expired = expireStaleInterviews(onDay(st, nextDay))
    expect(pendingInterviews(expired).some((x) => x.id === iv.id)).toBe(false)
    expect(expired.interviews?.missed?.[iv.id]?.status).toBe('expired')
    expect(expired.credits).toBe(credits)
    expect(expired.reputation ?? 0).toBe(rep)
    const answers = Object.fromEntries(iv.questions.map((q) => [q.id, q.answers[0].id]))
    expect(() => answerInterview(expired, iv.id, answers, 'Liam Gate')).toThrow(/expired/)
  })
})

describe('paddock feed uses the driver name', () => {
  it('names Liam Gate and does not say my driver or You', () => {
    let st = settle(career(), 0, 1)
    st = settle(st, 1, 2)
    const posts = buildFeed(st, 'Liam Gate')
    const blob = posts.map((p) => `${p.text} ${p.card?.lines?.join(' ') ?? ''}`).join('\n')
    expect(blob).toContain('Liam Gate')
    expect(blob).not.toMatch(/\bmy driver\b/i)
    expect(blob).not.toMatch(/\bour driver\b/i)
    expect(posts.some((p) => /\bYou\b/.test(p.text) || /\byou finish\b/i.test(p.text))).toBe(false)
  })
})

describe('race weekend days', () => {
  it('is always Friday practice, Saturday qualifying and Sunday race on the calendar and the launch', () => {
    const st = career()
    const season = st.seasons[0]
    for (const r of season.rounds) {
      expect(utcWeekday(r.date)).toBe(0)
      expect(utcWeekday(weekendSessionDate(r.date, 'practice'))).toBe(5)
      expect(utcWeekday(weekendSessionDate(r.date, 'qualifying'))).toBe(6)
      expect(utcWeekday(weekendSessionDate(r.date, 'race'))).toBe(0)
      expect(utcWeekday(roundConditions(season, r, 'practice').date)).toBe(5)
      expect(utcWeekday(roundConditions(season, r, 'qualifying').date)).toBe(6)
      expect(utcWeekday(roundConditions(season, r, 'race').date)).toBe(0)
    }
    const round = season.rounds[0]
    const days = calendarEntries(st, '2027-01-01', '2028-01-01').filter((e) => e.roundId === round.id && e.kind === 'race')
    expect(days.map((e) => e.session)).toEqual(['practice', 'qualifying', 'race'])
    expect(days.map((e) => utcWeekday(e.date))).toEqual([5, 6, 0])
    expect(days.map((e) => e.detail)).toEqual([
      expect.stringContaining('Friday'),
      expect.stringContaining('Saturday'),
      expect.stringContaining('Sunday')
    ])
    const weekend = readFileSync(join(root, 'src/renderer/src/pages/career/Weekend.tsx'), 'utf8')
    const card = readFileSync(join(root, 'src/renderer/src/components/career/conditions.tsx'), 'utf8')
    expect(weekend).toContain('Friday · Practice')
    expect(weekend).toContain('Saturday · Qualifying')
    expect(weekend).toContain('Sunday ·')
    expect(card).toContain('briefing-practice-day')
    expect(card).toContain('briefing-qualifying-day')
    expect(utcWeekday(weekendSessionDate('2027-01-06', 'race'))).toBe(0)
  })
})

describe('Crimson V8 and V12 models', () => {
  it('are the real Meshy GLBs, not LFS pointers', () => {
    for (const [file, min] of [['crimson_v8.glb', 190_000_000], ['v12.glb', 180_000_000]] as const) {
      const p = join(root, 'src/renderer/src/assets/engine3d', file)
      const buf = readFileSync(p)
      expect(buf.subarray(0, 4).toString('ascii')).toBe('glTF')
      expect(statSync(p).size).toBeGreaterThan(min)
      expect(buf.subarray(0, 40).toString('utf8')).not.toContain('git-lfs')
    }
  })
})
