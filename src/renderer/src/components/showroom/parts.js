// Colour-picker categories for KN5 meshes. Match material and mesh names only.
// Parent names are ignored: a screw under plateeu_a is not a plate, and a bumper
// parent must not turn body livery into trim.

export function partBlob(mesh) {
  const bits = []
  const mat = mesh?.material
  if (mat?.name) bits.push(mat.name)
  if (mesh?.name) bits.push(mesh.name)
  return bits.join(' ').toLowerCase()
}

function materialName(mesh) {
  return String(mesh?.material?.name || '').toLowerCase()
}

function meshName(mesh) {
  return String(mesh?.name || '').toLowerCase()
}

function shaderName(mesh) {
  return String(mesh?.material?.shader || mesh?.userData?.shader || '').toLowerCase()
}

function textureName(mesh) {
  const raw = mesh?.userData?.diffuse || mesh?.material?.map?.name || ''
  return String(raw).split(/[\\/]/).pop().toLowerCase()
}

const INTERIOR = /(^|[^a-z0-9])int([^a-z0-9]|$)|interior|cockpit|cabin|headliner|carpet|seatbelt|(^|[^a-z0-9])seats?([^a-z0-9]|$)|dashboard|(^|[^a-z0-9])dash([^a-z0-9]|$)|suede|leather|doorcard|dashpad|dashstructure|interni|abitacolo|selleria|(^|[^a-z0-9])pelle([^a-z0-9]|$)/
const BODY = /body[_ ]?paint|car[_ ]?paint|carpaint|bodypaint|body_shell|body_colou?r|body_diffuse|body_gt|car_body|wccarbody|carbody|paintjob|carrozzeria|carrosserie|vernice|ext_body(?!_frame)|(^|[^a-z0-9])livery([^a-z0-9]|$)|livrea|(^|[^a-z0-9])paint([^a-z0-9]|$)|body_a|doorlf|doorrf|doorlr|doorrr|bonnet|boot_top|boot_base|(^|[^a-z0-9])skin[_ ]?\d+|(^|[^a-z0-9])body([^a-z0-9]|$)|car_chassis|mat_carpaint|^skin$/
const ALLOY = /(^|[^a-z0-9])(rim|rims|alloy|alloys)([^a-z0-9]|$)|wheel_disk|brake.?dis[ck]|discofreno|(^|[^a-z0-9])discs?([^a-z0-9]|$)|(^|[^a-z0-9])wheels?([^a-z0-9]|$)|cerchion[ei]|cerchi|(^|[^a-z0-9])felge|(^|[^a-z0-9])jante/
const CALIPER = /caliper|pinza|pinze|brake.?calip|brake.?claw|brakeclaw/
const TRIM = /trim|plastic|plastica|carbon|chrome|cromato|grill|grille|griglia|skirt|arch|splitter|aero|surround|frame|bumper|mirror|vinyl|cage|black_?glass|window_black|(^|[^a-z0-9])rubber([^a-z0-9]|$)/
const LIGHT = /light|lamp|reflector|lens|taillight|headlight|foglight|fanali|(^|[^a-z])luci([^a-z]|$)/
const PLATE = /plate_d|plate_nm|plate_atlas|plate_base|ext_plate|num(?:ber)?[_ ]?plate|(^|[^a-z])plate([^a-z]|$)|targa|license/
const TYRE = /(^|[^a-z])(tyre|tire|gomma)([^a-z]|$)/
const GLASS = /(^|[^a-z])glass|window|windscreen|windshield|windsheild|rearglass|(^|[^a-z])gls_|vetro|cristal/
const FRAME = /black_?glass|window_black|body_frame|ext_body_frame|window.?frame|windscreen.?frame|rear.?window.?surround/
const CABIN_SKIP = /gauge|dial|needle|display|cluster|rpm|speedo|tach|tacho|knob|button|switch|clock|steer|(^|[^a-z0-9])sw_|steering|quick_release|paddle|stalk|mirror|badge|chrome|speaker|electronics|symbol|int_metal|int_chrome|volante/
const LIGHT_GLASS = /headlight|taillight|fog|gauge|dial|light|fanali|sidemarker|detail_glass|glassltl|glassrtl|glass_headlight/
const PAINT_SHADER = /damage_dirt/
const PAINT_MAP = /car[_-]?paint|body[_-](paint|colou?r|diffuse|ao)|ao_body|skin[_-]?base|skin[_-]?\d+|skin_ao|chassis_colou?r|livery|livrea|paintjob|(^|[^a-z])paint([^a-z]|$)|car_chassis|(^|[^a-z])body\.(dds|png|jpe?g)$/
const GENERIC_MAP = /^(black|grey|gray|white|null|dark|blank|metal_detail|pure_black|black_glass)(\.|$)/i
const NON_PAINT_MAP = /glass|window|rim|tyre|tire|plate|interior|cockpit|seat|leather|mirror|light|lamp|disc|disk/i

