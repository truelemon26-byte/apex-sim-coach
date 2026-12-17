// v1.4.3: one broken screen no longer blanks the whole app. The error is shown with a way back.
import { Component, type ReactNode } from 'react'

interface Props { children: ReactNode; onHome: () => void; where: string }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }
  static getDerivedStateFromError(error: Error): State { return { error } }
  componentDidCatch(error: Error) {
    console.error(`[apex] ${this.props.where} crashed:`, error)
    try { (window as unknown as { api?: { log?: { write: (e: unknown) => void } } }).api?.log?.write({ level: 'error', where: this.props.where, message: error.message, extra: { stack: error.stack } }) } catch { /* logger optional */ }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="page" data-testid="error-boundary" role="alert">
        <div className="card" style={{ maxWidth: 640, margin: '60px auto', padding: 24 }}>
          <div className="stat-label" style={{ color: 'var(--accent)' }}>Something went wrong on this screen</div>
          <h2 className="title" style={{ fontSize: 26, margin: '6px 0 10px' }}>{this.props.where} couldn’t be shown</h2>
          <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>Your data is safe — nothing was deleted. Try the screen again, or go back to the dashboard. If it keeps happening, tell me what you clicked and this message:</p>
          <pre className="mono" style={{ whiteSpace: 'pre-wrap', fontSize: 12, padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)' }}>{this.state.error.message}</pre>
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <button className="btn primary sm" onClick={() => this.setState({ error: null })}>Try again</button>
            <button className="btn sm" onClick={() => { this.setState({ error: null }); this.props.onHome() }}>Back to dashboard</button>
          </div>
        </div>
      </div>
    )
  }
}
