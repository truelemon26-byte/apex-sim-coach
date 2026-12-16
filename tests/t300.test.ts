import { describe, expect, it } from 'vitest'
import { isT300 } from '../src/shared/t300'

describe('T300 detection', () => {
  it('matches the T300 product ids and name', () => {
    expect(isT300('Thrustmaster T300RS Racing wheel', 0x044f, 0xb66e)).toBe(true)
    expect(isT300('Something else', 0x044f, 0xb66e)).toBe(true)
    expect(isT300('Thrustmaster T300', undefined, undefined)).toBe(true)
    expect(isT300('Logitech G29', 0x046d, 0xc24f)).toBe(false)
  })
})
