// v1.4.2 GT-style garage collection: big real AC skin previews per bay (or a neutral text tile),
// with stats. The garage hero is a real Commons pit-garage photo. No drawn garage or cars.
import { motion } from 'framer-motion'
import { LIVERIES, STAGE_LABEL, type CareerCar, type CarLink, type OwnedCar } from '@shared/career'
import { CarPhoto } from './media'
import { useCalm } from '../../lib/motion'
import { useCareer } from '../../lib/career'
import { pinSkin } from '@shared/career'
import { useEffect } from 'react'

export function GarageCollection({ slots, cars, catalog, links, selected, onSelect, compact = false }: { slots: number; cars: OwnedCar[]; catalog: CareerCar[]; links: Record<string, CarLink>; selected?: string | null; onSelect?: (uid: string) => void; compact?: boolean }) {
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  const w = compact ? 220 : 300
  useEffect(() => {
    const onSkin = (ev: Event) => {
      const skin = (ev as CustomEvent).detail?.skin
      if (!skin) return
      const path = String((ev as CustomEvent).detail?.path || '')
      const folder = path.split(/[\\/]/).pop()?.toLowerCase()
      useCareer.getState().act((st) => {
        const own = st.cars.find((c) => (st.links?.[c.carId]?.carId || '').toLowerCase() === folder)
          ?? (selected ? st.cars.find((c) => c.uid === selected) : undefined)
        return own ? pinSkin(st, own.uid, skin) : st
      })
    }
    window.addEventListener('apex:skin-updated', onSkin)
    return () => window.removeEventListener('apex:skin-updated', onSkin)
  }, [selected])
  return (
    <div data-testid="garage-collection" style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${w}px, 1fr))`, gap: 12 }}>
      {Array.from({ length: slots }).map((_, i) => {
        const own = cars[i]
        const def = own ? catalog.find((c) => c.id === own.carId) : undefined
        if (!own || !def) return (
          <div key={`empty${i}`} style={{ height: w * 0.56 + 54, borderRadius: 14, border: '1px dashed var(--line)', display: 'grid', placeItems: 'center', color: 'var(--text-3)', fontSize: 12.5, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Bay {i + 1} · empty</div>
        )
        return (
          <motion.div key={own.uid} role="button" tabIndex={0} onClick={() => onSelect?.(own.uid)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(own.uid) } }} initial={{ opacity: 0, y: reduce ? 0 : 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.06 }} whileHover={reduce ? undefined : { y: -4 }}
            style={{ padding: 0, textAlign: 'left', borderRadius: 14, overflow: 'hidden', cursor: 'pointer', color: 'inherit', background: 'rgba(255,255,255,0.02)', border: `1.5px solid ${selected === own.uid ? 'var(--accent)' : 'var(--line)'}` }} data-narrate={def.name}>
            <div style={{ display: 'flex', justifyContent: 'center', padding: 8, position: 'relative' }}>
              <CarPhoto car={def} link={links[def.id]} skin={own.activeSkin} width={Math.min(w, 296)} />
            </div>
            <div style={{ padding: '8px 10px' }}>
              <div className="row spread"><b style={{ fontSize: 14 }}>{def.name}</b><span className="chip" style={{ fontSize: 10 }}>{STAGE_LABEL[own.stage]}</span></div>
              <div className="dim" style={{ fontSize: 11 }}>Bay {i + 1} · {def.era}{def.drivetrain ? ` · ${def.drivetrain}` : ''} · {own.events} events{own.activeSkin ? ` · skin ${own.activeSkin}` : ''}{own.livery ? ` · colourway ${LIVERIES.find((l) => l.id === own.livery)?.name ?? own.livery}` : ''}</div>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
