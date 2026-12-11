// v1.5 Trophy Room: a lit trophy cabinet in three.js (no remote assets). Earned trophies stand on glass shelves under
// their own light pools and turn slowly; unearned ones are dark silhouettes. Click (or Enter on the list) to inspect.
// Reduced motion: no turntables, no camera drift, no fades. If WebGL or a model fails, the parent keeps the 2D shelf.
import { useEffect, useRef, useState } from 'react'
import { trophyGlbUrl, trophyStillUrl } from './trophies'
import { disposeObject, loadTrophyModel, silhouetteMaterial } from './trophyLoad'
import { CABINET_GPU_BUDGET, fmtCount, planFullDetail } from '@shared/career/trophyInstall'

type THREE = typeof import('three')
/** `full`: the installed full-detail model (<userData>\\trophies) for this trophy, when there is one. */
export interface CabinetItem { id: string; file: string | null; still: string; earned: boolean; label: string; row: number; scale?: number; accent?: string; full?: { url: string; gpuBytes: number } }
/** Cabinet loading summary for the note under the cabinet: earned trophies with a model, how many are at full detail, how many keep the lower-detail copy. */
export interface CabinetDetail { earnedModels: number; full: number; lower: number; loading: boolean }

export function webglOk(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

interface Loaded { T: THREE; GLTFLoader: typeof import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader; MeshoptDecoder: typeof import('three/examples/jsm/libs/meshopt_decoder.module.js').MeshoptDecoder; OrbitControls: typeof import('three/examples/jsm/controls/OrbitControls.js').OrbitControls }
let libs: Promise<Loaded> | null = null
export function loadThree(): Promise<Loaded> {
  libs ??= Promise.all([import('three'), import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js'), import('three/examples/jsm/controls/OrbitControls.js')])
    .then(([T, g, m, o]) => ({ T: T as THREE, GLTFLoader: g.GLTFLoader, MeshoptDecoder: m.MeshoptDecoder, OrbitControls: o.OrbitControls }))
  return libs
}

/** Broadcast-studio reflections: dark room, cool key panels, warm accent strip. */
export function roomEnvironment(T: THREE) {
  const room = new T.Scene()
  room.add(new T.Mesh(new T.BoxGeometry(50, 30, 50), new T.MeshBasicMaterial({ color: 0x0c0f16, side: T.BackSide })))
  const panel = (w: number, h: number, pos: [number, number, number], color: number, k: number) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide, toneMapped: false }))
    m.position.set(...pos); m.lookAt(0, 0, 0); room.add(m)
  }
  panel(16, 6, [-10, 12, 12], 0xf4f7ff, 14); panel(12, 8, [12, 6, 10], 0xeef3ff, 8); panel(20, 2, [0, 14, -10], 0xffffff, 9)
  panel(2, 12, [-12, 4, -12], 0xff3b5c, 4); panel(2, 12, [12, 4, -12], 0x22d3ee, 4)
  return room
}

/** Normalise a trophy (1 m tall in its GLB) into a slot: fit height `h` and footprint `w`, base on y=0. */
export function fitTrophy(T: THREE, obj: import('three').Object3D, h: number, w: number) {
  const box = new T.Box3().setFromObject(obj); const size = box.getSize(new T.Vector3())
  const k = Math.min(h / Math.max(size.y, 1e-3), w / Math.max(size.x, size.z, 1e-3))
  obj.scale.setScalar(k)
  const b2 = new T.Box3().setFromObject(obj); const c = b2.getCenter(new T.Vector3())
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y
}

const SILHOUETTE = silhouetteMaterial

