// v1.5.7 driver-name database for the ElevenLabs race engineer (request: "Give the eleven labs voice a database of names to record
// saying and allow it to read the name entered in the driver profile").
//
// Each entry is the written name plus how to say it: a respelling the ElevenLabs voice reads correctly (ElevenLabs takes plain text, so
// pronunciation is steered by spelling it the way it sounds). The player's own name comes from the Driver Profile; a custom
// pronunciation typed in Settings → Voice always wins over the database.
export type NameKind = 'first' | 'surname' | 'nickname'
export interface NameEntry { name: string; say: string; kind: NameKind }

const plain = (kind: NameKind, list: string) => list.split(',').map((n) => n.trim()).filter(Boolean).map((name) => ({ name, say: name, kind }))
const hinted = (kind: NameKind, list: [string, string][]) => list.map(([name, say]) => ({ name, say, kind }))

/** Common first names (spelt as said). */
const FIRST = plain('first', 'Liam,Oliver,Jack,Harry,George,Noah,Charlie,Jacob,Alfie,Freddie,Oscar,Leo,Logan,Archie,Theo,Thomas,James,Joshua,William,Henry,Daniel,Samuel,Max,Lewis,Ryan,Adam,Ben,Callum,Connor,Dylan,Ethan,Finley,Gary,Jamie,Jordan,Kyle,Luke,Mark,Matt,Michael,Nathan,Owen,Paul,Reece,Rob,Scott,Sam,Steve,Tom,Tyler,Will,Olivia,Amelia,Isla,Ava,Emily,Sophie,Grace,Lily,Freya,Ella,Mia,Chloe,Jessica,Ruby,Evie,Poppy,Holly,Megan,Lucy,Hannah,Katie,Laura,Rachel,Sarah,Zoe,Priya,Ana,Sofia,Lena,Marcus,Felix,Jonah,Kenji,Dario,Tommy,Alex,Chris,Danny,Kev,Dave,Andy,Neil,Craig,Darren,Wayne,Lee,Carl,Dean,Shane,Ricky,Nico,Lando,Valtteri,Fernando,Sebastian,Kimi,Ayrton,Nigel,Jenson,Damon,Colin,Richard')
/** Names a text-to-speech voice tends to get wrong, with the respelling that sounds right. */
const HINTED_FIRST = hinted('first', [
  ['Niamh', 'Neev'], ['Siobhan', 'Shiv-awn'], ['Aoife', 'Ee-fa'], ['Saoirse', 'Seer-sha'], ['Caoimhe', 'Kee-va'], ['Sinead', 'Shin-ayd'], ['Ciara', 'Keer-ah'], ['Roisin', 'Ro-sheen'], ['Grainne', 'Grawn-ya'],
  ['Eoin', 'Owen'], ['Oisin', 'Usheen'], ['Cian', 'Kee-an'], ['Padraig', 'Paw-drig'], ['Ruairi', 'Roo-ree'], ['Tadhg', 'Tige'], ['Darragh', 'Darra'], ['Ciaran', 'Keer-un'],
  ['Eilidh', 'Ay-lee'], ['Ailsa', 'Ail-sa'], ['Mhairi', 'Vah-ree'], ['Iain', 'Ee-an'], ['Hamish', 'Hay-mish'], ['Ruaridh', 'Roo-ree'], ['Lachlan', 'Lock-lan'],
  ['Rhys', 'Reece'], ['Dafydd', 'Dav-ith'], ['Siân', 'Shahn'], ['Sian', 'Shahn'], ['Gethin', 'Geth-in'], ['Cerys', 'Kerris'], ['Ieuan', 'Yai-an'], ['Llyr', 'Hleer'],
  ['Joaquin', 'Wah-keen'], ['Xavier', 'Zay-vee-er'], ['Jose', 'Ho-zay'], ['Javier', 'Ha-vee-air'], ['Jesus', 'Hay-soos'], ['Sergio', 'Sair-hee-oh'], ['Charles', 'Charles'],
  ['Kimi', 'Kimmy'], ['Mika', 'Mee-ka'], ['Jari-Matti', 'Yari Matti'], ['Juha', 'Yoo-ha'], ['Yuki', 'Yoo-kee'], ['Kenji', 'Ken-jee'], ['Zhou', 'Joe'], ['Guanyu', 'Gwan-yoo'],
  ['Esteban', 'Ess-teh-ban'], ['Pierre', 'Pee-air'], ['Jean', 'Zhon'], ['Théo', 'Tay-oh'], ['Thierry', 'Tee-airy'], ['Sébastien', 'Seh-bass-tee-en'], ['Andrea', 'An-dray-ah'], ['Giacomo', 'Jack-oh-mo'],
  ['Chloé', 'Klo-ay'], ['Zoë', 'Zoe-ee'], ['Naomh', 'Neev'], ['Ffion', 'Fee-on'], ['Seren', 'Seh-ren'], ['Maëlle', 'Mah-el'], ['Søren', 'Sur-en'], ['Bjørn', 'Byurn'], ['Mateusz', 'Mat-eh-oosh'],
  ['Wojciech', 'Voy-chek'], ['Krzysztof', 'Kshish-tof'], ['Łukasz', 'Woo-kash'], ['Siddharth', 'Sid-art'], ['Aarav', 'Ah-rav'], ['Arjun', 'Ar-joon'], ['Saanvi', 'Saan-vee'], ['Oluwaseun', 'Oh-loo-wah-shay-oon'], ['Chidi', 'Chee-dee']
])
/** Surnames from the career's rival pool (said as written) and a few that need a hint. */
const SURNAMES = [...plain('surname', 'Vance,Halden,Krell,Ruiz,Reid,Doyle,Brandt,Marchetti,Pryce,Arai,Vos,Hale,Fenwick,Conti,Lund,Gate,Hamilton,Russell,Norris,Button,Mansell,Hill,Coulthard,McRae,Brundle'),
  ...hinted('surname', [['Verstappen', 'Ver-stappen'], ['Leclerc', 'Luh-clair'], ['Räikkönen', 'Rye-kon-en'], ['Häkkinen', 'Hack-in-en'], ['Bottas', 'Bot-tass'], ['Ocon', 'Oh-con'], ['Gasly', 'Gas-lee'], ['Sainz', 'Sines'], ['Tsunoda', 'Tsoo-no-da'], ['Albon', 'Al-bon'], ['Senna', 'Senna'], ['Prost', 'Prost'], ['Loeb', 'Lurb'], ['Ogier', 'Oh-zhee-ay'], ['Kankkunen', 'Kan-koo-nen']])]
