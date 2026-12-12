/// <reference types="vite/client" />
// v1.4.9 interactive 3D driver (three.js, bundled assets only). Liam's Meshy driver models on the Mixamo skeleton:
// drag to rotate, scroll to zoom, double-click to reset. Plays a one-shot moment (greet on reveal, celebrate on unlock,
// victory after a win) that settles into the idle loop. Reduced motion (OS setting or the app's own) = a static pose,
// nothing autoplays. Modular attire: the model's own kit is split into Slot_<slot> meshes; a livery helmet mounts on the
// HelmetMount node (Head bone), racewear recolours a slot through a mask, and attire GLBs on the same skeleton bind by bone name.
import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  ATTIRE_RECOLOUR, DRIVER_CAMERA, DRIVER_CLIPS, EMOTE_CROSSFADE, HELMET_FIT, HELMET_MOUNT_NODE, IDLE_CLIPS, IDLE_CROSSFADE, helmetShown, idleHold, nextIdle, attireMaskFile, WEBGL_FALLBACK_NOTE, boneKey, clipFor, driverModelById, driverMotion, kitColours, modelFor, slotMeshName, slotVisibility, viewerMode,
  type AttireSlot, type DriverModelDef, type DriverMoment, type WearSlot
} from '@shared/career'
import { glbUrl as helmetGlbUrl, studioEnvironment, webglAvailable } from './HelmetViewer'
import { useApp } from '../../lib/store'

