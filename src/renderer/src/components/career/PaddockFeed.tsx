// v1.5.7 Paddock Feed: the career world as a social timeline (all series, all six account types) with profiles for every account.
import { AnimatePresence, motion } from 'framer-motion'
import { Bookmark, Heart, MessageCircle, Repeat2, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useApp } from '../../lib/store'
import { buildFeed, filterFeed, FEED_FILTERS, repliesTo, SERIES, socialAccounts, socialOf, toggleBookmark, toggleFollow, toggleLike, toggleRepost, trending, type Account, type FeedFilter, type Post, type SeriesId } from '@shared/career'
import { useCareer } from '../../lib/career'
import { Avatar, Banner, CardArt } from './socialArt'

const fmtN = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}K` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n))
const ago = (iso: string, now: number) => { const m = Math.max(1, Math.round((now - new Date(iso).getTime()) / 60000)); return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : m < 43200 ? `${Math.round(m / 1440)}d` : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
const BADGE_COL: Record<string, string> = { Media: '#e11d48', Driver: '#3b82f6', 'Race Team': '#a855f7', Fan: '#16a34a', Odds: '#eab308', Sponsor: '#f97316' }

function Badge({ a }: { a: Account }) {
  return <span className="chip" style={{ fontSize: 9.5, padding: '1px 6px', background: BADGE_COL[a.badge] + '22', color: BADGE_COL[a.badge], border: `1px solid ${BADGE_COL[a.badge]}66` }}>{a.verified ? '✓ ' : ''}{a.badge}</span>
}

function PostView({ p, acc, posts, accs, now, onProfile, depth = 0 }: { p: Post; acc: Map<string, Account>; posts: Post[]; accs: Account[]; now: number; onProfile: (id: string) => void; depth?: number }) {
  const { st, act } = useCareer()
  const so = socialOf(st)
  const a = acc.get(p.account)
  const [open, setOpen] = useState(false)
  const replies = repliesTo(posts, p.id)
  if (!a) return null
  const liked = so.liked.includes(p.id), rep = so.reposted.includes(p.id), bm = so.bookmarked.includes(p.id)
  return (
    <motion.article layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} data-testid={`post-${p.id}`} data-kind={a.kind}
      style={{ display: 'flex', gap: 10, padding: depth ? '10px 0 0 0' : '14px 14px', borderBottom: depth ? 'none' : '1px solid var(--line)' }}>
      <button onClick={() => onProfile(a.id)} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', height: 'fit-content' }} aria-label={`Open ${a.name}`}><Avatar a={a} size={depth ? 34 : 44} /></button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 13 }}>
          <button onClick={() => onProfile(a.id)} style={{ background: 'none', border: 0, padding: 0, color: 'inherit', fontWeight: 800, cursor: 'pointer' }}>{a.name}</button>
          <Badge a={a} /><button onClick={() => onProfile(a.id)} className="dim" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit', opacity: 0.6 }}>@{a.handle}</button>
          <span className="dim" style={{ fontSize: 12 }}>· {p.calendar ? new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ago(p.at, now)}</span>
          {p.fresh && <span className="chip green" style={{ fontSize: 9.5, padding: '1px 6px' }} data-testid="post-fresh">New</span>}
          {p.calendar && <span className="chip" style={{ fontSize: 9.5, padding: '1px 6px' }} title="Arrived when the career calendar reached this date">Calendar</span>}
          {p.promoted && <span className="chip" style={{ fontSize: 9.5, padding: '1px 6px' }}>Ad · Promoted</span>}
          {p.otherClass && p.series && <span className="chip" style={{ fontSize: 9.5, padding: '1px 6px' }}>{SERIES.find((s) => s.id === p.series)?.short}</span>}
        </div>
        <div style={{ fontSize: 14, lineHeight: 1.5, marginTop: 3, whiteSpace: 'pre-wrap' }}>{p.text} {p.tags.filter((t) => t !== '#Ad').map((t) => <span key={t} style={{ color: 'var(--accent)' }}>{t} </span>)}</div>
        {p.card && <div style={{ marginTop: 8 }}><CardArt c={p.card} /></div>}
        <div className="row" style={{ gap: 18, marginTop: 8, fontSize: 12 }}>
          <button className="btn ghost sm" onClick={() => setOpen((o) => !o)} disabled={!replies.length} data-testid={`replies-${p.id}`}><MessageCircle size={13} /> {replies.length}</button>
          <motion.button whileTap={{ scale: 1.3 }} className="btn ghost sm" onClick={() => act((s) => toggleRepost(s, p.id))} style={{ color: rep ? '#22c55e' : undefined }} data-testid={`repost-${p.id}`}><Repeat2 size={13} /> {fmtN(p.reposts + (rep ? 1 : 0))}</motion.button>
          <motion.button whileTap={{ scale: 1.35 }} className="btn ghost sm" onClick={() => act((s) => toggleLike(s, p.id))} style={{ color: liked ? '#f43f5e' : undefined }} data-testid={`like-${p.id}`}><Heart size={13} fill={liked ? '#f43f5e' : 'none'} /> {fmtN(p.likes + (liked ? 1 : 0))}</motion.button>
          <motion.button whileTap={{ scale: 1.3 }} className="btn ghost sm" onClick={() => act((s) => toggleBookmark(s, p.id))} style={{ color: bm ? 'var(--accent)' : undefined }} aria-label="Bookmark"><Bookmark size={13} fill={bm ? 'currentColor' : 'none'} /></motion.button>
        </div>
        <AnimatePresence>{open && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ borderLeft: '2px solid var(--line)', paddingLeft: 10, marginTop: 6, overflow: 'hidden' }}>
          {replies.map((r) => <PostView key={r.id} p={r} acc={acc} posts={posts} accs={accs} now={now} onProfile={onProfile} depth={depth + 1} />)}
        </motion.div>}</AnimatePresence>
      </div>
    </motion.article>
  )
}

function Profile({ a, posts, acc, accs, now, onClose, onProfile }: { a: Account; posts: Post[]; acc: Map<string, Account>; accs: Account[]; now: number; onClose: () => void; onProfile: (id: string) => void }) {
  const { st, act } = useCareer()
  const following = socialOf(st).following.includes(a.id)
  const [tab, setTab] = useState<'posts' | 'replies' | 'media'>('posts')
  const mine = posts.filter((p) => p.account === a.id)
  const list = tab === 'posts' ? mine.filter((p) => !p.replyTo) : tab === 'replies' ? mine.filter((p) => p.replyTo) : mine.filter((p) => p.card)
  return (
    <motion.aside data-testid={`profile-${a.id}`} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(560px, 96vw)', background: 'var(--bg, #0b0c10)', borderLeft: '1px solid var(--line)', zIndex: 60, overflowY: 'auto', boxShadow: '-20px 0 60px rgba(0,0,0,0.5)' }}>
      <div style={{ position: 'relative' }}><Banner a={a} /><button className="btn sm" onClick={onClose} style={{ position: 'absolute', top: 10, left: 10 }} aria-label="Close profile"><X size={13} /></button>
        <div style={{ position: 'absolute', left: 16, bottom: -36, borderRadius: '50%', border: '4px solid var(--bg, #0b0c10)' }}><Avatar a={a} size={84} /></div></div>
      <div style={{ padding: '44px 16px 12px' }}>
        <div className="row spread"><div><div className="row" style={{ gap: 6 }}><b style={{ fontSize: 19 }}>{a.name}</b><Badge a={a} /></div><div className="dim">@{a.handle}</div></div>
          <button className={following ? 'btn sm' : 'btn primary sm'} onClick={() => act((s) => toggleFollow(s, a.id))} data-testid={`follow-${a.id}`}>{following ? 'Following' : 'Follow'}</button></div>
        <p style={{ fontSize: 13.5, lineHeight: 1.5 }}>{a.bio}</p>
        <div className="dim row" style={{ gap: 14, fontSize: 12, flexWrap: 'wrap' }}><span>{a.location}</span><span>Joined {a.joined}</span><span>{a.series.length > 3 ? 'All classes' : a.series.map((s) => SERIES.find((x) => x.id === s)?.short).join(' / ')}</span></div>
        <div className="row" style={{ gap: 14, fontSize: 13, marginTop: 6 }}><span><b>{fmtN(a.following)}</b> <span className="dim">Following</span></span><span><b>{fmtN(a.followers + (following ? 1 : 0))}</b> <span className="dim">Followers</span></span></div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginTop: 12 }}>
          {a.stats.map((s) => <div key={s.label} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}><div className="dim" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.6 }}>{s.label}</div><div style={{ fontSize: 13, fontWeight: 700, marginTop: 2, color: s.label === 'Colours' ? s.value : undefined }}>{s.value}</div></div>)}
        </div>
        {a.persona && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>Strengths: {a.persona.strengths.join(', ')} · Weaknesses: {a.persona.weaknesses.join(', ')} · Consistency {a.persona.consistency}</div>}
      </div>
      <div className="row" style={{ borderBottom: '1px solid var(--line)' }}>{(['posts', 'replies', 'media'] as const).map((t) => <button key={t} className="btn ghost sm" onClick={() => setTab(t)} style={{ flex: 1, justifyContent: 'center', borderRadius: 0, borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent', textTransform: 'capitalize' }}>{t}</button>)}</div>
      {list.length ? list.map((p) => <PostView key={p.id} p={p} acc={acc} posts={posts} accs={accs} now={now} onProfile={onProfile} />) : <div className="dim" style={{ padding: 20, fontSize: 13 }}>Nothing here yet.</div>}
    </motion.aside>
  )
}

export function PaddockFeed() {
  const { st } = useCareer()
  const accs = useMemo(() => socialAccounts(st), [st])
  const name = useApp((x) => x.profile.nickname || x.profile.name)
  const posts = useMemo(() => buildFeed(st, name), [st, name])
  const acc = useMemo(() => new Map(accs.map((a) => [a.id, a])), [accs])
  const [f, setF] = useState<FeedFilter>('all')
  const [series, setSeries] = useState<SeriesId | 'all'>('all')
  const [q, setQ] = useState('')
  const [profile, setProfile] = useState<string | null>(null)
  const shown = filterFeed(posts, accs, f, series, q)
  const trend = trending(posts)
  const now = posts.length ? Math.max(Date.now(), new Date(posts[0].at).getTime() + 3600000) : Date.now()
  const pa = profile ? acc.get(profile) : null
  return (
    <div data-testid="paddock-feed" className="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) 260px', gap: 16 }}>
      <div style={{ border: '1px solid var(--line)', borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ padding: 12, borderBottom: '1px solid var(--line)', display: 'grid', gap: 8, position: 'sticky', top: 0, background: 'var(--bg, #0b0c10)', zIndex: 2 }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{FEED_FILTERS.map((x) => <button key={x.id} className={f === x.id ? 'btn primary sm' : 'btn sm'} onClick={() => setF(x.id)} data-testid={`feed-filter-${x.id}`} style={{ borderRadius: 999 }}>{x.label}</button>)}</div>
          <div className="row" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 6, flex: 1, padding: '4px 10px', borderRadius: 999, border: '1px solid var(--line)' }}><Search size={13} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the paddock" style={{ flex: 1, background: 'transparent', border: 0, color: 'inherit', outline: 'none' }} /></div>
            <select value={series} onChange={(e) => setSeries(e.target.value as SeriesId | 'all')} aria-label="Series"><option value="all">All series</option>{SERIES.map((s) => <option key={s.id} value={s.id}>{s.short}</option>)}</select>
          </div>
        </div>
        {shown.length ? shown.slice(0, 80).map((p) => <PostView key={p.id} p={p} acc={acc} posts={posts} accs={accs} now={now} onProfile={setProfile} />) : <div className="dim" style={{ padding: 24 }}>No posts match.</div>}
      </div>
      <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
        <div style={{ padding: 14, borderRadius: 16, border: '1px solid var(--line)' }}><b>Trending in the paddock</b>
          {trend.map((t, i) => <button key={t.tag} onClick={() => setQ(t.tag)} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 0, color: 'inherit', padding: '7px 0', cursor: 'pointer' }}><div className="dim" style={{ fontSize: 10.5 }}>{i + 1} · Trending</div><div style={{ fontWeight: 700 }}>{t.tag}</div><div className="dim" style={{ fontSize: 11 }}>{fmtN(t.count * 137)} posts</div></button>)}
        </div>
        <div style={{ padding: 14, borderRadius: 16, border: '1px solid var(--line)' }}><b>Who to follow</b>
          {accs.filter((a) => a.kind !== 'driver' || a.rival).slice(0, 6).map((a) => <button key={a.id} onClick={() => setProfile(a.id)} className="row" style={{ gap: 8, width: '100%', background: 'none', border: 0, color: 'inherit', padding: '6px 0', cursor: 'pointer', textAlign: 'left' }}><Avatar a={a} size={32} /><div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 12.5 }}>{a.name}</div><div className="dim" style={{ fontSize: 11 }}>@{a.handle}</div></div></button>)}
        </div>
        <div className="dim" style={{ fontSize: 10.5 }}>Odds are fictional, in-game flavour only. No real-money betting.</div>
      </div>
      <AnimatePresence>{pa && <Profile key={pa.id} a={pa} posts={posts} acc={acc} accs={accs} now={now} onClose={() => setProfile(null)} onProfile={setProfile} />}</AnimatePresence>
    </div>
  )
}
