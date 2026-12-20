import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const PI = Math.PI, TAU = 2 * PI
const ink = 0x11161b, carbon = 0x252e36, slate = 0x414d57, steel = 0x95a4af
const silver = 0xe8eff5, gold = 0xffbd50, red = 0xe82f20, white = 0xf4faff, ember = 0xff4529
const sides = [-1, 1]

// Each fixture has its own batches, so visibility never changes another fixture's draw list.
// Local +Z faces the turntable. Heights are measured from the basalt, not the dais.
function fixture(room, name, angle, radius, toe, build) {
  const root = new T.Group()
  root.name = name
  root.position.set(radius * Math.sin(angle), -.124, radius * Math.cos(angle))
  root.rotation.y = angle - PI + toe
  root.visible = false
  const batches = new Map()
  const standard = (roughness, metalness, options) =>
    new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, ...options })
  const satin = standard(.37, .42), metal = standard(.215, .82), soft = standard(.67, .05)
  const enamel = standard(.245, .23)
  const lamp = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const shadow = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  let frame = new T.Matrix4()
  function local(x, y, z, yaw, draw) {
    const prior = frame
    frame = prior.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z))
    draw()
    frame = prior
  }
  function put(g, mat, tint, x, y, z, rx = 0, ry = 0, rz = 0) {
    const transform = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    g.applyMatrix4(transform.setPosition(x, y, z)).applyMatrix4(frame)
    const n = g.attributes.position.count
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i))
    g.deleteAttribute('uv')
    if (!g.attributes.color) {
      const c = new T.Color(tint), a = new Float32Array(3 * n)
      for (let i = 0; i < n; ++i) c.toArray(a, 3 * i)
      g.setAttribute('color', new T.BufferAttribute(a, 3))
    }
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(g)
  }
  const box = (m, c, x, y, z, w, h, d, bevel = 0, rx = 0, rz = 0) =>
    put(bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d), m, c, x, y, z, rx, 0, rz)
  const disc = (m, c, x, y, z, r, h, rx = 0, n = 32) =>
    put(new T.CylinderGeometry(r, r, h, n), m, c, x, y, z, rx)
  const turned = (m, c, x, y, z, profile, rx = 0, n = 32) =>
    put(new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), n), m, c, x, y, z, rx)
  // Grounding for the perimeter outside the car's shadow camera. Fade to zero at the edge.
  function shade(x, z, w, d) {
    const g = new T.PlaneGeometry(w, d, 8, 6), p = g.attributes.position
    const color = new Float32Array(4 * p.count)
    for (let i = 0; i < p.count; ++i) {
      const u = 2 * p.getX(i) / w, v = 2 * p.getY(i) / d
      color[4 * i + 3] = .62 * (1 - u ** 4) * (1 - v ** 4)
    }
    g.setAttribute('color', new T.BufferAttribute(color, 4))
    put(g, shadow, 0, x, .004, z, -PI / 2)
  }
  build({ put, box, disc, turned, local, shade, standard, satin, metal, soft, enamel, lamp })
  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts, false)
    const batch = new T.Mesh(geometry, material)
    batch.name = `${name} • ${root.children.length + 1}`
    root.add(batch)
    for (const part of parts) part.dispose()
  }
  room.add(root)
  return root
}

