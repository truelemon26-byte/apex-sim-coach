import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buyGarage, emptyCareer, startCareer, tx, type CareerState } from '../src/shared/career/engine'
import {
  SHOWROOM_ALLOY_PRICES,
  buyShowroomPart,
  showroomAlloyPrice,
  showroomBuyBlock,
  showroomCarInGarage,
  showroomDecalPrice,
  showroomPartsOf
} from '../src/shared/career/showroomParts'

const root = resolve(__dirname, '..')
const read = (p: string) => readFileSync(resolve(root, p), 'utf8')
const AT = '2027-01-04T10:00:00Z'
const CLIO = 'rec-hothatch-renault-clio-iii-rs-track-spec'

function careerWithClio(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), AT, { hardcore: false }), 'lockup')
  st = tx(st, 20000, 'bonus', 'FIXTURE alloy budget')
  return {
    ...st,
    cars: [{
      uid: 'car-clio',
      carId: CLIO,
      stage: 'street',
      livery: null,
      skins: [],
      activeSkin: 'greyred',
      boughtAt: AT,
      spent: 0,
      events: 0
    }],
    activeCar: 'car-clio',
    links: { [CLIO]: { sim: 'ac', carId: 'ks_renault_clio', name: 'Renault Clio' } }
  }
}

describe('Drive-27 alloy Buy', () => {
  it('wires the career showroom profile to readParts and buyPart', () => {
    const adapter = read('src/renderer/src/components/showroom/careerAdapter.ts')
    expect(adapter).toContain('readParts()')
    expect(adapter).toContain('buyPart(')
    expect(adapter).toContain('buyShowroomPart')
    const viewer = read('src/renderer/src/components/showroom/viewer.js')
    expect(viewer).toContain('owned.reason')
    expect(viewer).toContain('__apexShowroomCarId')
  })

  it('keeps the shared alloy prices identical to the showroom catalogue', () => {
    const viewer = read('src/renderer/src/components/showroom/viewer.js')
    const start = viewer.indexOf('var ALLOY_CATALOG')
    const end = viewer.indexOf('var ALLOY_BRANDS')
    const chunk = viewer.slice(start, end)
    const found = [...chunk.matchAll(/id: "([^"]+)"[\s\S]*?price: (\d+)/g)]
    const paid = found.filter((m) => m[1] !== 'stock')
    expect(paid.length).toBe(Object.keys(SHOWROOM_ALLOY_PRICES).length)
    for (const [, id, price] of paid) expect(showroomAlloyPrice(id)).toBe(Number(price))
    expect(showroomDecalPrice('rw-halfords')).toBeGreaterThan(0)
  })

  it('lets an owned Clio buy Fox, TSW, Volkswagen and an older OZ set', () => {
    let st = careerWithClio()
    const car = { id: CLIO, uid: 'car-clio' }
    expect(showroomBuyBlock(st, car)).toBeNull()
    expect(showroomCarInGarage(st, { id: 'ks_renault_clio', uid: 'ks_renault_clio' })).toBe(true)
    const before = st.credits
    const buys: Array<[string, string]> = [
      ['fox-silver-spoke', 'Showroom alloys: FX004'],
      ['tsw-sebring', 'Showroom alloys: TSW Sebring'],
      ['vw-estoril', 'Showroom alloys: Volkswagen Estoril'],
      ['oz-rally-racing', 'Showroom alloys: OZ Racing Rally Racing']
    ]
    let spent = 0
    for (const [id, label] of buys) {
      const price = showroomAlloyPrice(id)
      st = buyShowroomPart(st, 'alloy', id, car, label, price)
      spent += price
      const entry = st.ledger.at(-1)!
      expect(entry.amount).toBe(-price)
      expect(entry.label).toBe(label)
      expect(entry.kind).toBe('garage')
      expect(entry.ref).toBe('showroom-part:alloy:' + id)
      expect(showroomPartsOf(st).alloys).toContain(id)
    }
    expect(st.credits).toBe(before - spent)
    expect(showroomPartsOf(st).alloys).toEqual(buys.map(([id]) => id))
  })

  it('says exactly why Buy is closed', () => {
    const bare = startCareer(emptyCareer(), AT, { hardcore: false })
    expect(showroomBuyBlock(bare, { id: CLIO })).toBe('Open a career with a garage to buy')
    const st = careerWithClio()
    expect(showroomBuyBlock(st, { id: 'some-other-car', uid: 'not-owned' })).toBe('This car is not in your garage')
    const poor = { ...st, credits: 100 }
    expect(() => buyShowroomPart(poor, 'alloy', 'tsw-sebring', { id: CLIO, uid: 'car-clio' }, 'Showroom alloys: TSW Sebring', 1240)).toThrow(/Not enough credits/)
  })

  it('keeps the Customise and Room headers below the Windows caption buttons', () => {
    const css = read('src/renderer/src/components/showroom/studio.css')
    expect(css).toContain('html[data-caption-overlay="win"] .apx-sb-head{padding-top:calc(15px + var(--caption-safe-top, 40px))}')
    expect(css).toContain('html[data-caption-overlay="win"] .apx-shop .as-heading{padding-top:calc(24px + var(--caption-safe-top, 40px))}')
    const main = read('src/main/index.ts')
    expect(main).toContain('titleBarOverlay: { color: \'#06070b\', symbolColor: \'#cfd3dc\', height: 40 }')
    expect(read('src/renderer/src/lib/captionSafeArea.ts')).toContain('windowControlsOverlay')
  })
})
