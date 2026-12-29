import * as THREE from 'three'
import { decodeDDS } from './dds.js'

const basename = name => name.split(/[\\/]/).pop().toLowerCase()
const decoder = new TextDecoder()

// Only native, unprotected KN5 v5/v6 files. Lengths are byte counts, not JS
// string lengths. Bound both individual records and cumulative allocations.
class Reader {
  constructor(buffer) {
    this.data = new DataView(buffer)
    this.pos = 0
  }
  check(ok, reason) {
    if (!ok) throw new Error('Invalid, encrypted or unsupported KN5 at byte ' + this.pos + ': ' + reason)
  }
  take(n) {
    const offset = this.pos
    this.check(n >= 0 && n <= this.data.byteLength - offset, 'truncated record')
    this.pos += n
    return offset
  }
  byte() { return this.data.getUint8(this.take(1)) }
  flag() {
    const b = this.byte()
    this.check(b <= 1, 'invalid flag')
    return b === 1
  }
  uint(limit = 0xffffffff) {
    const n = this.data.getUint32(this.take(4), true)
    this.check(n <= limit, 'count or index out of range')
    return n
  }
  float() {
    const f = this.data.getFloat32(this.take(4), true)
    this.check(Number.isFinite(f), 'non-finite value')
    return f
  }
  bytes(n) { return new Uint8Array(this.data.buffer, this.take(n), n) }
  string() { return decoder.decode(this.bytes(this.uint(4096))) }
}

function materialRecord(r) {
  const name = r.string(), shader = r.string(), blend = r.byte(), cutout = r.flag()
  r.check(blend <= 2, 'unknown material blend mode')
  r.uint() // depth mode
  const props = Object.create(null), maps = Object.create(null)
  for (let n = r.uint(512); n; n--) {
    const key = r.string()
    props[key] = r.float()
    r.take(36) // optional vec2, vec3 and vec4 fields
  }
  for (let n = r.uint(128); n; n--) {
    const key = r.string()
    r.uint() // sampler slot
    maps[key] = basename(r.string())
  }
  return { name, shader, blend, cutout, props, maps }
}

