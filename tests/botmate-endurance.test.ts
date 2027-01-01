
import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { buildRaceIni, parseIni, type LaunchSpec } from '../src/shared/career/acLaunch'
import { botMateGuidance, botMateLaunchMessage, parseBotMateHotkeys, BOTMATE_PHYSICS_PENDING } from '../src/shared/career/botmate'
import { applyEnduranceRejoin, restoreEnduranceRejoin, iniSet, detectBotMate, installBotMateFrom, botMateDir } from '../src/main/ac/botmate'

const base = (o: Partial<LaunchSpec>): LaunchSpec => ({
  tag: { kind: 'weekend', id: 'r1:race', label: 'Race' }, session: 'race', car: { model: 'car_a', skin: null }, track: { folder: 'ks_spa' },
  driverName: 'Liam', grid: [], aiLevel: 90, laps: 80, weather: '3_clear', timeMin: 840, ambientC: 20, roadC: 25, penalties: false, jumpStartPenalty: 1, fixedSetup: false,
  ...o
})

describe('BotMate endurance weekend', () => {
  it('puts a Practice session before an endurance race', () => {
    const ini = parseIni(buildRaceIni(base({ careerSeries: 'endurance' })))
    expect(ini.SESSION_0).toMatchObject({ NAME: 'Practice', TYPE: '1', SPAWN_SET: 'PIT' })
    expect(ini.SESSION_1).toMatchObject({ TYPE: '3', LAPS: '80' })
  })
  it('leaves other series and endurance practice unchanged', () => {
    const other = parseIni(buildRaceIni(base({ careerSeries: 'gt3' })))
    expect(other.SESSION_0.TYPE).toBe('3')
    expect(other.SESSION_1).toBeUndefined()
    const none = parseIni(buildRaceIni(base({})))
    expect(none.SESSION_1).toBeUndefined()
    const pr = parseIni(buildRaceIni(base({ careerSeries: 'endurance', session: 'practice' })))
    expect(pr.SESSION_0.TYPE).toBe('1')
    expect(pr.SESSION_1).toBeUndefined()
  })
})

describe('BotMate hotkeys and guidance', () => {
  it('reads the shipped Hotkeys.ini (G / H) and falls back to K / J', () => {
    const h = parseBotMateHotkeys('[HOTKEYS]\nAUTOPILOTKEY=G\nAPPITKEY=H\n\n[CONTROLLER]\nCONTROLLERNUMB=4\nBUTTONAP=1\nBUTTONPIT=2\n')
    expect(h).toEqual({ autopilotKey: 'G', pitKey: 'H', controller: 4, controllerApButton: 1, controllerPitButton: 2 })
    expect(parseBotMateHotkeys(null)).toMatchObject({ autopilotKey: 'K', pitKey: 'J' })
  })
  it('guidance names the real keys and marks physics access pending', () => {
    const g = botMateGuidance(parseBotMateHotkeys('[HOTKEYS]\nAUTOPILOTKEY=G\nAPPITKEY=H\n')).join('\n')
    expect(g).toContain('press G')
    expect(g).toContain('(H or "Pit Now")')
    expect(g).toContain(BOTMATE_PHYSICS_PENDING)
  })
  it('launch message says when BotMate is missing', () => {
    const m = botMateLaunchMessage({ acRoot: 'C:\\AC', installed: false, version: null, hotkeys: parseBotMateHotkeys(null), csp: { present: true, version: '0.2.11', build: 3465 }, extendedPhysics: true, rejoin: false, physicsAccess: 'pending' })
    expect(m).toContain('BotMate is not installed')
    expect(m).toContain('CSP 0.2.11 (build 3465)')
  })
})

