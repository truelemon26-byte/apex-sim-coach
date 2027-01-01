// v1.4.2 rival challenge inbox + rival roster. Challenges arrive as cards with a taunt; accept (stake
// held in escrow), decline (small reputation cost) or let them expire. Accepted ones launch in AC.
import { OfficialManufacturerAwardDocument } from './OfficialDocument'
import { AnimatePresence, motion } from 'framer-motion'
import { Archive, Check, Mail, Reply, Rocket, Star, Swords, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCtx, type CareerTab } from '../../pages/career/ctx'
import { BAND_LABEL, FORMAT_LABEL, acceptChallenge, declineChallenge, fmtCr, playerLevel, suggestedAiLevel, CHALLENGE_BAND, type RivalChallenge, buildInbox, filterInbox, inboxOf, unreadCount, markRead, markAllRead, toggleStar, toggleArchive, replyTo, negotiateSponsor, acceptSponsorOffer, chooseSponsorLength, acceptTeamOffer, declineOffer, acceptInvite, declineInvite, acceptBranchOffer, declineBranchOffer, acceptAuctionInvite, declineAuctionInvite, acceptChallengeFromInbox, declineChallengeFromInbox, deleteEmails, INBOX_FILTERS, personaOf, promotedDriver, rivalGrowth, progressOf, POTENTIAL_LABEL, STYLE_INFO, AGGRESSION_INFO, type Email, type EmailAction, type InboxFilter } from '@shared/career'
import { useCareer } from '../../lib/career'
import { answerStoryEmail } from '@shared/career'
import { CarPhoto, TrackPhoto } from './media'
import { useCalm } from '../../lib/motion'
import { brandLogo } from '../../lib/brandLogos'
import type { StewardDecisionDoc } from '@shared/career'

function StewardDoc({ doc }: { doc: StewardDecisionDoc }) {
  const body = brandLogo(doc.bodyLogo)
  const series = brandLogo(doc.seriesLogo)
  return (
    <article data-testid="steward-decision" style={{ border: '1px solid rgba(255,255,255,0.14)', borderRadius: 12, padding: 16, background: 'linear-gradient(180deg, rgba(18,22,32,0.96), rgba(8,10,16,0.98))' }}>
      <div className="row" style={{ gap: 12, alignItems: 'center' }}>
        {body && <img src={body} alt="" width={42} height={42} style={{ objectFit: 'contain' }} />}
        {series && <img src={series} alt="" width={42} height={42} style={{ objectFit: 'contain' }} />}
        <div>
          <div className="eyebrow">{doc.body}</div>
          <div style={{ fontWeight: 800 }}>{doc.series}</div>
        </div>
      </div>
      <h3 style={{ margin: '12px 0 4px', letterSpacing: '0.04em' }}>{doc.title}</h3>
      <div className="dim" style={{ fontSize: 12 }}>{doc.doc} · {doc.date} · {doc.time}</div>
      <dl style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '4px 10px', fontSize: 12.5, marginTop: 12 }}>
        <dt className="dim">Event</dt><dd style={{ margin: 0 }}>{doc.event}</dd>
        <dt className="dim">Round</dt><dd style={{ margin: 0 }}>{doc.round}</dd>
        <dt className="dim">Track</dt><dd style={{ margin: 0 }}>{doc.track}</dd>
        <dt className="dim">Session</dt><dd style={{ margin: 0 }}>{doc.session}</dd>
      </dl>
      {doc.incidents.map((inc, i) => (
        <div key={i} style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line)', fontSize: 12.5, lineHeight: 1.5 }}>
          <div><b>{inc.lap}</b> · {inc.time}</div>
          <div>{inc.parties}</div>
          <div>{inc.type}. {inc.evidence}</div>
          <div>{inc.article}</div>
          <div><b>Decision.</b> {inc.decision}</div>
        </div>
      ))}
      <p style={{ fontSize: 12.5, lineHeight: 1.5 }}>{doc.standing}</p>
      <p className="dim" style={{ fontSize: 12, lineHeight: 1.45 }}>{doc.appeal}</p>
      <div style={{ marginTop: 12, fontSize: 12.5 }}>
        <div>The Stewards</div>
        <div>{doc.panel.join(', ')}</div>
        <div>Chairman: {doc.chairman}</div>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 12, opacity: 0.9 }}>
        {body && <img src={body} alt="" width={28} height={28} style={{ objectFit: 'contain' }} />}
        <span className="eyebrow">{doc.stamp}</span>
      </div>
    </article>
  )
}

