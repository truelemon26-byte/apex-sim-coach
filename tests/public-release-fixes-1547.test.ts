import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  allCareerCars,
  AWARD_MODELS,
  buyCar,
  buyGarage,
  careerCarById,
  COLLECTIBLES,
  COLLECTIBLES_PERSONAL_USE,
  emptyCareer,
  endSeason,
  enterRound,
  HELMET_LIVERIES,
  isSeasonChampionshipWin,
  newSeason,
  PODIUM_TROPHIES,
  poolForSeries,
  RACEWEAR,
  seriesById,
  seriesGate,
  specForChallenge,
  freeRoamOnlyReason,
  seriesWinsByLevel,
  settleRound,
  specForRound,
  startCareer,
  STOCK_TRACKS,
  TROPHY_PERSONAL_USE,
  type CareerState
} from '../src/shared/career'
import { SOUNDTRACK_CREDIT } from '../src/shared/soundtrack'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import { compareSemver, evaluateReleasePayload, isNewerVersion, parseSemver } from '../src/shared/updates'
import { checkForUpdates } from '../src/main/updates'

const ROOT = resolve(__dirname, '..')
const AT = '2027-01-04T10:00:00Z'

function baseState(): CareerState {
  let st = startCareer(emptyCareer(), AT)
  st = { ...st, credits: 20_000_000, licences: ['novice', 'club', 'national', 'international', 'rally-novice'] }
  st = buyGarage(st, 'compound')
  return st
}

