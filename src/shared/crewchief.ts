// Crew Chief (CrewChiefV4) game ids accepted by `CrewChiefV4.exe -game`.
// last_game_definition is the setting Crew Chief saves; *_install_path is what its plugin installer reads.

export interface CrewChiefGame {
  id: string
  name: string
  /** user.config setting for this sim's install folder, when Crew Chief has one. */
  pathKey?: string
}

export const CREW_CHIEF_GAMES: CrewChiefGame[] = [
  { id: 'ASSETTO_64BIT', name: 'Assetto Corsa', pathKey: 'acs_install_path' },
  { id: 'ACC', name: 'Assetto Corsa Competizione' },
  { id: 'ASSETTO_EVO', name: 'Assetto Corsa EVO' },
  { id: 'AMS2', name: 'Automobilista 2' },
  { id: 'RF2', name: 'rFactor 2', pathKey: 'rf2_install_path' },
  { id: 'LMU', name: 'Le Mans Ultimate' },
  { id: 'IRACING', name: 'iRacing' },
  { id: 'RACE_ROOM', name: 'RaceRoom' },
  { id: 'PCARS2', name: 'Project CARS 2' },
  { id: 'F1_2023', name: 'F1 2023' },
  { id: 'DIRT_2', name: 'DiRT Rally 2.0' },
  { id: 'PMR', name: 'Project Motor Racing' }
]

export const crewChiefGame = (id: string | undefined): CrewChiefGame | undefined => CREW_CHIEF_GAMES.find((g) => g.id === id)

/** Crew Chief messages_volume tops out at 1. Boost above that raises TTS and spotter scale past their defaults. */
export const clampCrewChiefBoost = (n: number) => (Number.isFinite(n) ? Math.max(1, Math.min(2, n)) : 1)
export function crewChiefBoostUpdates(boost: number): Record<string, string> {
  const b = clampCrewChiefBoost(boost)
  const round = (n: number) => String(Math.round(n * 10) / 10)
  return { messages_volume: '1', tts_volume_boost: round(2 * b), spotter_volume_boost: round(b) }
}

const esc = (v: string) => v.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>')

/** Set named string settings inside a Crew Chief user.config. Unknown files are returned unchanged. */
export function patchCrewChiefConfig(xml: string, updates: Record<string, string>): string {
  if (!/<\?xml|<configuration|<userSettings/i.test(xml)) return xml
  let out = xml
  for (const [name, value] of Object.entries(updates)) {
    if (!/^[a-z0-9_]+$/i.test(name)) continue
    const safe = esc(value)
    const re = new RegExp(`(<setting\\s+name="${name}"[^>]*>\\s*<value>)[\\s\\S]*?(</value>)`, 'i')
    if (re.test(out)) out = out.replace(re, `$1${safe}$2`)
    else {
      const block = `      <setting name="${name}" serializeAs="String">\n        <value>${safe}</value>\n      </setting>\n    `
      out = out.replace(/<\/[^>]+\.Properties\.Settings>/, block + '$&')
    }
  }
  return out
}

/** Last token Crew Chief uses when it parses "First Last". */
export function usableName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  return parts[parts.length - 1].replace(/[^A-Za-z'-]/g, '')
}

/** raw:usable lines for additional_names.txt. Full name and last name both map to the spoken name. */
export function nameMappings(names: string[]): string[] {
  const lines: string[] = []
  const seen = new Set<string>()
  for (const raw of names) {
    const n = raw.trim()
    if (!n) continue
    const usable = usableName(n)
    if (!usable) continue
    const add = (rawName: string) => {
      const key = rawName.toLowerCase()
      if (seen.has(key)) return
      seen.add(key)
      lines.push(`${rawName}:${usable}`)
    }
    add(n)
    if (usable.toLowerCase() !== n.toLowerCase()) add(usable)
  }
  return lines
}