function readGeometry(r, skinned, counts) {
  if (skinned) {
    for (let n = r.uint(1024); n; n--) {
      r.string()
      r.take(64)
    }
  }
  const count = r.uint(65536)
  counts.vertices += count
  r.check(counts.vertices <= 5000000, 'too many vertices')
  const stride = skinned ? 76 : 44
  const start = r.take(count * stride)
  const pos = new Float32Array(3 * count), normals = new Float32Array(3 * count), uv = new Float32Array(2 * count)
  let normalCount = 0
  for (let i = 0, v = start; i < count; i++, v += stride) {
    for (let k = 0; k < 3; k++) {
      const p = r.data.getFloat32(v + k * 4, true)
      const n = r.data.getFloat32(v + 12 + k * 4, true)
      r.check(Math.abs(p) < 1e6 && Math.abs(n) < 10, 'invalid vertex')
      pos[i * 3 + k] = p
      normals[i * 3 + k] = n
    }
    const j = i * 3
    if (normals[j] || normals[j + 1] || normals[j + 2]) normalCount++
    // AC stores UVs in top-left texture space, commonly in negative V tiles.
    // Use repeat and no Y upload flip, including for PNGs and normal maps.
    const u = r.data.getFloat32(v + 24, true), t = r.data.getFloat32(v + 28, true)
    r.check(Math.abs(u) < 1e6 && Math.abs(t) < 1e6, 'invalid UV')
    uv[i * 2] = u
    uv[i * 2 + 1] = t
  }
  const n = r.uint(10000000)
  counts.triangles += n / 3
  r.check(n % 3 === 0 && counts.triangles <= 10000000, 'invalid triangle count')
  const first = r.take(n * 2), indices = new Uint16Array(n)
  for (let i = 0; i < n; i++) {
    const idx = r.data.getUint16(first + 2 * i, true)
    r.check(idx < count, 'invalid triangle index')
    indices[i] = idx
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  if (!normalCount) geometry.computeVertexNormals()
  else geometry.normalizeNormals()
  return geometry
}

function parse(buffer, notes) {
  const r = new Reader(buffer)
  r.check(decoder.decode(r.bytes(6)) === 'sc6969', 'missing signature')
  const version = r.uint()
  r.check(version === 5 || version === 6, 'expected version 5 or 6')
  if (version === 6) r.uint()
  const embedded = new Map(), records = [], meshes = []
  for (let n = r.uint(8192); n; n--) {
    r.uint() // texture activity flag
    const key = basename(r.string()), bytes = r.bytes(r.uint(268435456))
    if (bytes.length) embedded.set(key, bytes)
  }
  for (let n = r.uint(4096); n; n--) records.push(materialRecord(r))
  const counts = { nodes: 0, vertices: 0, triangles: 0, meshes: 0 }
  function node(depth, enabled) {
    r.check(++counts.nodes <= 50000 && depth < 96, 'excessive hierarchy')
    const kind = r.uint(3), name = r.string(), children = r.uint(50000), active = r.flag()
    r.check(kind > 0, 'unknown node type')
    const shown = enabled && active && !/^(?:RIM_BLUR|WHEEL_BLUR|TYRE_BLUR|COCKPIT_LR|STEER_LR)(?:_|$)/i.test(name)
    const group = new THREE.Group()
    group.name = name
    if (kind === 1) {
      // AC row-vector matrix storage maps directly to Matrix4.elements. Keep
      // nested transforms intact (especially WHEEL_*, SUSP_* and rim pivots).
      const e = group.matrix.elements
      for (let i = 0; i < 16; i++) e[i] = r.float()
      r.check(e.every(x => Math.abs(x) < 1e6) && Math.abs(e[15] - 1) < 0.01, 'invalid transform')
      group.matrixAutoUpdate = false
      group.matrix.decompose(group.position, group.quaternion, group.scale)
    } else {
      const shadow = r.flag(), visible = r.flag(), transparent = r.flag()
      const geo = readGeometry(r, kind === 3, counts)
      const id = r.uint(records.length - 1)
      r.uint() // layer
      let renderable = true
      if (kind === 2) {
        r.take(24) // LOD in/out, bounding sphere
        renderable = r.flag()
      } else {
        r.take(8)
        notes.add('Skinned surfaces shown in their static bind pose.')
      }
      if (shown && visible && renderable && geo.index.count) {
        const mesh = new THREE.Mesh(geo, null)
        mesh.name = name
        group.add(mesh)
        meshes.push({ mesh, id, transparent, shadow })
      }
    }
    for (let i = 0; i < children; i++) {
      const child = node(depth + 1, shown)
      if (child.children.length) group.add(child)
    }
    return group
  }
  const root = node(0, true)
  r.check(r.pos <= buffer.byteLength && meshes.length, 'unexpected end or no visible meshes')
  if (r.pos !== buffer.byteLength) notes.add('Trailing ' + (buffer.byteLength - r.pos) + ' bytes left unread.')
  counts.meshes = meshes.length
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root, true)
  const size = box.getSize(new THREE.Vector3())
  r.check(!box.isEmpty() && size.toArray().every(x => x > 0 && x <= 100) && [...box.min, ...box.max].every(x => Math.abs(x) < 1000), 'invalid car bounds')
  return { root, box, records, meshes, embedded, counts, version }
}

