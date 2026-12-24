/// <reference types="vite/client" />
// v1.4.9 interactive 3D driver (three.js, bundled assets only). Liam's Meshy driver models on the Mixamo skeleton:
// drag to rotate, scroll to zoom, double-click to reset. Plays a one-shot moment (greet on reveal, celebrate on unlock,
// victory after a win) that settles into the idle loop. Reduced motion (OS setting or the app's own) = a static pose,
// nothing autoplays. Modular attire: the model's own kit is split into Slot_<slot> meshes; a livery helmet mounts on the
// HelmetMount node (Head bone), racewear recolours a slot through a mask, and attire GLBs on the same skeleton bind by bone name.
import { useEffect, useRef, useState } from 'react'
import { useCalm } from '../../lib/motion'
import { disposeObject3D, disposeRenderer } from '../../lib/threeDispose'
import { slotScale } from '@shared/attire/attireFit'
import {
  ATTIRE_RECOLOUR, DRIVER_CAMERA, DRIVER_CLIPS, EMOTE_CROSSFADE, HELMET_FIT, HELMET_HEAD_SHRINK, HELMET_MOUNT_NODE, IDLE_CLIPS, IDLE_CROSSFADE, helmetShown, idleHold, nextIdle, attireMaskFile, WEBGL_FALLBACK_NOTE, boneKey, clipFor, driverModelById, driverMotion, kitColours, modelFor, slotMeshName, slotVisibility, viewerMode,
  type AttireSlot, type DriverModelDef, type DriverMoment, type WearSlot
} from '@shared/career'
import { glbUrl as helmetGlbUrl, studioEnvironment, webglAvailable } from './HelmetViewer'
import { CUSTOM_FILE_PREFIX, catalogToWearItems, setCustomWearItems, type CatalogItem } from '@shared/career'

