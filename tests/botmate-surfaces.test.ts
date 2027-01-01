
import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { parseRaceOut } from '../src/shared/career/acLaunch'
import { botMateSurfacesEdit, prepareBotMatePhysicsAccess, restoreBotMatePhysicsAccess, findSurfacesIni } from '../src/main/ac/botmate'

const ORIGINAL = '[SURFACE_0]\r\nKEY=PITS\r\nFRICTION=0.96\r\nWAV_PITCH=0\r\n\r\n[SURFACE_1]\r\nKEY=ROAD\r\nWAV_PITCH=1.3\r\n'

describe('BotMate surfaces.ini physics access', () => {
  it('adds extended- to the [SURFACE_0] WAV_PITCH value and appends the BotMate permission lines', () => {
    const out = botMateSurfacesEdit(ORIGINAL)
    expect(out).toContain('[SURFACE_0]\r\nKEY=PITS\r\nFRICTION=0.96\r\nWAV_PITCH=extended-0\r\n')
    expect(out).toContain('[SURFACE_1]\r\nKEY=ROAD\r\nWAV_PITCH=1.3\r\n')
    expect(out).toContain('[_SCRIPTING_PHYSICS]\r\nALLOW_TRACK_SCRIPTS=1\r\nALLOW_DISPLAY_SCRIPTS=1\r\nALLOW_NEW_MODE_SCRIPTS=1\r\nALLOW_TOOLS=1\r\nALLOW_APPS=1\r\nALLOW_TRACK_SCRIPTS_DYNAMIC_OBJECTS=0')
    expect(out).toContain('[_EXTRA_PERMISSIONS]\r\nALLOW_CUSTOM_AI_MANIPULATION=1')
  })
  it('keeps a non-zero WAV_PITCH value and is idempotent', () => {
    const once = botMateSurfacesEdit('[SURFACE_0]\nWAV_PITCH=1.3\n')
    expect(once).toContain('WAV_PITCH=extended-1.3')
    expect(botMateSurfacesEdit(once)).toBe(once)
    const already = '[_SCRIPTING_PHYSICS]\nALLOW_APPS = 1 ; keep\n'
    expect(botMateSurfacesEdit('[SURFACE_0]\nWAV_PITCH=extended-0\n' + already)).toContain('ALLOW_APPS = 1 ; keep')
  })
  it('changes a denied ALLOW_APPS = 0 to 1', () => {
    expect(botMateSurfacesEdit('[SURFACE_0]\nWAV_PITCH=0\n[_SCRIPTING_PHYSICS]\nALLOW_APPS = 0\n')).toContain('ALLOW_APPS=1')
  })

  const setup = () => {
    const root = mkdtempSync(join(tmpdir(), 'bms-'))
    const docs = join(root, 'Documents', 'Assetto Corsa')
    mkdirSync(docs, { recursive: true })
    return { root, docs, ac: join(root, 'ac') }
  }
  it('uses the layout data folder, backs up, applies, and restores the original', async () => {
    const { docs, ac } = setup()
    const lay = join(ac, 'content', 'tracks', 'ks_nordschleife', 'endurance', 'data')
    mkdirSync(lay, { recursive: true })
    mkdirSync(join(ac, 'content', 'tracks', 'ks_nordschleife', 'data'), { recursive: true })
    writeFileSync(join(lay, 'surfaces.ini'), ORIGINAL)
    writeFileSync(join(ac, 'content', 'tracks', 'ks_nordschleife', 'data', 'surfaces.ini'), '[SURFACE_0]\nWAV_PITCH=0\n')
    const r = await prepareBotMatePhysicsAccess(ac, docs, { folder: 'ks_nordschleife', layout: 'endurance' })
    expect(r.status).toBe('applied')
    expect(r.file).toBe(join(lay, 'surfaces.ini'))
    expect(r.backup!.startsWith(join(docs, '..', 'ApexCareerSim_Backups', 'botmate-surfaces'))).toBe(true)
    expect(readFileSync(r.backup!, 'latin1')).toBe(ORIGINAL)
    expect(readFileSync(join(lay, 'surfaces.ini'), 'latin1')).toContain('WAV_PITCH=extended-0')
    expect(readFileSync(join(ac, 'content', 'tracks', 'ks_nordschleife', 'data', 'surfaces.ini'), 'latin1')).toBe('[SURFACE_0]\nWAV_PITCH=0\n')
    expect((await prepareBotMatePhysicsAccess(ac, docs, { folder: 'ks_nordschleife', layout: 'endurance' })).status).toBe('already')
    expect(await restoreBotMatePhysicsAccess(docs)).toBe(true)
    expect(readFileSync(join(lay, 'surfaces.ini'), 'latin1')).toBe(ORIGINAL)
    expect(existsSync(r.backup!)).toBe(true)
    expect(await restoreBotMatePhysicsAccess(docs)).toBe(false)
  })
  it('falls back to the track data folder when the layout has none', async () => {
    const { ac } = setup()
    mkdirSync(join(ac, 'content', 'tracks', 't1', 'layout_x'), { recursive: true })
    mkdirSync(join(ac, 'content', 'tracks', 't1', 'data'), { recursive: true })
    writeFileSync(join(ac, 'content', 'tracks', 't1', 'data', 'surfaces.ini'), ORIGINAL)
    expect((await findSurfacesIni(ac, { folder: 't1', layout: 'layout_x' })).file).toBe(join(ac, 'content', 'tracks', 't1', 'data', 'surfaces.ini'))
  })
  it('skips packed tracks (data.acd, no surfaces.ini) without touching data.acd', async () => {
    const { docs, ac } = setup()
    const d = join(ac, 'content', 'tracks', 'spa', 'data')
    mkdirSync(d, { recursive: true })
    writeFileSync(join(d, 'data.acd'), 'packed')
    const r = await prepareBotMatePhysicsAccess(ac, docs, { folder: 'spa' })
    expect(r.status).toBe('packed')
    expect(r.message).toContain('packed')
    expect(readFileSync(join(d, 'data.acd'), 'latin1')).toBe('packed')
    expect(existsSync(join(docs, '..', 'ApexCareerSim_Backups', 'botmate-surfaces', 'active.json'))).toBe(false)
  })
})