function buildCabinet({ put, box, disc, turned, shade, standard, satin, metal, lamp }) {
  // Enclosed vitrine, with champagne backlighting and a deep, fluted carbon lining.
  const glass = standard(.1, .42, { transparent: true, opacity: .105, depthWrite: false, side: T.DoubleSide })
  glass.forceSinglePass = true
  const prize = standard(.19, .74, { emissive: 0xffe1a4, emissiveIntensity: .12 })
  const warm = 0xffe1a0
  shade(0, 0, 3.22, 1.06)
  box(satin, ink, 0, .07, 0, 2.68, .14, .64)
  box(lamp, ember, 0, .14, 0, 2.71, .016, .66)
  box(satin, carbon, 0, .328, 0, 2.86, .36, .79, .028)
  box(metal, steel, 0, .509, 0, 2.84, .023, .78)
  for (const x of [-.92, 0, .92]) {
    box(satin, ink, x, .325, .4, .905, .299, .015)
    box(metal, slate, x, .445, .412, .855, .017, .017)
  }
  box(satin, ink, 0, 1.61, -.34, 2.8, 2.18, .07)
  for (let i = -21; i <= 21; i++) box(satin, carbon, i * .061, 1.61, -.296, .023, 2.15, .022)
  box(satin, carbon, 0, 2.758, 0, 2.86, .12, .795, .024)
  for (const y of [.535, 2.68]) {
    box(lamp, warm, 0, y, .31, 2.7, .024, .042)
    box(metal, steel, 0, y, .369, 2.81, .029, .03)
  }
  for (const s of sides) {
    box(satin, carbon, 1.374 * s, 1.61, -.315, .087, 2.18, .132)
    box(lamp, warm, 1.304 * s, 1.61, -.24, .029, 2.135, .029)
    box(metal, steel, 1.38 * s, 1.61, .35, .046, 2.18, .056)
    put(new T.PlaneGeometry(.665, 2.15), glass, 0xbcdcf5, 1.391 * s, 1.61, .018, 0, PI / 2)
    box(metal, silver, .022 * s, 1.4, .399, .015, .19, .036)
  }
  put(new T.PlaneGeometry(2.74, 2.13), glass, 0xbcdcf5, 0, 1.61, .375)
  box(satin, slate, 0, 1.365, 0, 2.734, .054, .705)
  box(lamp, warm, 0, 1.34, .341, 2.71, .018, .021)

  function cup(x, base, height, k, finish) {
    const plinth = .39 * k
    box(satin, carbon, x, base + height / 2, 0, .62 * k, height, .48 * k, .014)
    box(metal, finish, x, base + height - .019, 0, .625 * k, .015, .485 * k)
    const y = base + height
    box(satin, ink, x, y + .062 * k, 0, plinth, .124 * k, plinth, .011)
    box(prize, finish, x, y + .06 * k, .196 * k, .257 * k, .064 * k, .009)
    disc(metal, finish, x, y + .137 * k, 0, .164 * k, .026 * k)
    // Continuous hollow spun bowl, rolled lip and turned stem.
    const profile = [[.151,.15],[.142,.171],[.084,.185],[.049,.217],[.039,.32],[.07,.35],
      [.076,.373],[.064,.396],[.048,.4],[.064,.434],[.147,.48],[.203,.545],[.237,.63],
      [.249,.763],[.281,.828],[.284,.854],[.261,.854],[.258,.84],[.233,.772],[.219,.639],
      [.186,.56],[.13,.507],[.001,.466]]
    turned(prize, finish, x, y, 0, profile.map(([r,h]) => [r*k,h*k]), 0, k > .75 ? 40 : 24)
    turned(metal, finish, x, y, 0, [[.268*k,.784*k],[.273*k,.799*k]])
    for (const side of sides) {
      const curve = new T.CatmullRomCurve3([[.247,.765],[.381,.795],[.42,.745],[.39,.627],[.273,.552],[.175,.512]]
        .map(([u,v]) => new T.Vector3(side*u*k, v*k, 0)))
      put(new T.TubeGeometry(curve, 15, .022 * k, 6, false), prize, finish, x, y, 0)
    }
  }
  cup(0, 1.392, .247, 1.055, gold)
  for (const s of sides) cup(.856*s, 1.392, .111, .847, silver)
  for (let i = -2; i <= 2; ++i) cup(i*.524, .521, .19 - Math.abs(i)*.047, .581, i%2 ? silver : gold)
}

function buildLounge({ box, disc, local, shade, satin, metal, soft, enamel, lamp }) {
  const hide = 0x2c3339, insert = 0x4d565d
  for (const s of sides) local(s * .976, 0, -.05, -s * .298, () => {
    shade(0, 0, 1.15, 1.105)
    disc(satin, ink, 0, .028, 0, .377, .056)
    disc(metal, steel, 0, .061, 0, .366, .014)
    disc(satin, slate, 0, .128, 0, .182, .12)
    box(satin, ink, 0, .218, 0, .945, .136, .874, .065)
    box(enamel, red, 0, .269, .031, .962, .024, .842, .012)
    box(soft, hide, 0, .368, .086, .737, .203, .735, .078)
    box(soft, hide, 0, .708, -.324, .912, .893, .222, .106, -.19)
    box(soft, insert, 0, .989, -.253, .535, .204, .149, .064, -.19)
    for (let j = 0; j < 4; j++) {
      box(soft, insert, 0, .507 + j*.108, -.127 - j*.021, .512, .112, .153, .04, -.19)
    }
    for (const side of sides) {
      box(soft, hide, side*.323, .755, -.167, .158, .679, .207, .07, -.19, -.09*side)
      box(enamel, red, side*.262, .745, -.079, .018, .588, .023, .008, -.19, -.09*side)
      box(soft, hide, side*.439, .46, .028, .162, .392, .828, .057, -.08)
      box(soft, insert, side*.439, .64, .046, .174, .082, .74, .04, -.08)
      box(metal, steel, side*.438, .395, .448, .108, .018, .013)
    }
  })
  local(0, 0, .612, 0, () => {
    shade(0, 0, 1.06, .88)
    box(satin, ink, 0, .031, 0, .684, .062, .458, .023)
    for (const s of sides) box(metal, steel, s*.219, .195, 0, .048, .331, .377, .013, 0, -.26*s)
    box(lamp, ember, 0, .35, 0, .798, .012, .479, .006)
    box(satin, carbon, 0, .388, 0, .896, .069, .539, .029)
    box(metal, slate, 0, .427, 0, .884, .014, .524, .007)
    // A pair of race programmes on the polished top.
    for (let j = 0; j < 2; ++j) local(.107 - j*.042, .434 + j*.02, 0, .11 - j*.39, () => {
      box(soft, silver, 0, .009, 0, .224, .018, .284)
      box(satin, j ? ink : red, 0, .019, 0, .23, .002, .29)
      box(enamel, red, -.069, .021, 0, .029, .002, .289)
    })
  })
}

