import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as I from 'lucide-react'
import { Studio, type Component, type Lighting, type GizmoMode, type CameraPreset } from './studio'
import { loadModelFiles, type InFile } from './loaders'
import { SLOTS, STORE_CATEGORIES, DEFAULT_PRICE, suggestCategory, detectSlot, validateListing, type Slot, type StoreCategory, type ComponentSpec, type SizePreset } from '../../shared/wardrobe'

declare global {
  interface Window {
    wardrobe: {
      openFiles: (kind: 'model' | 'driver' | 'animation') => Promise<{ name: string; files: InFile[] }[]>
      readFiles: (paths: string[]) => Promise<{ name: string; files: InFile[] }[]>
      pathForFile: (f: File) => string
      saveExport: (name: string, data: Uint8Array) => Promise<string | null>
      settings: { get: () => Promise<{ reduceMotion?: boolean; apexDir?: string; blenderPath?: string }>; set: (p: object) => Promise<unknown> }
      apex: { status: () => Promise<ApexStatus>; pickFolder: () => Promise<string | null>; resetFolder: () => Promise<boolean>; save: (p: object) => Promise<{ item: { id: string; name: string }; dir: string }>; remove: (id: string) => Promise<unknown>; openFolder: () => Promise<string> }
      blender: { status: () => Promise<{ available: boolean; path: string | null }>; pick: () => Promise<string | null>; run: (cmd: string, files: { role: string; name: string; data: Uint8Array }[], opts: Record<string, string>) => Promise<{ ok: boolean; data?: Uint8Array; error?: string; report?: Record<string, unknown> }> }
    }
  }
}
interface ApexStatus { dir: string; apexUserData: string; detected: boolean; custom: boolean; items: { id: string; name: string; price: number; category: string; stillFile: string }[] }

type Tab = 'fit' | 'rig' | 'bake' | 'animate' | 'store'
const SLOT_ICON: Record<Slot, React.ReactNode> = {
  helmet: <I.HardHat size={15} />, visor: <I.Glasses size={15} />, suit: <I.Shirt size={15} />, gloves: <I.Hand size={15} />, boots: <I.Footprints size={15} />,
  cap: <I.Crown size={15} />, paddock: <I.Shirt size={15} />, accessory: <I.Watch size={15} />
}

function Select({ value, onChange, options, icon, label, testid }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; icon?: React.ReactNode; label?: string; testid?: string }) {
  return (
    <label className="sel">
      {label && <span className="lbl">{icon}{label}</span>}
      <span className="selbox">
        {!label && icon}
        <select data-testid={testid} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        <I.ChevronDown size={14} className="chev" />
      </span>
    </label>
  )
}

function Num({ label, value, onChange, step = 0.001, unit, testid }: { label: string; value: number; onChange: (v: number) => void; step?: number; unit?: string; testid?: string }) {
  const [txt, setTxt] = useState(String(value))
  useEffect(() => { setTxt(Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : '0') }, [value])
  return (
    <label className="num">
      <span>{label}</span>
      <input data-testid={testid} type="number" step={step} value={txt} onChange={(e) => { setTxt(e.target.value); const v = parseFloat(e.target.value); if (Number.isFinite(v)) onChange(v) }} />
      {unit && <em>{unit}</em>}
    </label>
  )
}

