import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { AUTOSAVE_KEEP, SLOT_COUNT, autosaveReason, buyCar, buyGarage, careerCarById, emptyCareer, fmtPlayTime, fmtUkTime, isSlotKey, sellCar, slotMeta, startCareer, tx } from '../src/shared/career'
import { SlotStore, atomicWrite } from '../src/main/careerSlots'

const dir = () => mkdtempSync(join(tmpdir(), 'apex-slots-'))
const career = (credits = 0) => { let st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z'); if (credits) st = tx(st, credits, 'prize', 'test'); return st }
const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
let clock = Date.parse('2026-12-11T18:00:00Z')
const now = () => new Date((clock += 60000))

describe('save slots: migration', () => {
  it('backs up the old career.json first, then copies it into slot 1', async () => {
    const d = dir()
    const old = career(1234)
    writeFileSync(join(d, 'career.json'), JSON.stringify(old))
    const s = new SlotStore(d, now)
    const r = await s.migrate('Liam')
    expect(r.migrated).toBe(true)
    expect(existsSync(r.backup!)).toBe(true)
    expect(readFileSync(r.backup!, 'utf8')).toBe(JSON.stringify(old))
    const slot = json(join(d, 'careers', 'slot-1.json'))
    expect(slot.career.credits).toBe(old.credits)
    expect(slot.meta).toMatchObject({ key: 'slot-1', name: 'Career 1', driverName: 'Liam', credits: old.credits })
    expect((await s.index()).activeKey).toBe('slot-1')
    // the working career is untouched, and a second start-up does nothing
    expect(json(join(d, 'career.json')).credits).toBe(old.credits)
    expect((await s.migrate('Liam')).migrated).toBe(false)
  })
  it('no career.json (or a career never started) → nothing put in a slot', async () => {
    const d = dir(); const s = new SlotStore(d, now)
    expect((await s.migrate('Liam')).migrated).toBe(false)
    const d2 = dir(); writeFileSync(join(d2, 'career.json'), JSON.stringify(emptyCareer()))
    const s2 = new SlotStore(d2, now)
    const r = await s2.migrate('Liam')
    expect(r.migrated).toBe(false); expect(existsSync(r.backup!)).toBe(true)
    expect(existsSync(join(d2, 'careers', 'slot-1.json'))).toBe(false)
  })
})

describe('save slots: save, load, rename, delete, restore', () => {
  it('slots are independent; loading one switches the whole working career', async () => {
    const d = dir(); const s = new SlotStore(d, now)
    await s.migrate('Liam')
    const a = career(100), b = career(9000)
    await s.save('slot-1', a, { driverName: 'Liam', name: 'Hot hatch run' })
    await s.save('slot-2', b, { driverName: 'Liam' })
    const list = await s.list(null)
    expect(list.slots).toHaveLength(SLOT_COUNT)
    expect(list.slots[0]!.name).toBe('Hot hatch run'); expect(list.slots[1]!.name).toBe('Career 2')
    expect(list.slots[1]!.credits).toBe(b.credits)
    const loaded = await s.load('slot-2')
    expect(loaded.credits).toBe(b.credits)
    expect(json(join(d, 'career.json')).credits).toBe(b.credits)
    expect((await s.index()).activeKey).toBe('slot-2')
    expect(json(join(d, 'careers', 'slot-1.json')).career.credits).toBe(a.credits)
  })
  it('rename keeps the career; delete moves the file to careers/deleted (recoverable); restore puts it back', async () => {
    const d = dir(); const s = new SlotStore(d, now)
    await s.save('slot-3', career(42), { driverName: 'Liam' })
    expect((await s.rename('slot-3', '  Rally year  ')).name).toBe('Rally year')
    const moved = await s.remove('slot-3')
    expect(existsSync(join(d, 'careers', 'slot-3.json'))).toBe(false)
    expect(existsSync(join(d, 'careers', 'deleted', moved))).toBe(true)
    const list = await s.list(null)
    expect(list.slots[2]).toBeNull(); expect(list.deleted[0].meta.name).toBe('Rally year')
    const back = await s.restore(moved, 'slot-4')
    expect(back).toMatchObject({ key: 'slot-4', index: 4, name: 'Rally year' })
    expect(json(join(d, 'careers', 'slot-4.json')).career.credits).toBe(career(42).credits)
    await expect(s.restore('../x.json', 'slot-1')).rejects.toThrow()
    await expect(s.load('slot-5')).rejects.toThrow(/empty/)
  })
  it('refuses bad keys', async () => {
    const s = new SlotStore(dir(), now)
    await expect(s.save('slot-9', career(), { driverName: 'L' })).rejects.toThrow()
    await expect(s.save('autosave-1', career(), { driverName: 'L' })).rejects.toThrow()
    expect(isSlotKey('slot-1')).toBe(true); expect(isSlotKey('slot-6')).toBe(false); expect(isSlotKey('../career')).toBe(false); expect(isSlotKey('autosave-3')).toBe(true)
  })
})

describe('save slots: autosave rotation', () => {
  it('keeps the newest 3, newest in autosave-1, and leaves manual slots alone', async () => {
    const d = dir(); const s = new SlotStore(d, now)
    await s.save('slot-1', career(1), { driverName: 'Liam' })
    for (let i = 1; i <= 5; i++) await s.autosave(career(i * 10), { driverName: 'Liam', reason: `r${i}` })
    const list = await s.list(null)
    expect(list.autosaves).toHaveLength(AUTOSAVE_KEEP)
    expect(list.autosaves.map((m) => m.reason)).toEqual(['r5', 'r4', 'r3'])
    expect(list.autosaves.map((m) => m.key)).toEqual(['autosave-1', 'autosave-2', 'autosave-3'])
    expect(json(join(d, 'careers', 'autosave-1.json')).career.credits).toBe(career(50).credits)
    expect(list.slots[0]!.credits).toBe(career(1).credits)
    expect((await s.index()).activeKey).toBe('slot-1')
    expect(readdirSync(join(d, 'careers')).some((f) => f.endsWith('.tmp'))).toBe(false)
  })
  it('a career that was never started is not autosaved', async () => {
    const s = new SlotStore(dir(), now)
    expect(await s.autosave(emptyCareer(), { driverName: 'L', reason: 'quit' })).toBeNull()
  })
  it('autosave triggers: race settled, purchase, sale — not every save', () => {
    const a = buyGarage(career(), 'lockup')
    expect(autosaveReason(career(), a)).toBe('purchase')
    const b = buyCar(a, careerCarById('hh-abarth500')!)
    expect(autosaveReason(a, b)).toBe('purchase')
    const c = sellCar(b, b.cars[0].uid, careerCarById('hh-abarth500')!)
    expect(autosaveReason(b, c)).toBe('sale')
    expect(autosaveReason(b, { ...b, avatar: { ...b.avatar, number: 9 } })).toBeNull()
    const settled = { ...b, seasons: [{ rounds: [{ status: 'done' }] }] } as never
    expect(autosaveReason(b, settled)).toBe('race settled')
  })
})

describe('save slots: atomic writes', () => {
  it('writes through a temp file and rename; a failed write leaves the old file and no temp', async () => {
    const d = dir(); const f = join(d, 'x.json')
    await atomicWrite(f, '{"a":1}')
    expect(readFileSync(f, 'utf8')).toBe('{"a":1}')
    const calls: string[] = []
    const failing = { writeFile: async (p: string, t: string) => { calls.push(`write ${p.endsWith('.tmp')}`); writeFileSync(p, t) }, rename: async () => { calls.push('rename'); throw new Error('disk full') }, unlink: async (p: string) => { calls.push('unlink'); (await import('fs')).unlinkSync(p) } }
    await expect(atomicWrite(f, '{"a":2}', failing as never)).rejects.toThrow('disk full')
    expect(calls).toEqual(['write true', 'rename', 'unlink'])
    expect(readFileSync(f, 'utf8')).toBe('{"a":1}')
    expect(readdirSync(d)).toEqual(['x.json'])
  })
})

describe('slot cards', () => {
  it('shows driver, season/region, credits, licence, last played (UK time) and play time', () => {
    const st = buyGarage(career(), 'lockup')
    const m = slotMeta(st, { key: 'slot-2', name: 'Main', driverName: 'Liam', savedAt: '2026-12-11T18:52:00Z', playTimeSec: 3 * 3600 + 5 * 60 })
    expect(m).toMatchObject({ kind: 'manual', index: 2, credits: st.credits, licence: 'Apex Novice Permit', season: null, driverModel: null })
    expect(fmtUkTime('2026-12-11T18:52:00Z')).toMatch(/11 Dec 2026, 18:52 GMT/)
    expect(fmtUkTime('2026-07-01T11:00:00Z')).toMatch(/12:00 BST/)
    expect(fmtPlayTime(3 * 3600 + 5 * 60)).toBe('3h 05m'); expect(fmtPlayTime(600)).toBe('10m')
  })
})
