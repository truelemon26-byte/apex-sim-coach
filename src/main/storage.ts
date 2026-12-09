import { app } from 'electron'
import { promises as fs, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { Progress, Session, SessionSummary, Settings } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import { summarise } from '../shared/analysis/laps'
import { demoHistory } from '../shared/sim/synth'

const root = () => {
  const dir = process.env.APEX_DATA_DIR || join(app.getPath('userData'), 'apex-data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const s = join(dir, 'sessions')
  if (!existsSync(s)) mkdirSync(s, { recursive: true })
  return dir
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try { return JSON.parse(await fs.readFile(file, 'utf8')) as T } catch { return fallback }
}
async function writeJson(file: string, data: unknown) {
  const tmp = file + '.tmp'
  await fs.writeFile(tmp, JSON.stringify(data))
  await fs.rename(tmp, file)
}

export const store = {
  async settings(): Promise<Settings> {
    const s = await readJson<Partial<Settings>>(join(root(), 'settings.json'), {})
    return { ...DEFAULT_SETTINGS, ...s, llm: { ...DEFAULT_SETTINGS.llm, ...(s.llm ?? {}) }, voice: { ...DEFAULT_SETTINGS.voice, ...(s.voice ?? {}) }, ports: { ...DEFAULT_SETTINGS.ports, ...(s.ports ?? {}) } }
  },
  async saveSettings(s: Settings) { await writeJson(join(root(), 'settings.json'), s) },
  async progress(): Promise<Progress> {
    return readJson<Progress>(join(root(), 'progress.json'), { completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] })
  },
  async saveProgress(p: Progress) { await writeJson(join(root(), 'progress.json'), p) },
  async index(): Promise<SessionSummary[]> {
    return readJson<SessionSummary[]>(join(root(), 'index.json'), [])
  },
  async saveSession(s: Session) {
    await writeJson(join(root(), 'sessions', `${s.id}.json`), s)
    const idx = (await this.index()).filter((x) => x.id !== s.id)
    idx.push(summarise(s))
    idx.sort((a, b) => b.date.localeCompare(a.date))
    await writeJson(join(root(), 'index.json'), idx)
  },
  async session(id: string): Promise<Session | null> {
    return readJson<Session | null>(join(root(), 'sessions', `${id}.json`), null)
  },
  async deleteSession(id: string) {
    await fs.rm(join(root(), 'sessions', `${id}.json`), { force: true })
    await writeJson(join(root(), 'index.json'), (await this.index()).filter((x) => x.id !== id))
  },
  async allSessions(): Promise<Session[]> {
    const idx = await this.index()
    const out: Session[] = []
    for (const s of idx) { const full = await this.session(s.id); if (full) out.push(full) }
    return out
  },
  /** First run: seed six weeks of realistic demo practice so every screen is alive. */
  async ensureSeeded() {
    const flag = join(root(), '.seeded')
    if (existsSync(flag)) return
    const settings = await this.settings()
    const start = new Date(Date.now() - 44 * 86400000)
    await this.saveSettings({ ...settings, programmeStart: start.toISOString() })
    for (const s of demoHistory()) await this.saveSession(s)
    const p = await this.progress()
    p.completedLessons = ['m1w1-lesson', 'm1w2-lesson', 'm1w3-lesson', 'm1w4-lesson', 'm2w1-lesson', 'm2w2-lesson']
    p.goals = [
      { id: 'g1', title: 'Brands Hatch Indy under 49.5 s', kind: 'laptime', target: '49.5', done: false, created: new Date().toISOString(), due: new Date(Date.now() + 21 * 86400000).toISOString() },
      { id: 'g2', title: 'Earn iRacing D licence', kind: 'licence', target: 'D', done: false, created: new Date().toISOString() },
      { id: 'g3', title: '10 clean laps in a row', kind: 'consistency', target: '10', done: true, created: new Date().toISOString() }
    ]
    p.plan = [
      { id: 'p1', day: 0, title: 'Warm-up + exit-focus drill', minutes: 30, drillId: 'm2w2-drill', done: true },
      { id: 'p2', day: 2, title: 'Combination corners (Monza)', minutes: 40, drillId: 'm2w3-drill' },
      { id: 'p3', day: 4, title: 'Data review with coach', minutes: 20 },
      { id: 'p4', day: 5, title: 'Five within 1% milestone', minutes: 45, drillId: 'm2w4-drill' }
    ]
    await this.saveProgress(p)
    await fs.writeFile(flag, new Date().toISOString())
  },
  async removeDemoData() {
    for (const s of await this.index()) if (s.demo) await this.deleteSession(s.id)
  },
  async restoreDemoData() {
    for (const s of demoHistory()) await this.saveSession(s)
  }
}
