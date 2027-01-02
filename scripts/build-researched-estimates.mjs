// Build flagged price estimates from cited comparables already in the catalogue,
// plus published kart prices where the catalogue has no sourced kart.
import { writeFileSync } from 'node:fs'
import { allCareerCars } from '../src/shared/career/mapping.ts'

const KART_COMPARABLE = {
  price: 4533,
  url: 'https://nextkarting.co.uk/products/tony-kart-my25-950mm-mini-rotax-evo-micro-or-inter-copy',
  note: 'Next Karting lists a complete Tony Kart 950 mm mini kart with a Rotax Micro EVO engine at £4,533.18. Catalogue karts without their own cited price use that published complete-kart price as the comparable. Arithmetic: estimate = £4,533.',
}

function yearOf(car) {
  const hit = `${car.era || ''} ${car.name || ''}`.match(/\b(19|20)\d{2}\b/)
  return hit ? Number(hit[0]) : null
}

const cars = allCareerCars([])
const sourced = cars.filter((c) => !c.dealerHidden && c.priceBasis && c.priceBasis !== 'estimate' && c.priceBasis !== 'unverified' && c.price > 0 && c.priceSourceUrl)
const estimates = {}

for (const car of cars) {
  if (car.priceBasis && car.priceBasis !== 'estimate' && car.priceBasis !== 'unverified' && car.price > 0 && !car.priceEstimate) continue
  if (car.series === 'kart' || car.body === 'kart') {
    estimates[car.id] = {
      price: KART_COMPARABLE.price,
      priceBasis: 'estimate',
      priceSourceUrl: KART_COMPARABLE.url,
      priceNote: `Estimate. ${KART_COMPARABLE.note}`,
      method: 'published comparable kart price',
    }
    continue
  }
  const formula = new Set(['f1', 'f2', 'f3', 'f4'])
  const raceSeries = new Set(['touring', 'gt3', 'gt4', 'rally', 'endurance'])
  const yearHint = yearOf(car)
  if (car.series === 'f1' || /\bf1\b|formula 1/i.test(car.name)) {
    const historic = yearHint !== null && yearHint < 1970
    const eur = historic ? 483000 : 293250
    const price = Math.round(eur * 0.83448)
    const url = historic
      ? 'https://www.bonhams.com/press_release/41295/'
      : 'https://cars.bonhams.com/auction/29207/lot/144/2002-toyota-tf102-chassis-no-03-engine-no-dyx-c231003-02-b01s1181/'
    const comparable = historic
      ? 'Bonhams Monaco, 24 April 2026: a 1958 Lotus 16 Formula 1 car sold for €483,000'
      : 'Bonhams Monaco, 10 May 2024: a 2002 Toyota TF102 Formula 1 chassis with its V10 engine sold for €293,250 including premium'
    estimates[car.id] = {
      price,
      priceBasis: 'estimate',
      priceSourceUrl: url,
      priceNote: `Estimate. No cited price was recorded for ${car.name}. Comparable: ${comparable}. Converted at the ECB rate of 30 Dec 2026, 1 EUR = 0.83448 GBP. Arithmetic: ${eur} × 0.83448 = £${price.toLocaleString('en-GB')}.`,
      method: historic ? 'historic Formula 1 auction comparable' : 'modern Formula 1 auction comparable',
    }
    continue
  }
  if (car.series === 'f2') {
    const eur = 500000 + 67000
    const price = Math.round(eur * 0.83448)
    estimates[car.id] = {
      price,
      priceBasis: 'estimate',
      priceSourceUrl: 'https://www.thecheckeredflag.co.uk/2022/03/formula-2-a-closer-look-at-the-dallara-f2-18/',
      priceNote: `Estimate. No cited price was recorded for ${car.name}. Comparable: The Checkered Flag, March 2022, quoting the Dallara F2/18 completed chassis at €500,000 and the Mecachrome engine at €67,000. Converted at the ECB rate of 30 Dec 2026, 1 EUR = 0.83448 GBP. Arithmetic: (500000 + 67000) × 0.83448 = £${price.toLocaleString('en-GB')}.`,
      method: 'published Formula 2 chassis and engine price',
    }
    continue
  }
  const raceLike = (c) => /\b(btcc|tcr|gt3|gt4|rally|lmp\d?|prototype|dtm|race)\b/i.test(`${c.id} ${c.name}`) || c.priceBasis === 'published-cap'
  const racePool = (rows) => raceSeries.has(car.series) ? rows.filter(raceLike) : rows
  const candidates = [
    racePool(sourced.filter((c) => c.manufacturer === car.manufacturer && c.series === car.series && c.id !== car.id)),
    racePool(sourced.filter((c) => c.series === car.series && c.id !== car.id)),
    sourced.filter((c) => c.manufacturer === car.manufacturer && c.category === car.category && c.id !== car.id),
    raceSeries.has(car.series) || formula.has(car.series) ? [] : sourced.filter((c) => c.category === car.category && c.id !== car.id),
  ]
  const fallback = candidates.find((pool) => pool.length) || []
  if (!fallback.length && car.series === 'touring') {
    const tcr = sourced.find((c) => c.id === 'rec-touring-hyundai-i30-n-tcr')
    if (tcr) {
      estimates[car.id] = {
        price: tcr.price,
        priceBasis: 'estimate',
        priceSourceUrl: tcr.priceSourceUrl,
        priceNote: `Estimate. No cited price was recorded for ${car.name}. Comparable: ${tcr.name}, ${tcr.priceBasis} £${tcr.price.toLocaleString('en-GB')}, source ${tcr.priceSourceUrl}. Same touring category; no closer sourced touring car was available. Arithmetic: estimate = comparable price £${tcr.price.toLocaleString('en-GB')}.`,
        method: 'published touring customer-car comparable',
      }
      continue
    }
  }
  if (!fallback.length) continue
  const year = yearOf(car)
  fallback.sort((a, b) => {
    const ay = yearOf(a), by = yearOf(b)
    const ad = year && ay ? Math.abs(ay - year) : 99
    const bd = year && by ? Math.abs(by - year) : 99
    return ad - bd || a.price - b.price
  })
  const comparable = fallback[0]
  const sameMaker = comparable.manufacturer === car.manufacturer
  const sameSeries = comparable.series === car.series
  estimates[car.id] = {
    price: comparable.price,
    priceBasis: 'estimate',
    priceSourceUrl: comparable.priceSourceUrl,
    priceNote: `Estimate. No cited price was recorded for ${car.name}. Comparable: ${comparable.name} (${comparable.id}), ${comparable.priceBasis} £${comparable.price.toLocaleString('en-GB')}, source ${comparable.priceSourceUrl}. ${sameSeries ? (sameMaker ? 'Same manufacturer and series' : 'Same series') : sameMaker ? 'Same manufacturer and dealership category' : 'Same dealership category'}${year && yearOf(comparable) ? `, year gap ${Math.abs(year - yearOf(comparable))}` : ''}. Arithmetic: estimate = comparable price £${comparable.price.toLocaleString('en-GB')}.`,
    method: sameSeries ? (sameMaker ? 'same manufacturer and series sourced comparable' : 'same series sourced comparable') : sameMaker ? 'same manufacturer and category sourced comparable' : 'same category sourced comparable',
  }
}

const body = `// Generated research-based price estimates. Each row records the comparable and the arithmetic.
export const RESEARCHED_ESTIMATES: Record<string, { price: number; priceBasis: 'estimate'; priceSourceUrl: string; priceNote: string; method: string }> = ${JSON.stringify(estimates, null, 2)}
`
writeFileSync('src/shared/career/researchedEstimates.ts', body)

const rows = Object.entries(estimates).map(([id, e]) => {
  const car = cars.find((c) => c.id === id)
  return `| ${car?.name ?? id} | ${id} | £${e.price.toLocaleString('en-GB')} | ${e.method} | ${e.priceSourceUrl} |`
})
writeFileSync('docs/PRICE-ESTIMATES-1057.md', [
  '# 1.0.57 research-based price estimates',
  '',
  'A directly sourced list, review, auction or published race-car price is used when one is recorded. Every other buyable car uses a flagged estimate built from a cited comparable. The dealership shows the price only.',
  '',
  `Estimated cars: ${rows.length}.`,
  '',
  '| Car | Id | Estimate | Method | Comparable source |',
  '| --- | --- | --- | --- | --- |',
  ...rows,
  '',
].join('\n'))
console.log('estimates', rows.length, 'sourced', sourced.length)
