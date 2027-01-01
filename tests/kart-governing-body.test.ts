import { describe, expect, it, vi } from 'vitest'
vi.mock('../src/renderer/src/lib/motion', () => ({ useCalm: () => true }))
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as c from '../src/shared/career'
import type { CareerState, Email, RegionId, Season, SeriesId } from '../src/shared/career'
import { BrandHero, DealerBrandHeading } from '../src/renderer/src/components/career/BrandHero'
import { OfficialContractDocument, OfficialLicenceDocument } from '../src/renderer/src/components/career/OfficialDocument'
import { brandLogo } from '../src/renderer/src/lib/brandLogos'
import motorsportUk from '../src/renderer/src/assets/logos/motorsport-uk.png'
import fiaKarting from '../src/renderer/src/assets/logos/fia-karting.svg'

function season(number: number, series: SeriesId, region?: RegionId, done = false): Season {
  return {
    id: 'season' + number, number, series, carUid: 'c1', tier: 1, startDate: '2026-06-01', done, points: 18,
    ...(region ? { region } : {}),
    rivals: [{ id: 'rv1', name: 'Priya Halden', pace: 1, cons: 1, colour: '#fff', points: 15 }],
    rounds: [{
      id: 'r' + number, index: 1, track: { key: 'brands', name: 'Brands Hatch', folder: 'brands', sim: 'ac', type: 'club', origin: 'stock', country: 'GB' },
      date: '2026-06-12', fallback: false, status: 'done', stewards: [],
      result: { position: 2, points: 18, prize: 1000, bonuses: [], costs: 0, basis: 'ac-result', clean: true }
    }]
  }
}

function career(...seasons: Season[]): CareerState {
  let st = c.startCareer(c.emptyCareer(), '2026-06-01T10:00:00Z', { nationality: 'GB' })
  st = { ...st, seasons, currentSeason: seasons.at(-1)?.id ?? null }
  return st
}

function withMail(st: CareerState): CareerState {
  const s = st.seasons.at(-1)!
  return {
    ...st,
    seasons: st.seasons.map((x) => x.id === s.id ? { ...x, rdPackages: [{ n: 1, at: '2026-06-13T10:00:00Z', afterRound: 1, reliefPct: 0 }] as unknown as Season['rdPackages'] } : x),
    news: [
      ...st.news,
      { id: 'n-season', at: '2026-06-01T10:00:00Z', kind: 'season', text: 'Season ' + s.number + ' of the Apex Kart Championship is on: 6 rounds, Clubman tier.' },
      { id: 'n-ards', at: '2026-06-13T10:00:00Z', kind: 'licence', text: 'ARDS Circuit Racing Assessment passed — cleared for Motorsport UK / FIA competition licence.' },
      { id: 'n-long', at: '2026-06-14T10:00:00Z', kind: 'season', text: 'Season ' + s.number + ' over: P5 in the championship with 18 points. You stay in the International Series. Win P1 (or earn 40 FIA Super Licence points in F2) to step up.' }
    ],
    penaltyLog: [{
      roundId: s.rounds[0].id, at: '2026-06-12T16:42:00.000Z',
      offences: [{ kind: 'contact', lap: 7, offender: 0, victim: 2, severity: 'medium', points: 3, closingKmh: 46.5, note: 'medium contact', t: 812.25 }],
      moves: [{ id: 'me', delta: -3 }, { id: 'rv1', delta: 3 }],
      playerName: 'Driver', playerNumber: 27,
      parties: [{ car: 0, name: 'Driver', number: 27 }, { car: 2, name: 'Priya Halden', number: null }],
      session: 'Race', placeBefore: 2, placeAfter: 3, pointsBefore: 21, pointsAfter: 18
    }]
  }
}

const contract = (st: CareerState, series: SeriesId = 'kart') => c.buildContractDocument({
  teamName: 'Redline Motorsport', driverName: 'Driver', series, seatType: 'merit', lengthSeasons: 2,
  salaryPerRound: 500, releaseClauseFee: 1000, issueDate: '2026-06-01', career: st
})