export function TrophyCabinet3D({ items, reduce, onPick, onReady, onFail, onDetail, paused = false, height = 460, label }: { items: CabinetItem[]; reduce: boolean; onPick: (id: string) => void; onReady?: () => void; onFail?: (e: unknown) => void; onDetail?: (d: CabinetDetail) => void; /** the inspector is open on top: stop drawing the cabinet behind it */ paused?: boolean; height?: number; label: string }) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef({ reduce, onPick, onDetail, paused }); latest.current = { reduce, onPick, onDetail, paused }
  const [hover, setHover] = useState<string | null>(null)
  const key = items.map((i) => `${i.id}:${i.earned ? 1 : 0}${i.full ? 'F' : ''}`).join('|')
  useEffect(() => {
    if (!host.current) return
    let dead = false; let dispose = () => {}
    ;(async () => {
      try {
        const L = await loadThree(); if (dead) return
        dispose = await buildCabinet(L, host.current!, items, () => latest.current, setHover, (d) => latest.current.onDetail?.(d))
        if (dead) dispose(); else onReady?.()
      } catch (e) { if (!dead) onFail?.(e) }
    })()
    return () => { dead = true; dispose() }
  }, [key])
  const h = items.find((i) => i.id === hover)
  return (
    <div style={{ position: 'relative', height }} data-testid="trophy-cabinet-3d">
      <div ref={host} role="img" aria-label={label} style={{ position: 'absolute', inset: 0, cursor: hover ? 'pointer' : 'grab' }} />
      {h && <div className="chip" style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', background: 'rgba(6,8,12,0.8)', pointerEvents: 'none' }}>{h.label}{h.earned ? '' : ' · not yet earned'} · click to inspect</div>}
    </div>
  )
}

