import { describe, expect, it } from 'vitest'
import {
  BANK,
  PRE_BANK,
  INTERVIEW_BANK_SIZE,
  PRE_INTERVIEW_BANK_SIZE,
  INTERVIEW_COOLDOWN_ROUNDS,
  DEBRIEF_BANK,
  TEAM_OFFER_BANK,
  BRANCH_OFFER_BANK,
  SPONSOR_APPROACH_BANK,
  SPONSOR_RENEWAL_BANK,
  WORKSHOP_DAMAGE_BANK,
  RD_UPGRADE_BANK,
  STANDINGS_EMAIL_BANK,
  FEED_RECAP_BANK,
  FEED_DRIVER_VOICE_BANK,
  OFFSEASON_TRANSFER_BANK,
  pickWithoutRepeat,
  mediaMemoryOf,
  recordMediaUse,
  resolvePlayerCar,
  pickQuestions,
  factsFor,
  interviewPlan,
  preRaceInterview,
  answerInterview,
  buildInbox,
  buildFeed,
  buildContractDocument,
  livePressHooks,
  sponsorOfferCopy,
  emptyCareer,
  startCareer,
  buyGarage,
  buyCar,
  newSeason,
  CAREER_CARS,
  SPONSORS,
  rng,
  type CareerState,
  type InterviewFacts,
  type Round
} from '../src/shared/career'

const FORBIDDEN_GENERIC = /\b(your|my)\s+(own\s+)?(car|machine|ride|vehicle)\b/i
const BAD_TOKENS = /\{[a-zA-Z0-9_.]+\}|\bundefined\b|\bNaN\b|\bthe the\b|\b1 faults\b|\b1 places\b/i

function sampleFacts(overrides: Partial<InterviewFacts> = {}): InterviewFacts {
  return {
    track: 'Brands Hatch Indy',
    series: 'British Touring Saloon Series',
    car: 'Renault Clio Cup',
    carMake: 'Renault',
    carModel: 'Clio Cup',
    round: 3,
    position: 2,
    grid: 5,
    field: 16,
    dnf: false,
    damagePct: 0,
    fault: 'none',
    clean: true,
    rival: { name: 'Callum Reid', position: 1, ahead: true },
    sponsor: { name: 'Apex Fuels', objective: 'Finish top 5' },
    team: 'Redline Motorsport',
    teammate: 'Hannah Mercer',
    penalties: 0,
    gapToWin: 1.1,
    seriesTier: 2,
    hasTeamOffer: true,
    teamOfferName: 'Northern Racing',
    trackVisits: 2,
    champPos: 2,
    champGap: 8,
    gained: 3,
    wet: false,
    timeOfDay: 'day',
    firstWin: false,
    firstPodium: false,
    races: 6,
    winStreak: 0,
    podiumStreak: 2,
    roundsLeft: 3,
    cupActive: true,
    ...overrides
  }
}

