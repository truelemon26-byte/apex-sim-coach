import { motion } from 'framer-motion'
import { useCalm } from '../../lib/motion'
import { Lock } from 'lucide-react'
import alfa_romeo_default from '../../assets/brands/alfa-romeo.png'
import honda_default from '../../assets/brands/honda.png'
import peugeot_default from '../../assets/brands/peugeot.png'
import audi_default from '../../assets/brands/audi.png'
import ford_default from '../../assets/brands/ford.png'
import toyota_default from '../../assets/brands/toyota.png'
import amg_default from '../../assets/brands/amg.png'
import hyundai_default from '../../assets/brands/hyundai.png'
import renault_default from '../../assets/brands/renault.png'
import opel_default from '../../assets/brands/opel.png'
import bmw_default from '../../assets/brands/bmw.png'
import lotus_default from '../../assets/brands/lotus.png'
import mclaren_default from '../../assets/brands/mclaren.png'
import porsche_default from '../../assets/brands/porsche.png'
import ferrari_default from '../../assets/brands/ferrari.png'
import lamborghini_default from '../../assets/brands/lamborghini.png'
import pagani_default from '../../assets/brands/pagani.png'
import nissan_default from '../../assets/brands/nissan.png'
import volkswagen_default from '../../assets/brands/volkswagen.png'
import abarth_default from '../../assets/brands/abarth.png'
import mini_default from '../../assets/brands/mini.png'
import fiat_default from '../../assets/brands/fiat.svg'

export var BRAND_LOGOS = {
  'club-alfa-romeo': alfa_romeo_default,
  'club-honda': honda_default,
  'club-peugeot': peugeot_default,
  'club-audi': audi_default,
  'club-ford': ford_default,
  'club-toyota': toyota_default,
  'club-mercedes': amg_default,
  'club-hyundai': hyundai_default,
  'club-renault': renault_default,
  'club-opel': opel_default,
  'club-bmw': bmw_default,
  'club-lotus': lotus_default,
  'club-mclaren': mclaren_default,
  'club-porsche': porsche_default,
  'club-ferrari': ferrari_default,
  'club-lamborghini': lamborghini_default,
  'club-pagani': pagani_default,
  'club-nissan': nissan_default,
  vwclub: volkswagen_default,
  'brand-abarth': abarth_default,
  'brand-mini': mini_default,
  'brand-fiat': fiat_default
}

export var BRAND_HERO_GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 148px), 1fr))',
  gap: 12
}

export function BrandHero({ id, brand, title, line, colour, locked, selected, delay = 0, testid, onClick, tall }: {
  id: string
  brand: string
  title: string
  line: string
  colour: string
  locked: boolean
  selected: boolean
  delay?: number
  testid: string
  onClick: () => void
  tall: boolean
}) {
  const calm = useCalm()
  const logo = (BRAND_LOGOS as Record<string, string>)[id]
  return (
    <motion.button
      type="button"
      className="club-tile"
      data-testid={testid}
      data-brand={id}
      data-locked={locked ? '1' : '0'}
      aria-pressed={selected}
      onClick={onClick}
      initial={calm ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: calm ? 0 : delay, duration: 0.32 }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        width: '100%',
        minHeight: tall ? 196 : 176,
        padding: 0,
        overflow: 'hidden',
        cursor: 'pointer',
        textAlign: 'center',
        color: '#fff',
        borderRadius: 16,
        border: `1px solid ${selected ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.10)'}`,
        background: 'linear-gradient(180deg, rgba(28,32,42,0.92), rgba(8,10,16,0.96))',
        boxShadow: selected ? `0 0 0 1px ${colour}88, 0 12px 28px rgba(0,0,0,0.4)` : '0 10px 22px rgba(0,0,0,0.32)'
      }}
    >
      <div style={{ height: tall ? 124 : 110, display: 'grid', placeItems: 'center', padding: '18px 20px 10px' }}>
        {logo ? <img src={logo} alt="" style={{ maxHeight: tall ? 84 : 74, maxWidth: '68%', objectFit: 'contain' }} /> : <b>{brand}</b>}
      </div>
      <div style={{ padding: '2px 12px 14px' }}>
        <div className="eyebrow" style={{ color: 'rgba(255,255,255,0.62)', letterSpacing: '0.12em', fontSize: 10 }}>{brand}</div>
        <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: '-0.02em', marginTop: 3 }}>{title}</div>
        <div className="row" style={{ gap: 6, marginTop: 6, fontSize: 11, opacity: 0.86, justifyContent: 'center' }}>
          {locked && <Lock size={11} />}
          <span>{line}</span>
        </div>
      </div>
    </motion.button>
  )
}