const heading = (st: CareerState) => renderToStaticMarkup(createElement(DealerBrandHeading, { label: 'Go Karts', brandId: 'brand-go-karts', career: st }))
const tile = (st: CareerState) => renderToStaticMarkup(createElement(BrandHero, {
  id: 'brand-go-karts', brand: 'Go Karts', title: 'Karting', line: '5 cars', colour: '#22d3ee',
  locked: false, selected: false, testid: 'dealer-brand-brand-go-karts', onClick: () => {}, tall: false, career: st
}))

function expectDealer(st: CareerState, logo: 'motorsport-uk' | 'fia-karting') {
  const expected = logo === 'motorsport-uk' ? motorsportUk : fiaKarting
  const other = logo === 'motorsport-uk' ? fiaKarting : motorsportUk
  expect(expected).not.toBe(other)
  for (const html of [heading(st), tile(st)]) {
    expect(html).toContain('src="' + expected + '"')
    expect(html).not.toContain('src="' + other + '"')
  }
}

function expectBody(value: unknown, national: boolean) {
  const json = JSON.stringify(value)
  if (national) expect(json).not.toMatch(/\bFIA\b|CIK|Fédération Internationale|\bfia\b|fia-karting|fia\.com|fiakarting/)
  else expect(json).not.toMatch(/Motorsport\s?UK|motorsport-uk|motorsportuk|MSUK/i)
}

const cases = [
  { label: 'National', region: 'british' as RegionId, name: 'Motorsport UK', logo: 'motorsport-uk' as const },
  { label: 'European', region: 'european' as RegionId, name: 'FIA Karting', logo: 'fia-karting' as const },
  { label: 'International', region: 'international' as RegionId, name: 'FIA Karting', logo: 'fia-karting' as const }
]

