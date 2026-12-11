// v1.4.2 "How launching works" — the in-app note (also in the README).
import { Rocket } from 'lucide-react'
import { useEffect, useState } from 'react'
import { acEnv, type AcEnvInfo } from '../../lib/acCareer'

export const HOW_LAUNCHING = [
  'Career mode runs in Assetto Corsa only. Every weekend session, rally stage, hotlap and rival challenge has a “Launch in Assetto Corsa” button.',
  'Apex writes a race.ini with your car and skin, the track and layout, the session type, the AI field (same class only, each driver with their own AI_LEVEL and AI_AGGRESSION), laps or duration, weather, time of day, penalties and your grid slot.',
  'With Content Manager installed (Apex finds it from its registered acmanager: link), the file is handed to Content Manager with its documented acmanager://race/config?configFile=… command, and Content Manager starts the game with your usual launcher settings.',
  'Without Content Manager, Apex backs up Documents\\Assetto Corsa\\cfg\\race.ini, writes its own, starts acs.exe from your AC folder (Steam must be running), and restores your original race.ini when AC closes.',
  'Optional 2REAL traffic (Settings → Career · 2REAL traffic): on street, rally and hill-climb rounds whose track has a traffic route, race and stage launches add civilian traffic sized from the event tier, your AI level and your benchmark headroom. Apex writes only 2REAL’s own mode settings for that one race, backs your copy up and puts it back when AC closes. Practice, qualifying and circuits never get traffic.',
  'Assists are not changed — whatever you have set in AC/CM stays.',
  'When AC closes, Apex reads Documents\\Assetto Corsa\\out\\race_out.json, checks it’s the same car and track, and settles the session from AC’s own laps and finishing order. If there’s no matching file, laps from live telemetry are used instead.',
  'Rally stages: AC has no native stage mode, so a stage is a solo practice session started on the grid (one timed run).',
  'Untested on real hardware: the launch path is built from Content Manager’s published source code and unit-tested against fixture files, but has not yet been run end-to-end on a real AC install.'
]

export function HowLaunching({ compact = false }: { compact?: boolean }) {
  const [env, setEnv] = useState<AcEnvInfo | null>(null)
  const [open, setOpen] = useState(!compact)
  useEffect(() => { acEnv().then(setEnv).catch(() => {}) }, [])
  return (
    <div className="card" style={{ padding: 16 }} data-testid="how-launching">
      <div className="row spread">
        <div className="row" style={{ gap: 8, fontWeight: 800 }}><Rocket size={15} /> How launching works</div>
        <div className="row" style={{ gap: 8 }}>
          {env && <span className={`chip ${env.method === 'cm' ? 'green' : env.method === 'direct' ? 'amber' : ''}`} style={{ fontSize: 10.5 }}>{env.method === 'cm' ? 'Content Manager found' : env.method === 'direct' ? 'Direct AC launch (no Content Manager)' : 'AC not found'}</span>}
          {compact && <button className="btn sm" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'}</button>}
        </div>
      </div>
      {open && <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12.5, lineHeight: 1.55 }}>{HOW_LAUNCHING.map((l) => <li key={l}>{l}</li>)}</ul>}
      {open && env && env.notes.length > 0 && <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>{env.notes.join(' · ')}</div>}
    </div>
  )
}
