// Licence unlock: a unique 3D model per licence, turning slowly, with fireworks.
// Drop the model at src/renderer/src/assets/licences/<id>.glb and the sounds at
// resources/licences/sfx/{reveal,firework,celebrate}.mp3 (played by playLicenceCeremony, v1.5.37). Missing files fall back
// to the flat card and the existing synth cue, so nothing breaks before they arrive.
import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import type { LicenceDef } from '@shared/career'
import { licenceModelFor, licenceModelUrl } from '@shared/career/licenceModels'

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
  const reduce = !!useReducedMotion()
  const colour = COLOUR[l.id] ?? '#9aa3b5'
  const url = modelFor(l.id)

  useEffect(() => {
    const el = ref.current
    if (!el || !url) return
    let dead = false
    let raf = 0
    ;(async () => {
      const T = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
      if (dead) return
      // no WebGL (e.g. jsdom tests): keep the flat licence card instead of logging a renderer error
      const probe = document.createElement('canvas')
      if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setPixelRatio(Math.min(2, devicePixelRatio))
      renderer.setSize(el.clientWidth, el.clientHeight)
      renderer.outputColorSpace = T.SRGBColorSpace
      el.appendChild(renderer.domElement)
      const scene = new T.Scene()
      const cam = new T.PerspectiveCamera(32, el.clientWidth / el.clientHeight, 0.01, 20)
      cam.position.set(0, 0.15, 2.2)
      scene.add(new T.HemisphereLight(0xffffff, 0x222233, 1.1))
      const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 2); scene.add(key)
      const rim = new T.PointLight(colour, 8, 6); rim.position.set(-1.5, 0.5, -1); scene.add(rim)
      const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
      const gltf = await loader.loadAsync(url)
      if (dead) return
      const root = gltf.scene
      const box = new T.Box3().setFromObject(root)
      const size = box.getSize(new T.Vector3()); const centre = box.getCenter(new T.Vector3())
      root.position.sub(centre)
      const s = 1.4 / Math.max(size.x, size.y, size.z)
      root.scale.setScalar(s)
      root.position.y = -0.6
      scene.add(root)
      const t0 = performance.now()
      const loop = () => {
        if (dead) return
        const t = (performance.now() - t0) / 1000
        root.rotation.y = reduce ? 0.5 : t * 0.45
        root.position.y = reduce ? 0 : -0.6 + Math.min(0.6, t * 0.8)
        renderer.render(scene, cam)
        if (!reduce) raf = requestAnimationFrame(loop)
      }
      loop()
    })()
    return () => {
      dead = true; cancelAnimationFrame(raf)
      ;(el as HTMLDivElement & { __cleanup?: () => void }).__cleanup?.()
      el.replaceChildren()
    }
  }, [url, reduce, colour])

  if (!url) return null
  return <div ref={ref} data-testid={`licence-reveal-${l.id}`} style={{ width: 420, height: 320, margin: '0 auto' }} />
}

export function Fireworks({ colour }: { colour: string }) {
  const reduce = useReducedMotion()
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
