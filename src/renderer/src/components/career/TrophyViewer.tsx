// Interactive 3D view of one trophy, following the helmet viewer: orbit with damping, clamped zoom,
// double-click to reset, preset snaps (three-quarter / side / rear), idle turn that stops when you
// grab it, reduced motion with no auto-rotate and no animated camera. The model is centred in the
// frame. Full-detail files from the user's install are loaded whole (loadTrophyModel never decimates).
// If WebGL or the model fails, the studio still stays up.
import { useEffect, useRef, useState } from 'react'
import { disposeRenderer } from '../../lib/threeDispose'
import { useCalm } from '../../lib/motion'
import { clampTrophyOrbit, lerpOrbit, motionFor, trophyPresetOrbit, TROPHY_ORBIT, WEBGL_FALLBACK_NOTE, type Orbit, type TrophyView } from '@shared/career'
import { TrophyStill, trophyGlbUrl } from './trophies'
import { disposeObject, loadTrophyModel, type LoaderLibs } from './trophyLoad'
import { loadThree, roomEnvironment, webglOk } from './TrophyCabinet3D'

type THREE = typeof import('three')

export function TrophyViewer({ file, full, earned, still, name, reduce: reduceProp, view, onViewChange, compact = false }: {
  file: string | null
  /** Installed full-detail model (userData/trophies). Null until that file is installed. */
  full?: { url: string } | null
  earned: boolean
  still: string
  name: string
  reduce: boolean
  view: TrophyView | null
  onViewChange?: (v: TrophyView | null) => void
  /** v1.5.42: small embedded viewer (podium celebration): transparent, no chips or hints, fills its box */
  compact?: boolean
}) {
  // v1.5.39 full audit: the viewer checks useCalm() itself (OS + Settings → Reduce motion), not only its parent's prop
  const calm = useCalm()
  const reduce = reduceProp || calm
  const host = useRef<HTMLDivElement>(null)
  const [webgl] = useState(() => webglOk())
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [touched, setTouched] = useState(false)
  const [detail, setDetail] = useState<'full' | 'lower' | 'loading' | 'none'>(full ? 'loading' : 'none')
  const latest = useRef({ view, reduce, onViewChange, earned, fullUrl: full?.url ?? null })
  latest.current = { view, reduce, onViewChange, earned, fullUrl: full?.url ?? null }
  const rigRef = useRef<Rig | null>(null)
  const mode = !webgl || !full?.url || failed ? 'still' : ready ? '3d' : 'loading'

  useEffect(() => {
    if (!webgl || !full?.url || !host.current) return
    let dead = false
    setReady(false); setFailed(false); setDetail(full?.url ? 'loading' : 'none')
    ;(async () => {
      try {
        const L = await loadThree()
        if (dead || !host.current) return
        const rig = await createRig(L, host.current, () => latest.current, { onTouch: () => { setTouched(true); latest.current.onViewChange?.(null) } })
        if (dead) { rig.dispose(); return }
        rigRef.current = rig
        await rig.show(file, latest.current.fullUrl, latest.current.earned, (d) => { if (!dead) setDetail(d) })
        if (dead) return
        rig.goTo(latest.current.view ?? 'hero', true)
        if (motionFor(latest.current.reduce).autoRotate) rig.startIdle()
        setReady(true)
      } catch (e) {
        console.warn('[trophy-3d] falling back to the still:', e instanceof Error ? e.message : e)
        if (!dead) setFailed(true)
      }
    })()
    return () => { dead = true; rigRef.current?.dispose(); rigRef.current = null; setReady(false) }
  }, [webgl, file, earned, full?.url])

  useEffect(() => { rigRef.current?.goTo(view, reduce) }, [view, reduce])

  return (
    <div data-testid="trophy-viewer" data-mode={mode} data-detail={detail} data-reduced={reduce ? '1' : '0'} data-compact={compact ? '1' : '0'} style={{ position: 'relative', width: '100%', height: '100%', minHeight: compact ? 0 : 360, overflow: 'hidden', background: compact ? 'transparent' : 'radial-gradient(ellipse at 50% 48%, #2a3548 0%, #121820 55%, #07090d 100%)' }}>
      {mode !== '3d' && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><TrophyStill still={still} alt={name} size={compact ? 150 : 220} locked={!earned} /></div>}
      {mode !== '3d' && !full?.url && !compact && <div className="chip amber" data-testid="trophy-install-prompt" style={{ position: 'absolute', left: 12, right: 12, bottom: 12, whiteSpace: 'normal' }}>Full-detail model not installed. Use Install trophy models to add it from your PC.</div>}
      <div ref={host} role="img" aria-label={`Interactive 3D view of ${name}. Drag to rotate, scroll to zoom, double-click to reset.`} tabIndex={mode === '3d' ? 0 : -1}
        style={{ position: 'absolute', inset: 0, opacity: mode === '3d' ? 1 : 0, transition: motionFor(reduce).fadeMs ? `opacity ${motionFor(reduce).fadeMs}ms ease` : 'none', cursor: mode === '3d' ? 'grab' : 'default', touchAction: 'none', outline: 'none' }} />
      {mode === 'loading' && !compact && <div className="chip" data-testid="trophy-3d-loading" style={{ position: 'absolute', right: 12, top: 12 }}>Loading 3D model…</div>}
      {mode === '3d' && detail !== 'none' && !compact && (
        <div className={`chip ${detail === 'full' ? 'green' : ''}`} data-testid="trophy-detail-chip" data-detail={detail} style={{ position: 'absolute', right: 12, top: 12, fontSize: 10.5, maxWidth: '70%' }}>
          {detail === 'full' ? 'Full detail' : detail === 'loading' ? 'Loading full detail…' : 'Install the full-detail model'}
        </div>
      )}
      {mode === '3d' && !touched && !compact && <div data-testid="trophy-drag-hint" className="chip" style={{ position: 'absolute', left: '50%', bottom: 12, transform: 'translateX(-50%)', background: 'rgba(8,6,6,0.7)', pointerEvents: 'none' }}>Drag to rotate · scroll to zoom · double-click to reset</div>}
      {mode === '3d' && touched && !compact && <div className="dim" style={{ position: 'absolute', left: 12, bottom: 8, fontSize: 11, pointerEvents: 'none' }}>Drag to rotate</div>}
      {!webgl && !compact && <div data-testid="trophy-webgl-note" className="dim" style={{ position: 'absolute', left: 12, bottom: 8, fontSize: 11 }}>{WEBGL_FALLBACK_NOTE}</div>}
    </div>
  )
}

