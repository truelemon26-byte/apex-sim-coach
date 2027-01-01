import { motion } from 'framer-motion'
import { useCalm } from '../../lib/motion'
import { Lock } from 'lucide-react'
import { kartGoverningBody } from '@shared/career/kartGoverningBody'
import type { CareerState } from '@shared/career'
import motorsportUkLogo from '../../assets/logos/motorsport-uk.png'
import fiaKartingLogo from '../../assets/logos/fia-karting.svg'
import alfa_romeo_default from '../../assets/brands/alfa-romeo.svg'
import honda_default from '../../assets/brands/honda.svg'
import peugeot_default from '../../assets/brands/peugeot.svg'
import audi_default from '../../assets/brands/audi.svg'
import ford_default from '../../assets/brands/ford.svg'
import toyota_default from '../../assets/brands/toyota.svg'
import amg_default from '../../assets/brands/amg.svg'
import hyundai_default from '../../assets/brands/hyundai.svg'
import renault_default from '../../assets/brands/renault.svg'
import opel_default from '../../assets/brands/opel.svg'
import bmw_default from '../../assets/brands/bmw.svg'
import lotus_default from '../../assets/brands/lotus.svg'
import mclaren_default from '../../assets/brands/mclaren.svg'
import porsche_default from '../../assets/brands/porsche.svg'
import ferrari_default from '../../assets/brands/ferrari.svg'
import lamborghini_default from '../../assets/brands/lamborghini.svg'
import pagani_default from '../../assets/brands/pagani.png'
import nissan_default from '../../assets/brands/nissan.svg'
import volkswagen_default from '../../assets/brands/volkswagen.svg'
import abarth_default from '../../assets/brands/abarth.png'
import mini_default from '../../assets/brands/mini.png'
import fiat_default from '../../assets/brands/fiat.svg'
import mazda_default from '../../assets/brands/mazda-white.png'
import jaguar_default from '../../assets/brands/jaguar.png'
import land_rover_default from '../../assets/brands/land-rover.svg'
import jeep_default from '../../assets/brands/jeep-white.png'
import gmc_default from '../../assets/brands/gmc.png'
import aston_default from '../../assets/brands/aston-martin.png'
import chevrolet_default from '../../assets/brands/chevrolet-bowtie.svg'
import subaru_default from '../../assets/brands/subaru-oval.png'
import citroen_default from '../../assets/brands/citroen-white.svg'
import skoda_default from '../../assets/brands/skoda.svg'
import volvo_default from '../../assets/brands/volvo-white.svg'
import maserati_default from '../../assets/brands/maserati.png'
import ruf_default from '../../assets/brands/ruf.svg'
import shelby_default from '../../assets/brands/shelby-circle.png'
import cadillac_default from '../../assets/brands/cadillac-white.svg'
import ginetta_default from '../../assets/brands/ginetta.svg'
import ktm_default from '../../assets/brands/ktm.svg'
import praga_default from '../../assets/brands/praga-white.svg'
import glickenhaus_default from '../../assets/brands/glickenhaus.png'
import tatuus_default from '../../assets/brands/tatuus.svg'
import dallara_default from '../../assets/brands/dallara.svg'
import mygale_default from '../../assets/brands/mygale.png'
import alpine_default from '../../assets/brands/alpine.svg'
import williams_default from '../../assets/brands/williams.svg'
import haas_default from '../../assets/brands/haas.svg'
import redbull_default from '../../assets/brands/red-bull.svg'
import racingbulls_default from '../../assets/brands/racing-bulls.svg'
import tyrrell_default from '../../assets/brands/tyrrell.svg'
import lola_default from '../../assets/brands/lola.svg'
import oreca_default from '../../assets/brands/oreca.svg'
import suzuki_default from '../../assets/brands/suzuki.svg'
import lada_default from '../../assets/brands/lada.svg'
import mitsubishi_default from '../../assets/brands/mitsubishi.svg'
import skip_default from '../../assets/brands/skip-barber.svg'
import lexus_default from '../../assets/brands/lexus.svg'
import bentley_default from '../../assets/brands/bentley.svg'
import dodge_default from '../../assets/brands/dodge.svg'
import lancia_default from '../../assets/brands/lancia.svg'
import rolls_default from '../../assets/brands/rolls-royce.svg'
import bugatti_default from '../../assets/brands/bugatti.svg'
import koenigsegg_default from '../../assets/brands/koenigsegg.svg'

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
  'brand-fiat': fiat_default,
  'brand-mazda': mazda_default,
  'brand-jaguar': jaguar_default,
  'brand-land-rover': land_rover_default,
  'brand-jeep': jeep_default,
  'brand-gmc': gmc_default,
  'brand-aston': aston_default,
  'brand-chevrolet': chevrolet_default,
  'brand-subaru': subaru_default,
  'brand-citroen': citroen_default,
  'brand-skoda': skoda_default,
  'brand-volvo': volvo_default,
  'brand-maserati': maserati_default,
  'brand-ruf': ruf_default,
  'brand-shelby': shelby_default,
  'brand-cadillac': cadillac_default,
  'brand-ginetta': ginetta_default,
  'brand-ktm': ktm_default,
  'brand-praga': praga_default,
  'brand-glickenhaus': glickenhaus_default,
  'brand-tatuus': tatuus_default,
  'brand-dallara': dallara_default,
  'brand-mygale': mygale_default,
  'brand-alpine': alpine_default,
  'brand-williams': williams_default,
  'brand-haas': haas_default,
  'brand-red-bull': redbull_default,
  'brand-racing-bulls': racingbulls_default,
  'brand-tyrrell': tyrrell_default,
  'brand-lola': lola_default,
  'brand-oreca': oreca_default,
  'brand-suzuki': suzuki_default,
  'brand-lada': lada_default,
  'brand-mitsubishi': mitsubishi_default,
  'brand-skip-barber': skip_default,
  'brand-lexus': lexus_default,
  'brand-bentley': bentley_default,
  'brand-dodge': dodge_default,
  'brand-lancia': lancia_default,
  'brand-rolls-royce': rolls_default,
  'brand-bugatti': bugatti_default,
  'brand-koenigsegg': koenigsegg_default
}