async function buildCabinet(L: Loaded, el: HTMLDivElement, items: CabinetItem[], get: () => { reduce: boolean; onPick: (id: string) => void; paused: boolean }, setHover: (id: string | null) => void, onDetail: (d: CabinetDetail) => void) {
  const { T } = L
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.setClearColor(0x000000, 0) // Khronos PBR Neutral keeps the painted colours of the original maps
  const canvas = renderer.domElement; canvas.style.cssText = 'width:100%;height:100%;display:block'; el.appendChild(canvas)
  const scene = new T.Scene()
  const pmrem = new T.PMREMGenerator(renderer); const envRT = pmrem.fromScene(roomEnvironment(T), 0.03); scene.environment = envRT.texture; pmrem.dispose()
  scene.add(new T.AmbientLight(0x9fb2d0, 0.25))
  const key = new T.DirectionalLight(0xffffff, 1.4); key.position.set(-3, 6, 6); scene.add(key)
  const rim = new T.DirectionalLight(0x9fdcff, 0.9); rim.position.set(4, 3, -5); scene.add(rim)

  // layout: one glass shelf per row, slots spread evenly
  const rows = [...new Set(items.map((i) => i.row))].sort((a, b) => a - b)
  const perRow = Math.max(...rows.map((r) => items.filter((i) => i.row === r).length), 1)
  const SLOT = 0.78, ROWH = 0.95
  const H = rows.length * ROWH + 0.25, W = Math.max(perRow * SLOT + 0.5, H * 1.9) // broadcast-wide cabinet even with few trophies
  const group = new T.Group(); scene.add(group)
  const glass = new T.MeshPhysicalMaterial({ color: 0xbfd6ff, roughness: 0.05, metalness: 0, transmission: 0.6, transparent: true, opacity: 0.35, thickness: 0.02 })
  const strip = new T.MeshBasicMaterial({ color: new T.Color(0x9fdcff).multiplyScalar(2.2), toneMapped: false })
  const back = new T.Mesh(new T.PlaneGeometry(W + 0.6, H + 0.6), new T.MeshStandardMaterial({ color: 0x10141d, roughness: 0.85, metalness: 0.1 }))
  back.position.set(0, H / 2 - 0.1, -0.55); group.add(back)
  const frameMat = new T.MeshStandardMaterial({ color: 0x1b1f29, roughness: 0.35, metalness: 0.8 })
  for (const x of [-W / 2 - 0.05, W / 2 + 0.05]) { const p = new T.Mesh(new T.BoxGeometry(0.06, H + 0.4, 1.0), frameMat); p.position.set(x, H / 2 - 0.1, -0.05); group.add(p) }
  const pool = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const r = g.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, 'rgba(255,240,215,0.9)'); r.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t })()
  const disposables: { dispose: () => void }[] = [glass, strip, frameMat, pool, back.geometry, back.material as import('three').Material]

  const pickables: { obj: import('three').Object3D; id: string; base: number }[] = []
  const spinners: import('three').Object3D[] = []
  const loader = new L.GLTFLoader(); loader.setMeshoptDecoder(L.MeshoptDecoder)
  const slotsReady: Promise<void>[] = []
  const slots = new Map<string, { holder: import('three').Group; hgt: number; wid: number; placeholder?: import('three').Object3D }>()
  rows.forEach((r, ri) => {
    const inRow = items.filter((i) => i.row === r)
    const y = H - (ri + 1) * ROWH + 0.1
    const shelf = new T.Mesh(new T.BoxGeometry(W, 0.03, 0.95), glass); shelf.position.set(0, y - 0.015, -0.05); group.add(shelf); disposables.push(shelf.geometry)
    const led = new T.Mesh(new T.BoxGeometry(W, 0.012, 0.012), strip); led.position.set(0, y + ROWH - 0.12, 0.38); group.add(led); disposables.push(led.geometry)
    inRow.forEach((it, i) => {
      const gap = Math.min((W - 0.5) / Math.max(1, inRow.length), SLOT * 1.6)
      const x = (i - (inRow.length - 1) / 2) * gap
      const slot = new T.Group(); slot.position.set(x, y, 0); group.add(slot)
      if (it.earned) { const p = new T.Mesh(new T.PlaneGeometry(0.75, 0.75), new T.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.55 })); p.rotation.x = -Math.PI / 2; p.position.y = 0.002; slot.add(p); disposables.push(p.geometry, p.material as import('three').Material) }
      const hgt = 0.7 * (it.scale ?? 1), wid = 0.62
      const holder = new T.Group(); slot.add(holder); holder.userData.id = it.id
      pickables.push({ obj: holder, id: it.id, base: 1 }); if (it.earned) spinners.push(holder)
      const slotInfo: { holder: import('three').Group; hgt: number; wid: number; placeholder?: import('three').Object3D } = { holder, hgt, wid }; slots.set(it.id, slotInfo)
      const url = trophyGlbUrl(it.file)
      if (url) {
        slotsReady.push(loader.loadAsync(url).then((g) => {
          const m = g.scene
          m.traverse((o) => { const mesh = o as import('three').Mesh; if (!mesh.isMesh) return; if (!it.earned) { const old = mesh.material as import('three').Material; mesh.material = SILHOUETTE(T); old.dispose() } else { const mat = mesh.material as import('three').MeshStandardMaterial; if ('envMapIntensity' in mat) mat.envMapIntensity = 1.6 } })
          fitTrophy(T, m, hgt, wid); holder.add(m); slotInfo.placeholder = m
        }).catch(() => {}))
      } else {
        // no Meshy model yet: the replica image on a little easel
        const tex = new T.TextureLoader().load(trophyStillUrl(it.still) ?? ''); tex.colorSpace = T.SRGBColorSpace
        const card = new T.Mesh(new T.PlaneGeometry(0.42, 0.56), new T.MeshBasicMaterial({ map: tex, color: it.earned ? 0xffffff : 0x111111, toneMapped: false }))
        card.position.y = 0.3; card.rotation.x = -0.08; holder.add(card); disposables.push(card.geometry, card.material as import('three').Material, tex)
      }
    })
  })

  const camera = new T.PerspectiveCamera(30, 16 / 9, 0.1, 100)
  const controls = new L.OrbitControls(camera, canvas)
  controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08
  controls.minAzimuthAngle = -0.6; controls.maxAzimuthAngle = 0.6; controls.minPolarAngle = Math.PI * 0.32; controls.maxPolarAngle = Math.PI * 0.56
  controls.target.set(0, H / 2 - 0.1, 0)
  const fit = () => {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight); renderer.setSize(w, h, false); camera.aspect = w / h
    const vf = (camera.fov * Math.PI) / 180; const dist = Math.max((H + 0.5) / 2 / Math.tan(vf / 2), (W + 0.6) / 2 / (Math.tan(vf / 2) * camera.aspect)) * 1.04
    camera.position.set(0, H / 2 + 0.15, dist); controls.minDistance = dist * 0.55; controls.maxDistance = dist * 1.3; camera.updateProjectionMatrix(); controls.update()
  }
  const ro = new ResizeObserver(fit); ro.observe(el); fit()

  const ray = new T.Raycaster(); const ndc = new T.Vector2()
  let hovered: string | null = null
  const pick = (ev: PointerEvent): string | null => {
    const r = canvas.getBoundingClientRect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(pickables.map((p) => p.obj), true)[0]
    let o: import('three').Object3D | null = hit?.object ?? null
    while (o && !o.userData.id) o = o.parent
    return (o?.userData.id as string) ?? null
  }
  let down: { x: number; y: number } | null = null
  const onMove = (ev: PointerEvent) => { const id = pick(ev); if (id !== hovered) { hovered = id; setHover(id) } }
  const onDown = (ev: PointerEvent) => { down = { x: ev.clientX, y: ev.clientY } }
  const onUp = (ev: PointerEvent) => { if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 5) { const id = pick(ev); if (id) get().onPick(id) } down = null }
  canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointerup', onUp)

  let raf = 0, disposed = false; const t0 = performance.now()
  const loop = (now: number) => {
    if (disposed) return
    raf = requestAnimationFrame(loop)
    if (document.hidden || get().paused) return
    const t = (now - t0) / 1000; const reduce = get().reduce
    if (!reduce) for (const s of spinners) s.rotation.y = t * 0.35 + s.position.x
    for (const p of pickables) { const target = p.id === hovered ? 1.07 : 1; const s = reduce ? target : p.obj.scale.x + (target - p.obj.scale.x) * 0.2; p.obj.scale.setScalar(s) }
    if (!reduce && !down) { group.rotation.y = Math.sin(t * 0.18) * 0.035 }
    controls.update(); renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(loop)
  await Promise.all(slotsReady)

  // Full-detail upgrade, one model at a time (earned first). The bundled lower-detail copy stands in until each one is ready, so the
  // cabinet is never empty and the window never waits on a 70 MB file. Unearned trophies are flat dark silhouettes, so the lower-detail
  // copy is visually identical there; the inspector always opens the full-detail model.
  const earnedModels = items.filter((i) => i.earned && i.file && trophyGlbUrl(i.file))
  const wanted = earnedModels.filter((i) => i.full)
  const plan = planFullDetail(wanted.map((i) => ({ file: i.id, gpuBytes: i.full!.gpuBytes })), CABINET_GPU_BUDGET)
  const upgrades = wanted.filter((i) => plan.full.includes(i.id))
  let doneFull = 0
  const report = (loading: boolean) => onDetail({ earnedModels: earnedModels.length, full: doneFull, lower: earnedModels.length - doneFull, loading })
  report(upgrades.length > 0)
  const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
  void (async () => {
    for (const it of upgrades) {
      if (disposed) return
      try {
        const m = await loadTrophyModel(L, renderer, it.full!.url, { full: true, envMapIntensity: 1.6, isDead: () => disposed })
        if (disposed) { disposeObject(m); return }
        const sl = slots.get(it.id)!
        fitTrophy(T, m, sl.hgt, sl.wid)
        const bb = new T.Box3().setFromObject(m); const sz = bb.getSize(new T.Vector3()); const c = bb.getCenter(new T.Vector3())
        // picking uses this invisible box (ray-testing a million triangles per mouse move would stall the UI)
        const proxy = new T.Mesh(new T.BoxGeometry(sz.x, sz.y, sz.z), new T.MeshBasicMaterial({ visible: false })); proxy.position.copy(c)
        sl.holder.add(m, proxy)
        if (sl.placeholder) { sl.holder.remove(sl.placeholder); disposeObject(sl.placeholder); sl.placeholder = undefined }
        doneFull++
      } catch { /* keeps the lower-detail copy */ }
      report(doneFull < upgrades.length)
      await nextFrame()
    }
    if (!disposed) onDetail({ earnedModels: earnedModels.length, full: doneFull, lower: earnedModels.length - doneFull, loading: false })
  })()

  return () => {
    disposed = true; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose()
    canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointerup', onUp)
    scene.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) { m.geometry.dispose(); const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mat of mats) { for (const v of Object.values(mat)) if (v && (v as import('three').Texture).isTexture) (v as import('three').Texture).dispose(); mat.dispose() } } })
    for (const d of disposables) d.dispose()
    envRT.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove()
  }
}

