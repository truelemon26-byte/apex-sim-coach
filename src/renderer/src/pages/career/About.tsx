// v1.4.2 Career → About & credits: how launching works, where every picture comes from, and the
// photo credits (source, author, licence) for every bundled Commons photo.
import { Box, Camera, CarFront, FlaskConical, Music, PackagePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SOUNDTRACK, SOUNDTRACK_ARTIST, SOUNDTRACK_CREDIT } from '@shared/soundtrack'
import { api } from '../../lib/api'
import { ACHIEVEMENT_TROPHY_MODELS, AWARD_MODELS, COLLECTIBLES, FREE_ROAM_REGISTRY, HELMET_LIVERIES, HRL_ADDON, HRL_SUPPORT_MOD, RACEWEAR, S_CLASS_CARS, TROPHY_PERSONAL_USE, TWO_REAL, TWO_REAL_CREDITS, UNLOCKS } from '@shared/career'
import { EXTRACTOR_CREDITS, TRACK_PACK_CREDITS } from '@shared/tracklib/trackCredits'
import { Card, CardHead } from '../../components/ui'
import { HowLaunching } from '../../components/career/launch'
import { PHOTO_CREDITS, photoUrl } from '../../components/career/photos'

export function About() {
  const counts = PHOTO_CREDITS.reduce<Record<string, number>>((a, c) => { const k = c.licence.replace(/ \d\.\d$/, ''); a[k] = (a[k] ?? 0) + 1; return a }, {})
  return (
    <div>
      <DemoBadge />
      <HowLaunching />
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Camera size={16} />} title="Pictures in career mode" />
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }}>
          <li>Cars and tracks: only your own Assetto Corsa / Content Manager content — a skin’s <span className="mono">preview.jpg</span> or <span className="mono">livery.png</span>, the car’s <span className="mono">ui/preview</span> when a skin has neither, and <span className="mono">content/tracks/&lt;track&gt;/ui[/&lt;layout&gt;]/preview.png</span> plus <span className="mono">outline.png</span>. Manufacturer badges are never used. Nothing installed → a plain text tile.</li>
          <li>Achievement trophies and awards (Trophy Room): 3D replicas of real motorsport trophies made by Liam Gate in Meshy, listed in their own card below with the reference photo of each real trophy. Race-result trophies, race suits, gloves, boots and the pit garage: real photos from Wikimedia Commons under free licences (public domain, CC0, CC BY, CC BY-SA), each licence checked on its file page. Listed below.</li>
          <li>Helmet liveries (Helmets tab): six original Apex designs, rendered in Blender on a GT3 helmet 3D model. They are renders of a model, not photographs, and are cosmetic only (not installed into Assetto Corsa).</li>
          <li data-testid="credit-meshy">3D driver models (Driver &amp; kit): “Racing Driver In White Suit” (the default driver) and “Blue Renault Racer” (unlocked by a Legends challenge), and the Iridium Charger helmet, were made by Liam Gate in Meshy (Mixamo rig and animations via Meshy). The Blue Renault Racer suit and the Iridium Charger paint carry real sponsor marks; they are for Liam’s personal use. Converted for the app with Blender and glTF-Transform (meshopt, webp). The race-attire baseline (four more Meshy helmets, four overalls and a pair of gloves) is listed in its own card below.</li>
          <li>Your driver: an optional photo you choose from your computer; otherwise your name and initials.</li>
          <li>No drawings, clipart or illustrated people, cars, tracks or trophies. Apex's own design only — no series, manufacturer or game logos.</li>
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="audio-credits">
        <CardHead icon={<Music size={16} />} title="Music, voice and sound effects" right={<span className="dim" style={{ fontSize: 11 }}>Personal use</span>} />
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          <li data-testid="credit-music"><b>Music: {SOUNDTRACK_ARTIST}</b> — supplied by Liam Gate: {SOUNDTRACK.map((t) => `“${t.title}” (${t.album}, ${t.genre})`).join('; ')}. Animated artwork by {SOUNDTRACK_ARTIST}, cut down to small silent loops for the Now playing widget.</li>
          <li>Narration: recorded once with ElevenLabs text-to-speech (voice “George”, British English) under Liam Gate’s ElevenLabs subscription, for personal use.</li>
          <li>Sound effects: win, podium and purchase supplied by Liam Gate; other cues are Apex’s own synthesised sounds.</li>
        </ul>
        <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>{SOUNDTRACK_CREDIT}.</div>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="two-real-credits-about">
        <CardHead icon={<Box size={16} />} title={`${TWO_REAL.name} · credit and licence`} right={<span className="dim" style={{ fontSize: 11 }}>Used for career traffic · not bundled</span>} />
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>{TWO_REAL_CREDITS.map((c) => <li key={c}>{c}</li>)}</ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="free-roam-credits-about">
        <CardHead icon={<Box size={16} />} title="Free Roam maps · credit and licence" right={<span className="dim" style={{ fontSize: 11 }}>Used from your own AC install · not bundled</span>} />
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          {Object.entries(FREE_ROAM_REGISTRY).map(([folder, r]) => <li key={folder}><b>{r.title}</b> (<span className="mono">{folder}</span>): {r.credit}{r.site ? ` (${r.site})` : ''}. {r.licence}</li>)}
          <li>{HRL_ADDON.name} ({HRL_ADDON.id}, {HRL_ADDON.author}): an optional companion app for Horizon Life maps that carry an <span className="mono">extension\hrl_lods.lua</span>. Apex only detects it and never edits, copies or redistributes it. It does an online Patreon activation check of its own.</li>
          <li>Every other open map is credited from the author named in its own ui_track.json. Trademarks and sponsor marks on third-party content are for personal use only.</li>
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="attire-credits">
        <CardHead icon={<Box size={16} />} title="Race-attire baseline · 3D models" right={<span className="dim" style={{ fontSize: 11 }}>Made by Liam Gate in Meshy · personal use</span>} />
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 8 }}>Image-to-3D models Liam made in Meshy, decimated and converted with Blender and glTF-Transform. Unrigged overalls and gloves were fitted to the shared Mixamo skeleton and skinned in Blender. Real team, sponsor and maker marks in the paint (Red Bull, Petronas, Ferrari, SODI, Arai, Monster Energy, Binance and others) stay their owners’ property: personal use only, no affiliation or endorsement.</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          {HELMET_LIVERIES.filter((h) => h.credit).map((h) => <li key={h.id} data-testid={`attire-credit-${h.id}`}><b>{h.name}</b> (helmet) — {h.credit}</li>)}
          {RACEWEAR.filter((w) => w.credit).map((w) => <li key={w.id} data-testid={`attire-credit-${w.id}`}><b>{w.name}</b> ({w.slot}) — {w.credit}</li>)}
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="trophy-credits">
        <CardHead icon={<Box size={16} />} title="Trophy Room · 3D models" right={<span className="dim" style={{ fontSize: 11 }}>Made by Liam Gate in Meshy · personal use</span>} />
        <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }}>{TROPHY_PERSONAL_USE} Converted for the app with Blender and glTF-Transform (meshopt, webp). Reference photos are from Wikimedia Commons; author and licence as listed.</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          {ACHIEVEMENT_TROPHY_MODELS.map((m) => <li key={m.id} data-testid={`trophy-credit-${m.id}`}><b>{UNLOCKS.find((u) => u.id === m.id)?.name ?? m.id}</b> — replica of {m.replicaOf}. {m.meshy ? <>Meshy model “{m.meshy}”.</> : <>No Meshy model yet; shown with the replica reference image.</>} Reference photo: {m.refAuthor}, {m.refLicence} (<span className="mono">{m.refPage}</span>).</li>)}
          {Object.values(AWARD_MODELS).map((m) => <li key={m.key} data-testid={`trophy-credit-${m.key}`}><b>{m.name}</b> (award) — {m.credit}</li>)}
          {COLLECTIBLES.map((c) => <li key={c.id} data-testid={`trophy-credit-${c.id}`}><b>{c.name}</b> (collectible) — {c.credit}</li>)}
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="sclass-credits">
        <CardHead icon={<CarFront size={16} />} title="S-class hot hatches · mod cars" right={<span className="dim" style={{ fontSize: 11 }}>Personal use only</span>} />
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 8 }}>Mod cars Liam installed in Assetto Corsa. Apex doesn’t ship them; their figures come from each car’s own ui_car.json. Volkswagen, Mercedes-Benz and Toyota are trademarks of their owners and appear for personal use only, with no affiliation or endorsement.</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          {S_CLASS_CARS.map((c) => <li key={c.id} data-testid={`sclass-credit-${c.id}`}><b>{c.name}</b> (<span className="mono">{c.credit!.folder}</span>) — by {c.credit!.author}{c.credit!.version ? `, v${c.credit!.version}` : ''}{c.credit!.authorNote ? <span className="dim"> · {c.credit!.authorNote}</span> : null}</li>)}
          <li data-testid="sclass-credit-hrl"><b>{HRL_SUPPORT_MOD.name}</b> v{HRL_SUPPORT_MOD.version} — by {HRL_SUPPORT_MOD.author} ({HRL_SUPPORT_MOD.description}). <span className="dim">{HRL_SUPPORT_MOD.note}</span></li>
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="photo-credits">
        <CardHead icon={<Camera size={16} />} title={`Photo credits · ${PHOTO_CREDITS.length} photos`} right={<span className="dim" style={{ fontSize: 11 }}>{Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}</span>} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 8 }}>
          {PHOTO_CREDITS.map((c) => (
            <div key={c.id} className="row" style={{ gap: 10, padding: 8, borderRadius: 10, background: 'rgba(255,255,255,0.02)', alignItems: 'flex-start' }}>
              <img src={photoUrl(c)} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, flex: 'none' }} />
              <div style={{ fontSize: 11.5, minWidth: 0 }}>
                <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</div>
                <div className="dim">{c.category} · used for {c.use}</div>
                <div>By {c.author} · <a href={c.licenceUrl} target="_blank" rel="noreferrer">{c.licence}</a></div>
                <a href={c.source} target="_blank" rel="noreferrer" style={{ fontSize: 10.5 }}>Wikimedia Commons file page ↗</a>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="track-pack-credits">
        <CardHead icon={<PackagePlus size={16} />} title="Track packs & archive readers" />
        <div className="dim" style={{ fontSize: 12, marginBottom: 8 }}>Apex doesn’t ship these tracks: the track-pack installer puts the packs you downloaded into Assetto Corsa. Their authors, as credited in each pack:</div>
        <div style={{ display: 'grid', gap: 6 }}>
          {TRACK_PACK_CREDITS.map((c) => (
            <div key={c.tracks} style={{ fontSize: 11.5, padding: '6px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.02)' }}>
              <b>{c.tracks}</b> — {c.author}{c.licence ? ` · ${c.licence}` : ''}{c.notes && <div className="dim" style={{ marginTop: 2 }}>{c.notes}</div>}
            </div>
          ))}
        </div>
        <div className="dim" style={{ fontSize: 12, margin: '12px 0 6px' }}>Archive readers:</div>
        <div style={{ display: 'grid', gap: 6 }}>
          {EXTRACTOR_CREDITS.map((c) => (
            <div key={c.name} style={{ fontSize: 11.5, padding: '6px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.02)' }}>
              <b>{c.name}</b> — {c.use}. <a href={c.url} target="_blank" rel="noreferrer">{c.licence}</a>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

/** 1.5.0-demo: a small "Demo build" badge with the installed version. */
function DemoBadge() {
  const [version, setVersion] = useState<string | null>(null)
  useEffect(() => { let live = true; api.app?.info?.().then((i: { version?: string }) => { if (live) setVersion(i?.version ?? null) }).catch(() => {}); return () => { live = false } }, [])
  return (
    <div data-testid="demo-badge" className="row" style={{ gap: 10, marginBottom: 14, padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(255,176,32,0.5)', background: 'linear-gradient(100deg, rgba(255,176,32,0.14), rgba(255,176,32,0.03))', width: 'fit-content' }}>
      <FlaskConical size={15} color="#ffb020" />
      <span style={{ fontWeight: 900, fontStyle: 'italic', letterSpacing: '0.12em', textTransform: 'uppercase', fontSize: 12.5, color: '#ffb020' }}>Demo build</span>
      <span className="mono dim" style={{ fontSize: 11.5 }}>v{version ?? '1.5.0-demo'}</span>
      <span className="dim" style={{ fontSize: 11.5 }}>· a preview of 1.5: features may still change</span>
    </div>
  )
}