function Toggle({ on, onClick, icon, children, title }: { on: boolean; onClick: () => void; icon: React.ReactNode; children?: React.ReactNode; title?: string }) {
  return <button className={'tgl' + (on ? ' on' : '')} onClick={onClick} title={title} aria-pressed={on}>{icon}{children && <span>{children}</span>}</button>
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const studioRef = useRef<Studio | null>(null)
  const [, force] = useState(0)
  const rerender = useCallback(() => force((n) => n + 1), [])
  const [selected, setSelected] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('fit')
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' | 'info' } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [gizmo, setGizmo] = useState<GizmoMode>('translate')
  const [lighting, setLighting] = useState<Lighting>('showroom')
  const [camera, setCamera] = useState<CameraPreset>('three-quarter')
  const [units, setUnits] = useState<'cm' | 'mm'>('cm')
  const [view, setView] = useState({ grid: true, ruler: true, skeleton: false, bones: false, boxes: false, wire: false, turntable: false, snap: false })
  const [reduceMotion, setReduceMotion] = useState(false)
  const [osReduce, setOsReduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const calm = reduceMotion || osReduce
  const [time, setTime] = useState(0)
  const [dur, setDur] = useState(0)
  const [blender, setBlender] = useState<{ available: boolean; path: string | null }>({ available: false, path: null })
  const [apex, setApex] = useState<ApexStatus | null>(null)
  const [driverInfo, setDriverInfo] = useState({ name: '', bones: 0, vertices: 0 })
  const [saveOpen, setSaveOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [done, setDone] = useState<Record<string, boolean>>({})

  const notify = useCallback((text: string, kind: 'ok' | 'err' | 'info' = 'info') => { setToast({ text, kind }); window.setTimeout(() => setToast(null), 4200) }, [])
  const S = () => studioRef.current!

  // init studio + default driver
  useEffect(() => {
    const st = new Studio(canvasRef.current!, { onChange: rerender, onSelect: setSelected, onTime: (t, d) => { setTime(t); setDur(d) } })
    studioRef.current = st
    const ro = new ResizeObserver(() => st.resize()); ro.observe(canvasRef.current!)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMq = () => setOsReduce(mq.matches); mq.addEventListener('change', onMq)
    ;(async () => {
      const s = await window.wardrobe.settings.get().catch(() => ({} as { reduceMotion?: boolean }))
      if (s.reduceMotion) setReduceMotion(true)
      try {
        const buf = new Uint8Array(await (await fetch('wardrobe://models/driver_male_running.glb')).arrayBuffer())
        const info = await st.loadDriver('Meshy male driver (Mixamo, 60 fps Running).glb', [{ name: 'driver_male_running.glb', data: buf }])
        setDriverInfo({ name: 'Meshy male driver · Mixamo rig · 60 fps Running', bones: info.bones, vertices: info.vertices })
      } catch (e) { notify('Could not load the default driver: ' + (e as Error).message, 'err') }
      setBlender(await window.wardrobe.blender.status())
      setApex(await window.wardrobe.apex.status())
    })()
    ;(window as unknown as { __wardrobeStudio: Studio }).__wardrobeStudio = st
    return () => { ro.disconnect(); mq.removeEventListener('change', onMq); st.dispose(); studioRef.current = null }
  }, [notify, rerender])

  useEffect(() => { studioRef.current?.setReduceMotion(calm); document.documentElement.classList.toggle('calm', calm) }, [calm, driverInfo.bones])

  const st = studioRef.current
  const comps = st?.components ?? []
  const sel = comps.find((c) => c.id === selected) ?? null
  const selSpec: ComponentSpec | null = sel && st ? st.spec(sel) : null

  // ─── import
  const importBundles = useCallback(async (bundles: { name: string; files: InFile[] }[], asDriver = false) => {
    const s = studioRef.current; if (!s) return
    for (const b of bundles) {
      try {
        const slot = detectSlot(b.name + ' ' + b.files.map((f) => f.name).join(' '))
        const looksDriver = asDriver || /driver|character|avatar|body/i.test(b.name)
        if (looksDriver) {
          const info = await s.loadDriver(b.name, b.files)
          setDriverInfo({ name: b.name, bones: info.bones, vertices: info.vertices })
          notify('Driver loaded: ' + b.name + ' (' + info.bones + ' bones)', 'ok')
          continue
        }
        const c = await s.addFromFiles(b.name, b.files, slot)
        setDone((d) => ({ ...d, import: true, fit: true }))
        notify(c.name + ' added as ' + (SLOTS.find((x) => x.id === c.slot)?.label ?? c.slot) + ', auto-fitted and snapped to ' + c.bone.replace('mixamorig:', '') + (c.rigMode === 'skinned' ? ' and auto-rigged' : ''), 'ok')
      } catch (e) { notify((e as Error).message, 'err') }
    }
  }, [notify])

  const pickImport = async (kind: 'model' | 'driver' | 'animation') => {
    const bundles = await window.wardrobe.openFiles(kind)
    if (kind === 'animation') return importAnimations(bundles)
    await importBundles(bundles, kind === 'driver')
  }
  const importAnimations = async (bundles: { name: string; files: InFile[] }[]) => {
    const s = studioRef.current; if (!s) return
    for (const b of bundles) {
      try { const m = await loadModelFiles(b.name, b.files); if (!m.animations.length) { notify(b.name + ' has no animation clips.', 'err'); continue } s.addClips(m.animations.map((c) => { c.name = b.name.replace(/\.[a-z]+$/i, ''); return c })); notify('Animation added: ' + b.name, 'ok') } catch (e) { notify((e as Error).message, 'err') }
    }
  }

  useEffect(() => {
    let depth = 0
    const enter = (e: DragEvent) => { e.preventDefault(); depth++; setDragging(true) }
    const over = (e: DragEvent) => { e.preventDefault() }
    const leave = (e: DragEvent) => { e.preventDefault(); depth = Math.max(0, depth - 1); if (!depth) setDragging(false) }
    const drop = async (e: DragEvent) => {
      e.preventDefault(); depth = 0; setDragging(false)
      const files = [...(e.dataTransfer?.files ?? [])]
      const paths = files.map((f) => window.wardrobe.pathForFile(f)).filter(Boolean)
      if (!paths.length) return
      const bundles = await window.wardrobe.readFiles(paths)
      const anims = bundles.filter((b) => /anim|walk|idle|wave|dance|jump|pose/i.test(b.name) && !/driver/i.test(b.name) && e.shiftKey)
      if (anims.length) await importAnimations(anims)
      await importBundles(bundles.filter((b) => !anims.includes(b)))
    }
    window.addEventListener('dragenter', enter); window.addEventListener('dragover', over); window.addEventListener('dragleave', leave); window.addEventListener('drop', drop)
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop) }
  }, [importBundles])

  // ─── keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && /input|textarea|select/i.test(t.tagName)) return
      const s = studioRef.current; if (!s) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); s.undo() }
      else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); s.redo() }
      else if (e.key.toLowerCase() === 'w') { setGizmo('translate'); s.setGizmoMode('translate') }
      else if (e.key.toLowerCase() === 'e') { setGizmo('rotate'); s.setGizmoMode('rotate') }
      else if (e.key.toLowerCase() === 'r') { setGizmo('scale'); s.setGizmoMode('scale') }
      else if (e.key === ' ') { e.preventDefault(); s.playing ? s.pause() : s.play() }
      else if (e.key === 'Delete' && s.selected) s.removeComponent(s.selected)
      else if (e.key === 'Escape') setSaveOpen(false)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  // ─── workflow actions
  const targets = (): Component[] => (sel ? [sel] : comps)
  const act = {
    autoFit: () => { const s = S(); const t = targets(); if (!t.length) return notify('Drop or import a clothing item first.', 'err'); t.forEach((c) => { if (c.rigMode === 'skinned') s.detachRig(c); s.autoFit(c) }); setDone((d) => ({ ...d, fit: true })); notify('Auto-fit and snap done for ' + t.length + ' item(s).', 'ok') },
    autoRig: () => { const s = S(); const t = targets(); if (!t.length) return notify('Drop or import a clothing item first.', 'err'); try { let v = 0; t.forEach((c) => { v += s.autoRig(c).vertices }); setDone((d) => ({ ...d, rig: true })); notify('Auto-rigged ' + v.toLocaleString('en-GB') + ' vertices to the driver’s ' + s.bones.length + '-bone skeleton.', 'ok') } catch (e) { notify((e as Error).message, 'err') } },
    bake: () => { const s = S(); if (!comps.length) return notify('Nothing to bake yet.', 'err'); s.pushUndo(); s.bakeAll(); const n = s.normaliseTextures(2048); setDone((d) => ({ ...d, bake: true })); notify('Baked transforms (scale 1, 1, 1) and recalculated normals' + (n ? '; resized ' + n + ' texture(s) to 2048²' : '; textures kept at full detail') + '.', 'ok') },
    test: () => { const s = S(); setTab('animate'); const clip = s.clips.find((c) => /running/i.test(c.name)) ?? s.clips[0]; if (clip) { s.playClip(clip.name); if (!calm) s.play() } setDone((d) => ({ ...d, test: true })) },
    save: () => { if (!comps.length) return notify('Attach at least one clothing component before saving to Apex.', 'err'); setSaveOpen(true) }
  }

  const exportGlb = async (combined: boolean) => {
    const s = S(); setBusy('Exporting…')
    try { const data = combined ? await s.exportCombined() : await s.exportClothing(sel ?? undefined); const p = await window.wardrobe.saveExport(combined ? 'apex-driver-wardrobe.glb' : (sel?.name ?? 'apex-clothing') + '.glb', data); if (p) notify('Exported ' + p, 'ok') } catch (e) { notify('Export failed: ' + (e as Error).message, 'err') } finally { setBusy(null) }
  }

  const blenderRun = async (cmd: 'rig' | 'render' | 'bake') => {
    const s = S()
    if (!blender.available) return notify('Blender was not found. Choose blender.exe in Settings. The built-in tools work without Blender.', 'err')
    setBusy('Blender is working…')
    try {
      if (cmd === 'rig') {
        if (!sel) throw new Error('Select a component to rig in Blender.')
        const item = await s.exportClothing(sel)
        const driver = new Uint8Array(await (await fetch('wardrobe://models/driver_male_running.glb')).arrayBuffer())
        const r = await window.wardrobe.blender.run('rig', [{ role: 'driver', name: 'driver.glb', data: driver }, { role: 'item', name: 'item.glb', data: item }], { bone: sel.bone, mode: sel.slot === 'helmet' || sel.slot === 'cap' || sel.slot === 'visor' ? 'rigid' : 'transfer' })
        if (!r.ok || !r.data) throw new Error(r.error ?? 'Blender rig failed')
        await s.applyBlenderRig(sel, r.data)
        notify('Blender Data Transfer rig applied' + (r.report?.weightedVertices ? ' (' + r.report.weightedVertices + ' weighted vertices)' : '') + '.', 'ok')
      } else if (cmd === 'render') {
        const item = await s.exportClothing(sel ?? undefined)
        const r = await window.wardrobe.blender.run('render', [{ role: 'in', name: 'item.glb', data: item }], { size: '1024' })
        if (!r.ok) throw new Error(r.error ?? 'Blender render failed')
        notify('Blender studio render complete.', 'ok')
      } else {
        const item = await s.exportClothing(sel ?? undefined)
        const r = await window.wardrobe.blender.run('bake', [{ role: 'in', name: 'item.glb', data: item }], { 'max-texture': '2048' })
        if (!r.ok) throw new Error(r.error ?? 'Blender bake failed')
        notify('Blender bake complete.', 'ok')
      }
    } catch (e) { notify((e as Error).message, 'err') } finally { setBusy(null) }
  }

  const unitF = units === 'cm' ? 100 : 1000
  const clips = st?.clips ?? []
  const clipOptions = useMemo(() => [{ value: '__rest__', label: 'Rest bind pose' }, { value: '__tpose__', label: 'T-pose' }, { value: '__apose__', label: 'A-pose' }, ...clips.map((c) => ({ value: c.name, label: /running/i.test(c.name) ? 'Running (bundled, 60 fps)' : c.name + (c.name === 'Paddock Walk' ? ' (cockpit check walk)' : '') }))], [clips.length])

  const steps = [
    { id: 'import', label: 'Drop / Import item', icon: <I.Upload size={15} />, run: () => pickImport('model') },
    { id: 'fit', label: 'Auto-fit & snap', icon: <I.Scan size={15} />, run: act.autoFit },
    { id: 'rig', label: 'Auto-rig', icon: <I.Bone size={15} />, run: act.autoRig },
    { id: 'bake', label: 'Bake clean', icon: <I.PackageCheck size={15} />, run: act.bake },
    { id: 'test', label: 'Test animation', icon: <I.Play size={15} />, run: act.test },
    { id: 'save', label: 'Save to Apex', icon: <I.Save size={15} />, run: act.save }
  ]

  return (
    <div className="app">
      <header className="hero">
        <div className="brand">
          <div className="logo"><I.Shirt size={22} /></div>
          <div><h1>Apex <span>Wardrobe Creator</span></h1><p>Rig · fit · bake · animate · publish to the Driver &amp; Kit Store</p></div>
        </div>
        <div className="badges">
          <span className="badge" title="Active driver"><I.User size={13} /> {driverInfo.name || 'Loading driver…'}</span>
          <span className="badge"><I.Bone size={13} /> {driverInfo.bones} bones</span>
          <span className="badge"><I.Layers size={13} /> {comps.length} component{comps.length === 1 ? '' : 's'}</span>
          <span className={'badge ' + (blender.available ? 'good' : '')} title={blender.path ?? 'Built-in Three.js tools are used'}><I.Box size={13} /> Blender {blender.available ? 'engine ready' : 'not found · built-in tools'}</span>
          <span className={'badge ' + (apex?.detected ? 'good' : '')} title={apex?.dir}><I.Store size={13} /> Apex store {apex?.detected ? 'found' : 'will be created'}</span>
        </div>
        <div className="hero-actions">
          <Toggle on={calm} onClick={() => { const v = !reduceMotion; setReduceMotion(v); window.wardrobe.settings.set({ reduceMotion: v }) }} icon={<I.Pause size={14} />} title="Reduce motion">Reduce motion</Toggle>
          <button className="icon-btn" title="Settings" onClick={() => setSettingsOpen(true)}><I.Settings size={17} /></button>
        </div>
      </header>

      <nav className="steps" aria-label="Workflow">
        {steps.map((s, i) => (
          <button key={s.id} className={'step' + (done[s.id] ? ' done' : '') + (s.id === 'save' ? ' primary' : '')} onClick={s.run} data-testid={'step-' + s.id}>
            <span className="n">{done[s.id] ? <I.Check size={12} /> : i + 1}</span>{s.icon}<span>{s.label}</span>{i < steps.length - 1 && <I.ChevronRight size={14} className="arrow" />}
          </button>
        ))}
        <span className="spacer" />
        <button className="icon-btn" title="Undo (Ctrl+Z)" onClick={() => S().undo()}><I.Undo2 size={16} /></button>
        <button className="icon-btn" title="Redo (Ctrl+Y)" onClick={() => S().redo()}><I.Redo2 size={16} /></button>
      </nav>

      <main>
        <aside className="left panel">
          <div className="sec-title"><I.Package size={14} /> Components</div>
          <button className="btn wide" onClick={() => pickImport('model')}><I.FolderOpen size={15} /> Import item (.glb, .fbx, .obj, Meshy .zip)</button>
          <button className="btn wide ghost" onClick={() => pickImport('driver')}><I.User size={15} /> Swap driver model</button>
          <div className="list" data-testid="component-list">
            {!comps.length && <div className="empty"><I.MousePointerSquareDashed size={22} /><p>Drag a Meshy zip or model anywhere onto the driver. The slot, bone and size are set automatically.</p></div>}
            {comps.map((c) => (
              <div key={c.id} className={'item' + (c.id === selected ? ' on' : '')} onClick={() => S().select(c.id)} data-testid={'component-' + c.id}>
                <span className="slot-ic">{SLOT_ICON[c.slot]}</span>
                <span className="nm"><b>{c.name}</b><small>{SLOTS.find((s) => s.id === c.slot)?.label} · {c.bone.replace('mixamorig:', '')} · {c.rigMode === 'skinned' ? 'skinned' : 'bone attach'}</small></span>
                <button className="icon-btn sm" title={c.visible ? 'Hide' : 'Show'} onClick={(e) => { e.stopPropagation(); S().setVisible(c, !c.visible) }}>{c.visible ? <I.Eye size={14} /> : <I.EyeOff size={14} />}</button>
                <button className="icon-btn sm" title="Remove" onClick={(e) => { e.stopPropagation(); S().removeComponent(c.id) }}><I.Trash2 size={14} /></button>
              </div>
            ))}
          </div>
          <div className="sec-title"><I.Bone size={14} /> Mixamo skeleton</div>
          <div className="bones" data-testid="bone-tree">
            {(st?.boneTree() ?? []).map((b) => (
              <button key={b.name} className={'bone' + (st?.highlightBone === b.name ? ' hi' : '') + (sel?.bone === b.name ? ' used' : '')} style={{ paddingLeft: 8 + b.depth * 12 }}
                onClick={() => { const s = S(); s.highlightBone = b.name; s.setBoneMarkers(true); setView((v) => ({ ...v, bones: true })); if (sel && sel.rigMode === 'bone-attach') s.attachToBone(sel, b.name); else rerender() }} title={sel ? 'Attach ' + sel.name + ' to ' + b.name : b.name}>
                <I.Circle size={7} /> {b.name.replace('mixamorig:', '')}
              </button>
            ))}
          </div>
        </aside>

        <section className="stage">
          <canvas ref={canvasRef} data-testid="viewport" />
          <div className="vp-toolbar">
            <div className="group">
              <Toggle on={gizmo === 'translate'} onClick={() => { setGizmo('translate'); S().setGizmoMode('translate') }} icon={<I.Move3d size={15} />} title="Move (W)">Move</Toggle>
              <Toggle on={gizmo === 'rotate'} onClick={() => { setGizmo('rotate'); S().setGizmoMode('rotate') }} icon={<I.Rotate3d size={15} />} title="Rotate (E)">Rotate</Toggle>
              <Toggle on={gizmo === 'scale'} onClick={() => { setGizmo('scale'); S().setGizmoMode('scale') }} icon={<I.Scale3d size={15} />} title="Scale (R)">Scale</Toggle>
              <Toggle on={view.snap} onClick={() => { const v = !view.snap; setView({ ...view, snap: v }); S().setSnap(v) }} icon={<I.Magnet size={15} />} title="Snap: 5 mm / 5° / 0.01">Snap</Toggle>
            </div>
            <div className="group">
              <Toggle on={view.grid} onClick={() => { const v = !view.grid; setView({ ...view, grid: v }); S().setGrid(v) }} icon={<I.Grid3x3 size={15} />} title="Floor grid: 10 cm minor, 1 m major">Grid</Toggle>
              <Toggle on={view.ruler} onClick={() => { const v = !view.ruler; setView({ ...view, ruler: v }); S().setRuler(v) }} icon={<I.Ruler size={15} />} title="Height ruler 0–200 cm">Ruler</Toggle>
              <Toggle on={view.skeleton} onClick={() => { const v = !view.skeleton; setView({ ...view, skeleton: v }); S().setSkeleton(v) }} icon={<I.Bone size={15} />} title="Skeleton bones">Skeleton</Toggle>
              <Toggle on={view.boxes} onClick={() => { const v = !view.boxes; setView({ ...view, boxes: v }); S().setBoxes(v) }} icon={<I.Box size={15} />} title="Bounding boxes">Bounds</Toggle>
              <Toggle on={view.wire} onClick={() => { const v = !view.wire; setView({ ...view, wire: v }); S().setWireframe(v) }} icon={<I.Grid2x2 size={15} />} title="Wireframe">Wire</Toggle>
              <Toggle on={view.turntable} onClick={() => { const v = !view.turntable; setView({ ...view, turntable: v }); S().setTurntable(v) }} icon={<I.RotateCw size={15} />} title="Turntable">Turntable</Toggle>
            </div>
          </div>
          <div className="vp-top-right">
            <Select icon={<I.Sun size={14} />} testid="lighting" value={lighting} onChange={(v) => { setLighting(v as Lighting); S().setLighting(v as Lighting) }} options={[{ value: 'showroom', label: 'Showroom' }, { value: 'paddock', label: 'Paddock daylight' }, { value: 'garage', label: 'Pit garage' }, { value: 'inspect', label: 'Wireframe / UV inspect' }]} />
            <Select icon={<I.Camera size={14} />} testid="camera" value={camera} onChange={(v) => { setCamera(v as CameraPreset); S().cameraPreset(v as CameraPreset) }} options={[{ value: 'front', label: 'Front' }, { value: 'side', label: 'Side' }, { value: 'back', label: 'Back' }, { value: 'three-quarter', label: '3/4 view' }, { value: 'head', label: 'Head close-up' }]} />
          </div>
          <div className="vp-hint"><I.Mouse size={12} /> Drag to orbit · scroll to zoom · W / E / R gizmos · Ctrl+Z undo · drop models anywhere</div>
          <div className="vp-axes"><span className="x">X</span><span className="y">Y</span><span className="z">Z</span></div>
          {dragging && <div className="drop-overlay"><div><I.Download size={44} /><h2>Drop to add to the driver</h2><p>.glb · .gltf · .fbx · .obj · Meshy .zip — slot, bone and size are detected automatically</p></div></div>}
          {busy && <div className="busy"><I.Loader2 className="spin" size={18} /> {busy}</div>}
        </section>

        <aside className="right panel">
          <div className="tabs" role="tablist">
            {([['fit', 'Fit', <I.SlidersHorizontal size={15} />], ['rig', 'Rig', <I.Bone size={15} />], ['bake', 'Bake', <I.PackageCheck size={15} />], ['animate', 'Animate', <I.Film size={15} />], ['store', 'Store', <I.Store size={15} />]] as [Tab, string, React.ReactNode][]).map(([id, label, ic]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} data-testid={'tab-' + id}>{ic}<span>{label}</span></button>
            ))}
          </div>

          {tab === 'fit' && (
            <div className="tabpane" key="fit">
              {!sel && <div className="empty"><I.MousePointerClick size={22} /><p>Select a component in the list or click it in the viewport.</p></div>}
              {sel && selSpec && (
                <>
                  <div className="row2">
                    <Select label="Clothing slot" icon={<I.Shirt size={13} />} value={sel.slot} onChange={(v) => { S().setSlot(sel, v as Slot) }} options={SLOTS.map((s) => ({ value: s.id, label: s.label }))} />
                    <Select label="Target bone" icon={<I.Bone size={13} />} value={sel.bone} onChange={(v) => S().attachToBone(sel, v)} options={(st?.bones ?? []).map((b) => ({ value: b.name, label: b.name.replace('mixamorig:', '') }))} />
                  </div>
                  <div className="row2">
                    <Select label="Rig mode" icon={<I.Link size={13} />} value={sel.rigMode} onChange={(v) => { if (v === 'skinned') S().autoRig(sel); else S().detachRig(sel) }} options={[{ value: 'bone-attach', label: 'Bone attach (rigid)' }, { value: 'skinned', label: 'Skinned (weight transfer)' }]} />
                    <Select label="Size preset" icon={<I.Scaling size={13} />} value={sel.sizePreset} onChange={(v) => S().applySizePreset(sel, v as SizePreset)} options={['XS', 'S', 'M', 'L', 'XL', 'custom'].map((p) => ({ value: p, label: p === 'custom' ? 'Custom' : p }))} />
                  </div>
                  <div className="sec-title"><I.Move3d size={14} /> Position <Select icon={<I.Ruler size={12} />} value={units} onChange={(v) => setUnits(v as 'cm' | 'mm')} options={[{ value: 'cm', label: 'cm' }, { value: 'mm', label: 'mm' }]} /></div>
                  {sel.rigMode === 'skinned' ? <p className="note">Skinned items follow the skeleton. Switch to bone attach to move, rotate or scale by hand.</p> : (
                    <>
                      <div className="xyz">{(['x', 'y', 'z'] as const).map((a) => <Num key={a} label={a.toUpperCase()} unit={units} step={units === 'cm' ? 0.1 : 1} value={selSpec.position[a] * unitF} onChange={(v) => S().setTransform(sel, 'position', a, v / unitF)} testid={'pos-' + a} />)}</div>
                      <div className="sec-title"><I.Rotate3d size={14} /> Rotation (degrees)</div>
                      <div className="xyz">{(['x', 'y', 'z'] as const).map((a) => <Num key={a} label={a.toUpperCase()} unit="°" step={0.5} value={selSpec.rotation[a]} onChange={(v) => S().setTransform(sel, 'rotation', a, v)} />)}</div>
                      <div className="sec-title"><I.Scale3d size={14} /> Scale</div>
                      <div className="xyz">{(['x', 'y', 'z'] as const).map((a) => <Num key={a} label={a.toUpperCase()} step={0.005} value={selSpec.scale[a]} onChange={(v) => S().setTransform(sel, 'scale', a, v)} />)}</div>
                      <Num label="Uniform" step={0.005} value={(selSpec.scale.x + selSpec.scale.y + selSpec.scale.z) / 3} onChange={(v) => S().setUniformScale(sel, v)} />
                    </>
                  )}
                  <div className="btnrow">
                    <button className="btn" onClick={() => S().snapToBone(sel)}><I.Magnet size={14} /> Snap to bone</button>
                    <button className="btn" onClick={() => S().autoFit(sel)}><I.Scan size={14} /> Auto-fit</button>
                    <button className="btn" onClick={() => S().mirror(sel)}><I.FlipHorizontal2 size={14} /> Mirror L ↔ R</button>
                    <button className="btn ghost" onClick={() => S().resetComponent(sel)}><I.RotateCcw size={14} /> Reset</button>
                    <button className="btn ghost" onClick={() => S().duplicate(sel)}><I.Copy size={14} /> Duplicate</button>
                  </div>
                </>
              )}
              <div className="sec-title"><I.ClipboardList size={14} /> Live specification manifest</div>
              <Manifest specs={st?.specs() ?? []} units={units} />
            </div>
          )}

          {tab === 'rig' && (
            <div className="tabpane" key="rig">
              <p className="note">Auto-rig transfers the driver’s own skin weights to the clothing from its nearest body vertices, so suits, gloves and boots bend with the {driverInfo.bones}-bone Mixamo skeleton.</p>
              <div className="btnrow">
                <button className="btn primary" onClick={act.autoRig}><I.Bone size={14} /> Auto-rig {sel ? sel.name : 'all'}</button>
                <button className="btn" disabled={!sel || sel.rigMode !== 'skinned'} onClick={() => sel && S().detachRig(sel)}><I.Unlink size={14} /> Back to bone attach</button>
                <button className="btn" disabled={!sel || sel.rigMode !== 'skinned'} onClick={() => { const r = sel && S().cleanComponentWeights(sel); if (r) notify('Removed ' + r.removed + ' tiny influence(s) and normalised weights.', 'ok') }}><I.Eraser size={14} /> Clean &amp; normalise weights</button>
                <button className="btn" disabled={!sel} onClick={() => sel && S().rigidRig(sel)}><I.Lock size={14} /> Rigid bind to {sel?.bone.replace('mixamorig:', '') ?? 'bone'}</button>
              </div>
              {sel && sel.rigMode === 'skinned' && (() => { const w = S().weightStats(sel); return <div className="stats"><span>{w.verts.toLocaleString('en-GB')} skinned vertices</span><span className={w.unnorm ? 'warn' : ''}>{w.unnorm} not normalised</span><span className={w.zero ? 'warn' : ''}>{w.zero} unweighted</span></div> })()}
              <div className="sec-title"><I.Box size={14} /> Blender engine</div>
              <p className="note">{blender.available ? 'Blender found at ' + blender.path : 'Blender not found. The built-in rigging above works without it.'}</p>
              <div className="btnrow">
                <button className="btn" onClick={() => blenderRun('rig')} disabled={!sel}><I.Wand2 size={14} /> Blender Data Transfer rig</button>
                <button className="btn ghost" onClick={async () => { await window.wardrobe.blender.pick(); setBlender(await window.wardrobe.blender.status()) }}><I.FolderSearch size={14} /> Choose blender.exe</button>
              </div>
              <div className="sec-title"><I.Bone size={14} /> Bones ({st?.bones.length ?? 0})</div>
              <p className="note">Click a bone in the skeleton list on the left to attach the selected item to it.</p>
            </div>
          )}

          {tab === 'bake' && (
            <div className="tabpane" key="bake">
              <div className="btnrow">
                <button className="btn primary" onClick={act.bake}><I.PackageCheck size={14} /> Bake transforms &amp; scale</button>
                <button className="btn" disabled={!sel} onClick={() => sel && S().bakeTransforms(sel)}><I.Check size={14} /> Bake selected only</button>
                <button className="btn" onClick={() => { const n = S().normaliseTextures(2048); notify(n ? 'Resized ' + n + ' texture(s) to 2048².' : 'All textures are already 2048² or smaller.', 'ok') }}><I.Image size={14} /> Normalise textures to 2048²</button>
                <button className="btn" onClick={async () => { const d = await S().renderThumbnail(1024); const url = URL.createObjectURL(new Blob([d as BlobPart], { type: 'image/webp' })); const a = document.createElement('a'); a.href = url; a.download = 'wardrobe-thumbnail.webp'; a.click(); notify('Studio thumbnail rendered.', 'ok') }}><I.Camera size={14} /> Render studio thumbnail</button>
              </div>
              <div className="sec-title"><I.Download size={14} /> Clean export (full detail, zero decimation)</div>
              <div className="btnrow">
                <button className="btn" onClick={() => exportGlb(false)}><I.FileDown size={14} /> Export {sel ? 'selected component' : 'clothing'} GLB</button>
                <button className="btn" onClick={() => exportGlb(true)}><I.FileArchive size={14} /> Export driver + wardrobe GLB</button>
              </div>
              <div className="sec-title"><I.Box size={14} /> Blender engine</div>
              <div className="btnrow">
                <button className="btn" onClick={() => blenderRun('bake')}><I.Box size={14} /> Blender bake</button>
                <button className="btn" onClick={() => blenderRun('render')}><I.Clapperboard size={14} /> Blender studio render</button>
              </div>
            </div>
          )}

          {tab === 'animate' && (
            <div className="tabpane" key="animate">
              <Select label="Animation clip" icon={<I.Film size={13} />} value={st?.currentClip || '__rest__'} onChange={(v) => S().playClip(v)} options={clipOptions} testid="clip" />
              <div className="btnrow transport">
                <button className="btn" title="Previous frame" onClick={() => S().step(-1)}><I.SkipBack size={15} /></button>
                <button className="btn primary" onClick={() => (st?.playing ? S().pause() : S().play())} data-testid="play">{st?.playing ? <I.Pause size={15} /> : <I.Play size={15} />} {st?.playing ? 'Pause' : 'Play'}</button>
                <button className="btn" title="Next frame" onClick={() => S().step(1)}><I.SkipForward size={15} /></button>
                <button className="btn" onClick={() => S().stop()}><I.Square size={14} /> Stop</button>
                <Toggle on={st?.loop ?? true} onClick={() => S().setLoop(!(st?.loop ?? true))} icon={<I.Repeat size={15} />}>Loop</Toggle>
              </div>
              <label className="slider"><span>Frame {Math.round(time * 60)} / {Math.round(dur * 60)} · {time.toFixed(2)} s</span><input type="range" min={0} max={dur || 1} step={1 / 60} value={time} onChange={(e) => S().seek(parseFloat(e.target.value))} /></label>
              <label className="slider"><span>Speed {st?.speed ?? 1}×</span><input type="range" min={0.25} max={2} step={0.25} value={st?.speed ?? 1} onChange={(e) => { S().setSpeed(parseFloat(e.target.value)); rerender() }} /></label>
              <button className="btn wide ghost" onClick={() => pickImport('animation')}><I.FilePlus size={15} /> Import Mixamo animation (.fbx / .glb)</button>
              {calm && <p className="note">Reduce motion is on: clips stay paused until you press Play.</p>}
            </div>
          )}

          {tab === 'store' && (
            <div className="tabpane" key="store">
              <button className="btn wide primary" onClick={act.save} data-testid="save-to-apex"><I.Save size={15} /> Save to Apex — Driver &amp; Kit Store</button>
              <p className="note">Saves to <code>{apex?.dir ?? '…'}</code></p>
              <div className="btnrow"><button className="btn ghost" onClick={() => window.wardrobe.apex.openFolder()}><I.FolderOpen size={14} /> Open folder</button><button className="btn ghost" onClick={async () => setApex(await window.wardrobe.apex.status())}><I.RefreshCw size={14} /> Refresh</button></div>
              <div className="sec-title"><I.Store size={14} /> Published items ({apex?.items.length ?? 0})</div>
              <div className="store-list">
                {apex?.items.map((it) => (
                  <div key={it.id} className="store-item">
                    <img src={'wardrobe://store/' + it.stillFile} alt="" onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden' }} />
                    <span><b>{it.name}</b><small>{STORE_CATEGORIES.find((c) => c.id === it.category)?.label} · {it.price ? it.price.toLocaleString('en-GB') + ' AC¢' : 'Free'}</small></span>
                    <button className="icon-btn sm" title="Remove from store" onClick={async () => { await window.wardrobe.apex.remove(it.id); setApex(await window.wardrobe.apex.status()) }}><I.Trash2 size={14} /></button>
                  </div>
                ))}
                {!apex?.items.length && <div className="empty"><p>No Wardrobe Creator items published yet.</p></div>}
              </div>
            </div>
          )}
        </aside>
      </main>

      {saveOpen && st && <SaveModal studio={st} apex={apex} onClose={() => setSaveOpen(false)} onSaved={async (name) => { setSaveOpen(false); setDone((d) => ({ ...d, save: true })); setApex(await window.wardrobe.apex.status()); notify('Saved “' + name + '” to the Apex Driver & Kit Store.', 'ok') }} />}
      {settingsOpen && <SettingsModal apex={apex} blender={blender} onClose={() => setSettingsOpen(false)} onChanged={async () => { setApex(await window.wardrobe.apex.status()); setBlender(await window.wardrobe.blender.status()) }} />}
      {toast && <div className={'toast ' + toast.kind} role="status">{toast.kind === 'ok' ? <I.CheckCircle2 size={16} /> : toast.kind === 'err' ? <I.AlertTriangle size={16} /> : <I.Info size={16} />}{toast.text}</div>}
    </div>
  )
}