export interface TurntableFull { url: string; triangles: number; maxMap: number }
type Detail = 'loading' | 'full' | 'lower' | 'failed'

/** Inspector: one trophy on a turntable (drag to turn it, scroll to zoom). Reduced motion = no turntable. Opens the installed
 *  full-detail model (the bundled lower-detail copy shows first, then is swapped); without it, says so. */
export function TrophyTurntable({ file, full, earned, reduce, label, onFail }: { file: string; full?: TurntableFull | null; earned: boolean; reduce: boolean; label: string; onFail?: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const red = useRef(reduce); red.current = reduce
  const [detail, setDetail] = useState<Detail>(full ? 'loading' : 'lower')
  useEffect(() => {
    if (!host.current) return
    let dead = false; let dispose = () => {}
    setDetail(full ? 'loading' : 'lower')
    ;(async () => {
      try {
        const L = await loadThree(); if (dead) return
        const { T } = L; const el = host.current!
        const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.setClearColor(0, 0)
        const canvas = renderer.domElement; canvas.style.cssText = 'width:100%;height:100%;display:block'; el.appendChild(canvas)
        const scene = new T.Scene(); const pm = new T.PMREMGenerator(renderer); const env = pm.fromScene(roomEnvironment(T), 0.03); scene.environment = env.texture; pm.dispose()
        const dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(-2, 4, 3); scene.add(dl)
        const rim = new T.DirectionalLight(0x9fdcff, 0.8); rim.position.set(3, 2, -4); scene.add(rim)
        scene.add(new T.HemisphereLight(0xdfe8ff, 0x1a1410, 0.35))
        const cam = new T.PerspectiveCamera(28, 1, 0.05, 50)
        const ctl = new L.OrbitControls(cam, canvas); ctl.enablePan = false; ctl.enableDamping = true; ctl.autoRotate = !red.current; ctl.autoRotateSpeed = 2.2
        ctl.minPolarAngle = Math.PI * 0.2; ctl.maxPolarAngle = Math.PI * 0.6; ctl.target.set(0, 0.5, 0); ctl.minDistance = 1.0; ctl.maxDistance = 4.5
        cam.position.set(0, 0.85, 2.9); ctl.update()
        const holder = new T.Group(); scene.add(holder)
        let low: import('three').Object3D | null = await loadTrophyModel(L, renderer, trophyGlbUrl(file)!, { full: false, silhouette: !earned, envMapIntensity: 1.3 })
        if (dead) { disposeObject(low); renderer.dispose(); canvas.remove(); return }
        fitTrophy(T, low, 1, 0.9); holder.add(low)
        const fit = () => { const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
        const ro = new ResizeObserver(fit); ro.observe(el); fit()
        let raf = 0
        const loop = () => { raf = requestAnimationFrame(loop); ctl.autoRotate = !red.current; ctl.update(); renderer.render(scene, cam) }
        loop()
        dispose = () => { cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose(); disposeObject(scene); env.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove() }
        if (full) {
          try {
            const m = await loadTrophyModel(L, renderer, full.url, { full: true, silhouette: !earned, envMapIntensity: 1.3, isDead: () => dead })
            if (dead) { disposeObject(m); return }
            fitTrophy(T, m, 1, 0.9); holder.add(m)
            if (low) { holder.remove(low); disposeObject(low); low = null }
            setDetail('full')
          } catch { if (!dead) setDetail('failed') }
        }
      } catch { if (!dead) onFail?.() }
    })()
    return () => { dead = true; dispose() }
  }, [file, earned, full?.url])
  const chip = detail === 'full' && full ? `Full detail · ${fmtCount(full.triangles)} triangles · ${full.maxMap}² maps`
    : detail === 'loading' ? 'Loading full detail…'
    : detail === 'failed' ? 'Lower-detail copy · the full-detail file could not be read (Settings → Career · Trophies → Verify)'
    : 'Lower-detail copy · install the full-detail models in Settings → Career · Trophies'
  return (
    <>
      <div ref={host} role="img" aria-label={label} data-testid="trophy-turntable" style={{ width: '100%', height: '100%', cursor: 'grab' }} />
      <div className={`chip ${detail === 'full' ? 'green' : detail === 'loading' ? '' : 'amber'}`} data-testid="trophy-detail-chip" data-detail={detail} style={{ position: 'absolute', right: 10, top: 10, fontSize: 10.5, maxWidth: '70%' }}>{chip}</div>
    </>
  )
}
