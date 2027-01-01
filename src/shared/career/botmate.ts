// BotMate (CSP Lua app by ECAR Tracks, v0.9) for endurance races: pure helpers shared by the main process and the UI.
//
// Sources (BotMate 0.90 archive supplied by Smokey, 1 Jan 2027):
//  • manifest.ini: VERSION = 0.9.
//  • Hotkeys.ini: AUTOPILOTKEY=G, APPITKEY=H, CONTROLLERNUMB=4, BUTTONAP=1, BUTTONPIT=2. Its comment says the built-in
//    defaults (used when a key is missing) are K for autopilot and J for the AI pit-in.
//  • keysref.ini: key names → Windows virtual-key codes (G=71, H=72, K=75, J=74 …).
//  • BotMate.lua: reads those files; "AP Enabled" checkbox / autopilot key toggles physics.setCarAutopilot;
//    "Pit Now" checkbox / pit key calls physics.setAIPitStopRequest. When the AI is stopped in the pit lane after a
//    "Pit Now" request, the app turns the autopilot off itself.
//  • BotMate page (overtake.gg/downloads/botmate-csp-required.62750): needs CSP and "Use Extended Physics"; for more than
//    one AI stint in a row use Weekend mode and, in Practice or Qualifying, send the AI to the pits once and enable AP
//    again so it learns the pit exit; for endurance enable CSP New AI Behaviour "get back to the race after going to the
//    pits" (new_behaviour.ini [AI_RACE_RETIREMENT] REJOIN=1). The track must allow Lua apps to use the physics API.

export const BOTMATE_APP_ID = 'BotMate'
export const BOTMATE_FILES = ['BotMate.lua', 'manifest.ini', 'Hotkeys.ini', 'keysref.ini'] as const
/** Series whose rounds are endurance races for BotMate. */
export const BOTMATE_ENDURANCE_SERIES: readonly string[] = ['endurance']
export const isBotMateEnduranceSeries = (series: string | null | undefined) => !!series && BOTMATE_ENDURANCE_SERIES.includes(series)

/** Practice session put in front of an endurance race (weekend mode), minutes. */
export const BOTMATE_PRACTICE_MIN = 25

export interface BotMateHotkeys { autopilotKey: string; pitKey: string; controller: number; controllerApButton: number; controllerPitButton: number }

const iniValue = (text: string, section: string, key: string): string | null => {
  let cur = ''
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const m = /^\[(.+)\]$/.exec(line)
    if (m) { cur = m[1].trim().toUpperCase(); continue }
    if (!line || line.startsWith(';') || line.startsWith('--')) continue
    const i = line.indexOf('=')
    if (i > 0 && cur === section.toUpperCase() && line.slice(0, i).trim().toUpperCase() === key.toUpperCase()) return line.slice(i + 1).trim()
  }
  return null
}

/** Hotkeys as BotMate.lua reads them: Hotkeys.ini values, else its built-in defaults K / J. */
export function parseBotMateHotkeys(hotkeysIni: string | null): BotMateHotkeys {
  const t = hotkeysIni ?? ''
  const n = (v: string | null, d: number) => { const x = Number(v); return v != null && Number.isFinite(x) ? x : d }
  return {
    autopilotKey: iniValue(t, 'HOTKEYS', 'AUTOPILOTKEY') || 'K',
    pitKey: iniValue(t, 'HOTKEYS', 'APPITKEY') || 'J',
    controller: n(iniValue(t, 'CONTROLLER', 'CONTROLLERNUMB'), 1),
    controllerApButton: n(iniValue(t, 'CONTROLLER', 'BUTTONAP'), 1),
    controllerPitButton: n(iniValue(t, 'CONTROLLER', 'BUTTONPIT'), 2)
  }
}

export const BOTMATE_PHYSICS_NOTE = 'Physics access: for endurance sessions Apex edits the track surfaces.ini before launch (WAV_PITCH=extended-0 in [SURFACE_0], plus the BotMate [_SCRIPTING_PHYSICS] and [_EXTRA_PERMISSIONS] lines), after backing it up to Documents\\ApexCareerSim_Backups\\botmate-surfaces. The original is put back when AC closes. Tracks that keep their data packed (data.acd, no surfaces.ini) are skipped, and the launch message says so.'

export function botMateGuidance(h: BotMateHotkeys): string[] {
  return [
    `Weekend mode: this endurance race starts with a ${BOTMATE_PRACTICE_MIN}-minute Practice session. In Practice, hand the car to the AI, let it drive at least a third of the lap, then send it to the pits (${h.pitKey} or "Pit Now"). When it has stopped in the pits, turn the autopilot on again (${h.autopilotKey} or "AP Enabled") so it learns the pit exit.`,
    `Hand over to the AI teammate: tick "AP Enabled" in the BotMate window, or press ${h.autopilotKey}.`,
    `Send the AI to the pits for a handover: tick "Pit Now", or press ${h.pitKey}. When the AI has stopped in the pit lane, BotMate turns the autopilot off and shows "Autopilot turned off".`,
    `Take back control: untick "AP Enabled" or press ${h.autopilotKey} again. You can also take over in the middle of a lap.`,
    'Set tyres and fuel yourself in the pit menu: the AI does not choose them and waits for you.',
    'After an AI pit stop, turn "AP Enabled" on again if the AI should keep racing.',
    `Controller: BotMate uses controller ${h.controller}, button ${h.controllerApButton} for the autopilot and button ${h.controllerPitButton} for the pit request (Hotkeys.ini).`,
    'The shortcuts sometimes do not work while the BotMate window is minimised; the checkboxes always work.',
    BOTMATE_PHYSICS_NOTE
  ]
}

export interface BotMateStatus {
  acRoot: string | null
  installed: boolean
  version: string | null
  hotkeys: BotMateHotkeys
  csp: { present: boolean; version: string | null; build: number | null }
  extendedPhysics: boolean | null
  rejoin: boolean | null
  physicsAccess: 'surfaces'
}

/** Clear launch message for an endurance session. */
export function botMateLaunchMessage(s: BotMateStatus): string {
  const parts: string[] = []
  if (!s.acRoot) parts.push('Assetto Corsa folder not found, so BotMate could not be checked.')
  else if (!s.installed) parts.push('BotMate is not installed in apps\\lua\\BotMate. Install it from your own BotMate download to use the AI teammate.')
  else parts.push(`BotMate ${s.version ?? '(version unknown)'} is installed.`)
  if (!s.csp.present) parts.push('Custom Shaders Patch was not found. BotMate needs CSP.')
  else parts.push(`CSP ${s.csp.version ?? '?'}${s.csp.build != null ? ` (build ${s.csp.build})` : ''} found. BotMate's author tested it on CSP 1.80.326, so it is not confirmed on this version.`)
  if (s.extendedPhysics === false) parts.push('CSP "Use Extended Physics" is off; BotMate needs it on.')
  return parts.join(' ')
}