function isBodyPaint(mesh) {
  const mat = materialName(mesh)
  const meshN = meshName(mesh)
  const shader = shaderName(mesh)
  const tex = textureName(mesh)
  if (BODY.test(mat) || BODY.test(meshN) || mat === 'skin') return true
  if (PAINT_SHADER.test(shader) && !INTERIOR.test(mat) && !GLASS.test(mat + ' ' + meshN) && !LIGHT.test(mat)) return true
  if (tex && PAINT_MAP.test(tex) && !INTERIOR.test(mat) && !TRIM.test(mat) && !GLASS.test(mat) && !LIGHT.test(mat) && !ALLOY.test(mat) && !CALIPER.test(mat)) return true
  return false
}

/** One category per mesh: plate, calipers, tyre, glass, interior, alloys, exterior, trim, or skip. */
export function classifyPart(mesh) {
  const n = partBlob(mesh)
  if (!n && !textureName(mesh) && !shaderName(mesh)) return 'skip'
  if (PLATE.test(n) && !/screw|bolt|metal/.test(n)) return 'plate'
  if (/defrost/.test(n)) return 'skip'
  if (/exhaust|akrapovic|muffler|silencer|scarico/.test(n)) return 'skip'
  if (/fiberglass|fibre.?glass/.test(n)) return 'exterior'
  if (/painted.?metal/.test(n) && !/black|gray|grey/.test(n)) return 'exterior'
  if (CALIPER.test(n)) return 'calipers'
  if (FRAME.test(n)) return 'trim'
  if (LIGHT.test(n) || (LIGHT_GLASS.test(n) && GLASS.test(n))) return 'skip'
  if (GLASS.test(n) && !/black_?glass/.test(n)) return 'glass'
  // Painted shells keep Exterior even when the mesh sits under a cockpit node.
  if (isBodyPaint(mesh) && !INTERIOR.test(materialName(mesh))) return 'exterior'
  if (INTERIOR.test(n)) return CABIN_SKIP.test(n) ? 'skip' : 'interior'
  if (TYRE.test(n) && !/steer|sw_|int_/.test(n)) return 'tyre'
  if (ALLOY.test(n) && !/steer|sw_|st_wheel|steering/.test(n)) return 'alloys'
  if (/rim|wheel|cerchi|disc|disk/i.test(textureName(mesh)) && !TYRE.test(n) && !CALIPER.test(n) && !/steer|sw_|st_wheel|steering/.test(n)) return 'alloys'
  if (BODY.test(n) || isBodyPaint(mesh)) return 'exterior'
  if (TRIM.test(n)) return 'trim'
  if (/undercarriage|collider|chassis|screw|bolt|sottoscocca/.test(n)) return 'skip'
  return 'skip'
}

export function matchesCategory(mesh, category) {
  return classifyPart(mesh) === category
}

const GENERIC = GENERIC_MAP

/** Whether a diffuse map can be tinted for one colour category. */
export function keepCategoryMap(category, owners, mapName) {
  const name = String(mapName || '')
  if (!name || /^null\./i.test(name)) return false
  const others = [...(owners || [])].filter((cat) => cat !== category)
  if (!others.length) return true
  if (GENERIC.test(name) && category !== 'exterior') return false
  if (category === 'interior') return false
  if (category === 'exterior') {
    if (others.every((cat) => cat === 'skip' || cat === 'trim' || cat === 'plate')) return true
    return !NON_PAINT_MAP.test(name)
  }
  if (category === 'trim' || category === 'alloys' || category === 'calipers' || category === 'glass' || category === 'plate') {
    return others.every((cat) => cat === 'skip')
  }
  return false
}

function collectOwners(meshes) {
  const owners = new Map()
  const rows = []
  for (const mesh of meshes) {
    const name = mesh.userData?.diffuse || mesh.userData?.paint?.map?.name || mesh.material?.map?.name
    if (!name) continue
    const key = String(name).split(/[\\/]/).pop()
    const cat = classifyPart(mesh)
    const lower = key.toLowerCase()
    if (!owners.has(lower)) owners.set(lower, new Set())
    owners.get(lower).add(cat)
    rows.push({ key, lower, cat, mesh })
  }
  return { owners, rows }
}

/** Diffuse texture file names used by meshes in one colour category. */
export function categoryMaps(root, category) {
  const meshes = []
  root?.traverse?.((mesh) => {
    if (mesh?.isMesh) meshes.push(mesh)
  })
  const { owners, rows } = collectOwners(meshes)
  const maps = new Map()
  for (const row of rows) {
    if (row.cat !== category) continue
    if (!keepCategoryMap(category, owners.get(row.lower), row.key)) continue
    if (!maps.has(row.lower)) maps.set(row.lower, row.key)
  }
  return [...maps.values()]
}

export function paintMapName(name) {
  return PAINT_MAP.test(String(name || '')) && !GENERIC.test(String(name || ''))
}
