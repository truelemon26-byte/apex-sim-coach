// Shared profile editing widgets (used by onboarding and the profile editor).
import { motion } from 'framer-motion'
import { Camera, Check, Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { Discipline, DriverProfile, InputDevice, SimId } from '@shared/types'
import { Avatar, AVATAR_COLOURS, COUNTRY_CODES, countryName, Flag, initialsOf } from './profile'

export const SIM_OPTIONS: { id: SimId; label: string }[] = [
  { id: 'iracing', label: 'iRacing' }, { id: 'acc', label: 'ACC' }, { id: 'ac', label: 'Assetto Corsa' }, { id: 'lmu', label: 'Le Mans Ultimate' },
  { id: 'rf2', label: 'rFactor 2' }, { id: 'ams2', label: 'Automobilista 2' }, { id: 'f1', label: 'EA F1' }, { id: 'gt7', label: 'Gran Turismo 7' },
  { id: 'forza', label: 'Forza Motorsport' }, { id: 'beamng', label: 'BeamNG' }, { id: 'pcars2', label: 'Project CARS 2' }, { id: 'dirt', label: 'DiRT / EA WRC' }
]
export const DISCIPLINES: { id: Discipline; label: string }[] = [
  { id: 'gt', label: 'GT racing' }, { id: 'formula', label: 'Single-seaters' }, { id: 'prototype', label: 'Prototypes' }, { id: 'endurance', label: 'Endurance' },
  { id: 'touring', label: 'Touring cars' }, { id: 'oval', label: 'Oval' }, { id: 'rally', label: 'Rally' }, { id: 'drift', label: 'Drifting' }
]
export const INPUTS: { id: InputDevice; label: string; sub: string }[] = [
  { id: 'wheel-dd', label: 'Direct-drive wheel', sub: 'Fanatec, Moza, Simucube…' },
  { id: 'wheel-belt', label: 'Belt-drive wheel', sub: 'Thrustmaster T300, TX…' },
  { id: 'wheel-gear', label: 'Gear-drive wheel', sub: 'Logitech G29/G920…' },
  { id: 'pad', label: 'Controller', sub: 'Xbox / PlayStation pad' }
]
export const GOAL_PRESETS = ['Get my iRacing licence up to A', 'Race in a league', 'Drive clean, incident-free races', 'Beat my mates', 'Win an online race', 'Get into esports', 'Do a 24-hour endurance race', 'Understand car setup', 'Be consistent within 0.5 s', 'Get faster at my favourite track']

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button whileTap={{ scale: 0.95 }} onClick={onClick} className={`chip ${on ? 'red' : ''}`} style={{ cursor: 'pointer', padding: '8px 14px', fontSize: 12.5 }} data-narrate={typeof children === 'string' ? children : undefined}>
      {on && <Check size={12} />}{children}
    </motion.button>
  )
}

export function toggleIn<T>(arr: T[], v: T): T[] { return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] }