const stakeText = (c: RivalChallenge) => (c.stake.kind === 'credits' ? `${fmtCr(c.stake.amount)} stake` : c.stake.kind === 'reputation' ? `Reputation ±${c.stake.amount}` : 'Winner takes the “Giant Killer” title')
const daysLeft = (c: RivalChallenge) => Math.max(0, Math.ceil((new Date(c.expiresAt).getTime() - Date.now()) / 86400000))

export function ChallengeCard({ c }: { c: RivalChallenge }) {
  const { st, act, launchChallenge, acLaunch, cars } = useCareer()
  const car = st.cars.find((x) => x.uid === c.carUid)
  const carName = car ? cars().find((d) => d.id === car.carId)?.name ?? car.carId : c.carModel
  const waiting = acLaunch?.challengeId === c.id
  return (
    <motion.div layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} data-testid="challenge-card"
      style={{ display: 'grid', gridTemplateColumns: '170px 1fr', gap: 12, padding: 10, borderRadius: 14, background: 'rgba(255,255,255,0.025)', border: `1px solid ${c.status === 'accepted' ? 'var(--amber)' : 'var(--line)'}` }}>
      <div>
        <TrackPhoto track={c.track} height={110} label={false} rounded={10} />
        {car && (() => { const def = cars().find((d) => d.id === car.carId); return def ? <div style={{ marginTop: 8 }}><CarPhoto car={def} link={st.links[def.id]} width={170} /></div> : null })()}
      </div>
      <div>
        <div className="row spread"><b style={{ fontSize: 14 }}><Swords size={13} /> {c.rivalName}</b><span className="chip" style={{ fontSize: 10 }}>{FORMAT_LABEL[c.format]}</span></div>
        <div style={{ fontSize: 13, fontStyle: 'italic', margin: '4px 0' }}>“{c.message}”</div>
        <div className="dim" style={{ fontSize: 11.5 }}>{c.track.name} · your {carName} vs their {c.rivalCar.model}{c.rivalCar.skin ? ` (${c.rivalCar.skin})` : ''} · {c.format === 'hotlap' || c.format === 'stage' ? '10 min' : `${c.format === 'bo3' ? '3 × 2' : c.laps} laps`} · {c.conditions.weather.replace(/_/g, ' ')} · {String(Math.floor(c.conditions.timeMin / 60)).padStart(2, '0')}:00 · AI {c.aiLevel}/{c.aggression}</div>
        <div className="row spread" style={{ marginTop: 6 }}>
          <span className="chip amber" style={{ fontSize: 10.5 }}>{stakeText(c)}{c.status === 'open' ? ` · ${daysLeft(c)} day${daysLeft(c) === 1 ? '' : 's'} left` : ''}{c.heats?.length ? ` · heats ${c.heats.map((h) => (h ? 'W' : 'L')).join(' ')}` : ''}</span>
          <div className="row" style={{ gap: 6 }}>
            {c.status === 'open' && <>
              <button className="btn sm primary" onClick={() => act((s) => acceptChallenge(s, c.id), { ok: `Challenge accepted.${c.stake.kind === 'credits' ? ` ${fmtCr(c.stake.amount)} held until it's settled.` : ''}`, say: `You're on. ${c.rivalName} will be waiting.` })}><Check size={12} /> Accept</button>
              <button className="btn sm" onClick={() => act((s) => declineChallenge(s, c.id), { ok: 'Declined (−1 reputation).' })}><X size={12} /> Decline</button>
            </>}
            {c.status === 'accepted' && <button className="btn sm primary" data-testid="launch-challenge" onClick={() => launchChallenge(c.id)}><Rocket size={12} /> {waiting ? 'Waiting for AC…' : 'Launch in Assetto Corsa'}</button>}
            {['won', 'lost', 'void', 'expired', 'declined'].includes(c.status) && <span className={`chip ${c.status === 'won' ? 'green' : c.status === 'lost' ? 'red' : ''}`} style={{ fontSize: 10.5 }}>{c.status}{c.result?.fixture ? ' · FIXTURE (not paid)' : ''}</span>}
          </div>
        </div>
        {c.result && <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>{c.result.detail}</div>}
      </div>
    </motion.div>
  )
}

/** Inbox: rival challenges plus team / sponsor messages from the paddock news. */
// v1.5.7 rich inbox: real-data emails with sections, actions, filters, star / archive and animated transitions.
export function Inbox({ limit: _limit = 6 }: { limit?: number }) {
  const { st, act } = useCareer()
  const { go } = useCtx()
  const mail = useMemo(() => buildInbox(st), [st])
  const [f, setF] = useState<InboxFilter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [neg, setNeg] = useState<string | null>(null)
  const list = filterInbox(st, mail, f)
  const [picked, setPicked] = useState<string[]>([])
  const remove = (ids: string[], explicit: string[]) => {
    if (!ids.length) return
    if (!window.confirm(`Delete ${ids.length} email${ids.length === 1 ? '' : 's'}? Starred mail and pending offers stay unless you selected them.`)) return
    act((s) => deleteEmails(s, mail, ids, explicit))
    setPicked([])
    if (openId && ids.includes(openId)) setOpenId(null)
  }
  const ib = inboxOf(st)
  const unread = unreadCount(st, mail)
  const open = mail.find((m) => m.id === openId) ?? null
  const live = st.challenges.filter((c) => c.status === 'open' || c.status === 'accepted')
  const toneCol = (t?: string) => (t === 'good' ? 'var(--green)' : t === 'bad' ? 'var(--red, #ff5d5d)' : t === 'warn' ? '#f5c451' : undefined)
  const doAction = (m: Email, a: EmailAction) => {
    if (a.kind === 'jump') { act((s) => markRead(s, m.id)); go(a.tab as CareerTab, a.sel); return }
    if (a.kind === 'accept-sponsor') act((s) => acceptSponsorOffer(s, a.id), { ok: 'Sponsor signed.', celebrate: { kind: 'sponsor', title: a.label }, say: 'Deal done. Welcome aboard.' })
    else if (a.kind === 'negotiate-sponsor') act((s) => { const r = negotiateSponsor(s, a.id); setNeg(r.success ? `They agreed: +${fmtCr(r.bonus)} signing bonus, and the length moved on.` : 'They held firm. The original terms still stand.'); return r.state })
    else if (a.kind === 'choose-sponsor-length') act((s) => chooseSponsorLength(s, a.id, a.length), { ok: `${a.label} selected.` })
    else if (a.kind === 'accept-team') act((s) => acceptTeamOffer(s, a.id), { ok: 'Contract signed.', say: 'Signed. New colours, same hunger.' })
    else if (a.kind === 'decline-offer') act((s) => declineOffer(s, m.id), { ok: 'Offer declined politely.' })
    else if (a.kind === 'accept-challenge') act((s) => acceptChallengeFromInbox(s, a.id), { ok: 'Challenge accepted.' })
    else if (a.kind === 'decline-challenge') act((s) => declineChallengeFromInbox(s, a.id))
    else if (a.kind === 'story-choice') act((s) => answerStoryEmail(s, a.dilemma, a.choice), { ok: 'You chose: ' + a.label + '.' })
    else if (a.kind === 'accept-invite') act((s) => acceptInvite(s, a.id), { ok: 'Invitation accepted. You can plan a season in that series.', say: 'Invitation accepted.' })
    else if (a.kind === 'decline-invite') act((s) => declineInvite(s, a.id), { ok: 'Invitation declined. It will be offered again in 14 days if you still qualify.' })
    else if (a.kind === 'accept-branch-offer') act((s) => acceptBranchOffer(s, a.id), { ok: 'Team offer accepted! Next series unlocked.', say: 'Contract signed. Welcome to the next tier.' })
    else if (a.kind === 'decline-branch-offer') act((s) => declineBranchOffer(s, a.id), { ok: 'Team offer declined. You can still re-open it from the Season planner.' })
    else if (a.kind === 'accept-auction') { if (act((s) => acceptAuctionInvite(s, a.id))) go('auction', a.id) }
    else if (a.kind === 'decline-auction') act((s) => declineAuctionInvite(s, a.id), { ok: 'Auction invite declined. Fresh vehicles will be offered next month.' })
  }
  return (
    <div data-testid="career-inbox" style={{ display: 'grid', gap: 10 }}>
      <AnimatePresence>{live.map((c) => <ChallengeCard key={c.id} c={c} />)}</AnimatePresence>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {INBOX_FILTERS.map((x) => <button key={x.id} className={f === x.id ? 'btn primary sm' : 'btn sm'} onClick={() => setF(x.id)} data-testid={`inbox-filter-${x.id}`} style={{ borderRadius: 999 }}>{x.label}{x.id === 'unread' && unread ? <motion.span animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 1.8 }} className="chip" style={{ marginLeft: 6, padding: '0 6px', fontSize: 10, background: 'var(--accent)', color: '#111' }}>{unread}</motion.span> : null}</button>)}
        {unread > 0 && <button className="btn ghost sm" onClick={() => act((s) => markAllRead(s, mail.map((m) => m.id)))}>Mark all read</button>}
        <button className="btn ghost sm" data-testid="inbox-delete-all" onClick={() => remove(list.map((m) => m.id), picked)}>Delete all</button>
        <button className="btn ghost sm" data-testid="inbox-delete-read" onClick={() => remove(list.filter((m) => ib.read.includes(m.id)).map((m) => m.id), picked)}>Delete all read</button>
        <button className="btn ghost sm" data-testid="inbox-delete-selected" disabled={!picked.length} onClick={() => remove(picked, picked)}>Delete selected</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 0.9fr) minmax(240px, 1.1fr)', gap: 10, height: 420, minHeight: 280 }}>
      <div data-testid="inbox-list" style={{ display: 'flex', flexDirection: 'column', gap: 6, overflow: 'auto', minHeight: 0, paddingRight: 4 }}>
          {list.map((m) => {
            const isUn = !ib.read.includes(m.id), star = ib.starred.includes(m.id)
            const sender = typeof m.from === 'string' ? m.from : (m.from?.name || 'Paddock')
            const subject = m.subject || m.preview || 'Message'
            const when = m.at && !Number.isNaN(new Date(m.at).getTime()) ? new Date(m.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''
            return (
              <div key={m.id} data-testid={`mail-${m.id}`}
                style={{ flex: 'none', minHeight: 58, borderRadius: 12, border: `1px solid ${openId === m.id ? 'var(--accent)' : 'var(--line)'}`, background: isUn ? 'rgba(255,255,255,0.035)' : 'transparent' }}>
                <div style={{ display: 'grid', gap: 4, padding: '9px 12px', cursor: 'pointer', minHeight: 58 }} onClick={() => { setOpenId(m.id); setNeg(null); if (isUn) act((s) => markRead(s, m.id)) }}>
                  <div className="row" style={{ gap: 8, minWidth: 0 }}>
                    <input type="checkbox" aria-label={`Select ${subject}`} checked={picked.includes(m.id)} onClick={(e) => e.stopPropagation()} onChange={() => setPicked((xs) => xs.includes(m.id) ? xs.filter((x) => x !== m.id) : [...xs, m.id])} />
                    {isUn ? <span data-testid={`unread-${m.id}`} style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--accent)', flex: 'none' }} /> : <Mail size={13} style={{ flex: 'none', opacity: 0.5 }} />}
                    {brandLogo(m.brand?.logo) ? <img src={brandLogo(m.brand?.logo)!} alt="" style={{ height: 14, maxWidth: 34, objectFit: 'contain', flex: 'none' }} /> : null}<span className="chip" style={{ fontSize: 9.5, flex: 'none' }}>{sender}</span>
                    <span style={{ flex: 1 }} />
                    <button className="btn ghost sm" aria-label="Star" onClick={(e) => { e.stopPropagation(); act((s) => toggleStar(s, m.id)) }} style={{ color: star ? '#facc15' : undefined }}><Star size={13} fill={star ? '#facc15' : 'none'} /></button>
                    <button className="btn ghost sm" aria-label="Archive" onClick={(e) => { e.stopPropagation(); act((s) => toggleArchive(s, m.id)) }}><Archive size={13} /></button>
                    <span className="dim mono" style={{ fontSize: 10.5, flex: 'none' }}>{when}</span>
                  </div>
                  <div style={{ fontWeight: isUn ? 800 : 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.priority === 'high' ? '● ' : ''}{subject}</div>
                  <div className="dim" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.preview}</div>
                </div>
              </div>
            )
          })}
        {!list.length && <div className="dim" style={{ fontSize: 13 }}>{f === 'all' ? 'Inbox empty. Your engineer, sponsors and rivals write after your first real race.' : 'Nothing in this folder.'}</div>}
      </div>
      <div data-testid="inbox-reading-pane" style={{ overflow: 'auto', border: '1px solid var(--line)', borderRadius: 12, padding: 14 }}>
        {!open && <div className="dim" style={{ fontSize: 13 }}>Select an email to read it.</div>}
        {open && (() => {
          const logoUrl = brandLogo(open.brand?.logo)
          const accent = open.brand?.colour ?? 'var(--accent)'
          return (
          <div key={open.id} className="email-reader-enter" style={{ display: 'grid', gap: 10 }}>
            <div
              data-testid="email-brand-header"
              className="email-brand-header"
              style={{
                borderTop: `3px solid ${accent}`,
                background: `linear-gradient(135deg, ${accent}1a 0%, rgba(255,255,255,0.025) 65%)`,
              }}
            >
              <div className="row" style={{ gap: 12, alignItems: 'center', minWidth: 0 }}>
                {logoUrl ? (
                  <div className="email-brand-logo-wrap">
                    <img src={logoUrl} alt={open.brand?.org ?? open.from.name} className="email-brand-logo" />
                  </div>
                ) : (
                  <div className="email-brand-monogram" style={{ borderColor: accent, color: accent }}>
                    {(open.brand?.org ?? open.from.name).slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, fontSize: 13.5 }}>{open.brand?.org ?? open.from.name}</span>
                    {open.brand?.badge && (
                      <span className="chip" style={{ fontSize: 9.5, borderColor: `${accent}66`, color: accent }}>
                        {open.brand.badge}
                      </span>
                    )}
                  </div>
                  <div className="dim" style={{ fontSize: 11.5, marginTop: 2 }}>
                    {open.from.name} · {open.from.role}
                  </div>
                  {open.brand?.kartGoverningBody && open.brand.logo !== open.brand.kartGoverningBody.logo && (
                    <div className="row" data-testid="email-kart-governing-body" style={{ gap: 8, alignItems: 'center', marginTop: 6, fontSize: 11.5 }}>
                      {brandLogo(open.brand.kartGoverningBody.logo) && <img src={brandLogo(open.brand.kartGoverningBody.logo)!} alt={open.brand.kartGoverningBody.name} style={{ height: 20, maxWidth: 110, objectFit: 'contain' }} />}
                      <span className="dim">Governing body: {open.brand.kartGoverningBody.name}</span>
                    </div>
                  )}
                  {open.brand?.address && (
                    <div className="dim mono" data-testid="email-brand-address" style={{ fontSize: 10.5, opacity: 0.78, marginTop: 1 }}>
                      &lt;{open.brand.address}&gt;
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>{open.subject}</div>
            {open.sections.map((s, k) => (
              <div key={k}>
                {s.kind === 'steward-doc' ? <StewardDoc doc={s.doc} /> : s.kind === 'manufacturer-award-doc' ? <OfficialManufacturerAwardDocument doc={s.doc} /> : s.kind === 'text' ? <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>{s.text}</p>
                  : s.kind === 'stats' ? <div><div className="eyebrow">{s.title}</div><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 6, marginTop: 4 }}>{s.rows.map((r) => <div key={r.label} style={{ padding: 8, borderRadius: 8, border: '1px solid var(--line)' }}><div className="dim" style={{ fontSize: 10.5 }}>{r.label}</div><b className="mono" style={{ color: toneCol(r.tone) }}>{r.value}</b></div>)}</div></div>
                  : s.kind === 'table' ? <div><div className="eyebrow">{s.title}</div><table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse', marginTop: 4 }}><thead><tr>{s.head.map((h) => <th key={h} style={{ textAlign: 'left', opacity: 0.6, fontWeight: 600 }}>{h}</th>)}</tr></thead><tbody>{s.rows.map((r, ri) => <tr key={ri} style={{ background: ri === s.highlight ? 'rgba(255,120,40,0.12)' : undefined, fontWeight: ri === s.highlight ? 800 : 400 }}>{r.map((c, ci) => <td key={ci} style={{ padding: '3px 4px', borderTop: '1px solid var(--line)' }}>{c}</td>)}</tr>)}</tbody></table>{s.note && <div className="dim" style={{ fontSize: 11 }}>{s.note}</div>}</div>
                  : s.kind === 'list' ? <div><div className="eyebrow" style={{ color: toneCol(s.tone) }}>{s.title}</div><ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 12.5, lineHeight: 1.5 }}>{s.items.map((x) => <li key={x}>{x}</li>)}</ul></div>
                  : <div style={{ padding: 10, borderRadius: 10, border: '1px dashed var(--accent)' }}><div className="eyebrow">{s.title}</div>{s.rows.map((r) => <div key={r.label} className="row spread" style={{ fontSize: 12.5, padding: '2px 0' }}><span className="dim">{r.label}</span><b>{r.value}</b></div>)}</div>}
              </div>
            ))}
            {neg && <div className="chip" style={{ justifySelf: 'start' }}>{neg}</div>}
            {ib.replies[open.id] && <div style={{ fontSize: 12.5, padding: 8, borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>You replied: "{ib.replies[open.id].text}"</div>}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {open.actions.map((a, k) => a.kind === 'reply' ? (ib.replies[open.id] ? null : a.options.map((o) => <button key={o} className="btn ghost sm" onClick={() => act((s) => replyTo(s, open.id, o))}><Reply size={12} /> {o}</button>))
                : <button key={k} className={a.kind.startsWith('accept') ? 'btn primary sm' : 'btn sm'} disabled={'disabled' in a && !!a.disabled} title={'disabled' in a ? a.disabled : ''} onClick={() => doAction(open, a)}>{a.label}</button>)}
            </div>
          </div>
          )
        })()}
      </div>
      </div>
    </div>
  )
}

/** v1.5.7 persona chips: style, aggression type, skill tier, consistency, promoted follower. */
export function PersonaChips({ name, compact }: { name: string; compact?: boolean }) {
  const { st } = useCareer()
  const p = st.rivalRoster.find((x) => x.name === name)
  if (!p) return null
  const pr = personaOf(p)
  const fol = promotedDriver(st, name)
  return (
    <span className="row" data-testid={`persona-${name}`} style={{ gap: 4, flexWrap: 'wrap', display: 'inline-flex' }} title={pr.bio}>
      <span className="chip" style={{ fontSize: 9.5, padding: '0 6px' }}>{STYLE_INFO[pr.style].label}</span>
      <span className="chip" style={{ fontSize: 9.5, padding: '0 6px' }}>{AGGRESSION_INFO[pr.aggressionType].label}</span>
      <span className="chip mono" style={{ fontSize: 9.5, padding: '0 6px' }}>{pr.skillTier} {pr.skill}</span>
      {!compact && <span className="chip mono" style={{ fontSize: 9.5, padding: '0 6px' }}>Cons {pr.consistency}</span>}
      {fol?.active && <span className="chip" style={{ fontSize: 9.5, padding: '0 6px', color: 'var(--accent)' }}>Promoted with you</span>}
      <GrowthBadge name={name} />
    </span>
  )
}

/** v1.5.10: a rival's development (they get better over time with you): +N AI pace gained, this season in brackets. */
export function GrowthBadge({ name }: { name: string }) {
  const { st } = useCareer()
  const p = st.rivalRoster.find((x) => x.name === name)
  if (!p) return null
  const g = rivalGrowth(p)
  if (g.total < 0.05 && g.racecraft < 1) return <span className="chip" data-testid={`growth-${name}`} style={{ fontSize: 9.5, padding: '0 6px' }} title="No development yet: rivals improve every real round they race">{POTENTIAL_LABEL[g.potential]}</span>
  return (
    <span className="chip mono" data-testid={`growth-${name}`} style={{ fontSize: 9.5, padding: '0 6px', color: '#3ddc84', borderColor: 'rgba(61,220,132,0.45)' }}
      title={`${POTENTIAL_LABEL[g.potential]}: +${g.total} AI pace since you first met (+${g.season} this season), racecraft +${g.racecraft}, consistency +${g.consistency}. Rivals keep improving as your career goes on.`}>
      ▲ +{g.total.toFixed(1)}{g.season > 0.05 ? ` (+${g.season.toFixed(1)} season)` : ''}
    </span>
  )
}

/** Rival roster: rating bands, rivalry, head-to-head, and who's inside your challenge band. */
export function RivalRoster() {
  const { st } = useCareer()
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  const season = st.seasons.find((s) => !s.done) ?? st.seasons[st.seasons.length - 1]
  const series = season?.series
  const suggested = suggestedAiLevel(season?.tier ?? 1, st.cars.find((c) => c.uid === season?.carUid)?.stage ?? 'street', season?.region)
  const lvl = playerLevel(st, suggested)
  const roster = st.rivalRoster.filter((p) => !series || p.series === series)
  return (
    <div data-testid="rival-roster">
      <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }}>Your level: <b className="mono">{lvl.level}</b> ({lvl.basis}). Only rivals within ±{CHALLENGE_BAND} AI points can challenge you; everyone still races in the grids.</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 6 }}>
        {roster.map((p, i) => {
          const rating = Math.round(suggested + p.delta + p.dev + progressOf(p).pace)
          const inBand = Math.abs(rating - lvl.level) <= CHALLENGE_BAND
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.03 }} style={{ padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.02)', border: `1px solid ${inBand ? 'rgba(255,176,32,0.45)' : 'var(--line)'}` }}>
              <div className="row spread" style={{ fontSize: 13 }}><b>{p.name}</b><span className="mono">{rating}</span></div>
              <div style={{ margin: '3px 0' }}><PersonaChips name={p.name} /></div>
              <div className="dim" style={{ fontSize: 11 }}>{personaOf(p).bio}</div>
              <div className="dim" style={{ fontSize: 11 }}>{BAND_LABEL[p.band]} · aggression {p.aggression} · rivalry {p.rivalry} · H2H {p.h2h.won}–{p.h2h.lost}{inBand ? ' · can challenge you' : ''}</div>
            </motion.div>
          )
        })}
      </div>
      {!roster.length && <div className="dim" style={{ fontSize: 13 }}>Rivals appear when you start a season.</div>}
    </div>
  )
}