/** Motorsport nicknames and callsigns. */
const NICKNAMES = [...plain('nickname', 'Smokey,Skunk,Ace,Maverick,Flash,Iceman,Turbo,Rocket,Sparky,Lemon,Gaz,Daz,Baz,Jonny,Mad Max,Hammer,Bullet,Ghost,Viper,Blaze,Nitro,Chief,Doc,Rookie,Champ,Boss,Legend,Wolf,Falcon,Hawk,Spike,Tank,Duke,Kid,Red,Blue,Shadow,Storm,Thunder,Lightning,Apex,Slick,Smudge,Taz,Gonzo'),
  ...hinted('nickname', [['The Professor', 'The Professor'], ['Honey Badger', 'Honey Badger'], ['Smokey Skunk', 'Smokey Skunk'], ['Lemon26', 'Lemon twenty-six'], ['Mr. Monaco', 'Mister Monaco']])]

export const NAME_DB: NameEntry[] = (() => {
  const seen = new Set<string>()
  return [...HINTED_FIRST, ...FIRST, ...SURNAMES, ...NICKNAMES].filter((e) => { const k = e.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })
})()
export const nameSlug = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
/** Clip id for a database name. Colliding slugs (Siân/Sian, Théo/Theo) get a spoken-form suffix. */
export function nameClipId(entry: NameEntry, taken: Set<string>): string {
  let id = 'name.' + nameSlug(entry.name)
  if (taken.has(id)) id = `${id}-${nameSlug(entry.say)}`
  if (taken.has(id)) id = `${id}-${taken.size}`
  taken.add(id)
  return id
}
export function nameClipIds(): Map<string, string> {
  const taken = new Set<string>()
  const map = new Map<string, string>()
  for (const n of NAME_DB) map.set(n.name, nameClipId(n, taken))
  return map
}
export const lookupName = (name: string): NameEntry | null => { const k = name.trim().toLowerCase(); return NAME_DB.find((e) => e.name.toLowerCase() === k) ?? null }

/** How the engineer says a name: the custom pronunciation, else the database hint, else each word looked up, else as written. */
export function spokenName(name: string, custom: Record<string, string> = {}): string {
  const n = name.trim().replace(/\s+/g, ' ')
  if (!n) return ''
  const own = Object.entries(custom).find(([k]) => k.trim().toLowerCase() === n.toLowerCase())?.[1]
  if (own?.trim()) return own.trim()
  const hit = lookupName(n)
  if (hit) return hit.say
  return n.split(' ').map((w) => lookupName(w)?.say ?? w).join(' ')
}
/**
 * The name the engineer calls the player by: a nickname as a whole (e.g. "Smokey Skunk" → "Smokey"), else the first name of the
 * Driver Profile name. Empty profile name = no name (lines read naturally without it).
 */
export function callName(profileName: string | null | undefined): string {
  const n = (profileName ?? '').trim().replace(/\s+/g, ' ')
  if (!n) return ''
  const first = n.split(' ')[0]
  // a multi-word nickname is said whole ("Mad Max"), unless its first word is a nickname itself ("Smokey Skunk" -> "Smokey")
  if (lookupName(n)?.kind === 'nickname' && n.includes(' ') && lookupName(first)?.kind !== 'nickname') return n
  return first
}