export function IdentityFields({ p, set }: { p: DriverProfile; set: (p: DriverProfile) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const pickPhoto = (f: File | undefined) => {
    if (!f) return
    const img = new Image()
    const url = URL.createObjectURL(f)
    img.onload = () => {
      // downscale to 256px so the profile stays small
      const c = document.createElement('canvas'); const s = 256
      c.width = s; c.height = s
      const ctx = c.getContext('2d')!
      const m = Math.min(img.width, img.height)
      ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s)
      set({ ...p, avatarImage: c.toDataURL('image/jpeg', 0.85) })
      URL.revokeObjectURL(url)
    }
    img.src = url
  }
  return (
    <div className="row" style={{ gap: 26, alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <Avatar profile={p} size={120} />
        <div className="row" style={{ gap: 6 }}>
          <button className="btn sm" onClick={() => fileRef.current?.click()} data-narrate="Upload a photo"><Camera size={13} /> Photo</button>
          {p.avatarImage && <button className="btn sm ghost" onClick={() => set({ ...p, avatarImage: undefined })} data-narrate="Remove photo"><X size={13} /></button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => pickPhoto(e.target.files?.[0])} />
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <label className="field">Your name
          <input className="input" value={p.name} placeholder="e.g. Liam Gate" autoFocus onChange={(e) => set({ ...p, name: e.target.value, initials: p.initials && p.initials !== initialsOf(p.name) ? p.initials : initialsOf(e.target.value) })} />
        </label>
        <div className="row" style={{ gap: 12 }}>
          <label className="field" style={{ flex: 1 }}>Nickname (optional)
            <input className="input" value={p.nickname ?? ''} placeholder="What the coach calls you" onChange={(e) => set({ ...p, nickname: e.target.value })} />
          </label>
          <label className="field" style={{ width: 110 }}>Initials
            <input className="input mono" value={p.initials} maxLength={3} onChange={(e) => set({ ...p, initials: e.target.value.toUpperCase() })} />
          </label>
        </div>
        <div>
          <div className="stat-label" style={{ marginBottom: 8 }}>Avatar colour</div>
          <div className="row" style={{ gap: 8 }}>
            {AVATAR_COLOURS.map((c) => (
              <motion.button key={c} whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.9 }} onClick={() => set({ ...p, avatarColour: c })}
                style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: p.avatarColour === c ? '2px solid #fff' : '2px solid transparent', boxShadow: p.avatarColour === c ? `0 0 16px ${c}` : 'none', cursor: 'pointer' }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function CountryPicker({ value, onChange, height = 260 }: { value: string; onChange: (c: string) => void; height?: number }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const qq = q.trim().toLowerCase()
    const all = qq ? COUNTRY_CODES.filter((c) => countryName(c).toLowerCase().includes(qq) || c.toLowerCase() === qq) : COUNTRY_CODES
    const top = ['GB', 'IE', 'US', 'DE', 'NL', 'FR', 'IT', 'ES', 'AU']
    return qq ? all : [...top, ...all.filter((c) => !top.includes(c))]
  }, [q])
  return (
    <div>
      <div className="row" style={{ position: 'relative', marginBottom: 10 }}>
        <Search size={15} style={{ position: 'absolute', left: 12, color: 'var(--text-3)' }} />
        <input className="input" style={{ paddingLeft: 36 }} placeholder="Search countries" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div style={{ maxHeight: height, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 6, paddingRight: 4 }}>
        {list.map((c) => (
          <button key={c} onClick={() => onChange(c)} className="row" data-narrate={countryName(c)}
            style={{ gap: 10, padding: '8px 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontSize: 12.5, border: `1px solid ${value === c ? 'var(--accent)' : 'var(--line)'}`, background: value === c ? 'rgba(255,45,85,0.12)' : 'rgba(255,255,255,0.02)', color: 'inherit' }}>
            <Flag code={c} height={13} /> <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{countryName(c)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function RigFields({ p, set }: { p: DriverProfile; set: (p: DriverProfile) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 10 }}>
        {INPUTS.map((i) => (
          <motion.button key={i.id} whileHover={{ y: -2 }} onClick={() => set({ ...p, rig: { ...p.rig, input: i.id } })} data-narrate={i.label}
            style={{ textAlign: 'left', padding: 12, borderRadius: 12, cursor: 'pointer', color: 'inherit', border: `1px solid ${p.rig.input === i.id ? 'var(--accent)' : 'var(--line-hi)'}`, background: p.rig.input === i.id ? 'rgba(255,45,85,0.12)' : 'rgba(255,255,255,0.03)' }}>
            <div style={{ fontWeight: 600, fontSize: 13 }}>{i.label}</div>
            <div className="dim" style={{ fontSize: 11, marginTop: 3 }}>{i.sub}</div>
          </motion.button>
        ))}
      </div>
      <div className="row" style={{ gap: 12 }}>
        <label className="field" style={{ flex: 1 }}>Wheel / base<input className="input" value={p.rig.wheel ?? ''} placeholder="e.g. Fanatec CSL DD 8 Nm" onChange={(e) => set({ ...p, rig: { ...p.rig, wheel: e.target.value } })} /></label>
        <label className="field" style={{ flex: 1 }}>Pedals<input className="input" value={p.rig.pedals ?? ''} placeholder="e.g. CSL Pedals + load cell" onChange={(e) => set({ ...p, rig: { ...p.rig, pedals: e.target.value } })} /></label>
      </div>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
        <span className="stat-label">Screen</span>
        {(['single', 'ultrawide', 'triple', 'vr', 'tv'] as const).map((s) => <Chip key={s} on={p.rig.screens === s} onClick={() => set({ ...p, rig: { ...p.rig, screens: s } })}>{s === 'vr' ? 'VR' : s === 'tv' ? 'TV' : s[0].toUpperCase() + s.slice(1)}</Chip>)}
        <span style={{ width: 16 }} />
        <Chip on={p.rig.loadCell} onClick={() => set({ ...p, rig: { ...p.rig, loadCell: !p.rig.loadCell } })}>Load-cell brake</Chip>
      </div>
    </div>
  )
}
