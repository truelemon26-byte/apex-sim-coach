// v1.5.1 renderer side of career save slots (main: src/main/careerSlots.ts).
import { create } from 'zustand'
import type { CareerState, SlotMeta } from '@shared/career'
import { api } from './api'
import { useCareer } from './career'

export interface SlotList { slots: (SlotMeta | null)[]; autosaves: SlotMeta[]; deleted: { file: string; meta: SlotMeta; deletedAt: string }[]; activeKey: string | null; working: SlotMeta | null }
type R<T> = { ok: true; value: T } | { ok: false; error: string }
const call = async <T>(p: Promise<unknown> | undefined): Promise<R<T>> => { try { return ((await p) as R<T>) ?? { ok: false, error: 'Save slots need the desktop app.' } } catch (e) { return { ok: false, error: (e as Error).message } } }
const toast = (text: string, tone: 'ok' | 'err' | 'info' = 'ok') => useCareer.getState().setToast(text, tone)

interface SlotsUI {
  list: SlotList | null
  busy: boolean
  /** the entry screen has been passed this app run */
  entered: boolean
  setEntered: (v: boolean) => void
  refresh: () => Promise<void>
  save: (key: string, name?: string) => Promise<boolean>
  load: (key: string) => Promise<boolean>
  newCareer: (key: string | null) => Promise<boolean>
  rename: (key: string, name: string) => Promise<boolean>
  remove: (key: string) => Promise<boolean>
  restore: (file: string, key: string) => Promise<boolean>
}
export const useSlots = create<SlotsUI>((set, get) => {
  const run = async <T>(p: Promise<unknown> | undefined, ok: (v: T) => string | null): Promise<T | null> => {
    set({ busy: true })
    const r = await call<T>(p)
    set({ busy: false })
    if (!r.ok) { toast(r.error, 'err'); return null }
    const msg = ok(r.value)
    if (msg) toast(msg)
    await get().refresh()
    return r.value
  }
  return {
    list: null, busy: false, entered: false,
    setEntered: (v) => set({ entered: v }),
    refresh: async () => { const r = await call<SlotList>(api.career.slots?.list()); if (r.ok) set({ list: r.value }) },
    save: async (key, name) => !!(await run<SlotMeta>(api.career.slots?.save(key, name), (m) => `Saved to slot ${m.index}: ${m.name}.`)),
    load: async (key) => { const st = await run<CareerState>(api.career.slots?.load(key), () => 'Save loaded.'); if (!st) return false; await useCareer.getState().replace(st); return true },
    newCareer: async (key) => { const st = await run<CareerState>(api.career.slots?.newCareer(key), () => null); if (!st) return false; await useCareer.getState().replace(st); return true },
    rename: async (key, name) => !!(await run<SlotMeta>(api.career.slots?.rename(key, name), (m) => `Renamed to ${m.name}.`)),
    remove: async (key) => !!(await run<string>(api.career.slots?.remove(key), () => 'Save deleted. It is kept in the deleted-saves folder and can be restored here.')),
    restore: async (file, key) => !!(await run<SlotMeta>(api.career.slots?.restore(file, key), (m) => `Restored to slot ${m.index}.`))
  }
})
