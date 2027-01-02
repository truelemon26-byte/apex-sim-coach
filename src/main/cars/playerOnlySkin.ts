// Showroom colours, alloys and CSP extras belong on the player's car only.
// They are written into skins/apex_player, never into a shared factory skin that AI cars also use.
import { promises as fs, existsSync } from 'fs'
import { join } from 'path'
import { applyCustomSkin, readCustomSkin, type CustomSkinSpec } from './customSkin'
import { restoreSkin } from './showroom'

export const PLAYER_SKIN = 'apex_player'

const CSP = `; Written by Apex Career Sim. Loaded only with the apex_player skin.
; AI cars on the same model keep their own skin folders and never read this file.
[ABOUT]
AUTHOR=Apex Career Sim
`

async function copySkin(from: string, to: string): Promise<void> {
  await fs.mkdir(to, { recursive: true })
  for (const name of await fs.readdir(from)) {
    if (name === '.apex-skin-backup' || name.startsWith('.')) continue
    const src = join(from, name)
    const st = await fs.stat(src)
    if (st.isDirectory()) continue
    await fs.copyFile(src, join(to, name))
  }
}

/** Put factory skins back if an older build tinted them, then bake the custom look into apex_player only. */
export async function isolatePlayerSkin(carRoot: string, requestedSkin: string | null | undefined): Promise<string | null> {
  if (!requestedSkin) return requestedSkin ?? null
  const source = requestedSkin === PLAYER_SKIN ? 'default' : requestedSkin
  const sourceDir = join(carRoot, 'skins', source)
  const playerDir = join(carRoot, 'skins', PLAYER_SKIN)
  // Clean a factory skin that a previous build recoloured in place.
  if (existsSync(join(sourceDir, '.apex-skin-backup'))) await restoreSkin(sourceDir)
  const spec = (await readCustomSkin(playerDir)) ?? (existsSync(sourceDir) ? await readCustomSkin(sourceDir) : null)
  if (!spec?.tints && !spec?.alloy) return requestedSkin === PLAYER_SKIN ? source : requestedSkin
  if (!existsSync(sourceDir) && !existsSync(playerDir)) return requestedSkin
  if (existsSync(sourceDir)) await copySkin(sourceDir, playerDir)
  await fs.writeFile(join(playerDir, 'ext_config.ini'), CSP)
  const baked: CustomSkinSpec = { ...spec, skin: PLAYER_SKIN }
  await applyCustomSkin(carRoot, PLAYER_SKIN, baked)
  return PLAYER_SKIN
}

/** After the race, factory skins stay clean. The player skin is left in place for the next launch. */
export async function restoreFactorySkins(carRoot: string): Promise<void> {
  const root = join(carRoot, 'skins')
  if (!existsSync(root)) return
  for (const name of await fs.readdir(root)) {
    if (name === PLAYER_SKIN) continue
    const dir = join(root, name)
    if (existsSync(join(dir, '.apex-skin-backup'))) await restoreSkin(dir)
  }
}
