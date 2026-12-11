// v1.4.6 helmet liveries: catalogue, unlock rules, buy / equip, insufficient credits, save migration, bundled render sizes.
import { existsSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  CareerError, HELMET_LIVERIES, HELMET_VIEWS, buyHelmet, careerFacts, emptyCareer, equipHelmet, equippedHelmet, helmetById, helmetStatus, helmetUnlock, migrateCareer, startCareer, tx, verifyLedger,
  type CareerState, type Season
} from '../src/shared/career'

const started = () => startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
const rich = (st: CareerState, n = 100000) => tx(st, n, 'bonus', 'test funds')
const withLicences = (st: CareerState, ...l: CareerState['licences']) => ({ ...st, licences: [...new Set([...st.licences, ...l])] })
/** a finished season the player won, with one real (non-fixture) round */
const champSeason = (tier: 1 | 2 | 3 | 4, fixture = false): Season => ({
  id: `s${tier}${fixture ? 'f' : ''}`, number: 1, series: 'hothatch', carUid: 'c1', tier, startDate: '2027-01-05T10:00:00Z', done: true, points: 100, finalPosition: 1, rivals: [],
  rounds: [{ id: 'r1', index: 1, date: '2027-01-10T10:00:00Z', fallback: false, status: 'done', track: { name: 'Test' } as never, result: { position: 1, points: 25, prize: 0, bonuses: [], costs: 0, basis: 'pace-target', fixture } }]
})

describe('helmet catalogue', () => {
  it('eleven helmets (six tier liveries + five Signature Meshy helmets), unique ids, prices strictly rising from a free Rookie', () => {
    expect(HELMET_LIVERIES.map((h) => h.tier)).toEqual(['Rookie', 'Club', 'Signature', 'National', 'Signature', 'Signature', 'Signature', 'Pro', 'Signature', 'Elite', 'Champion'])
    expect(new Set(HELMET_LIVERIES.map((h) => h.id)).size).toBe(11)
    expect(HELMET_LIVERIES[0]!.price).toBe(0)
    for (let i = 1; i < HELMET_LIVERIES.length; i++) expect(HELMET_LIVERIES[i]!.price).toBeGreaterThan(HELMET_LIVERIES[i - 1]!.price)
    for (const h of HELMET_LIVERIES) { expect(h.unlockText.length).toBeGreaterThan(8); expect(h.blurb.length).toBeGreaterThan(20); expect(helmetById(h.id)).toBe(h) }
  })
  it('every livery has hero / side / rear renders bundled as small webp files', () => {
    const dir = join(__dirname, '..', 'src', 'renderer', 'src', 'assets', 'helmets')
    for (const h of HELMET_LIVERIES) for (const v of HELMET_VIEWS) {
      const f = join(dir, `${h.key}_${v}.webp`)
      expect(existsSync(f), f).toBe(true)
      expect(statSync(f).size, f).toBeLessThan(260 * 1024)
    }
    expect(readdirSync(dir).filter((f) => f.endsWith('.webp')).length).toBe(HELMET_LIVERIES.length * 3) // 33 with the race-attire baseline helmets
    const total = readdirSync(dir).reduce((a, f) => a + statSync(join(dir, f)).size, 0)
    expect(total).toBeLessThan(3 * 1024 * 1024)
  })
})

describe('unlock rules', () => {
  it('Rookie is issued with the career; every other livery starts locked', () => {
    const st = started()
    expect(helmetStatus(st, 'hl-rookie')).toBe('equipped')
    for (const id of ['hl-club', 'hl-national', 'hl-pro', 'hl-elite', 'hl-champion']) expect(helmetStatus(st, id), id).toBe('locked')
  })
  it('licence grades unlock Club, National and Pro (circuit or rally grade)', () => {
    let st = withLicences(started(), 'novice', 'club')
    expect(helmetStatus(st, 'hl-club')).toBe('available'); expect(helmetStatus(st, 'hl-national')).toBe('locked')
    st = withLicences(st, 'national'); expect(helmetStatus(st, 'hl-national')).toBe('available'); expect(helmetStatus(st, 'hl-pro')).toBe('locked')
    st = withLicences(st, 'international'); expect(helmetStatus(st, 'hl-pro')).toBe('available')
    expect(helmetStatus(withLicences(started(), 'rally-club'), 'hl-club')).toBe('available')
  })
  it('Elite needs a real season title; Champion needs a Masters (tier 4) title; FIXTURE results never count', () => {
    let st: CareerState = { ...started(), seasons: [champSeason(2)] }
    expect(careerFacts(st).titles).toBe(1)
    expect(helmetStatus(st, 'hl-elite')).toBe('available'); expect(helmetStatus(st, 'hl-champion')).toBe('locked')
    st = { ...st, seasons: [...st.seasons, champSeason(4)] }
    expect(helmetStatus(st, 'hl-champion')).toBe('available')
    const fx: CareerState = { ...started(), seasons: [champSeason(4, true)] }
    expect(helmetStatus(fx, 'hl-elite')).toBe('locked'); expect(helmetStatus(fx, 'hl-champion')).toBe('locked')
    expect(helmetUnlock(fx, helmetById('hl-elite')!)).toMatchObject({ ok: false, have: 'No title yet' })
  })
})

