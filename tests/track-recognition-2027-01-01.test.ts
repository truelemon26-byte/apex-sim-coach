import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findInstalledTrack } from '../src/shared/career/contentMatch'
import { recTracksFor } from '../src/shared/career/recommended'
import { buildPool } from '../src/shared/career/tracks'
import { VINTAGE_CUPS } from '../src/shared/career/vintage'
import { FALLBACK_TRACKS } from '../src/shared/career/sponsorTrackDay'

type LaptopTrack = { folder: string; layouts: { layout: string | null; name?: string }[] }
const laptop = JSON.parse(readFileSync(join(__dirname, 'fixtures/laptop-ac-tracks-2027-01-01.json'), 'utf8')) as LaptopTrack[]
const entries = laptop.flatMap((t) => t.layouts.map((l) => ({
  key: 'ac:' + t.folder + (l.layout ? ':' + l.layout : ''),
  sim: 'ac',
  folder: t.folder,
  layout: l.layout ?? undefined,
  name: l.name ?? t.folder,
  source: 'scanned' as const
})))

const vintage = (name: string) => {
  for (const cup of VINTAGE_CUPS as { tracks: { name: string; folder?: string; layout?: string }[] }[]) {
    const hit = cup.tracks.find((t) => t.name === name)
    if (hit) return hit
  }
  throw new Error(name + ' is not a vintage track')
}

describe('career track recognition against the laptop install', () => {
  it('detects installed vintage mod tracks by their real folder and layout', () => {
    const expectHit = (name: string, folder: string, layout?: string) => {
      const found = findInstalledTrack(vintage(name), entries)
      expect(found?.folder, name).toBe(folder)
      expect(found?.layout ?? undefined, name).toBe(layout)
    }
    expectHit('Reims-Gueux 1950', 'rmi_reims1950')
    expectHit('Avus', 'avus')
    expectHit('Brooklands Motor Circuit', 'brooklands', 'layout_long')
    expectHit('Daytona Beach', 'aa_Daytona_Beach')
    expectHit('Spa-Francorchamps 1938', 'rj_spa_1938')
    expectHit('Targa Florio (Full Circuit)', 'simtraxx_targa_florio', 'full_circuit')
    expectHit('Nordschleife 1967', '67nord')
    expectHit('Monaco 1966', 'monaco_1966')
    expectHit('Le Mans 1967', 'rj_lemans_1967')
    expectHit('Spa-Francorchamps 1966', 'spa_1966')
    expectHit('Rouen-les-Essarts 1962', 'rouen_1962', 'long')
    expectHit('Brno 1965', 'gb_brno65')
    expectHit('Kyalami 1967', 'kyalami_1967')
    expectHit('Watkins Glen 1967', 'glen_reworked')
    expectHit('Monza 1966 (WSC 10km)', 'ks_monza66', 'wsc')
    expectHit('Sebring 1970', 'seb70')
    expectHit('Montjuïc 1975', 'montjuich1975')
    expectHit('Long Beach 1979', '79beach')
    expectHit('Dijon-Prenois 1979', 'dijon-prenois1979', 'gp')
    expectHit('Goodwood', 'goodwood_circuit', 'dry')
    expectHit('Hockenheimring GP 1988', 'hockenheimring1988', 'gp')
    expectHit('Paul Ricard 1988', 'paul_ricard1988')
    expectHit('Adelaide 1988', 'adelaide_1988')
    expectHit('Hungaroring 1988', 'hungaroring1988')
    expectHit('Suzuka 1988 (No Chicane)', 'suzuka1988', 'no_chicane')
    expectHit('Jacarepaguá 1988', 'jacarepagua1988')
    expectHit('Detroit 1988', 'detroit1988')
  })

  it('does not treat a different year or version as installed', () => {
    for (const name of ['Monaco 1975', 'Monaco 1988', 'Le Mans 1985', 'Le Mans 1998-1999', 'Imola 1994', 'Spa-Francorchamps 1998', 'Hockenheimring 1998', 'Suzuka', "Avus '91 DTM", 'Monaco F1 1992', 'Interlagos F1 1992', 'Adelaide F1 1992']) {
      expect(findInstalledTrack(vintage(name), entries), name).toBeUndefined()
    }
    expect(findInstalledTrack({ name: 'Monaco 1975' }, [{ folder: 'monaco_1966', name: 'Monaco 1966', sim: 'ac' }])).toBeUndefined()
    expect(findInstalledTrack({ name: 'Monaco 1966' }, entries)?.folder).toBe('monaco_1966')
  })

  it('matches recommended tracks to the installed layout, including Goodwood and Forest Rally Stage 2', () => {
    const pool = buildPool(entries as never)
    const hit = (series: string, name: string) => recTracksFor(series as never, pool).find((t) => t.rec.name === name)?.matches.map((m) => m.folder + (m.layout ? '/' + m.layout : '')) ?? []
    expect(hit('vwclub', 'Goodwood')).toEqual(['goodwood_circuit/dry'])
    expect(hit('rally', 'Forest Rally: Stage 2')).toEqual(['forestrallystage2'])
    expect(hit('rally', 'Puy du Lac / Rally 2 (SIM TRAXX)')).toEqual(['simtraxx_puy/l2_rally2'])
    expect(hit('rally', 'Transfagarasan North DN7C / Hill Climb')).toEqual(['simtraxx_transfagarasan_cl/tn-th'])
    expect(hit('endurance', 'Nurburgring Nordschleife (stock)')).toEqual(['ks_nordschleife/nordschleife'])
    expect(hit('formula', 'Monza GP (stock)')).toEqual(['monza'])
    expect(hit('gt4', 'Dijon-Prenois GP')).toEqual([])
    expect(hit('touring', 'Thruxton')).toEqual([])
    expect(hit('gt4', 'Thruxton')).toEqual([])
  })

  it('uses the installed Vallelunga folder for the sponsor track-day fallback', () => {
    const vallelunga = FALLBACK_TRACKS.find((t) => t.name.includes('Vallelunga'))
    expect(vallelunga?.folder).toBe('ks_vallelunga')
    expect(vallelunga?.layout).toBe('classic_circuit')
    expect(entries.some((e) => e.folder === 'ks_vallelunga' && e.layout === 'classic_circuit')).toBe(true)
  })
})