/** Near-black official marks that disappear on the dark tile. Backdrop only; colours stay as published. */
var DARK_MARK = new Set(['vwclub', 'club-audi', 'club-renault', 'club-opel'])

export var BRAND_HERO_GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 148px), 1fr))',
  gap: 12
}

export function BrandHero({ id, brand, title, line, colour, locked, selected, delay = 0, testid, onClick, tall, career }: {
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
  career?: Pick<CareerState, 'seasons' | 'currentSeason'>
}) {
  const calm = useCalm()
  const logo = id === 'brand-go-karts' ? brandLogoFor(id, career)?.src : (BRAND_LOGOS as Record<string, string>)[id]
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
      <div style={{ height: tall ? 124 : 110, display: 'grid', placeItems: 'center', padding: '12px 14px 8px' }}>
        {logo ? <span style={{
          display: 'grid',
          placeItems: 'center',
          width: '100%',
          height: '100%',
          borderRadius: 12,
          background: DARK_MARK.has(id) ? 'rgba(236,238,242,0.94)' : 'transparent'
        }}><img src={logo} alt="" style={{ width: '100%', height: '100%', maxHeight: tall ? 104 : 94, maxWidth: '92%', objectFit: 'contain' }} /></span> : <b>{brand}</b>}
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

export function brandLogoFor(id?: string | null, career?: Pick<CareerState, 'seasons' | 'currentSeason'>): { src: string; darkMark: boolean } | null {
  if (!id) return null
  if (id === 'brand-go-karts') {
    return { src: kartGoverningBody(career).logoKey === 'fia-karting' ? fiaKartingLogo : motorsportUkLogo, darkMark: false }
  }
  const src = (BRAND_LOGOS as Record<string, string>)[id]
  return src ? { src, darkMark: DARK_MARK.has(id) } : null
}

export function DealerBrandHeading({ label, brandId, career }: { label: string; brandId?: string | null; career?: Pick<CareerState, 'seasons' | 'currentSeason'> }) {
  const logo = brandLogoFor(brandId, career)
  return (
    <h2
      data-testid="dealer-heading"
      style={{ margin: '4px 0 0', fontSize: 24, display: 'inline-flex', alignItems: 'center', gap: 10 }}
    >
      <span>{label}</span>
      {logo && (
        <span
          data-testid="dealer-heading-logo"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: 28,
            padding: logo.darkMark ? '2px 6px' : 0,
            borderRadius: logo.darkMark ? 6 : 0,
            background: logo.darkMark ? 'rgba(236,238,242,0.94)' : 'transparent'
          }}
        >
          <img
            src={logo.src}
            alt=""
            style={{ height: logo.darkMark ? 22 : 28, width: 'auto', maxWidth: 88, objectFit: 'contain', display: 'block' }}
          />
        </span>
      )}
    </h2>
  )
}