describe('Karting governing body by league', () => {
  for (const k of cases) {
    describe(k.label, () => {
      const national = k.logo === 'motorsport-uk'

      it('shows the league logo on the Go Karts heading and landing tile', () => {
        const st = career(season(1, 'kart', k.region))
        expect(c.kartGoverningBody(st)).toMatchObject({ name: k.name, logoKey: k.logo })
        expectDealer(st, k.logo)
      })

      it('uses the league logo and name in inbox emails, including offers and stewards', () => {
        const st = withMail(career(season(1, 'kart', k.region)))
        const before = JSON.stringify(st.news)
        const mail = c.buildInbox(st)
        const kartMail = mail.filter((e) => !e.id.startsWith('offer:team:') && !e.id.startsWith('invite:') && !e.id.startsWith('branch-offer:') || (e.id.startsWith('offer:team:') && c.TEAMS.find((t) => e.id === 'offer:team:' + t.id)?.series.includes('kart')))
        for (const prefix of ['debrief:', 'standings:', 'news:n-ards', 'news:n-long', 'stewards:']) {
          expect(kartMail.some((e) => e.id.startsWith(prefix)), prefix).toBe(true)
        }
        for (const e of kartMail) {
          expect(e.brand?.kartGoverningBody, e.id).toEqual({ name: k.name, logo: k.logo })
          expect(brandLogo(e.brand?.kartGoverningBody?.logo)).toBe(k.logo === 'motorsport-uk' ? motorsportUk : fiaKarting)
          expectBody(e, national)
        }
        for (const e of mail.filter((x) => x.category === 'league')) expect(e.brand?.logo, e.id).toBe(k.logo)
        expect(mail.find((e) => e.id === 'news:n-ards')?.preview).toContain(k.name)
        const steward = mail.find((e) => e.id.startsWith('stewards:'))!
        expect(steward.from.name).toBe(k.name)
        expect(JSON.stringify(st.news)).toBe(before)

        const offer: Email = {
          id: 'offer:sponsor:' + c.SPONSORS[0].id, at: '2026-06-01', from: { name: c.SPONSORS[0].name, role: 'Sponsorship manager' },
          category: 'offer', filters: ['offers'], subject: 'Offer', preview: 'Offer', sections: [], actions: [], priority: 'normal'
        }
        expect(c.resolveEmailBrand(offer, st).kartGoverningBody).toEqual({ name: k.name, logo: k.logo })
      })

      it('uses the league logo and name on contract and licence letterheads', () => {
        for (const licences of [[], ['national'], ['international']] as CareerState['licences'][]) {
          const st = { ...career(season(1, 'kart', k.region)), licences }
          const ctr = contract(st)
          const lic = c.buildLicenceDocument(st, 'Driver')
          expect(ctr.logoKey).toBe(k.logo)
          expect(ctr.governingBody).toBe(k.name)
          expect(ctr.clauses.find((x) => x.heading.startsWith('5.'))?.body).toContain(k.name)
          expect(lic.logoKey).toBe(k.logo)
          expect(lic.governingBody).toContain(k.name)
          expectBody(ctr, national)
          expectBody(lic, national)
          // Asset URLs in the test renderer are checked separately; the visible document text must match too.
          const ctrHtml = renderToStaticMarkup(createElement(OfficialContractDocument, { doc: ctr }))
          const licHtml = renderToStaticMarkup(createElement(OfficialLicenceDocument, { doc: lic }))
          const expected = k.logo === 'motorsport-uk' ? motorsportUk : fiaKarting
          for (const html of [ctrHtml, licHtml]) {
            expect(html).toContain('src="' + expected + '"')
            const visible = html.replace(/<[^>]+>/g, ' ')
            if (national) expect(visible).not.toMatch(/\bFIA\b|CIK|Fédération Internationale/i)
            else expect(visible).not.toMatch(/Motorsport\s?UK/i)
          }
        }
      })
    })
  }

  it('defaults to Motorsport UK when there is no kart season', () => {
    for (const st of [career(), career(season(1, 'touring', 'european'))]) {
      expect(c.kartGoverningBody(st)).toMatchObject({ name: 'Motorsport UK', logoKey: 'motorsport-uk' })
      expectDealer(st, 'motorsport-uk')
      expect(contract(st).logoKey).toBe('motorsport-uk')
    }
  })

  it('uses the most recent kart season after moving to another series, including returning to National', () => {
    const first = season(1, 'kart', 'british', true)
    const second = season(2, 'kart', 'european', true)
    const third = season(3, 'touring', 'international')
    const st = career(first, second, third)
    expectDealer(st, 'fia-karting')
    expect(contract(st).logoKey).toBe('fia-karting')

    const mail = c.buildInbox(st)
    expect(mail.find((e) => e.id === 'debrief:r1')?.brand?.kartGoverningBody?.logo).toBe('motorsport-uk')
    expect(mail.find((e) => e.id === 'debrief:r2')?.brand?.kartGoverningBody?.logo).toBe('fia-karting')
    expect(mail.find((e) => e.id === 'debrief:r3')?.brand?.kartGoverningBody).toBeUndefined()

    const back = career(first, second, { ...third, done: true }, season(4, 'kart', 'british'))
    expectDealer(back, 'motorsport-uk')
  })

  it('infers the league of legacy kart seasons without a stored region', () => {
    const old = season(1, 'kart')
    old.rounds[0].track = { ...old.rounds[0].track, country: 'FR' }
    expect(c.kartGoverningBody(career(old)).logoKey).toBe('fia-karting')
  })

  it('leaves other series and other dealership brands unchanged', () => {
    const st = career(season(1, 'kart', 'british', true), season(2, 'f1', 'european'))
    const ctr = contract(st, 'f1')
    expect(ctr.logoKey).toBe('fia')
    expect(ctr.governingBody).toBeUndefined()
    expect(ctr.clauses[4].body).toContain('FIA/ASN medical clearance')
    expect(c.buildInbox(st).find((e) => e.id === 'debrief:r2')?.brand?.kartGoverningBody).toBeUndefined()
    const league = c.buildInbox(st).find((e) => e.id.startsWith('standings:'))!
    expect(league.brand?.logo).toBe('f1')
    const props = { label: 'Ferrari', brandId: 'club-ferrari' }
    expect(renderToStaticMarkup(createElement(DealerBrandHeading, { ...props, career: st })))
      .toBe(renderToStaticMarkup(createElement(DealerBrandHeading, props)))
  })
})