function Manifest({ specs, units }: { specs: ComponentSpec[]; units: 'cm' | 'mm' }) {
  if (!specs.length) return <p className="note">No components attached yet.</p>
  const f = units === 'cm' ? 100 : 1000
  return (
    <div className="manifest" data-testid="manifest">
      {specs.map((s) => (
        <div key={s.id} className="mrow">
          <b>{s.name}</b>
          <dl>
            <dt>Slot</dt><dd>{SLOTS.find((x) => x.id === s.slot)?.label}</dd>
            <dt>Bone</dt><dd>{s.bone.replace('mixamorig:', '')}</dd>
            <dt>Rig</dt><dd>{s.rigMode}</dd>
            <dt>Position ({units})</dt><dd>{(s.position.x * f).toFixed(1)}, {(s.position.y * f).toFixed(1)}, {(s.position.z * f).toFixed(1)}</dd>
            <dt>Rotation (°)</dt><dd>{s.rotation.x}, {s.rotation.y}, {s.rotation.z}</dd>
            <dt>Scale</dt><dd>{s.scale.x}, {s.scale.y}, {s.scale.z}</dd>
            <dt>Size</dt><dd>{s.sizePreset}</dd>
            <dt>Dimensions (cm)</dt><dd>{s.dimensionsCm.x} × {s.dimensionsCm.y} × {s.dimensionsCm.z}</dd>
            <dt>Vertices</dt><dd>{s.vertexCount.toLocaleString('en-GB')} · {s.triangleCount.toLocaleString('en-GB')} tris · {s.materialCount} mat.</dd>
            <dt>Source</dt><dd>{s.sourceFile}</dd>
          </dl>
        </div>
      ))}
    </div>
  )
}

