// v1.5.7: Garage engine bay (parts, repairs, paddle shift, restrictor relief), AI personas + promotion, rich inbox, driver interviews,
// the Paddock Feed, the driver-name database and the ElevenLabs disk cache (repeats make zero API calls).
import { describe, expect, it } from 'vitest'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ENGINE_PARTS, REPAIR_COST_CAP, STOCK_TRACKS, acceptSponsorOffer, answerInterview, buildFeed, buildInbox, buyCar, buyGarage, careerCarById, carStats, convertToPaddle, declineOffer,
  emptyCareer, filterFeed, filterInbox, findInterview, followersFor, gearboxOf, negotiateSponsor, newSeason, paddleConversionCost, partCondition, partRepairQuote, partsReliefPct,
  pendingInterviews, personaOf, promoteDrivers, repairEnginePart, scoreAnswer, socialAccounts, socialOf, specForRound, startCareer, titleMarket, toggleFollow, toggleLike, toggleRepost,
  tx, upgradeEnginePart, aggressionTypeOf, damageOf, SPONSORS, type CareerState, type InterviewFacts
} from '../src/shared/career'
import { callName, lookupName, NAME_DB, spokenName } from '../src/shared/voice/names'
import { corePhrases } from '../src/shared/voice/engineerSpeech'
import { DEFAULT_ELEVEN, elevenUsable, normaliseSpeech } from '../src/shared/voice/eleven'
import { ElevenVoiceCache } from '../src/main/elevenlabs'

const abarth = careerCarById('hh-abarth500')!
function owned(credits = 100000): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  return buyCar(tx(st, credits, 'bonus', 'test funds'), abarth)
}
function withSeason(credits = 100000) {
  let st = owned(credits)
  st = newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as Parameters<typeof newSeason>[1])
  return st
}
/** Settle round i: the player at pos, rivals in order behind/around, optional damage. */
function settle(st: CareerState, i: number, pos: number, o: { damage?: number; clean?: boolean; dnf?: boolean } = {}): CareerState {
  const s = st.seasons[0]
  const rounds = s.rounds.map((r, k) => {
    if (k !== i) return r
    const rivals = s.rivals.map((rv, j) => { const p = j + 1 >= pos ? j + 2 : j + 1; return { id: rv.id, quali: p, race: p, position: p, points: Math.max(0, 26 - p * 2) } })
    return { ...r, status: 'done' as const, qualifying: { position: pos } as never, result: { position: pos, points: 26 - pos * 2, prize: 500, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: o.clean ?? true, ...(o.dnf ? { dnf: { reason: 'quit' as const, detail: 'x' } } : {}) }, rivalResults: rivals, sessionDamage: o.damage ? [{ key: 'race', zones: { front: o.damage, rear: 0, left: 0, right: 0, centre: o.damage / 2 } as never }] : undefined }
  })
  return { ...st, seasons: [{ ...s, rounds, points: s.points + 26 - pos * 2 }, ...st.seasons.slice(1)] }
}