describe('v1.5.47 public-release fixes', () => {
  it('Issue 1: closing a season early forfeits championship win, bonus, trophy, prize car and progression', () => {
    let st = baseState()
    const car = careerCarById('hh-abarth500')!
    st = buyCar(st, car)
    const owned = st.cars.find((c) => c.carId === car.id)!
    const tracks = poolForSeries(seriesById('hothatch')!, STOCK_TRACKS, ['ac'], 'british').tracks
    st = newSeason(st, { series: 'hothatch', car, carUid: owned.uid, tier: 1, tracks, fallback: true, level: 'casual', startDate: '2027-02-01', region: 'british' })
    const season = st.seasons.at(-1)!
    expect(season.rounds.length).toBeGreaterThan(1)

    // Win only Round 1, then close the season early
    const r0 = season.rounds[0]!
    st = enterRound(st, r0.id, car, 'casual', new Date('2027-02-01T10:00:00Z'))
    const rivalOrder = season.rivals.map((rv, idx) => ({ id: rv.id, position: idx + 2 }))
    st = settleRound(st, r0.id, { position: 1, basis: 'ac-result', cleanLaps: 5, incidents: 0, spreadOk: true, cleanRun: 5, spread: 0.2 }, car, rivalOrder, '2027-02-01T15:00:00Z')
    const creditsBefore = st.credits
    const trophiesBefore = st.trophies.length
    st = endSeason(st, season.id, '2027-02-01T18:00:00Z')

    const closed = st.seasons.find((s) => s.id === season.id)!
    expect(closed.done).toBe(true)
    expect(closed.closedEarly).toBe(true)
    expect(isSeasonChampionshipWin(closed)).toBe(false)
    expect(seriesWinsByLevel(st, 'hothatch').national).toBe(false)
    expect(st.credits).toBe(creditsBefore)
    expect(st.trophies.length).toBe(trophiesBefore)
    expect(st.ladder?.region).toBe('british')
  })

  it('Dealership: any car can be bought with credits, including cars from a locked class', () => {
    const st = baseState()
    const enduranceCar = allCareerCars([]).find((c) => c.series === 'endurance')!
    const f1Car = allCareerCars([]).find((c) => c.series === 'f1')!
    const gt3Car = allCareerCars([]).find((c) => c.series === 'gt3')!
    expect(() => buyCar(st, enduranceCar)).not.toThrow()
    expect(() => buyCar(st, f1Car)).toThrow(/Formula/i)
    expect(() => buyCar(st, f1Car, undefined, { fromAuction: true })).not.toThrow()
    expect(() => buyCar(st, gt3Car)).not.toThrow()
    expect(() => buyCar(st, careerCarById('hh-abarth500')!)).not.toThrow()
  })

  it('Early-unlocked Endurance prize car stays Free Roam only and cannot enter Endurance or Maker Club seasons until Endurance is unlocked', () => {
    let st = baseState()
    const toyotaEndurance = allCareerCars([]).find((c) => c.id === 'rec-endurance-toyota-ts040-hybrid')!
    // Simulate owning an Endurance car early (e.g. from a manufacturer club prize)
    st = {
      ...st,
      cars: [...st.cars, { uid: 'car-early-end', carId: toyotaEndurance.id, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: AT, spent: toyotaEndurance.price, events: 0 }],
      inbox: { ...(st.inbox ?? { read: [], starred: [], archived: [], replies: {}, offers: {} }), offers: { ...(st.inbox?.offers ?? {}), 'invite:club-toyota': { status: 'accepted' as const, at: AT } } }
    }
    // Owning the car does NOT unlock Endurance
    expect(seriesGate(st, 'endurance').open).toBe(false)
    // Cannot enter Endurance
    const endTracks = poolForSeries(seriesById('endurance')!, STOCK_TRACKS, ['ac'], 'british').tracks
    expect(() => newSeason(st, { series: 'endurance', car: toyotaEndurance, carUid: 'car-early-end', tier: 1, tracks: endTracks, fallback: true, level: 'casual', startDate: '2027-02-01', region: 'british' })).toThrow(/Locked/i)
    // Cannot enter Toyota Maker Club with an Endurance car while Endurance is locked (Free Roam only)
    const hhTracks = poolForSeries(seriesById('hothatch')!, STOCK_TRACKS, ['ac'], 'british').tracks
    expect(() => newSeason(st, { series: 'club-toyota', car: toyotaEndurance, carUid: 'car-early-end', tier: 1, tracks: hhTracks, fallback: true, level: 'casual', startDate: '2027-02-01', region: 'british' })).toThrow(/Free Roam/i)
  })

  it('In-progress Endurance season with LMP2/LMP3 car is blocked at round launch without deleting the car from the save', () => {
    let st = baseState()
    const lmp2Car = allCareerCars([]).find((c) => c.series === 'endurance' && (c.tier < 3 || /lmp2|lmp3/i.test(c.name)))
    const lmp2Id = lmp2Car?.id ?? 'rec-endurance-lmp2-test'
    st = {
      ...st,
      cars: [...st.cars, { uid: 'car-lmp2', carId: lmp2Id, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: AT, spent: 500000, events: 0 }]
    }
    const track = STOCK_TRACKS.find((t) => t.sim === 'ac' && t.folder)!
    const fakeSeason: any = {
      id: 's-end-lmp2', number: 1, series: 'endurance', carUid: 'car-lmp2', tier: 1, startDate: '2027-03-01',
      rounds: [{ id: 'r1', index: 1, track, status: 'pending' }],
      rivals: [], done: false, points: 0, region: 'british'
    }
    // the season is in the save, so Endurance counts as already raced (legacy open) and only the LMP2/LMP3 rule applies
    st = { ...st, seasons: [...st.seasons, fakeSeason] }
    expect(() => specForRound(st, fakeSeason, fakeSeason.rounds[0], 'race', {
      driverName: 'Driver',
      installed: [{ id: 'oreca_07_lmp2', name: 'Oreca 07 LMP2', cls: 'lmp2', skins: [] }],
      weathers: ['3_clear'],
      pool: ['oreca_07_lmp2'],
      model: 'oreca_07_lmp2',
      skin: null
    })).toThrow(/top-tier prototypes and hypercars/i)
    // Owned car must remain in the save
    expect(st.cars.some((c) => c.uid === 'car-lmp2')).toBe(true)
  })

  it('Personal-use labels removed and neutral default driver name set', () => {
    expect(DEFAULT_SETTINGS.driverName).toBe('Driver')
    expect(SOUNDTRACK_CREDIT).not.toMatch(/personal use/i)
    expect(TROPHY_PERSONAL_USE).not.toMatch(/personal use/i)
    expect(COLLECTIBLES_PERSONAL_USE).not.toMatch(/personal use/i)
    for (const c of COLLECTIBLES) expect(c.credit).not.toMatch(/personal use/i)
    for (const w of RACEWEAR) if (w.credit) expect(w.credit).not.toMatch(/personal use/i)
    for (const h of HELMET_LIVERIES) if (h.credit) expect(h.credit).not.toMatch(/personal use/i)
    for (const p of Object.values(PODIUM_TROPHIES)) expect(p.credit).not.toMatch(/personal use/i)
    for (const a of Object.values(AWARD_MODELS)) expect(a.credit).not.toMatch(/personal use/i)
  })

  it('LICENSE, THIRD-PARTY-NOTICES.txt, and README.md with Crew Chief, Content Manager and car/track links exist', () => {
    expect(existsSync(resolve(ROOT, 'LICENSE'))).toBe(true)
    expect(readFileSync(resolve(ROOT, 'LICENSE'), 'utf8')).toMatch(/All rights reserved/i)
    expect(existsSync(resolve(ROOT, 'THIRD-PARTY-NOTICES.txt'))).toBe(true)
    expect(readFileSync(resolve(ROOT, 'THIRD-PARTY-NOTICES.txt'), 'utf8')).toMatch(/THIRD-PARTY OPEN-SOURCE NOTICES/)
    const readme = readFileSync(resolve(ROOT, 'README.md'), 'utf8')
    expect(readme).toContain('https://acstuff.club/app/')
    expect(readme).toContain('https://thecrewchief.org/')
    expect(readme).toContain('does not ship')
    expect(readme).toContain('https://www.assettoworld.com/car/')
    expect(readme).toContain('https://www.assettoworld.com/track/')
  })

  it('Automatic update check parses versions and handles update-available, up-to-date and private-repo responses', async () => {
    expect(parseSemver('v1.5.47')).toEqual([1, 5, 47])
    expect(compareSemver('1.5.48', '1.5.47')).toBeGreaterThan(0)
    expect(isNewerVersion('1.5.48', '1.5.47')).toBe(true)
    expect(isNewerVersion('1.5.47', '1.5.47')).toBe(false)

    const upd = evaluateReleasePayload('1.5.47', {
      tag_name: 'v1.5.48',
      name: 'Apex Sim Coach v1.5.48',
      html_url: 'https://github.com/truelemon26-byte/apex-sim-coach/releases/tag/v1.5.48',
      assets: [{ name: 'ApexSimCoach-Setup-1.5.48.exe', browser_download_url: 'https://example.com/setup.exe', size: 12345 }]
    })
    expect(upd.status).toBe('update-available')
    expect(upd.latestVersion).toBe('1.5.48')
    expect(upd.assetName).toBe('ApexSimCoach-Setup-1.5.48.exe')

    const same = evaluateReleasePayload('1.5.47', { tag_name: 'v1.5.47' })
    expect(same.status).toBe('up-to-date')

    const priv = await checkForUpdates('1.5.47', (async () => ({ status: 404, ok: false })) as unknown as typeof fetch)
    expect(priv.status).toBe('error')
    expect(priv.privateRepo).toBe(true)
  })
})