function SaveModal({ studio, apex, onClose, onSaved }: { studio: Studio; apex: ApexStatus | null; onClose: () => void; onSaved: (name: string) => void }) {
  const specs = studio.specs()
  const cat0 = suggestCategory(specs.map((s) => s.slot))
  const [name, setName] = useState('')
  const [price, setPrice] = useState(DEFAULT_PRICE[cat0])
  const [category, setCategory] = useState<StoreCategory>(cat0)
  const [desc, setDesc] = useState('')
  const [personal, setPersonal] = useState(true)
  const [credit, setCredit] = useState('3D model made by Liam Gate in Meshy')
  const [thumb, setThumb] = useState<string | null>(null)
  const [thumbData, setThumbData] = useState<Uint8Array | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  useEffect(() => { studio.renderThumbnail(768).then((d) => { setThumbData(d); setThumb(URL.createObjectURL(new Blob([d as BlobPart], { type: 'image/webp' }))) }).catch(() => undefined) }, [studio])
  const save = async () => {
    const errs = validateListing({ name, price, description: desc, category })
    if (errs.length) return setErr(errs.join(' '))
    setSaving(true)
    try {
      studio.pushUndo(); studio.bakeAll()
      const glb = await studio.exportClothing()
      const combined = await studio.exportCombined()
      const still = thumbData ?? (await studio.renderThumbnail(768))
      await window.wardrobe.apex.save({ name, price, description: desc, category, credit: credit + (personal ? ' (personal use only)' : ''), personalUse: personal, driver: { model: studio.driverName, bones: studio.bones.length, heightCm: Math.round(studio.driverHeight * 1000) / 10 }, components: studio.specs(), glb, still, stillExt: 'webp', combined })
      onSaved(name)
    } catch (e) { setErr((e as Error).message) } finally { setSaving(false) }
  }
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" role="dialog" aria-label="Save to Apex" data-testid="save-modal">
        <div className="modal-head"><I.Save size={18} /><h2>Save to Apex — Driver &amp; Kit Store</h2><button className="icon-btn" onClick={onClose}><I.X size={16} /></button></div>
        <div className="modal-body">
          <div className="thumb">{thumb ? <img src={thumb} alt="Studio thumbnail" /> : <I.Loader2 className="spin" />}<small>Transparent studio thumbnail</small></div>
          <div className="form">
            <label className="fld"><span><I.Tag size={13} /> Item name</span><input data-testid="save-name" autoFocus value={name} maxLength={80} placeholder="e.g. Custom Carbon Helmet" onChange={(e) => setName(e.target.value)} /></label>
            <div className="row2">
              <label className="fld"><span><I.Coins size={13} /> Price (Apex Credits, 0 = free)</span><input data-testid="save-price" type="number" min={0} step={50} value={price} onChange={(e) => setPrice(Math.max(0, Math.round(Number(e.target.value) || 0)))} /></label>
              <Select label="Store category" icon={<I.LayoutGrid size={13} />} value={category} onChange={(v) => setCategory(v as StoreCategory)} options={STORE_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />
            </div>
            <label className="fld"><span><I.AlignLeft size={13} /> Brief description</span><textarea data-testid="save-desc" rows={3} maxLength={400} value={desc} placeholder="Shown on the Driver & Kit Store listing" onChange={(e) => setDesc(e.target.value)} /></label>
            <label className="fld"><span><I.BadgeCheck size={13} /> Credit</span><input value={credit} onChange={(e) => setCredit(e.target.value)} /></label>
            <label className="check"><input type="checkbox" checked={personal} onChange={(e) => setPersonal(e.target.checked)} /> Personal use only</label>
            <div className="sec-title"><I.ClipboardList size={14} /> Specifications saved with this item</div>
            <Manifest specs={specs} units="cm" />
            <p className="note">Folder: <code>{apex?.dir}</code></p>
            {err && <div className="err"><I.AlertTriangle size={14} /> {err}</div>}
          </div>
        </div>
        <div className="modal-foot"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={saving} onClick={save} data-testid="save-confirm">{saving ? <I.Loader2 className="spin" size={15} /> : <I.Save size={15} />} Save to Apex</button></div>
      </div>
    </div>
  )
}

