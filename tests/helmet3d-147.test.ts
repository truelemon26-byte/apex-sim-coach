// v1.4.7: interactive 3D helmet viewer. Asset manifest, camera presets, fallback logic, reduced motion, CSP, disposal.
import { existsSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { CAMERA_PRESETS, HELMET_LIVERIES, HELMET_MODELS, HELMET_VIEWS, ORBIT_LIMITS, TWEEN_MS, clamp, clampOrbit, easeInOut, exposureFor, fromOrbit, lerpOrbit, modelFor, motionFor, presetOrbit, presetPosition, toOrbit, viewerMode } from '../src/shared/career'

const root = join(__dirname, '..')
const glbDir = join(root, 'src', 'renderer', 'src', 'assets', 'helmets3d')

describe('3D helmet asset manifest', () => {
  it('has exactly one GLB per livery, named after its key', () => {
    expect(HELMET_MODELS).toHaveLength(12) // v1.5.12: + the Apex starter helmet
    expect(HELMET_MODELS.map((m) => m.id)).toEqual(HELMET_LIVERIES.map((h) => h.id))
    for (const h of HELMET_LIVERIES) expect(modelFor(h.id)?.file).toBe(`helmet_${h.key}.glb`)
    expect(modelFor('nope')).toBeUndefined()
  })
  it('every GLB exists, is valid glTF 2.0, meshopt-compressed with webp textures and stays small', () => {
    let total = 0
    for (const m of HELMET_MODELS) {
      const p = join(glbDir, m.file)
      expect(existsSync(p), m.file).toBe(true)
      const buf = readFileSync(p)
      if (m.id !== 'hl-apex') total += buf.length
      expect(buf.length).toBeGreaterThan(200_000)
      if (m.id !== 'hl-apex') expect(buf.length).toBeLessThan(4_000_000)
      expect(buf.toString('ascii', 0, 4)).toBe('glTF')
      expect(buf.readUInt32LE(4)).toBe(2)
      expect(buf.readUInt32LE(8)).toBe(buf.length) // declared length matches the file
      const jsonLen = buf.readUInt32LE(12)
      const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) as { extensionsUsed?: string[]; nodes: { name?: string }[]; materials: unknown[]; images: { mimeType?: string }[] }
      if (m.id === 'hl-apex') {
        expect(json.extensionsUsed ?? []).not.toContain('KHR_draco_mesh_compression')
        expect(json.images.every((i) => i.mimeType === 'image/png')).toBe(true)
        continue
      }
      expect(json.extensionsUsed).toContain('EXT_meshopt_compression')
      const names = json.nodes.map((n) => n.name)
      if (HELMET_LIVERIES.find((h) => h.id === m.id)?.credit) {
        // v1.4.9 Liam's Meshy helmet: one fused mesh (shell + visor in one), one PBR material, 3 webp maps
        expect(names).toContain('Helmet_meshy'); expect(json.materials.length).toBe(1); expect(json.images.length).toBe(3)
      } else {
        for (const part of ['Helmet_main', 'Helmet_glass', 'Helmet_Component', 'Helmet_inside']) expect(names, `${m.file} ${part}`).toContain(part) // shell, visor, chrome parts, interior
        expect(json.materials.length).toBe(4)
        expect(json.images.length).toBeGreaterThanOrEqual(10)
      }
      expect(json.images.every((i) => i.mimeType === 'image/webp')).toBe(true)
    }
    expect(total).toBeLessThan(20 * 1024 * 1024) // 7 originals ~14 MB + five Meshy helmets under 1 MB each
  })
  it('the stills stay as the fallback and for the cards (18 renders)', () => {
    for (const h of HELMET_LIVERIES) for (const v of HELMET_VIEWS) expect(existsSync(join(root, 'src', 'renderer', 'src', 'assets', 'helmets', `${h.key}_${v}.webp`))).toBe(true)
  })
})

