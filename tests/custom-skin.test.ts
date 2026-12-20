import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  nativeImage: {
    createFromBuffer: () => ({ getSize: () => ({ width: 0, height: 0 }), toBitmap: () => Buffer.alloc(0) }),
    createFromBitmap: () => ({ toPNG: () => Buffer.alloc(0) })
  }
}))

import { applyCustomSkin, mapsForTints, scanKn5Parts } from '../src/main/cars/customSkin'
import { decodeDDS } from '../src/renderer/src/components/showroom/dds.js'

const CARS = 'C:/Program Files (x86)/Steam/steamapps/common/assettocorsa/content/cars'
const CAR = join(CARS, 'gsm_renault_clio_197_f1_trackspec')
const KN5 = join(CAR, 'gsm_renault_clio_197_f1_trackspec.kn5')

async function exteriorMaps(carId: string, kn5Name: string) {
  const kn5 = join(CARS, carId, kn5Name)
  if (!existsSync(kn5)) return null
  const scanned = scanKn5Parts(await fs.readFile(kn5))
  return mapsForTints(scanned.parts, { exterior: '#ff0000' }).exterior?.map((n) => n.toLowerCase()) ?? []
}

describe('custom skin launch bake', () => {
  it('maps the Clio body paint to BODY_PAINT_F1.dds', async () => {
    if (!existsSync(KN5)) return
    const scanned = scanKn5Parts(await fs.readFile(KN5))
    const maps = mapsForTints(scanned.parts, { exterior: '#ff0000' })
    expect(maps.exterior?.map((n) => n.toLowerCase())).toContain('body_paint_f1.dds')
    const interior = mapsForTints(scanned.parts, { interior: '#ff0000' })
    expect(interior.interior?.map((n) => n.toLowerCase())).toContain('int_seat_recaro.dds')
    expect(interior.interior?.map((n) => n.toLowerCase()) ?? []).not.toContain('alpha_interior_lod0.png')
    expect(interior.interior?.map((n) => n.toLowerCase()) ?? []).not.toContain('interior_lod0.dds')
  })

  it('writes a tinted BODY_PAINT_F1.dds that Assetto Corsa can load', async () => {
    if (!existsSync(KN5)) return
    const root = await fs.mkdtemp(join(tmpdir(), 'apex-skin-'))
    const car = join(root, 'gsm_renault_clio_197_f1_trackspec')
    await fs.mkdir(join(car, 'skins', 'Albi_Blue'), { recursive: true })
    await fs.link(KN5, join(car, 'gsm_renault_clio_197_f1_trackspec.kn5'))
    await fs.copyFile(join(CAR, 'skins', 'Albi_Blue', 'BODY_PAINT_F1.dds'), join(car, 'skins', 'Albi_Blue', 'BODY_PAINT_F1.dds'))
    const before = decodeDDS(new Uint8Array(await fs.readFile(join(car, 'skins', 'Albi_Blue', 'BODY_PAINT_F1.dds'))), 4096)
    const result = await applyCustomSkin(car, 'Albi_Blue', { tints: { exterior: '#ff0000' } })
    expect(result.wrote.map((n) => n.toLowerCase())).toContain('body_paint_f1.dds')
    const afterBytes = await fs.readFile(join(car, 'skins', 'Albi_Blue', 'BODY_PAINT_F1.dds'))
    expect(afterBytes.subarray(0, 4).toString('ascii')).toBe('DDS ')
    const after = decodeDDS(new Uint8Array(afterBytes), 4096)
    let checked = 0
    for (let i = 0; i < before.pixels.length && checked < 40; i += 64) {
      if (before.pixels[i] + before.pixels[i + 1] + before.pixels[i + 2] < 40) continue
      expect(after.pixels[i]).toBeGreaterThan(80)
      expect(after.pixels[i]).toBeGreaterThan(after.pixels[i + 1] + 20)
      expect(after.pixels[i]).toBeGreaterThan(after.pixels[i + 2] + 20)
      checked++
    }
    expect(checked).toBeGreaterThan(5)
    await fs.rm(root, { recursive: true, force: true })
  }, 30000)

  it('maps body paint on Kunos and mod cars, not only the Clio', async () => {
    const samples: [string, string, string][] = [
      ['bmw_m3_e92', 'bmw_m3_e92.kn5', 'car_chassis.dds'],
      ['ferrari_458', 'ferrari_458.kn5', 'carpaint.dds'],
      ['ks_bmw_m4', 'bmw_m4.kn5', 'skin_00.dds'],
      ['abarth500', 'abarth500.kn5', 'skinbase_default.dds'],
      ['audi_tt_04', 'audi_tt_04.kn5', 'assettgarage_audi_tt_04_body.dds'],
      ['clio_220_edc_2016_track', 'clio_220_edc_2016_track.kn5', 'ao_body.dds'],
      ['ks_ford_mustang_2015', 'ford_mustang_2015.kn5', 'skin_00_ao.dds'],
      ['lotus_98t', 'lotus_98t.kn5', 'skin_00.dds'],
      ['ks_mazda_mx5_nd', 'mazda_mx5_lod_a.kn5', 'skin_00.dds']
    ]
    let seen = 0
    for (const [id, kn5, map] of samples) {
      const maps = await exteriorMaps(id, kn5)
      if (!maps) continue
      seen++
      expect(maps, id).toContain(map)
    }
    if (existsSync(CARS)) expect(seen).toBeGreaterThan(3)
  })

  it('writes an embedded Kunos body map into the skin folder', async () => {
    const carId = 'bmw_m3_e92'
    const srcKn5 = join(CARS, carId, 'bmw_m3_e92.kn5')
    if (!existsSync(srcKn5)) return
    const root = await fs.mkdtemp(join(tmpdir(), 'apex-skin-'))
    const car = join(root, carId)
    await fs.mkdir(join(car, 'skins', 'custom'), { recursive: true })
    await fs.link(srcKn5, join(car, 'bmw_m3_e92.kn5'))
    const result = await applyCustomSkin(car, 'custom', { tints: { exterior: '#ff0000' } })
    expect(result.wrote.map((n) => n.toLowerCase())).toContain('car_chassis.dds')
    const afterBytes = await fs.readFile(join(car, 'skins', 'custom', 'CAR_chassis.dds')).catch(async () => fs.readFile(join(car, 'skins', 'custom', 'car_chassis.dds')))
    expect(afterBytes.subarray(0, 4).toString('ascii')).toBe('DDS ')
    const after = decodeDDS(new Uint8Array(afterBytes), 4096)
    let red = 0
    for (let i = 0; i < after.pixels.length && red < 8; i += 64) {
      if (after.pixels[i] > after.pixels[i + 1] + 20 && after.pixels[i] > 80) red++
    }
    expect(red).toBeGreaterThan(3)
    await fs.rm(root, { recursive: true, force: true })
  }, 30000)
})
