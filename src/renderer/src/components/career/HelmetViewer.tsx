/// <reference types="vite/client" />
// v1.4.7 interactive 3D helmet (three.js, no remote assets). Shows the still render until the bundled GLB has loaded; if WebGL or
// the model fails it stays on the still. Orbit with damping, clamped zoom, double-click reset, idle auto-rotate (stops on
// interaction), preset snaps from the view buttons, reduced motion = no auto-rotate and no animated camera.
import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { CAMERA_FOV, ORBIT_LIMITS, WEBGL_FALLBACK_NOTE, exposureFor, fromOrbit, helmetById, lerpOrbit, modelFor, motionFor, presetOrbit, viewerMode, type HelmetView, type Orbit } from '@shared/career'
import { HelmetImage } from './helmet'
import { useApp } from '../../lib/store'

const glbs = import.meta.glob('../../assets/helmets3d/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const glbUrl = (file: string) => glbs[`../../assets/helmets3d/${file}`]

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch { return false }
}

type THREE = typeof import('three')
interface Rig { startIdle: () => void; dispose: () => void; setModel: (id: string, locked: boolean) => Promise<void>; goTo: (v: HelmetView | null, instant?: boolean) => void; reset: () => void; setLocked: (l: boolean) => void }

export function HelmetViewer({ id, view, locked, onViewChange, onOrbit }: { id: string; view: HelmetView | null; locked: boolean; onViewChange?: (v: HelmetView) => void; onOrbit?: () => void }) {
  // OS "show animations" setting OR the app's own Reduce motion setting
  const appReduce = useApp((s) => s.settings?.reducedMotion ?? false)
  const reduce = !!useReducedMotion() || appReduce
  const host = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig | null>(null)
  const [webgl] = useState(() => webglAvailable())
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [touched, setTouched] = useState(false)
  const latest = useRef({ id, view, locked, reduce, onViewChange, onOrbit })
  latest.current = { id, view, locked, reduce, onViewChange, onOrbit }
  const mode = viewerMode({ webgl, modelKnown: !!modelFor(id) && !!glbUrl(modelFor(id)?.file ?? ''), failed, ready })
  const def = helmetById(id)

  // create the rig once per mount (renderer, controls, environment); disposed when the viewer unmounts (leaving the tab / shop)
  useEffect(() => {
    if (!webgl || !host.current) return
    let dead = false
    ;(async () => {
      try {
        const r = await createRig(host.current!, () => latest.current, { onTouch: () => setTouched(true) })
        if (dead) { r.dispose(); return }
        rig.current = r
        await r.setModel(latest.current.id, latest.current.locked)
        if (!dead) { r.goTo(latest.current.view ?? 'hero', true); if (motionFor(latest.current.reduce).autoRotate) r.startIdle(); setReady(true) }
      } catch (e) {
        console.warn('[helmet-3d] falling back to stills:', e instanceof Error ? e.message : e)
        if (!dead) setFailed(true)
      }
    })()
    return () => { dead = true; rig.current?.dispose(); rig.current = null; setReady(false) }
  }, [webgl])

  // switching helmet: dispose the old model's GPU resources, load the new one, keep the camera where the player left it
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!rig.current) return
    setReady(false)
    rig.current.setModel(id, locked).then(() => setReady(true)).catch((e) => { console.warn('[helmet-3d] model failed:', e instanceof Error ? e.message : e); setFailed(true) })
  }, [id])
  useEffect(() => { rig.current?.setLocked(locked) }, [locked])
  useEffect(() => { if (view) rig.current?.goTo(view, reduce) }, [view, reduce])

  return (
    <div data-testid="helmet-viewer" data-mode={mode} data-helmet={id} data-reduced={reduce ? '1' : '0'} style={{ position: 'relative', width: '100%', aspectRatio: '4 / 3', overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 62%, #5c2a14 0%, #2c130b 48%, #0f0605 100%)' }}>
      {mode !== '3d' && <div style={{ position: 'absolute', inset: 0 }}><HelmetImage id={id} view={view ?? 'hero'} width="100%" rounded={0} locked={locked} /></div>}
      <div ref={host} role="img" aria-label={`Interactive 3D view of the ${def?.name ?? 'helmet'} livery. Drag to rotate, scroll to zoom, double-click to reset.`} tabIndex={mode === '3d' ? 0 : -1}
        style={{ position: 'absolute', inset: 0, opacity: mode === '3d' ? 1 : 0, transition: motionFor(reduce).fadeMs ? `opacity ${motionFor(reduce).fadeMs}ms ease` : 'none', cursor: mode === '3d' ? 'grab' : 'default', touchAction: 'none', outline: 'none' }} />
      {mode === 'loading' && <div className="chip" data-testid="helmet-3d-loading" style={{ position: 'absolute', right: 12, top: 12 }}>Loading 3D model…</div>}
      {mode === '3d' && !touched && <div data-testid="helmet-drag-hint" className="chip" style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', background: 'rgba(8,6,6,0.7)', pointerEvents: 'none' }}>Drag to rotate · scroll to zoom · double-click to reset</div>}
      {mode === '3d' && touched && <div className="dim" style={{ position: 'absolute', left: 12, bottom: 8, fontSize: 11, pointerEvents: 'none', opacity: 0.8 }}>Drag to rotate</div>}
      {!webgl && <div data-testid="helmet-webgl-note" className="dim" style={{ position: 'absolute', left: 12, bottom: 8, fontSize: 11 }}>{WEBGL_FALLBACK_NOTE}</div>}
    </div>
  )
}

async function createRig(el: HTMLDivElement, get: () => { id: string; view: HelmetView | null; locked: boolean; reduce: boolean; onViewChange?: (v: HelmetView) => void; onOrbit?: () => void }, cb: { onTouch: () => void }): Promise<Rig> {
  const [T, { OrbitControls }, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three'), import('three/examples/jsm/controls/OrbitControls.js'), import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')
  ]) as [THREE, typeof import('three/examples/jsm/controls/OrbitControls.js'), typeof import('three/examples/jsm/loaders/GLTFLoader.js'), typeof import('three/examples/jsm/libs/meshopt_decoder.module.js')]
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.AgXToneMapping
  renderer.toneMappingExposure = exposureFor(get().locked)
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  canvas.style.cssText = 'width:100%;height:100%;display:block'
  el.appendChild(canvas)

  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(CAMERA_FOV, 4 / 3, 0.5, 80)
  const pmrem = new T.PMREMGenerator(renderer)
  const env = studioEnvironment(T)
  const envRT = pmrem.fromScene(env, 0.02)
  scene.environment = envRT.texture
  env.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as import('three').Material).dispose() } })
  pmrem.dispose()
  const key = new T.DirectionalLight(0xfff3e8, 1.1); key.position.set(-5, 6, -5); scene.add(key) // a little extra punch on the coat highlights

  // soft contact shadow so the helmet sits on something
  const sh = document.createElement('canvas'); sh.width = sh.height = 128
  const sg = sh.getContext('2d')!; const gr = sg.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128)
  const shadowTex = new T.CanvasTexture(sh); shadowTex.colorSpace = T.SRGBColorSpace
  const shadow = new T.Mesh(new T.PlaneGeometry(4.6, 4.6), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.visible = false; scene.add(shadow)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true; controls.dampingFactor = ORBIT_LIMITS.damping
  controls.enablePan = false
  controls.minDistance = ORBIT_LIMITS.minDistance; controls.maxDistance = ORBIT_LIMITS.maxDistance
  controls.minPolarAngle = ORBIT_LIMITS.minPolar; controls.maxPolarAngle = ORBIT_LIMITS.maxPolar
  controls.rotateSpeed = 0.8; controls.zoomSpeed = 0.7
  controls.autoRotate = false; controls.autoRotateSpeed = ORBIT_LIMITS.autoRotateSpeed
  controls.listenToKeyEvents(el)
  controls.target.set(0, 0, 0)

  let model: import('three').Object3D | null = null
  let tween: { from: Orbit; to: Orbit; t0: number; ms: number } | null = null
  let raf = 0, disposed = false, dirty = true, lastT = performance.now()
  const place = (o: Orbit) => { const [x, y, z] = fromOrbit(o); camera.position.set(x, y, z); camera.lookAt(0, 0, 0); controls.update(); dirty = true }
  const currentOrbit = (): Orbit => { const s = new T.Spherical().setFromVector3(camera.position); return { theta: s.theta, phi: s.phi, radius: s.radius } }
  const stopAuto = () => { controls.autoRotate = false }
  controls.addEventListener('start', () => { tween = null; stopAuto(); cb.onTouch(); get().onOrbit?.() })
  controls.addEventListener('change', () => { dirty = true })
  const goTo = (v: HelmetView | null, instant = false) => {
    if (!v) return
    const to = presetOrbit(v); stopAuto()
    const ms = instant || get().reduce ? 0 : motionFor(false).tweenMs
    if (!ms) { tween = null; place(to) } else { tween = { from: currentOrbit(), to, t0: performance.now(), ms } }
  }
  const reset = () => { get().onViewChange?.('hero'); goTo('hero') }
  canvas.addEventListener('dblclick', reset)

  const resize = () => {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight)
    renderer.setSize(w, h, false); camera.aspect = w / h
    camera.fov = w / h < 1.25 ? CAMERA_FOV * (1.25 / (w / h)) : CAMERA_FOV // keep the helmet in frame on narrow panels
    camera.updateProjectionMatrix(); dirty = true
  }
  const ro = new ResizeObserver(resize); ro.observe(el); resize()

  const loop = (now: number) => {
    if (disposed) return
    raf = requestAnimationFrame(loop)
    if (document.hidden) return
    if (tween) {
      const t = (now - tween.t0) / tween.ms
      place(clampOrbitSafe(lerpOrbit(tween.from, tween.to, t)))
      if (t >= 1) tween = null
    }
    const dt = Math.min(0.5, Math.max(0, (now - lastT) / 1000)); lastT = now
    const moved = controls.update(dt)
    if (moved || controls.autoRotate || dirty || tween) { renderer.render(scene, camera); dirty = false }
  }
  raf = requestAnimationFrame(loop)

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
  const disposeModel = () => {
    if (!model) return
    scene.remove(model)
    model.traverse((o) => {
      const m = o as import('three').Mesh
      if (!m.isMesh) return
      m.geometry.dispose()
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      for (const mat of mats) { for (const v of Object.values(mat)) if (v && (v as import('three').Texture).isTexture) (v as import('three').Texture).dispose(); mat.dispose() }
    })
    model = null
  }
  const maxAniso = renderer.capabilities.getMaxAnisotropy()
  let token = 0
  const setModel = async (id: string, locked: boolean) => {
    const entry = modelFor(id); const url = entry && glbUrl(entry.file)
    if (!url) throw new Error(`no model for ${id}`)
    const mine = ++token
    const gltf = await loader.loadAsync(url)
    if (disposed || mine !== token) { gltf.scene.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) m.geometry.dispose() }); return }
    disposeModel()
    model = gltf.scene
    const box = new T.Box3().setFromObject(model)
    model.traverse((o) => {
      const m = o as import('three').Mesh
      if (!m.isMesh) return
      const mat = m.material as import('three').MeshPhysicalMaterial
      for (const v of Object.values(mat)) if (v && (v as import('three').Texture).isTexture) (v as import('three').Texture).anisotropy = Math.min(8, maxAniso)
      mat.envMapIntensity = 1
      if (m.name === 'Helmet_glass' || /glass/.test(mat.name)) { mat.transmission = Math.max(mat.transmission, 0.0); mat.thickness = 0.05 }
    })
    scene.add(model)
    shadow.position.set((box.min.x + box.max.x) / 2, box.min.y - 0.04, (box.min.z + box.max.z) / 2); shadow.visible = true
    renderer.toneMappingExposure = exposureFor(locked); dirty = true
  }
  return {
    setModel, goTo, reset, startIdle: () => { if (motionFor(get().reduce).autoRotate) { controls.autoRotate = true; get().onOrbit?.() } }, // the camera is drifting, so no preset button is 'current'
    setLocked: (l) => { renderer.toneMappingExposure = exposureFor(l); dirty = true },
    dispose: () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('dblclick', reset)
      controls.stopListenToKeyEvents(); controls.dispose(); disposeModel()
      shadow.geometry.dispose(); (shadow.material as import('three').Material).dispose(); shadowTex.dispose(); envRT.dispose(); renderer.dispose(); renderer.forceContextLoss()
      canvas.remove()
    }
  }
}
const clampOrbitSafe = (o: Orbit): Orbit => o

