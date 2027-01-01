// Licence unlock: a unique 3D model per licence, turning slowly, with fireworks.
// Drop the model at src/renderer/src/assets/licences/<id>.glb and the sounds at
// resources/licences/sfx/{reveal,firework,celebrate}.mp3 (played by playLicenceCeremony, v1.5.37). Missing files fall back
// to the flat card and the existing synth cue, so nothing breaks before they arrive.
import { useEffect, useRef } from 'react'
import { useCalm } from '../../lib/motion'
import { disposeObject3D, disposeRenderer } from '../../lib/threeDispose'
import type { LicenceDef } from '@shared/career'
import { licenceModelFor, licenceModelUrl } from '@shared/career/licenceModels'
import { fitLicenceModel } from '@shared/career/licenceFit'

const COLOUR: Record<string, string> = {
  novice: '#9aa3b5', club: '#35f29a', national: '#3b82f6', international: '#ffd23f',
  'rally-novice': '#c4b5a0', 'rally-club': '#f59e0b', 'rally-national': '#ef4444',
}

// v1.5.37: Liam's full-detail models, served by the main process (apexlicence://models/<model>.glb).
const modelFor = (id: string) => { const m = licenceModelFor(id); return m ? licenceModelUrl(m.model) : undefined }

// v1.5.37: the ceremony sounds (reveal, firework, celebrate) are played once by celebrationSfx → playLicenceCeremony()
// from Liam's bundled files in resources/licences/sfx/, so the 3D reveal does not play them a second time. The old
// apex-sfx://licences/ URL was never served (no protocol handler) and would be blocked by the CSP anyway.

export function LicenceReveal({ l, onDone }: { l: LicenceDef; onDone?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  // v1.5.38 audit: OS reduced motion OR Settings → Reduce motion (it used to follow the OS setting only)
  const reduce = useCalm()
  const colour = COLOUR[l.id] ?? '#9aa3b5'
  const url = modelFor(l.id)

  useEffect(() => {
    const el = ref.current
    if (!el || !url) return
    let dead = false
    let raf = 0
    // v1.5.38 audit: everything created here is released on unmount (the old cleanup hook was never assigned, so each
    // licence ceremony leaked a WebGL context and the full-detail model's GPU memory)
    let renderer: { dispose(): void; forceContextLoss?: () => void } | null = null
    let model: Parameters<typeof disposeObject3D>[0] = null
    ;(async () => {
      const T = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
      if (dead) return
      // no WebGL (e.g. jsdom tests): keep the flat licence card instead of logging a renderer error
      const probe = document.createElement('canvas')
      if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return
      const r = new T.WebGLRenderer({ antialias: true, alpha: true })
      renderer = r
      r.setPixelRatio(Math.min(2, devicePixelRatio || 1))
      r.setSize(el.clientWidth || 420, el.clientHeight || 320)
      r.outputColorSpace = T.SRGBColorSpace
      el.appendChild(r.domElement)
      const scene = new T.Scene()
      const w = el.clientWidth || 420
      const h = el.clientHeight || 320
      const cam = new T.PerspectiveCamera(32, w / h, 0.01, 50)
      scene.add(new T.HemisphereLight(0xffffff, 0x222233, 1.1))
      const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 2); scene.add(key)
      const rim = new T.PointLight(colour, 8, 6); rim.position.set(-1.5, 0.5, -1); scene.add(rim)
      const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
      const gltf = await loader.loadAsync(url).catch(() => null)
      if (!gltf) return // missing / broken file: the flat licence card stays
      const pivot = new T.Group()
      model = pivot
      if (dead) { disposeObject3D(gltf.scene); return }
      const root = gltf.scene
      const box = new T.Box3().setFromObject(root)
      const size = box.getSize(new T.Vector3()); const centre = box.getCenter(new T.Vector3())
      const fit = fitLicenceModel({ size, centre, aspect: w / h, fovDeg: 32, fill: 0.78 })
      root.scale.setScalar(fit.scale)
      root.position.set(fit.offset.x, fit.offset.y, fit.offset.z)
      pivot.add(root)
      pivot.position.y = reduce ? 0 : -0.45
      scene.add(pivot)
      cam.position.set(0, 0, fit.cameraZ)
      cam.lookAt(0, 0, 0)
      cam.updateProjectionMatrix()
      const t0 = performance.now()
      const loop = () => {
        if (dead) return
        const t = (performance.now() - t0) / 1000
        pivot.rotation.y = reduce ? 0.45 : t * 0.45
        pivot.position.y = reduce ? 0 : -0.45 + Math.min(0.45, t * 0.6)
        r.render(scene, cam)
        if (!reduce) raf = requestAnimationFrame(loop)
      }
      loop()
    })()
    return () => {
      dead = true; cancelAnimationFrame(raf)
      disposeObject3D(model); model = null
      disposeRenderer(renderer); renderer = null
      el.replaceChildren()
    }
  }, [url, reduce, colour])

  if (!url) return null
  return <div ref={ref} data-testid={`licence-reveal-${l.id}`} style={{ width: 420, height: 320, margin: '0 auto' }} />
}

export function Fireworks({ colour }: { colour: string }) {
  const reduce = useCalm() // v1.5.38 audit: Settings → Reduce motion too, not only the OS setting
  if (reduce) return null
  const bursts = Array.from({ length: 3 }).map((_, b) => ({ delay: 0.6 + b * 0.45, x: [-120, 40, 150][b] }))
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {bursts.map((b, bi) => Array.from({ length: 18 }).map((_, i) => {
        const ang = (i / 18) * Math.PI * 2
        return <span key={`${bi}-${i}`} style={{
          position: 'absolute', left: `calc(50% + ${b.x}px)`, top: '38%', width: 4, height: 4, borderRadius: '50%',
          background: i % 3 === 0 ? colour : '#fff',
          animation: `apexFirework 1.1s ease-out ${b.delay}s both`,
          ['--fx' as string]: `${Math.cos(ang) * 90}px`, ['--fy' as string]: `${Math.sin(ang) * 90}px`,
        }} />
      }))}
      <style>{`@keyframes apexFirework { from { transform: translate(0,0) scale(1); opacity: 1 } to { transform: translate(var(--fx), var(--fy)) scale(0.3); opacity: 0 } }`}</style>
    </div>
  )
}
