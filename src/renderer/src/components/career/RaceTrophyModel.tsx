// Race and championship trophy cards: the 1st, 2nd or 3rd place podium model only.
// No photo. If the model file is missing, a plain placeholder and the install prompt.
import { useEffect, useRef, useState } from 'react'
import { bundledTrophyUrl, podiumModelForSavedTrophy, trophyFullUrl, type Trophy } from '@shared/career'
import { disposeObject, loadTrophyModel } from './trophyLoad'
import { loadThree, webglOk } from './TrophyCabinet3D'
import { trophyPresetPosition } from '@shared/career'

async function availableModelUrl(file: string): Promise<string | null> {
  for (const url of [bundledTrophyUrl(file), trophyFullUrl(file)]) {
    try {
      const res = await fetch(url)
      if (res.ok) return url
    } catch { /* missing model */ }
  }
  return null
}

export function RaceTrophyModel({ trophy, size = 96 }: { trophy: Pick<Trophy, 'title' | 'tier'>; size?: number }) {
  const model = podiumModelForSavedTrophy(trophy)
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')

  useEffect(() => {
    let dead = false
    let dispose: (() => void) | null = null
    setState('loading')
    ;(async () => {
      const url = await availableModelUrl(model.file)
      if (dead) return
      if (!url || !webglOk() || !host.current) { setState('missing'); return }
      try {
        const L = await loadThree()
        if (dead || !host.current) return
        const renderer = new L.T.WebGLRenderer({ antialias: true, alpha: true })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.setSize(size, size * 1.2, false)
        renderer.outputColorSpace = L.T.SRGBColorSpace
        host.current.appendChild(renderer.domElement)
        const scene = new L.T.Scene()
        const camera = new L.T.PerspectiveCamera(30, 1 / 1.2, 0.05, 40)
        const [x, y, z] = trophyPresetPosition('hero')
        camera.position.set(x, y, z)
        camera.lookAt(0, 0, 0)
        scene.add(new L.T.AmbientLight(0xc5d4ea, 0.45))
        const key = new L.T.DirectionalLight(0xfff6ee, 1.3); key.position.set(-3, 5, 4); scene.add(key)
        const obj = await loadTrophyModel(L, renderer, url, { full: true, envMapIntensity: 1.2, isDead: () => dead })
        if (dead) { disposeObject(obj); renderer.dispose(); return }
        obj.position.set(0, 0, 0); obj.scale.set(1, 1, 1); obj.updateMatrixWorld(true)
        const box = new L.T.Box3().setFromObject(obj)
        const h = box.getSize(new L.T.Vector3()).y
        obj.scale.setScalar(1.15 / Math.max(h, 1e-4)); obj.updateMatrixWorld(true)
        obj.position.sub(new L.T.Box3().setFromObject(obj).getCenter(new L.T.Vector3()))
        scene.add(obj)
        let raf = 0
        const loop = () => { if (dead) return; obj.rotation.y += 0.008; renderer.render(scene, camera); raf = requestAnimationFrame(loop) }
        loop()
        dispose = () => { cancelAnimationFrame(raf); disposeObject(obj); renderer.dispose(); renderer.domElement.remove() }
        setState('ready')
      } catch {
        if (!dead) setState('missing')
      }
    })()
    return () => { dead = true; dispose?.() }
  }, [model.file, size])

  return (
    <div data-testid="race-trophy-model" data-place={model.id} data-file={model.file} data-state={state} style={{ width: size, height: size * 1.2, display: 'grid', placeItems: 'center' }}>
      <div ref={host} style={{ width: size, height: size * 1.2, display: state === 'ready' ? 'block' : 'none' }} />
      {state !== 'ready' && (
        <div data-testid="race-trophy-placeholder" style={{ width: size, minHeight: size, borderRadius: 12, border: '1px solid var(--line)', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 8, fontSize: 11 }}>
          <div>
            <b>{model.name}</b>
            <div className="dim" style={{ marginTop: 4 }}>{state === 'loading' ? 'Loading 3D model…' : 'Model not installed. Use Install trophy models.'}</div>
          </div>
        </div>
      )}
    </div>
  )
}