/** A small studio built from emissive panels (like the Blender area lights): big soft key left/top, cool fill right, warm ember rim lights behind, top strip. */
export function studioEnvironment(T: THREE) {
  const room = new T.Scene()
  const shell = new T.Mesh(new T.BoxGeometry(60, 40, 60), new T.MeshBasicMaterial({ color: 0x1a1210, side: T.BackSide }))
  shell.position.y = 10; room.add(shell)
  const panel = (w: number, h: number, pos: [number, number, number], color: number, intensity: number) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(intensity), side: T.DoubleSide, toneMapped: false }))
    m.position.set(...pos); m.lookAt(0, 0, 0); room.add(m)
  }
  panel(18, 8, [-14, 14, -14], 0xfff4ea, 16)   // key softbox, camera-left/front/top
  panel(14, 9, [16, 7, -12], 0xf2f6ff, 9)      // broad cool-white fill, camera-right
  panel(3, 14, [-14, 5, 17], 0xffb27a, 7)      // warm rim, behind left
  panel(3, 14, [14, 5, 17], 0xffa066, 7)       // warm rim, behind right
  panel(22, 4, [0, 24, 0], 0xffffff, 10)       // top strip
  panel(18, 6, [0, 2, -22], 0xffffff, 3.2)     // soft frontal fill so satin-black parts keep their shape
  return room
}