function buildBench({ box, disc, shade, satin, metal, soft, enamel, lamp }) {
  shade(0, 0, 3.29, 1.09)
  // Locking casters, folded steel carcases and recessed full-width drawer pulls.
  for (const s of sides) {
    const x = .705 * s
    for (const u of sides) for (const v of sides) {
      const a = x + .521*u, z = .246*v
      disc(soft, ink, a, .085, z, .085, .092, PI/2, 20)
      disc(metal, steel, a, .085, z, .049, .101, PI/2, 16)
      box(satin, slate, a, .151, z, .069, .128, .112)
    }
    box(enamel, red, x, .619, 0, 1.361, .838, .733, .034)
    box(satin, ink, x, .625, .364, 1.26, .767, .037)
    let top = .989
    for (const h of [.112, .112, .112, .174, .244]) {
      box(enamel, red, x, top - .5*h, .396, 1.226, h - .013, .048, .011)
      box(satin, ink, x, top - .027, .424, 1.175, .034, .013)
      box(metal, silver, x, top - .018, .435, 1.178, .014, .02)
      top -= h
    }
    for (const u of sides) box(satin, ink, x + u*.653, .622, .368, .025, .768, .018)
    box(satin, carbon, s*1.321, 1.674, -.288, .078, 1.23, .121)
    box(metal, steel, s*1.404, .912, 0, .055, .048, .51, .021)
    for (const v of sides) box(satin, ink, s*1.386, .912, v*.238, .096, .09, .055)
  }
  box(satin, ink, 0, 1.046, 0, 2.821, .054, .882, .018)
  box(metal, steel, 0, 1.104, 0, 2.823, .069, .889, .017)
  box(satin, carbon, 0, 1.688, -.325, 2.637, 1.109, .059)
  for (let i = 0; i < 12; ++i) box(satin, ink, 0, 1.213+i*.087, -.286, 2.569, .026, .024)
  box(satin, ink, 0, 2.242, -.117, 2.786, .214, .533, .025)
  box(enamel, red, 0, 2.23, .141, 2.748, .167, .047, .015)
  box(lamp, white, 0, 2.125, .108, 2.614, .024, .061)
  // Graduated combination spanners: ring ends and paired open jaws.
  for (let i = 0; i < 8; ++i) {
    const x = -1.115 + .155*i, h = .468 - .029*i, r = .056 - .003*i
    box(metal, steel, x, 1.931 - h/2, -.23, r*.677, h, .03, .01)
    disc(metal, silver, x, 1.951, -.231, r, .038, PI/2, 16)
    disc(satin, ink, x, 1.951, -.249, r*.579, .092, PI/2, 12)
    for (const s of sides) box(metal, silver, x + r*.581*s, 1.93 - h, -.23, .034, .097, .036, .009, 0, .411*s)
  }
  for (let i = 0; i < 6; i++) {
    const x = .274 + i*.149
    disc(metal, silver, x, 1.747, -.215, .012, .424, 0, 10)
    disc(enamel, i%2 ? red : 0xffae35, x, 1.59, -.215, .043, .189, 0, 12)
    disc(soft, ink, x, 1.659, -.215, .045, .039, 0, 12)
  }
  box(satin, slate, .65, 1.713, -.219, 1.044, .046, .137)
  box(satin, ink, -.611, 1.162, .145, 1.151, .048, .224, .015)
  for (let i = 0; i < 10; ++i) disc(metal, silver, -1.114 + .111*i, 1.222, .145, .047 - i*.002, .127 - i*.005, 0, 12)
  box(enamel, red, .802, 1.252, .052, .733, .226, .413, .038)
  box(satin, ink, .802, 1.285, .052, .741, .025, .42, .012)
  for (const s of sides) box(metal, steel, .802 + s*.238, 1.285, .272, .058, .083, .031, .01)
}

