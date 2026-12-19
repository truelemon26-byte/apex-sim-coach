import { execFileSync } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { TWO_REAL } from '../src/shared/career/twoReal'
import { TWO_REAL_CARPACK_ZIP, TWO_REAL_INSTALL_ORDER, twoRealCleanPaths, twoRealInstallNote } from '../src/shared/career/twoRealInstall'
import { installTwoReal, installTwoRealApp, installTwoRealCarpack } from '../src/main/ac/twoRealInstall'

const tmp = () => mkdtempSync(join(tmpdir(), 'apex-2real-'))

function zipOf(root: string, dest: string) {
  execFileSync('python3', ['-c', 'import os,sys,zipfile\nroot,dest=sys.argv[1],sys.argv[2]\nwith zipfile.ZipFile(dest,"w") as z:\n  for dirpath,_,files in os.walk(root):\n    for f in files:\n      p=os.path.join(dirpath,f); z.write(p, os.path.relpath(p, root))', root, dest])
}

function fakeAc() {
  const ac = tmp()
  mkdirSync(join(ac, 'apps', 'lua', 'TrafficTool'), { recursive: true })
  writeFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua'), '-- old 2.2.1')
  mkdirSync(join(ac, 'cache', 'lua'), { recursive: true })
  writeFileSync(join(ac, 'cache', 'lua', 'stale.lua'), '-- cache')
  mkdirSync(join(ac, 'cache', 'lua_shaders'), { recursive: true })
  writeFileSync(join(ac, 'cache', 'lua_shaders', 'stale.bin'), 'x')
  mkdirSync(join(ac, 'cache', 'other'), { recursive: true })
  writeFileSync(join(ac, 'cache', 'other', 'keep.txt'), 'keep')
  mkdirSync(join(ac, 'extension', 'lua', 'new-modes', 'traffic'), { recursive: true })
  writeFileSync(join(ac, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'), '-- csp stock')
  const track = join(ac, 'content', 'tracks', 'shutoko_revival_project_094_ptb1')
  mkdirSync(join(track, 'main_layout', 'data'), { recursive: true })
  mkdirSync(join(track, 'yoyogi_pa', 'data'), { recursive: true })
  writeFileSync(join(track, 'yoyogi_pa', 'data', 'traffic.json'), '{"keep":true}')
  return ac
}

function appZip(): { dir: string; zip: string } {
  const dir = tmp()
  const src = join(dir, 'pack')
  const tool = join(src, 'TrafficTool')
  mkdirSync(join(tool, 'installer', 'mode'), { recursive: true })
  writeFileSync(join(tool, 'TrafficTool.lua'), '-- 2.2.17')
  writeFileSync(join(tool, 'manifest.ini'), '[ABOUT]\nVERSION=2.2.17\n')
  writeFileSync(join(tool, 'installer', 'mode', 'mode.lua'), 'newmode.2REAL.traffic.active')
  const shutoko = join(src, '2REAL_Shutoku_Traffic_Mod', 'content', 'tracks')
  mkdirSync(join(shutoko, 'shutoko_revival_project_094_ptb1', 'main_layout', 'data'), { recursive: true })
  mkdirSync(join(shutoko, 'shutoko_revival_project_094_ptb1', 'yoyogi_pa', 'data'), { recursive: true })
  mkdirSync(join(shutoko, 'shuto_revival_project_beta', 'main_layout', 'data'), { recursive: true })
  writeFileSync(join(shutoko, 'shutoko_revival_project_094_ptb1', 'main_layout', 'data', 'traffic.json'), '{"route":"main"}')
  writeFileSync(join(shutoko, 'shutoko_revival_project_094_ptb1', 'main_layout', 'data', 'surfaces.ini'), 'SURFACES=1')
  writeFileSync(join(shutoko, 'shutoko_revival_project_094_ptb1', 'yoyogi_pa', 'data', 'traffic.json'), '{"route":"new"}')
  writeFileSync(join(shutoko, 'shuto_revival_project_beta', 'main_layout', 'data', 'traffic.json'), '{"route":"beta"}')
  const zip = join(dir, '2REAL_App_2.2.17-early-access.zip')
  zipOf(src, zip)
  return { dir, zip }
}

function carZip(): { dir: string; zip: string } {
  const dir = tmp()
  const src = join(dir, 'pack')
  const data = join(src, 'apps', 'lua', 'TrafficTool', 'data')
  mkdirSync(join(data, '2real_cars_new', 'traffic_audi'), { recursive: true })
  mkdirSync(join(data, 'default_new', 'traffic_van'), { recursive: true })
  writeFileSync(join(data, '2real_cars_new', 'traffic_audi', 'car.txt'), 'audi')
  writeFileSync(join(data, 'default_new', 'traffic_van', 'car.txt'), 'van')
  const zip = join(dir, '2REAL_Carpack_2.2.zip')
  zipOf(src, zip)
  return { dir, zip }
}

describe('2REAL 2.2.17 clean install', () => {
  it('names both zips, installs the app before the carpack, and clears TrafficTool plus cache\\lua and cache\\lua_shaders', () => {
    expect(TWO_REAL.testedVersion).toBe('2.2.17 early access')
    expect(TWO_REAL.appZip).toBe('2REAL_App_2.2.17-early-access.zip')
    expect(TWO_REAL.carpackZip).toBe(TWO_REAL_CARPACK_ZIP)
    expect(TWO_REAL_INSTALL_ORDER).toEqual(['app', 'carpack'])
    expect(twoRealInstallNote).toMatch(/carpack only after the app/)
    const paths = twoRealCleanPaths('/ac', ['lua', 'lua_shaders', 'textures'])
    expect(paths.trafficTool).toBe(join('/ac', 'apps', 'lua', 'TrafficTool'))
    expect(paths.cacheLuaDirs).toEqual([join('/ac', 'cache', 'lua'), join('/ac', 'cache', 'lua_shaders')])
  })

  it('does not delete an existing install when the app zip is not here yet', async () => {
    const ac = fakeAc()
    const r = await installTwoRealApp(ac, null)
    expect(r.ok).toBe(false)
    expect(r.installed).toBe(false)
    expect(r.cleaned).toEqual([])
    expect(readFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua'), 'utf8')).toBe('-- old 2.2.1')
    expect(existsSync(join(ac, 'cache', 'lua', 'stale.lua'))).toBe(true)
    rmSync(ac, { recursive: true, force: true })
  })

  it('installs TrafficTool from the app zip, then the carpack into data, and only fills missing Shutoko traffic.json files', async () => {
    const ac = fakeAc()
    const app = appZip()
    const cars = carZip()
    const empty = tmp()
    const refused = await installTwoRealCarpack(empty, cars.zip)
    expect(refused.carpack).toBe(false)
    expect(refused.reason).toMatch(/before/)
    rmSync(empty, { recursive: true, force: true })
    const r = await installTwoReal(ac, { appZip: app.zip, carpackZip: cars.zip })
    expect(r.ok).toBe(true)
    expect(r.installed).toBe(true)
    expect(r.carpack).toBe(true)
    expect(r.cleaned.some((p) => p.endsWith('TrafficTool'))).toBe(true)
    expect(readFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua'), 'utf8')).toBe('-- 2.2.17')
    expect(readFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'data', '2real_cars_new', 'traffic_audi', 'car.txt'), 'utf8')).toBe('audi')
    expect(readFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'data', 'default_new', 'traffic_van', 'car.txt'), 'utf8')).toBe('van')
    expect(readFileSync(join(ac, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'), 'utf8')).toContain('newmode.2REAL.traffic.active')
    expect(readFileSync(join(ac, 'extension', 'lua', 'new-modes', 'traffic', 'disabled', 'mode.lua'), 'utf8')).toBe('-- csp stock')
    const track = join(ac, 'content', 'tracks', 'shutoko_revival_project_094_ptb1')
    expect(readFileSync(join(track, 'main_layout', 'data', 'traffic.json'), 'utf8')).toBe('{"route":"main"}')
    expect(existsSync(join(track, 'main_layout', 'data', 'surfaces.ini'))).toBe(false)
    expect(readFileSync(join(track, 'yoyogi_pa', 'data', 'traffic.json'), 'utf8')).toBe('{"keep":true}')
    expect(existsSync(join(ac, 'content', 'tracks', 'shuto_revival_project_beta'))).toBe(false)
    expect(existsSync(join(ac, 'cache', 'lua'))).toBe(false)
    expect(existsSync(join(ac, 'cache', 'lua_shaders'))).toBe(false)
    expect(readFileSync(join(ac, 'cache', 'other', 'keep.txt'), 'utf8')).toBe('keep')
    rmSync(ac, { recursive: true, force: true })
    rmSync(app.dir, { recursive: true, force: true })
    rmSync(cars.dir, { recursive: true, force: true })
  })
})