describe('v1.5.47 follow-up: remaining labels and other launch paths', () => {
  it('no user-facing personal-use wording remains in src, README or bundled manifests', () => {
    const files = ['README.md', 'resources/collectibles/manifest.json', 'resources/trophies/manifest.json',
      'src/renderer/src/pages/career/Helmets.tsx', 'src/renderer/src/pages/career/FreeRoam.tsx', 'src/renderer/src/pages/career/Driver.tsx',
      'src/renderer/src/pages/career/About.tsx', 'src/renderer/src/pages/career/Dealer.tsx', 'src/shared/career/freeRoam.ts',
      'src/shared/career/collectibles.ts', 'src/shared/career/trophyRoom.ts', 'src/shared/career/bundledTrophies.ts', 'src/shared/soundtrack.ts']
    for (const f of files) expect(readFileSync(resolve(ROOT, f), 'utf8'), f).not.toMatch(/personal use/i)
  })

  it('named personal texts are neutral', () => {
    expect(readFileSync(resolve(ROOT, 'src/renderer/src/pages/career/Helmets.tsx'), 'utf8')).not.toMatch(/helmet Liam made/)
    const readme = readFileSync(resolve(ROOT, 'README.md'), 'utf8')
    expect(readme).not.toMatch(/Liam’s finger-rigged/)
    expect(readme).not.toMatch(/Installing on Windows \(for Liam\)/)
  })

  it('an early Endurance car cannot launch rounds of a season in progress, enter rounds, or launch rival challenges', () => {
    let st = baseState()
    const early = allCareerCars([]).find((c) => c.id === 'rec-endurance-toyota-ts040-hybrid')!
    st = { ...st, cars: [...st.cars, { uid: 'car-early-end', carId: early.id, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: AT, spent: early.price, events: 0 }] }
    expect(seriesGate(st, 'endurance').open).toBe(false)
    const track = STOCK_TRACKS.find((t) => t.sim === 'ac' && t.folder)!
    // A season in progress (e.g. saved before this fix) entered with the early Endurance car in the Toyota club
    const season: any = { id: 's-club', number: 1, series: 'club-toyota', carUid: 'car-early-end', tier: 1, startDate: '2027-03-01', rounds: [{ id: 'rc1', index: 1, track, status: 'upcoming' }], rivals: [], done: false, points: 0, region: 'british' }
    const inProgress = { ...st, seasons: [...st.seasons, season], currentSeason: season.id }
    const ctx = { driverName: 'Driver', installed: [], weathers: ['3_clear'], pool: [], model: 'x', skin: null }
    expect(() => specForRound(inProgress, season, season.rounds[0], 'race', ctx)).toThrow(/Free Roam/)
    expect(() => enterRound(inProgress, 'rc1', early, 'casual', new Date('2027-03-01T10:00:00Z'))).toThrow(/Free Roam/)
    const ch: any = { id: 'ch1', rivalId: 'rv1', rivalName: 'Rival', carUid: 'car-early-end', carModel: 'x', series: 'endurance', rivalCar: { model: 'y', skin: null }, track, status: 'accepted', format: 'race', aiLevel: 90, aggression: 50 }
    expect(() => specForChallenge(inProgress, ch, { ...ctx })).toThrow(/Free Roam/)
    // A hot hatch season is unaffected
    const hh = careerCarById('hh-abarth500')!
    let ok = buyCar(st, hh)
    const uid = ok.cars.find((c) => c.carId === hh.id)!.uid
    const tracks = poolForSeries(seriesById('hothatch')!, STOCK_TRACKS, ['ac'], 'british').tracks
    ok = newSeason(ok, { series: 'hothatch', car: hh, carUid: uid, tier: 1, tracks, fallback: true, level: 'casual', startDate: '2027-02-01', region: 'british' })
    const s2 = ok.seasons.at(-1)!
    expect(() => enterRound(ok, s2.rounds[0]!.id, hh, 'casual', new Date('2027-02-01T10:00:00Z'))).not.toThrow()
  })
})