function SettingsModal({ apex, blender, onClose, onChanged }: { apex: ApexStatus | null; blender: { available: boolean; path: string | null }; onClose: () => void; onChanged: () => void }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal small" role="dialog" aria-label="Settings">
        <div className="modal-head"><I.Settings size={18} /><h2>Settings</h2><button className="icon-btn" onClick={onClose}><I.X size={16} /></button></div>
        <div className="modal-body col">
          <div className="sec-title"><I.Store size={14} /> Apex Career Sim data folder</div>
          <p className="note"><code>{apex?.apexUserData}</code>{apex?.custom ? ' (chosen by you)' : apex?.detected ? ' (detected)' : ' (not found yet — it is created when Apex Career Sim first runs)'}</p>
          <div className="btnrow"><button className="btn" onClick={async () => { await window.wardrobe.apex.pickFolder(); onChanged() }}><I.FolderSearch size={14} /> Choose folder</button><button className="btn ghost" onClick={async () => { await window.wardrobe.apex.resetFolder(); onChanged() }}><I.RotateCcw size={14} /> Auto-detect</button></div>
          <div className="sec-title"><I.Box size={14} /> Blender</div>
          <p className="note">{blender.available ? blender.path : 'Not found. Optional: the built-in tools work without Blender.'}</p>
          <div className="btnrow"><button className="btn" onClick={async () => { await window.wardrobe.blender.pick(); onChanged() }}><I.FolderSearch size={14} /> Choose blender.exe</button></div>
          <p className="note">3D driver and clothing models by Liam Gate (Meshy). Personal use only.</p>
        </div>
      </div>
    </div>
  )
}
