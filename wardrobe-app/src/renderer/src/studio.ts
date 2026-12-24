// Apex Wardrobe Creator — Three.js studio: driver, clothing components, rigging, baking, animation, guides and export.
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { disposeObject3D, disposeRenderer } from './threeDispose'
import { loadModelFiles, meshStats, type InFile, type LoadedModel } from './loaders'
import { boneKey, detectSlot, slotBone, SIZE_PRESETS, type ComponentSpec, type RigMode, type SizePreset, type Slot, type Vec3 } from '../../shared/wardrobe'
import { transferSkinWeights, cleanWeights, rigidWeights, guessUnitScale } from '../../shared/rigmath'

export type Lighting = 'showroom' | 'paddock' | 'garage' | 'inspect'
export type GizmoMode = 'translate' | 'rotate' | 'scale'
export type CameraPreset = 'front' | 'side' | 'back' | 'three-quarter' | 'head'

export interface Component {
  id: string
  name: string
  slot: Slot
  bone: string
  rigMode: RigMode
  sizePreset: SizePreset
  sourceFile: string
  mirrored: boolean
  baked: boolean
  /** user transform node: holder (bone child or root child) → node → content */
  holder: THREE.Group
  node: THREE.Group
  content: THREE.Object3D
  skinned: THREE.SkinnedMesh[]
  visible: boolean
}

export interface StudioEvents { onChange: () => void; onSelect: (id: string | null) => void; onTime: (t: number, d: number) => void }

const DEG = 180 / Math.PI, RAD = Math.PI / 180
const SLOT_TARGET: Record<Slot, { height?: number; width?: number }> = {
  helmet: { height: 0.33 }, visor: { width: 0.27 }, suit: { height: 1.55 }, gloves: { height: 0.27 }, boots: { height: 0.30 },
  cap: { width: 0.24 }, paddock: { height: 0.75 }, accessory: {}
}

let uid = 0

export class Studio {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  orbit: OrbitControls
  gizmo: TransformControls
  driver: THREE.Object3D | null = null
  driverName = ''
  skeleton: THREE.Skeleton | null = null
  bones: THREE.Bone[] = []
  bodyMeshes: THREE.SkinnedMesh[] = []
  driverHeight = 1.8
  components: Component[] = []
  selected: string | null = null
  mixer: THREE.AnimationMixer | null = null
  clips: THREE.AnimationClip[] = []
  action: THREE.AnimationAction | null = null
  currentClip = ''
  playing = false
  loop = true
  speed = 1
  reduceMotion = false
  grid: THREE.Group = new THREE.Group()
  ruler: THREE.Group = new THREE.Group()
  skeletonHelper: THREE.SkeletonHelper | null = null
  boxes: THREE.Group = new THREE.Group()
  boneMarkers: THREE.Group = new THREE.Group()
  lights = new THREE.Group()
  lighting: Lighting = 'showroom'
  showGrid = true
  showRuler = true
  showSkeleton = false
  showBoxes = false
  showBones = false
  wireframe = false
  turntable = false
  snap = false
  highlightBone: string | null = null
  private raf = 0
  private clock = new THREE.Clock()
  private disposed = false
  private undoStack: string[] = []
  private redoStack: string[] = []
  private dragBefore: string | null = null
  private pmrem: THREE.PMREMGenerator
  private envTex: THREE.Texture