describe('Apex Career Sim Beta 1.0 rename', () => {
  it('shows Apex Career Sim Beta 1.0 and keeps internal version numeric', async () => {
    const v = await import('../src/shared/appVersion')
    expect(v.APP_VERSION).toBe('1.0.57')
    expect(v.APP_TITLE).toBe('Apex Career Sim Beta 1.0')
    const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'))
    expect(pkg.productName).toBe('Apex Career Sim')
    expect(pkg.name).toBe('apex-sim-coach')
    const yml = readFileSync(resolve(ROOT, 'electron-builder.yml'), 'utf8')
    expect(yml).toContain('productName: Apex Career Sim')
    expect(yml).toContain('artifactName: Apex-Career-Sim-Drive-${version}-drive-22-Setup.')
    expect(readFileSync(resolve(ROOT, 'src/main/index.ts'), 'utf8')).toContain("app.setPath('userData', join(app.getPath('appData'), 'Apex Sim Coach'))")
  })

  it('does not treat older 1.5.x releases as newer than Beta 1.0', () => {
    expect(isNewerVersion('1.5.46', '1.0.0')).toBe(false)
    expect(isNewerVersion('1.5.47', '1.0.0')).toBe(false)
    expect(isNewerVersion('1.0.1', '1.0.0')).toBe(true)
    expect(isNewerVersion('2.0.0', '1.0.0')).toBe(true)
    expect(isNewerVersion('1.0.0', '1.0.0')).toBe(false)
    const old = evaluateReleasePayload('1.0.0', { tag_name: 'v1.5.46', name: 'Apex Sim Coach v1.5.46' })
    expect(old.status).toBe('up-to-date')
  })
})
