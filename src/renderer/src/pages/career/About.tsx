// v1.4.2 Career → About & credits: how launching works, where every picture comes from, and the
// photo credits (source, author, licence) for every bundled Commons photo.
import { Box, Camera, CarFront, Music, PackagePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SOUNDTRACK, SOUNDTRACK_ARTIST, SOUNDTRACK_CREDIT } from '@shared/soundtrack'
import { api } from '../../lib/api'
import { ACHIEVEMENT_TROPHY_MODELS, AWARD_MODELS, PODIUM_MODELS, PODIUM_PLACES, COLLECTIBLES, COLLECTIBLES_PERSONAL_USE, RARITY_LABEL, FREE_ROAM_REGISTRY, HELMET_LIVERIES, HRL_ADDON, HRL_SUPPORT_MOD, RACEWEAR, S_CLASS_CARS, TROPHY_PERSONAL_USE, TWO_REAL, TWO_REAL_CREDITS, UNLOCKS } from '@shared/career'
import { EXTRACTOR_CREDITS, TRACK_PACK_CREDITS } from '@shared/tracklib/trackCredits'
import { APP_TITLE, APP_VERSION } from '@shared/appVersion'
import { Card, CardHead } from '../../components/ui'
import { HowLaunching } from '../../components/career/launch'
import { PHOTO_CREDITS, photoUrl } from '../../components/career/photos'

export function About() {
  const counts = PHOTO_CREDITS.reduce<Record<string, number>>((a, c) => { const k = c.licence.replace(/ \d\.\d$/, ''); a[k] = (a[k] ?? 0) + 1; return a }, {})
  return (
    <div>
      <VersionLabel />
      <HowLaunching />
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Camera size={16} />} title="Pictures in career mode" />
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }}>
          <li>Cars and tracks: only your own Assetto Corsa / Content Manager content — a skin’s <span className="mono">preview.jpg</span> or <span className="mono">livery.png</span>, the car’s <span className="mono">ui/preview</span> when a skin has neither, and <span className="mono">content/tracks/&lt;track&gt;/ui[/&lt;layout&gt;]/preview.png</span> plus <span className="mono">outline.png</span>. Manufacturer badges are never used. Nothing installed → a plain text tile.</li>
          <li>Achievement trophies and awards (Trophy Room): 3D replicas of real motorsport trophies made by Liam Gate in Meshy, listed in their own card below with the reference photo of each real trophy. Race-result trophies, race suits, gloves, boots and the pit garage: real photos from Wikimedia Commons under free licences (public domain, CC0, CC BY, CC BY-SA), each licence checked on its file page. Listed below.</li>
          <li>Helmet liveries (Helmets tab): six original Apex designs, rendered in Blender on a GT3 helmet 3D model. They are renders of a model, not photographs, and are cosmetic only (not installed into Assetto Corsa).</li>
          <li data-testid="credit-meshy">The only 3D driver (Driver &amp; kit) is Liam’s finger-rigged Apex driver, made by Liam Gate in Meshy (Mixamo rig, 60 fps animations) and fitted in Blender. The Iridium Charger helmet was also made by Liam Gate in Meshy. Older bodies (Racing Driver In White Suit, Blue Renault Racer) are not in the app. The race-attire baseline is listed in its own card below.</li>
          <li>Your driver: an optional photo you choose from your computer; otherwise your name and initials.</li>
          <li>No drawings, clipart or illustrated people, cars, tracks or trophies. Apex's own design only — no series, manufacturer or game logos.</li>
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="audio-credits">
        <CardHead icon={<Music size={16} />} title="Music, voice and sound effects" right={<span className="dim" style={{ fontSize: 11 }}>Bundled audio</span>} />
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          <li data-testid="credit-music"><b>Music: {SOUNDTRACK_ARTIST}</b> — supplied by Liam Gate: {SOUNDTRACK.filter((t) => t.art === 'webm').map((t) => `“${t.title}” (${t.album}, ${t.genre})`).join('; ')}. Artwork for those is a short silent loop. Twenty-three more tracks, also supplied by Liam, use the artist and album printed on each cover: {SOUNDTRACK.filter((t) => t.art === 'cover').map((t) => `“${t.title}” — ${t.artist}, ${t.album}`).join('; ')}. Those covers are still pictures.</li>
          <li>Narration: pre-recorded with ElevenLabs text-to-speech (voice “George”, British English) for Apex Sim Coach.</li>
          <li>Sound effects: all 22 career and interface effects, plus the licence ceremony sounds (reveal, fireworks, celebration), supplied by Liam Gate and made with ElevenLabs. A few older synthesised cues remain only for moments without an effect slot.</li>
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
          <li>Every other open map is credited from the author named in its own ui_track.json. Trademarks and sponsor marks on third-party content belong to their owners.</li>
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="attire-credits">
        <CardHead icon={<Box size={16} />} title="Race-attire baseline · 3D models" right={<span className="dim" style={{ fontSize: 11 }}>Created in Meshy · bundled</span>} />
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 8 }}>Image-to-3D models Liam made in Meshy, decimated and converted with Blender and glTF-Transform. Unrigged overalls and gloves were fitted to the shared Mixamo skeleton and skinned in Blender. Real team, sponsor and maker marks in the paint (Red Bull, Petronas, Ferrari, SODI, Arai, Monster Energy, Binance and others) stay their owners’ property, with no affiliation or endorsement.</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          {HELMET_LIVERIES.filter((h) => h.credit).map((h) => <li key={h.id} data-testid={`attire-credit-${h.id}`}><b>{h.name}</b> (helmet) — {h.credit}</li>)}
          {RACEWEAR.filter((w) => w.credit).map((w) => <li key={w.id} data-testid={`attire-credit-${w.id}`}><b>{w.name}</b> ({w.slot}) — {w.credit}</li>)}
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="trophy-credits">
        <CardHead icon={<Box size={16} />} title="Trophy Room · 3D models" right={<span className="dim" style={{ fontSize: 11 }}>Created in Meshy · bundled</span>} />
        <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }}>{TROPHY_PERSONAL_USE} Converted for the app with Blender and glTF-Transform (meshopt, webp). Reference photos are from Wikimedia Commons; author and licence as listed.</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          {ACHIEVEMENT_TROPHY_MODELS.map((m) => <li key={m.id} data-testid={`trophy-credit-${m.id}`}><b>{UNLOCKS.find((u) => u.id === m.id)?.name ?? m.id}</b> — {m.replicaOf ? <>replica of {m.replicaOf}. {m.meshy ? <>Meshy model “{m.meshy}”.</> : <>No Meshy model yet; shown with the replica reference image.</>} Reference photo: {m.refAuthor}, {m.refLicence} (<span className="mono">{m.refPage}</span>).</> : <>Liam’s own design, Meshy model “{m.meshy}” (full detail, bundled with the app).</>}</li>)}
          {PODIUM_PLACES.map((p) => <li key={PODIUM_MODELS[p].key} data-testid={`trophy-credit-${PODIUM_MODELS[p].key}`}><b>{PODIUM_MODELS[p].name}</b> (podium) — {PODIUM_MODELS[p].credit}</li>)}
          {Object.values(AWARD_MODELS).map((m) => <li key={m.key} data-testid={`trophy-credit-${m.key}`}><b>{m.name}</b> (award) — {m.credit}</li>)}
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="collectible-credits">
        <CardHead icon={<Box size={16} />} title="Collectibles Room · 3D figures" right={<span className="dim" style={{ fontSize: 11 }}>Created in Meshy · bundled</span>} />
        <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }}>{COLLECTIBLES_PERSONAL_USE} Converted at full detail with Blender and glTF-Transform (every triangle kept, lossless meshopt, 2048² maps); bundled with the app.</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
          {COLLECTIBLES.map((c) => <li key={c.id} data-testid={`trophy-credit-${c.id}`}><b>{c.name}</b> ({RARITY_LABEL[c.rarity]} collectible) — {c.credit} Meshy model “{c.meshy}”. Unlock: {c.rule}</li>)}
        </ul>
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="sclass-credits">
        <CardHead icon={<CarFront size={16} />} title="S-class hot hatches · mod cars" right={<span className="dim" style={{ fontSize: 11 }}>User-installed mods</span>} />
        <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 8 }}>Mod cars installed in Assetto Corsa. Apex doesn’t ship them; their figures come from each car’s own ui_car.json. Volkswagen, Mercedes-Benz and Toyota are trademarks of their owners, with no affiliation or endorsement.</div>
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

