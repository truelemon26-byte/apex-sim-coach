// Drive-20: Spotify now-playing for the career player.
// SpotWheel connects to the named pipe and pushes media-session events. If SpotWheel is not running,
// Apex watches the same Windows media session itself. Both paths are event-driven. The watcher is
// stopped while Assetto Corsa is running.
import { spawn, type ChildProcess } from 'child_process'
import { createServer, type Server, type Socket } from 'net'
import { existsSync } from 'fs'
import { join } from 'path'
import { parseNowPlaying, SPOTIFY_PIPE, type NowPlaying } from '../shared/spotifyMusic'

export class SpotifyBridge {
  private server: Server | null = null
  private client: Socket | null = null
  private watcher: ChildProcess | null = null
  private spotWheel = false
  private paused = false
  private last: NowPlaying = { title: '', artist: '', status: 'unknown', source: 'none' }

  constructor(
    private readonly scriptPath: string,
    private readonly onChange: (now: NowPlaying) => void,
    private readonly log?: (msg: string) => void
  ) {}

  current(): NowPlaying { return this.last }

  start() {
    if (process.platform !== 'win32' || this.server) return
    this.server = createServer((sock) => this.accept(sock))
    this.server.on('error', (e) => this.log?.(`[spotify] pipe: ${e.message}`))
    this.server.listen(SPOTIFY_PIPE)
    this.ensureFallback()
  }

  /** Pause detection while a race runs. Resume afterwards. */
  setSessionRunning(running: boolean) {
    this.paused = running
    if (running) this.stopWatcher()
    else this.ensureFallback()
  }

  duck(on: boolean) {
    if (this.client && !this.client.destroyed) this.client.write(JSON.stringify({ type: on ? 'duck' : 'restore' }) + '\n')
  }

  stop() {
    this.stopWatcher()
    this.client?.destroy()
    this.server?.close()
    this.server = null
  }

  private accept(sock: Socket) {
    this.client?.destroy()
    this.client = sock
    this.spotWheel = true
    this.stopWatcher()
    let buf = ''
    sock.on('data', (chunk) => {
      buf += chunk.toString('utf8')
      let nl = buf.indexOf('\n')
      while (nl >= 0) {
        const line = buf.slice(0, nl).trim()
        buf = buf.slice(nl + 1)
        this.readLine(line, 'spotwheel')
        nl = buf.indexOf('\n')
      }
    })
    sock.on('close', () => {
      if (this.client === sock) { this.client = null; this.spotWheel = false; this.ensureFallback() }
    })
  }

  private readLine(line: string, source: NowPlaying['source']) {
    if (!line || this.paused) return
    try {
      const now = parseNowPlaying(JSON.parse(line), source)
      if (!now) return
      this.last = now
      this.onChange(now)
    } catch { /* ignore a partial line */ }
  }

  private ensureFallback() {
    if (this.paused || this.spotWheel || this.watcher || process.platform !== 'win32') return
    if (!existsSync(this.scriptPath)) return
    const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', this.scriptPath], { windowsHide: true })
    this.watcher = child
    let buf = ''
    child.stdout?.on('data', (chunk) => {
      buf += chunk.toString('utf8')
      let nl = buf.indexOf('\n')
      while (nl >= 0) {
        this.readLine(buf.slice(0, nl).trim(), 'apex')
        buf = buf.slice(nl + 1)
        nl = buf.indexOf('\n')
      }
    })
    child.on('exit', () => { if (this.watcher === child) this.watcher = null })
  }

  private stopWatcher() {
    if (!this.watcher) return
    this.watcher.kill()
    this.watcher = null
  }
}

export function spotifyWatchScript(resources: string, appPath: string): string {
  const packed = join(resources, 'spotify-watch.ps1')
  if (existsSync(packed)) return packed
  return join(appPath, 'resources', 'spotify-watch.ps1')
}
