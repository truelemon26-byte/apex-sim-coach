import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { InboxRows } from '../src/renderer/src/components/career/InboxRows'
import { buildStewardDecision } from '../src/shared/career/stewardDecision'
import { emptyCareer } from '../src/shared/career/engine'
import { ATTITUDE_LABEL, attitudeNote, currentAttitude } from '../src/shared/career/driverAttitude'
import type { Email } from '../src/shared/career/inbox'

const sample: Email = {
  id: 'debrief:r1',
  at: '2026-06-12T18:04:00.000Z',
  from: { name: 'Sam Reid', role: 'Race engineer' },
  category: 'team',
  filters: ['team'],
  subject: 'Debrief · R1 Brands Hatch: P2',
  preview: 'Clubman · 18 pts',
  sections: [{ kind: 'text', text: 'Good race.' }],
  actions: [],
  priority: 'normal'
}

describe('inbox rows', () => {
  it('renders sender, subject and date from a real email', () => {
    const html = renderToStaticMarkup(createElement(InboxRows, { mail: [sample], read: [] }))
    expect(html).toContain('Sam Reid')
    expect(html).toContain('Debrief · R1 Brands Hatch: P2')
    expect(html).toContain('Clubman · 18 pts')
    expect(html).toContain('12 Jun')
    expect(html).toContain('Unread')
  })
})

describe('driver attitude fallback', () => {
  it('uses Calculated and a paddock note when an older save has no driverAttitude and no team', () => {
    const st = emptyCareer()
    expect(st.driverAttitude).toBeUndefined()
    expect(st.team).toBeFalsy()
    expect(currentAttitude(st)).toBe('calculated')
    expect(ATTITUDE_LABEL[currentAttitude(st)]).toBe('Calculated')
    expect(attitudeNote(currentAttitude(st), currentAttitude(st), 'The paddock')).toMatch(/paddock want a calculated driver/i)
  })
})

describe('stewards decision', () => {
  it('builds every field from the recorded incident', () => {
    const st = emptyCareer()
    st.avatar.number = 27
    st.seasons = [{
      id: 's1', number: 1, series: 'f2', carUid: 'c', tier: 2, startDate: '2026-06-01', done: false, points: 18,
      rivals: [{ id: 'rv1', name: 'Priya Halden', pace: 1, cons: 1, colour: '#fff', points: 15 }],
      rounds: [{ id: 'r1', index: 3, track: { key: 'spa', name: 'Spa', folder: 'spa', sim: 'ac', type: 'gp', origin: 'stock' }, date: '2026-06-12', fallback: false, status: 'done', stewards: [] }]
    }]
    st.penaltyLog = [{
      roundId: 'r1',
      at: '2026-06-12T16:42:00.000Z',
      offences: [{ kind: 'contact', lap: 7, offender: 0, victim: 2, severity: 'medium', points: 3, closingKmh: 46.5, note: 'medium contact', t: 812.25 }],
      moves: [{ id: 'me', delta: -3 }, { id: 'rv1', delta: 3 }],
      playerName: 'Liam Gate',
      playerNumber: 27,
      parties: [{ car: 0, name: 'Liam Gate', number: 27 }, { car: 2, name: 'Priya Halden', number: null }],
      session: 'Race',
      placeBefore: 2,
      placeAfter: 3,
      pointsBefore: 21,
      pointsAfter: 18
    }]
    const doc = buildStewardDecision(st, 'r1')
    expect(doc).not.toBeNull()
    expect(doc!.body).toContain('Fédération Internationale')
    expect(doc!.series).toBe('Formula 2 Championship')
    expect(doc!.title).toBe('Stewards’ Decision')
    expect(doc!.doc).toMatch(/^Doc /)
    expect(doc!.track).toBe('Spa')
    expect(doc!.round).toBe('Round 3')
    expect(doc!.session).toBe('Race')
    expect(doc!.incidents[0].lap).toBe('Lap 7')
    expect(doc!.incidents[0].time).toBe('13:32.250')
    expect(doc!.incidents[0].parties).toContain('Liam Gate, No. 27')
    expect(doc!.incidents[0].parties).toContain('Priya Halden')
    expect(doc!.incidents[0].type).toBe('Causing a collision')
    expect(doc!.incidents[0].evidence).toContain('46.5 km/h')
    expect(doc!.incidents[0].article).toContain('Article 2(d)')
    expect(doc!.incidents[0].decision).toContain('3 championship points deducted')
    expect(doc!.standing).toContain('P2')
    expect(doc!.standing).toContain('P3')
    expect(doc!.appeal.toLowerCase()).toContain('appeal')
    expect(doc!.chairman).toBe('Not recorded')
  })
})
