// Phase 3 · C1 fresh-PC setup wizard. Pure rules: which checks run, how a raw detection becomes a British-English status
// badge (Detected / Not found / Optional) with guidance, and when the wizard opens by itself. The main process
// (src/main/setupCheck.ts) looks at the real folders on this PC; nothing here touches the disk.

export type SetupItemId = 'ac' | 'cm' | 'csp' | 'pure' | 'twoReal' | 'trophies'
export type SetupBadge = 'Detected' | 'Not found' | 'Optional'
export interface SetupItemDef { id: SetupItemId; label: string; optional: boolean; why: string; fix: string; link?: string }
export const SETUP_ITEMS: readonly SetupItemDef[] = [
  { id: 'ac', label: 'Assetto Corsa', optional: false, why: 'Career races, the benchmark and live telemetry all run in Assetto Corsa.', fix: 'Install Assetto Corsa from Steam, then run it once. If it lives in another Steam library, choose its folder below (the one with acs.exe and content\\cars).' },
  { id: 'cm', label: 'Content Manager', optional: false, why: 'Apex launches every career session through Content Manager (in VR when your headset is set up there).', fix: 'Install Content Manager (paid version recommended), point it at your Assetto Corsa folder and start it once so it registers itself.', link: 'https://acstuff.club/app/' },
  { id: 'csp', label: 'Custom Shaders Patch (CSP)', optional: false, why: 'Pure weather, 2REAL traffic and the damage app all need CSP.', fix: 'Install CSP from Content Manager → Settings → Custom Shaders Patch, then restart Content Manager.' },
  { id: 'pure', label: 'Pure (weather FX)', optional: false, why: 'Career weather and time of day follow the in-game calendar through Pure (never live weather).', fix: 'Install Pure into Assetto Corsa (it lands in extension\\weather\\pure); Apex selects it as the WeatherFX style before career launches.' },
  { id: 'twoReal', label: '2REAL traffic & paddock mod', optional: true, why: 'Adds road traffic to street and rally rounds and Free Roam drives.', fix: 'Optional. Install 2REAL Traffic into Assetto Corsa if you want traffic on street rounds; career races run without it.' },
  { id: 'trophies', label: 'Trophy pack (3D models)', optional: true, why: 'The full-detail trophy models for the Trophy Room and podium ceremonies.', fix: 'Optional. Settings → Career → Trophies installs the full-detail models from the Meshy downloads folder. Without them the cabinet shows the bundled models.' }
]
export const setupItem = (id: SetupItemId) => SETUP_ITEMS.find((x) => x.id === id)!

export interface SetupRaw {
  acRoot: string | null
  acRootSource: 'settings' | 'car-scan' | 'steam' | null
  cmExe: string | null
  csp: { present: boolean; build: number | null }
  pure: { installed: boolean }
  twoReal: { installed: boolean; version: string | null }
  trophies: { installed: number; total: number }
  platform: string
}
export interface SetupCheckItem { id: SetupItemId; label: string; badge: SetupBadge; detected: boolean; optional: boolean; detail: string; guidance: string | null; link?: string }
export interface SetupReport { at: string; items: SetupCheckItem[]; requiredMissing: SetupItemId[]; ready: boolean; acRoot: string | null }

/** Turn the raw detection into status badges and guidance. */
export function classifySetup(raw: SetupRaw, at = new Date().toISOString()): SetupReport {
  const det: Record<SetupItemId, { ok: boolean; detail: string }> = {
    ac: { ok: !!raw.acRoot, detail: raw.acRoot ? `${raw.acRoot}${raw.acRootSource === 'settings' ? ' (chosen by you)' : raw.acRootSource === 'steam' ? ' (Steam library)' : ''}` : 'No folder with acs.exe and content\\cars was found.' },
    cm: { ok: !!raw.cmExe, detail: raw.cmExe ?? (raw.platform === 'win32' ? 'Content Manager has not registered its acmanager: link on this PC.' : 'Content Manager is a Windows app; it cannot be checked on this system.') },
    csp: { ok: raw.csp.present, detail: raw.csp.present ? (raw.csp.build ? `CSP build ${raw.csp.build}` : 'CSP is installed.') : raw.acRoot ? 'No extension folder / dwrite.dll in the Assetto Corsa folder.' : 'Needs the Assetto Corsa folder first.' },
    pure: { ok: raw.pure.installed, detail: raw.pure.installed ? 'Pure found in extension\\weather\\pure.' : raw.acRoot ? 'Pure not found in extension\\weather\\pure.' : 'Needs the Assetto Corsa folder first.' },
    twoReal: { ok: raw.twoReal.installed, detail: raw.twoReal.installed ? `2REAL Traffic${raw.twoReal.version ? ` v${raw.twoReal.version}` : ''}` : 'Not installed (optional).' },
    trophies: { ok: raw.trophies.total > 0 && raw.trophies.installed >= raw.trophies.total, detail: raw.trophies.total ? `${raw.trophies.installed} of ${raw.trophies.total} full-detail models installed` : 'No trophy models installed (optional).' }
  }
  const items = SETUP_ITEMS.map((d): SetupCheckItem => {
    const x = det[d.id]
    const badge: SetupBadge = x.ok ? 'Detected' : d.optional ? 'Optional' : 'Not found'
    return { id: d.id, label: d.label, badge, detected: x.ok, optional: d.optional, detail: x.detail, guidance: x.ok ? null : d.fix, ...(d.link ? { link: d.link } : {}) }
  })
  const requiredMissing = items.filter((i) => !i.optional && !i.detected).map((i) => i.id)
  return { at, items, requiredMissing, ready: requiredMissing.length === 0, acRoot: raw.acRoot }
}

export interface SetupState { completedAt?: string; skippedAt?: string; acRoot?: string; lastReport?: { at: string; ready: boolean; missing: SetupItemId[] } }
export function setupState(s: { setup?: Partial<SetupState> } | null | undefined): SetupState {
  const v = s?.setup ?? {}
  return { completedAt: typeof v.completedAt === 'string' ? v.completedAt : undefined, skippedAt: typeof v.skippedAt === 'string' ? v.skippedAt : undefined, acRoot: typeof v.acRoot === 'string' && v.acRoot.trim() ? v.acRoot.trim() : undefined, lastReport: v.lastReport }
}
/** Open by itself on a fresh install: never completed or skipped, and Assetto Corsa or Content Manager is not set up. */
export function wizardShouldAutoOpen(s: SetupState, report: Pick<SetupReport, 'requiredMissing'> | null, o: { onboarded: boolean; screenshot?: boolean }): boolean {
  if (o.screenshot || !o.onboarded) return false
  if (s.completedAt || s.skippedAt) return false
  if (!report) return false
  return report.requiredMissing.includes('ac') || report.requiredMissing.includes('cm')
}
export function markSetupComplete(s: SetupState, report: SetupReport, at = new Date().toISOString()): SetupState {
  return { ...s, completedAt: at, skippedAt: undefined, lastReport: { at: report.at, ready: report.ready, missing: report.requiredMissing } }
}
export const markSetupSkipped = (s: SetupState, at = new Date().toISOString()): SetupState => ({ ...s, skippedAt: at })
/** A typed-in Assetto Corsa folder: trimmed, quotes removed, never a relative path. */
export function cleanAcRootInput(p: string): string | null {
  const t = String(p ?? '').trim().replace(/^"(.*)"$/, '$1').trim()
  if (!t || t.length > 400) return null
  if (!/^([a-zA-Z]:[\\/]|\/|\\\\)/.test(t)) return null
  return t.replace(/[\\/]+$/, '')
}
