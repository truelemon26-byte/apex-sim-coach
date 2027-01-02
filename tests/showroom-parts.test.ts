import { describe, expect, it } from 'vitest'
import { classifyPart } from '../src/renderer/src/components/showroom/parts.js'
import { decodeDDS, encodeDDS } from '../src/renderer/src/components/showroom/dds.js'

const mesh = (material: string, name: string, map?: string, shader?: string) => ({
  material: { name: material, shader, map: map ? { name: map } : null },
  name,
  userData: { diffuse: map || '', shader: shader || '' },
  parent: null as null | { name: string; parent?: { name: string } }
})

describe('showroom colour categories', () => {
  it('keeps body paint on Exterior, not Interior', () => {
    expect(classifyPart(mesh('body_paint', 'EXT_BODY_SHELL', 'BODY_PAINT_F1.dds'))).toBe('exterior')
    expect(classifyPart(mesh('body_paint', 'EXT_BODY_BUMPER_FRONT'))).toBe('exterior')
    expect(classifyPart(mesh('carpaint', 'body'))).toBe('exterior')
    expect(classifyPart(mesh('Skin_00', 'GEO_Body'))).toBe('exterior')
  })

  it('sends cabin parts to Interior and arches/plastic to Trim', () => {
    expect(classifyPart(mesh('int_plastic1', 'INT_PLASTIC1'))).toBe('interior')
    expect(classifyPart(mesh('int_seat_cloth3', 'INT_SEAT_CLOTH3'))).toBe('interior')
    expect(classifyPart(mesh('ext_plastic_matte', 'EXT_PLASTIC_MATTE'))).toBe('trim')
    expect(classifyPart(mesh('ext_vinyl', 'EXT_VINYL'))).toBe('trim')
  })

  it('does not treat paint, point or joint as interior', () => {
    expect(classifyPart(mesh('paint', 'shell'))).toBe('exterior')
    expect(classifyPart(mesh('black', 'joint_cover'))).not.toBe('interior')
  })

  it('classifies plates, glass, alloys and tyres apart from paint', () => {
    expect(classifyPart(mesh('EXT_PLATE_plastic', 'plate_loda001', 'Plate_D.dds'))).toBe('plate')
    expect(classifyPart(mesh('EXT_PLATE_plastic.002', 'numplate1_002'))).toBe('plate')
    expect(classifyPart(mesh('windows', 'windows'))).toBe('glass')
    expect(classifyPart(mesh('EXT_Rim', 'WHEEL_RF'))).toBe('alloys')
    expect(classifyPart(mesh('tyre.001', 'TYRE_RF'))).toBe('tyre')
  })

  it('keeps rear glass off Exterior and puts window frames on Trim', () => {
    expect(classifyPart(mesh('windows', 'EXT_GLASS_CENTER', 'glass.png'))).toBe('glass')
    expect(classifyPart(mesh('ext_detail_glass_red', 'ren_clio197_07_lod0_glassRTL_detail_glass_red', 'alpha_lights_lod01.png'))).toBe('skip')
    expect(classifyPart(mesh('defrost_lines', 'EXT_DEFROST_LINES', 'defrost.png'))).toBe('skip')
    expect(classifyPart(mesh('black_glass', 'EXT_WINDOW_BLACK_GLASS', 'glass.png'))).toBe('trim')
    expect(classifyPart(mesh('body_frame', 'EXT_BODY_FRAME', 'pure_black.dds'))).toBe('trim')
  })

  it('does not paint dials, steering wheel or knobs with Interior', () => {
    expect(classifyPart(mesh('int_seat_cloth3', 'INT_SEAT_CLOTH3'))).toBe('interior')
    expect(classifyPart(mesh('int_top_dash', 'INT_DASH'))).toBe('interior')
    expect(classifyPart(mesh('int_top_dash', 'INT_DASH', 'INT_PLASTIC_LIGHT.dds'))).toBe('interior')
    expect(classifyPart(mesh('int_plastic1', 'INT_PLASTIC1', 'INT_PLASTIC1.dds'))).toBe('interior')
    expect(classifyPart(mesh('int_gauge', 'INT_GAUGE'))).toBe('skip')
    expect(classifyPart(mesh('int_dial_badge', 'INT_DASH_LIGHT'))).toBe('skip')
    expect(classifyPart(mesh('int_needle', 'INT_RPM_NEEDLE_LIGHT'))).toBe('skip')
    expect(classifyPart(mesh('sw_leather', 'sw_leather'))).toBe('skip')
    expect(classifyPart(mesh('metal_1', 'sw_metal_1'))).toBe('skip')
  })

  it('gives calipers their own colour and keeps unmatched parts off Exterior', () => {
    expect(classifyPart(mesh('caliper', 'CALIPER_RF'))).toBe('calipers')
    expect(classifyPart(mesh('pinza_freni', 'pinza'))).toBe('calipers')
    expect(classifyPart(mesh('EXT_Rim', 'WHEEL_RF'))).toBe('alloys')
    expect(classifyPart(mesh('EXT_Akrapovic_Chrome', 'geo_exhaust_sub2_leftside'))).toBe('skip')
    expect(classifyPart(mesh('EXT_Akrapovic_Exhaust', 'geo_exhaust_sub1_leftside'))).toBe('skip')
    expect(classifyPart(mesh('ext_chrome', 'EXT_CHROME'))).toBe('trim')
    expect(classifyPart(mesh('black', 'joint_cover'))).toBe('skip')
    expect(classifyPart(mesh('chassis', 'CHASSIS'))).toBe('chassis')
  })

  it('ignores parent names and plate-holder screws', () => {
    const screw = mesh('screw_015_metal', 'plateeu_a_SUB1')
    screw.parent = { name: 'plateeu_a', parent: { name: 'FRONT_BUMPER' } }
    expect(classifyPart(screw)).toBe('skip')
    expect(classifyPart(mesh('blackglass', 'EXT_BLACKGLASS'))).toBe('trim')
    expect(classifyPart(mesh('gls_windsheild', 'gls_windsheild'))).toBe('glass')
    expect(classifyPart(mesh('INT_Gomma', 'INT_Gomma'))).toBe('interior')
  })

  it('classifies common Kunos and mod paint, rim, caliper and glass names', () => {
    expect(classifyPart(mesh('body', 'GEO_Body', 'body.dds'))).toBe('exterior')
    expect(classifyPart(mesh('MAT_CARPAINT', 'GEO_Cockpit_SUB22', 'CARPAINT.dds', 'ksPerPixelMultiMap_damage_dirt'))).toBe('exterior')
    expect(classifyPart(mesh('CAR_chassis', 'CAR_chassis', 'CAR_chassis.dds', 'ksPerPixelMultiMap_damage_dirt'))).toBe('exterior')
    expect(classifyPart(mesh('CAR_Livrea', 'body', 'SkinBase_DEFAULT.dds', 'ksPerPixelMultiMap_damage_dirt'))).toBe('exterior')
    expect(classifyPart(mesh('Material #50544', 'Object002', 'AO_BODY.dds'))).toBe('exterior')
    expect(classifyPart(mesh('CAR_Cerchione', 'WHEEL_RF', 'Rim500.DDS'))).toBe('alloys')
    expect(classifyPart(mesh('pinze', 'caliper_lf', 'caliper.dds'))).toBe('calipers')
    expect(classifyPart(mesh('CAR_Vetro', 'windows', 'Glass.dds'))).toBe('glass')
    expect(classifyPart(mesh('wccarbody', 'Object001', '205Maxi.dds'))).toBe('exterior')
    expect(classifyPart(mesh('skin', 'kart_skin', 'skin_ao.dds'))).toBe('exterior')
    expect(classifyPart(mesh('quattro_rims', 'RIM_RF', 'Exterior_rim_diff.dds', 'ksCarPaintSimple'))).toBe('alloys')
    expect(classifyPart(mesh('Proto_PaintedMetal', 'chassis', 'chassis_color.dds'))).toBe('chassis')
    expect(classifyPart(mesh('Proto_Fiberglass', 'sidepod', 'color_yellow.dds'))).toBe('exterior')
    expect(classifyPart(mesh('st_wheel_metal_material', 'STEER', 'metal.png'))).not.toBe('alloys')
    expect(classifyPart(mesh('chassis', 'CHASSIS'))).toBe('chassis')
  })
})

describe('plate DDS encode', () => {
  it('round-trips a 1024x256 plate through uncompressed DDS', () => {
    const w = 8, h = 4
    const rgba = new Uint8Array(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 20
      rgba[i * 4 + 1] = 40
      rgba[i * 4 + 2] = 200
      rgba[i * 4 + 3] = 255
    }
    const dds = encodeDDS(rgba, w, h)
    expect(dds[0]).toBe(0x44)
    expect(new DataView(dds.buffer, dds.byteOffset, dds.byteLength).getUint32(28, true)).toBe(1)
    const decoded = decodeDDS(dds, 64, 1024)
    expect(decoded.width).toBe(w)
    expect(decoded.height).toBe(h)
    expect([...decoded.pixels.slice(0, 4)]).toEqual([20, 40, 200, 255])
  })
})