const assets = import.meta.glob('../../assets/drivers3d/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const driverAsset = (file: string) => assets[`../../assets/drivers3d/${file}`]
const attireGlbs = import.meta.glob('../../assets/attire3d/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** Bundled attire files (<slot>_<name>.glb in assets/attire3d), keyed by file name. */
export const ATTIRE_FILES: Record<string, string> = Object.fromEntries(Object.entries(attireGlbs).map(([k, v]) => [k.split('/').pop()!, v]))
/** grok/apex-sim-coach-FIX: files sent from the wardrobe tool override the bundled piece of the same name. */
export async function loadWardrobeOverrides(): Promise<number> {
  const list = await (window as unknown as { apex?: { wardrobe?: { list: () => Promise<{ name: string; url: string }[]> } } }).apex?.wardrobe?.list().catch(() => []) ?? []
  for (const item of list) ATTIRE_FILES[item.name] = item.url
  // Apex Wardrobe Creator items: register their full-detail GLBs and remember the published listings for the shop
  const custom = await (window as unknown as { apex?: { customStore?: { list: () => Promise<CatalogItem[]> } } }).apex?.customStore?.list().catch(() => []) ?? []
  for (const it of custom) ATTIRE_FILES[CUSTOM_FILE_PREFIX + it.glbFile] = 'apexcustom://store/' + it.glbFile
  setCustomWearItems(catalogToWearItems(custom))
  return list.length + custom.length
}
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
  /** Apex Wardrobe Creator helmet / paddock-wear items worn on top (custom-store file keys). */
  customExtras?: string[]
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
  // Phase 2 (B5): the app-wide reduced-motion rule (OS setting or Settings → Reduce motion)
  const reduce = useCalm()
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

  useEffect(() => { loadWardrobeOverrides().then((n) => { if (n) rig.current?.setLook(lookIn) }).catch(() => {}) }, [])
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
      {mode === '3d' && <button type="button" className="btn sm" data-testid="driver-photo" onClick={() => {
        const canvas = host.current?.querySelector('canvas')
        if (!canvas) return
        const data = canvas.toDataURL('image/png')
        ;(window as unknown as { apex?: { career?: { saveDriverShot?: (d: string) => Promise<string | null> } } }).apex?.career?.saveDriverShot?.(data).then((p) => { if (p) window.dispatchEvent(new CustomEvent('apex-driver-shot', { detail: p })) })
      }} style={{ position: 'absolute', right: 10, top: 10, background: 'rgba(8,6,6,0.72)', fontSize: 11 }}>Take photo</button>}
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
  disposeObject3D(env as unknown as Parameters<typeof disposeObject3D>[0]); pmrem.dispose()
  const key = new T.DirectionalLight(0xfff3e8, 1.05); key.position.set(-3, 5, 4); key.castShadow = false; scene.add(key)
  const fill = new T.DirectionalLight(0xc8d4e8, 0.35); fill.position.set(3, 2, -2); scene.add(fill)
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
  let base: { def: DriverModelDef; root: O3; mixer: import('three').AnimationMixer; clips: import('three').AnimationClip[]; bones: import('three').Bone[]; mask: import('three').Texture; mats: Partial<Record<WearSlot, { mat: import('three').MeshStandardMaterial; u: Record<string, { value: unknown }> }>>; neckU: { uNeckOnly: { value: number } } } | null = null
  type RC = { mat: import('three').MeshStandardMaterial; u: Record<string, { value: unknown }> }
  const extras: { helmet: O3 | null; attire: Partial<Record<WearSlot, { file: string; meshes: O3[]; rc: RC[]; mask?: import('three').Texture }>>; helmetId: string | null; kit: DriverLook['kit'] } = { helmet: null, attire: {}, helmetId: null, kit: {} }
  // Phase 2 (B5): one shared disposer for geometry, materials and textures (src/renderer/src/lib/threeDispose.ts)
  const disposeTree = (o: O3) => { disposeObject3D(o as unknown as Parameters<typeof disposeObject3D>[0]) }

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
    // v1.5.10: when a 3D overall is worn the base suit mesh is hidden EXCEPT its neck (the fireproof under-layer collar), so the
    // driver never has a missing neck / jagged head border showing inside the overall's collar. Measured in bind (rest) space.
    root.updateMatrixWorld(true)
    const neckBone = bones.find((b) => boneKey(b.name) === 'neck'); const np = new T.Vector3()
    if (neckBone) neckBone.getWorldPosition(np)
    const suitMesh = root.getObjectByName(slotMeshName('suit')) as import('three').SkinnedMesh | undefined
    // the GLB is meshopt-quantized (KHR_mesh_quantization): the raw position attribute is normalised, and the dequantisation lives
    // in the inverse bind matrices. Rebuild the true rest-pose world transform of the attribute so the neck test is in metres.
    const bindXf = new T.Matrix4()
    if (suitMesh?.isSkinnedMesh && suitMesh.skeleton?.bones.length) {
      const b0 = suitMesh.skeleton.bones[0]!, inv0 = suitMesh.skeleton.boneInverses[0]!
      bindXf.copy(suitMesh.matrixWorld).multiply(suitMesh.bindMatrixInverse).multiply(b0.matrixWorld).multiply(inv0).multiply(suitMesh.bindMatrix)
    } else if (suitMesh) bindXf.copy(suitMesh.matrixWorld)
    const neckU = { uNeckOnly: { value: 0 }, uNeck: { value: new T.Vector4(np.x, np.y - 0.24, np.z, 0.24) }, uBindXf: { value: bindXf } }
    if (suitMesh && mats.suit && neckBone) {
      const m = mats.suit.mat; const prev = m.onBeforeCompile
      m.onBeforeCompile = (sh, r) => {
        prev.call(m, sh, r); Object.assign(sh.uniforms, neckU)
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBindPos; uniform mat4 uBindXf;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBindPos = (uBindXf * vec4(position, 1.0)).xyz;')
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBindPos; uniform float uNeckOnly; uniform vec4 uNeck;')
          .replace('void main() {', 'void main() {\n  if (uNeckOnly > 0.5 && (vBindPos.y < uNeck.y || length(vBindPos.xz - uNeck.xz) > uNeck.w)) discard;')
      }
      m.customProgramCacheKey = () => 'apex-recolour-neck'
    }
    const mixer = new T.AnimationMixer(root)
    mixer.addEventListener('finished', () => { const m = get(); if (!m.reduce) startIdle(EMOTE_CROSSFADE + 0.1) })
    return { def, root, mixer, clips: gltf.animations, bones, mask, mats, neckU }
  }

  const setVisible = (name: string, v: boolean) => { const n = base?.root.getObjectByName(name); if (n) n.visible = v }
  const applyVisibility = () => {
    const worn: Partial<Record<AttireSlot, boolean>> = { helmet: !!extras.helmet }
    for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) worn[s] = !!extras.attire[s]
    for (const [n, v] of Object.entries(slotVisibility(worn))) setVisible(n, v)
    // Face lives on DriverBody. Keep the head (above the neck) so the face texture shows with the helmet off.
    // Discard the rest of the body when an overall is worn, so skin does not poke through. The suit collar covers the neck.
    setVisible('DriverBody', true)
    const body = base?.root.getObjectByName('DriverBody') as import('three').Mesh | undefined
    if (body?.isMesh && base) {
      const mat = body.material as import('three').MeshStandardMaterial
      if (mat.map) {
        mat.map.colorSpace = T.SRGBColorSpace
        mat.map.anisotropy = 16
        mat.map.generateMipmaps = true
        mat.map.minFilter = T.LinearMipmapLinearFilter
        mat.map.magFilter = T.LinearFilter
        // The face is many UV islands. Clamp so a sample on the atlas edge cannot wrap onto black.
        mat.map.wrapS = T.ClampToEdgeWrapping
        mat.map.wrapT = T.ClampToEdgeWrapping
        mat.map.needsUpdate = true
      }
      if (mat.normalMap) { mat.normalMap.wrapS = T.ClampToEdgeWrapping; mat.normalMap.wrapT = T.ClampToEdgeWrapping }
      mat.roughness = 0.55; mat.metalness = 0.0
      const neckU = base.neckU
      if (!mat.userData.headOnly) {
        mat.userData.headOnly = true
        const prev = mat.onBeforeCompile
        mat.onBeforeCompile = (sh, r) => {
          prev.call(mat, sh, r); Object.assign(sh.uniforms, neckU)
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBindPos; uniform mat4 uBindXf;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBindPos = (uBindXf * vec4(position, 1.0)).xyz;')
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBindPos; uniform float uNeckOnly; uniform vec4 uNeck;')
            .replace('void main() {', 'void main() {\n  if (uNeckOnly > 0.5 && vBindPos.y < 1.18) discard;')
        }
        mat.customProgramCacheKey = () => 'apex-body-head'
        mat.needsUpdate = true
      }
    }
    if (base) { base.neckU.uNeckOnly.value = worn.suit ? 1 : 0; if (worn.suit) setVisible(slotMeshName('suit'), true) }
    applyHeadShrink()
    dirty = true
  }
  /** v1.5.10: shrink the head inside a worn helmet (re-applied after every mixer update, since clips key the Head bone's scale). */
  let headBone: import('three').Object3D | null = null
  const applyHeadShrink = () => {
    if (!base) return
    if (!headBone || !headBone.parent) headBone = base.root.getObjectByName(HELMET_MOUNT_NODE)?.parent ?? null
    if (headBone) headBone.scale.setScalar(extras.helmet ? HELMET_HEAD_SHRINK : 1)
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
      if (fit) {
        // v1.5.10: true-size helmet. The head bone is shrunk by HELMET_HEAD_SHRINK while a helmet is on (the head is hidden inside
        // the shell), so compensate the mount's local transform: F' = M^-1 * S(1/k) * M * F keeps the helmet exactly where fitted.
        g.scene.scale.setScalar(fit.scale); g.scene.position.set(...fit.position); g.scene.rotation.set(0, fit.rotationY, 0); g.scene.updateMatrix()
        mount.updateMatrix()
        const M = mount.matrix.clone(); const k = 1 / HELMET_HEAD_SHRINK
        const F2 = M.clone().invert().multiply(new T.Matrix4().makeScale(k, k, k)).multiply(M).multiply(g.scene.matrix)
        F2.decompose(g.scene.position, g.scene.quaternion, g.scene.scale)
      }
      extras.helmet = g.scene; mount.add(g.scene)
    }
    applyVisibility()
  }
  /** Bind an attire GLB's skinned meshes to the driver's skeleton by bone name (mixamorig names; prefixes ignored). */
  // v1.5.10: every request for a slot gets a token; a load that finishes after a newer request is thrown away, so a stale
  // overall can never be left bound on top of the body (the 1.5.9 "suit still showing with nothing equipped" bug).
  // Apex Wardrobe Creator helmet / paddock items worn on top of the kit: skinned GLBs rebound to this driver's bones by name
  // (finger bones this driver lacks fold into the matching hand).
  let customExtraMeshes: { file: string; meshes: O3[] }[] = []
  let customExtraReq = 0
  const setCustomExtras = async (files: string[]) => {
    if (!base) return
    const key = files.join('|')
    if (key === customExtraMeshes.map((x) => x.file).join('|')) return
    const req = ++customExtraReq
    for (const x of customExtraMeshes) for (const m of x.meshes) { m.parent?.remove(m); disposeTree(m) }
    customExtraMeshes = []
    const byKey = new Map(base.bones.map((b) => [boneKey(b.name), b]))
    const resolve = (name: string) => {
      const k = boneKey(name)
      const direct = byKey.get(k)
      if (direct) return direct
      const side = k.startsWith('left') ? 'lefthand' : k.startsWith('right') ? 'righthand' : ''
      if (side && /hand(index|middle|ring|pinky|thumb)/.test(k)) return byKey.get(side)
      return undefined
    }
    for (const file of files) {
      const url = ATTIRE_FILES[file]
      if (!url) continue
      try {
        const g = await loader.loadAsync(url)
        if (disposed || req !== customExtraReq) { disposeTree(g.scene); return }
        const found: import('three').SkinnedMesh[] = []
        g.scene.traverse((o) => { const m = o as import('three').SkinnedMesh; if (m.isSkinnedMesh) found.push(m) })
        const meshes: O3[] = []
        const parent = base.root.getObjectByName('Driver') ?? base.root
        for (const m of found) {
          const bones = m.skeleton.bones.map((b) => resolve(b.name) ?? byKey.get('hips'))
          if (bones.some((b) => !b)) continue
          m.bind(new T.Skeleton(bones as import('three').Bone[], m.skeleton.boneInverses.map((x) => x.clone())), m.bindMatrix.clone())
          m.frustumCulled = false
          meshes.push(m)
        }
        for (const m of meshes) parent.add(m)
        customExtraMeshes.push({ file, meshes })
      } catch (e) { console.warn('[driver-3d] custom item failed to load', file, e) }
    }
  }
  const attireReq: Partial<Record<WearSlot, number>> = {}
  const setAttire = async (slot: WearSlot, file: string | undefined) => {
    if (!base) return
    const req = (attireReq[slot] = (attireReq[slot] ?? 0) + 1)   // bump FIRST: also cancels a load still in flight for this slot
    const cur = extras.attire[slot]
    if (cur ? cur.file === file : !file) return
    if (cur) { for (const m of cur.meshes) { m.parent?.remove(m); disposeTree(m) } cur.mask?.dispose(); delete extras.attire[slot] }
    const url = file ? ATTIRE_FILES[file] : undefined
    if (url) {
      const g = await loader.loadAsync(url)
      if (disposed || req !== attireReq[slot]) { disposeTree(g.scene); return }
      const byKey = new Map(base.bones.map((b) => [boneKey(b.name), b]))
      const meshes: O3[] = []
      const parent = base.root.getObjectByName('Driver') ?? base.root
      g.scene.updateMatrixWorld(true)
      // Collect first. Reparenting inside traverse removes the mesh from its old parent and leaves a hole the walk then steps on.
      const found: import('three').SkinnedMesh[] = []
      g.scene.traverse((o) => { const m = o as import('three').SkinnedMesh; if (m.isSkinnedMesh) found.push(m) })
      for (const m of found) {
        const bones = m.skeleton.bones.map((b) => byKey.get(boneKey(b.name)))
        if (bones.some((b) => !b)) { console.warn(`[driver-3d] ${file}: bones missing on this driver, skipped`); continue }
        m.bind(new T.Skeleton(bones as import('three').Bone[], m.skeleton.boneInverses.map((x) => x.clone())), m.bindMatrix.clone())
        m.frustumCulled = false
        // grok/apex-sim-coach-FIX: small outward bias so clothing sits just off the body instead of z-fighting through it.
        // Boots and gloves are low-poly source meshes (720 / 974 verts). A slight scale-out hides the ankle and wrist gaps
        // without stretching the suit. Suit stays at 1.0.
        const mat = m.material as import('three').MeshStandardMaterial
        if (mat?.isMaterial) {
          mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -1
          mat.roughness = slot === 'suit' ? 0.55 : 0.7
          mat.metalness = 0.02
        }
        const k = slotScale(slot) // ATTIRE_SLOT_SCALE: boots 1.04, gloves 1.03, suit 1 (src/shared/attire/attireFit.ts)
        if (k !== 1) m.scale.setScalar(k)
        meshes.push(m)
      }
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
      if (a) { a.reset(); a.play(); base.mixer.update(0); applyHeadShrink(); a.paused = true; current = a }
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
  // v1.5.10: looks apply strictly one after another (a fast run of try-ons can no longer interleave two loads of one slot)
  let lookChain: Promise<void> = Promise.resolve()
  const setLookNow = async (look: DriverLook) => {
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
      await setCustomExtras(look.customExtras ?? [])
      applyVisibility()
  }
  const rigObj: Rig & { modelId?: string } = {
    modelId: undefined,
    setLook: (look) => (lookChain = lookChain.catch(() => undefined).then(() => setLookNow(look))),
    play,
    playClip,
    setLocked: (l) => { renderer.toneMappingExposure = l ? 0.55 : 1.05; dirty = true },
    dispose: () => {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); io?.disconnect(); canvas.removeEventListener('dblclick', reset)
      controls.stopListenToKeyEvents(); controls.dispose()
      if (base) { base.mixer.stopAllAction(); disposeTree(base.root); base.mask.dispose() }
      shadow.geometry.dispose(); (shadow.material as import('three').Material).dispose(); shadowTex.dispose(); envRT.dispose(); disposeRenderer(renderer); canvas.remove()
    }
  }
  const loop = (now: number) => {
    if (disposed) return
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now
    if (document.hidden || !visible) return
    if (animating && base) {
      base.mixer.update(dt); applyHeadShrink(); dirty = true
      // idle auto-cycle: after one full loop (min 6 s) of an idle, cross-fade to the next idle
      if (idleT >= 0 && idleClip && current && current.getClip().name === idleClip) { idleT += dt; if (idleT > idleHold(idleClip) && IDLE_CLIPS.length > 1) startIdle(IDLE_CROSSFADE) }
    }
    if (controls.update(dt) || dirty) { renderer.render(scene, camera); dirty = false }
  }
  raf = requestAnimationFrame(loop)
  // screenshot-mode only (APEX_SCREENSHOT=1): close-up camera + freeze-frame hooks for the zoomed-in WebGL verification shots
  const w = window as unknown as Record<string, unknown> & { apex?: { screenshotMode?: boolean } }
  if (w.apex?.screenshotMode) {
    w.__apexDriverCam = (o: { target: [number, number, number]; dist: number; az: number; el: number }) => {
      controls.minDistance = 0.2; controls.minPolarAngle = 0.01; controls.maxPolarAngle = Math.PI - 0.01; controls.enableDamping = false
      const a = (o.az * Math.PI) / 180, e = (o.el * Math.PI) / 180
      controls.target.set(...o.target)
      camera.position.set(o.target[0] + o.dist * Math.cos(e) * Math.sin(a), o.target[1] + o.dist * Math.sin(e), o.target[2] + o.dist * Math.cos(e) * Math.cos(a))
      camera.lookAt(...o.target); controls.update(); dirty = true
    }
    w.__apexDriverFreeze = (clip: string, t: number) => {
      const a = action(clip); if (!base || !a) return false
      base.mixer.stopAllAction(); a.reset(); a.setLoop(T.LoopRepeat, Infinity); a.play(); base.mixer.setTime(t); applyHeadShrink(); a.paused = true
      current = a; idleT = -1; animating = false; dirty = true; return true
    }
    w.__apexDriverSetVisible = (name: string, v: boolean) => { setVisible(name, v); dirty = true }
    w.__apexDriverInfo = () => ({ attire: Object.fromEntries(Object.entries(extras.attire).map(([k, v]) => [k, v?.file])), helmet: extras.helmetId, meshes: base ? (() => { const n: string[] = []; base.root.traverse((o) => { if ((o as import('three').Mesh).isMesh) n.push(o.name + (o.visible ? '' : '(hidden)')) }); return n })() : [] })
  }
  return rigObj
}