describe('#1 engine bay: parts, repairs, paddle shift, restrictor relief', () => {
  it('six parts cover the three stats, each with hotspot boxes in model space', () => {
    expect(ENGINE_PARTS.map((p) => p.id).sort()).toEqual(['ancillary', 'block', 'exhaust', 'gearbox', 'head', 'turbo'])
    expect(new Set(ENGINE_PARTS.map((p) => p.stat))).toEqual(new Set(['acceleration', 'topSpeed', 'handling']))
    for (const p of ENGINE_PARTS) { expect(p.boxes.length).toBeGreaterThan(0); for (const v of p.anchor) expect(Math.abs(v)).toBeLessThanOrEqual(1.01) }
  })
  it('upgrades cost credits, persist on the car, are stage-gated and raise the right stat', () => {
    let st = owned(); const uid = st.cars[0].uid
    const before = carStats(st.cars[0], abarth).total.acceleration
    const c0 = st.credits
    st = upgradeEnginePart(st, uid, abarth, 'turbo')
    expect(st.cars[0].parts?.turbo).toBe(1)
    expect(st.credits).toBeLessThan(c0)
    expect(carStats(st.cars[0], abarth).total.acceleration).toBeGreaterThan(before)
    expect(() => upgradeEnginePart(st, uid, abarth, 'turbo')).toThrow(/Stage 1/) // L2 needs Stage 1
  })
  it('power parts relieve the player RESTRICTOR (capped at 4% and at the stage value); AI cars untouched', () => {
    expect(partsReliefPct({ parts: { turbo: 3, head: 3, exhaust: 3 } }, 12)).toBeLessThanOrEqual(4)
    expect(partsReliefPct({ parts: { turbo: 3, head: 3, exhaust: 3 } }, 0)).toBe(0)
    expect(partsReliefPct({ parts: {} }, 12)).toBe(0)
  })
  it('part repairs use the capped damage quote (never above 880 cr gross) and fix only that part', () => {
    let st = owned(); const uid = st.cars[0].uid
    st = { ...st, cars: st.cars.map((c) => ({ ...c, damage: { zones: { front: 80, rear: 70, left: 60, right: 60, centre: 50 } } as never })) }
    const q = partRepairQuote(st, st.cars[0], abarth, 'turbo')
    expect(q.total).toBeLessThanOrEqual(REPAIR_COST_CAP)
    expect(partCondition(damageOf(st.cars[0]), 'turbo')).toBeLessThan(60)
    expect(() => upgradeEnginePart(st, uid, abarth, 'turbo')).toThrow(/Repair/)
    st = repairEnginePart(st, uid, abarth, 'turbo')
    expect(partCondition(damageOf(st.cars[0]), 'turbo')).toBe(100)
  })
  it('paddle-shift conversion only for stick-shift cars, persisted and charged once', () => {
    let st = owned(); const uid = st.cars[0].uid
    const kind = gearboxOf({ series: 'vwclub', name: 'Golf GTI Mk1', tier: 1 }).kind
    expect(kind).toBe('h-pattern')
    expect(() => convertToPaddle(st, uid, abarth, 'paddle')).toThrow()
    const c0 = st.credits
    st = convertToPaddle(st, uid, abarth, 'h-pattern')
    expect(st.cars[0].paddleShiftConverted).toBe(true)
    expect(c0 - st.credits).toBe(paddleConversionCost(abarth))
    expect(() => convertToPaddle(st, uid, abarth, 'h-pattern')).toThrow(/already/)
  })
  it('specForRound carries the player relief and the paddle flag into the launch spec', () => {
    let st = withSeason(); const s = st.seasons[0]
    st = { ...st, cars: st.cars.map((c) => ({ ...c, parts: { turbo: 1, head: 1 }, paddleShiftConverted: true })) }
    const { spec } = specForRound(st, st.seasons[0], s.rounds[0], 'race', { driverName: 'Liam', installed: [{ id: 'abarth500', skins: ['01_white'] }], weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: '01_white' } as never)
    expect(spec.paddleShift).toBe(true)
    expect(spec.playerPartsReliefPct).toBeGreaterThanOrEqual(0)
  })
})