describe('BotMate REJOIN setting', () => {
  it('iniSet keeps other lines', () => {
    expect(iniSet('[AI_SPLINES]\nSAFE_NORMALS_RAYCASTING=1\n', 'AI_RACE_RETIREMENT', 'REJOIN', '1')).toBe('[AI_SPLINES]\nSAFE_NORMALS_RAYCASTING=1\n\n[AI_RACE_RETIREMENT]\nREJOIN=1\n')
    expect(iniSet('[AI_RACE_RETIREMENT]\nREJOIN=0 ; x\nPIT_WITH_DAMAGE=1\n', 'AI_RACE_RETIREMENT', 'REJOIN', '1')).toBe('[AI_RACE_RETIREMENT]\nREJOIN=1\nPIT_WITH_DAMAGE=1\n')
  })
  it('backs up, sets REJOIN=1 and restores the original file', async () => {
    const docs = mkdtempSync(join(tmpdir(), 'bm-'))
    const acDocs = join(docs, 'Assetto Corsa')
    mkdirSync(join(acDocs, 'cfg', 'extension'), { recursive: true })
    const f = join(acDocs, 'cfg', 'extension', 'new_behaviour.ini')
    writeFileSync(f, '[AI_SPLINES]\nSAFE_NORMALS_RAYCASTING=1\n')
    const r = await applyEnduranceRejoin(acDocs)
    expect(r.changed).toBe(true)
    expect(readFileSync(r.backup!, 'utf8')).toBe('[AI_SPLINES]\nSAFE_NORMALS_RAYCASTING=1\n')
    expect(readFileSync(f, 'utf8')).toContain('REJOIN=1')
    expect(await restoreEnduranceRejoin(acDocs)).toBe(true)
    expect(readFileSync(f, 'utf8')).toBe('[AI_SPLINES]\nSAFE_NORMALS_RAYCASTING=1\n')
    expect(existsSync(r.backup!)).toBe(true)
  })
  it('does nothing when REJOIN is already on', async () => {
    const docs = mkdtempSync(join(tmpdir(), 'bm-'))
    const acDocs = join(docs, 'Assetto Corsa')
    mkdirSync(join(acDocs, 'cfg', 'extension'), { recursive: true })
    writeFileSync(join(acDocs, 'cfg', 'extension', 'new_behaviour.ini'), '[AI_RACE_RETIREMENT]\nREJOIN=1\n')
    expect((await applyEnduranceRejoin(acDocs)).changed).toBe(false)
    expect(await restoreEnduranceRejoin(acDocs)).toBe(false)
  })
})

describe('BotMate detection and install from the user download', () => {
  it('detects an installed BotMate folder and reads its version and hotkeys', async () => {
    const root = mkdtempSync(join(tmpdir(), 'bm-ac-'))
    mkdirSync(botMateDir(root), { recursive: true })
    writeFileSync(join(botMateDir(root), 'BotMate.lua'), '-- x')
    writeFileSync(join(botMateDir(root), 'manifest.ini'), '[ABOUT]\nVERSION = 0.9\n')
    writeFileSync(join(botMateDir(root), 'Hotkeys.ini'), '[HOTKEYS]\nAUTOPILOTKEY=G\nAPPITKEY=H\n')
    mkdirSync(join(root, 'extension', 'config'), { recursive: true })
    writeFileSync(join(root, 'extension', 'installed.log'), 'version: 0.2.11\nbuild: 3465\n')
    const s = await detectBotMate(root, join(root, 'docs'))
    expect(s.installed).toBe(true)
    expect(s.version).toBe('0.9')
    expect(s.hotkeys.autopilotKey).toBe('G')
    expect(s.csp).toMatchObject({ present: true, version: '0.2.11', build: 3465 })
    expect(s.physicsAccess).toBe('pending')
  })
  it('installs from an extracted folder and backs up an existing install', async () => {
    const root = mkdtempSync(join(tmpdir(), 'bm-ac-'))
    const src = join(root, 'dl', 'BotMate')
    mkdirSync(src, { recursive: true })
    writeFileSync(join(src, 'BotMate.lua'), '-- new')
    writeFileSync(join(src, 'manifest.ini'), '[ABOUT]\nVERSION = 0.9\n')
    const docs = join(root, 'Documents')
    const r1 = await installBotMateFrom(join(root, 'dl'), root, docs, join(root, 'work'))
    expect(r1.ok).toBe(true)
    expect(readFileSync(join(botMateDir(root), 'BotMate.lua'), 'utf8')).toBe('-- new')
    mkdirSync(botMateDir(root), { recursive: true })
    writeFileSync(join(botMateDir(root), 'BotMate.lua'), '-- old')
    const r2 = await installBotMateFrom(src, root, docs, join(root, 'work'))
    expect(r2.ok).toBe(true)
    expect(r2.backup && readFileSync(join(r2.backup, 'BotMate.lua'), 'utf8')).toBe('-- old')
    mkdirSync(join(root, 'empty')); const bad = await installBotMateFrom(join(root, 'empty'), root, docs, join(root, 'work'))
    expect(bad.ok).toBe(false)
  })
})
