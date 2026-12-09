import type { Settings } from '@shared/types'

export interface SimGuide { id: string; name: string; transport: string; status: 'decoder-tested' | 'untested-windows'; steps: string[]; notes?: string }

export function simGuides(s: Settings): SimGuide[] {
  return [
    { id: 'iracing', name: 'iRacing', transport: 'Shared memory (irsdk)', status: 'untested-windows', steps: [
      'Nothing to configure — iRacing always publishes live telemetry via shared memory while you are in the car.',
      'Start Apex before or after iRacing; it is detected automatically from the running process.',
      'For post-session analysis, enable disk telemetry in-car with Alt+L and import the .ibt from Documents\\iRacing\\telemetry via Sessions → Import .ibt.'
    ] },
    { id: 'acc', name: 'Assetto Corsa Competizione', transport: 'Shared memory (acpmf_*)', status: 'untested-windows', steps: [
      'No settings needed — ACC exposes physics/graphics/static shared memory automatically.',
      'Drive any session; Apex picks up ACC within a second of leaving the pits.'
    ], notes: 'The ACC broadcasting UDP API is not required.' },
    { id: 'ac', name: 'Assetto Corsa (original)', transport: 'Shared memory (acpmf_*)', status: 'untested-windows', steps: ['No settings needed — uses the same shared memory layout as ACC.', 'Content Manager users: leave “Shared memory” enabled (default).'] },
    { id: 'rf2', name: 'rFactor 2 / Le Mans Ultimate', transport: 'Shared memory plugin', status: 'untested-windows', steps: [
      'Install rF2SharedMemoryMapPlugin64.dll (TheIronWolf, GitHub “rF2SharedMemoryMapPlugin”) into <game>\\Bin64\\Plugins. LMU ships with it in recent builds.',
      'In the game: Settings → Plugins (or edit UserData\\player\\CustomPluginVariables.JSON) and set the plugin “ Enabled” to 1.',
      'Restart the game. Apex reads $rFactor2SMMP_Telemetry$ and $rFactor2SMMP_Scoring$.'
    ] },
    { id: 'ams2', name: 'Automobilista 2 / Project CARS 2', transport: 'Shared memory (PCars2 format)', status: 'untested-windows', steps: [
      'Options → System → Shared Memory: set to “Project CARS 2”.',
      'Restart the session. Apex reads $pcars2$ shared memory (version 14 layout).'
    ] },
    { id: 'f1', name: 'EA F1 23 / 24 / 25', transport: `UDP :${s.ports.f1}`, status: 'decoder-tested', steps: [
      'Settings → Telemetry Settings: UDP Telemetry = On, UDP Broadcast = Off.',
      `UDP IP Address = 127.0.0.1 (or this PC's IP if the game runs on a console), UDP Port = ${s.ports.f1}.`,
      'UDP Send Rate = 60 Hz, UDP Format = 2023 / 2024 / 2025 (match your game).'
    ] },
    { id: 'forza', name: 'Forza Motorsport / Forza Horizon 4–5', transport: `UDP :${s.ports.forza}`, status: 'decoder-tested', steps: [
      'Settings → Gameplay & HUD → scroll to “UDP Race Telemetry”.',
      `Data Out = On, Data Out IP Address = 127.0.0.1 (or this PC on Xbox), Data Out IP Port = ${s.ports.forza}.`,
      'Forza Motorsport (2023): Data Out Packet Format = “Car Dash”.'
    ] },
    { id: 'gt7', name: 'Gran Turismo 7 (PS4/PS5)', transport: `UDP :${s.ports.gt7} (heartbeat to :33739)`, status: 'decoder-tested', steps: [
      `Enter your PlayStation's IP in Settings (currently ${s.gt7Ip}). Find it on the console under Settings → Network → View Connection Status.`,
      'PC and PlayStation must be on the same network. Allow Apex through Windows Firewall (UDP 33740 inbound).',
      'No in-game setting is needed: Apex sends a heartbeat every few seconds and GT7 streams encrypted packets back, which are decrypted locally (Salsa20).'
    ] },
    { id: 'beamng', name: 'BeamNG.drive / Live for Speed', transport: `OutGauge UDP :${s.ports.outgauge}`, status: 'decoder-tested', steps: [
      'BeamNG: Options → Other → OutGauge support: enable, IP 127.0.0.1, port ' + s.ports.outgauge + '.',
      'Live for Speed: edit cfg.txt → OutGauge Mode 1, OutGauge IP 127.0.0.1, OutGauge Port ' + s.ports.outgauge + '.'
    ], notes: 'OutGauge has no position data; the map is dead-reckoned from speed.' },
    { id: 'dirt', name: 'DiRT Rally 2.0 / DiRT 4 / GRID (Codemasters legacy)', transport: `UDP :${s.ports.dirt}`, status: 'decoder-tested', steps: [
      'Edit Documents\\My Games\\DiRT Rally 2.0\\hardwaresettings\\hardware_settings_config.xml.',
      `Set <udp enabled="true" extradata="3" ip="127.0.0.1" port="${s.ports.dirt}" delay="1" />.`,
      'EA SPORTS WRC uses a newer configurable format that is not specifically supported yet.'
    ] }
  ]
}

export const WHEEL_ROTATION = [
  { car: 'Formula / single-seaters', deg: '360°', note: 'F1, F4, Formula Vee. Quick, direct steering.' },
  { car: 'GT3 / GT4 / LMP', deg: '480–540°', note: 'Most sims set this per car automatically — use “auto/900° + soft lock” where offered.' },
  { car: 'Road cars (MX-5, Porsche Cup)', deg: '540–900°', note: 'MX-5 Cup is ~540°; road cars up to 900°.' },
  { car: 'Rally', deg: '540–720°', note: 'Many rally cars run quick racks — ~540°.' },
  { car: 'Drift / trucks', deg: '900–1080°', note: 'Lots of lock needed.' }
]