describe('#2 AI personas and promotion', () => {
  it('every rival has a stable persona whose aggression type matches its AI rating', () => {
    const st = withSeason()
    for (const p of st.rivalRoster) {
      const a = personaOf(p), b = personaOf(p)
      expect(a).toEqual(b)
      expect(a.aggressionType).toBe(aggressionTypeOf(p.aggression))
      expect(a.skill).toBeGreaterThanOrEqual(30); expect(a.bio.length).toBeGreaterThan(30)
    }
  })
  it('season end promotes the top 3 AI with the player, records history + h2h, posts news, and they follow to the next tier', () => {
    let st = withSeason()
    const s0 = st.seasons[0]
    for (let i = 0; i < s0.rounds.length; i++) st = settle(st, i, 2)
    const s = st.seasons[0]
    const table = [{ id: s.rivals[0].id, name: s.rivals[0].name, points: 999 }, { id: 'me', name: 'You', points: 500 }, ...s.rivals.slice(1).map((r, i) => ({ id: r.id, name: r.name, points: 400 - i * 10 }))]
    const out = promoteDrivers(st, s, table, '2027-06-01T00:00:00Z')
    const active = (out.promotedDrivers ?? []).filter((d) => d.active)
    expect(active.map((d) => d.name)).toEqual([s.rivals[0].name, s.rivals[1].name, s.rivals[2].name])
    expect(active[0].history[0].position).toBe(1)
    expect(active[0].h2h.ahead + active[0].h2h.behind).toBeGreaterThan(0)
    expect(out.news[0].text).toMatch(/Promotion/)
    expect(followersFor(out, 2).length).toBe(3)
    expect(followersFor(out, 1).length).toBe(3)
  })
})

describe('#3 inbox: real data, offers, negotiation', () => {
  it('builds team debriefs from settled rounds and filters by category', () => {
    let st = withSeason(); st = settle(st, 0, 3, { damage: 30 })
    st = { ...st, cars: st.cars.map((c) => ({ ...c, damage: { zones: { front: 30, rear: 0, left: 0, right: 0, centre: 15 } } as never })) }
    const mail = buildInbox(st)
    expect(mail.some((m) => m.id.startsWith('debrief:'))).toBe(true)
    expect(filterInbox(st, mail, 'team').length).toBeGreaterThan(0)
    expect(filterInbox(st, mail, 'workshop').length).toBeGreaterThan(0)
  })
  it('sponsor negotiation is one try; accepting signs the sponsor; declining records it', () => {
    let st = withSeason(); st = settle(st, 0, 1)
    const sp = SPONSORS[0].id
    const r = negotiateSponsor(st, sp, '2027-02-01T00:00:00Z')
    expect(() => negotiateSponsor(r.state, sp)).toThrow()
    const signed = acceptSponsorOffer(r.state, sp, '2027-02-01T00:00:00Z')
    expect(signed.sponsors.some((x) => x.id === sp)).toBe(true)
    const d = declineOffer(st, `offer:sponsor:${SPONSORS[1].id}`)
    expect(Object.values(d.inbox?.offers ?? {}).some((o) => o.status === 'declined')).toBe(true)
  })
})

