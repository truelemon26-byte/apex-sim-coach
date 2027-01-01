// Showroom alloy models restored from the Drive 1.0.51 drive-14 installer.
const glbs = import.meta.glob('../../assets/alloys3d/*.glb', { eager: true, query: '?url', import: 'default' })
const thumbs = import.meta.glob('../../assets/alloys3d/*-thumb.png', { eager: true, query: '?url', import: 'default' })
const logos = import.meta.glob('../../assets/logos/**/*.{png,svg,webp,jpg}', { eager: true, query: '?url', import: 'default' })
const brands = import.meta.glob('../../assets/brands/*.{png,svg}', { eager: true, query: '?url', import: 'default' })
const series = import.meta.glob('../../assets/series/*.{png,svg}', { eager: true, query: '?url', import: 'default' })
const trophies = import.meta.glob('../../assets/trophies/trophy_{endurance,vintage-*}.webp', { eager: true, query: '?url', import: 'default' })

function fileUrl(map, name) {
  const hit = Object.entries(map).find(([path]) => path.endsWith('/' + name))
  return hit ? hit[1] : ''
}

export const ALLOY_CATALOG = [
  { id: 'stock', brand: 'Factory', name: 'Stock alloys', glb: '', thumb: '' },
  { id: 'bmw-m-826m', brand: 'BMW M', name: 'BMW M Style 826M', file: 'bmw-826m' },
  { id: 'subaru-sti-5spoke', brand: 'Subaru STI', name: 'Subaru WRX STI 5-Spoke', file: 'subaru-sti-5spoke' },
  { id: 'vw-estoril', brand: 'Volkswagen', name: 'VW Estoril', file: 'vw-estoril' },
  { id: 'oz-rally-racing', brand: 'OZ Racing', name: 'OZ Rally Racing', file: 'oz-rally-racing' },
  { id: 'oz-superturismo-lm', brand: 'OZ Racing', name: 'OZ Superturismo LM', file: 'oz-superturismo-lm' },
  { id: 'oz-ultraleggera-hlt', brand: 'OZ Racing', name: 'OZ Ultraleggera HLT', file: 'oz-ultraleggera-hlt' },
  { id: 'oz-leggera-hlt', brand: 'OZ Racing', name: 'OZ Leggera HLT', file: 'oz-leggera-hlt' },
  { id: 'oz-superturismo-evo', brand: 'OZ Racing', name: 'OZ Superturismo Evo', file: 'oz-superturismo-evo' },
  { id: 'oz-formula-hlt', brand: 'OZ Racing', name: 'OZ Formula HLT', file: 'oz-formula-hlt' },
  { id: 'bbs-lm', brand: 'BBS', name: 'BBS LM', file: 'bbs-lm' },
  { id: 'volk-te037', brand: 'Volk Racing', name: 'Volk TE37', file: 'volk-te037' },
  { id: 'rotiform-six', brand: 'Rotiform', name: 'Rotiform SIX', file: 'rotiform-six' },
  { id: 'yokohama-avs-5', brand: 'Yokohama', name: 'Yokohama AVS Model 5', file: 'yokohama-avs-5' },
  { id: 'vossen-lc109t', brand: 'Vossen', name: 'Vossen LC-109T', file: 'vossen-lc109t' },
  { id: 'tsw-sebring', brand: 'TSW', name: 'TSW Sebring', file: 'tsw-sebring' },
  { id: 'bbs-e07', brand: 'BBS', name: 'BBS E07', file: 'bbs-e07' },
  { id: 'bbs-super-rs', brand: 'BBS', name: 'BBS Super RS', file: 'bbs-super-rs' },
  { id: 'bbs-ch-r', brand: 'BBS', name: 'BBS CH-R', file: 'bbs-ch-r' },
  { id: 'bbs-fi-r', brand: 'BBS', name: 'BBS FI-R', file: 'bbs-fi-r' },
  { id: 'bbs-ci-r', brand: 'BBS', name: 'BBS CI-R', file: 'bbs-ci-r' },
  { id: 'fox-five-double-spoke', brand: 'Fox Racing', name: 'Fox HIRO Satin Silver With Polished Lip', file: 'fox-five-double-spoke' },
  { id: 'fox-multi-spoke', brand: 'Fox Racing', name: 'Fox PF3 Satin Bronze', file: 'fox-multi-spoke' },
  { id: 'fox-black-red', brand: 'Fox Racing', name: 'Fox VR3 Satin Black With Red Lip', file: 'fox-black-red' },
  { id: 'fox-black-silver-close', brand: 'Fox Racing', name: 'Fox HIRO Gloss Black With Polished Lip', file: 'fox-black-silver-close' },
  { id: 'fox-black-silver-five', brand: 'Fox Racing', name: 'Fox FX004 Gloss Black', file: 'fox-black-silver-five' },
  { id: 'fox-black-silver-multi', brand: 'Fox Racing', name: 'Fox BMA Black Polish', file: 'fox-black-silver-multi' },
  { id: 'fox-black-multi', brand: 'Fox Racing', name: 'Fox FX9 Gloss Black', file: 'fox-black-multi' },
  { id: 'fox-heavy-duty-black', brand: 'Fox Racing', name: 'Fox ADV Satin Black', file: 'fox-heavy-duty-black' },
  { id: 'fox-midnight-spoke', brand: 'Fox Racing', name: 'Fox PF3 Gloss Black', file: 'fox-midnight-spoke' },
  { id: 'fox-motorsport', brand: 'Fox Racing', name: 'Fox VR4 Satin Silver', file: 'fox-motorsport' },
  { id: 'fox-silver-spoke', brand: 'Fox Racing', name: 'Fox FX004 Silver', file: 'fox-silver-spoke' }
].map((row) => row.id === 'stock' ? row : {
  ...row,
  glb: fileUrl(glbs, row.file + '.glb'),
  thumb: fileUrl(thumbs, row.file + '-thumb.png')
})

export function alloyById(id) {
  return ALLOY_CATALOG.find((a) => a.id === id) || ALLOY_CATALOG[0]
}

/** Keep every restored drive-14 image in the renderer bundle even when a screen does not import it yet. */
export const DRIVE14_PACKED_ASSETS = [
  ...Object.values(glbs),
  ...Object.values(thumbs),
  ...Object.values(logos),
  ...Object.values(brands),
  ...Object.values(series),
  ...Object.values(trophies)
]