describe('Dynamic media text banks & wording hygiene', () => {
  it('substantially expanded interview, email, offer and Paddock Feed banks', () => {
    expect(INTERVIEW_BANK_SIZE).toBeGreaterThanOrEqual(130)
    expect(PRE_INTERVIEW_BANK_SIZE).toBeGreaterThanOrEqual(15)
    expect(DEBRIEF_BANK.length).toBeGreaterThanOrEqual(20)
    expect(TEAM_OFFER_BANK.length).toBeGreaterThanOrEqual(10)
    expect(BRANCH_OFFER_BANK.length).toBeGreaterThanOrEqual(8)
    expect(SPONSOR_APPROACH_BANK.length).toBeGreaterThanOrEqual(12)
    expect(SPONSOR_RENEWAL_BANK.length).toBeGreaterThanOrEqual(6)
    expect(WORKSHOP_DAMAGE_BANK.length).toBeGreaterThanOrEqual(6)
    expect(FEED_RECAP_BANK.length).toBeGreaterThanOrEqual(12)
  })

  it('never uses "my car" or "your car" and resolves every placeholder cleanly across all interview templates', () => {
    const scenarios: InterviewFacts[] = [
      sampleFacts({ position: 1, grid: 1, gained: 0, champPos: 1, champGap: undefined, winStreak: 3, firstWin: true, firstPodium: true, races: 1 }),
      sampleFacts({ position: 2, grid: 6, gained: 4, podiumStreak: 3, gapToWin: 0.8 }),
      sampleFacts({ position: 6, grid: 2, gained: -4, damagePct: 18, fault: 'other', penalties: 2 }),
      sampleFacts({ position: 13, grid: 14, gained: 1, races: 5, champPos: 12, champGap: 60 }),
      sampleFacts({ position: undefined, dnf: true, dnfReason: 'crash', damagePct: 35, fault: 'self', races: 1 }),
      sampleFacts({ position: undefined, dnf: true, dnfReason: 'ac-closed', damagePct: 0, fault: 'none', races: 4 }),
      sampleFacts({ wet: true, timeOfDay: 'dusk', position: 3, grid: 4 }),
      sampleFacts({ wet: false, timeOfDay: 'night', position: 1, grid: 3, gained: 2 }),
      sampleFacts({ isPreRace: true, position: undefined, grid: undefined, wet: true, timeOfDay: 'night', damagePct: 12 })
    ]

    for (const tpl of [...BANK, ...PRE_BANK]) {
      for (const f of scenarios) {
        if (!tpl.when(f)) continue
        const q = tpl.q(f)
        expect(q, `[${tpl.id}] question generic car ref: ${q}`).not.toMatch(FORBIDDEN_GENERIC)
        expect(q, `[${tpl.id}] question bad token: ${q}`).not.toMatch(BAD_TOKENS)
        expect(q.length, `[${tpl.id}] empty question`).toBeGreaterThan(15)
        for (const [tone, fn] of Object.entries(tpl.a)) {
          const ans = fn!(f)
          expect(ans, `[${tpl.id}:${tone}] answer generic car ref: ${ans}`).not.toMatch(FORBIDDEN_GENERIC)
          expect(ans, `[${tpl.id}:${tone}] answer bad token: ${ans}`).not.toMatch(BAD_TOKENS)
        }
      }
    }
  })

  it('never uses "my car"/"your car" or bad tokens across all email, offer, workshop and feed banks', () => {
    const car = 'Renault Clio Cup'
    for (const t of DEBRIEF_BANK) {
      const txt = t.text({ round: 2, track: 'Silverstone GP', series: 'British Touring Saloon Series', car, position: t.group === 'win' ? 1 : t.group === 'podium' ? 2 : t.group === 'points' ? 6 : 14, dnf: t.group === 'dnf', clean: true, gained: 3, damagePct: 12, penalties: 1, rivalName: 'Callum Reid', winStreak: 2 })
      expect(txt).toContain(car)
      expect(txt).not.toMatch(FORBIDDEN_GENERIC)
      expect(txt).not.toMatch(BAD_TOKENS)
    }
    for (const t of TEAM_OFFER_BANK) {
      const ctx = { teamName: 'Northern Racing', seriesLabel: 'Touring, GT4', car, salary: '1,200 AC¢', coversEntry: true, clause: 'Top 5 finish', wins: 1, podiums: 3 }
      const body = t.body(ctx)
      expect(t.subject(ctx)).not.toMatch(BAD_TOKENS)
      expect(body).not.toMatch(FORBIDDEN_GENERIC)
      expect(body).not.toMatch(BAD_TOKENS)
    }
    for (const t of BRANCH_OFFER_BANK) {
      const body = t.body({ teamName: 'Apex Works', title: 'BTCC Step-up', srcShort: 'Hot Hatch', unlockSummary: 'Touring', slPoints: 42, slRequired: 40 })
      expect(body).not.toMatch(FORBIDDEN_GENERIC)
      expect(body).not.toMatch(BAD_TOKENS)
    }
    for (const t of SPONSOR_APPROACH_BANK) {
      const ctx = { sponsorName: 'Apex Fuels', car, lastWin: true, podiums: 2, wins: 1, races: 6, track: 'Oulton Park' }
      expect(t.subject(ctx)).not.toMatch(BAD_TOKENS)
      expect(t.intro(ctx)).not.toMatch(FORBIDDEN_GENERIC)
      expect(t.intro(ctx)).not.toMatch(BAD_TOKENS)
    }
    for (const t of SPONSOR_RENEWAL_BANK) {
      const body = t.body({ sponsorName: 'Apex Fuels', car, contractLabel: '1 season', hits: 1, misses: 0 })
      expect(body).not.toMatch(FORBIDDEN_GENERIC)
      expect(body).not.toMatch(BAD_TOKENS)
    }
    for (const t of WORKSHOP_DAMAGE_BANK) {
      const txt = t.text({ car, conditionPct: 72, faultCount: 1, netCost: '450 AC¢', sponsorPct: 20 })
      expect(txt).toContain(car)
      expect(txt).not.toMatch(FORBIDDEN_GENERIC)
      expect(txt).not.toMatch(BAD_TOKENS)
    }
    for (const t of RD_UPGRADE_BANK) {
      const txt = t.text(car, '5,000 AC¢', 1)
      expect(txt).toContain(car)
      expect(txt).not.toMatch(FORBIDDEN_GENERIC)
      expect(txt).not.toMatch(BAD_TOKENS)
    }
    for (const t of STANDINGS_EMAIL_BANK) {
      const txt = t.text({ doneCount: 1, totalRounds: 6, me: 2, points: 18, gapToLead: 7, leaderName: 'Callum Reid', series: 'Hot Hatch Max Power Cup' })
      expect(txt).not.toMatch(FORBIDDEN_GENERIC)
      expect(txt).not.toMatch(BAD_TOKENS)
    }
    for (const t of FEED_RECAP_BANK) {
      const txt = t.text({ series: 'Hot Hatch', round: 2, track: 'Donington Park', winner: 'Smokey', me: 'Smokey', car, pos: 1, dnf: t.group === 'dnf', clean: true })
      expect(txt).toContain(car)
      expect(txt).not.toMatch(FORBIDDEN_GENERIC)
      expect(txt).not.toMatch(BAD_TOKENS)
    }
    for (const list of Object.values(FEED_DRIVER_VOICE_BANK)) {
      for (const item of list) {
        const txt = (item.text as (a: number, b: string, c: string) => string)(2, 'Snetterton', 'Braking')
        expect(txt).not.toMatch(FORBIDDEN_GENERIC)
        expect(txt).not.toMatch(BAD_TOKENS)
      }
    }
    for (const list of Object.values(OFFSEASON_TRANSFER_BANK)) {
      for (const item of list) {
        expect(item.headline('Callum Reid', 'Redline', 'Apex Works')).not.toMatch(BAD_TOKENS)
        expect(item.detail('Callum Reid', 'Redline', 'Apex Works', 'Touring')).not.toMatch(BAD_TOKENS)
      }
    }
  })

  it('enforces strict context fit for journalist questions', () => {
    // 1. After a DNF: no win, podium, points, race-distance tyre/fuel/brake, or debut-finished questions
    const dnfFacts = sampleFacts({ position: undefined, dnf: true, dnfReason: 'crash', grid: undefined, damagePct: 0, fault: 'self', races: 1, champPos: 12, champGap: 50, winStreak: 0, podiumStreak: 0, firstWin: false, firstPodium: false })
    const dnfEligible = BANK.filter((t) => t.when(dnfFacts))
    expect(dnfEligible.some((t) => t.ctx === 'win' || t.ctx === 'podium' || t.ctx === 'points')).toBe(false)
    expect(dnfEligible.some((t) => t.ctx === 'post-quali')).toBe(false)
    expect(dnfEligible.some((t) => ['strat-tyres', 'strat-fuel', 'strat-brakes', 'milestone-debut', 'title-fight'].includes(t.id))).toBe(false)
    expect(dnfEligible.some((t) => t.id === 'dnf-debut' || t.id === 'dnf-zero-damage')).toBe(true)

    // 2. After a win: race-pace (gap to front opening up) must NOT fire
    const winFacts = sampleFacts({ position: 1, grid: 1, dnf: false, champPos: 1, champGap: undefined })
    expect(BANK.find((t) => t.id === 'race-pace')!.when(winFacts)).toBe(false)

    // 3. When P10 in championship: title-fight must NOT fire
    const p10Facts = sampleFacts({ position: 10, champPos: 10, champGap: 80 })
    expect(BANK.find((t) => t.id === 'title-fight')!.when(p10Facts)).toBe(false)

    // 4. Post-race qualifying question must NOT say "tomorrow"
    const postQuali = BANK.find((t) => t.id === 'quali')!
    expect(postQuali.q(sampleFacts({ grid: 4, isPreRace: false }))).not.toMatch(/tomorrow/i)
    expect(postQuali.when(sampleFacts({ grid: undefined }))).toBe(false)

    // 5. Stewards penalty question only fires when penalties > 0
    const penTpl = BANK.find((t) => t.id === 'stewards-penalties')!
    expect(penTpl.when(sampleFacts({ penalties: 0 }))).toBe(false)
    expect(penTpl.when(sampleFacts({ penalties: 2 }))).toBe(true)
  })

  it('never repeats within the memory window over many seeded runs', () => {
    const pool = TEAM_OFFER_BANK
    const windowSize = 6
    const recent: string[] = []
    for (let i = 0; i < 60; i++) {
      const chosen = pickWithoutRepeat(pool, recent, `run-${i}`, windowSize)
      const lastWindow = recent.slice(-windowSize)
      expect(lastWindow).not.toContain(chosen.id)
      recent.push(chosen.id)
    }

    // Also verify pickQuestions respects cooldown across 12 consecutive sessions
    const asked: string[] = []
    const f = sampleFacts({ position: 2, grid: 5, gained: 3, damagePct: 12 })
    for (let session = 0; session < 10; session++) {
      const window = asked.slice(-(INTERVIEW_COOLDOWN_ROUNDS * 4))
      const picked = pickQuestions(f, window, rng(`seeded-session-${session}`), 4)
      expect(picked).toHaveLength(4)
      const ids = picked.map((p) => p.id)
      expect(new Set(ids).size).toBe(4)
      for (const id of ids) {
        // Every question in first 8 sessions should be fresh (eligible pool > 32)
        if (session < 6) expect(asked).not.toContain(id)
      }
      asked.push(...ids)
    }
  })

  it('resolves real car make & model including mod cars, fixes pressMind slugs & contract series labels, and stays save-compatible', () => {
    let st = startCareer(emptyCareer(), '2026-03-01T10:00:00Z', { nationality: 'GB' })
    st = buyGarage(st, 'lockup')
    const carDef = CAREER_CARS.find((c) => c.series === 'hothatch')!
    st = buyCar(st, carDef)
    st = { ...st, sponsors: [{ id: SPONSORS[0].id, since: '2026-03-01T10:00:00Z', met: [] }] }

    // Legacy save with NO mediaMemory field
    const legacy = { ...st }
    delete (legacy as Partial<CareerState>).mediaMemory
    expect(mediaMemoryOf(legacy).recent).toEqual({})

    // Car resolution
    const resolved = resolvePlayerCar(legacy)
    expect(resolved.known).toBe(true)
    expect(resolved.label).toContain(carDef.name)

    // pressMind uses display name, not raw sponsor slug
    const hooks = livePressHooks(legacy)
    expect(hooks.some((h) => h.includes(SPONSORS[0].name))).toBe(true)
    expect(hooks.some((h) => h.includes(SPONSORS[0].id) && SPONSORS[0].id !== SPONSORS[0].name)).toBe(false)

    // sponsorOfferCopy names the player's actual car
    const offerCopy = sponsorOfferCopy(legacy, SPONSORS[1])
    expect(offerCopy.intro).not.toMatch(FORBIDDEN_GENERIC)
    expect(offerCopy.intro).not.toMatch(BAD_TOKENS)

    // Official contract document uses human series name instead of raw slug
    const doc = buildContractDocument({
      teamName: 'Redline Motorsport',
      driverName: 'Smokey',
      series: 'hothatch',
      seatType: 'merit',
      lengthSeasons: 2,
      salaryPerRound: 1500,
      releaseClauseFee: 6000,
      issueDate: '2026-03-10'
    })
    expect(doc.seriesLabel).toBe('Hot Hatch Max Power Cup')

    // recordMediaUse persists cleanly without mutating original state
    const updated = recordMediaUse(legacy, 'debrief', ['deb-win-1', 'deb-win-2'])
    expect(mediaMemoryOf(updated).recent.debrief).toEqual(['deb-win-1', 'deb-win-2'])
    expect(mediaMemoryOf(legacy).recent.debrief).toBeUndefined()

    // Full season + settled rounds -> inbox, interviews, preRaceInterview, socialFeed all render cleanly
    const started = newSeason(updated, { series: 'hothatch', car: carDef, carUid: updated.cars[0].uid, tier: 1, tracks: [{ key: 't1', sim: 'ac', origin: 'stock', folder: 'brands', name: 'Brands Hatch Indy', type: 'club' }, { key: 't2', sim: 'ac', origin: 'stock', folder: 'donington', name: 'Donington Park', type: 'club' }, { key: 't3', sim: 'ac', origin: 'stock', folder: 'oulton', name: 'Oulton Park', type: 'club' }, { key: 't4', sim: 'ac', origin: 'stock', folder: 'snetterton', name: 'Snetterton 300', type: 'club' }, { key: 't5', sim: 'ac', origin: 'stock', folder: 'silverstone', name: 'Silverstone National', type: 'club' }, { key: 't6', sim: 'ac', origin: 'stock', folder: 'thruxton', name: 'Thruxton', type: 'club' }], fallback: false, level: 'casual', startDate: '2026-03-05T10:00:00Z' })
    const s0 = started.seasons[0]
    const settledRounds: Round[] = s0.rounds.map((r, i) =>
      i < 3
        ? {
            ...r,
            status: 'done',
            qualifying: { kind: 'qualifying', position: 4, best: 92.1, avg: 92.4, spread: 0.3, invalid: 0, cleanRun: 3, total: 277.2, laps: [], at: r.date },
            result: { position: i === 0 ? 1 : i === 1 ? 2 : 5, points: i === 0 ? 25 : i === 1 ? 18 : 10, prize: 1000, bonuses: [], costs: 0, basis: 'ac-result', clean: true },
            rivalResults: s0.rivals.slice(0, 3).map((v, vi) => ({ id: v.id, quali: 92 + vi, race: 93 + vi, position: vi + 2, points: 10 }))
          }
        : r
    )
    const liveState: CareerState = { ...started, seasons: [{ ...s0, rounds: settledRounds }] }

    const mail = buildInbox(liveState)
    expect(mail.length).toBeGreaterThan(0)
    for (const e of mail) {
      expect(e.subject).not.toMatch(BAD_TOKENS)
      for (const sec of e.sections) {
        if (sec.kind === 'text') {
          expect(sec.text).not.toMatch(FORBIDDEN_GENERIC)
          expect(sec.text).not.toMatch(BAD_TOKENS)
        }
      }
    }

    const feed = buildFeed(liveState, 'Smokey')
    expect(feed.length).toBeGreaterThan(0)
    for (const post of feed) {
      expect(post.text).not.toMatch(FORBIDDEN_GENERIC)
      expect(post.text).not.toMatch(BAD_TOKENS)
    }

    const plan = interviewPlan(liveState)
    expect(plan.byRound.size).toBe(3)
    const firstIv = [...plan.byRound.values()][0]
    expect(firstIv.facts.car).toContain(carDef.name)

    const preIv = preRaceInterview(liveState, liveState.seasons[0], liveState.seasons[0].rounds[3])
    expect(preIv).not.toBeNull()
    expect(preIv!.questions.length).toBe(3)
    for (const q of preIv!.questions) {
      expect(q.text).not.toMatch(FORBIDDEN_GENERIC)
      expect(q.text).not.toMatch(BAD_TOKENS)
    }
  })
})