import { describe, expect, it } from 'vitest'
import { emptyCareer, garageLook, migrateCareer, setCosmetic, startCareer } from '../src/shared/career'

describe('garage theme and décor', () => {
  it('maps each theme to its own wall and light, and lists only placed décor', () => {
    let st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    expect(garageLook(st)).toEqual({ theme: null, decor: [] })
    st = { ...st, unlocked: [...st.unlocked, { id: 'th-midnight', at: '' }, { id: 'th-paddock', at: '' }, { id: 'dc-neon', at: '' }, { id: 'dc-tool-wall', at: '' }] }
    st = setCosmetic(st, 'theme', 'th-midnight')
    st = setCosmetic(st, 'decor', 'dc-neon')
    const midnight = garageLook(st)
    expect(midnight.theme?.wall).toBe('#0b1c33')
    expect(midnight.theme?.light).toBe('#22d3ee')
    expect(midnight.decor).toEqual(['dc-neon'])
    st = setCosmetic(st, 'theme', 'th-paddock')
    expect(garageLook(st).theme?.wall).toBe('#3a1018')
    expect(garageLook(st).theme?.wall).not.toBe(midnight.theme?.wall)
    st = setCosmetic(st, 'decor', 'dc-tool-wall')
    expect(garageLook(st).decor).toEqual(['dc-neon', 'dc-tool-wall'])
  })

  it('keeps the selected theme and placed décor after a save reload', () => {
    let st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    st = { ...st, unlocked: [...st.unlocked, { id: 'th-gold', at: '' }, { id: 'dc-trophy-shelf', at: '' }, { id: 'dc-chequer-floor', at: '' }] }
    st = setCosmetic(st, 'theme', 'th-gold')
    st = setCosmetic(st, 'decor', 'dc-trophy-shelf')
    st = setCosmetic(st, 'decor', 'dc-chequer-floor')
    const loaded = migrateCareer(JSON.parse(JSON.stringify(st)))
    expect(loaded.cosmetics.theme).toBe('th-gold')
    expect(garageLook(loaded).theme?.name).toBe('Champion gold')
    expect(garageLook(loaded).decor).toEqual(['dc-trophy-shelf', 'dc-chequer-floor'])
  })
})