const assets = import.meta.glob('../../assets/drivers3d/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const driverAsset = (file: string) => assets[`../../assets/drivers3d/${file}`]
const attireGlbs = import.meta.glob('../../assets/attire3d/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** Bundled attire files (<slot>_<name>.glb in assets/attire3d), keyed by file name. */
export const ATTIRE_FILES: Record<string, string> = Object.fromEntries(Object.entries(attireGlbs).map(([k, v]) => [k.split('/').pop()!, v]))
const attireMasks = import.meta.glob('../../assets/attire3d/masks/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** Recolour mask URL for an attire GLB (race-attire baseline pieces have one; the driver-split pieces don't). */
export const attireMaskUrl = (file: string) => attireMasks[`../../assets/attire3d/masks/${attireMaskFile(file)}`]

export interface DriverLook {
  modelId: string
  /** Livery helmet id worn on HelmetMount, or null for the model's own helmet. */
  helmet: string | null
  kit: Partial<Record<WearSlot, string>>
  /** Attire file names per slot (from ATTIRE_FILES); they replace that slot's baked mesh. */
  attire: Partial<Record<WearSlot, string>>
}
type THREE = typeof import('three')
interface Rig { setLook: (l: DriverLook) => Promise<void>; play: (m: DriverMoment) => void; playClip: (clip: string) => void; setLocked: (l: boolean) => void; dispose: () => void }

export function DriverStill({ def, height, locked = false }: { def: DriverModelDef; height?: number | string; locked?: boolean }) {
  const src = driverAsset(def.still)
  if (!src) return <div className="dim" style={{ height, display: 'grid', placeItems: 'center' }}>Driver render unavailable</div>
  return <img data-testid="driver-still" data-model={def.id} src={src} alt={`${def.name}, 3D driver model render${locked ? ' (locked)' : ''}`} draggable={false}
    style={{ height: height ?? '100%', width: '100%', objectFit: 'contain', display: 'block', filter: locked ? 'grayscale(0.6) brightness(0.6)' : undefined }} />
}

export function DriverViewer({ look: lookIn, moment, momentKey = 0, locked = false, aspect = '3 / 4', onClipChange, clip = null, clipKey = 0, helmetOn: helmetOnProp, onHelmetToggle }: { look: DriverLook; moment: DriverMoment; momentKey?: number; locked?: boolean; aspect?: string; onClipChange?: (clip: string | null) => void; /** v1.5.8: an unlocked base-pack clip or bought emote to play now (bump clipKey to replay) */ clip?: string | null; clipKey?: number; /** v1.5.8 Helmet On/Off (controlled); omitted = the viewer keeps its own toggle state */ helmetOn?: boolean; onHelmetToggle?: (on: boolean) => void }) {
  const [helmetOnOwn, setHelmetOnOwn] = useState(true)
  const helmetOn = helmetOnProp ?? helmetOnOwn
  const toggleHelmet = () => { const v = !helmetOn; setHelmetOnOwn(v); onHelmetToggle?.(v) }
  const look: DriverLook = { ...lookIn, helmet: helmetShown(lookIn.helmet, helmetOn) ? lookIn.helmet : null }
  const appReduce = useApp((s) => s.settings?.reducedMotion ?? false)
  const reduce = !!useReducedMotion() || appReduce
  const host = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig | null>(null)
  const [webgl] = useState(() => webglAvailable())
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [touched, setTouched] = useState(false)
  const def = driverModelById(look.modelId)
  const latest = useRef({ look, moment, reduce, locked, onClipChange })
  latest.current = { look, moment, reduce, locked, onClipChange }
  const mode = viewerMode({ webgl, modelKnown: !!def && !!driverAsset(def.file), failed, ready })

  useEffect(() => {
    if (!webgl || !host.current) return
    let dead = false
    ;(async () => {
      try {
        const r = await createDriverRig(host.current!, () => latest.current, { onTouch: () => setTouched(true) })
        if (dead) { r.dispose(); return }
        rig.current = r
        await r.setLook(latest.current.look)
        if (!dead) { r.setLocked(latest.current.locked); r.play(latest.current.moment); setReady(true) }
      } catch (e) {
        console.warn('[driver-3d] falling back to the still render:', e instanceof Error ? e.message : e)
        if (!dead) setFailed(true)
      }
    })()
    return () => { dead = true; rig.current?.dispose(); rig.current = null; setReady(false) }
  }, [webgl])

  const lookKey = JSON.stringify(look)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!rig.current) return
    const modelChanged = rig.current && (rig.current as Rig & { modelId?: string }).modelId !== look.modelId
    rig.current.setLook(look).then(() => { if (modelChanged) rig.current?.play(latest.current.moment) }).catch((e) => { console.warn('[driver-3d] look failed:', e instanceof Error ? e.message : e); setFailed(true) })
  }, [lookKey])
  const firstMoment = useRef(true)
  useEffect(() => { if (firstMoment.current) { firstMoment.current = false; return } rig.current?.play(moment) }, [moment, momentKey, reduce])
  useEffect(() => { rig.current?.setLocked(locked) }, [locked])
  const firstClip = useRef(true)
  useEffect(() => { if (firstClip.current) { firstClip.current = false; return } if (clip) rig.current?.playClip(clip) }, [clip, clipKey])

  return (
    <div data-testid="driver-viewer" data-mode={mode} data-model={look.modelId} data-reduced={reduce ? '1' : '0'} data-helmet={look.helmet ?? 'off'} data-helmet-on={helmetOn ? '1' : '0'}
      data-attire={Object.entries(look.attire).filter(([, v]) => v).map(([k, v]) => `${k}:${v}`).join(',')}
      style={{ position: 'relative', width: '100%', aspectRatio: aspect, overflow: 'hidden', borderRadius: 14, background: 'radial-gradient(ellipse at 50% 70%, #5c2a14 0%, #2c130b 50%, #0f0605 100%)' }}>
      {mode !== '3d' && def && <div style={{ position: 'absolute', inset: 0 }}><DriverStill def={def} locked={locked} /></div>}
      <div ref={host} role="img" aria-label={`Interactive 3D view of your driver${def ? `, ${def.name}` : ''}. Drag to rotate, scroll to zoom, double-click to reset.`} tabIndex={mode === '3d' ? 0 : -1}
        style={{ position: 'absolute', inset: 0, opacity: mode === '3d' ? 1 : 0, transition: reduce ? 'none' : 'opacity 300ms ease', cursor: mode === '3d' ? 'grab' : 'default', touchAction: 'none', outline: 'none' }} />
      {mode === 'loading' && <div className="chip" data-testid="driver-3d-loading" style={{ position: 'absolute', right: 10, top: 10 }}>Loading 3D driver…</div>}
      {mode === '3d' && !touched && <div data-testid="driver-drag-hint" className="chip" style={{ position: 'absolute', left: '50%', bottom: 10, transform: 'translateX(-50%)', background: 'rgba(8,6,6,0.7)', pointerEvents: 'none', whiteSpace: 'nowrap', fontSize: 11 }}>Drag to rotate · scroll to zoom</div>}
      {lookIn.helmet && <button type="button" className="btn sm" data-testid="driver-helmet-toggle" aria-pressed={helmetOn} onClick={toggleHelmet}
        style={{ position: 'absolute', left: 10, top: 10, background: 'rgba(8,6,6,0.72)', fontSize: 11 }}>Helmet: {helmetOn ? 'On' : 'Off'}</button>}
      {!webgl && <div data-testid="driver-webgl-note" className="dim" style={{ position: 'absolute', left: 10, bottom: 8, right: 10, fontSize: 11 }}>{WEBGL_FALLBACK_NOTE}</div>}
    </div>
  )
}

