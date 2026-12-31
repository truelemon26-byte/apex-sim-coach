// Real-world dealership facts applied to every career car: manufacturer, category, price and download page.
// Prices are pounds sterling, stored in the existing numeric price field (1 AC¢ is treated as £1 so the ledger stays consistent).
// ECB euro reference rate on 30 Dec 2026: 1 EUR = 0.83448 GBP.
// https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-gbp.en.html
import type { CareerCar, SeriesId } from './catalog'

export const EUR_GBP_2026_12_30 = 0.83448
export const STEAM_AC = 'https://store.steampowered.com/app/244210/Assetto_Corsa/'

export type PriceBasis = 'list' | 'used' | 'auction' | 'published-cap' | 'estimate'
export type DealerCategory = 'road' | 'luxury' | 'super' | 'hyper' | 'gt' | 'btcc' | 'endurance' | 'rally' | 'f1' | 'junior-formula' | 'kart' | 'offroad'

export interface CatalogueFacts {
  manufacturer: string
  category: DealerCategory
  price: number
  priceBasis: PriceBasis
  priceSourceUrl: string
  priceNote: string
  downloadUrl: string
  priceEstimate?: true
}

const gbp = (eur: number) => Math.round(eur * EUR_GBP_2026_12_30)

/** Published figures used where a specific car price was verified. Everything else is a flagged estimate. */
export const PUBLISHED_PRICES: Record<string, Omit<CatalogueFacts, 'manufacturer' | 'category' | 'downloadUrl'>> = {
  'hh-abarth500': { price: 16100, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/mini/mini/14164/abarth-500-esseesse-v-mini-cooper-s', priceNote: 'UK price when new, April 2009: £16,100.' },
  'hh-s-gr-yaris': { price: 33495, priceBasis: 'list', priceSourceUrl: 'https://media.toyota.co.uk/pricing-announcement-puts-toyotas-gr-yaris-on-track-for-launch/', priceNote: 'UK on-the-road price of the GR Yaris Circuit Pack at launch: £33,495. The catalogue car is the 1st Edition RZ High Performance; Toyota listed Circuit Pack as the higher launch price.' },
  'sc-porsche-911-gt3-rs': { price: 131296, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-geneva-motor-show/new-porsche-911-gt3-rs-packs-493bhp-0', priceNote: 'UK list price of the 991.1 GT3 RS at launch: £131,296. The Kunos car is that generation.' },
  'hc-ferrari-laferrari': { price: 1150000, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/ferrari/laferrari/62979/ferrari-laferrari-price-specs-and-all-the-details', priceNote: 'UK price when new: £1,150,000.' },
  'hc-mclaren-p1': { price: 866000, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/ferrari/laferrari/62979/ferrari-laferrari-price-specs-and-all-the-details', priceNote: 'UK price when new, listed beside the LaFerrari: £866,000.' },
  'hc-porsche-918-spyder': { price: 712088, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/ferrari/laferrari/62979/ferrari-laferrari-price-specs-and-all-the-details', priceNote: 'UK price of the 918 Spyder Weissach Package: £712,088.' },
  'rec-gt4-porsche-cayman-gt4-clubsport': { price: gbp(157000), priceBasis: 'list', priceSourceUrl: 'https://newsroom.porsche.com/en/products/porsche-world-premiere-new-718-cayman-gt4-clubsport-16733.html', priceNote: `Porsche 718 Cayman GT4 Clubsport Competition, January 2019: €157,000 plus VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(157000).toLocaleString('en-GB')}. VAT is extra.` },
  'rec-gt3-mercedes-amg-gt3-evo': { price: gbp(399000), priceBasis: 'list', priceSourceUrl: 'https://www.24hseries.com/news/inside-the-2020-mercedes-amg-gt3-andlsquo-evo-stefan-wendl', priceNote: `Mercedes-AMG GT3 Evo sprint spec: €399,000 without tax. Converted at the ECB rate of 30 Dec 2026 to £${gbp(399000).toLocaleString('en-GB')}.` },
  'rec-formula-tatuus-smp-formula-4': { price: gbp(79500 + 18500), priceBasis: 'published-cap', priceSourceUrl: 'https://www.gotothegrid.com/en/blog/formula-4-france-technical-specifications-and-budget', priceNote: `FIA 2026 Formula 4 cap: €79,500 chassis plus €18,500 engine, excluding VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(98000).toLocaleString('en-GB')}. The SMP Formula 4 car is a Tatuus F4.` },
  'rec-formula-mygale-21-formule-4-gen-2': { price: gbp(79500 + 18500), priceBasis: 'published-cap', priceSourceUrl: 'https://www.gotothegrid.com/en/blog/formula-4-france-technical-specifications-and-budget', priceNote: `Same FIA 2026 Formula 4 cap as the Tatuus: €98,000 excluding VAT, £${gbp(98000).toLocaleString('en-GB')} at the ECB rate of 30 Dec 2026.` },
  'rec-formula-dallara-f2-2018': { price: gbp(500000 + 67000), priceBasis: 'list', priceSourceUrl: 'https://www.thecheckeredflag.co.uk/2022/03/formula-2-a-closer-look-at-the-dallara-f2-18/', priceNote: `Dallara F2/18 completed chassis €500,000 plus Mecachrome engine €67,000. Converted at the ECB rate of 30 Dec 2026 to £${gbp(567000).toLocaleString('en-GB')}. The 2024 F2 car price was not separately published in the sources checked.` },
  'f2-dallara-f2-2018': { price: gbp(500000 + 67000), priceBasis: 'list', priceSourceUrl: 'https://www.thecheckeredflag.co.uk/2022/03/formula-2-a-closer-look-at-the-dallara-f2-18/', priceNote: `Dallara F2/18 completed chassis €500,000 plus Mecachrome engine €67,000, £${gbp(567000).toLocaleString('en-GB')} at the ECB rate of 30 Dec 2026.` },
  'rec-endurance-oreca-07-lmp2': { price: gbp(483000), priceBasis: 'published-cap', priceSourceUrl: 'https://www.24h-lemans.com/en/news/24-hours-of-le-mans-the-2026-lmp2-class-preview-60631', priceNote: `Le Mans 2026 LMP2 preview: a new car, excluding engine and homologated electronics, is capped at €483,000. Converted to £${gbp(483000).toLocaleString('en-GB')}. This is the chassis cap, not a complete running car.` },
  'rec-touring-hyundai-i30-n-tcr': { price: 200000, priceBasis: 'estimate', priceEstimate: true, priceSourceUrl: 'https://en.wikipedia.org/wiki/Next_Generation_Touring_Car', priceNote: 'Estimate. No separate TCR sale price was verified. The BTCC NGTC car, less engine, is reported at about £200,000; that figure is a touring-car build cost, not a confirmed i30 N TCR invoice.' },
}

const ESTIMATE_BY_CATEGORY: Record<DealerCategory, { price: number; note: string }> = {
  kart: { price: 4500, note: 'Estimate: no current published UK price for this exact kart was verified. Club karts commonly sell for a few thousand pounds.' },
  road: { price: 18000, note: 'Estimate: no manufacturer list price or published sale price was verified for this exact model and year.' },
  luxury: { price: 65000, note: 'Estimate: no published list or sale price was verified for this exact car.' },
  super: { price: 180000, note: 'Estimate: no published list or sale price was verified for this exact car.' },
  hyper: { price: 900000, note: 'Estimate: no published list, auction or sale price was verified for this exact car.' },
  gt: { price: 180000, note: 'Estimate: no published customer-car price was verified for this exact GT car.' },
  btcc: { price: 236000, note: 'Estimate anchored to published BTCC NGTC figures: about £200,000 less engine, plus a TOCA engine reported at £36,000 in 2017. Not a confirmed invoice for this exact car.' },
  endurance: { price: 403054, note: 'Estimate anchored to the Le Mans 2026 LMP2 chassis cap of €483,000 excluding engine. Not a confirmed price for this exact prototype.' },
  rally: { price: 45000, note: 'Estimate: no published purchase price was verified for this exact rally car.' },
  f1: { price: 12000000, note: 'Estimate: current Formula 1 cars are not sold at a public list price. Historic F1 cars trade privately; no auction result was verified for this exact chassis.' },
  'junior-formula': { price: gbp(98000), note: 'Estimate anchored to the FIA 2026 Formula 4 cap. Not a confirmed price for this exact junior car.' },
  offroad: { price: 35000, note: 'Estimate: no published list or sale price was verified for this exact vehicle.' },
}

const MANUFACTURERS: [RegExp, string][] = [
  [/aston/i, 'Aston Martin'], [/alfa/i, 'Alfa Romeo'], [/abarth/i, 'Abarth'], [/\bfiat\b/i, 'Fiat'],
  [/honda/i, 'Honda'], [/peugeot/i, 'Peugeot'], [/audi/i, 'Audi'], [/shelby/i, 'Shelby'], [/ford/i, 'Ford'],
  [/toyota/i, 'Toyota'], [/mercedes|\bamg\b/i, 'Mercedes-Benz'], [/hyundai/i, 'Hyundai'], [/renault|alpine/i, 'Alpine'],
  [/opel|vauxhall/i, 'Opel'], [/\bbmw\b/i, 'BMW'], [/lotus|carlton/i, 'Lotus'], [/mclaren/i, 'McLaren'],
  [/\bruf\b/i, 'Ruf'], [/porsche/i, 'Porsche'], [/ferrari/i, 'Ferrari'], [/lamborghini/i, 'Lamborghini'],
  [/pagani/i, 'Pagani'], [/nissan/i, 'Nissan'], [/\bmini\b|austin mini/i, 'MINI'], [/mazda/i, 'Mazda'],
  [/jaguar/i, 'Jaguar'], [/land\s*rover|range\s*rover/i, 'Land Rover'], [/\bjeep\b/i, 'Jeep'], [/\bgmc\b/i, 'GMC'],
  [/chevrolet|corvette|camaro|bel air/i, 'Chevrolet'], [/subaru/i, 'Subaru'], [/citro/i, 'Citroën'],
  [/skoda|škoda/i, 'Škoda'], [/volvo/i, 'Volvo'], [/maserati/i, 'Maserati'], [/cadillac/i, 'Cadillac'],
  [/ginetta/i, 'Ginetta'], [/\bktm\b|x-bow/i, 'KTM'], [/praga/i, 'Praga'], [/glickenhaus/i, 'Glickenhaus'],
  [/tatuus/i, 'Tatuus'], [/dallara/i, 'Dallara'], [/mygale/i, 'Mygale'], [/oreca/i, 'Oreca'], [/ligier/i, 'Ligier'],
  [/williams/i, 'Williams'], [/haas/i, 'Haas'], [/red bull/i, 'Red Bull'], [/racing bulls|vcarb/i, 'Racing Bulls'],
  [/tyrrell/i, 'Tyrrell'], [/lola/i, 'Lola'], [/suzuki/i, 'Suzuki'], [/lada/i, 'Lada'], [/mitsubishi/i, 'Mitsubishi'],
  [/volkswagen|\bvw\b/i, 'Volkswagen'], [/skip barber/i, 'Skip Barber'],
]

export function manufacturerOf(car: Pick<CareerCar, 'name' | 'series' | 'body'> & { manufacturer?: string }): string {
  if (car.manufacturer) return car.manufacturer
  if (car.series === 'kart' || car.body === 'kart' || /kart/i.test(car.name)) return 'Go Karts'
  for (const [re, brand] of MANUFACTURERS) if (re.test(car.name)) return brand === 'Alpine' && /renault/i.test(car.name) && !/alpine/i.test(car.name) ? 'Renault' : brand
  if (car.series === 'formula' || car.series === 'f3' || car.series === 'f2' || car.series === 'f1') return 'Dallara'
  return 'Unassigned'
}

export function categoryOf(car: Pick<CareerCar, 'series' | 'name' | 'class'>): DealerCategory {
  const n = car.name.toLowerCase()
  if (car.series === 'kart' || /kart/.test(n)) return 'kart'
  if (car.series === 'f1' || /formula 1|f1 |amr2|mcl39|rb21|fw47|sf-25|w16|vf-25|a525|r26|mac-26/.test(n)) return 'f1'
  if (car.series === 'f2' || car.series === 'f3' || car.series === 'formula' || /tatuus|mygale|dallara|formula 4|skip barber/.test(n)) return 'junior-formula'
  if (car.series === 'rally') return 'rally'
  if (car.series === 'touring' || /btcc|tcr|dtm|group a/.test(n)) return 'btcc'
  if (car.series === 'endurance' || /lmp|lmh|lmdh|787b|919|962|c9|499p|9x8|gr010/.test(n)) return 'endurance'
  if (car.series === 'gt3' || car.series === 'gt4' || /gt3|gt4|gte/.test(n)) return 'gt'
  if (car.series === 'hypercar' || /laferrari|huayra|918|p1|zonda|fxx|599xx|sesto/.test(n)) return 'hyper'
  if (car.series === 'supercar' || /gt-r|458|488|570s|huracan|aventador|r8|sls/.test(n)) return 'super'
  if (car.series === 'suv' || car.series === 'pickup' || car.series === 'offroad' || car.series === 'transit') return 'offroad'
  if (/quattroporte|panamera|levante|bentley|s-class|7 series/.test(n)) return 'luxury'
  return 'road'
}

function downloadOf(car: CareerCar & { downloadUrl?: string }): string {
  if (car.downloadUrl && /^https?:\/\//.test(car.downloadUrl)) return car.downloadUrl
  if (car.modUrl && /^https?:\/\//.test(car.modUrl) && !/solox\.gg/i.test(car.modUrl)) return car.modUrl
  if (car.rec?.url && /assettoworld\.com\/car\//i.test(car.rec.url)) return car.rec.url
  if (car.sims.some((s) => s.sim === 'ac' && (s.ownership === 'base' || s.ownership === 'dlc')) || car.rec?.stock) return STEAM_AC
  return ''
}

const DOWNLOAD_FIX: Record<string, string> = {
  'hh-205': 'https://www.assettoworld.com/car/ga-peugeot-205-gti-16-115cv',
  'hh-civic-ek9': 'https://www.assettoworld.com/car/honda-civic-type-r-ek9-99',
  'rally-205': 'https://www.assettoworld.com/car/peugeot-205-rally',
  'hh-mini-jcw': 'https://www.assettoworld.com/car/mini-john-cooper-works-r56-2009-1',
  'hh-s-scirocco-gts': 'https://www.assettoworld.com/car/volkswagen-scirocco',
  'hh-s-gr-yaris': 'https://www.assettoworld.com/car/toyota-gr-yaris-1st-edition-rz-high-performance-20',
  'hh-s-a45-amg-awd': 'https://www.assettoworld.com/car/mercedes-amg-a45-4matic',
  'kart-rental': 'https://www.assettoworld.com/car/rental-kart-outdoor',
  'kart-race4t': 'https://www.assettoworld.com/car/kart-125-1',
  'kart-125': 'https://www.assettoworld.com/car/kart-125-1',
  'kart-shifter': 'https://www.assettoworld.com/car/kart-125-shifter',
  'kart-super': 'https://www.assettoworld.com/car/superkart-250cc-international-1',
  'rec-touring-ford-sierra-rs500-cosworth-btcc': 'https://www.overtake.gg/downloads/ford-sierra-cosworth-rs500-pack.24027/',
  'vw-beetle': 'https://www.overtake.gg/downloads/volkswagen-new-beetle-cup.55455/',
  'vw-gol': 'https://www.assettoworld.com/car/volkswagen-gol-gti',
  'vw-passat': 'https://www.assettoworld.com/car/volkswagen-passat',
  'hh-polo-gts': 'https://www.assettoworld.com/car/volkswagen-polo-gti-2014',
  'rally-polo-rx': 'https://www.assettoworld.com/car/volkswagen-polo-rx',
  'vw-lupo': '',
}

export function factsFor(car: CareerCar & { downloadUrl?: string; manufacturer?: string }): CatalogueFacts {
  const manufacturer = manufacturerOf(car)
  const category = categoryOf(car)
  const published = PUBLISHED_PRICES[car.id]
  const downloadUrl = DOWNLOAD_FIX[car.id] || downloadOf(car)
  if (published) return { manufacturer, category, downloadUrl, ...published, priceEstimate: published.priceBasis === 'estimate' ? true : undefined }
  const est = ESTIMATE_BY_CATEGORY[category]
  return {
    manufacturer, category, downloadUrl,
    price: est.price, priceBasis: 'estimate', priceEstimate: true,
    priceSourceUrl: est.note.includes('FIA') ? 'https://www.gotothegrid.com/en/blog/formula-4-france-technical-specifications-and-budget' : 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-gbp.en.html',
    priceNote: est.note,
  }
}

export function applyCatalogueFacts<T extends CareerCar>(car: T): T & CatalogueFacts {
  const facts = factsFor(car)
  const rejected = /assettoworld\.com\/car\/ford-sierra-rs500-cosworth-btcc/i.test(car.modUrl ?? '') || /assettoworld\.com\/car\/ford-sierra-rs500-cosworth-btcc/i.test(car.rec?.url ?? '')
  return { ...car, ...facts, price: facts.price, dealerHidden: facts.downloadUrl ? undefined : true, modUrl: rejected ? facts.downloadUrl : (car.modUrl || (facts.downloadUrl.includes('assettoworld.com') || facts.downloadUrl.includes('overtake.gg') ? facts.downloadUrl : car.modUrl)), rec: car.rec && rejected ? { ...car.rec, url: facts.downloadUrl } : car.rec }
}

export const DEALER_CATEGORY_LABEL: Record<DealerCategory, string> = {
  road: 'Road', luxury: 'Luxury', super: 'Super', hyper: 'Hyper', gt: 'GT', btcc: 'Touring / BTCC',
  endurance: 'Endurance', rally: 'Rally', f1: 'Formula 1', 'junior-formula': 'Junior formula', kart: 'Kart', offroad: '4x4 / van',
}

export function seriesForCategory(category: DealerCategory): SeriesId {
  if (category === 'kart') return 'kart'
  if (category === 'rally') return 'rally'
  if (category === 'btcc') return 'touring'
  if (category === 'gt') return 'gt4'
  if (category === 'endurance') return 'endurance'
  if (category === 'f1') return 'f1'
  if (category === 'junior-formula') return 'formula'
  if (category === 'hyper') return 'hypercar'
  if (category === 'super') return 'supercar'
  return 'hothatch'
}
