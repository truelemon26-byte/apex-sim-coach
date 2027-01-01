// Real-world dealership facts applied to every career car: manufacturer, category, price and download page.
// Prices are pounds sterling, stored in the existing numeric price field (1 AC¢ is treated as £1 so the ledger stays consistent).
// ECB euro reference rate on 30 Dec 2026: 1 EUR = 0.83448 GBP.
// https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-gbp.en.html
import type { CareerCar, SeriesId } from './catalog'
import { gmcSierraDealer } from './gmcSierra'
import { isF12026SpModFolder } from './formulaTeams'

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
  eraBand: string
  priceTypeLabel: string
}

const gbp = (eur: number) => Math.round(eur * EUR_GBP_2026_12_30)
/** ECB rates of 30 Dec 2026: 1 EUR = 1.0597 USD and 1 EUR = 0.83448 GBP. */
const usd = (dollars: number) => Math.round(dollars * EUR_GBP_2026_12_30 / 1.0597)

/** Published figures used where a specific car price was verified. Everything else is a flagged estimate. */
export const PUBLISHED_PRICES: Record<string, Omit<CatalogueFacts, 'manufacturer' | 'category' | 'downloadUrl' | 'eraBand' | 'priceTypeLabel'>> = {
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
  'road-alfa-giulia-qv': { price: 59000, priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/uk-en/alfa-romeo/press/alfa-romeo-giulia-quadrifoglio-uk-pricing-and-specification-announced', priceNote: 'New list price. UK price at launch, June 2016: £59,000 OTR. The Giulia Quadrifoglio is discontinued; a current used-market figure was not separately verified.' },
  'road-alfa-gta': { price: 123544, priceBasis: 'auction', priceSourceUrl: 'https://bringatrailer.com/listing/1965-alfa-romeo-giulia-sprint-gta-4/', priceNote: 'Auction sale. A 1965 Giulia Sprint GTA sold on Bring a Trailer for $156,888 on 12 August 2025. Converted at the ECB rates of 30 December 2026 (1 EUR = 1.0597 USD and 1 EUR = 0.83448 GBP) to £123,544. The Kunos car is the road GTA; this sale was a competition-prepared example, so the figure is one recorded sale, not a guide for every car.' },
  'road-bmw-m4': { price: 56635, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/new-bmw-m3-and-m4-uk-pre-orders-top-200-cars', priceNote: 'New list price. UK price of the BMW M4 at launch, January 2014: £56,635. The F82 is discontinued; a current used-market figure was not separately verified.' },
  'road-ford-mustang-2015': { price: 29995, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/2015-ford-mustang-right-hand-drive-picture-prices-specs-and-performance-figures', priceNote: 'New list price. Autocar, September 2015: the UK Mustang started at £29,995, and the 5.0 V8 started at £32,995. The Kunos folder name does not state the engine, so the stored figure is the range starting price.' },
  'road-mazda-mx5-na': { price: 6612, priceBasis: 'auction', priceSourceUrl: 'https://www.classiccarreviews.co.uk/values/mazda/mx-5/na/', priceNote: 'Auction sale. Classic Car Reviews records a 1994 Mazda MX-5 1.8i sold for £6,612 at Manor Park Classics on 5 September 2026. That is one sale, not a guide price for every NA.' },
  'road-mazda-mx5-nd': { price: 18495, priceBasis: 'list', priceSourceUrl: 'https://uk.mazda-press.com/news/2015/all-new-mazda-mx-5--pricing-and-specification-announced/', priceNote: 'New list price. UK MX-5 range at the April 2015 announcement started at £18,495 OTR. The ND remains in production in later form; this figure is the launch price of the first ND, not a current configurator price.' },
  'road-porsche-panamera': { price: 95298, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/panamera-priced-72k', priceNote: 'New list price. UK Panamera Turbo price announced March 2009: £95,298. The first-generation car is discontinued; a current used-market figure was not separately verified.' },
  'road-toyota-gt86': { price: 24995, priceBasis: 'list', priceSourceUrl: 'https://media.toyota.co.uk/toyota-gt-86-passion-from-just-24995/', priceNote: 'New list price. UK GT86 manual price at the 2012 launch: £24,995. The GT86 is discontinued; a current used-market figure was not separately verified.' },
  'road-ferrari-812': { price: 262963, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/ferrari/812-superfast/99795/new-ferrari-812-superfast-2018-review', priceNote: 'New list price. Auto Express, March 2018, lists the 812 Superfast at £262,963. Earlier 2017 reports quoted about £240,000 to £253,000. The 812 is discontinued; a current used-market figure was not separately verified.' },
  'hh-mito': { price: 20210, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-goodwood-festival-of-speed/new-top-spec-alfa-romeo-giulietta-quadrifoglio-verde', priceNote: 'New list price. Autocar, June 2014: the MiTo Quadrifoglio Verde started at £20,210. The catalogue car is the 2014 QV.' },
  'hh-giulietta': { price: 28120, priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/uk-en/alfa-romeo/press/the-legend-lives-on-introducing-the-alfa-romeo-giulietta-quadrifoglio-verde', priceNote: 'New list price. Alfa Romeo UK, June 2014: Giulietta Quadrifoglio Verde from £28,120 OTR. The Launch Edition was £30,280.' },
  'hh-mini-jcw': { price: 20995, priceBasis: 'list', priceSourceUrl: 'https://www.motoringfile.com/2008/07/16/mini-john-cooper-works-an-introduction-uk/', priceNote: 'New list price. MINI UK press release, July 2008: the R56 John Cooper Works went on sale at £20,995 on the road. The linked mod is that R56 car.' },
  'hh-audi-s1': { price: 24900, priceBasis: 'list', priceSourceUrl: 'https://press.audi.co.uk/releases/195', priceNote: 'New list price. Audi UK: the three-door S1 was £24,900 OTR at the 2014 launch. The Sportback was £25,630.' },
  'hh-s-a45-amg-awd': { price: 37845, priceBasis: 'list', priceSourceUrl: 'https://www.carsuk.net/mercedes-a-45-amg-price-from-37845-first-deliveries-august/', priceNote: 'New list price. UK order books opened June 2013 at £37,845 for the A45 AMG.' },
  'rec-hothatch-hyundai-i20n': { price: 24995, priceBasis: 'list', priceSourceUrl: 'https://www.hyundai.news/uk/articles/press-releases/hyundai-announces-all-new-i20-n-prices-and-specifications.html', priceNote: 'New list price. Hyundai UK, June 2021: i20 N from £24,995 OTR.' },
  'rec-hothatch-ford-focus-rs-mk2': { price: 24995, priceBasis: 'list', priceSourceUrl: 'https://www.carmagazine.co.uk/car-news/industry-news/ford/ford-focus-rs-prices-announced/', priceNote: 'New list price. Ford announced the Mk2 Focus RS at £24,995 for March 2009 sales. Later 2009 list prices rose.' },
  'rec-hothatch-bmw-1m': { price: 39990, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/used-cars/used-car-buying-guide-bmw-1-series-m-coupe', priceNote: 'New list price. Autocar used-car guide: the 1 Series M Coupe launched in 2011 at a list price of £39,990.' },
  'rec-hothatch-renault-clio-williams': { price: 13275, priceBasis: 'list', priceSourceUrl: 'https://www.independent.co.uk/life-style/motoring/motoring-the-independent-road-test-phew-and-far-between-the-new-blue-clio-williams-is-a-rare-treat-buy-now-or-miss-out-says-roger-bell-1468253.html', priceNote: 'New list price. The Independent, December 1993: Clio Williams £13,275. This is the original UK price, not a current auction value.' },
  'road-alfa-4c': { price: 45000, priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/uk-en/alfa-romeo/press/alfa-romeo-4c-details-announced', priceNote: 'New list price. Alfa Romeo UK, September 2013: 4C from £45,000 OTR.' },
  'road-bmw-m3-e92': { price: 50625, priceBasis: 'list', priceSourceUrl: 'https://newsroom.bmwgroup.com/emea/uk-presskit--the-new-bmw-m3-coupe', priceNote: 'New list price. BMW UK press kit, August 2007: M3 Coupe £50,625 OTR.' },
  'road-bmw-z4': { price: 44220, priceBasis: 'list', priceSourceUrl: 'https://newsroom.bmwgroup.com/emea/the-new-bmw-z4-sdrive35is/', priceNote: 'New list price. BMW UK, April 2010: Z4 sDrive35is £44,220 OTR. Kunos lists bmw_z4 as the Z4 E89 35is. A March 2010 BMW price list showed £43,885.' },
  'road-chevrolet-c7': { price: 61495, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/corvette/c6/13308/chevrolet-corvette-stingray-uk-price', priceNote: 'New list price. Chevrolet UK price announced June 2013: Corvette Stingray £61,495, with the Z51 pack standard in Europe.' },
  'road-maserati-quattroporte': { price: 108125, priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/uk-en/maserati/press/all-new-maserati-quattroporte-unveiled-at-naias-2013', priceNote: 'New list price. Maserati, January 2013: UK V8 Quattroporte £108,125. Later reviews listed the GTS at £108,160.' },
  'road-porsche-718-boxster': { price: 50695, priceBasis: 'list', priceSourceUrl: 'https://www.porscheclubgb.com/news-and-events/news/2016/february/the-new-porsche-718-boxster', priceNote: 'New list price. Porsche Club GB, February 2016: 718 Boxster S from £50,695 RRP. Autocar separately quoted £50,685.' },
  'road-porsche-718-cayman': { price: 48834, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-beijing-motor-show/new-porsche-718-cayman-specifications-and-official-video', priceNote: 'New list price. Autocar, April 2016: 718 Cayman S £48,834.' },
  'road-porsche-991-carrera': { price: 81242, priceBasis: 'list', priceSourceUrl: 'https://www.pistonheads.com/news/ph-germancars/new-porsche-911-the-nitty-gritty/24181', priceNote: 'New list price. Porsche UK launch pricing, August 2011: 991 Carrera S from £81,242.' },
  'road-porsche-991-turbo': { price: 140852, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-frankfurt-motor-show/frankfurt-motor-show-2013-porsche-911-turbo', priceNote: 'New list price. Autocar, 2013: 991 Turbo S from £140,852.' },
  'road-porsche-911-r': { price: 136901, priceBasis: 'list', priceSourceUrl: 'https://www.porscheclubgb.com/news-and-events/news/2016/march/the-new-porsche-911-r', priceNote: 'New list price. Porsche Club GB, March 2016: 911 R from £136,901. Current auction values are much higher; this stored figure is the launch price.' },
  'road-lotus-elise': { price: 32550, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/lotus-elise-goes-supercharged', priceNote: 'New list price. Autocar, October 2007: Elise SC £32,550.' },
  'road-lotus-evora-s': { price: 57550, priceBasis: 'list', priceSourceUrl: 'https://www.carmagazine.co.uk/car-reviews/lotus/lotus-evora-s-2010-review/', priceNote: 'New list price. CAR: Evora S £57,550 when new.' },
  'road-lotus-exige-s': { price: 33995, priceBasis: 'list', priceSourceUrl: 'https://www.testdriven.co.uk/the-lotus-exige-s/', priceNote: 'New list price. Lotus announcement, February 2006: Exige S £33,995 including VAT.' },
  'road-lotus-exige-240': { price: 43995, priceBasis: 'list', priceSourceUrl: 'https://www.pistonheads.com/news/ph-buying-guides/lotus-exige-s2-ph-buying-guide/35198', priceNote: 'New list price. PistonHeads buying guide: the 2005 Exige 240R was £43,995 new.' },
  'road-nissan-370z': { price: 36995, priceBasis: 'list', priceSourceUrl: 'https://uk.nissannews.com/en-GB/releases/the-new-nissan-370z-range-performance-made-more-accessible', priceNote: 'New list price. Nissan UK, May 2013: 370Z Nismo £36,995 OTR.' },
  'road-ktm-xbow': { price: 63500, priceBasis: 'list', priceSourceUrl: 'https://www.carmagazine.co.uk/car-reviews/ktm/ktm-x-bow-r-2011-review/', priceNote: 'New list price. CAR review of the 2011 X-Bow R: price when new £63,500.' },
  'sc-ferrari-458': { price: 169545, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/ferrari-458-italia-%C2%A3169545', priceNote: 'New list price. Autocar, January 2010: Ferrari 458 Italia from £169,545.' },
  'sc-ferrari-488-gtb': { price: 183974, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/2015-ferrari-488-gtb-unveiled', priceNote: 'New list price. Autocar, March 2015: 488 GTB from £183,974.' },
  'sc-mclaren-570s': { price: 143250, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-new-york-motor-show/new-mclaren-570s-coupe-pricing-specifications-and-pictures', priceNote: 'New list price. Autocar, April 2015: 570S Coupe from £143,250.' },
  'sc-mclaren-mp412c': { price: 168500, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/mclaren-mp4-168500', priceNote: 'New list price. Autocar, November 2010: MP4-12C from £168,500.' },
  'sc-audi-r8-plus': { price: 125810, priceBasis: 'list', priceSourceUrl: 'https://xr793.com/wp-content/uploads/2022/10/2013-Audi-R8-Coupe-Spyder-UK.pdf', priceNote: 'New list price. Audi UK R8 price guide valid from May 2013: V10 plus manual £125,810 OTR. The S tronic was £128,710. The Kunos car is the first-generation V10 Plus.' },
  'sc-mercedes-sls': { price: 157500, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/mercedes-sls-cost-157500', priceNote: 'New list price. Autocar, February 2010: Mercedes SLS £157,500.' },
  'sc-nissan-gtr': { price: 125000, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/business/quick-news-gt-r-nismo-price-revealed-new-ford-kuga-hybrid-car-sales-rise', priceNote: 'New list price. Autocar, March 2014: GT-R Nismo £125,000. Nissan UK later confirmed the same figure.' },
  'sc-lamborghini-huracan-perf': { price: 213000, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-geneva-motor-show/new-lamborghini-huracan-performante-exclusive-pictures', priceNote: 'New list price. Autocar, March 2017: Huracan Performante £213,000. Lamborghini also quoted £173,271 before taxes.' },
  'sc-lamborghini-aventador-sv': { price: 321723, priceBasis: 'list', priceSourceUrl: 'https://www.carmagazine.co.uk/car-reviews/lamborghini/lamborghini-aventador-sv-2015-review/', priceNote: 'New list price. CAR: Aventador SV £321,723. The Telegraph quoted £321,743.' },
  'hc-pagani-huayra': { price: 850000, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/pagani/huayra/12324/geneva-2012-pagani-announces-more-orders', priceNote: 'New list price. evo, March 2012: Huayra on-the-road price £850,000 in the UK, from €849,500 plus taxes. A second evo report the next day said £850,800.' },
  'vin-honda-nsx-na1': { price: 55000, priceBasis: 'list', priceSourceUrl: 'https://www.motorsportmagazine.com/archive/article/november-1991/50/road-test-honda-nsx/', priceNote: 'New list price. Motor Sport, November 1991: UK manual NSX £55,000, automatic £58,000. This is the original price, not a current auction value.' },
  'vin-bmw-m3-e30': { price: 47000, priceBasis: 'auction', priceSourceUrl: 'https://www.marque.cars/en-GB/auction-results/bmw-m3-e30', priceNote: 'Auction sale. Marque records a 1986 BMW E30 M3 sold by Collecting Cars for £47,000 on 2 July 2026. One sale, not a guide for every E30 M3.' },
  'rally-escort': { price: 33750, priceBasis: 'auction', priceSourceUrl: 'https://www.iconicauctioneers.com/1970-ford-escort-rs1600-rec15996-1-nec-1125', priceNote: 'Auction sale. Iconic Auctioneers sold a rally-prepared 1970 Escort RS1600 for £33,750 on 8 November 2025. The catalogue car is the rally-spec Mk1.' },
  'rec-gt3-bmw-m4-gt3': { price: gbp(415000), priceBasis: 'list', priceSourceUrl: 'https://newsroom.bmwgroup.com/global/bmw-m-motorsport-presents-the-bmw-m4-gt3-at-the-nurburgring-first-test-race-just-around-the-corner/', priceNote: `New list price. BMW, June 2021: M4 GT3 from €415,000 net. Converted at the ECB rate of 30 Dec 2026 to £${gbp(415000).toLocaleString('en-GB')}.` },
  'rec-gt3-porsche-992-gt3-r': { price: gbp(511000), priceBasis: 'list', priceSourceUrl: 'https://newsroom.porsche.com/en/2022/motorsports/porsche-911-gt3-r-generation-992-customer-racing-car-premiere-29201.html', priceNote: `New list price. Porsche, July 2022: 992 GT3 R at €511,000 plus VAT and options. Converted at the ECB rate of 30 Dec 2026 to £${gbp(511000).toLocaleString('en-GB')}. A later 2026 price was published separately and is not the launch figure stored here.` },
  'rec-gt3-mclaren-720s-gt3': { price: 440000, priceBasis: 'list', priceSourceUrl: 'https://www.racecar.com/news/89428/motorsport/track-testing-in-europe-us-for-mclaren-automotive-customer-racing-developed-gt-race-car', priceNote: 'New list price. McLaren, August 2018: 720S GT3 £440,000 ex-works. A December 2019 price list raised the ex-works price to £455,000.' },
  'rec-touring-hyundai-i30-n-tcr': { price: gbp(128000), priceBasis: 'list', priceSourceUrl: 'https://www.hyundai.news/de/articles/press-releases/hyundai-i30-n-tcr-startklar-fuer-kundensport-einsaetze.html', priceNote: `New list price. Hyundai Motorsport, December 2017: i30 N TCR €128,000. Early orders were €124,000. Converted at the ECB rate of 30 Dec 2026 to £${gbp(128000).toLocaleString('en-GB')}.` },
  'rec-rally-r2-ford-fiesta-rally3': { price: gbp(100000), priceBasis: 'published-cap', priceSourceUrl: 'https://www.fia.com/news/fia-announces-world-motor-sport-council-decisions-17', priceNote: `Published price cap. FIA World Motor Sport Council, March 2020: Rally3 rally-ready price cap €100,000. Converted at the ECB rate of 30 Dec 2026 to £${gbp(100000).toLocaleString('en-GB')}. The catalogue name says Rally3; the id still says R2.` },
  'hc-pagani-huayra-bc': { price: gbp(2350000), priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/pagani/huayra', priceNote: `New list price. evo: Huayra BC €2.35 million plus local taxes. Converted at the ECB rate of 30 Dec 2026 to £${gbp(2350000).toLocaleString('en-GB')}, before those taxes.` },
  'hc-mclaren-p1-gtr': { price: 1980000, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/mclaren/p1/87416/mclaren-p1-gtr-track-car-on-the-way', priceNote: 'New list price. Auto Express, June 2014: P1 GTR £1.98 million, offered only to existing P1 owners. The price included a driver programme.' },
  'hc-ferrari-fxx-k': { price: gbp(2200000), priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/2015-ferrari-laferrari-fxx-k-engine-price-and-video', priceNote: `New list price. Autocar, December 2014: FXX K €2.2 million before local taxes. Converted at the ECB rate of 30 Dec 2026 to £${gbp(2200000).toLocaleString('en-GB')}. Other launch reports quoted €2.5 million; the stored figure is the Autocar report.` },
  'suv-porsche-macan': { price: 59300, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-la-motor-show/porsche-macan-gets-la-show-debut', priceNote: 'New list price. Autocar, November 2013: Macan Turbo £59,300 at the UK launch.' },
  'suv-porsche-cayenne': { price: 118455, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-detroit-motor-show/new-porsche-cayenne-turbo-s-gets-562bhp-detroit-debut', priceNote: 'New list price. Autocar, January 2015: Cayenne Turbo S from £118,455. The Kunos car is the 2015 Turbo S.' },
  'offroad-range-rover-svr': { price: 93450, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/land-rover/range-rover-sport/88153/range-rover-sport-svr-video-pictures-and-details', priceNote: 'New list price. Auto Express, August 2014: Range Rover Sport SVR £93,450.' },
  'hh-205': { price: 8445, priceBasis: 'list', priceSourceUrl: 'https://www.lancasterinsurance.co.uk/news/2021/march/10/classic-cars-peugeot-205-gti/', priceNote: 'New list price. Lancaster Insurance timeline: the 1.9-litre 205 GTI was released in December 1986 at £8,445. The catalogue year is 1988; this is the launch price of that 1.9, not a current auction value.' },
  'vw-golf-mk1': { price: 4705, priceBasis: 'list', priceSourceUrl: 'https://www.lancasterinsurance.co.uk/news/2018/march/27/the-original-golf-gti/', priceNote: 'New list price. Lancaster Insurance: the right-hand-drive Golf GTI went on UK sale in July 1979 at £4,705.' },
  'gt-audi-r8-lms': { price: gbp(329900), priceBasis: 'list', priceSourceUrl: 'https://www.adac-motorsport.de/en/adac-gt-masters/news/2012/audi-delivers-new-r8-lms-ultra/', priceNote: `New list price. ADAC GT Masters, March 2012, quoting Audi: R8 LMS Ultra €329,900 plus VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(329900).toLocaleString('en-GB')}.` },
  'gt-audi-r8-lms-2016': { price: gbp(359000), priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/audi/r8-v10/16664/audi-s-r8-lms-gt3-racing-car-now-on-sale', priceNote: `New list price. evo, September 2015: R8 LMS from €359,000 excluding tax. Converted at the ECB rate of 30 Dec 2026 to £${gbp(359000).toLocaleString('en-GB')}.` },
  'rec-gt3-porsche-911-gt3-r-2016': { price: gbp(429000), priceBasis: 'list', priceSourceUrl: 'https://newsroom.porsche.com/en/products/porsche-911-gt3-r-new-11013-11014.html', priceNote: `New list price. Porsche Newsroom, 15 May 2015: 911 GT3 R €429,000 plus VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(429000).toLocaleString('en-GB')}.` },
  'rec-gt3-mercedes-sls-gt3': { price: gbp(334000), priceBasis: 'list', priceSourceUrl: 'https://emercedesbenz.com/autos/mercedes-benz/sls-amg/mercedes-benz-sls-amg-gt3-officially-on-sale/', priceNote: `New list price. Mercedes-AMG, 2010: SLS AMG GT3 €334,000 excluding VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(334000).toLocaleString('en-GB')}.` },
  'gt-mclaren-650-gt3': { price: 330000, priceBasis: 'list', priceSourceUrl: 'https://www.autosport.com/gt/news/mclaren-launches-new-650s-gt3-car-for-2015-season-5051818/5051818/', priceNote: 'New list price. Autosport, 27 June 2014: McLaren 650S GT3 £330,000 plus taxes.' },
  'rec-gt3-lamborghini-huracan-gt3': { price: gbp(369000), priceBasis: 'list', priceSourceUrl: 'https://www.adac-motorsport.de/en/adac-gt-masters/news/2015/lamborghini-unveil-new-huracan-gt3-first-lamborghini-gt3-sports-car-to-be-developed-in-house/', priceNote: `New list price. ADAC GT Masters, January 2015: Huracan GT3 €369,000 plus local taxes. Converted at the ECB rate of 30 Dec 2026 to £${gbp(369000).toLocaleString('en-GB')}.` },
  'gt-nissan-gtr-gt3': { price: gbp(298000), priceBasis: 'list', priceSourceUrl: 'https://www.nismo.co.jp/en/news_list/2012/news_flash/110009.html', priceNote: `New list price. NISMO, January 2012: GT-R NISMO GT3 €298,000 without tax in Europe. Converted at the ECB rate of 30 Dec 2026 to £${gbp(298000).toLocaleString('en-GB')}.` },
  'rec-gt3-ferrari-488-gt3': { price: gbp(555000), priceBasis: 'list', priceSourceUrl: 'https://www.motorsportmagazine.com/archive/article/september-2016/120/ferrari-488-gt3-track-test/', priceNote: `New list price. Motor Sport Magazine: 488 GT3 list price €555,000 before taxes. Converted at the ECB rate of 30 Dec 2026 to £${gbp(555000).toLocaleString('en-GB')}.` },
  'rec-gt4-bmw-m4-gt4-evo': { price: gbp(219000), priceBasis: 'list', priceSourceUrl: 'https://newsroom.bmwgroup.com/global/tailored-updates-bmw-m4-gt4-evo-responds-to-feedback-from-bmw-m-motorsport-customers/', priceNote: `New list price. BMW, June 2024: M4 GT4 EVO complete package €219,000 net. Converted at the ECB rate of 30 Dec 2026 to £${gbp(219000).toLocaleString('en-GB')}.` },
  'rec-gt3-bmw-m4-gt3-evo': { price: gbp(578000), priceBasis: 'list', priceSourceUrl: 'https://newsroom.bmwgroup.com/global/presentation-of-the-bmw-m4-gt3-evo-at-the-nurburgring-bmw-m-motorsport-makes-the-successful-model-even-better/', priceNote: `New list price. BMW, May 2024: M4 GT3 EVO €578,000 net. Converted at the ECB rate of 30 Dec 2026 to £${gbp(578000).toLocaleString('en-GB')}.` },
  'rec-rally-skoda-fabia-r5': { price: gbp(180000), priceBasis: 'list', priceSourceUrl: 'https://www.skoda-motorsport.com/en/skoda-delivers-100th-fabia-r5/', priceNote: `New list price. Skoda Motorsport, January 2017: Fabia R5 basic version €180,000. Converted at the ECB rate of 30 Dec 2026 to £${gbp(180000).toLocaleString('en-GB')}.` },
  'rec-rally-peugeot-208-rally-4': { price: gbp(66000), priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/em-en/peugeot-sport/press/peugeot-sport-reveals-new-208-rally-4', priceNote: `New list price. Peugeot Sport, November 2019: 208 Rally4 €66,000 plus tax. Converted at the ECB rate of 30 Dec 2026 to £${gbp(66000).toLocaleString('en-GB')}.` },
  'rec-gt3-bmw-z4-gt3': { price: gbp(298000), priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/bmw-z4-gt3-race-cars-delivered', priceNote: `New list price. Autocar, March 2010: Z4 GT3 sold to customers for 298,000 euros. Autocar printed the euro figure as 298,00 and also gave £269,000. Converted at the ECB rate of 30 Dec 2026 to £${gbp(298000).toLocaleString('en-GB')}.` },
  'gt-mercedes-amg-gt3': { price: gbp(372000), priceBasis: 'list', priceSourceUrl: 'https://www.caranddriver.com/reviews/a15101465/mercedes-amg-gt3-race-car-first-drive-review/', priceNote: `New list price. Car and Driver, March 2016: Mercedes-AMG GT3 €372,000. Converted at the ECB rate of 30 Dec 2026 to £${gbp(372000).toLocaleString('en-GB')}.` },
  'rec-gt3-mclaren-mp4-12c-gt3': { price: 310000, priceBasis: 'list', priceSourceUrl: 'https://cars.mclaren.press/assets/documents/original/3944-mp4-12c-gt3-pricing-announcement-captured-new-video-mclaren-gt-launch-press-conference.pdf', priceNote: 'New list price. McLaren GT, 5 May 2011: MP4-12C GT3 £310,000 excluding taxes. The 2013-spec car was later listed at £325,000.' },
  'rec-gt4-porsche-cayman-gt4': { price: 64451, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-geneva-motor-show/2015-porsche-cayman-gt4-unveiled', priceNote: 'New list price. Autocar, March 2015: Cayman GT4 from £64,451. The Kunos car is the road GT4.' },
  'rec-gt4-maserati-granturismo-mc-gt4': { price: gbp(135000), priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/us-en/maserati-corse/press/official-debut-of-the-new-maserati-granturismo-mc', priceNote: `New list price. Maserati, April 2009: GranTurismo MC indicative price €135,000 plus VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(135000).toLocaleString('en-GB')}.` },
  'rec-gt4-lotus-2-eleven-gt4': { price: 78255, priceBasis: 'list', priceSourceUrl: 'https://www.manufacturingmanagement.co.uk/content/news/lotus-to-build-new-race-car', priceNote: 'New list price. Manufacturing Management, November 2008: Lotus 2-Eleven GT4 Supersport £78,255, limited to 10 cars.' },
  'road-lamborghini-gallardo': { price: 174840, priceBasis: 'list', priceSourceUrl: 'https://www.carmagazine.co.uk/car-reviews/lamborghini/lamborghini-gallardo-lp570-4-superleggera-2010-review/', priceNote: 'New list price. CAR: Gallardo LP570-4 Superleggera price when new £174,840. The Kunos car is the Gallardo SL, the LP 570-4 Superleggera.' },
  'hh-civic-ek9': { price: 19695, priceBasis: 'auction', priceSourceUrl: 'https://www.theclassicvaluer.com/vehicle-details/collecting-cars-2026-02-25-honda-civic-type-r-e893da', priceNote: 'Auction sale. Collecting Cars, 25 February 2026: a 2000 Civic Type R EK9 sold for £19,695. The EK9 was not officially sold new in the UK.' },
  'rec-touring-honda-civic-type-r': { price: 30995, priceBasis: 'list', priceSourceUrl: 'https://hondanews.eu/gb/en/cars/media/pressreleases/107408/pricing-announced-for-the-next-generation-honda-civic-type-r', priceNote: 'New list price. Honda UK, May 2017: Civic Type R from £30,995. The catalogue touring car is FK8-based; this is the road-car launch price, not a TCR invoice.' },
  'vin-lotus-carlton': { price: 48000, priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/uk-en/vauxhall/press/vauxhall-lotus-carlton', priceNote: 'New list price. Vauxhall: the Lotus Carlton cost £48,000 when new.' },
  'vin-subaru-impreza-wrx-99': { price: 29250, priceBasis: 'auction', priceSourceUrl: 'https://www.classic.com/a/collecting-cars-auctions-e45zAkn/lots/2000-subaru-impreza-wrx-sti-type-r-version-6-pgX13P4', priceNote: 'Auction sale. Classic.com: a 2000 Impreza WRX STi Type R Version 6 sold for £29,250 on 13 July 2021.' },
  'offroad-subaru-forester-sti': { price: 5100, priceBasis: 'auction', priceSourceUrl: 'https://www.mathewsons.co.uk/auction/lot/lot-520---2004-subaru-forester-sti/?lot=17483', priceNote: 'Auction sale. Mathewsons, 2 September 2023: a 2004 Forester STI sold for £5,100. It was not an official UK new model.' },
  'vin-rx7-spirit': { price: 32536, priceBasis: 'list', priceSourceUrl: 'https://www.motorsportmagazine.com/archive/article/march-1993/50/road-test/', priceNote: 'New list price. Motor Sport, March 1993: RX-7 £32,536.' },
  'vin-skyline-r34': { price: 90000, priceBasis: 'auction', priceSourceUrl: 'https://www.iconicauctioneers.com/1999-nissan-skyline-r34-gt-r-rec13775-1-nec-1124', priceNote: 'Auction sale. Iconic Auctioneers, 9 November 2024: a 1999 R34 GT-R sold for £90,000.' },
  'vin-nissan-silvia-s13': { price: 15336, priceBasis: 'auction', priceSourceUrl: 'https://angliacarauctions.co.uk/auctions/2659-24-Aug-2024/7104~8-1990-nissan-s13-200-sx-turbo', priceNote: 'Auction sale. Anglia Car Auctions, August 2024: a 1990 S13 200SX Turbo result including premium was £15,336.' },
  'vin-nissan-240z': { price: 21816, priceBasis: 'auction', priceSourceUrl: 'https://angliacarauctions.co.uk/auctions/2763-20-Jun-2026/14750~2-1972-datsun-240z', priceNote: 'Auction sale. Anglia Car Auctions, June 2026: a 1972 Datsun 240Z result including premium was £21,816.' },
  'vin-supra-mkiv': { price: 37500, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/toyota/supra/203061/toyota-supra-a80-review-history-prices-and-specs', priceNote: 'New list price. evo: a UK buyer paid £37,500 for an A80 Supra in 1993.' },
  'vin-toyota-ae86': { price: 8799, priceBasis: 'list', priceSourceUrl: 'https://www.carmagazine.co.uk/car-reviews/toyota/corolla-gt-twin-cam-16-1983-1987-/', priceNote: 'New list price. CAR: Corolla GT Twin Cam price when new £8,799. The AE86 was sold in the UK as the Corolla GT.' },
  'vw-golf-mk2': { price: 7667, priceBasis: 'list', priceSourceUrl: 'https://www.motorsportmagazine.com/archive/article/september-1984/43/two-great-gtis-from-vw-and-peugeot/', priceNote: 'New list price. Motor Sport, September 1984: Mk2 Golf GTI £7,667. The catalogue car is the 16V; this is the Mk2 launch price.' },
  'rec-hothatch-peugeot-106-rallye-s2': { price: 9895, priceBasis: 'list', priceSourceUrl: 'https://www.independent.co.uk/news/education/education-news/motoring-rorty-but-nice-1289735.html', priceNote: 'New list price. The Independent: 106 Rallye Series 2 £9,895.' },
  'vin-ferrari-f40': { price: 2592500, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/lf26/lots/r0008-1988-ferrari-f40/', priceNote: 'Auction sale. RM Sotheby’s London 2026: a 1988 F40 sold for £2,592,500. The lot was modified toward F40 LM specification.' },
  'vin-ferrari-288gto': { price: 9099194, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/mo26/lots/r0066-1985-ferrari-288-gto/', priceNote: 'Auction sale. RM Sotheby’s Monterey 2026: a 1985 288 GTO sold for $11,555,000. Converted at the ECB rates of 30 Dec 2026 to £9,099,194.' },
  'vin-countach': { price: 623750, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/lf25/lots/r0024-1988-lamborghini-countach-5000-quattrovalvole-by-bertone/', priceNote: 'Auction sale. RM Sotheby’s London 2025: a Countach 5000 Quattrovalvole sold for £623,750.' },
  'vin-miura-sv': { price: 5201227, priceBasis: 'auction', priceSourceUrl: 'https://www.broadarrowauctions.com/vehicles/am26_r0096/1972-lamborghini-miura-p400-sv', priceNote: 'Auction sale. Broad Arrow Amelia Island 2026: a 1972 Miura SV sold for $6,605,000. Converted at the ECB rates of 30 Dec 2026 to £5,201,227.' },
  'vin-jaguar-etype-lw': { price: 6299745, priceBasis: 'auction', priceSourceUrl: 'https://cars.bonhams.com/auction/23977/lot/52/1963-jaguar-e-type-lightweight-chassis-no-s850664-engine-no-ra-1349-9s/', priceNote: 'Auction sale. Bonhams, 18 August 2017: Lightweight E-Type chassis S850664 sold for $8,000,000 including premium. Converted at the ECB rates of 30 Dec 2026 to £6,299,745.' },
  'vin-aston-db4-gt': { price: 2515961, priceBasis: 'auction', priceSourceUrl: 'https://www.goodingco.com/lot/1961-aston-martin-db4-gt-1a', priceNote: 'Auction sale. Gooding Pebble Beach 2025: a 1961 DB4 GT sold for $3,195,000. Converted at the ECB rates of 30 Dec 2026 to £2,515,961.' },
  'vin-cobra-427': { price: 1104030, priceBasis: 'auction', priceSourceUrl: 'https://www.broadarrowauctions.com/vehicles/am26_r0132/1966-shelby-427-cobra', priceNote: 'Auction sale. Broad Arrow Amelia Island 2026: a 1966 427 Cobra sold for $1,402,000. Converted at the ECB rates of 30 Dec 2026 to £1,104,030.' },
  'vin-bmw-m1-79': { price: 372079, priceBasis: 'auction', priceSourceUrl: 'https://www.goodingco.com/lot/1980-bmw-m1-fl26', priceNote: 'Auction sale. Gooding Amelia Island 2026: a 1980 BMW M1 sold for $472,500. Converted at the ECB rates of 30 Dec 2026 to £372,079.' },
  'vin-ford-mustang-66': { price: 19872, priceBasis: 'auction', priceSourceUrl: 'https://angliacarauctions.co.uk/auctions/2787-07-Nov-2026/16728~1-1966-ford-mustang-convertible-auto-lhd', priceNote: 'Auction sale. Anglia Car Auctions, November 2026: a 1966 Mustang convertible result including premium was £19,872.' },
  'vin-ford-gt40': { price: 10398517, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/mi25/lots/r0002-1966-ford-gt40-mk-ii/', priceNote: 'Auction sale. RM Sotheby’s Miami 2025: GT40 Mk II chassis P/1032 sold for $13,205,000. Converted at the ECB rates of 30 Dec 2026 to £10,398,517.' },
  'vin-porsche-911-30-turbo': { price: 14749, priceBasis: 'list', priceSourceUrl: 'https://www.classicandsportscar.com/blogs/james-elliott/lets-put-the-80s-behind-us-and-forgive-the-porsche-911-turbo', priceNote: 'New list price. Classic & Sports Car: the first 911 Turbo was £14,749 in the UK in 1975.' },
  'offroad-defender-90': { price: 19296, priceBasis: 'auction', priceSourceUrl: 'https://britishclassiccars.co.uk/values/land-rover/defender/', priceNote: 'Auction sale. A 1997 Defender 90 300Tdi sold for £19,296 at Collecting Cars on 15 May 2026.' },
  'offroad-defender-2021': { price: 43625, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/land-rover/defender/203063/2021-land-rover-defender-upgrades-new-six-cylinder-diesels-to-replace', priceNote: 'New list price. evo: 2021 Defender 90 from £43,625.' },
  'offroad-jeep-wrangler-rubicon': { price: 22045, priceBasis: 'list', priceSourceUrl: 'https://www.topgear.com/car-reviews/jeep/wrangler-hard-top-2011/36-v6-rubicon-2dr-auto/first-drive', priceNote: 'New list price. Top Gear: 3.6 V6 Rubicon from £22,045 when new. The catalogue lists 406 bhp, which is higher than that 3.6, so the figure is the published Rubicon starting price.' },
  'offroad-ford-ranger-raptor': { price: 48785, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/bmw/z4/ford-ranger-raptor-review-fords-baja-bashing-pickup-finally-comes-to-blighty', priceNote: 'New list price. evo: Ranger Raptor RRP from £48,785 including VAT.' },
  'suv-g63': { price: 123115, priceBasis: 'list', priceSourceUrl: 'https://www.thefreelibrary.com/Ready+for+any+challenge.-a0299926620', priceNote: 'New list price. 2012 report: the G 63 AMG cost £123,115.' },
  'suv-maserati-levante': { price: 70755, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/maserati/levante/88368/maserati-levante-s-with-424bhp-v6-petrol-goes-on-sale-in-uk', priceNote: 'New list price. Auto Express, April 2017: Levante S from £70,755.' },
  'offroad-land-rover-velar': { price: 44830, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/land-rover/range-rover-velar/95951/new-range-rover-velar-suv-revealed-geneva-debut-specs-prices', priceNote: 'New list price. Auto Express: Velar from £44,830. The catalogue lists 744 bhp, which is not the launch Velar; the stored figure is the published range starting price.' },
  'suv-evoque': { price: 38995, priceBasis: 'list', priceSourceUrl: 'https://media.jlr.com/range-rover/en-gb/news/2011/04/range-rover-evoque-pricing-start-under-ps30000-uk', priceNote: 'New list price. Jaguar Land Rover, April 2011: Evoque Si4 Dynamic 5-door £38,995.' },
  'offroad-range-rover-supercharged': { price: 72995, priceBasis: 'list', priceSourceUrl: 'https://www.carkeys.co.uk/car-reviews/range-rover-v8-supercharged-vogue-se-2005', priceNote: 'New list price. Car Keys: 2005 Range Rover 4.2 V8 Supercharged £72,995.' },
  'hc-lamborghini-sesto': { price: 1732430, priceBasis: 'list', priceSourceUrl: 'https://gtspirit.com/2012/08/18/lamborghini-sesto-elemento-gets-2-2-million-price-tag/', priceNote: 'New list price. GTSpirit: Sesto Elemento $2.2 million. Converted at the ECB rates of 30 Dec 2026 to £1,732,430.' },
  'hc-ferrari-599xx-evo': { price: 1239203, priceBasis: 'list', priceSourceUrl: 'https://www.autoblog.com/2011/12/02/ferrari-unveils-upgraded-599xx-evoluzione-in-bologna/', priceNote: 'New list price. Autoblog: 599XX Evoluzione €185,000 over the €1.3 million 599XX, so €1,485,000. Converted at the ECB rate of 30 Dec 2026 to £1,239,203, before local taxes.' },
  'hc-pagani-zonda-r': { price: 1218341, priceBasis: 'list', priceSourceUrl: 'https://www.autoguide.com/auto-news/2009/02/pagani-zonda-r-official-specs-photos-released.html', priceNote: 'New list price. Pagani: Zonda R €1,460,000 plus taxes. Converted at the ECB rate of 30 Dec 2026 to £1,218,341.' },
  'rec-gt3-chevrolet-corvette-z06-gt3r-2024': { price: 578789, priceBasis: 'list', priceSourceUrl: 'https://www.autoweek.com/racing/more-racing/a42690966/corvette-z06-gt3r-breaks-cover-in-daytona-at-rolex-24/', priceNote: 'New list price. AutoWeek, January 2023: Corvette Z06 GT3.R $735,000. Converted at the ECB rates of 30 Dec 2026 to £578,789.' },
  'gt-ferrari-458-gt2': { price: gbp(480000), priceBasis: 'list', priceSourceUrl: 'https://www.motorlegend.com/actualite-automobile/ferrari-458-gt2/4495.html', priceNote: `New list price. Motorlegend, December 2010: 458 Italia GT2 €480,000 excluding VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(480000).toLocaleString('en-GB')}.` },
  'rec-gt4-mclaren-570s-gt4': { price: 180000, priceBasis: 'list', priceSourceUrl: 'https://view.pagetiger.com/debppat/570SGT42021RetailerRetailPriceListV2.pdf', priceNote: 'New list price. McLaren 570S GT4 retailer list, June 2021: £180,000 ex-works.' },
  'rec-gt4-mercedes-benz-amg-gt4': { price: gbp(198850), priceBasis: 'list', priceSourceUrl: 'https://media.mercedes-benz.com/article/73a06cf5-40b2-4f1e-ba51-b1f09d88cebd', priceNote: `New list price. Mercedes, 2018: AMG GT4 €198,850 plus VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(198850).toLocaleString('en-GB')}.` },
  'rec-gt4-lotus-lm-gt4-emira-2024': { price: 179000, priceBasis: 'list', priceSourceUrl: 'https://www.gt4-america.com/news/796/lotus-emira-gt4-with-enhanced-performance-ready-for-customers', priceNote: 'New list price. Lotus, June 2023: Emira GT4 £179,000 plus taxes and delivery.' },
  'rec-gt4-ginetta-gt4-supercup': { price: 170000, priceBasis: 'list', priceSourceUrl: 'https://www.dailysportscar.com/2023/11/01/2024-ginetta-g56-gt4-evo-revealed.html', priceNote: 'New list price. DailySportsCar, November 2023: Ginetta G56 GT4 EVO £170,000. The catalogue name is Ginetta GT4 SuperCup; this is the published G56 customer price.' },
  'rec-rally-citroen-c3-r5-rally': { price: gbp(231000), priceBasis: 'list', priceSourceUrl: 'https://brianmadsensport.com/pdf/bm_citroen_c3_rally2_order_form_09_2025v2.pdf', priceNote: `New list price. Citroen C3 Rally2 dealer order form, September 2025: €231,000 excluding VAT. Converted at the ECB rate of 30 Dec 2026 to £${gbp(231000).toLocaleString('en-GB')}. The catalogue name still says R5.` },
  'rec-rally-r5-hyundai-i20': { price: gbp(180000), priceBasis: 'list', priceSourceUrl: 'https://revistascratch.com/wrc/noticia/el-hyundai-i20-r5-ya-tiene-precio-180-000-euros-33768', priceNote: `New list price. Scratch, citing Autocar: i20 R5 tarmac €180,000. Converted at the ECB rate of 30 Dec 2026 to £${gbp(180000).toLocaleString('en-GB')}.` },
  'rec-rally-ford-fiesta-rally2': { price: gbp(180000), priceBasis: 'published-cap', priceSourceUrl: 'https://www.rallye-magazin.de/int/artikel/grosses-interesse-an-r5-modellen/', priceNote: `Published price. Rallye Magazin: FIA R5 sale price €180,000, the figure used for the Fiesta R5. Converted at the ECB rate of 30 Dec 2026 to £${gbp(180000).toLocaleString('en-GB')}. A later Fiesta Rally2 invoice was not separately verified.` },
  'f3-tatuus-fa01': { price: gbp(47800), priceBasis: 'list', priceSourceUrl: 'https://www.italiaracing.net/La-Tatuus-costruira-le-monoposto-della-Formula-Azzurra-fino-al-2014/24215/31', priceNote: `New list price. ItaliaRacing, July 2009: Tatuus Formula Abarth €47,800 plus IVA. Converted at the ECB rate of 30 Dec 2026 to £${gbp(47800).toLocaleString('en-GB')}. The catalogue car is the FA01.` },
  'vin-ferrari-250gto': { price: 40716041, priceBasis: 'auction', priceSourceUrl: 'https://www.roadandtrack.com/news/a45834865/ferrari-250-gto-51-miollion-public-sale-record-sothebys/', priceNote: 'Auction sale. RM Sotheby’s, 13 November 2023: 250 GTO chassis 3765 sold for $51,705,000. Converted at the ECB rates of 30 Dec 2026 to £40,716,041.' },
  'vin-jaguar-dtype': { price: 17151056, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/mo16/lots/r190-1955-jaguar-dtype/', priceNote: 'Auction sale. RM Sotheby’s Monterey 2016: D-Type XKD 501 sold for $21,780,000. Converted at the ECB rates of 30 Dec 2026 to £17,151,056.' },
  'vin-aston-dbr1': { price: 17757407, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/mo17/lots/r159-1956-aston-martin-dbr1/', priceNote: 'Auction sale. RM Sotheby’s Monterey 2017: DBR1/1 sold for $22,550,000. Converted at the ECB rates of 30 Dec 2026 to £17,757,407.' },
  'vin-porsche-917k': { price: 11087552, priceBasis: 'auction', priceSourceUrl: 'https://www.goodingco.com/lot/1970-porsche-917k', priceNote: 'Auction sale. Gooding, 2017: 917K chassis 917-024 sold for $14,080,000. Converted at the ECB rates of 30 Dec 2026 to £11,087,552.' },
  'vin-mclaren-f1-gtr': { price: 27289709, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/mo26/lots/r0170-1996-mclaren-f1-gtr/', priceNote: 'Auction sale. RM Sotheby’s Monterey 2026: F1 GTR chassis 10R sold for $34,655,000. Converted at the ECB rates of 30 Dec 2026 to £27,289,709.' },
  'vin-merc-300sl': { price: 7366765, priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/rk24/lots/r0244-1956-mercedesbenz-300-sl-alloy-gullwing/', priceNote: 'Auction sale. RM Sotheby’s, October 2024: a 1956 300 SL alloy Gullwing sold for $9,355,000. Converted at the ECB rates of 30 Dec 2026 to £7,366,765. The catalogue car is the 300SL; this sale was the alloy-bodied Gullwing.' },
  'road-glickenhaus-scg003': { price: 1574936, priceBasis: 'list', priceSourceUrl: 'https://www.topgear.com/car-news/supercars/glickenhaus-scg003-hypercar-will-cost-2m', priceNote: 'New list price. Top Gear: SCG 003 $2 million. Converted at the ECB rates of 30 Dec 2026 to £1,574,936.' },
  'road-lotus-2-eleven': { price: 41095, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows/lotus-track-day-car-here-last', priceNote: 'New list price. Autocar, February 2007: road-going 2-Eleven £41,095. The track version was £39,995.' },
  'road-audi-rs3-2022': { price: 50900, priceBasis: 'list', priceSourceUrl: 'https://press.audi.co.uk/releases/156', priceNote: 'New list price. Audi UK, August 2021: RS 3 Sportback from £50,900 OTR.' },
  'road-audi-rs6-performance': { price: 86000, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-la-motor-show/audi-rs6-and-rs7-performance-specs-and-prices-revealed', priceNote: 'New list price. Autocar, November 2015: RS6 Avant Performance £86,000. The mod page lists 597 bhp, matching the Performance.' },
  'road-audi-rs2': { price: 45705, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/history-audi-rs2-picture-special', priceNote: 'New list price. Autocar: RS2 Avant £45,705 when it reached the UK in 1994.' },
  'road-audi-s3-2008': { price: 27220, priceBasis: 'list', priceSourceUrl: 'https://www.testdriven.co.uk/new-2009-audi-a3-prices-and-specifications-announced/', priceNote: 'New list price. TestDriven, May 2008: S3 265PS manual £27,220. The Sportback was £27,720.' },
  'road-bmw-m3-e46': { price: 38500, priceBasis: 'list', priceSourceUrl: 'https://www.autozine.org/Archive/BMW/old/M3_E46.html', priceNote: 'New list price. Autozine, citing the UK launch: E46 M3 £38,500.' },
  'road-honda-civic-fk8': { price: 30995, priceBasis: 'list', priceSourceUrl: 'https://hondanews.eu/gb/en/cars/media/pressreleases/107408/pricing-announced-for-the-next-generation-honda-civic-type-r', priceNote: 'New list price. Honda UK, May 2017: Civic Type R from £30,995.' },
  'road-honda-civic-fl5': { price: 46995, priceBasis: 'list', priceSourceUrl: 'https://hondanews.eu/gb/en/cars/media/pressreleases/431987/honda-confirms-pricing-for-all-new-civic-type-r', priceNote: 'New list price. Honda UK, November 2022: Civic Type R from £46,995.' },
  'road-honda-s2000': { price: 25995, priceBasis: 'list', priceSourceUrl: 'https://www.thefreelibrary.com/YOU%27LL+BE+SO+FONDA+A+HONDA%3b+Our+test+drivers+Graeme+Lennox+and...-a076001769', priceNote: 'New list price. December 2000 UK report: S2000 £25,995 on the road.' },
  'road-toyota-gr86': { price: 29995, priceBasis: 'list', priceSourceUrl: 'https://media.toyota.co.uk/toyota-announce-pricing-and-specification-details-for-the-new-gr86-coupe/', priceNote: 'New list price. Toyota UK, April 2022: GR86 manual £29,995 OTR.' },
  'road-toyota-gr-supra': { price: 52695, priceBasis: 'list', priceSourceUrl: 'https://media.toyota.co.uk/the-legend-returns-world-premiere-of-the-new-toyota-gr-supra-at-the-2019-north-american-international-auto-show/', priceNote: 'New list price. Toyota UK, January 2019: GR Supra 3.0L £52,695 OTR.' },
  'road-subaru-brz': { price: 24995, priceBasis: 'list', priceSourceUrl: 'https://www.testdriven.co.uk/subaru-brz-prices-to-range-from-24995-to-27995/', priceNote: 'New list price. Subaru UK, May 2012: BRZ SE manual £24,995 OTR.' },
  'road-nissan-350z': { price: 24000, priceBasis: 'list', priceSourceUrl: 'https://uk.nissannews.com/en-GB/releases/z-start', priceNote: 'New list price. Nissan GB, March 2003: 350Z coupe £24,000. The mod is the later Roadster; a separate Roadster launch price was not stored.' },
  'road-mazda-rx8': { price: 21995, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/from-the-archive/greatest-road-tests-ever-mazda-rx-8', priceNote: 'New list price. Autocar archive: high-power RX-8 £21,995. The mod page lists 250 bhp, above the UK 228 bhp car.' },
  'road-merc-c63-w204': { price: 51317, priceBasis: 'list', priceSourceUrl: 'https://autocarchannels.blogspot.com/2007/12/mercedes-c-63-amg-pricing-for-uk.html', priceNote: 'New list price. Mercedes-Benz UK price release, reprinted December 2007: C 63 AMG saloon £51,317.' },
  'road-vw-golf5-gti': { price: 19995, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/return-hot-hatch-king', priceNote: 'New list price. Autocar, September 2004: Mk5 Golf GTI from £19,995.' },
  'road-vw-clubsport-s': { price: 33995, priceBasis: 'list', priceSourceUrl: 'https://www.vwpress.co.uk/view/releases/2668', priceNote: 'New list price. Volkswagen UK: Golf GTI Clubsport S £33,995 OTR.' },
  'road-ford-fiesta-st': { price: 16995, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/ford-fiesta-st-cost-16995', priceNote: 'New list price. Autocar, January 2013: Fiesta ST from £16,995. The mod is the 2014 car; April 2014 Autocar listed the range from £17,250.' },
  'road-ford-focus-st': { price: 21995, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/new-ford-focus-st-21995', priceNote: 'New list price. Autocar, May 2012: Focus ST from £21,995.' },
  'road-lexus-is-f': { price: 51105, priceBasis: 'list', priceSourceUrl: 'https://media.lexus.co.uk/wp-content/uploads/sites/3/pdf/Lexus-IS-F-launch-pack-2008.pdf', priceNote: 'New list price. Lexus UK launch pack, April 2008: IS F £51,105 OTR.' },
  'road-lexus-lfa': { price: 340000, priceBasis: 'list', priceSourceUrl: 'https://www.telegraph.co.uk/motoring/first-drives/6347238/Lexus-LFA-supercar-review.html', priceNote: 'New list price. The Telegraph, October 2009: LFA £340,000. Lexus UK separately announced €368,000, approximately £336,000.' },
  'road-audi-rs4-b8': { price: 54925, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/new-audi-rs4-avant-%C2%A354925', priceNote: 'New list price. Autocar, June 2012: RS4 Avant from £54,925.' },
  'road-audi-s4-b8': { price: 34255, priceBasis: 'list', priceSourceUrl: 'https://xr793.com/wp-content/uploads/2022/10/2009-Audi-A4-S4-UK.pdf', priceNote: 'New list price. Audi UK A4/S4 price guide, April 2009: S4 saloon manual £34,255 OTR.' },
  'road-bmw-m5-e60': { price: 61760, priceBasis: 'list', priceSourceUrl: 'https://newsroom.bmwgroup.com/emea/the-new-bmw-m5_20260824065258196', priceNote: 'New list price. BMW UK, May 2005: M5 £61,760 OTR.' },
  'road-bentley-continental-gt': { price: 110000, priceBasis: 'list', priceSourceUrl: 'https://www.classicdriver.com/en/article/march-2003-new-bentley-continental-gt-prices-confirmed', priceNote: 'New list price. Bentley, March 2003: Continental GT UK £110,000 including VAT.' },
  "road-bentley-continental-gt3-r-2014": { price: 237500, priceBasis: "list", priceSourceUrl: "https://www.evo.co.uk/bentley/continental-gt/14863/bentley-continental-gt3-r-review-price-specs-and-0-60-time", priceNote: "New list price. evo: Continental GT3-R from £237,500." },
  "road-bentley-mulliner-bacalar-2021": { price: 1500000, priceBasis: "list", priceSourceUrl: "https://www.carthrottle.com/news/bentley-bacalar-coachbuilt-roofless-beauty-ps15m-pricetag", priceNote: "New list price. CarThrottle, February 2020: Bacalar £1,500,000 before taxes and further customisation." },
  "road-bentley-mulliner-batur-2024": { price: 1650000, priceBasis: "list", priceSourceUrl: "https://www.evo.co.uk/bentley/205970/new-bentley-batur-2023-review", priceNote: "New list price. evo: Mulliner Batur from £1,650,000 plus tax." },
  'road-ferrari-f355': { price: 83031, priceBasis: 'list', priceSourceUrl: 'https://www.pistonheads.com/news/ph-buying-guides/ph-buying-guide-ferrari-f355/22291', priceNote: 'New list price. PistonHeads buying guide: F355 from £83,031 at launch. Autocar’s October 1994 road test printed the same list price.' },
  'road-aston-db11': { price: 154900, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-geneva-motor-show/aston-martin-db11-video-analysis-full-tech-details-prices-and', priceNote: 'New list price. Autocar, March 2016: DB11 from £154,900. The mod page lists 600 bhp, matching the V12.' },
  'road-aston-v12-vantage': { price: 135000, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/aston-martin/vantage/17464/aston-martin-v12-vantage', priceNote: 'New list price. Auto Express, May 2009: V12 Vantage £135,000.' },
  'road-aston-vantage-2018': { price: 120900, priceBasis: 'list', priceSourceUrl: 'https://www.carmagazine.co.uk/car-reviews/aston-martin/aston-martin-vantage-v8-2018-review/', priceNote: 'New list price. CAR: 2018 Vantage price when new £120,900.' },
  'road-aston-vanquish-v12': { price: 189995, priceBasis: 'list', priceSourceUrl: 'https://www.am-online.com/news/2012/6/20/aston-martin-reveals-new-vanquish-supercar/31153/', priceNote: 'New list price. AM-online, June 2012: second-generation Aston Martin Vanquish priced from £189,995. The 565 bhp V12 matches the mod.' },
  'road-aston-dbs': { price: 162500, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/aston-announces-dbs-revisions', priceNote: 'New list price. Autocar, September 2008: DBS prices start at £162,500. The mod page year is 2012; this is the published 2008 starting price.' },
  'road-jaguar-project-8': { price: 149995, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/news/19419/592bhp-jaguar-xe-sv-project-8-pics-specs-and-149k-price-tag', priceNote: 'New list price. evo, June 2017: XE SV Project 8 £149,995.' },
  'road-rolls-cullinan': { price: 250000, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/2018-rolls-royce-cullinan-revealed', priceNote: 'New list price. Autocar, May 2018: Cullinan from £250,000.' },
  "road-rolls-wraith-2014": { price: 235000, priceBasis: "list", priceSourceUrl: "https://www.autocar.co.uk/car-news/new-cars/best-cars-2014-%E2%80%93-rolls-royce-wraith", priceNote: "New price. Autocar, December 2014: Rolls-Royce Wraith £235,000." },
  "road-rolls-phantom-2019": { price: 300000, priceBasis: "list", priceSourceUrl: "https://www.autoexpress.co.uk/rolls-royce/101203/2017-rolls-royce-phantom-pictures", priceNote: "New list price. Auto Express, October 2017: eighth-generation Phantom from £300,000." },
  'road-bugatti-veyron': { price: 839285, priceBasis: 'list', priceSourceUrl: 'https://www.telegraph.co.uk/motoring/first-drives/2737810/El-Gordo.html', priceNote: 'New list price. The Telegraph, October 2005: Veyron £839,285 including VAT.' },
  'road-bugatti-chiron': { price: gbp(2400000), priceBasis: 'list', priceSourceUrl: 'https://newsroom.bugatti.com/en/press-releases/geneva-international-motor-show-2016', priceNote: `New list price. Bugatti, February 2016: Chiron basic price €2.4 million net. Converted at the ECB rate of 30 Dec 2026 to £${gbp(2400000).toLocaleString('en-GB')}, before UK taxes.` },
  'road-maserati-mc20': { price: 187230, priceBasis: 'list', priceSourceUrl: 'https://www.pistonheads.com/news/ph-italian-cars/maserati-mc20--official/43052', priceNote: 'New list price. PistonHeads, September 2020: MC20 UK price £187,230, with ceramic brakes standard.' },
  'road-ferrari-california': { price: 143000, priceBasis: 'list', priceSourceUrl: 'https://www.motorauthority.com/news/1029698_ferrari-california-official-uk-pricing-released', priceNote: 'New list price. Motor Authority, October 2008: California starting at £143,000 in the UK.' },
  'road-ferrari-testarossa': { price: 62666, priceBasis: 'list', priceSourceUrl: 'https://www.evo.co.uk/best-cars/208085/best-1980s-cars-iconic-fast-cars-from-the-decade-of-excess', priceNote: 'New list price. evo: Testarossa £62,666 when new in 1984.' },
  'road-lotus-emira': { price: 75995, priceBasis: 'list', priceSourceUrl: 'https://cardealermagazine.co.uk/lotus-prices-up-new-emira-v6-first-edition/234459', priceNote: 'New list price. Car Dealer Magazine, September 2021: Emira V6 First Edition £75,995. The mod is the First Edition.' },
  'road-lamborghini-huracan': { price: 180720, priceBasis: 'list', priceSourceUrl: 'https://www.pressandjournal.co.uk/fp/lifestyle/motors/896310/lamborghini-ever-create-entry-level-model-huracan/', priceNote: 'New list price. Press and Journal, April 2016: Huracan LP 610-4 £180,720.' },
  'road-bmw-135i': { price: 29745, priceBasis: 'list', priceSourceUrl: 'https://www.am-online.com/news/2007/10/29/1-series-coupe-to-hit-showrooms/15919/', priceNote: 'New list price. AM, October 2007: 135i M Sport coupe £29,745.' },
  'road-bmw-m5-f10': { price: 73040, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/frankfurt-motor-show/frankfurt-show-bmw-m5-unveiled', priceNote: 'New list price. Autocar, September 2011: F10 M5 from £73,040.' },
  'road-audi-rs5': { price: 57480, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/motor-shows-geneva-motor-show/geneva-motor-show-2010-audi-rs5', priceNote: 'New list price. Autocar, March 2010: RS5 from £57,480. The mod page lists 441 bhp, close to the 444 bhp launch car.' },
  'road-lancia-delta-evo': { price: 25000, priceBasis: 'list', priceSourceUrl: 'https://www.classicsworld.co.uk/classic-car-price-guide/homologation-cars/', priceNote: 'New list price. Classics World: the 1991 Delta Evoluzione was £25,000. The mod page year is 1992.' },
  'road-audi-tt-225': { price: 27575, priceBasis: 'list', priceSourceUrl: 'https://en.audiclub.eu/manual_download.php?id=3651', priceNote: 'New list price. Audi UK TT price list, June 2004: TT Coupe quattro 225PS £27,575 on the road.' },
  'road-citroen-c4-vts': { price: 17795, priceBasis: 'list', priceSourceUrl: 'https://www.carenthusiast.com/reviews/article/3491/-/2009-Citroen-C4/Road+test+-+Coupe+1.6+16v+THP+VTS.html', priceNote: 'New list price. Car Enthusiast, April 2009: C4 1.6 THP VTS £17,795 on the road.' },
  'road-vauxhall-corsa-vxr': { price: 19355, priceBasis: 'list', priceSourceUrl: 'https://www.parkers.co.uk/vauxhall/corsa/vxr/review/', priceNote: 'New list price. Parkers: Corsa VXR (2015-2018) price new from £19,355. The mod page year is 2016 and lists 204 bhp.' },
  'road-vauxhall-astra-vxr': { price: 26995, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/vauxhall/astra/18753/vauxhall-astra-vxr', priceNote: 'New list price. Auto Express, June 2012: Astra VXR from £26,995.' },
  'road-hyundai-i30n': { price: 27995, priceBasis: 'list', priceSourceUrl: 'https://www.hyundai.news/uk/articles/press-releases/hyundai-motor-uk-announces-i30-n-pricing-and-specifications.html', priceNote: 'New list price. Hyundai UK, September 2017: i30 N Performance £27,995 OTR. The base i30 N was £24,995. The mod page lists 275 bhp, matching the Performance.' },
  'road-alfa-147-gta': { price: 22450, priceBasis: 'list', priceSourceUrl: 'https://www.media.stellantis.com/uk-en/alfa-romeo/press/alfa-romeo-147-gta-in-uk', priceNote: 'New list price. Alfa Romeo UK, March 2003: 147 GTA £22,450 OTR.' },
  'road-renault-clio-iii-rs': { price: 15995, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/car-reviews/16544/renaultsport-clio-197', priceNote: 'New list price. Auto Express, July 2006: Clio Renaultsport 197 £15,995.' },
  'road-peugeot-207-rc': { price: 14995, priceBasis: 'list', priceSourceUrl: 'https://www.am-online.com/news/2007/4/12/new-hot-peugeot-207/14635/', priceNote: 'New list price. AM, April 2007: the UK 207 GTi, the local name for the 207 RC, £14,995 OTR.' },
  'road-vw-tiguan-r': { price: 45915, priceBasis: 'list', priceSourceUrl: 'https://www.autoexpress.co.uk/volkswagen/tiguan/106550/new-volkswagen-tiguan-r-sale-now-ps45915', priceNote: 'New list price. Auto Express, February 2021: Tiguan R from £45,915. The mod page lists 338 bhp, above the UK 316 bhp car.' },
  'road-ford-fiesta-st200': { price: 22745, priceBasis: 'list', priceSourceUrl: 'https://www.autocar.co.uk/car-news/new-cars/ford-fiesta-st200-sale-now-%C2%A322745', priceNote: 'New list price. Autocar, June 2016: Fiesta ST200 from £22,745.' },
  'road-porsche-964-rs': { price: 63544, priceBasis: 'list', priceSourceUrl: 'https://www.motorsportmagazine.com/archive/article/january-1992/44/same-fiddle-different-tunes/', priceNote: 'New list price. Motor Sport, January 1992: 964 Carrera RS Lightweight or Touring £63,544.' },
  'vin-ford-cortina-lotus': { price: 26333, priceBasis: 'auction', priceSourceUrl: 'https://www.evoke-classics.com/auction/1969-ford-lotus-cortina-mk2-3/', priceNote: 'Auction sale. Evoke Classics, July 2026: a 1969 Ford Lotus Cortina Mk2 sold for £26,333. This is the road car, not a BTCC racer.' },
  'vin-jaguar-xk120': { price: 64064, priceBasis: 'auction', priceSourceUrl: 'https://www.classic.com/a/historics-pace-of-autumn-ascot-racecourse-2025-e45wlZW/lots/1951-jaguar-xk120-WxRb8k4', priceNote: 'Auction sale. Historics, Ascot, 20 September 2025: a 1951 Jaguar XK120 sold for £64,064.' },
  'vin-bmw-507': { price: gbp(1467500), priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/mu25/lots/r0051-1957-bmw-507-roadster-series-ii/', priceNote: `Auction sale. RM Sotheby's Munich 2025: a 1957 BMW 507 Roadster Series II sold for €1,467,500. Converted at the ECB rate of 30 Dec 2026 to £${gbp(1467500).toLocaleString('en-GB')}.` },
  'vin-chevy-corvette-c1': { price: 67500, priceBasis: 'auction', priceSourceUrl: 'https://www.classic.com/a/hh-auctioneers-pavilion-gardens-2025-2-rW9Yr0W/lots/1961-chevrolet-corvette-n20GXPp', priceNote: 'Auction sale. H&H Pavilion Gardens, 21 May 2025: a 1961 Chevrolet Corvette C1 sold for £67,500.' },
  'vin-mini-cooper-s-66': { price: 18304, priceBasis: 'auction', priceSourceUrl: 'https://www.theclassicvaluer.com/vehicle-details/historics-2026-07-18-austin-mini-cooper-s-794684', priceNote: 'Auction sale. Historics, 18 July 2026: a restored 1966 Austin Mini Cooper S Mk I sold for £18,304.' },
  'vin-maserati-3500gt': { price: usd(273080), priceBasis: 'auction', priceSourceUrl: 'https://www.hagerty.com/valuation-tools/past-sales/1961-maserati-3500gt/AM1011300/ed05311f-2c03-4117-9dec-519ea4992699', priceNote: `Auction sale. Hagerty records a 1961 Maserati 3500 GT coupe sold by Osenat on 23 March 2026 for $273,080. Converted at the ECB rates of 30 Dec 2026 to £${usd(273080).toLocaleString('en-GB')}.` },
  'vin-ford-thunderbird-58': { price: usd(45920), priceBasis: 'auction', priceSourceUrl: 'https://rmsothebys.com/auctions/hf26/lots/r0026-1958-ford-thunderbird-convertible/', priceNote: `Auction sale. RM Sotheby's Hershey 2026: a 1958 Ford Thunderbird convertible sold for $45,920. Converted at the ECB rates of 30 Dec 2026 to £${usd(45920).toLocaleString('en-GB')}.` },
  'vin-chevy-camaro-69-z28': { price: usd(187000), priceBasis: 'auction', priceSourceUrl: 'https://www.classic.com/a/barrett-jackson-scottsdale-2026-en8PJ1n/lots/1969-chevrolet-camaro-z28-pGAOKbn', priceNote: `Auction sale. Barrett-Jackson Scottsdale, January 2026: a 1969 Chevrolet Camaro Z/28 sold for $187,000. Converted at the ECB rates of 30 Dec 2026 to £${usd(187000).toLocaleString('en-GB')}.` },
  'vin-merc-300sel-63': { price: 87750, priceBasis: 'auction', priceSourceUrl: 'https://www.classic.com/a/iconic-auctioneers-the-iconic-sale-at-supercar-f-3-rW9jryp/lots/1970-mercedes-benz-300sel-63-n81OaAW', priceNote: 'Auction sale. Iconic Auctioneers, Supercar Fest, 16 May 2026: a 1970 Mercedes-Benz 300 SEL 6.3 sold for £87,750.' },
  'vin-bmw-30-csl': { price: usd(163000), priceBasis: 'auction', priceSourceUrl: 'https://bringatrailer.com/listing/1971-bmw-3-0-csl/', priceNote: `Auction sale. Bring a Trailer, 30 April 2025: a 1971 BMW 3.0 CSL sold for $163,000. Converted at the ECB rates of 30 Dec 2026 to £${usd(163000).toLocaleString('en-GB')}.` },
  'vin-ruf-yellowbird': { price: usd(4680000), priceBasis: 'auction', priceSourceUrl: 'https://www.hagerty.com/media/market-trends/hagerty-insider/4-68m-sale-confirms-that-ruf-yellowbirds-are-flying-high/', priceNote: `Auction sale. Broad Arrow Air|Water, May 2025: a RUF CTR Yellowbird sold for $4,680,000. Converted at the ECB rates of 30 Dec 2026 to £${usd(4680000).toLocaleString('en-GB')}.` },
  'vin-ruf-ctr2': { price: usd(2645000), priceBasis: 'auction', priceSourceUrl: 'https://www.classic-car-auctions.info/usa/florida/2025-gooding-christies-amelia-island-sale-auction-results/', priceNote: `Auction sale. Gooding Christie's Amelia Island, March 2025: a 1997 RUF CTR2 sold for $2,645,000. Converted at the ECB rates of 30 Dec 2026 to £${usd(2645000).toLocaleString('en-GB')}.` },
  'vin-ferrari-512-tr': { price: usd(419000), priceBasis: 'auction', priceSourceUrl: 'https://driveindex.com/cars/ferrari/512-tr/auction-results', priceNote: `Auction sale. DriveIndex records a 1992 Ferrari 512 TR sold for $419,000 on 23 December 2026. Converted at the ECB rates of 30 Dec 2026 to £${usd(419000).toLocaleString('en-GB')}.` },
  'vin-mazda-rx7-fc3s': { price: 7820, priceBasis: 'auction', priceSourceUrl: 'https://www.theclassicvaluer.com/vehicle-details/manor-park-2026-02-14-mazda-rx-7-12dfe0', priceNote: 'Auction sale. Manor Park Classics, 14 February 2026: a 1986 Mazda RX-7 sold for £7,820. The catalogue car is the FC generation.' },
  'vin-alfa-33': { price: 900000, priceBasis: 'estimate', priceSourceUrl: 'https://www.italpassion.fr/en/alfa-romeo/here-are-the-10-most-expensive-alfa-romeos-in-history-all-sold-for-more-than-e1-million/', priceNote: 'Estimate: no public auction sale of an original Alfa Romeo 33 Stradale was verified. A 2025 private sale was reported around $9.5 million, which is not a confirmed hammer price, so the catalogue keeps a flagged estimate rather than the BTCC figure.' },
  'rec-touring-alfa-romeo-155-ti-v6-1993': { price: 18000, priceBasis: 'estimate', priceSourceUrl: 'https://www.carandclassic.com/auctions/1996-alfa-romeo-155-2l-16v-twinspark-series-ii-wide-body-n7kY0n', priceNote: 'Estimate: no 1993 Alfa Romeo 155 V6 road-car auction sale was verified. Road-going 155s have sold for a few thousand pounds, including a 1996 Twin Spark at £3,100 on Car & Classic in June 2026. This is not the DTM race car.' },
}

export const PRICE_TYPE_LABEL: Record<PriceBasis, string> = {
  list: 'New list price',
  used: 'Current market value',
  auction: 'Auction sale',
  'published-cap': 'Published price cap',
  estimate: 'Estimate',
}

const MODEL_YEAR: Record<string, string> = {
  'hh-abarth500': '2008', 'hh-mito': '2010', 'hh-giulietta': '2014', 'hh-mini-jcw': '2014', 'hh-polo-gts': '2014', 'vw-lupo': '2010', 'hh-s-scirocco-gts': '2017', 'offroad-jeep-wrangler-trail': '2007',
  'hh-civic-ek9': '1997', 'hh-205': '1988', 'hh-audi-s1': '2014', 'tc-audi-tt-cup': '2015', 'tc-audi-tt-vln': '2015',
  'rally-595': '1964', 'rally-205': '1988', 'rally-escort': '1970', 'rally-polo-rx': '2018', 'rally-quattro': '1985',
  'gt4-lotus-exige-v6-cup': '2013', 'gt4-lotus-evora-gtc': '2010', 'sc-nissan-gtr': '2014', 'sc-mercedes-sls': '2010',
  'sc-mclaren-570s': '2015', 'sc-audi-r8-plus': '2013', 'sc-mclaren-mp412c': '2011', 'sc-ferrari-458': '2009',
  'sc-porsche-911-gt3-rs': '2015', 'sc-ferrari-488-gtb': '2015', 'sc-lamborghini-huracan-perf': '2017',
  'sc-lamborghini-aventador-sv': '2015', 'hc-pagani-huayra': '2012', 'hc-ferrari-laferrari': '2013',
  'hc-porsche-918-spyder': '2013', 'hc-ferrari-599xx-evo': '2011', 'hc-lamborghini-sesto': '2011',
  'hc-pagani-huayra-bc': '2016', 'hc-mclaren-p1': '2013', 'hc-pagani-zonda-r': '2009', 'hc-mclaren-p1-gtr': '2015',
  'hc-ferrari-fxx-k': '2015', 'f3-tatuus-fa01': '2010', 'f3-lotus-exos-125': '2010', 'f2-lotus-exos-125-s1': '2010',
  'f2-lotus-98t': '1986', 'f1-ferrari-312t': '1975', 'f1-ferrari-f138': '2013', 'f1-ferrari-sf15t': '2015',
  'f1-ferrari-f2004': '2004', 'f1-ferrari-sf70h': '2017', 'rec-endurance-mazda-787b': '1991',
  'rec-endurance-mercedes-benz-c9': '1989', 'end-porsche-962c-lt': '1987', 'rec-endurance-audi-r18-e-tron-quattro': '2014',
  'rec-endurance-toyota-ts040-hybrid': '2014', 'rec-hothatch-bmw-1m': '2011', 'rec-touring-bmw-m3-e30-dtm': '1992',
  'rec-touring-bmw-m235i-racing': '2014', 'rec-gt4-porsche-cayman-gt4': '2015', 'rec-gt4-porsche-cayman-gt4-clubsport': '2016',
  'rec-gt4-lotus-2-eleven-gt4': '2009', 'rec-gt4-maserati-granturismo-mc-gt4': '2010', 'rec-gt3-mercedes-sls-gt3': '2011',
  'rec-gt3-bmw-z4-gt3': '2011', 'rec-gt3-mclaren-mp4-12c-gt3': '2012', 'rec-gt3-ferrari-488-gt3': '2016',
  'rec-gt3-lamborghini-huracan-gt3': '2015', 'rec-rally-toyota-celica-st185-turbo': '1992',
  'hh-s-a45-amg-awd': '2013',
}

export function eraBandOf(car: Pick<CareerCar, 'id' | 'name' | 'era'>): string {
  const text = `${MODEL_YEAR[car.id] ?? ''} ${car.era ?? ''} ${car.name ?? ''}`
  const decade = text.match(/\b(1950|1960|1970|1980|1990|2000|2010|2020)s\b/)
  if (decade && !MODEL_YEAR[car.id]) return `${decade[1]}s`
  const years = [...text.matchAll(/\b(19[3-9]\d|20[0-2]\d)\b/g)].map((m) => Number(m[1]))
  const year = years.find((y) => y >= 1930 && y <= 2026)
  if (!year) return 'Era not stated'
  if (year < 1960) return '1950s'
  if (year < 1970) return '1960s'
  if (year < 1980) return '1970s'
  if (year < 1990) return '1980s'
  if (year < 2000) return '1990s'
  if (year < 2010) return '2000s'
  if (year < 2020) return '2010s'
  return '2020s'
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
  [/lola/i, 'Lola'], [/chevrolet|corvette|camaro|bel air/i, 'Chevrolet'], [/subaru/i, 'Subaru'], [/citro/i, 'Citroën'],
  [/skoda|škoda/i, 'Škoda'], [/volvo/i, 'Volvo'], [/maserati/i, 'Maserati'], [/cadillac/i, 'Cadillac'],
  [/ginetta/i, 'Ginetta'], [/\bktm\b|x-bow/i, 'KTM'], [/praga/i, 'Praga'], [/glickenhaus/i, 'Glickenhaus'],
  [/tatuus/i, 'Tatuus'], [/dallara/i, 'Dallara'], [/mygale/i, 'Mygale'], [/oreca/i, 'Oreca'], [/ligier/i, 'Ligier'],
  [/williams/i, 'Williams'], [/haas/i, 'Haas'], [/red bull/i, 'Red Bull'], [/racing bulls|vcarb/i, 'Racing Bulls'],
  [/tyrrell/i, 'Tyrrell'], [/suzuki/i, 'Suzuki'], [/lada/i, 'Lada'], [/mitsubishi/i, 'Mitsubishi'],
  [/volkswagen|\bvw\b/i, 'Volkswagen'], [/skip barber/i, 'Skip Barber'], [/lexus/i, 'Lexus'],
  [/lancia/i, 'Lancia'], [/bentley/i, 'Bentley'], [/rolls-royce|rolls royce/i, 'Rolls-Royce'],
  [/bugatti/i, 'Bugatti'], [/koenigsegg/i, 'Koenigsegg'], [/dodge|viper/i, 'Dodge'],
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
  if (car.series === 'lmp3' || car.series === 'lmp2' || car.series === 'endurance' || /lmp|lmh|lmdh|f1 gtr|787b|919|962|c9|499p|9x8|gr010|dbr1|db3s|330 p4|908|904|906|tz2|xjr-9|r90ck|gt-one|gt1|r8r|c-type|d-type|300 slr|w194|250 tri|lola t70|917|935|512m|le mans|group c|abarth 593/.test(n)) return 'endurance'
  if (car.series === 'f1' || (/formula 1|\bf1\b|amr25|mcl39|rb21|fw47|sf-25|w16|vf-25|a525|r26|mac-26|vcarb/.test(n) && !/f1 gtr/.test(n))) return 'f1'
  if (car.series === 'f2' || car.series === 'f3' || car.series === 'formula' || /tatuus|mygale|dallara|formula 4|skip barber/.test(n)) return 'junior-formula'
  if (car.series === 'rally') return 'rally'
  // Touring is a career series, not a price class. Only named race cars take the BTCC figure.
  if (/\bbtcc\b|\btcr\b|\bdtm\b|group a|wtcc|super touring|v6 ti|evo ii|rs 2600|atcc|m235i racing|tt cup|tt rs vln|mx-5 cup/.test(n) || car.class === 'tcr' || car.class === 'touring') return 'btcc'
  if (car.class === 'cup' || (/\bcup\b/.test(n) && car.series !== 'hothatch')) return car.series === 'gt3' || car.series === 'gt4' ? 'gt' : 'btcc'
  // The GT3-R is a road car despite its name; these Rolls-Royces are luxury road cars.
  if (/bentley (mulliner bacalar|mulliner batur|hunaudi)/.test(n)) return 'hyper'
  if (/bentley continental gt3-r/.test(n)) return 'super'
  if (/rolls-royce (phantom|wraith)/.test(n)) return 'luxury'
  if (car.series === 'gt3' || car.series === 'gt4' || /gt3|gt4|gte/.test(n)) return 'gt'
  if (car.series === 'hypercar' || /laferrari|huayra|918|p1|zonda|fxx|599xx|sesto|veyron|chiron|agera|koenigsegg|33 stradale/.test(n)) return 'hyper'
  if (car.series === 'supercar' || /gt-r|458|488|570s|huracan|aventador|r8|sls|db11|vantage|dbs|vanquish|db5|f-type|california|testarossa|mc20|granturismo mc|emira|gt350|gt500|yellowbird|ctr2|512 tr|miura|countach|f40|288 gto/.test(n)) return 'super'
  if (car.series === 'suv' || car.series === 'pickup' || car.series === 'offroad' || car.series === 'transit') return 'offroad'
  if (/quattroporte|panamera|levante|bentley|rolls-royce|cullinan|s-class|7 series|300 sel/.test(n)) return 'luxury'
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
  'hh-s-scirocco-gts': 'https://www.assettoworld.com/car/volkswagen-golf-gti-mk75-dsg',
  'hh-s-gr-yaris': 'https://www.assettoworld.com/car/toyota-gr-yaris-1st-edition-rz-high-performance-20',
  'hh-s-a45-amg-awd': 'https://www.assettoworld.com/car/mercedes-benz-a45-amg-w176',
  'kart-rental': 'https://www.assettoworld.com/car/rental-kart-outdoor',
  'kart-race4t': 'https://www.assettoworld.com/car/sodi-rt10-gx390',
  'offroad-gmc-sierra-balloon': 'https://www.assettoworld.com/car/mtn-gmc-sierra-2012-balloon',
  'offroad-ford-f450-4x2': 'https://www.assettoworld.com/car/ford-f-450-platinum-4x2-2',
  'kart-125': 'https://www.assettoworld.com/car/kart-125-1',
  'kart-shifter': 'https://www.assettoworld.com/car/kart-125-shifter',
  'kart-super': 'https://www.assettoworld.com/car/superkart-250cc-international-1',
  'rec-touring-ford-sierra-rs500-cosworth-btcc': 'https://www.overtake.gg/downloads/ford-sierra-cosworth-rs500-pack.24027/',
  'vw-beetle': 'https://www.overtake.gg/downloads/volkswagen-new-beetle-cup.55455/',
  'vw-gol': 'https://www.assettoworld.com/car/volkswagen-gol-gti-1994-1',
  'vw-passat': 'https://www.assettoworld.com/car/volkswagen_passat_gl_b3_mrndes',
  'hh-polo-gts': 'https://www.assettoworld.com/car/volkswagen-polo-gti-2014',
  'rally-polo-rx': 'https://www.assettoworld.com/car/volkswagen-polo-rallycross',
  'vw-lupo': 'https://www.assettoworld.com/car/volkswagen-fox-l2010',
}

export function factsFor(car: CareerCar & { downloadUrl?: string; manufacturer?: string }): CatalogueFacts {
  const manufacturer = manufacturerOf(car)
  const category = categoryOf(car)
  const published = PUBLISHED_PRICES[car.id]
  const downloadUrl = DOWNLOAD_FIX[car.id] || downloadOf(car)
  const eraBand = eraBandOf(car)
  if (published) return { manufacturer, category, downloadUrl, eraBand, priceTypeLabel: PRICE_TYPE_LABEL[published.priceBasis], ...published, priceEstimate: published.priceBasis === 'estimate' ? true : undefined }
  const est = ESTIMATE_BY_CATEGORY[category]
  const sierra = gmcSierraDealer(car.id)
  if (sierra) return {
    manufacturer, category, downloadUrl, eraBand, priceTypeLabel: PRICE_TYPE_LABEL.estimate,
    price: sierra.price, priceBasis: 'estimate', priceEstimate: true,
    priceSourceUrl: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-gbp.en.html',
    priceNote: 'Estimate: no published list or sale price was verified for this exact vehicle. Original dealership estimate for this GMC Sierra variant.',
  }
  return {
    manufacturer, category, downloadUrl, eraBand, priceTypeLabel: PRICE_TYPE_LABEL.estimate,
    price: est.price, priceBasis: 'estimate', priceEstimate: true,
    priceSourceUrl: est.note.includes('FIA') ? 'https://www.gotothegrid.com/en/blog/formula-4-france-technical-specifications-and-budget' : 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-gbp.en.html',
    priceNote: est.note,
  }
}

/** F1 2026 SP Mod career-only cars: kept resolvable for F1 career mode & saves, but never listed or purchasable in the dealership. */
export const F1_CAREER_ONLY_DEALER_IDS = new Set([
  'f1-audi-r26',
  'f1-cadillac-mac26',
])

/** Duplicate dealership entries retain their original data so existing saves and events still resolve them. */
export const DUPLICATE_DEALER_CARS: Record<string, string> = {
  'rec-kart-rental-kart-outdoor': 'kart-rental',
  'rec-kart-kart-125': 'kart-125',
  'rec-kart-kart-125-shifter': 'kart-shifter',
  'rec-kart-shifter-kart-125': 'kart-shifter',
  'rec-kart-superkart-250cc-international': 'kart-super',
  'rally-205': 'vin-peugeot-205-rally-88',
  'road-abarth-595': 'rally-595',
  'rec-touring-alfa-romeo-155-ti-v6-1993': 'vin-alfa-155',
  'rec-rally-toyota-celica-st185-turbo': 'vin-celica-st185',
}


/**
 * Dealership cards whose named car has no genuine download page now sell a different real car that does.
 * The id is kept so existing saves still resolve. Checked on Assetto World, 1 Jan 2027.
 */
export const DEALER_MODEL_REPLACEMENTS: Record<string, { replacedFrom: string; name: string; era: string; downloadUrl: string; folder: string; drivetrain?: CareerCar['drivetrain']; specs?: CareerCar['specs']; credit?: Partial<NonNullable<CareerCar['credit']>>; modNote?: string }> = {
  // No Assetto World mod of the Polo GTS exists; the Polo GTI 2014 it linked is not sold by any other card.
  'hh-polo-gts': { replacedFrom: 'Volkswagen Polo GTS (TS Cup)', name: 'Volkswagen Polo GTI 2014', era: '2014', downloadUrl: 'https://www.assettoworld.com/car/volkswagen-polo-gti-2014', folder: 'vw_polo_gti_2014' },
  // No Scirocco GTS page; the linked "Volkswagen Scirocco" is a 150 bhp car. Golf GTI MK7.5 (2017, 245 bhp) is close to the card's 238 bhp FWD hot hatch role.
  'hh-s-scirocco-gts': { replacedFrom: 'Volkswagen Scirocco GTS 2016', name: 'Volkswagen Golf GTI MK7.5 (DSG)', era: '2017', downloadUrl: 'https://www.assettoworld.com/car/volkswagen-golf-gti-mk75-dsg', folder: 'vw_golf_gti_mk7.5_dsg', credit: { author: 'TheFerrariGuy', version: '1', year: 2017 }, modNote: 'Mod car (TheFerrariGuy). Folder vw_golf_gti_mk7.5_dsg in content/cars.',
    specs: { bhp: 245, torqueNm: 402, weightKg: 1370, kgPerBhp: 5.59, topSpeedKmh: 250,
      raw: { bhp: '245 bhp', torque: '402 Nm', weight: '1370 kg', topspeed: '250 km/h', pwratio: '5.59 kg/hp' }, source: 'ui_car.json' } },
  // No genuine Lupo GTI page was found, so the card was hidden. The Fox is a small FWD VW hatch of the same era.
  'vw-lupo': { replacedFrom: 'VW Lupo GTI', name: 'Volkswagen Fox L.2010', era: '2010', downloadUrl: 'https://www.assettoworld.com/car/volkswagen-fox-l2010', folder: 'tj_volkswagen_fox_2010' },
  // "Rubicon Trail" linked a plain Wrangler Rubicon mod, and the Rubicon is already sold as its own card.
  'offroad-jeep-wrangler-trail': { replacedFrom: 'Jeep Wrangler Rubicon Trail', name: 'Toyota FJ Cruiser CJR', era: '2007', downloadUrl: 'https://www.assettoworld.com/car/cjr-toyota-fj-cruiser', folder: 'rw_baja_toyota_cruiser', drivetrain: 'AWD' },
}

function applyModelReplacement<T extends CareerCar>(car: T): T {
  const r = DEALER_MODEL_REPLACEMENTS[car.id]
  if (!r) return car
  const sims = car.sims.map((m) => m.sim === 'ac' && m.ownership === 'mod' ? { ...m, ids: [r.folder] } : m)
  return { ...car, name: r.name, era: r.era, sims, modUrl: r.downloadUrl, downloadUrl: r.downloadUrl,
    ...(r.drivetrain ? { drivetrain: r.drivetrain } : {}), ...(r.specs ? { specs: r.specs } : {}),
    ...(car.credit ? { credit: { ...car.credit, folder: r.folder, ...(r.credit ?? {}) } } : {}),
    ...(r.modNote ? { sims: sims.map((m) => m.sim === 'ac' ? { ...m, note: r.modNote } : m) } : {}),
    ...(car.rec ? { rec: { ...car.rec, url: r.downloadUrl } } : {}) } as T
}

export function applyCatalogueFacts<T extends CareerCar>(car: T): T & CatalogueFacts {
  car = applyModelReplacement(car)
  const facts = factsFor(car)
  const rejected = /assettoworld\.com\/car\/ford-sierra-rs500-cosworth-btcc/i.test(car.modUrl ?? '') || /assettoworld\.com\/car\/ford-sierra-rs500-cosworth-btcc/i.test(car.rec?.url ?? '')
  const careerOnlyF1 = F1_CAREER_ONLY_DEALER_IDS.has(car.id) || isF12026SpModFolder(car.acFolderGuess) || car.sims.some((m) => m.sim === 'ac' && m.ids.some((id) => isF12026SpModFolder(id)))
  return { ...car, ...facts, price: facts.price, dealerHidden: DUPLICATE_DEALER_CARS[car.id] || !facts.downloadUrl || careerOnlyF1 ? true : undefined, modUrl: rejected ? facts.downloadUrl : (car.modUrl || (facts.downloadUrl.includes('assettoworld.com') || facts.downloadUrl.includes('overtake.gg') ? facts.downloadUrl : car.modUrl)), rec: car.rec && rejected ? { ...car.rec, url: facts.downloadUrl } : car.rec }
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
