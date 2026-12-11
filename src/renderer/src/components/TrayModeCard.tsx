// v1.5.2 Settings → Career · Performance: "tray during races". Lives in Settings only (never on a career screen).
import { MonitorDown } from 'lucide-react'
import { reopenEnabled, trayEnabled } from '@shared/trayMode'
import type { Settings } from '@shared/types'
import { Card, CardHead, Toggle } from './ui'

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="spread" style={{ padding: '13px 0', borderBottom: '1px solid var(--line)' }}>
      <div><div style={{ fontWeight: 600, fontSize: 13.5 }}>{label}</div>{hint && <div className="dim" style={{ fontSize: 12, marginTop: 3, maxWidth: 440, lineHeight: 1.45 }}>{hint}</div>}</div>
      <div className="row" style={{ flex: 'none' }}>{children}</div>
    </div>
  )
}

export function TrayModeCard({ settings, set }: { settings: Settings; set: (p: Partial<Settings>) => void }) {
  const on = trayEnabled(settings)
  return (
    <Card hover={false} data-testid="settings-tray-mode">
      <CardHead icon={<MonitorDown size={16} />} title="Career · Performance (tray)" right={<span className={`chip ${on ? 'green' : ''}`}>{on ? 'Tray during races' : 'Window stays open'}</span>} />
      <Row label="Minimise to tray during races" hint="When a race or session launches in Assetto Corsa, Apex Coach closes its window to the system tray, which frees the memory its interface uses, then waits quietly. Lap recording and telemetry keep running the whole time.">
        <Toggle on={on} onChange={(x) => set({ trayDuringRaces: x })} label="Minimise to tray during races" />
      </Row>
      <Row label="Reopen when the race finishes" hint={on ? 'Brings Apex Coach back to the front on your results when the race ends, or on the screen you left if Assetto Corsa closes early. Off: results wait until you choose Show Apex Coach in the tray.' : 'Only applies while “Minimise to tray during races” is on.'}>
        <Toggle on={reopenEnabled(settings)} onChange={(x) => set({ trayReopen: x })} label="Reopen when the race finishes" />
      </Row>
    </Card>
  )
}
