// v1.4.7: one helmet system (the six 3D livery helmets), photo helmets retired with refunds, attributes rounded for display.
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { RACEWEAR, UNLOCKS, attrValue, emptyCareer, migrateCareer, startCareer, tx, verifyLedger, wearById, type CareerState } from '../src/shared/career'

const started = () => startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
/** a v1.4.6-era save: bought photo helmets, one equipped, plus a paid livery */
const oldSave = (bought: string[], equipped = 'h-basic') => {
  const st = JSON.parse(JSON.stringify(started())) as Record<string, unknown> & CareerState
  st.wardrobe = [...st.wardrobe, ...bought]
  ;(st.avatar as unknown as Record<string, unknown>).helmet = equipped
  return st
}

describe('photo helmets are retired', () => {
  it('no helmet in the racewear catalogue or the unlock list', () => {
    expect(RACEWEAR.filter((w) => (w.slot as string) === 'helmet')).toEqual([])
    expect(RACEWEAR.some((w) => /^h-/.test(w.id))).toBe(false)
    expect(wearById('h-stripe')).toBeUndefined()
    expect(UNLOCKS.some((u) => (u.kind as string) === 'helmet' || /^h-/.test(u.grants ?? ''))).toBe(false)
    expect(emptyCareer().wardrobe.some((id) => id.startsWith('h-'))).toBe(false)
    expect((emptyCareer().avatar as unknown as Record<string, unknown>).helmet).toBeUndefined()
  })
  it('the bundled helmet photos and their credits are gone', () => {
    const dir = join(__dirname, '..', 'src', 'renderer', 'src', 'assets', 'career-photos')
    expect(readdirSync(dir).filter((f) => /^helmet-/.test(f))).toEqual([])
    const credits = JSON.parse(readFileSync(join(dir, 'credits.json'), 'utf8')) as { category: string; file: string }[]
    expect(credits.some((c) => c.category === 'helmet' || /helmet/i.test(c.file))).toBe(false)
  })
  it('source: no code path still renders a photo helmet (helmet slot in KitPhoto, DriverCard, unlock visuals)', () => {
    const R = join(__dirname, '..', 'src', 'renderer', 'src')
    const photos = readFileSync(join(R, 'components', 'career', 'photos.tsx'), 'utf8')
    expect(photos).not.toMatch(/'helmet'/)
    expect(photos).toMatch(/const SLOTS: WearSlot\[\] = \['suit', 'gloves', 'boots'\]/)
    const driver = readFileSync(join(R, 'pages', 'career', 'Driver.tsx'), 'utf8')
    expect(driver).not.toMatch(/photo helmets/i)
    expect(existsSync(join(R, 'assets', 'career-photos', 'helmet-1.jpg'))).toBe(false)
  })
})

describe('save migration refunds purchased photo helmets', () => {
  it('refunds the price of each bought photo helmet through the ledger, once', () => {
    const old = oldSave(['h-stripe', 'h-flame'], 'h-flame')
    const before = old.credits
    const st = migrateCareer(old)
    expect(st.credits).toBe(before + 1200 + 2600)
    const refunds = st.ledger.filter((e) => e.kind === 'refund')
    expect(refunds.map((e) => [e.amount, e.ref])).toEqual([[1200, 'helmet-refund:h-stripe'], [2600, 'helmet-refund:h-flame']])
    expect(refunds[0]!.label).toMatch(/Photo helmet retired, refund/)
    expect(verifyLedger(st).ok).toBe(true)
    expect(st.wardrobe.filter((id) => id.startsWith('h-'))).toEqual([])
    expect((st.avatar as unknown as Record<string, unknown>).helmet).toBeUndefined()
    expect(st.news[0]!.text).toMatch(/Refunded .*3,800/)
    // equipped photo helmet falls back to the livery (Rookie by default)
    expect(st.helmets.equipped).toBe('hl-apex')
    // idempotent: migrating again changes nothing
    const again = migrateCareer(JSON.parse(JSON.stringify(st)))
    expect(again.credits).toBe(st.credits); expect(again.ledger.length).toBe(st.ledger.length)
  })
  it('free and earned photo helmets are dropped without a refund; an equipped livery stays equipped', () => {
    const old = oldSave(['h-first-win', 'h-champion', 'h-rally'])
    ;(old as unknown as { helmets: unknown }).helmets = { owned: ['hl-rookie', 'hl-club'], equipped: 'hl-club' }
    const st = migrateCareer(old)
    expect(st.credits).toBe(old.credits)
    expect(st.ledger.some((e) => e.kind === 'refund')).toBe(false)
    expect(st.wardrobe.some((id) => id.startsWith('h-'))).toBe(false)
    expect(st.helmets).toEqual({ owned: ['hl-apex', 'hl-rookie', 'hl-club'], equipped: 'hl-club' })
  })
  it('v1.5.8: paid racewear without a 3D model is refunded and replaced by the 3D starter kit; no photo-helmet refund', () => {
    const old = oldSave(['s-red', 'g-red', 'b-red'])
    const st = migrateCareer(old)
    expect(st.credits).toBe(old.credits + 1500 + 450 + 600)
    expect(st.ledger.filter((e) => e.ref?.startsWith('helmet-refund:'))).toHaveLength(0)
    expect(st.wardrobe).not.toEqual(expect.arrayContaining(['s-red']))
    expect(st.wardrobe).toEqual(expect.arrayContaining(['s-white-suit']))
    expect(st.avatar.gloves).toBe(''); expect(st.avatar.boots).toBe('')
    expect(tx(st, 1, 'bonus', 'x').credits).toBe(st.credits + 1)
  })
})

describe('attribute display values', () => {
  it('rounds raw telemetry floats to whole numbers within 0–100', () => {
    expect(attrValue(22.97380760909486)).toBe(23)
    expect(attrValue(69.72322755097511)).toBe(70)
    expect(attrValue(71.86851577393428, 2)).toBe(74)
    expect(attrValue(99.6, 5)).toBe(100)
    expect(attrValue(-3)).toBe(0)
    expect(attrValue(null)).toBeNull(); expect(attrValue(undefined, 3)).toBeNull(); expect(attrValue(NaN)).toBeNull()
    for (const v of [22.97380760909486, 69.72322755097511, 71.86851577393428, 0.4, 50.5]) expect(Number.isInteger(attrValue(v, 0.4)!)).toBe(true)
  })
})