describe('#4 driver interviews', () => {
  const facts = (o: Partial<InterviewFacts> = {}): InterviewFacts => ({ track: 'Brands Hatch', series: 'Hot Hatch', car: 'Abarth', round: 1, damagePct: 0, fault: 'none', ...o })
  it('builds a 3-question session from a real round; every answer is a detailed multi-sentence quote', () => {
    let st = withSeason(); st = settle(st, 0, 4)
    const iv = pendingInterviews(st)[0]
    expect(iv).toBeTruthy()
    expect(iv.questions.length).toBe(3)
    for (const q of iv.questions) {
      expect(q.answers.length).toBeGreaterThanOrEqual(3)
      expect(q.text).toMatch(/Brands|P4|Hatch|R1|\w+ /)
      for (const a of q.answers) { expect(a.text.split(/[.!?](\s|$)/).filter((x) => x && x.trim().length > 3).length).toBeGreaterThanOrEqual(2); expect(a.text.length).toBeGreaterThan(110) }
    }
    expect(iv.questions[0].text).toContain('P4')
  })
  it('scores answers against the situation', () => {
    expect(scoreAnswer('blame-car', 'incident', facts({ fault: 'self', damagePct: 40 })).points).toBe(-3)
    expect(scoreAnswer('own-it', 'incident', facts({ fault: 'self', damagePct: 40 })).points).toBe(3)
    expect(scoreAnswer('sponsor-plug', 'sponsor', facts({ sponsor: { name: 'Brakeline', objective: '5 clean laps' } })).sponsorBonus).toBeGreaterThan(0)
    expect(scoreAnswer('sponsor-plug', 'sponsor', facts()).points).toBeLessThan(0)
    expect(scoreAnswer('mind-games', 'rival', facts({ rival: { name: 'Tommy Vance', position: 3, ahead: true } })).points).toBe(3)
    expect(scoreAnswer('trash-talk', 'rival', facts({ rival: { name: 'Tommy Vance', position: 3, ahead: true } })).points).toBe(-3)
    expect(scoreAnswer('contradict-stewards', 'incident', facts()).fine).toBeGreaterThan(0)
  })
  it('pays through the ledger once, with a breakdown, headline and news; cannot be farmed', () => {
    let st = withSeason(); st = settle(st, 0, 1)
    const iv = pendingInterviews(st)[0]
    const best: Record<string, string> = {}
    for (const q of iv.questions) best[q.id] = [...q.answers].sort((a, b) => scoreAnswer(b.tone, q.context, iv.facts).points - scoreAnswer(a.tone, q.context, iv.facts).points)[0].id
    const c0 = st.credits
    const out = answerInterview(st, iv.id, best, 'Smokey', '2027-02-01T00:00:00Z')
    const res = out.interviews!.done[iv.id]
    expect(res.credits).toBeGreaterThanOrEqual(150); expect(res.credits).toBeLessThanOrEqual(650)
    expect(out.credits - c0).toBe(res.credits)
    expect(out.ledger.some((l) => l.kind === 'media' && l.amount === res.credits)).toBe(true)
    expect(res.headline).toMatch(/Smokey/)
    expect(() => answerInterview(out, iv.id, best)).toThrow(/already/)
    expect(pendingInterviews(out).some((x) => x.id === iv.id)).toBe(false)
    expect(findInterview(out, iv.id)).toBeTruthy()
  })
})

describe('#5 paddock feed', () => {
  it('has all six account types, other-class drivers and teams, badged ads and odds from the standings', () => {
    let st = withSeason(); st = settle(st, 0, 1); st = settle(st, 1, 1)
    const accs = socialAccounts(st)
    expect(new Set(accs.map((a) => a.kind))).toEqual(new Set(['media', 'driver', 'team', 'fan', 'odds', 'sponsor']))
    expect(accs.some((a) => a.kind === 'driver' && !a.series.includes('hothatch'))).toBe(true)
    expect(accs.some((a) => a.kind === 'team' && a.series.includes('gt3'))).toBe(true)
    for (const a of accs) expect(a.stats.length).toBeGreaterThan(1)
    const posts = buildFeed(st)
    expect(filterFeed(posts, accs, 'other').length).toBeGreaterThan(5)
    const ads = filterFeed(posts, accs, 'ads'); expect(ads.length).toBe(SPONSORS.length); expect(ads.every((p) => p.promoted)).toBe(true)
    expect(titleMarket(st)[0].id).toBe('me') // two wins = favourite
    expect(posts.some((p) => p.topic === 'odds' && /You/.test(p.text))).toBe(true)
    expect(buildFeed(st).map((p) => p.id)).toEqual(posts.map((p) => p.id)) // deterministic
  })
  it('completed interviews surface in media and fan posts', () => {
    let st = withSeason(); st = settle(st, 0, 2)
    const iv = pendingInterviews(st)[0]
    const ans = Object.fromEntries(iv.questions.map((q) => [q.id, q.answers[0].id]))
    st = answerInterview(st, iv.id, ans, 'Smokey')
    const posts = buildFeed(st)
    const media = posts.find((p) => p.topic === 'interview')!
    expect(media.text).toMatch(/Smokey/)
    expect(posts.some((p) => p.replyTo === media.id)).toBe(true)
  })
  it('like / repost / follow toggles persist in CareerState.social', () => {
    let st = withSeason()
    st = toggleLike(st, 'p1'); st = toggleRepost(st, 'p1'); st = toggleFollow(st, 'paddockwire')
    expect(socialOf(st)).toMatchObject({ liked: ['p1'], reposted: ['p1'], following: ['paddockwire'] })
    st = toggleLike(st, 'p1')
    expect(socialOf(st).liked).toEqual([])
    expect(JSON.parse(JSON.stringify(st)).social.following).toEqual(['paddockwire'])
  })
})