describe('race_out.json with a Practice session before the Race', () => {
  const players = [{ name: 'Liam', car: 'car_a' }, { name: 'AI', car: 'car_b' }]
  it('reads the RACE session when it is present', () => {
    const raw = { track: 'ks_spa', players, sessions: [
      { name: 'Practice', type: 1, laps: [{ lap: 0, car: 0, time: 150000, cuts: 0 }] },
      { name: 'Race', type: 3, laps: [{ lap: 0, car: 0, time: 140000, cuts: 0 }], raceResult: [1, 0] }
    ] }
    const p = parseRaceOut(raw, { car: 'car_a', track: 'ks_spa', session: 'race' })
    expect(p.session.type).toBe(3)
    expect(p.playerLaps[0].timeSec).toBe(140)
    expect(p.position).toBe(2)
  })
  it('does not report the Practice session as the race when the player quit early', () => {
    const raw = { track: 'ks_spa', players, sessions: [{ name: 'Practice', type: 1, laps: [{ lap: 0, car: 0, time: 150000, cuts: 0 }] }, { name: 'Race', type: 3, laps: [] }] }
    expect(parseRaceOut(raw, { car: 'car_a', track: 'ks_spa', session: 'race' }).session.type).toBe(3)
    const onlyPractice = { track: 'ks_spa', players, sessions: [{ name: 'Practice', type: 1, laps: [{ lap: 0, car: 0, time: 150000, cuts: 0 }] }, { name: 'Other', type: 2, laps: [] }] }
    const p = parseRaceOut(onlyPractice, { car: 'car_a', track: 'ks_spa', session: 'race' })
    const lone = parseRaceOut({ track: 'ks_spa', players, sessions: [{ name: 'Practice', type: 1, laps: [{ lap: 0, car: 0, time: 150000, cuts: 0 }] }] }, { car: 'car_a', track: 'ks_spa', session: 'race' })
    expect(lone.ok).toBe(false)
    expect(p.ok).toBe(false)
    expect(p.playerLaps).toEqual([])
  })
  it('keeps the old behaviour for single-session launches and non-race launches', () => {
    const single = { track: 'ks_spa', players, sessions: [{ name: 'Race', type: 3, laps: [{ lap: 0, car: 0, time: 141000, cuts: 0 }] }] }
    expect(parseRaceOut(single, { car: 'car_a', track: 'ks_spa', session: 'race' }).playerLaps[0].timeSec).toBe(141)
    const practice = { track: 'ks_spa', players, sessions: [{ name: 'Practice', type: 1, laps: [] }, { name: 'Practice', type: 1, laps: [{ lap: 0, car: 0, time: 150000, cuts: 0 }] }] }
    expect(parseRaceOut(practice, { car: 'car_a', track: 'ks_spa', session: 'practice' }).session.type).toBe(1)
  })
})
