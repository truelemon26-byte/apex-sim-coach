import { useEffect, useState } from 'react'
import { botMateGuidance, botMateLaunchMessage, parseBotMateHotkeys, type BotMateStatus } from '@shared/career'
import { Card, CardHead } from '../ui'
import { api } from '../../lib/api'

/** Endurance briefing: BotMate status and how to hand the car to the AI teammate and take it back. */
export function BotMatePanel() {
  const [st, setSt] = useState<BotMateStatus | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const load = () => { api.ac.botmateStatus().then(setSt).catch(() => setSt(null)) }
  useEffect(load, [])
  const lines = botMateGuidance(st?.hotkeys ?? parseBotMateHotkeys(null))
  return (
    <Card hover={false} style={{ padding: 18 }} data-testid="botmate-panel">
      <CardHead title="Endurance: AI teammate (BotMate)" />
      <div className="dim" style={{ fontSize: 12, marginBottom: 8 }} data-testid="botmate-status">{st ? botMateLaunchMessage(st) : 'Checking BotMate…'}</div>
      {st && !st.installed && (
        <button className="btn sm" data-testid="botmate-install" onClick={async () => { const r = await api.ac.botmateInstall(); setMsg(r.message); load() }}>Install BotMate from my download…</button>
      )}
      {msg && <div style={{ fontSize: 12, marginTop: 6 }}>{msg}</div>}
      <ol style={{ fontSize: 12, lineHeight: 1.5, paddingLeft: 18, marginTop: 8 }}>
        {lines.map((l, i) => <li key={i} style={l.startsWith('Physics access:') ? { fontWeight: 700 } : undefined}>{l}</li>)}
      </ol>
    </Card>
  )
}