/** Installed version + non-blocking GitHub Releases update check. Never auto-installs; lets the user choose to open the release page. */
function VersionLabel() {
  const [version, setVersion] = useState(APP_VERSION)
  const [checking, setChecking] = useState(false)
  const [upd, setUpd] = useState<import('@shared/updates').UpdateCheckResult | null>(null)
  const runCheck = () => {
    if (!api.updates?.check) return
    setChecking(true)
    api.updates.check().then((r) => setUpd(r)).catch(() => setUpd({ status: 'error', currentVersion: version, error: 'Could not check for updates.' })).finally(() => setChecking(false))
  }
  useEffect(() => {
    let live = true
    api.app?.info?.().then((i: { version?: string }) => { if (live && i?.version) setVersion(i.version) }).catch(() => {})
    if (api.updates?.check) {
      api.updates.check().then((r) => { if (live) setUpd(r) }).catch(() => {})
    }
    return () => { live = false }
  }, [])
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <div data-testid="app-version" className="mono dim" style={{ fontSize: 12 }}>{APP_TITLE}</div>
        <button type="button" className="btn sm ghost" data-testid="check-updates-btn" disabled={checking} onClick={runCheck}>{checking ? 'Checking…' : 'Check for updates'}</button>
        {upd?.status === 'up-to-date' && <span className="chip green" style={{ fontSize: 10.5 }} data-testid="update-status">Up to date{upd.releaseName ? ` (${upd.releaseName})` : ''}</span>}
        {upd?.status === 'update-available' && (
          <span className="row" style={{ gap: 6, alignItems: 'center' }} data-testid="update-status">
            <span className="chip cyan" style={{ fontSize: 10.5 }}>Update available: {upd.releaseName ?? `v${upd.latestVersion}`}</span>
            <button type="button" className="btn sm primary" onClick={() => { if (upd.releaseUrl) api.app?.openExternal?.(upd.releaseUrl) }}>Download {upd.releaseName ?? `v${upd.latestVersion}`}</button>
          </span>
        )}
        {upd?.status === 'error' && <span className="dim" style={{ fontSize: 11 }} data-testid="update-status">{upd.error}</span>}
      </div>
    </div>
  )
}