function textureSource(embedded, skins, notes, overrides) {
  const cache = new Map()
  let pixelsLeft = 88 * 1024 * 1024
  async function decode(bytes, name, normal) {
    let map
    if (bytes[0] === 68 && bytes[1] === 68 && bytes[2] === 83 && bytes[3] === 32) {
      const { pixels, width, height } = decodeDDS(bytes, !normal && /paint|skin|livery/i.test(name) ? 4096 : 1024, pixelsLeft)
      map = new THREE.DataTexture(pixels, width, height)
    } else {
      // Some .png entries are DDS and vice versa. Only pass recognized PNG
      // data to the browser; never turn file names from a car into URLs.
      if (bytes.length < 24 || new DataView(bytes.buffer, bytes.byteOffset).getUint32(0) !== 0x89504e47) throw new Error('unsupported image')
      const png = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      const w = png.getUint32(16), h = png.getUint32(20)
      const scale = Math.min(1, 1024 / Math.max(w, h))
      const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale))
      if (!w || !h || w > 4096 || h > 4096 || width * height > pixelsLeft) throw new Error('image budget exceeded')
      if (typeof createImageBitmap !== 'function') throw new Error('PNG needs browser decoder')
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
        premultiplyAlpha: 'none', colorSpaceConversion: 'none',
        ...(scale < 1 ? { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' } : {})
      })
      map = new THREE.Texture(bitmap)
      map.addEventListener('dispose', () => bitmap.close())
    }
    pixelsLeft -= map.image.width * map.image.height
    map.name = name
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.flipY = false
    map.colorSpace = normal ? THREE.NoColorSpace : THREE.SRGBColorSpace
    map.anisotropy = 4
    map.generateMipmaps = true
    map.magFilter = THREE.LinearFilter
    map.minFilter = THREE.LinearMipmapLinearFilter
    map.needsUpdate = true
    return map
  }
  return async function texture(name, normal = false) {
    if (!name || /^null\./i.test(name)) return null
    const key = (normal ? 'n:' : 'c:') + name
    if (cache.has(key)) return cache.get(key)
    let map = null
    const base = name.split(/[\\/]/).pop().toLowerCase()
    const stem = base.replace(/\.[^.]+$/, '')
    const hit = skins.get(name) ?? skins.get(base) ?? [...skins.entries()].find(([k]) => {
      const file = k.toLowerCase().split(/[\\/]/).pop()
      return file === base || file.replace(/\.[^.]+$/, '') === stem
    })?.[1]
    if (hit) {
      try {
        map = await decode(new Uint8Array(hit), name, normal)
        overrides.add(name)
      } catch (error) { notes.add('Skin ' + name + ': ' + error.message + '; trying embedded texture.') }
    }
    if (!map && embedded.has(name)) {
      try { map = await decode(embedded.get(name), name, normal) }
      catch (error) { notes.add(name + ': ' + error.message) }
    } else if (!map) notes.add('Missing texture: ' + name)
    cache.set(key, map)
    return map
  }
}

// KS multilayer paints store AO and livery in diffuse RGB even where alpha
// is zero. Approximate the tiled color layer using its average tint, keeping
// diffuse alpha out of the opacity pipeline except for cutouts and glass.
function detailTint(texture) {
  const pixels = texture?.image?.data
  const tint = new THREE.Color(1, 1, 1)
  if (!pixels) return tint
  let r = 0, g = 0, b = 0, n = 0
  for (let i = 0; i < pixels.length; i += 4 * Math.max(1, Math.floor(pixels.length / 16384))) {
    r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; n++
  }
  return tint.setRGB(r / (255 * n), g / (255 * n), b / (255 * n), THREE.SRGBColorSpace)
}

