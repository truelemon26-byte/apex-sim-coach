import { execFileSync } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { TWO_REAL } from '../src/shared/career/twoReal'
import { TWO_REAL_INSTALL_ORDER, twoRealCleanPaths, twoRealInstallNote } from '../src/shared/career/twoRealInstall'
import { installTwoRealApp } from '../src/main/ac/twoRealInstall'

const tmp = () => mkdtempSync(join(tmpdir(), 'apex-2real-'))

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
  return ac
}

describe('2REAL 2.2.17 clean install', () => {
  it('names the app zip, installs the app before the carpack, and clears TrafficTool plus cache\\lua*', () => {
    expect(TWO_REAL.testedVersion).toBe('2.2.17 early access')
    expect(TWO_REAL.appZip).toBe('2REAL_App_2.2.17-early-access.zip')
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

  it('removes the old app and lua caches, then installs the app from the zip', async () => {
    const ac = fakeAc()
    const zipDir = tmp()
    const src = join(zipDir, 'pack')
    mkdirSync(join(src, 'apps', 'lua', 'TrafficTool'), { recursive: true })
    writeFileSync(join(src, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua'), '-- 2.2.17')
    writeFileSync(join(src, 'apps', 'lua', 'TrafficTool', 'manifest.ini'), '[ABOUT]\nVERSION=2.2.17\n')
    mkdirSync(join(src, 'extension', 'lua', 'new-modes', 'traffic'), { recursive: true })
    writeFileSync(join(src, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'), 'newmode.2REAL.traffic.active')
    const zip = join(zipDir, '2REAL_App_2.2.17-early-access.zip')
    execFileSync('python3', ['-c', 'import os,sys,zipfile\nroot,dest=sys.argv[1],sys.argv[2]\nwith zipfile.ZipFile(dest,"w") as z:\n  for dirpath,_,files in os.walk(root):\n    for f in files:\n      p=os.path.join(dirpath,f); z.write(p, os.path.relpath(p, root))', src, zip])
    const r = await installTwoRealApp(ac, zip)
    expect(r.ok).toBe(true)
    expect(r.installed).toBe(true)
    expect(r.cleaned.some((p) => p.endsWith('TrafficTool'))).toBe(true)
    expect(readFileSync(join(ac, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua'), 'utf8')).toBe('-- 2.2.17')
    expect(readFileSync(join(ac, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'), 'utf8')).toContain('newmode.2REAL.traffic.active')
    expect(existsSync(join(ac, 'cache', 'lua'))).toBe(false)
    expect(existsSync(join(ac, 'cache', 'lua_shaders'))).toBe(false)
    expect(readFileSync(join(ac, 'cache', 'other', 'keep.txt'), 'utf8')).toBe('keep')
    expect(r.reason).toMatch(/carpack next/)
    rmSync(ac, { recursive: true, force: true })
    rmSync(zipDir, { recursive: true, force: true })
  })
})