describe('buy and equip', () => {
  it('buying deducts the price through the ledger, owns the livery and fits it', () => {
    const st0 = rich(withLicences(started(), 'club'))
    const before = st0.credits
    const st = buyHelmet(st0, 'hl-club')
    expect(st.credits).toBe(before - 1800)
    expect(st.helmets.owned).toEqual(['hl-rookie', 'hl-club'])
    expect(st.helmets.equipped).toBe('hl-club')
    expect(equippedHelmet(st)!.name).toBe('Chevron Club')
    expect(st.ledger.at(-1)).toMatchObject({ kind: 'helmet', amount: -1800, ref: 'hl-club' })
    expect(verifyLedger(st).ok).toBe(true)
    expect(st.news[0]!.text).toMatch(/Chevron Club/)
    expect(helmetStatus(st, 'hl-club')).toBe('equipped')
  })
  it('refuses locked, already-owned and unknown liveries without touching credits', () => {
    const st = rich(started())
    expect(() => buyHelmet(st, 'hl-pro')).toThrow(/locked: Hold the Apex International Licence/)
    expect(() => buyHelmet(st, 'hl-rookie')).toThrow(/already/i)
    expect(() => buyHelmet(st, 'hl-nope')).toThrow(CareerError)
    expect(st.credits).toBe(startCareer(emptyCareer(), '2027-01-04T10:00:00Z').credits + 100000)
  })
  it('insufficient credits: a clear error, nothing bought, ledger unchanged', () => {
    const st0 = withLicences(started(), 'club', 'national')
    const poor = tx(st0, -(st0.credits - 1000), 'garage', 'spent')
    expect(poor.credits).toBe(1000)
    expect(() => buyHelmet(poor, 'hl-club')).toThrow(/Not enough credits: Chevron Club costs .*1,800/)
    expect(poor.helmets.owned).toEqual(['hl-rookie']); expect(verifyLedger(poor).ok).toBe(true)
    expect(helmetStatus(poor, 'hl-club')).toBe('available')
  })
  it('equip needs ownership; switching back to an owned livery works and costs nothing', () => {
    let st = rich(withLicences(started(), 'club'))
    expect(() => equipHelmet(st, 'hl-club')).toThrow(/Buy it first/)
    st = buyHelmet(st, 'hl-club')
    const credits = st.credits
    st = equipHelmet(st, 'hl-rookie')
    expect(st.helmets.equipped).toBe('hl-rookie'); expect(helmetStatus(st, 'hl-club')).toBe('owned'); expect(st.credits).toBe(credits)
    st = equipHelmet(st, 'hl-club'); expect(st.helmets.equipped).toBe('hl-club')
  })
})

describe('save migration', () => {
  it('a v2 save from before 1.4.6 (no helmets) gets the free Rookie livery owned and equipped; credits and ledger untouched', () => {
    const old = JSON.parse(JSON.stringify(rich(started())))
    delete old.helmets
    const st = migrateCareer(old)
    expect(st.helmets).toEqual({ owned: ['hl-rookie'], equipped: 'hl-rookie' })
    expect(st.credits).toBe(old.credits); expect(st.ledger.length).toBe(old.ledger.length)
    expect(verifyLedger(st).ok).toBe(true)
  })
  it('keeps real purchases, drops unknown ids, repairs an equipped livery that isn’t owned', () => {
    const base = JSON.parse(JSON.stringify(started()))
    expect(migrateCareer({ ...base, helmets: { owned: ['hl-club', 'hl-fake'], equipped: 'hl-club' } }).helmets).toEqual({ owned: ['hl-rookie', 'hl-club'], equipped: 'hl-club' })
    expect(migrateCareer({ ...base, helmets: { owned: [], equipped: 'hl-pro' } }).helmets).toEqual({ owned: ['hl-rookie'], equipped: 'hl-rookie' })
    expect(migrateCareer({ ...base, helmets: 'garbage' }).helmets).toEqual({ owned: ['hl-rookie'], equipped: 'hl-rookie' })
    expect(migrateCareer({ ...base, helmets: { owned: 'x', equipped: 5 } }).helmets.equipped).toBe('hl-rookie')
  })
  it('round-trips through JSON (what career.json stores) and from the v1 prototype', () => {
    const st = buyHelmet(rich(withLicences(started(), 'club')), 'hl-club')
    expect(migrateCareer(JSON.parse(JSON.stringify(st))).helmets).toEqual(st.helmets)
    expect(migrateCareer({ version: 1, credits: 100, licence: { grade: 1 } }).helmets).toEqual({ owned: ['hl-rookie'], equipped: 'hl-rookie' })
    expect(emptyCareer().helmets).toEqual({ owned: ['hl-rookie'], equipped: 'hl-rookie' })
  })
})