async function createDriverRig(el: HTMLDivElement, get: () => { look: DriverLook; moment: DriverMoment; reduce: boolean; locked: boolean; onClipChange?: (c: string | null) => void }, cb: { onTouch: () => void }): Promise<Rig & { modelId?: string }> {
  const [T, { OrbitControls }, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three'), import('three/examples/jsm/controls/OrbitControls.js'), import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')
  ]) as [THREE, typeof import('three/examples/jsm/controls/OrbitControls.js'), typeof import('three/examples/jsm/loaders/GLTFLoader.js'), typeof import('three/examples/jsm/libs/meshopt_decoder.module.js')]
  type O3 = import('three').Object3D
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement; canvas.style.cssText = 'width:100%;height:100%;display:block'; el.appendChild(canvas)
  const scene = new T.Scene()
  const C = DRIVER_CAMERA
  const camera = new T.PerspectiveCamera(C.fov, 3 / 4, 0.05, 40)
  const pmrem = new T.PMREMGenerator(renderer); const env = studioEnvironment(T); const envRT = pmrem.fromScene(env, 0.02)
  scene.environment = envRT.texture
  env.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as import('three').Material).dispose() } }); pmrem.dispose()
  const key = new T.DirectionalLight(0xfff3e8, 1.2); key.position.set(-3, 5, 4); scene.add(key)
  const sh = document.createElement('canvas'); sh.width = sh.height = 128
  const sg = sh.getContext('2d')!; const gr = sg.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128)
  const shadowTex = new T.CanvasTexture(sh); shadowTex.colorSpace = T.SRGBColorSpace
  const shadow = new T.Mesh(new T.PlaneGeometry(1.6, 1.6), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; scene.add(shadow)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true; controls.dampingFactor = C.damping; controls.enablePan = false
  controls.minDistance = C.minDistance; controls.maxDistance = C.maxDistance; controls.minPolarAngle = C.minPolar; controls.maxPolarAngle = C.maxPolar
  controls.rotateSpeed = 0.8; controls.zoomSpeed = 0.7; controls.listenToKeyEvents(el)
  controls.target.set(...C.target)
  const home = () => { camera.position.set(C.distance * Math.sin(-0.45), C.target[1] + 0.25, C.distance * Math.cos(-0.45)); camera.lookAt(...C.target); controls.update() }
  home()
  let dirty = true, disposed = false, raf = 0, visible = true, last = performance.now(), animating = false
  controls.addEventListener('start', () => cb.onTouch())
  controls.addEventListener('change', () => { dirty = true })
  const reset = () => { home(); dirty = true }
  canvas.addEventListener('dblclick', reset)
  const resize = () => { const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true }
  const ro = new ResizeObserver(resize); ro.observe(el); resize()
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((e) => { visible = e.some((x) => x.isIntersecting) }) : null
  io?.observe(el)

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
  const texLoader = new T.TextureLoader()
  const maxAniso = renderer.capabilities.getMaxAnisotropy()
  let base: { def: DriverModelDef; root: O3; mixer: import('three').AnimationMixer; clips: import('three').AnimationClip[]; bones: import('three').Bone[]; mask: import('three').Texture; mats: Partial<Record<WearSlot, { mat: import('three').MeshStandardMaterial; u: Record<string, { value: unknown }> }>> } | null = null
  type RC = { mat: import('three').MeshStandardMaterial; u: Record<string, { value: unknown }> }
  const extras: { helmet: O3 | null; attire: Partial<Record<WearSlot, { file: string; meshes: O3[]; rc: RC[]; mask?: import('three').Texture }>>; helmetId: string | null; kit: DriverLook['kit'] } = { helmet: null, attire: {}, helmetId: null, kit: {} }
  const disposeTree = (o: O3) => o.traverse((x) => {
    const m = x as import('three').Mesh; if (!m.isMesh) return
    m.geometry.dispose(); const mats = Array.isArray(m.material) ? m.material : [m.material]
    for (const mat of mats) { for (const v of Object.values(mat)) if (v && (v as import('three').Texture).isTexture) (v as import('three').Texture).dispose(); mat.dispose() }
  })

  /** Recolour shader: per slot, mix the texel toward main/panel/accent colours where the model's mask says so, keeping shading (luminance). */
  const recolourMaterial = (src: import('three').MeshStandardMaterial, mask: import('three').Texture, refs: [number, number, number]) => {
    const mat = src.clone()
    const u = { rcMask: { value: mask }, rcMain: { value: new T.Color(1, 1, 1) }, rcPanel: { value: new T.Color(1, 1, 1) }, rcAccent: { value: new T.Color(1, 1, 1) }, rcRef: { value: new T.Vector3(...refs) }, rcOn: { value: new T.Vector3(0, 0, 0) } }
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D rcMask; uniform vec3 rcMain; uniform vec3 rcPanel; uniform vec3 rcAccent; uniform vec3 rcRef; uniform vec3 rcOn;')
        .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  { vec3 w = texture2D(rcMask, vMapUv).rgb * rcOn; float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb = mix(diffuseColor.rgb, rcMain * clamp(l / max(rcRef.x, 1e-4), 0.0, 1.8), w.r);
    diffuseColor.rgb = mix(diffuseColor.rgb, rcPanel * clamp(l / max(rcRef.y, 1e-4), 0.0, 1.8), w.g);
    diffuseColor.rgb = mix(diffuseColor.rgb, rcAccent * clamp(l / max(rcRef.z, 1e-4), 0.0, 1.8), w.b); }
#endif`)
    }
    mat.customProgramCacheKey = () => 'apex-recolour'
    return { mat, u }
  }

  const loadBase = async (def: DriverModelDef) => {
    const url = driverAsset(def.file); const maskUrl = def.recolourMask ? driverAsset(def.recolourMask) : undefined
    if (!url) throw new Error(`no GLB for ${def.id}`)
    const [gltf, mask] = await Promise.all([loader.loadAsync(url), maskUrl ? texLoader.loadAsync(maskUrl) : Promise.resolve(new T.Texture())])
    mask.flipY = false; mask.colorSpace = T.NoColorSpace; mask.needsUpdate = true
    const root = gltf.scene
    const bones: import('three').Bone[] = []
    root.traverse((o) => {
      if ((o as import('three').Bone).isBone) bones.push(o as import('three').Bone)
      const m = o as import('three').SkinnedMesh
      if (m.isMesh) { m.frustumCulled = false; const mat = m.material as import('three').MeshStandardMaterial; for (const v of Object.values(mat)) if (v && (v as import('three').Texture).isTexture) (v as import('three').Texture).anisotropy = Math.min(8, maxAniso) }
    })
    const mats: NonNullable<typeof base>['mats'] = {}
    for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) {
      const node = root.getObjectByName(slotMeshName(s)); if (!node) continue
      node.traverse((o) => { const m = o as import('three').Mesh; if (m.isMesh) { const r = recolourMaterial(m.material as import('three').MeshStandardMaterial, mask, def.refs[s]); m.material = r.mat; mats[s] = r } })
    }
    // locomotion clips stay on the spot: keep the hips' height but pin their horizontal travel to the first frame
    for (const c of gltf.animations) {
      if (!DRIVER_CLIPS.find((d) => d.clip === c.name)?.inPlace) continue
      for (const t of c.tracks) {
        if (!/Hips\.position$/.test(t.name)) continue
        const v = t.values; const x0 = v[0], z0 = v[2]
        for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0 }
      }
    }
    const mixer = new T.AnimationMixer(root)
    mixer.addEventListener('finished', () => { const m = get(); if (!m.reduce) startIdle(EMOTE_CROSSFADE + 0.1) })
    return { def, root, mixer, clips: gltf.animations, bones, mask, mats }
  }

  const setVisible = (name: string, v: boolean) => { const n = base?.root.getObjectByName(name); if (n) n.visible = v }
  const applyVisibility = () => {
    const worn: Partial<Record<AttireSlot, boolean>> = { helmet: !!extras.helmet }
    for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) worn[s] = !!extras.attire[s]
    for (const [n, v] of Object.entries(slotVisibility(worn))) setVisible(n, v)
    dirty = true
  }
  const applyKit = (kit: DriverLook['kit']) => {
    if (!base) return
    extras.kit = kit
    const cols = kitColours(kit)
    const paint = (r: RC, c: [string, string, string | null] | null) => {
      ;(r.u.rcOn.value as import('three').Vector3).set(c ? 1 : 0, c ? 1 : 0, c && c[2] ? 1 : 0)
      if (c) { (r.u.rcMain.value as import('three').Color).set(c[0]); (r.u.rcPanel.value as import('three').Color).set(c[1]); if (c[2]) (r.u.rcAccent.value as import('three').Color).set(c[2]) }
    }
    for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) {
      const r = base.mats[s]; if (r) paint(r, cols[s])
      // a swapped race-attire mesh with a mask takes the kit colour too (its own item has no recolour, so it shows as made)
      for (const ar of extras.attire[s]?.rc ?? []) paint(ar, cols[s])
    }
    dirty = true
  }
  const setHelmet = async (id: string | null) => {
    if (!base || extras.helmetId === id) return
    if (extras.helmet) { extras.helmet.parent?.remove(extras.helmet); disposeTree(extras.helmet); extras.helmet = null }
    extras.helmetId = id
    const entry = id ? modelFor(id) : null; const url = entry && helmetGlbUrl(entry.file)
    const mount = base.root.getObjectByName(HELMET_MOUNT_NODE)
    if (url && mount) {
      const g = await loader.loadAsync(url); if (disposed || extras.helmetId !== id) { disposeTree(g.scene); return }
      // v1.5.8: per-helmet fit on the new driver's head (Blender-measured scale/offset; see HELMET_FIT)
      const fit = HELMET_FIT[entry!.file.replace(/^helmet_/, '').replace(/\.glb$/, '')]
      if (fit) { g.scene.scale.setScalar(fit.scale); g.scene.position.set(...fit.position); g.scene.rotation.set(0, fit.rotationY, 0) }
      extras.helmet = g.scene; mount.add(g.scene)
    }
    applyVisibility()
  }
  /** Bind an attire GLB's skinned meshes to the driver's skeleton by bone name (mixamorig names; prefixes ignored). */
  const setAttire = async (slot: WearSlot, file: string | undefined) => {
    if (!base) return
    const cur = extras.attire[slot]
    if (cur?.file === file) return
    if (cur) { for (const m of cur.meshes) { m.parent?.remove(m); disposeTree(m) } cur.mask?.dispose(); delete extras.attire[slot] }
    const url = file ? ATTIRE_FILES[file] : undefined
    if (url) {
      const g = await loader.loadAsync(url)
      if (disposed) return
      const byKey = new Map(base.bones.map((b) => [boneKey(b.name), b]))
      const meshes: O3[] = []
      const parent = base.root.getObjectByName('Driver') ?? base.root
      g.scene.updateMatrixWorld(true)
      g.scene.traverse((o) => {
        const m = o as import('three').SkinnedMesh
        if (!m.isSkinnedMesh) return
        const bones = m.skeleton.bones.map((b) => byKey.get(boneKey(b.name)))
        if (bones.some((b) => !b)) { console.warn(`[driver-3d] ${file}: bones missing on this driver, skipped`); return }
        m.bind(new T.Skeleton(bones as import('three').Bone[], m.skeleton.boneInverses.map((x) => x.clone())), m.bindMatrix.clone())
        m.frustumCulled = false; meshes.push(m)
      })
      for (const m of meshes) parent.add(m)
      const rc: RC[] = []; let mask: import('three').Texture | undefined
      const ref = ATTIRE_RECOLOUR[file!]; const maskUrl = attireMaskUrl(file!)
      if (ref && maskUrl && meshes.length) {
        mask = await texLoader.loadAsync(maskUrl); mask.flipY = false; mask.colorSpace = T.NoColorSpace; mask.needsUpdate = true
        for (const m of meshes) (m as import('three').Mesh).traverse((o) => { const mm = o as import('three').Mesh; if (mm.isMesh) { const r = recolourMaterial(mm.material as import('three').MeshStandardMaterial, mask!, ref.refs); mm.material = r.mat; rc.push(r) } })
      }
      if (meshes.length) extras.attire[slot] = { file: file!, meshes, rc, mask }
      disposeTree(g.scene)
      applyKit(extras.kit)
    }
    applyVisibility()
  }

  let current: import('three').AnimationAction | null = null
  let idleClip: string | null = null; let idleT = 0
  const action = (name: string | null) => { if (!base || !name) return null; const c = base.clips.find((x) => x.name === name); return c ? base.mixer.clipAction(c) : null }
  /** Idle loop: the free idles take turns (cross-faded) while nothing else is playing. */
  const startIdle = (fade: number) => {
    const avail = IDLE_CLIPS.filter((n) => base!.clips.some((c) => c.name === n))
    const name = avail.length ? nextIdle(idleClip, avail) : clipFor(base!.def, 'idle')
    const a = action(name); if (!a) return
    idleClip = name; idleT = 0
    a.reset(); a.setLoop(T.LoopRepeat, Infinity); a.enabled = true
    const cur = current && current !== a ? current : null
    if (cur && fade) { a.play(); cur.crossFadeTo(a, fade, false) } else { base!.mixer.stopAllAction(); a.play() }
    current = a; animating = true; get().onClipChange?.(a.getClip().name)
  }
  const play = (moment: DriverMoment) => {
    if (!base) return
    const plan = driverMotion(get().reduce, moment)
    if (!plan.autoplay) {
      // reduced motion: idle clip's first frame as a static pose; nothing moves
      base.mixer.stopAllAction(); const a = action(clipFor(base.def, 'idle'))
      if (a) { a.reset(); a.play(); base.mixer.update(0); a.paused = true; current = a }
      animating = false; dirty = true; get().onClipChange?.(null); return
    }
    if (plan.oneShot) {
      const a = action(clipFor(base.def, plan.oneShot))
      if (a) {
        base.mixer.stopAllAction(); a.reset(); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play(); current = a; idleT = -1
        animating = true; get().onClipChange?.(a.getClip().name); return
      }
    }
    startIdle(0)
  }
  /** Play a base-pack clip or an owned emote once, cross-fading in, then back to the idle cycle (mixer 'finished'). */
  const playClip = (name: string) => {
    if (!base || get().reduce) return
    const a = action(name); if (!a) return
    a.reset(); a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.play()
    if (current && current !== a) current.crossFadeTo(a, EMOTE_CROSSFADE, false)
    current = a; idleClip = idleClip ?? null; idleT = -1; animating = true; get().onClipChange?.(name)
  }
  let modelToken = 0
  const rigObj: Rig & { modelId?: string } = {
    modelId: undefined,
    setLook: async (look) => {
      const def = driverModelById(look.modelId); if (!def) throw new Error(`unknown driver model ${look.modelId}`)
      if (!base || base.def.id !== def.id) {
        const mine = ++modelToken
        const nb = await loadBase(def)
        if (disposed || mine !== modelToken) { disposeTree(nb.root); return }
        if (base) { base.mixer.stopAllAction(); scene.remove(base.root); disposeTree(base.root); base.mask.dispose() }
        for (const a of Object.values(extras.attire)) a?.mask?.dispose()
        extras.helmet = null; extras.helmetId = null; extras.attire = {}
        base = nb; scene.add(nb.root); rigObj.modelId = def.id
      }
      applyKit(look.kit)
      await setHelmet(look.helmet)
      for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) await setAttire(s, look.attire[s])
      applyVisibility()
    },
    play,
    playClip,
    setLocked: (l) => { renderer.toneMappingExposure = l ? 0.55 : 1.05; dirty = true },
    dispose: () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io?.disconnect(); canvas.removeEventListener('dblclick', reset)
      controls.stopListenToKeyEvents(); controls.dispose()
      if (base) { base.mixer.stopAllAction(); disposeTree(base.root); base.mask.dispose() }
      shadow.geometry.dispose(); (shadow.material as import('three').Material).dispose(); shadowTex.dispose(); envRT.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove()
    }
  }
  const loop = (now: number) => {
    if (disposed) return
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now
    if (document.hidden || !visible) return
    if (animating && base) {
      base.mixer.update(dt); dirty = true
      // idle auto-cycle: after one full loop (min 6 s) of an idle, cross-fade to the next idle
      if (idleT >= 0 && idleClip && current && current.getClip().name === idleClip) { idleT += dt; if (idleT > idleHold(idleClip) && IDLE_CLIPS.length > 1) startIdle(IDLE_CROSSFADE) }
    }
    if (controls.update(dt) || dirty) { renderer.render(scene, camera); dirty = false }
  }
  raf = requestAnimationFrame(loop)
  return rigObj
}