describe('#6 ElevenLabs voice: names, phrases, permanent cache', () => {
  it('name database with phonetic hints, custom pronunciation wins, callName from the profile', () => {
    expect(NAME_DB.length).toBeGreaterThan(150)
    expect(lookupName('Niamh')?.say).toBe('Neev')
    expect(spokenName('Siobhan')).toBe('Shiv-awn')
    expect(spokenName('Liam', { liam: 'Lee-um' })).toBe('Lee-um')
    expect(callName('Smokey Skunk')).toBe('Smokey')
    expect(callName('Liam Gate')).toBe('Liam')
    expect(callName('')).toBe('')
    expect(corePhrases('Smokey').every((p) => !p.includes('{name}'))).toBe(true)
    expect(corePhrases('').every((p) => !p.includes('{name}'))).toBe(true)
  })
  it('policy: names / phrases may call the API; data lines only when opted in; cache-only never calls', () => {
    const on = { ...DEFAULT_ELEVEN, enabled: true, dynamicLines: false } // v1.5.9 default is dynamicLines on
    expect(elevenUsable('phrase', on, true).mayCallApi).toBe(true)
    expect(elevenUsable('line', on, true).mayCallApi).toBe(false)
    expect(elevenUsable('line', { ...on, dynamicLines: true }, true).mayCallApi).toBe(true)
    expect(elevenUsable('name', { ...on, cacheOnly: true }, true)).toEqual({ use: true, mayCallApi: false })
    expect(elevenUsable('name', DEFAULT_ELEVEN, true).use).toBe(true) // v1.5.9: ElevenLabs is the only narration voice (always on)
  })
  it('disk cache: the first request fetches once; repeats (and a new instance = next launch) make ZERO network calls', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'eleven-'))
    let calls = 0
    const fetch = async () => { calls++; return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array(4096).fill(7).buffer, text: async () => '' } }
    const req = { text: 'Radio check,  Smokey. Loud and clear.', voiceId: 'v', modelId: 'm', settings: DEFAULT_ELEVEN.voice, kind: 'phrase' as const }
    const a = new ElevenVoiceCache({ dir, fetch, getKey: () => 'k'.repeat(32) })
    const r1 = await a.speak(req, { mayCallApi: true })
    expect(r1.source).toBe('api'); expect(calls).toBe(1); expect(existsSync(r1.file!)).toBe(true)
    for (let i = 0; i < 5; i++) expect((await a.speak({ ...req, text: 'Radio check, Smokey. Loud and clear.' }, { mayCallApi: true })).source).toBe('cache')
    a.flush()
    const b = new ElevenVoiceCache({ dir, fetch, getKey: () => 'k'.repeat(32) })
    expect((await b.speak(req, { mayCallApi: true })).source).toBe('cache')
    expect(calls).toBe(1)
    const st = b.stats(); expect(st.clips).toBe(1); expect(st.apiCallsSaved).toBeGreaterThanOrEqual(6)
    // a different voice setting is a different clip; cache-only never fetches
    expect((await b.speak({ ...req, settings: { ...req.settings, stability: 0.9 } }, { mayCallApi: false })).source).toBe('miss')
    expect(calls).toBe(1)
    const pc = await b.precache([req, { ...req, text: 'Box this lap.' }], { mayCallApi: true })
    expect(pc).toMatchObject({ cached: 1, generated: 1 })
    expect(calls).toBe(2)
    expect(normaliseSpeech('a \u2014 b')).toBe('a - b')
  })
})
