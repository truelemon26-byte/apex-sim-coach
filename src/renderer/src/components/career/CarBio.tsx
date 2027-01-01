// Content Manager-style car page: fields from ui/ui_car.json, with researched sales blurbs replacing mod changelogs. Curves draw themselves on enter.
import { useEffect, useRef, useState } from 'react'
import type { CarBio, CurvePoint } from '@shared/cars/uiBio'
import { countryFlag } from '@shared/cars/uiBio'
import { carSalesBlurb } from '@shared/career/carSalesBlurbs'
import { api } from '../../lib/api'
import { useCalm } from '../../lib/motion'
import { acIdFor } from './media'
import type { CareerCar, CarLink } from '@shared/career'

const cache = new Map<string, Promise<CarBio>>()
export function clearCarBioCache() { cache.clear() }

function useCarBio(acId: string | null) {
  const [bio, setBio] = useState<CarBio | null>(null)
  useEffect(() => {
    if (!acId || !api?.career?.carBio) { setBio(null); return }
    if (!cache.has(acId)) cache.set(acId, api.career.carBio(acId).catch(() => ({ tags: [], specs: {}, torqueCurve: [], powerCurve: [] })))
    let live = true
    cache.get(acId)!.then((b) => live && setBio(b))
    return () => { live = false }
  }, [acId])
  return bio
}

function Curve({ points, label, unit, colour }: { points: CurvePoint[]; label: string; unit: string; colour: string }) {
  const calm = useCalm()
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const g = c?.getContext('2d')
    if (!c || !g || points.length < 2) return
    const w = c.width, h = c.height, pad = 8
    const maxX = Math.max(...points.map((p) => p.rpm)) || 1
    const maxY = Math.max(...points.map((p) => p.value)) || 1
    let raf = 0
    const draw = (t: number) => {
      g.clearRect(0, 0, w, h)
      g.strokeStyle = colour
      g.lineWidth = 2.4
      g.beginPath()
      const n = Math.max(2, Math.round(points.length * t))
      points.slice(0, n).forEach((p, i) => {
        const x = pad + (p.rpm / maxX) * (w - pad * 2)
        const y = h - pad - (p.value / maxY) * (h - pad * 2)
        i ? g.lineTo(x, y) : g.moveTo(x, y)
      })
      g.stroke()
    }
    if (calm) { draw(1); return }
    let t = 0
    const step = () => { t = Math.min(1, t + 0.06); draw(t); if (t < 1) raf = requestAnimationFrame(step) }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [points, calm, colour])
  if (points.length < 2) return null
  return (
    <div data-testid={`car-curve-${unit}`} style={{ minWidth: 0 }}>
      <div className="dim" style={{ fontSize: 11, marginBottom: 4 }}>{label} <span className="mono">({unit})</span></div>
      <canvas ref={ref} width={280} height={120} aria-label={`${label} curve`} style={{ width: '100%', height: 120 }} />
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return <><span className="dim">{k}</span><span>{v}</span></>
}

export function CarBioPanel({ car, link }: { car: CareerCar; link?: CarLink }) {
  const acId = acIdFor(car, link)
  const bio = useCarBio(acId)
  const [more, setMore] = useState(false)
  const desc = carSalesBlurb(car.id) ?? ''
  const flag = bio ? countryFlag(bio.country) : ''
  const specLine = bio ? (['bhp', 'torque', 'weight', 'pwratio', 'topspeed', 'acceleration'] as const).map((k) => bio.specs[k]).filter(Boolean) : []
  const clamp = desc.length > 280
  const shown = !more && clamp ? desc.slice(0, 280).trimEnd() + '…' : desc
  const hasBio = !!bio && Boolean(bio.name || bio.brand || bio.class || bio.country || bio.year || bio.parent || bio.author || bio.tags.length || specLine.length || bio.torqueCurve.length >= 2 || bio.powerCurve.length >= 2)
  if (!hasBio && !desc) return null
  return (
    <div data-testid="car-bio" style={{ marginTop: 12, textAlign: 'left' }}>
      {bio?.name && <div style={{ fontWeight: 900, fontSize: 18, letterSpacing: '-0.02em' }}>{bio.name}</div>}
      {bio && bio.tags.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{bio.tags.map((t) => <span key={t} className="chip" style={{ fontSize: 10 }}>{t}</span>)}</div>}
      {bio && (bio.brand || bio.class || bio.country || bio.year || bio.parent || bio.author) && (
        <div className="kv" style={{ fontSize: 12.5, marginTop: 10 }}>
          {bio.brand && <Row k="Brand" v={bio.brand} />}
          {bio.class && <Row k="Class" v={bio.class} />}
          {bio.country && <Row k="Country" v={flag ? `${flag} ${bio.country}` : bio.country} />}
          {bio.year && <Row k="Year" v={String(bio.year)} />}
          {bio.parent && <Row k="Parent" v={bio.parent} />}
          {bio.author && <Row k="Author" v={bio.author} />}
        </div>
      )}
      {specLine.length > 0 && <div className="mono" data-testid="car-bio-specs" style={{ fontSize: 12.5, marginTop: 10, lineHeight: 1.5 }}>{specLine.join(' · ')}</div>}
      {desc && <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 10 }} data-testid="car-bio-desc">{shown}{clamp && <button className="btn sm ghost" style={{ marginLeft: 6 }} onClick={() => setMore((m) => !m)}>{more ? 'Less' : 'More'}</button>}</div>}
      {bio && (bio.torqueCurve.length > 1 || bio.powerCurve.length > 1) && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
          <Curve points={bio.torqueCurve} label="Torque" unit="Nm" colour="#f5c16c" />
          <Curve points={bio.powerCurve} label="Power" unit="bhp" colour="#ff4d6a" />
        </div>
      )}
    </div>
  )
}
