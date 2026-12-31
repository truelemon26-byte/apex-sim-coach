import type { Email } from '@shared/career'

export function InboxRows({ mail, read }: { mail: Email[]; read: string[] }) {
  return (
    <div data-testid="inbox-list">
      {mail.map((m) => {
        const sender = typeof m.from === 'string' ? m.from : (m.from?.name || 'Paddock')
        const unread = !read.includes(m.id)
        const when = m.at && !Number.isNaN(new Date(m.at).getTime())
          ? new Date(m.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
          : ''
        return (
          <div key={m.id} data-testid={`mail-${m.id}`} style={{ minHeight: 58 }}>
            {unread ? <span>Unread</span> : null}
            <span>{sender}</span>
            <span>{m.subject}</span>
            <span>{m.preview}</span>
            <span>{when}</span>
          </div>
        )
      })}
    </div>
  )
}