function buildRacks({ put, box, disc, turned, shade, satin, metal, soft, enamel, lamp }) {
  shade(0, 0, 3.21, 1.072)
  for (const s of sides) {
    box(satin, ink, 1.355*s, .053, 0, .174, .106, .819, .024)
    box(satin, carbon, 1.355*s, 1.163, -.234, .122, 2.142, .178, .021)
    box(lamp, ember, 1.355*s, 1.142, -.136, .023, 1.951, .021)
  }
  box(satin, carbon, 0, 2.196, -.068, 2.845, .124, .57, .017)
  box(lamp, white, 0, 2.129, .171, 2.632, .014, .037)
  for (let row = 0; row < 2; row++) {
    const base = .213 + row*.987
    box(satin, carbon, 0, base - .052, .014, 2.785, .104, .668, .011)
    box(metal, steel, 0, base - .024, .351, 2.766, .012, .019)
    box(satin, ink, 0, base + .389, -.241, 2.663, .134, .079)
    for (const i of [-1,0,1]) {
      const x = .844*i
      box(metal, slate, x, base - .06, .355, .257, .042, .011)
      const coat = [silver, 0xe3b16c, steel, 0xabb9c6, silver, 0xc58d53][i+1+3*row]
      const spokes = [5, 7, 6, 8, 5, 10][i+1+3*row]
      // Revolve the tire cross section around its axle, including the slick's two wear grooves.
      turned(soft, 0x14171a, x, base + .393, 0, [
        [.268,-.139],[.325,-.159],[.36,-.151],[.388,-.123],[.393,-.097],
        [.393,-.055],[.383,-.052],[.383,-.044],[.393,-.041],[.393,.041],
        [.383,.044],[.383,.052],[.393,.055],[.393,.097],[.388,.123],[.36,.151],
        [.325,.159],[.268,.139],[.268,-.139]
      ], PI/2, 44)
      const y = base + .393
      for (const s of sides) {
        put(new T.RingGeometry(.332,.342,23,1,s*PI/2-.735,1.47), enamel, row ? 0xffbf39 : silver, x, y, .161)
      }
      disc(satin, ink, x, y, -.012, .277, .237, PI/2, 40)
      turned(metal, coat, x, y, 0, [[.283,.077],[.283,.145],[.273,.163],[.257,.163],[.248,.139],[.248,.075]], PI/2, 44)
      disc(satin, slate, x, y, .11, .193, .018, PI/2)
      box(enamel, red, x+.166, y, .126, .068, .18, .026, .013)
      const split = (i + row) % 2 === 0
      for (let j = 0; j < spokes; ++j) {
        const a = TAU*j/spokes
        for (const side of split ? sides : [0]) {
          const shift = side*.024
          box(metal, coat, x-.151*Math.sin(a)+shift*Math.cos(a), y+.151*Math.cos(a)+shift*Math.sin(a), .147,
            split ? .022 : .044, .226, .028, 0, 0, a - side*.248)
        }
      }
      disc(metal, coat, x, y, .152, .085, .042, PI/2, 24)
      disc(satin, ink, x, y, .178, .047, .021, PI/2, 12)
      disc(enamel, row ? red : 0xffb237, x, y, .197, .031, .018, PI/2, 6)
      for (let j = 0; j < 5; j++) disc(metal, silver, x+.063*Math.sin(j*TAU/5), y+.063*Math.cos(j*TAU/5), .18, .01, .018, PI/2, 6)
    }
  }
}

export function makeFurniture(room) {
  return {
    cabinet: fixture(room, 'Championship vitrine', PI - .396, 7.7, .24, buildCabinet),
    lounge: fixture(room, 'Drivers’ lounge', 16.5 * TAU / 28, 7.76, 0, buildLounge),
    bench: fixture(room, 'Pit workstation', 5.58, 7.7, -.22, buildBench),
    racks: fixture(room, 'Wheel library', 1.53, 7.73, .22, buildRacks)
  }
}