interface Get { view: TrophyView | null; reduce: boolean; onViewChange?: (v: TrophyView | null) => void }
interface Rig { show: (file: string | null, fullUrl: string | null, earned: boolean, onDetail: (d: 'full' | 'lower' | 'loading') => void) => Promise<void>; goTo: (v: TrophyView | null, instant?: boolean) => void; startIdle: () => void; dispose: () => void }

async function createRig(L: LoaderLibs & { OrbitControls: typeof import('three/examples/jsm/controls/OrbitControls.js').OrbitControls }, el: HTMLDivElement, get: () => Get, cb: { onTouch: () => void }): Promise<Rig> {
  const { T } = L
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  canvas.style.cssText = 'width:100%;height:100%;display:block'
  el.appendChild(canvas)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(TROPHY_ORBIT.fov, 1, 0.05, 40)
  const pmrem = new T.PMREMGenerator(renderer)
  const env = roomEnvironment(T)
  const envRT = pmrem.fromScene(env, 0.02)
  scene.environment = envRT.texture
  env.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as import('three').Material).dispose() } })
  pmrem.dispose()
  scene.add(new T.AmbientLight(0xc5d4ea, 0.35))
  const key = new T.DirectionalLight(0xfff6ee, 1.35); key.position.set(-3, 5, 4); scene.add(key)
  const rim = new T.DirectionalLight(0x9fdcff, 0.7); rim.position.set(3, 2, -4); scene.add(rim)

  const controls = new L.OrbitControls(camera, canvas)
  controls.enableDamping = true; controls.dampingFactor = TROPHY_ORBIT.damping
  controls.enablePan = false
  controls.minDistance = TROPHY_ORBIT.minDistance; controls.maxDistance = TROPHY_ORBIT.maxDistance
  controls.minPolarAngle = TROPHY_ORBIT.minPolar; controls.maxPolarAngle = TROPHY_ORBIT.maxPolar
  controls.rotateSpeed = 0.85; controls.zoomSpeed = 0.7
  controls.autoRotate = false; controls.autoRotateSpeed = TROPHY_ORBIT.autoRotateSpeed
  controls.target.set(0, 0, 0)

  let model: import('three').Object3D | null = null
  let tween: { from: Orbit; to: Orbit; t0: number; ms: number } | null = null
  let raf = 0, disposed = false, dirty = true
  const place = (o: Orbit) => { const c = clampTrophyOrbit(o); const [x, y, z] = fromOrbitLocal(c); camera.position.set(x, y, z); camera.lookAt(0, 0, 0); controls.update(); dirty = true }
  const current = (): Orbit => { const s = new T.Spherical().setFromVector3(camera.position); return { theta: s.theta, phi: s.phi, radius: s.radius } }
  const goTo = (v: TrophyView | null, instant = false) => {
    if (!v) return
    const to = trophyPresetOrbit(v)
    controls.autoRotate = false
    const ms = instant || get().reduce ? 0 : motionFor(false).tweenMs
    if (!ms) { tween = null; place(to) } else tween = { from: current(), to, t0: performance.now(), ms }
  }
  const reset = () => { get().onViewChange?.('hero'); goTo('hero') }
  canvas.addEventListener('dblclick', reset)
  controls.addEventListener('start', () => { tween = null; controls.autoRotate = false; cb.onTouch() })
  controls.addEventListener('change', () => { dirty = true })

  const resize = () => {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight)
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true
  }
  const ro = new ResizeObserver(resize); ro.observe(el); resize()
  const loop = () => {
    if (disposed) return
    raf = requestAnimationFrame(loop)
    if (document.hidden) return
    if (tween) {
      const t = (performance.now() - tween.t0) / tween.ms
      place(lerpOrbit(tween.from, tween.to, t))
      if (t >= 1) tween = null
    }
    controls.autoRotate = !get().reduce && controls.autoRotate
    if (controls.update() || controls.autoRotate || dirty || tween) { renderer.render(scene, camera); dirty = false }
  }
  raf = requestAnimationFrame(loop)

  const drop = () => { if (model) { scene.remove(model); disposeObject(model); model = null } }
  /** Centre the trophy on the origin so it sits in the middle of the frame, not on the floor at the bottom. */
  const centre = (obj: import('three').Object3D) => {
    obj.position.set(0, 0, 0); obj.scale.set(1, 1, 1); obj.updateMatrixWorld(true)
    const box = new T.Box3().setFromObject(obj)
    const size = box.getSize(new T.Vector3())
    const k = 1.15 / Math.max(size.y, 1e-4)
    obj.scale.setScalar(k); obj.updateMatrixWorld(true)
    const b2 = new T.Box3().setFromObject(obj)
    obj.position.sub(b2.getCenter(new T.Vector3()))
  }
  let token = 0
  const show: Rig['show'] = async (_file, fullUrl, earned, onDetail) => {
    const mine = ++token
    if (!fullUrl) { drop(); onDetail('none' as 'lower'); return }
    onDetail('loading')
    try {
      const hi = await loadTrophyModel(L, renderer, fullUrl, { full: true, silhouette: !earned, envMapIntensity: 1.25, isDead: () => disposed || mine !== token })
      if (disposed || mine !== token) { disposeObject(hi); return }
      drop(); centre(hi); model = hi; scene.add(hi); dirty = true
      onDetail('full')
    } catch (e) {
      // v1.5.42: the condition was inverted (mine !== token), so a failed load of the CURRENT model was swallowed: the
      // viewer switched to "3D" with an empty scene and "Loading full detail…" forever. Now the current request's
      // failure is re-thrown, and TrophyViewer falls back to the studio still (a superseded request stays silent).
      if (disposed || mine !== token) return
      throw e
    }
  }
  return {
    show, goTo, startIdle: () => { if (motionFor(get().reduce).autoRotate) controls.autoRotate = true },
    dispose: () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('dblclick', reset)
      controls.dispose(); drop(); envRT.dispose(); disposeRenderer(renderer); canvas.remove()
    }
  }
}

function fromOrbitLocal(o: Orbit): [number, number, number] {
  const s = Math.sin(o.phi) * o.radius
  return [s * Math.sin(o.theta), Math.cos(o.phi) * o.radius, s * Math.cos(o.theta)]
}