  constructor(public canvas: HTMLCanvasElement, public ev: StudioEvents) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100)
    this.camera.position.set(1.9, 1.25, 2.6)
    this.orbit = new OrbitControls(this.camera, canvas)
    this.orbit.target.set(0, 0.95, 0)
    this.orbit.enableDamping = true
    this.orbit.dampingFactor = 0.08
    this.orbit.maxDistance = 12
    this.gizmo = new TransformControls(this.camera, canvas)
    this.gizmo.setSize(0.85)
    this.scene.add(this.gizmo.getHelper())
    this.gizmo.addEventListener('dragging-changed', (e) => {
      this.orbit.enabled = !(e as unknown as { value: boolean }).value
      if ((e as unknown as { value: boolean }).value) this.dragBefore = this.snapshot()
      else if (this.dragBefore) { this.pushUndo(this.dragBefore); this.dragBefore = null }
    })
    this.gizmo.addEventListener('objectChange', () => { const c = this.selectedComponent(); if (c) c.sizePreset = c.sizePreset; this.ev.onChange() })
    this.pmrem = new THREE.PMREMGenerator(this.renderer)
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environment = this.envTex
    this.scene.add(this.lights, this.grid, this.ruler, this.boxes, this.boneMarkers)
    this.buildGrid()
    this.buildRuler()
    this.setLighting('showroom')
    this.resize()
    canvas.addEventListener('pointerdown', this.onPointerDown)
    this.loop_render()
  }

  // ───────────────────────────── scene setup
  private buildGrid() {
    const minor: number[] = [], major: number[] = []
    const half = 2
    for (let i = -20; i <= 20; i++) {
      const v = i / 10
      const arr = i % 10 === 0 ? major : minor
      arr.push(-half, 0, v, half, 0, v, v, 0, -half, v, 0, half)
    }
    const mk = (pts: number[], color: number, opacity: number) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
      return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity }))
    }
    this.grid.add(mk(minor, 0x5a4a44, 0.45), mk(major, 0x9a847a, 0.8))
    const axis = (pts: number[], color: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return new THREE.Line(g, new THREE.LineBasicMaterial({ color })) }
    this.grid.add(axis([-half, 0.001, 0, half, 0.001, 0], 0xe23b2f)) // X red
    this.grid.add(axis([0, 0.001, -half, 0, 0.001, half], 0x3b82f6)) // Z blue
    const up = axis([0, 0, 0, 0, 2.1, 0], 0x3ecf8e); this.grid.add(up) // Y green
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.ShadowMaterial({ opacity: 0.35 }))
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.001; floor.receiveShadow = true
    this.grid.add(floor)
  }

  private textSprite(text: string, color = '#f6f1ec', scale = 0.07) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64
    const ctx = c.getContext('2d')!
    ctx.font = '600 38px Inter, Segoe UI, sans-serif'; ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(text, 6, 34)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }))
    s.scale.set(scale * 4, scale, 1)
    return s
  }

  private buildRuler() {
    const x = -0.62
    const pts: number[] = [x, 0, -0.35, x, 2.0, -0.35]
    for (let cm = 0; cm <= 200; cm += 5) {
      const y = cm / 100
      const len = cm % 50 === 0 ? 0.09 : cm % 10 === 0 ? 0.055 : 0.028
      pts.push(x, y, -0.35, x + len, y, -0.35)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    this.ruler.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xf0b35a, transparent: true, opacity: 0.9 })))
    for (let cm = 0; cm <= 200; cm += 10) {
      const s = this.textSprite(cm + ' cm', cm % 50 === 0 ? '#ffd28a' : '#cbb8ae', cm % 50 === 0 ? 0.06 : 0.045)
      s.position.set(x + 0.1 + (cm % 50 === 0 ? 0.06 : 0.045) * 2, cm / 100, -0.35)
      this.ruler.add(s)
    }
  }

  setLighting(l: Lighting) {
    this.lighting = l
    disposeObject3D(this.lights); this.lights.clear()
    const add = (light: THREE.Light) => this.lights.add(light)
    if (l === 'showroom') {
      this.scene.background = new THREE.Color('#0f0c0b'); this.scene.environmentIntensity = 1
      add(new THREE.HemisphereLight(0xffffff, 0x33261f, 0.5))
      const key = new THREE.DirectionalLight(0xfff1e6, 2.4); key.position.set(2.5, 4, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = key.shadow.camera.bottom = -2; key.shadow.camera.right = key.shadow.camera.top = 2; add(key)
      const rim = new THREE.DirectionalLight(0xff6a4a, 1.2); rim.position.set(-3, 2.5, -3); add(rim)
    } else if (l === 'paddock') {
      this.scene.background = new THREE.Color('#8fb4d8'); this.scene.environmentIntensity = 1.2
      add(new THREE.HemisphereLight(0xd6e8ff, 0x6b6a55, 1.1))
      const sun = new THREE.DirectionalLight(0xfff6e0, 3); sun.position.set(-3, 6, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = sun.shadow.camera.bottom = -2; sun.shadow.camera.right = sun.shadow.camera.top = 2; add(sun)
    } else if (l === 'garage') {
      this.scene.background = new THREE.Color('#14161a'); this.scene.environmentIntensity = 0.7
      add(new THREE.HemisphereLight(0xbfd4ff, 0x202020, 0.35))
      for (const [x, c] of [[-1.5, 0xdfe9ff], [1.5, 0xdfe9ff]] as [number, number][]) { const s = new THREE.SpotLight(c, 60, 12, 0.6, 0.5); s.position.set(x, 4, 1.5); s.target.position.set(0, 1, 0); this.lights.add(s, s.target) }
      const warm = new THREE.PointLight(0xff9a4a, 8, 6); warm.position.set(0, 1, -1.8); add(warm)
    } else {
      this.scene.background = new THREE.Color('#1a1a1a'); this.scene.environmentIntensity = 0.9
      add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2))
    }
    this.applyWireframe()
  }

  private applyWireframe() {
    const on = this.wireframe || this.lighting === 'inspect'
    const visit = (root: THREE.Object3D | null) => root?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const mm of Array.isArray(m.material) ? m.material : [m.material]) if (mm && 'wireframe' in mm) (mm as THREE.MeshStandardMaterial).wireframe = on })
    visit(this.driver)
    for (const c of this.components) visit(c.content)
  }

  setWireframe(v: boolean) { this.wireframe = v; this.applyWireframe() }
  setGrid(v: boolean) { this.showGrid = v; this.grid.visible = v }
  setRuler(v: boolean) { this.showRuler = v; this.ruler.visible = v }
  setSkeleton(v: boolean) { this.showSkeleton = v; if (this.skeletonHelper) this.skeletonHelper.visible = v }
  setBoneMarkers(v: boolean) { this.showBones = v; this.boneMarkers.visible = v }
  setBoxes(v: boolean) { this.showBoxes = v; this.boxes.visible = v }
  setTurntable(v: boolean) { this.turntable = v }
  setSnap(v: boolean) { this.snap = v; this.gizmo.setTranslationSnap(v ? 0.005 : null); this.gizmo.setRotationSnap(v ? 5 * RAD : null); this.gizmo.setScaleSnap(v ? 0.01 : null) }
  setGizmoMode(m: GizmoMode) { this.gizmo.setMode(m) }
  setReduceMotion(v: boolean) { this.reduceMotion = v; if (v) this.pause(); this.orbit.enableDamping = !v }

  cameraPreset(p: CameraPreset) {
    const t = new THREE.Vector3(0, this.driverHeight * 0.52, 0)
    const d = this.driverHeight * 1.75
    const pos: Record<CameraPreset, THREE.Vector3> = {
      front: new THREE.Vector3(0, t.y, d), back: new THREE.Vector3(0, t.y, -d), side: new THREE.Vector3(d, t.y, 0),
      'three-quarter': new THREE.Vector3(d * 0.66, t.y + 0.25, d * 0.72), head: new THREE.Vector3(0.25, this.driverHeight * 0.93, 0.75)
    }
    const target = p === 'head' ? new THREE.Vector3(0, this.driverHeight * 0.9, 0) : t
    this.camera.position.copy(pos[p]); this.orbit.target.copy(target); this.orbit.update()
  }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
  }

  private loop_render = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop_render)
    const dt = Math.min(this.clock.getDelta(), 0.1)
    if (this.mixer && this.playing) { this.mixer.update(dt * this.speed); if (this.action) this.ev.onTime(this.action.time, this.action.getClip().duration) }
    if (this.turntable && !this.reduceMotion) { const a = dt * 0.5; const off = this.camera.position.clone().sub(this.orbit.target); off.applyAxisAngle(new THREE.Vector3(0, 1, 0), a); this.camera.position.copy(this.orbit.target).add(off) }
    this.orbit.update()
    if (this.showBoxes) this.updateBoxes()
    if (this.showBones) this.updateBoneMarkers()
    this.renderer.render(this.scene, this.camera)
  }

  private updateBoxes() {
    disposeObject3D(this.boxes); this.boxes.clear()
    for (const c of this.components) if (c.visible) { const h = new THREE.BoxHelper(c.node, c.id === this.selected ? 0xffb347 : 0x7aa2ff); this.boxes.add(h) }
    if (this.driver) this.boxes.add(new THREE.BoxHelper(this.driver, 0x55aa88))
  }

  private boneMarkerMeshes = new Map<string, THREE.Mesh>()
  private updateBoneMarkers() {
    if (!this.boneMarkerMeshes.size) {
      for (const b of this.bones) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd28a, depthTest: false })); m.renderOrder = 10; m.userData.bone = b.name; this.boneMarkers.add(m); this.boneMarkerMeshes.set(b.name, m) }
    }
    const p = new THREE.Vector3()
    for (const b of this.bones) { const m = this.boneMarkerMeshes.get(b.name)!; b.getWorldPosition(p); m.position.copy(p); (m.material as THREE.MeshBasicMaterial).color.set(this.highlightBone === b.name ? 0xff3b2f : 0xffd28a); m.scale.setScalar(this.highlightBone === b.name ? 1.8 : 1) }
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || this.gizmo.dragging) return
    const r = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera)
    if (this.showBones) {
      const hit = ray.intersectObjects([...this.boneMarkerMeshes.values()], false)[0]
      if (hit) { this.highlightBone = hit.object.userData.bone as string; this.ev.onChange(); return }
    }
    const objs = this.components.filter((c) => c.visible).map((c) => c.node)
    const hits = ray.intersectObjects(objs, true)
    const start = { x: e.clientX, y: e.clientY }
    const up = (u: PointerEvent) => {
      this.canvas.removeEventListener('pointerup', up)
      if (Math.hypot(u.clientX - start.x, u.clientY - start.y) > 4) return
      const h = hits.find((x) => x.object.visible)
      if (!h) return
      let o: THREE.Object3D | null = h.object
      while (o && !this.components.some((c) => c.node === o)) o = o.parent
      const c = this.components.find((x) => x.node === o)
      if (c) this.select(c.id)
    }
    this.canvas.addEventListener('pointerup', up)
  }

  // ───────────────────────────── driver
  async loadDriver(name: string, files: InFile[]): Promise<{ bones: number; clips: string[]; vertices: number }> {
    const m = await loadModelFiles(name, files)
    return this.setDriver(m)
  }

  setDriver(m: LoadedModel) {
    if (this.driver) { this.stop(); this.mixer?.stopAllAction(); disposeObject3D(this.driver); this.scene.remove(this.driver) }
    if (this.skeletonHelper) { this.scene.remove(this.skeletonHelper); this.skeletonHelper = null }
    for (const c of [...this.components]) this.removeComponent(c.id, false)
    disposeObject3D(this.boneMarkers); this.boneMarkers.clear(); this.boneMarkerMeshes.clear()
    const root = m.root
    root.updateMatrixWorld(true)
    this.bones = []
    this.bodyMeshes = []
    root.traverse((o) => {
      const b = o as THREE.Bone; if (b.isBone) this.bones.push(b)
      const s = o as THREE.SkinnedMesh; if (s.isSkinnedMesh) this.bodyMeshes.push(s)
      const mesh = o as THREE.Mesh
      if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false }
    })
    this.skeleton = this.bodyMeshes[0]?.skeleton ?? null
    // normalise: put feet on the floor, centred
    const box = new THREE.Box3().setFromObject(root)
    const size = box.getSize(new THREE.Vector3())
    const unit = guessUnitScale(Math.max(size.x, size.y, size.z))
    if (unit.scale !== 1) root.scale.multiplyScalar(unit.scale)
    root.updateMatrixWorld(true)
    const box2 = new THREE.Box3().setFromObject(root)
    root.position.y -= box2.min.y
    root.position.x -= (box2.min.x + box2.max.x) / 2
    root.position.z -= (box2.min.z + box2.max.z) / 2
    root.updateMatrixWorld(true)
    this.driverHeight = box2.max.y - box2.min.y
    this.driver = root
    this.driverName = m.name
    this.scene.add(root)
    if (this.bones.length) {
      this.skeletonHelper = new THREE.SkeletonHelper(root)
      this.skeletonHelper.visible = this.showSkeleton
      this.scene.add(this.skeletonHelper)
    }
    this.mixer = new THREE.AnimationMixer(root)
    this.clips = [...m.animations]
    this.applyWireframe()
    const first = this.clips.find((c) => /running/i.test(c.name)) ?? this.clips[0]
    if (first) { this.playClip(first.name); if (this.reduceMotion) this.pause() }
    this.cameraPreset('three-quarter')
    this.ev.onChange()
    return { bones: this.bones.length, clips: this.clips.map((c) => c.name), vertices: meshStats(root).vertexCount }
  }

  bone(name: string): THREE.Bone | undefined { const k = boneKey(name); return this.bones.find((b) => boneKey(b.name) === k) }
  boneTree(): { name: string; parent: string | null; depth: number }[] {
    const out: { name: string; parent: string | null; depth: number }[] = []
    const walk = (b: THREE.Bone, depth: number) => { out.push({ name: b.name, parent: (b.parent as THREE.Bone)?.isBone ? b.parent!.name : null, depth }); for (const ch of b.children) if ((ch as THREE.Bone).isBone) walk(ch as THREE.Bone, depth + 1) }
    for (const b of this.bones) if (!(b.parent as THREE.Bone)?.isBone) walk(b, 0)
    return out
  }

  // ───────────────────────────── components
  selectedComponent() { return this.components.find((c) => c.id === this.selected) ?? null }

  select(id: string | null) {
    this.selected = id
    const c = this.selectedComponent()
    if (c && c.rigMode === 'bone-attach') this.gizmo.attach(c.node)
    else if (c && c.rigMode === 'skinned') this.gizmo.attach(c.node)
    else this.gizmo.detach()
    this.ev.onSelect(id)
    this.ev.onChange()
  }

  async addFromFiles(bundleName: string, files: InFile[], slotHint?: Slot): Promise<Component> {
    const m = await loadModelFiles(bundleName, files)
    return this.addComponent(m, slotHint ?? detectSlot(bundleName + ' ' + m.name))
  }

  addComponent(m: LoadedModel, slot: Slot): Component {
    if (!this.driver) throw new Error('Load a driver first.')
    this.pushUndo()
    const content = m.root
    // drop imported armatures' helpers etc. keep meshes
    content.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) { mesh.castShadow = true; mesh.frustumCulled = false } })
    const holder = new THREE.Group(); holder.name = 'holder'
    const node = new THREE.Group(); node.name = 'fit'
    holder.add(node); node.add(content)
    const comp: Component = { id: 'c' + (++uid), name: m.name, slot, bone: slotBone(slot), rigMode: 'bone-attach', sizePreset: 'M', sourceFile: m.sourceFile, mirrored: false, baked: false, holder, node, content, skinned: [], visible: true }
    const bone = this.bone(comp.bone)
    if (bone && slot !== 'suit' && slot !== 'paddock') {
      // bone-local holder: follow the bone while keeping world axes at the bind pose
      this.attachHolderToBone(holder, bone)
    } else this.scene.add(holder)
    this.components.push(comp)
    const preSkinned: THREE.SkinnedMesh[] = []
    content.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && m.skeleton?.bones.some((b) => /mixamo|hips|spine/i.test(b.name))) preSkinned.push(m) })
    if (preSkinned.length && this.bodyMeshes.length) {
      this.adoptSkinned(comp, preSkinned)
    } else {
      this.autoFit(comp, false)
      if (slot === 'suit' || slot === 'paddock' || slot === 'gloves' || slot === 'boots') { try { this.autoRig(comp, false) } catch { /* stays bone-attached */ } }
    }
    this.applyWireframe()
    this.select(comp.id)
    return comp
  }

  private attachHolderToBone(holder: THREE.Group, bone: THREE.Bone) {
    // holder sits at the bone origin and inherits the bone's animation, but its local axes are world axes in the bind pose
    bone.add(holder)
    bone.updateWorldMatrix(true, false)
    const bq = bone.getWorldQuaternion(new THREE.Quaternion())
    const bs = bone.getWorldScale(new THREE.Vector3())
    holder.quaternion.copy(bq).invert()
    holder.scale.set(1 / bs.x, 1 / bs.y, 1 / bs.z)
    holder.position.set(0, 0, 0)
    holder.updateWorldMatrix(true, true)
  }

  /** Clothing already skinned to a Mixamo skeleton (e.g. Apex attire GLBs): rebind it to this driver's skeleton. */
  private adoptSkinned(c: Component, meshes: THREE.SkinnedMesh[]) {
    const src = this.bodyMeshes[0]!
    this.toRestPose()
    c.content.updateWorldMatrix(true, true)
    const byKey = new Map(src.skeleton.bones.map((b, i) => [boneKey(b.name), i]))
    for (const m of meshes) {
      const remap = m.skeleton.bones.map((b) => {
        const direct = byKey.get(boneKey(b.name))
        if (direct !== undefined) return direct
        // finger bones (Apex driver_158 has them, the new 24-bone driver doesn't): fold into the matching hand
        const k = boneKey(b.name)
        const side = k.startsWith('left') ? 'lefthand' : k.startsWith('right') ? 'righthand' : ''
        if (side && /hand(index|middle|ring|pinky|thumb)/.test(k) && byKey.has(side)) return byKey.get(side)!
        let par = b.parent as THREE.Bone | null
        while (par) { const j = byKey.get(boneKey(par.name)); if (j !== undefined) return j; par = par.parent as THREE.Bone | null }
        return 0
      })
      const g = m.geometry.clone()
      // baked world placement of the imported bind pose → driver bind space
      m.skeleton.pose()
      m.updateWorldMatrix(true, false)
      const p = g.attributes.position!
      const arr = new Float32Array(p.count * 3)
      const v = new THREE.Vector3()
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z }
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3))
      const bindWorld = src.bindMatrix.clone().premultiply(src.matrixWorld)
      g.applyMatrix4(bindWorld.clone().invert())
      const si = g.attributes.skinIndex!
      const sj = new Uint16Array(si.count * 4)
      for (let i = 0; i < si.count; i++) { sj[i * 4] = remap[si.getX(i)]!; sj[i * 4 + 1] = remap[si.getY(i)]!; sj[i * 4 + 2] = remap[si.getZ(i)]!; sj[i * 4 + 3] = remap[si.getW(i)]! }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sj, 4))
      if (!g.attributes.skinWeight) continue
      const sw = g.attributes.skinWeight!
      const wf = new Float32Array(sw.count * 4)
      for (let i = 0; i < sw.count; i++) { wf[i * 4] = sw.getX(i); wf[i * 4 + 1] = sw.getY(i); wf[i * 4 + 2] = sw.getZ(i); wf[i * 4 + 3] = sw.getW(i) }
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wf, 4))
      if (g.attributes.normal) g.computeVertexNormals()
      g.computeBoundingBox(); g.computeBoundingSphere()
      const sm = new THREE.SkinnedMesh(g, m.material)
      sm.name = m.name
      sm.castShadow = true; sm.frustumCulled = false
      src.parent!.add(sm)
      sm.position.copy(src.position); sm.quaternion.copy(src.quaternion); sm.scale.copy(src.scale)
      sm.bind(src.skeleton, src.bindMatrix.clone())
      c.skinned.push(sm)
      m.visible = false
      m.userData.hiddenForSkin = true
    }
    c.rigMode = 'skinned'
    c.holder.visible = false
  }

  setSlot(c: Component, slot: Slot) { this.pushUndo(); c.slot = slot; this.ev.onChange() }

  /** Move a component to another bone, keeping its world placement. */
  attachToBone(c: Component, boneName: string, record = true) {
    const bone = this.bone(boneName)
    if (!bone) return
    if (record) this.pushUndo()
    if (c.rigMode === 'skinned') this.unskin(c)
    const world = c.node.matrixWorld.clone()
    c.bone = bone.name
    this.attachHolderToBone(c.holder, bone)
    this.setNodeWorld(c, world)
    c.rigMode = 'bone-attach'
    if (this.selected === c.id) this.gizmo.attach(c.node)
    this.ev.onChange()
  }

  private setNodeWorld(c: Component, world: THREE.Matrix4) {
    c.holder.updateWorldMatrix(true, false)
    const local = c.holder.matrixWorld.clone().invert().multiply(world)
    local.decompose(c.node.position, c.node.quaternion, c.node.scale)
    c.node.updateWorldMatrix(true, true)
  }

  snapToBone(c: Component) {
    const bone = this.bone(c.bone)
    if (!bone) return
    this.pushUndo()
    const bp = bone.getWorldPosition(new THREE.Vector3())
    const box = this.worldBox(c.node)
    const centre = box.getCenter(new THREE.Vector3())
    const delta = bp.sub(centre)
    const wp = c.node.getWorldPosition(new THREE.Vector3()).add(delta)
    c.node.parent!.updateWorldMatrix(true, false)
    c.node.position.copy(c.node.parent!.worldToLocal(wp))
    c.node.updateWorldMatrix(true, true)
    this.ev.onChange()
  }

  /** Auto-fit: fix units, scale to the slot's typical size on this driver, centre on the slot's body region. */
  autoFit(c: Component, record = true) {
    if (!this.driver) return
    if (record) this.pushUndo()
    c.node.position.set(0, 0, 0); c.node.quaternion.identity(); c.node.scale.set(1, 1, 1)
    c.node.updateWorldMatrix(true, true)
    let box = this.worldBox(c.content)
    let size = box.getSize(new THREE.Vector3())
    const unit = guessUnitScale(Math.max(size.x, size.y, size.z), this.driverHeight)
    if (unit.scale !== 1) c.content.scale.multiplyScalar(unit.scale)
    c.content.updateWorldMatrix(true, true)
    box = this.worldBox(c.content); size = box.getSize(new THREE.Vector3())
    const centre = box.getCenter(new THREE.Vector3())
    const centreLocal = c.content.parent!.worldToLocal(centre.clone())
    // centre content on its bounding box so transforms act about the middle
    c.content.position.sub(centreLocal)
    c.content.updateWorldMatrix(true, true)
    const H = this.driverHeight / 1.8
    const t = SLOT_TARGET[c.slot]
    let k = 1
    if (t.height && size.y > 0) k = (t.height * H) / size.y
    else if (t.width && size.x > 0) k = (t.width * H) / size.x
    else if (Math.max(size.x, size.y, size.z) > this.driverHeight * 1.3) k = this.driverHeight / Math.max(size.x, size.y, size.z)
    // suits/paddock: if already close to driver size (fitted Meshy export), keep 1:1
    if ((c.slot === 'suit' || c.slot === 'paddock') && k > 0.8 && k < 1.25) k = 1
    c.node.scale.setScalar(k)
    const target = this.slotAnchor(c.slot)
    const wp = target
    c.node.parent!.updateWorldMatrix(true, false)
    c.node.position.copy(c.node.parent!.worldToLocal(wp.clone()))
    c.sizePreset = 'M'
    c.node.updateWorldMatrix(true, true)
    this.ev.onChange()
  }

  private bonePos(name: string, fallback: THREE.Vector3) { const b = this.bone(name); return b ? b.getWorldPosition(new THREE.Vector3()) : fallback }

  /** World-space bounds that respect skinning and normalised (quantised) attributes. */
  worldBox(root: THREE.Object3D, extra: THREE.Object3D[] = []): THREE.Box3 {
    const box = new THREE.Box3()
    const v = new THREE.Vector3()
    const visit = (o: THREE.Object3D) => {
      if (!o.visible && !o.userData.hiddenForSkin) return
      const m = o as THREE.SkinnedMesh
      if (!(m as THREE.Mesh).isMesh) return
      const pos = m.geometry.attributes.position
      if (!pos) return
      m.updateWorldMatrix(true, false)
      if (m.isSkinnedMesh) m.skeleton.update()
      const step = Math.max(1, Math.floor(pos.count / 20000))
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i)
        if (m.isSkinnedMesh) {
          m.applyBoneTransform(i, v)
          // AttachedBindMode: applyBoneTransform already returns world space (it ends with the inverse of matrixWorld)
          if (m.bindMode !== THREE.AttachedBindMode) v.applyMatrix4(m.matrixWorld)
        } else v.applyMatrix4(m.matrixWorld)
        box.expandByPoint(v)
      }
    }
    root.updateWorldMatrix(true, true)
    root.traverse(visit)
    for (const e of extra) { e.updateWorldMatrix(true, true); e.traverse(visit) }
    return box
  }

  slotAnchor(slot: Slot): THREE.Vector3 {
    const H = this.driverHeight
    const head = this.bonePos('mixamorig:Head', new THREE.Vector3(0, H * 0.88, 0))
    switch (slot) {
      case 'helmet': return head.clone().add(new THREE.Vector3(0, H * 0.045, 0.0))
      case 'visor': return head.clone().add(new THREE.Vector3(0, H * 0.03, H * 0.07))
      case 'cap': return head.clone().add(new THREE.Vector3(0, H * 0.08, 0))
      case 'suit': case 'paddock': {
        const hips = this.bonePos('mixamorig:Hips', new THREE.Vector3(0, H * 0.55, 0))
        return new THREE.Vector3(0, (hips.y + head.y) / 2 - H * 0.12, hips.z)
      }
      case 'gloves': {
        const l = this.bonePos('mixamorig:LeftHand', new THREE.Vector3(0.68, H * 0.76, 0)), r = this.bonePos('mixamorig:RightHand', new THREE.Vector3(-0.68, H * 0.76, 0))
        return l.clone().add(r).multiplyScalar(0.5)
      }
      case 'boots': {
        const l = this.bonePos('mixamorig:LeftFoot', new THREE.Vector3(0.19, 0.1, 0)), r = this.bonePos('mixamorig:RightFoot', new THREE.Vector3(-0.19, 0.1, 0))
        return l.clone().add(r).multiplyScalar(0.5).add(new THREE.Vector3(0, -H * 0.02, -H * 0.03))
      }
      default: return new THREE.Vector3(0, H * 0.6, 0.25)
    }
  }

  // ───────────────────────────── rigging
  private restDriverPositions(): { positions: Float32Array; joints: Float32Array | Uint16Array; weights: Float32Array; count: number; mesh: THREE.SkinnedMesh } | null {
    const mesh = this.bodyMeshes.slice().sort((a, b) => b.geometry.attributes.position!.count - a.geometry.attributes.position!.count)[0]
    if (!mesh) return null
    const g = mesh.geometry
    const pos = g.attributes.position!
    const positions = new Float32Array(pos.count * 3)
    const v = new THREE.Vector3()
    // bind-pose world positions: apply bone transforms? The bind pose equals the current pose only at rest.
    mesh.skeleton.pose()
    mesh.updateMatrixWorld(true)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      mesh.applyBoneTransform(i, v)
      v.applyMatrix4(mesh.matrixWorld)
      positions[i * 3] = v.x; positions[i * 3 + 1] = v.y; positions[i * 3 + 2] = v.z
    }
    return { positions, joints: g.attributes.skinIndex!.array as Uint16Array, weights: g.attributes.skinWeight!.array as Float32Array, count: pos.count, mesh }
  }

  /** Auto-rig: bind the component to the driver's skeleton by transferring skin weights from the nearest body vertices. */
  autoRig(c: Component, record = true): { vertices: number; unweighted: number } {
    if (!this.skeleton || !this.driver) throw new Error('The driver has no skeleton to rig to.')
    if (record) this.pushUndo()
    const wasPlaying = this.playing
    const t0 = this.action?.time ?? 0
    const clip = this.currentClip
    this.toRestPose()
    if (c.rigMode === 'skinned') this.unskin(c, false)
    // bake current placement into content, move holder to scene root
    c.node.updateWorldMatrix(true, true)
    const src = this.restDriverPositions()
    if (!src) throw new Error('No skinned driver mesh found.')
    const skel = src.mesh.skeleton
    const meshes: THREE.Mesh[] = []
    c.content.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(m) })
    const out: THREE.SkinnedMesh[] = []
    let verts = 0, unweighted = 0
    const bindWorld = src.mesh.bindMatrix.clone().premultiply(src.mesh.matrixWorld) // mesh local → world at bind
    for (const m of meshes) {
      m.updateWorldMatrix(true, false)
      const g = m.geometry.clone()
      g.applyMatrix4(m.matrixWorld) // world placement at rest
      g.applyMatrix4(bindWorld.clone().invert()) // → bind space of the driver mesh
      const p = g.attributes.position!
      const srcBind = this.bindSpacePositions(src)
      const res = transferSkinWeights(p.array as Float32Array, p.count, srcBind)
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(res.joints, 4))
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(res.weights, 4))
      verts += p.count; unweighted += res.unweighted
      const sm = new THREE.SkinnedMesh(g, m.material)
      sm.name = m.name || 'clothing'
      sm.castShadow = true; sm.frustumCulled = false
      out.push(sm)
      m.visible = false
      m.userData.hiddenForSkin = true
    }
    // attach skinned meshes to driver root space, same transform as the driver body mesh
    for (const sm of out) {
      src.mesh.parent!.add(sm)
      sm.position.copy(src.mesh.position); sm.quaternion.copy(src.mesh.quaternion); sm.scale.copy(src.mesh.scale)
      sm.bind(skel, src.mesh.bindMatrix.clone())
      c.skinned.push(sm)
    }
    c.rigMode = 'skinned'
    c.holder.visible = false
    if (this.selected === c.id) this.gizmo.detach()
    if (clip) { this.playClip(clip); this.seek(t0); if (!wasPlaying) this.pause() }
    this.applyWireframe()
    this.ev.onChange()
    return { vertices: verts, unweighted }
  }

  /** Driver body vertex positions in the bind space used by transfer (same space as clothing after bindWorld inverse). */
  private bindSpacePositions(src: { mesh: THREE.SkinnedMesh; count: number }) {
    const mesh = src.mesh
    const pos = mesh.geometry.attributes.position!
    const out = new Float32Array(pos.count * 3)
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, v); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z }
    return { positions: out, joints: mesh.geometry.attributes.skinIndex!.array as Uint16Array, weights: mesh.geometry.attributes.skinWeight!.array as Float32Array, count: pos.count }
  }

  /** Rigid skin: every vertex follows one bone (helmets, caps) but exported as a skinned mesh Apex can rebind. */
  rigidRig(c: Component, record = true) {
    this.autoRigPrepare(c, record)
  }

  private autoRigPrepare(c: Component, record: boolean) {
    // implemented as autoRig + overwrite weights with rigid
    this.autoRig(c, record)
    const idx = this.skeleton ? this.skeleton.bones.findIndex((b) => boneKey(b.name) === boneKey(c.bone)) : -1
    for (const sm of c.skinned) {
      const n = sm.geometry.attributes.position!.count
      const r = rigidWeights(n, Math.max(0, idx))
      sm.geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(r.joints, 4))
      sm.geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(r.weights, 4))
    }
  }

  private unskin(c: Component, restoreHolder = true) {
    for (const sm of c.skinned) { sm.parent?.remove(sm); sm.geometry.dispose() }
    c.skinned = []
    c.content.traverse((o) => { if (o.userData.hiddenForSkin) { o.visible = true; delete o.userData.hiddenForSkin } })
    c.holder.visible = true
    c.rigMode = 'bone-attach'
    void restoreHolder
  }

  detachRig(c: Component) { if (c.rigMode !== 'skinned') return; this.pushUndo(); this.unskin(c); if (this.selected === c.id) this.gizmo.attach(c.node); this.ev.onChange() }

  cleanComponentWeights(c: Component, threshold = 0.01) {
    if (c.rigMode !== 'skinned') return null
    this.pushUndo()
    let removed = 0
    for (const sm of c.skinned) {
      const g = sm.geometry
      const r = cleanWeights(g.attributes.skinIndex!.array as Uint16Array, g.attributes.skinWeight!.array as Float32Array, g.attributes.position!.count, threshold)
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(r.joints, 4))
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(r.weights, 4))
      removed += r.removed
    }
    this.ev.onChange()
    return { removed }
  }

  weightStats(c: Component) {
    let verts = 0, unnorm = 0, zero = 0
    for (const sm of c.skinned) {
      const w = sm.geometry.attributes.skinWeight!
      for (let i = 0; i < w.count; i++) { const s = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i); verts++; if (s < 1e-4) zero++; else if (Math.abs(s - 1) > 1e-3) unnorm++ }
    }
    return { verts, unnorm, zero }
  }

  /** Replace a component's rig with one produced by Blender (a GLB with the item skinned to the Mixamo skeleton). */
  async applyBlenderRig(c: Component, glb: Uint8Array) {
    const m = await loadModelFiles('blender-rig.glb', [{ name: 'blender-rig.glb', data: glb }])
    const src = this.bodyMeshes[0]
    if (!src) throw new Error('No driver skin')
    this.pushUndo()
    if (c.rigMode === 'skinned') this.unskin(c)
    this.toRestPose()
    const found: THREE.SkinnedMesh[] = []
    m.root.updateMatrixWorld(true)
    m.root.traverse((o) => { const s = o as THREE.SkinnedMesh; if (s.isSkinnedMesh) found.push(s) })
    if (!found.length) throw new Error('Blender returned no skinned mesh.')
    const byKey = new Map(src.skeleton.bones.map((b, i) => [boneKey(b.name), i]))
    for (const s of found) {
      const remap = s.skeleton.bones.map((b) => byKey.get(boneKey(b.name)) ?? 0)
      const g = s.geometry.clone()
      g.applyMatrix4(s.matrixWorld)
      // Blender exports in metres, Y-up → same world as driver? driver mesh has 0.01 scale; convert world → bind space
      const bindWorld = src.bindMatrix.clone().premultiply(src.matrixWorld)
      g.applyMatrix4(bindWorld.clone().invert())
      const si = g.attributes.skinIndex!
      for (let i = 0; i < si.count; i++) si.setXYZW(i, remap[si.getX(i)]!, remap[si.getY(i)]!, remap[si.getZ(i)]!, remap[si.getW(i)]!)
      const sm = new THREE.SkinnedMesh(g, s.material)
      sm.frustumCulled = false; sm.castShadow = true
      src.parent!.add(sm)
      sm.position.copy(src.position); sm.quaternion.copy(src.quaternion); sm.scale.copy(src.scale)
      sm.bind(src.skeleton, src.bindMatrix.clone())
      c.skinned.push(sm)
    }
    c.rigMode = 'skinned'
    c.holder.visible = false
    c.content.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.visible = false; o.userData.hiddenForSkin = true } })
    if (this.selected === c.id) this.gizmo.detach()
    this.ev.onChange()
  }

  // ───────────────────────────── transforms
  setTransform(c: Component, part: 'position' | 'rotation' | 'scale', axis: 'x' | 'y' | 'z', value: number, record = true) {
    if (record) this.pushUndo()
    if (part === 'position') c.node.position[axis] = value
    else if (part === 'rotation') { const e = new THREE.Euler().setFromQuaternion(c.node.quaternion, 'XYZ'); e[axis] = value * RAD; c.node.quaternion.setFromEuler(e) }
    else { c.node.scale[axis] = value; c.sizePreset = 'custom' }
    c.node.updateWorldMatrix(true, true)
    this.ev.onChange()
  }

  setUniformScale(c: Component, k: number) { this.pushUndo(); c.node.scale.setScalar(k); c.sizePreset = 'custom'; this.ev.onChange() }

  applySizePreset(c: Component, p: SizePreset) {
    if (p === 'custom') { c.sizePreset = p; this.ev.onChange(); return }
    this.pushUndo()
    const cur = c.sizePreset !== 'custom' ? SIZE_PRESETS[c.sizePreset] : 1
    const k = SIZE_PRESETS[p] / cur
    c.node.scale.multiplyScalar(k)
    c.sizePreset = p
    this.ev.onChange()
  }

  mirror(c: Component) {
    this.pushUndo()
    if (c.rigMode === 'skinned') {
      for (const sm of c.skinned) {
        const g = sm.geometry
        g.scale(-1, 1, 1)
        if (g.index) { const a = g.index.array as Uint16Array | Uint32Array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]!; a[i + 1] = a[i + 2]!; a[i + 2] = t } }
        // swap left/right bone influences
        const bones = sm.skeleton.bones
        const swap = bones.map((b, i) => { const n = b.name; const other = /left/i.test(n) ? n.replace(/left/i, (s) => s[0] === 'L' ? 'Right' : 'right') : /right/i.test(n) ? n.replace(/right/i, (s) => s[0] === 'R' ? 'Left' : 'left') : n; const j = bones.findIndex((x) => x.name === other); return j < 0 ? i : j })
        const si = g.attributes.skinIndex!
        for (let i = 0; i < si.count; i++) si.setXYZW(i, swap[si.getX(i)]!, swap[si.getY(i)]!, swap[si.getZ(i)]!, swap[si.getW(i)]!)
        g.computeVertexNormals()
      }
    } else {
      const wp = c.node.getWorldPosition(new THREE.Vector3())
      wp.x = -wp.x
      c.node.parent!.updateWorldMatrix(true, false)
      c.node.position.copy(c.node.parent!.worldToLocal(wp))
      c.node.scale.x *= -1
      const e = new THREE.Euler().setFromQuaternion(c.node.quaternion, 'XYZ'); e.y = -e.y; e.z = -e.z; c.node.quaternion.setFromEuler(e)
      if (/left/i.test(c.bone)) this.attachSwapBone(c, 'right')
      else if (/right/i.test(c.bone)) this.attachSwapBone(c, 'left')
    }
    c.mirrored = !c.mirrored
    c.node.updateWorldMatrix(true, true)
    this.ev.onChange()
  }

  private attachSwapBone(c: Component, side: 'left' | 'right') {
    const other = side === 'right' ? c.bone.replace(/left/i, (s) => s[0] === 'L' ? 'Right' : 'right') : c.bone.replace(/right/i, (s) => s[0] === 'R' ? 'Left' : 'left')
    const b = this.bone(other)
    if (b && c.holder.parent !== b) { const w = c.node.matrixWorld.clone(); this.attachHolderToBone(c.holder, b); c.bone = b.name; this.setNodeWorld(c, w) }
  }

  resetComponent(c: Component) { if (c.rigMode === 'skinned') this.detachRig(c); this.autoFit(c) }

  removeComponent(id: string, record = true) {
    const c = this.components.find((x) => x.id === id)
    if (!c) return
    if (record) this.pushUndo()
    for (const sm of c.skinned) { sm.parent?.remove(sm); sm.geometry.dispose() }
    disposeObject3D(c.holder)
    c.holder.parent?.remove(c.holder)
    this.components = this.components.filter((x) => x.id !== id)
    if (this.selected === id) this.select(null)
    this.ev.onChange()
  }

  setVisible(c: Component, v: boolean) { c.visible = v; c.holder.visible = v && c.rigMode !== 'skinned'; for (const sm of c.skinned) sm.visible = v; this.ev.onChange() }

  duplicate(c: Component): Component | null {
    if (c.rigMode === 'skinned') return null
    this.pushUndo()
    const content = c.content.clone(true)
    const holder = new THREE.Group(); const node = new THREE.Group()
    holder.add(node); node.add(content)
    node.position.copy(c.node.position); node.quaternion.copy(c.node.quaternion); node.scale.copy(c.node.scale)
    const n: Component = { ...c, id: 'c' + (++uid), name: c.name + ' copy', holder, node, content, skinned: [] }
    if (c.holder.parent) c.holder.parent.add(holder)
    holder.position.copy(c.holder.position); holder.quaternion.copy(c.holder.quaternion); holder.scale.copy(c.holder.scale)
    this.components.push(n)
    this.select(n.id)
    return n
  }

  // ───────────────────────────── baking
  /** Bake transforms: writes the component's position/rotation/scale into its geometry; node returns to identity (scale 1,1,1). */
  bakeTransforms(c: Component, record = true) {
    if (record) this.pushUndo()
    if (c.rigMode === 'skinned') {
      c.baked = true
      this.ev.onChange()
      return
    }
    c.node.updateWorldMatrix(true, true)
    const inv = c.node.matrixWorld.clone().invert()
    c.content.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const rel = inv.clone().multiply(m.matrixWorld)
      const g = m.geometry.clone()
      g.applyMatrix4(c.node.matrix.clone().multiply(rel))
      if (c.node.matrix.determinant() * rel.determinant() < 0 && g.index) { const a = g.index.array as Uint16Array | Uint32Array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]!; a[i + 1] = a[i + 2]!; a[i + 2] = t } }
      g.computeVertexNormals()
      g.computeBoundingBox(); g.computeBoundingSphere()
      m.geometry.dispose()
      m.geometry = g
    })
    // flatten content children transforms
    const flat: THREE.Mesh[] = []
    c.content.traverse((o) => { if ((o as THREE.Mesh).isMesh) flat.push(o as THREE.Mesh) })
    for (const m of flat) { c.content.add(m); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1) }
    c.content.position.set(0, 0, 0); c.content.quaternion.identity(); c.content.scale.set(1, 1, 1)
    c.node.position.set(0, 0, 0); c.node.quaternion.identity(); c.node.scale.set(1, 1, 1)
    c.node.updateWorldMatrix(true, true)
    c.baked = true
    this.ev.onChange()
  }

  bakeAll() { for (const c of this.components) this.bakeTransforms(c, false); this.ev.onChange() }

  /** Normalise textures to max size (default 2048). Returns how many were resized. */
  normaliseTextures(max = 2048): number {
    let n = 0
    const seen = new Set<THREE.Texture>()
    const visit = (root: THREE.Object3D) => root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        for (const v of Object.values(mat ?? {})) {
          const t = v as THREE.Texture
          if (!t?.isTexture || seen.has(t)) continue
          seen.add(t)
          const img = t.image as { width: number; height: number } | undefined
          if (!img || Math.max(img.width, img.height) <= max) continue
          const s = max / Math.max(img.width, img.height)
          const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s)
          cv.getContext('2d')!.drawImage(img as CanvasImageSource, 0, 0, cv.width, cv.height)
          t.image = cv; t.needsUpdate = true; n++
        }
      }
    })
    if (this.driver) visit(this.driver)
    for (const c of this.components) { visit(c.content); for (const sm of c.skinned) visit(sm) }
    return n
  }

  // ───────────────────────────── export
  /** Bone lookup that folds finger bones into the matching hand when the target skeleton has no fingers. */
  private boneLookup(bones: THREE.Bone[]) {
    const byKey = new Map(bones.map((b, i) => [boneKey(b.name), i]))
    return (name: string, bone?: THREE.Bone) => {
      const direct = byKey.get(boneKey(name))
      if (direct !== undefined) return direct
      const k = boneKey(name)
      const side = k.startsWith('left') ? 'lefthand' : k.startsWith('right') ? 'righthand' : ''
      if (side && /hand(index|middle|ring|pinky|thumb)/.test(k) && byKey.has(side)) return byKey.get(side)!
      let par = (bone?.parent ?? null) as THREE.Bone | null
      while (par) { const j = byKey.get(boneKey(par.name)); if (j !== undefined) return j; par = par.parent as THREE.Bone | null }
      return 0
    }
  }

  /**
   * Clothing export for Apex Career Sim: every component becomes a SkinnedMesh bound to the driver's Mixamo skeleton,
   * in the same bind space as Apex attire GLBs. Bone-attached items are rigidly weighted to their bone.
   * Only the clothing and one clean skeleton copy are exported (no hidden source meshes, no helpers).
   */
  private exportRoot(includeDriver: boolean, only?: Component): THREE.Group {
    const root = new THREE.Group(); root.name = 'ApexWardrobe'
    const src = this.bodyMeshes[0]
    if (!src) throw new Error('The driver has no skeleton.')
    const bones = src.skeleton.bones
    const hips = this.bones.find((b) => !(b.parent as THREE.Bone | null)?.isBone) ?? bones[0]!
    const armClone = skeletonClone(hips) as THREE.Bone
    const armature = new THREE.Group(); armature.name = 'Armature'
    const armParent = hips.parent
    if (armParent) { armature.position.copy(armParent.position); armature.quaternion.copy(armParent.quaternion); armature.scale.copy(armParent.scale) }
    // the live bones carry component holders as children: keep only bones in the exported copy
    const drop: THREE.Object3D[] = []
    armClone.traverse((o) => { if (o !== armClone && !(o as THREE.Bone).isBone) drop.push(o) })
    for (const d of drop) d.parent?.remove(d)
    armature.add(armClone)
    root.add(armature)
    if (includeDriver && this.driver) {
      // driver body meshes (not clothing slots) rebound to the exported skeleton copy
      for (const bm of this.bodyMeshes) {
        if (/^Slot_/i.test(bm.name)) continue
        const m = new THREE.SkinnedMesh(bm.geometry.clone(), bm.material)
        m.name = bm.name
        m.position.copy(bm.position); m.quaternion.copy(bm.quaternion); m.scale.copy(bm.scale)
        m.userData.bind = { bones: bm.skeleton.bones, inverses: bm.skeleton.boneInverses, bindMatrix: bm.bindMatrix.clone() }
        armature.add(m)
      }
    }
    root.updateMatrixWorld(true)
    const targetBones: THREE.Bone[] = []
    armClone.traverse((o) => { if ((o as THREE.Bone).isBone) targetBones.push(o as THREE.Bone) })
    const findTarget = this.boneLookup(targetBones)
    const list = only ? [only] : this.components
    for (const c of list) {
      if (!c.visible) continue
      const group = new THREE.Group(); group.name = c.slot + '_' + c.name.replace(/[^a-z0-9_-]+/gi, '_')
      group.userData = { slot: c.slot, bone: c.bone, rigMode: c.rigMode }
      if (c.rigMode === 'skinned') {
        for (const sm of c.skinned) {
          const clone = new THREE.SkinnedMesh(sm.geometry.clone(), sm.material)
          clone.name = group.name
          clone.position.copy(sm.position); clone.quaternion.copy(sm.quaternion); clone.scale.copy(sm.scale)
          clone.userData.bind = { bones: sm.skeleton.bones, inverses: sm.skeleton.boneInverses, bindMatrix: sm.bindMatrix.clone() }
          group.add(clone)
        }
      } else {
        const meshes: THREE.Mesh[] = []
        c.node.updateWorldMatrix(true, true)
        c.content.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) meshes.push(m) })
        const boneIdx = Math.max(0, bones.findIndex((b) => boneKey(b.name) === boneKey(c.bone)))
        const bindWorld = src.bindMatrix.clone().premultiply(src.matrixWorld)
        const toBind = bindWorld.clone().invert()
        for (const m of meshes) {
          const g = m.geometry.clone()
          // de-normalise quantised attributes so baking transforms is exact
          for (const key of ['position', 'normal', 'uv', 'tangent']) {
            const a = g.attributes[key] as THREE.BufferAttribute | undefined
            if (a && a.normalized) {
              const size = a.itemSize
              const f = new Float32Array(a.count * size)
              for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) f[i * size + k] = a.getComponent(i, k)
              g.setAttribute(key, new THREE.Float32BufferAttribute(f, size))
            }
          }
          m.updateWorldMatrix(true, false)
          g.applyMatrix4(m.matrixWorld)
          g.applyMatrix4(toBind)
          const r = rigidWeights(g.attributes.position!.count, boneIdx)
          g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(r.joints, 4))
          g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(r.weights, 4))
          const sm = new THREE.SkinnedMesh(g, m.material)
          sm.name = group.name
          sm.position.copy(src.position); sm.quaternion.copy(src.quaternion); sm.scale.copy(src.scale)
          sm.userData.bind = { bones, inverses: src.skeleton.boneInverses, bindMatrix: src.bindMatrix.clone() }
          group.add(sm)
        }
      }
      root.add(group)
    }
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      const sm = o as THREE.SkinnedMesh
      if (!sm.isSkinnedMesh || !sm.userData.bind) return
      const b = sm.userData.bind as { bones: THREE.Bone[]; inverses: THREE.Matrix4[]; bindMatrix: THREE.Matrix4 }
      // map each source joint to the exported bone; finger joints fold into the hand and their inverse is kept per joint
      const mapped = b.bones.map((bone) => targetBones[findTarget(bone.name, bone)]!)
      sm.bind(new THREE.Skeleton(mapped, b.inverses.map((x) => x.clone())), b.bindMatrix)
      delete sm.userData.bind
    })
    return root
  }

  private async exportGlb(root: THREE.Object3D, animations: THREE.AnimationClip[] = []): Promise<Uint8Array> {
    const exporter = new GLTFExporter()
    const res = await exporter.parseAsync(root, { binary: true, animations, onlyVisible: false,trs: false } as never)
    return new Uint8Array(res as ArrayBuffer)
  }

  /** Clothing only (all visible components, or one), skinned to the Mixamo skeleton — the Driver & Kit Store model. */
  async exportClothing(only?: Component): Promise<Uint8Array> {
    const restore = this.capturePose()
    this.toRestPose()
    try { return await this.exportGlb(this.exportRoot(false, only)) } finally { this.restorePose(restore) }
  }

  /** Full combined animated driver + wardrobe. */
  async exportCombined(): Promise<Uint8Array> {
    const restore = this.capturePose()
    this.toRestPose()
    try { return await this.exportGlb(this.exportRoot(true), this.clips) } finally { this.restorePose(restore) }
  }

  private capturePose() {
    return { clip: this.currentClip, t: this.action?.time ?? 0, playing: this.playing }
  }
  private restorePose(p: { clip: string; t: number; playing: boolean }) {
    if (p.clip) { this.playClip(p.clip); this.seek(p.t); if (!p.playing) this.pause() }
  }

  // ───────────────────────────── thumbnails
  async renderThumbnail(size = 1024): Promise<Uint8Array> {
    const prevGrid = this.grid.visible, prevRuler = this.ruler.visible, prevSk = this.skeletonHelper?.visible, prevBones = this.boneMarkers.visible, prevBox = this.boxes.visible
    const prevBg = this.scene.background
    const attached = this.gizmo.object
    this.gizmo.detach()
    this.grid.visible = false; this.ruler.visible = false; if (this.skeletonHelper) this.skeletonHelper.visible = false; this.boneMarkers.visible = false; this.boxes.visible = false
    const rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 })
    rt.texture.colorSpace = THREE.SRGBColorSpace
    const cam = this.camera.clone()
    cam.aspect = 1
    const box = new THREE.Box3()
    for (const c of this.components) if (c.visible) { if (c.rigMode === 'skinned') for (const sm of c.skinned) box.union(this.worldBox(sm)); else box.union(this.worldBox(c.node)) }
    if (box.isEmpty() && this.driver) box.setFromObject(this.driver)
    const centre = box.getCenter(new THREE.Vector3()), sph = box.getBoundingSphere(new THREE.Sphere())
    const dist = (sph.radius / Math.sin((cam.fov * Math.PI) / 360)) * 1.08
    cam.position.copy(centre).add(new THREE.Vector3(0.45, 0.18, 1).normalize().multiplyScalar(dist))
    cam.lookAt(centre); cam.updateProjectionMatrix()
    this.scene.background = null
    const prevClear = this.renderer.getClearAlpha()
    this.renderer.setRenderTarget(rt)
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.clear()
    this.renderer.render(this.scene, cam)
    const px = new Uint8Array(size * size * 4)
    this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, px)
    this.renderer.setRenderTarget(null)
    this.renderer.setClearColor(0x000000, prevClear)
    rt.dispose()
    this.scene.background = prevBg
    this.grid.visible = prevGrid; this.ruler.visible = prevRuler; if (this.skeletonHelper) this.skeletonHelper.visible = !!prevSk; this.boneMarkers.visible = prevBones; this.boxes.visible = prevBox
    if (attached) this.gizmo.attach(attached)
    const cv = document.createElement('canvas'); cv.width = size; cv.height = size
    const ctx = cv.getContext('2d')!
    const img = ctx.createImageData(size, size)
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4)
    ctx.putImageData(img, 0, 0)
    const blob: Blob = await new Promise((res) => cv.toBlob((b) => res(b ?? new Blob()), 'image/webp', 0.92))
    return new Uint8Array(await blob.arrayBuffer())
  }

  // ───────────────────────────── animation
  playClip(name: string) {
    if (!this.mixer) return
    if (name === '__rest__') { this.stop(); this.currentClip = '__rest__'; this.ev.onChange(); return }
    if (name === '__tpose__' || name === '__apose__') { this.stop(); this.applyPose(name === '__tpose__' ? 'T' : 'A'); this.currentClip = name; this.ev.onChange(); return }
    const clip = this.clips.find((c) => c.name === name)
    if (!clip) return
    this.driver?.traverse((o) => { void o })
    this.mixer.stopAllAction()
    this.skeleton?.pose()
    this.action = this.mixer.clipAction(clip)
    this.action.reset()
    this.action.setLoop(this.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity)
    this.action.clampWhenFinished = true
    this.action.play()
    this.currentClip = name
    this.playing = !this.reduceMotion
    this.action.paused = !this.playing
    this.mixer.update(0)
    this.ev.onChange()
  }
  addClips(clips: THREE.AnimationClip[], prefix = '') {
    for (const c of clips) { const n = prefix + c.name; if (!this.clips.some((x) => x.name === n)) { c.name = n; this.clips.push(c) } }
    this.ev.onChange()
  }
  play() { if (!this.action) return; if (this.currentClip.startsWith('__')) return; this.playing = true; this.action.paused = false; this.ev.onChange() }
  pause() { this.playing = false; if (this.action) this.action.paused = true; this.ev.onChange() }
  stop() { this.playing = false; this.mixer?.stopAllAction(); this.action = null; this.toRestPose(); this.ev.onChange() }
  seek(t: number) { if (!this.action || !this.mixer) return; this.action.paused = false; this.action.time = t; this.mixer.update(0); this.action.paused = !this.playing; this.ev.onTime(t, this.action.getClip().duration) }
  step(frames: number) { if (!this.action) return; const d = this.action.getClip().duration; let t = this.action.time + frames / 60; if (t < 0) t += d; if (t > d) t -= d; this.seek(t) }
  setSpeed(s: number) { this.speed = s }
  setLoop(v: boolean) { this.loop = v; if (this.action) this.action.setLoop(v ? THREE.LoopRepeat : THREE.LoopOnce, Infinity) }
  duration() { return this.action?.getClip().duration ?? 0 }
  time() { return this.action?.time ?? 0 }
  toRestPose() { this.skeleton?.pose(); this.driver?.updateMatrixWorld(true) }

  /** T-pose / A-pose from the bind pose by aiming upper arms. */
  applyPose(kind: 'T' | 'A') {
    this.toRestPose()
    if (kind === 'T') return
    for (const side of ['Left', 'Right'] as const) {
      const arm = this.bone('mixamorig:' + side + 'Arm')
      const fore = this.bone('mixamorig:' + side + 'ForeArm')
      if (!arm || !fore) continue
      arm.updateWorldMatrix(true, false)
      const a = arm.getWorldPosition(new THREE.Vector3()), f = fore.getWorldPosition(new THREE.Vector3())
      const dir = f.clone().sub(a).normalize()
      const target = new THREE.Vector3(Math.sign(dir.x || (side === 'Left' ? 1 : -1)) * Math.SQRT1_2, -Math.SQRT1_2, 0)
      const q = new THREE.Quaternion().setFromUnitVectors(dir, target)
      const wq = arm.getWorldQuaternion(new THREE.Quaternion())
      const pq = arm.parent!.getWorldQuaternion(new THREE.Quaternion())
      arm.quaternion.copy(pq.invert().multiply(q.multiply(wq)))
      arm.updateWorldMatrix(true, true)
    }
  }

  // ───────────────────────────── specs
  spec(c: Component): ComponentSpec {
    const p = c.node.position
    const e = new THREE.Euler().setFromQuaternion(c.node.quaternion, 'XYZ')
    const box = c.rigMode === 'skinned' ? (() => { const b = new THREE.Box3(); for (const sm of c.skinned) b.union(this.worldBox(sm)); return b })() : this.worldBox(c.node)
    const s = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3())
    const st = c.rigMode === 'skinned' ? c.skinned.reduce((a, sm) => { const x = meshStats(sm); return { vertexCount: a.vertexCount + x.vertexCount, triangleCount: a.triangleCount + x.triangleCount, materialCount: a.materialCount + x.materialCount } }, { vertexCount: 0, triangleCount: 0, materialCount: 0 }) : meshStats(c.content)
    const r = (n: number) => Math.round(n * 1000) / 1000
    return {
      id: c.id, name: c.name, slot: c.slot, bone: c.bone, rigMode: c.rigMode,
      position: { x: r(p.x), y: r(p.y), z: r(p.z) }, rotation: { x: r(e.x * DEG), y: r(e.y * DEG), z: r(e.z * DEG) }, scale: { x: r(c.node.scale.x), y: r(c.node.scale.y), z: r(c.node.scale.z) },
      sizePreset: c.sizePreset, dimensionsCm: { x: Math.round(s.x * 1000) / 10, y: Math.round(s.y * 1000) / 10, z: Math.round(s.z * 1000) / 10 },
      vertexCount: st.vertexCount, triangleCount: st.triangleCount, materialCount: st.materialCount, sourceFile: c.sourceFile, mirrored: c.mirrored, baked: c.baked
    }
  }
  specs(): ComponentSpec[] { return this.components.map((c) => this.spec(c)) }

  // ───────────────────────────── undo / redo (component list + transforms)
  private snapshot(): string {
    return JSON.stringify(this.components.map((c) => ({ id: c.id, p: c.node.position.toArray(), q: c.node.quaternion.toArray(), s: c.node.scale.toArray(), bone: c.bone, slot: c.slot, size: c.sizePreset, rig: c.rigMode, vis: c.visible, parent: c.holder.parent?.name ?? null })))
  }
  pushUndo(snap?: string) { this.undoStack.push(snap ?? this.snapshot()); if (this.undoStack.length > 80) this.undoStack.shift(); this.redoStack = [] }
  private applySnapshot(s: string) {
    const arr = JSON.parse(s) as { id: string; p: number[]; q: number[]; s: number[]; bone: string; slot: Slot; size: SizePreset; vis: boolean }[]
    for (const it of arr) {
      const c = this.components.find((x) => x.id === it.id)
      if (!c) continue
      c.node.position.fromArray(it.p); c.node.quaternion.fromArray(it.q as [number, number, number, number]); c.node.scale.fromArray(it.s)
      c.slot = it.slot; c.sizePreset = it.size
      if (c.rigMode === 'bone-attach' && c.bone !== it.bone) { const b = this.bone(it.bone); if (b) { c.bone = it.bone; this.attachHolderToBone(c.holder, b) } }
      this.setVisible(c, it.vis)
    }
    this.ev.onChange()
  }
  undo() { const s = this.undoStack.pop(); if (!s) return; this.redoStack.push(this.snapshot()); this.applySnapshot(s) }
  redo() { const s = this.redoStack.pop(); if (!s) return; this.undoStack.push(this.snapshot()); this.applySnapshot(s) }
  historySize() { return { undo: this.undoStack.length, redo: this.redoStack.length } }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.gizmo.detach(); this.gizmo.dispose()
    this.orbit.dispose()
    disposeObject3D(this.scene)
    this.envTex.dispose(); this.pmrem.dispose()
    disposeRenderer(this.renderer)
  }
}
export type { Vec3 }