async function makeMaterial(record, transparent, texture) {
  const { name, shader, blend, cutout, props, maps } = record
  const paint = /body[_ ]?paint|car[_ ]?paint|^paint|^carpaint|^body$|livery/i.test(name) || /carpaint/i.test(shader)
  const lens = /light|lamp|lens|detail_glass|headlight|taillight|head_light/i.test(name + ' ' + shader)
  const glass = !lens && (transparent || blend === 1) && /glass|window|windscreen|windshield/i.test(name + ' ' + shader)
  const redLens = glass && /red/i.test(name)
  const opaque = !glass && !transparent && blend !== 1
  const rim = /rim/i.test(name), rubber = /tyre|tire|rubber/i.test(name)
  const metallic = /chrome|mirror/i.test(name), dark = /plastic|cloth|leather|carpet|seat|carbon/i.test(name)
  let map = await texture(maps.txDiffuse)
  if (paint && !map) {
    const candidates = ['Skin_00','Skin00','car_paint','livery','body','paint','diffuse','base','skin','carpaint','bodypaint','Skin_01']
    for (const n of candidates) { map = await texture(n); if (map) break }
  }
  const normalMap = !glass && maps.txNormal && !/flat/i.test(maps.txNormal) ? await texture(maps.txNormal, true) : null
  const color = new THREE.Color(map ? 0xffffff : dark || rubber ? 0x26272b : 0x999999)
  let metalness = 0.05, roughness = 0.52, opacity = 1
  if (glass) {
    color.set(map ? 0xffffff : redLens ? 0xb5080d : 0x526973)
    roughness = 0.095
    opacity = map ? 1 : redLens ? 0.62 : /int_|windscreen/i.test(name + ' ' + shader) ? 0.10 : /window/i.test(name) ? 0.32 : 0.17
  } else if (paint || rim || /caliper|cage/i.test(name)) {
    if (props.useDetail && maps.txDetail) color.multiply(detailTint(await texture(maps.txDetail)))
    metalness = rim ? 0.56 : 0.23
    roughness = rim ? 0.31 : 0.245
    color.multiplyScalar(paint ? 1.17 : rim ? 1.6 : 1)
  } else if (rubber) {
    roughness = 0.82
    metalness = 0
    color.multiplyScalar(1.65)
  } else if (metallic) {
    metalness = 0.88
    roughness = /mirror/i.test(name) ? 0.065 : 0.18
    if (/mirror/i.test(name)) color.multiplyScalar(3)
  } else if (/metal|disk|disc|reflector|exhaust/i.test(name)) {
    metalness = 0.63
    roughness = 0.32
  } else if (/light|gloss|glass/i.test(name)) {
    metalness = 0.27
    roughness = 0.2
    if (/black_glass/i.test(name)) color.set(0x14181c)
  } else if (dark) {
    roughness = /carbon/i.test(name) ? 0.34 : 0.76
    if (/carbon/i.test(name)) color.set(0x44464b)
    else if (/seat|cloth/i.test(name)) color.set(0x75777a)
    else if (/plastic/i.test(name) && /light/i.test(maps.txDiffuse || '')) color.set(0x77797c)
  }
  const options = {
    name, color, map, normalMap, metalness, roughness, opacity,
    transparent: !opaque, depthWrite: opaque, side: THREE.FrontSide,
    alphaTest: cutout || blend === 2 ? THREE.MathUtils.clamp(props.ksAlphaRef || 0.42, 0.05, 0.95) : 0
  }
  if (paint) return new THREE.MeshPhysicalMaterial({ ...options, clearcoat: 0.85, clearcoatRoughness: 0.14 })
  return new THREE.MeshStandardMaterial(options)
}

/** Load a local, unencrypted AC car. Skin keys are lower-case file basenames.
 * Returns an identity-root Group, metres, Y up and nose along +Z. */
export async function loadKn5(arrayBuffer, skins = new Map()) {
  if (!(arrayBuffer instanceof ArrayBuffer) || !(skins instanceof Map)) throw new TypeError('Expected KN5 ArrayBuffer and skin Map')
  const notes = new Set(), overrides = new Set()
  const { root, box, records, meshes, embedded, counts, version } = parse(arrayBuffer, notes)
  const texture = textureSource(embedded, skins, notes, overrides)
  const materials = new Map()
  for (const { mesh, id, transparent, shadow } of meshes) {
    const key = id + ':' + transparent
    if (!materials.has(key)) materials.set(key, await makeMaterial(records[id], transparent, texture))
    // Clone so Interior / Exterior / Trim can recolour one surface without painting a shared material.
    const mat = materials.get(key).clone()
    mesh.material = mat
    mesh.userData.diffuse = records[id]?.maps?.txDiffuse || mat.map?.name || ''
    mesh.userData.shader = records[id]?.shader || ''
    mesh.material.shader = records[id]?.shader || ''
    mesh.userData.paint = {
      color: mat.color.clone(),
      map: mat.map,
      normalMap: mat.normalMap,
      opacity: mat.opacity,
      transparent: mat.transparent,
      depthWrite: mat.depthWrite
    }
    mesh.castShadow = shadow && !mesh.material.transparent
    mesh.receiveShadow = !mesh.material.transparent
  }
  const car = new THREE.Group(), centered = new THREE.Group()
  car.name = 'KN5'
  centered.name = 'Ground alignment'
  box.getCenter(centered.position).negate()
  centered.position.y = -box.min.y
  centered.add(root)
  car.add(centered)
  car.updateMatrixWorld(true)
  car.userData.kn5 = { version, ...counts, materials: materials.size, skinTextures: [...overrides], warnings: [...notes] }
  car.userData.note = ['KS shaders approximated with Three.js PBR and static detail tints.', ...notes].join(' ')
  return car
}
