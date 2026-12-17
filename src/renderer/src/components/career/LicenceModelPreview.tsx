// v1.5.37: 3D preview of all six of Liam's full-detail licence models on Career → Licences.
// One WebGL viewer shows the selected model; it turns slowly, or shows a still frame under reduced motion.
import { useEffect, useRef, useState } from 'react'
import { useCalm } from '../../lib/motion'
import { disposeObject3D, disposeRenderer } from '../../lib/threeDispose'
import { LICENCES } from '@shared/career'
import { LICENCE_MODELS, licenceModelUrl, type LicenceModelId } from '@shared/career/licenceModels'

export function LicenceModelPreview() {
  const [sel, setSel] = useState<LicenceModelId>('rookie')
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useCalm()
  const [failed, setFailed] = useState(false)
  const def = LICENCE_MODELS.find((m) => m.model === sel)!
  const lic = def.licenceId ? LICENCES.find((l) => l.id === def.licenceId) : undefined

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let dead = false
    let raf = 0
    let dispose: (() => void) | undefined
    setFailed(false)
    ;(async () => {
      try {
        const T = await import('three')
        const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
        const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
        if (dead) return
        // no WebGL (e.g. jsdom tests): leave the preview empty instead of logging a renderer error
        const probe = document.createElement('canvas')
        if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) { setFailed(true); return }
        const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
        renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1))
        renderer.setSize(el.clientWidth || 420, el.clientHeight || 320)
        renderer.outputColorSpace = T.SRGBColorSpace
        el.replaceChildren(renderer.domElement)
        const scene = new T.Scene()
        const cam = new T.PerspectiveCamera(32, (el.clientWidth || 420) / (el.clientHeight || 320), 0.01, 20)
        cam.position.set(0, 0.1, 2.3)
        scene.add(new T.HemisphereLight(0xffffff, 0x222233, 1.2))
        const key = new T.DirectionalLight(0xffffff, 1.8); key.position.set(2, 3, 2); scene.add(key)
        const fill = new T.DirectionalLight(0xbfd4ff, 0.6); fill.position.set(-2, 1, -1); scene.add(fill)
        const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
        dispose = () => disposeRenderer(renderer)
        const gltf = await loader.loadAsync(licenceModelUrl(sel))
        if (dead) { disposeObject3D(gltf.scene); return }
        const root = gltf.scene
        const box = new T.Box3().setFromObject(root)
        const size = box.getSize(new T.Vector3()); const centre = box.getCenter(new T.Vector3())
        root.position.sub(centre)
        root.scale.setScalar(1.5 / Math.max(size.x, size.y, size.z))
        scene.add(root)
        const t0 = performance.now()
        const loop = () => {
          if (dead) return
          root.rotation.y = reduce ? 0.5 : ((performance.now() - t0) / 1000) * 0.45
          renderer.render(scene, cam)
          if (!reduce) raf = requestAnimationFrame(loop)
        }
        loop()
        // v1.5.38 audit: switching models (or leaving the tab) frees the old model's geometry, materials and textures
        // and the WebGL context; before, only the renderer was disposed and every model viewed stayed in GPU memory
        dispose = () => { disposeObject3D(root); disposeRenderer(renderer) }
      } catch {
        if (!dead) setFailed(true)
      }
    })()
    return () => { dead = true; cancelAnimationFrame(raf); dispose?.(); el.replaceChildren() }
  }, [sel, reduce])

  return (
    <div className="card" data-testid="licence-model-preview" style={{ padding: 18, marginBottom: 16 }}>
      <div className="row spread" style={{ alignItems: 'baseline' }}>
        <div><div className="eyebrow">3D licence models · made by Liam Gate in Meshy · full detail</div><b style={{ fontSize: 18 }}>{def.label}</b></div>
        <span className="dim" style={{ fontSize: 12 }}>{lic ? `Shown for ${lic.name}` : 'Not mapped to a career licence yet'}</span>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        {LICENCE_MODELS.map((m) => (
          <button key={m.model} className={`btn sm${sel === m.model ? ' primary' : ''}`} data-testid={`licence-model-${m.model}`} aria-pressed={sel === m.model} onClick={() => setSel(m.model)}>{m.label.replace(' Road Licence', '').replace(' Road', '')}</button>
        ))}
      </div>
      <div ref={ref} data-testid="licence-model-canvas" data-model={sel} data-calm={reduce ? 'true' : 'false'} style={{ width: '100%', height: 340, marginTop: 10 }} />
      {failed && <div className="dim" style={{ fontSize: 12 }}>The 3D preview could not load this model.</div>}
      <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>Rookie, Class D, Class C and Pro are the Novice, Club, National and International circuit licences. Class B and Class A are here to preview until you decide whether they belong to Rally or future tiers.{reduce ? ' Reduced motion: still view.' : ''}</div>
    </div>
  )
}