describe('camera presets and orbit maths', () => {
  it('presets match the Blender stills: hero is front-left of the helmet, rear is behind, all at the same distance family', () => {
    const [hx, hy, hz] = presetPosition('hero'), [sx, , sz] = presetPosition('side'), [rx, ry, rz] = presetPosition('rear')
    expect(hz).toBeLessThan(0); expect(hx).toBeLessThan(0) // helmet faces -Z (glTF); camera in front and to its right-hand side as in the render
    expect(hy).toBeGreaterThan(0)
    expect(Math.abs(sx)).toBeGreaterThan(Math.abs(sz) * 10) // side = along the X axis
    expect(rz).toBeGreaterThan(0); expect(ry).toBeGreaterThan(0) // rear = behind (+Z)
    for (const v of HELMET_VIEWS) { const [x, y, z] = presetPosition(v); expect(Math.hypot(x, y, z)).toBeCloseTo(CAMERA_PRESETS[v].distance, 6); expect(rx).toBeDefined() }
  })
  it('presets sit inside the zoom limits and the polar clamp', () => {
    for (const v of HELMET_VIEWS) { const o = presetOrbit(v); expect(o.radius).toBeGreaterThanOrEqual(ORBIT_LIMITS.minDistance); expect(o.radius).toBeLessThanOrEqual(ORBIT_LIMITS.maxDistance); expect(o.phi).toBeGreaterThan(ORBIT_LIMITS.minPolar); expect(o.phi).toBeLessThan(ORBIT_LIMITS.maxPolar) }
  })
  it('orbit <-> position round-trips and clamps', () => {
    for (const v of HELMET_VIEWS) { const p = presetPosition(v); const q = fromOrbit(toOrbit(p)); p.forEach((c, i) => expect(q[i]).toBeCloseTo(c, 6)) }
    expect(clampOrbit({ theta: 1, phi: 0, radius: 1 })).toEqual({ theta: 1, phi: ORBIT_LIMITS.minPolar, radius: ORBIT_LIMITS.minDistance })
    expect(clampOrbit({ theta: 1, phi: 3, radius: 99 }).radius).toBe(ORBIT_LIMITS.maxDistance)
    expect(clampOrbit({ theta: 1, phi: 3, radius: 99 }).phi).toBe(ORBIT_LIMITS.maxPolar)
    expect(clamp(5, 0, 1)).toBe(1)
  })
  it('tweens take the short way round and end exactly on the preset', () => {
    const a = { theta: Math.PI - 0.1, phi: 1.2, radius: 11 }, b = { theta: -Math.PI + 0.1, phi: 1.3, radius: 10 }
    const mid = lerpOrbit(a, b, 0.5)
    expect(Math.abs(Math.abs(mid.theta) - Math.PI)).toBeLessThan(0.11) // through ±π, not the long way via 0
    expect(lerpOrbit(a, b, 1)).toEqual({ theta: a.theta + 0.2, phi: 1.3, radius: 10 })
    expect(lerpOrbit(a, b, 0)).toEqual(a)
    expect(easeInOut(0)).toBe(0); expect(easeInOut(1)).toBe(1); expect(easeInOut(0.5)).toBeCloseTo(0.5)
    expect(TWEEN_MS).toBeGreaterThan(200)
  })
})

describe('viewer fallback, locked lighting and reduced motion', () => {
  it('shows the still unless WebGL works, the model exists and loading succeeded', () => {
    expect(viewerMode({ webgl: false, modelKnown: true, failed: false, ready: true })).toBe('still')
    expect(viewerMode({ webgl: true, modelKnown: false, failed: false, ready: true })).toBe('still')
    expect(viewerMode({ webgl: true, modelKnown: true, failed: true, ready: true })).toBe('still')
    expect(viewerMode({ webgl: true, modelKnown: true, failed: false, ready: false })).toBe('loading')
    expect(viewerMode({ webgl: true, modelKnown: true, failed: false, ready: true })).toBe('3d')
  })
  it('locked helmets are only slightly dimmed, never muddy', () => {
    expect(exposureFor(false)).toBe(1)
    expect(exposureFor(true)).toBeLessThan(1); expect(exposureFor(true)).toBeGreaterThanOrEqual(0.75)
  })
  it('reduced motion: no auto-rotate, no animated camera, no fade', () => {
    expect(motionFor(true)).toEqual({ autoRotate: false, tweenMs: 0, fadeMs: 0 })
    expect(motionFor(false).autoRotate).toBe(true); expect(motionFor(false).tweenMs).toBeGreaterThan(0)
  })
})

describe('viewer source, CSP and cleanup', () => {
  const viewer = readFileSync(join(root, 'src', 'renderer', 'src', 'components', 'career', 'HelmetViewer.tsx'), 'utf8')
  const html = readFileSync(join(root, 'src', 'renderer', 'index.html'), 'utf8')
  it('disposes GPU resources and listeners', () => {
    for (const s of ['geometry.dispose()', 'mat.dispose()', 'envRT.dispose()', 'renderer.dispose()', 'forceContextLoss()', 'controls.dispose()', 'cancelAnimationFrame', 'ro.disconnect()']) expect(viewer).toContain(s)
    expect(viewer).toContain('Texture).dispose()')
  })
  it('lazy-loads three.js, supports reduced motion and double-click reset, loads nothing remote', () => {
    expect(viewer).toMatch(/import\('three'\)/)
    expect(viewer).toContain('useReducedMotion'); expect(viewer).toContain('dblclick')
    expect(viewer).not.toMatch(/https?:\/\//)
  })
  it('CSP: only what the viewer needs, nothing remote added', () => {
    const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)![1]!
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(csp.replace("'wasm-unsafe-eval'", '')).not.toContain('unsafe-eval')
    expect(csp).toContain("worker-src 'self' blob:")
    expect(csp).toMatch(/img-src [^;]*blob:/); expect(csp).toMatch(/connect-src [^;]*blob:/)
    const remote = csp.match(/https?:\/\/[^\s;]+/g) ?? []
    expect(remote.sort()).toEqual(['https://i.ytimg.com', 'https://www.youtube-nocookie.com', 'https://www.youtube.com']) // unchanged since 1.4.6
    expect(csp).not.toMatch(/script-src[^;]*(https?:|\*)/)
  })
})
