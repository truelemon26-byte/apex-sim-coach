import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { countryFlag, parseUiCar, stripHtml } from '../src/shared/cars/uiBio'

describe('ui_car.json bio', () => {
  const merc = parseUiCar(JSON.parse(readFileSync(join(__dirname, 'fixtures/s-class/mercedes_a45amg_awd.ui_car.json'), 'utf8')))
  it('keeps the author\'s fields and drops empty ones', () => {
    expect(merc.name).toMatch(/Mercedes-Benz/)
    expect(merc.brand).toBe('Mercedes-Benz')
    expect(merc.class).toBe('street')
    expect(merc.country).toBe('Germany')
    expect(countryFlag(merc.country)).toBe('🇩🇪')
    expect(merc.parent).toBe('mercedes_a45amg')
    expect(merc.author).toBeUndefined()
    expect(merc.specs.bhp).toBe('360 bhp')
    expect(merc.specs.torque).toBe('461 Nm')
    expect(merc.description).not.toMatch(/<br/)
    expect(merc.torqueCurve.length).toBeGreaterThan(10)
    expect(merc.powerCurve[merc.powerCurve.length - 1].rpm).toBe(7000)
  })
  it('strips HTML without adding words', () => {
    expect(stripHtml('A<br><br>B <b>C</b>')).toBe('A\n\nB C')
    expect(parseUiCar({}).name).toBeUndefined()
    expect(parseUiCar({ author: 'None', specs: { bhp: '' } }).author).toBeUndefined()
    expect(parseUiCar({ specs: { bhp: '' } }).specs.bhp).toBeUndefined()
  })
})
