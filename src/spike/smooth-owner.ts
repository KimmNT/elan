// Throwaway trial: a smoother owner built only from Three.js geometry. Not used by the game.
import * as T from 'three'
import { wardrobeColor } from '../world/owner-style.ts'
import type { Look } from '../content/wardrobe.ts'

type Knot = [number, number]

const white = new T.Color(0xffffff)

function fabric(color: number, map?: T.Texture) {
  const material = new T.MeshPhysicalMaterial({
    color: map ? 0xffffff : color, roughness: .88, sheen: .6, sheenRoughness: .5,
    sheenColor: new T.Color(color).lerp(white, .18), side: T.DoubleSide
  })
  if (map) material.map = map
  return material
}
const skinFinish = (color: number) => new T.MeshPhysicalMaterial({
  color, roughness: .62, sheen: .3, sheenRoughness: .5, sheenColor: new T.Color(0xf0b09a)
})
const hairFinish = (color: number) => new T.MeshPhysicalMaterial({
  color, roughness: .86, sheen: .16, sheenRoughness: .8, sheenColor: new T.Color(color).lerp(white, .1)
})
const leather = (color: number) => new T.MeshPhysicalMaterial({
  color, roughness: .48, clearcoat: .45, clearcoatRoughness: .35
})
const metal = (color: number) => new T.MeshPhysicalMaterial({ color, metalness: .48, roughness: .68 })
const gloss = (color: number) => new T.MeshPhysicalMaterial({ color, roughness: .2, clearcoat: 1 })

function add<G extends T.BufferGeometry>(parent: T.Object3D, geometry: G, material: T.Material,
  x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, material)
  part.position.set(x, y, z)
  part.castShadow = part.receiveShadow = true
  parent.add(part)
  return part
}

/** A smooth outline through the knots, spun around the vertical axis. The seam faces backwards. */
function lathe(knots: Knot[], segments = 56, steps = 44) {
  const spline = new T.SplineCurve(knots.map(([r, y]) => new T.Vector2(r, y)))
  const points = spline.getSpacedPoints(steps).map(p => new T.Vector2(Math.max(0, p.x), p.y))
  const geometry = new T.LatheGeometry(points, segments)
  geometry.rotateY(Math.PI)
  return geometry
}

const ball = new T.SphereGeometry(1, 48, 32)
const headShape = new T.SphereGeometry(1, 144, 96)
function blob(parent: T.Object3D, material: T.Material, x: number, y: number, z: number,
  w: number, h: number, d: number) {
  const part = add(parent, ball, material, x, y, z)
  part.scale.set(w, h, d)
  return part
}

/** A tube that thins from root to tip, for hair locks, brows and the smile. */
function lock(parent: T.Object3D, points: T.Vector3[], root: number, tip: number, material: T.Material) {
  const curve = new T.CatmullRomCurve3(points, false, 'centripetal')
  const rows = 48, sides = 14
  const geometry = new T.TubeGeometry(curve, rows, 1, sides, false)
  const position = geometry.getAttribute('position')
  const vertex = new T.Vector3()
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const centre = curve.getPointAt(t)
    // Rounded root, a soft taper, then a rounded tip, so no open tube end shows.
    const ends = Math.sqrt(Math.min(1, (1 - t) * 14 + .08)) * Math.sqrt(Math.min(1, t * 10 + .12))
    const radius = T.MathUtils.lerp(root, tip, t ** 1.4) * ends
    for (let j = 0; j <= sides; j++) {
      const index = i * (sides + 1) + j
      vertex.fromBufferAttribute(position, index).sub(centre).multiplyScalar(radius).add(centre)
      position.setXYZ(index, vertex.x, vertex.y, vertex.z)
    }
  }
  return add(parent, geometry, material)
}

function stripes(base: number, line: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 8
  canvas.height = 256
  const c = canvas.getContext('2d')!
  c.fillStyle = '#' + base.toString(16).padStart(6, '0')
  c.fillRect(0, 0, 8, 256)
  c.fillStyle = '#' + line.toString(16).padStart(6, '0')
  // v runs from the waist (bottom of the canvas) to the neck (top).
  for (const v of [.2, .42, .64]) c.fillRect(0, 256 * (1 - v) - 12, 8, 24)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function hemBand(base: number, band: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 8
  canvas.height = 128
  const c = canvas.getContext('2d')!
  c.fillStyle = '#' + base.toString(16).padStart(6, '0')
  c.fillRect(0, 0, 8, 128)
  c.fillStyle = '#' + band.toString(16).padStart(6, '0')
  c.fillRect(0, 120, 8, 8)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function blushTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(236,128,116,.62)')
  g.addColorStop(1, 'rgba(236,128,116,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

// Head ellipsoid and hair cap, so features and locks sit on the surface.
const HEAD = { x: .205, y: .195, z: .185 }
const CAP = { x: .222, y: .218, z: .212, cy: .04, cz: -.042 }
function face(x: number, y: number, lift = 0) {
  const k = 1 - (x / HEAD.x) ** 2 - (y / HEAD.y) ** 2
  return HEAD.z * Math.sqrt(Math.max(0, k)) + lift
}
function faceNormal(x: number, y: number, z: number) {
  return new T.Vector3(x / HEAD.x ** 2, y / HEAD.y ** 2, z / HEAD.z ** 2).normalize()
}
function onSurface(part: T.Object3D, normal: T.Vector3) {
  part.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
}

type Sheet = {
  knots: Knot[] // radius and height from the crown down to the ends
  open: number // half-width of the face opening, in radians
  waves: number // ripples across the back
  depth: number // how far each ripple stands out at the ends
  drift: number // sideways sway as the hair falls, for S-shaped strands
  flip: number // how much the ends kick outward at each ripple
}

/**
 * Long hair as one smooth sheet spun around the back of the head, open at the face, the way the
 * skirt is built. Soft waves deepen towards the ends, and a rolled edge gives the sheet thickness.
 */
function curtain(head: T.Object3D, color: number, sheet: Sheet) {
  const material = hairFinish(color)
  material.side = T.DoubleSide
  const profile = new T.SplineCurve(sheet.knots.map(([r, y]) => new T.Vector2(r, y))).getSpacedPoints(48)
  const top = profile[0].y, bottom = profile.at(-1)!.y
  const open = sheet.open, start = open, length = Math.PI * 2 - open * 2
  const columns = 200
  const point = (phi: number, j: number) => {
    const { x: r, y } = profile[j]
    const t = T.MathUtils.clamp((top - .1 - y) / (top - .1 - bottom), 0, 1)
    const sway = Math.sin((y - bottom) * 22) * sheet.drift * t
    const ripple = Math.cos((phi - start) / length * Math.PI * sheet.waves + sway)
    const ends = T.MathUtils.smoothstep(t, .75, 1)
    const radius = r + ripple * (.004 + sheet.depth * t) + Math.max(0, ripple) * sheet.flip * ends
    return new T.Vector3(Math.sin(phi) * radius, y + (.006 + sheet.flip * .5) * ends * ripple,
      Math.cos(phi) * radius - .03)
  }
  const positions: number[] = [], index: number[] = []
  for (let j = 0; j < profile.length; j++) {
    for (let i = 0; i <= columns; i++) {
      const p = point(start + (i / columns) * length, j)
      positions.push(p.x, p.y, p.z)
    }
  }
  for (let j = 0; j < profile.length - 1; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i, b = a + columns + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  add(head, geometry, material)
  // Rolled edges: along the ends and down both sides of the face opening.
  const last = profile.length - 1
  const hem: T.Vector3[] = []
  for (let i = 0; i <= 120; i++) hem.push(point(start + (i / 120) * length, last))
  lock(head, hem, .016, .016, material)
  for (const phi of [start, start + length]) {
    const edge: T.Vector3[] = []
    for (let j = 6; j <= last; j += 2) edge.push(point(phi, j))
    lock(head, edge, .022, .017, material)
  }
}

/** Sculpt overlapping curls into one surface, keeping the ear and temple clear. */
const caps = new Map<boolean, T.SphereGeometry>()
function hairCap(head: T.Object3D, material: T.Material, curly: boolean) {
  // The dense cap is sculpted once per style and shared by every later rebuild.
  let shape = caps.get(curly)
  if (shape) {
    add(head, shape, material, 0, CAP.cy, CAP.cz).scale.set(CAP.x, CAP.y, CAP.z)
    return
  }
  shape = new T.SphereGeometry(1, 144, 96)
  caps.set(curly, shape)
  if (curly) {
    const curls: T.Vector3[] = []
    for (const [latitude, start, count] of [[1.3, 0, 4], [.87, .31, 8], [.47, .84, 10],
      [.08, 1.65, 7], [-.33, 1.95, 6], [-.67, 2.16, 4]]) {
      for (let i = 0; i < count; i++) {
        const a = start + (2 * Math.PI - 2 * start) * i / (start ? count - 1 : count)
        const b = latitude + .075 * Math.sin(2.3 * i + 9 * latitude)
        curls.push(new T.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)))
      }
    }
    const points = shape.getAttribute('position')
    const v = new T.Vector3()
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i)
      let volume = 0
      for (const curl of curls) {
        const d = v.distanceToSquared(curl)
        if (d > .21) continue
        // A rounded crest and a shallow valley between neighbouring locks.
        const lift = (.21 - d) * (.23 + .035 * curl.x)
        const blend = Math.max(0, .009 - Math.abs(lift - volume))
        volume = Math.max(volume, lift) + blend * blend / .036
      }
      const nearEar = T.MathUtils.smoothstep(v.y, -.02, .36)
      volume *= Math.max(nearEar, T.MathUtils.smoothstep(-v.z, .08, .5))
      v.multiplyScalar(1 + volume / CAP.y)
      points.setXYZ(i, v.x, v.y, v.z)
    }
    shape.computeVertexNormals()
  }
  add(head, shape, material, 0, CAP.cy, CAP.cz).scale.set(CAP.x, CAP.y, CAP.z)
}

/** High ponytail: the cap is pulled back, a soft tie sits on the crown, and a thick wavy tail falls behind. */
function ponytail(head: T.Object3D, material: T.Material, tie: number) {
  const scrunchie = add(head, new T.TorusGeometry(.04, .02, 16, 48), fabric(tie), 0, .19, -.17)
  scrunchie.rotation.x = .9
  const tail = (dx: number, dz: number, root: number, sway: number) => lock(head, [
    new T.Vector3(dx, .2, -.18 + dz),
    new T.Vector3(dx + .01, .16, -.27 + dz),
    new T.Vector3(dx - sway, .04, -.31 + dz),
    new T.Vector3(dx + sway, -.1, -.3 + dz),
    new T.Vector3(dx - sway * .5, -.22, -.27 + dz),
    new T.Vector3(dx + sway * .6, -.3, -.24 + dz)
  ], root, .016, material)
  tail(0, 0, .085, .03)
  tail(.028, -.01, .06, -.025)
  tail(-.028, .005, .06, .02)
}

function buildHead(body: T.Object3D, look: Look, skin: T.Material) {
  const head = new T.Group()
  head.position.set(0, 1.29, .012)
  body.add(head)
  // A fine head surface, so the hairline where the cap cuts across it is a smooth curve, not facets.
  add(head, headShape, skin).scale.set(HEAD.x, HEAD.y, HEAD.z)

  const hairColor = wardrobeColor(look.hairColor, 0x382c30)
  const hair = hairFinish(hairColor)
  const iris = gloss(wardrobeColor(look.eyes, 0x3a2525))
  const shine = new T.MeshBasicMaterial({ color: 0xfff7e8 })
  const lip = new T.MeshStandardMaterial({ color: 0x9a4b45, roughness: .6 })
  const gold = metal(0xe0b35c)
  const blush = new T.MeshBasicMaterial({ map: blushTexture(), transparent: true, depthWrite: false })

  for (const side of [-1, 1]) {
    const ex = side * .07, ey = -.008
    blob(head, iris, ex, ey, face(ex, ey, -.006), .025, .035, .014)
    blob(head, shine, ex - side * .004 - .004, ey + .012, face(ex, ey + .012, .006), .0075, .0085, .004)
    // Brow
    const bx = side * .072
    lock(head, [-.028, 0, .026].map(dx => new T.Vector3(bx + side * dx, .058 + (dx === 0 ? .008 : 0),
      face(bx + side * dx, .06, .004))), .0075, .004, hair)
    // Blush, laid on the cheek
    const cx = side * .112, cy = -.052, cz = face(cx, cy, .003)
    const cheek = add(head, new T.CircleGeometry(.034, 32), blush, cx, cy, cz)
    cheek.castShadow = cheek.receiveShadow = false
    onSurface(cheek, faceNormal(cx, cy, cz))
    // Ear and pearl earring. Long hair covers both.
    if (look.hair !== 'waves' && look.hair !== 'bob') {
      blob(head, skin, side * .198, -.025, .02, .028, .044, .026)
      blob(head, gold, side * .206, -.075, .036, .016, .016, .016)
    }
  }
  blob(head, skin, 0, -.03, face(0, -.03, -.004), .016, .014, .012)
  lock(head, [-.022, 0, .022].map(dx => new T.Vector3(dx, -.072 - (dx === 0 ? .009 : 0),
    face(dx, -.075, .001))), .0055, .0045, lip)

  // Hair: a sculpted cap, a swept fringe, then the style's own shape (sheet, ponytail or curls).
  hairCap(head, hair, look.hair === 'curls')
  // Broad flattened sections sweep across the forehead, with their roots buried in the cap.
  const sweep = blob(head, hair, -.025, .138, .115, .151, .049, .036)
  sweep.rotation.z = .24
  const part = blob(head, hair, .107, .142, .103, .075, .044, .033)
  part.rotation.z = -.43
  switch (look.hair) {
    case 'waves':
      curtain(head, hairColor, {
        knots: [[.15, .19], [.214, .09], [.236, -.04], [.242, -.16], [.236, -.27], [.222, -.36], [.214, -.4]],
        open: .84, waves: 9, depth: .05, drift: 1.5, flip: .022
      })
      break
    case 'bob':
      curtain(head, hairColor, {
        knots: [[.15, .19], [.216, .09], [.238, -.02], [.236, -.1], [.214, -.155], [.19, -.165]],
        open: .92, waves: 15, depth: .008, drift: .2, flip: 0
      })
      break
    case 'pony':
      ponytail(head, hair, wardrobeColor('pony', 0xc98679, 1))
      break
  }

  if (look.head === 'flower') {
    const fx = .145, fy = .14, fz = .125
    const pin = new T.Group()
    pin.position.set(fx, fy, fz)
    pin.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1),
      new T.Vector3(fx / CAP.x ** 2, (fy - CAP.cy) / CAP.y ** 2, (fz - CAP.cz) / CAP.z ** 2).normalize())
    head.add(pin)
    const petal = fabric(wardrobeColor('flower', 0xee98aa))
    blob(pin, hair, 0, 0, -.018, .024, .024, .025)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4
      blob(pin, petal, Math.cos(a) * .026, Math.sin(a) * .026, 0, .024, .024, .011)
    }
    blob(pin, gloss(wardrobeColor('flower', 0xffd474, 1)), 0, 0, .01, .016, .016, .01)
  }
  return head
}

function buildTorso(body: T.Object3D, look: Look, width: number) {
  const base = wardrobeColor(look.top, 0x514a46)
  const material = look.top === 'stripes' ? fabric(base, stripes(base, wardrobeColor(look.top, 0x415871, 1)))
    : fabric(base)
  const torso = add(body, lathe([
    [0, .70], [.128, .735], [.152, .8], [.168, .88], [.186, .95], [.178, 1.0], [.13, 1.045], [.07, 1.07], [0, 1.08]
  ]), material)
  torso.scale.set(width, 1, .7)
  // Rounded collar
  const collar = add(body, new T.TorusGeometry(.078, .026, 24, 72), fabric(0xfbf1e1), 0, 1.06, .006)
  collar.rotation.x = Math.PI / 2 - .12
  collar.scale.set(1.05, .82, 1)
  return base
}

function buildSkirt(body: T.Object3D, look: Look, hips: number) {
  const color = wardrobeColor(look.bottoms, 0x935a61)
  const band = wardrobeColor(look.bottoms, 0x73414b, 1)
  const geometry = lathe([[.265, .50], [.245, .58], [.212, .67], [.176, .755], [.153, .81]], 112, 36)
  const position = geometry.getAttribute('position')
  const v = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i)
    const t = T.MathUtils.clamp((.81 - v.y) / .31, 0, 1)
    const angle = Math.atan2(v.x, v.z)
    const pleat = Math.cos(angle * 16)
    const k = 1 + .045 * t * pleat
    position.setXYZ(i, v.x * k, v.y + .006 * t * t * pleat, v.z * k)
  }
  geometry.computeVertexNormals()
  const skirt = add(body, geometry, fabric(color, hemBand(color, band)))
  skirt.scale.set(hips, 1, .8)
  const waist = add(body, new T.TorusGeometry(.153, .017, 16, 96), fabric(band), 0, .805, 0)
  waist.rotation.x = Math.PI / 2
  waist.scale.set(hips, .8, 1)
}

function buildBoot(knee: T.Object3D, look: Look) {
  const main = leather(wardrobeColor(look.shoes, 0x372e35))
  const soleFinish = leather(wardrobeColor(look.shoes, 0x74513e, 1))
  const footprint = new T.Shape()
  footprint.absellipse(0, 0, .074, .128, 0, Math.PI * 2, false, 0)
  const sole = new T.ExtrudeGeometry(footprint, {
    depth: .016, bevelEnabled: true, bevelThickness: .007, bevelSize: .007, bevelSegments: 4, curveSegments: 48
  })
  sole.rotateX(-Math.PI / 2)
  add(knee, sole, soleFinish, 0, -.358, .035)
  blob(knee, main, 0, -.305, .045, .072, .052, .118)
  add(knee, lathe([[.064, -.335], [.068, -.27], [.066, -.21], [.069, -.17]], 48, 20), main)
  const cuff = add(knee, new T.TorusGeometry(.069, .011, 14, 56), soleFinish, 0, -.17, 0)
  cuff.rotation.x = Math.PI / 2
  add(knee, new T.CylinderGeometry(.05, .056, .045, 32), soleFinish, 0, -.337, -.055)
}

function buildWrist(forearm: T.Object3D, id: string | undefined) {
  if (!id) return
  const y = -.1
  if (id === 'watch') {
    const strap = add(forearm, new T.TorusGeometry(.039, .009, 14, 48), leather(wardrobeColor('watch', 0x49372e)), 0, y, 0)
    strap.rotation.x = Math.PI / 2
    const rim = add(forearm, new T.CylinderGeometry(.022, .022, .01, 40), metal(wardrobeColor('watch', 0xf9d18b, 1)), 0, y, .045)
    rim.rotation.x = Math.PI / 2
    const dial = add(forearm, new T.CylinderGeometry(.018, .018, .004, 40), gloss(wardrobeColor('watch', 0xfff1dc, 2)), 0, y, .051)
    dial.rotation.x = Math.PI / 2
  } else if (id === 'gold') {
    const ring = add(forearm, new T.TorusGeometry(.041, .008, 14, 56), metal(wardrobeColor('gold', 0xe3b251)), 0, y, .004)
    ring.rotation.x = Math.PI / 2 + .12
  }
}

/** Static standing pose. A real build would keep the game's limb hierarchy and animation. */
export function smoothOwner(look: Look) {
  const root = new T.Group()
  const body = new T.Group()
  root.add(body)
  const shoulders = look.gender === 'male' ? 1.13 : 1
  const hips = look.gender === 'male' ? .96 : 1
  const skinColor = wardrobeColor(look.skin, 0xe5b69a)
  const skin = skinFinish(skinColor)

  const shirt = buildTorso(body, look, shoulders)
  if (look.bottoms === 'skirt') buildSkirt(body, look, hips)
  add(body, lathe([[.05, 1.0], [.052, 1.08], [.048, 1.15], [.06, 1.2]], 40, 12), skin)
  buildHead(body, look, skin)

  for (const side of [-1, 1]) {
    // Legs: smooth thigh and shin with a soft knee, ending in the boot.
    const leg = new T.Group()
    leg.position.set(side * .083 * hips, .64, 0)
    root.add(leg)
    // One continuous surface from hip to ankle. In the game it would bend with the existing two-bone skinning.
    add(leg, lathe([[0, .05], [.066, .03], [.071, -.08], [.062, -.2], [.054, -.28], [.056, -.35],
      [.046, -.47], [.04, -.56], [0, -.58]], 56, 60), skin)
    const knee = new T.Group()
    knee.position.y = -.28
    leg.add(knee)
    if (look.shoes === 'boots') buildBoot(knee, look)

    // Arms: puffed sleeve, tapered arm, soft mitten hand with a thumb.
    const arm = new T.Group()
    arm.position.set(side * .188 * shoulders, .99, .004)
    arm.rotation.z = side * .27
    body.add(arm)
    add(arm, lathe([[0, .035], [.052, .02], [.074, -.03], [.077, -.09], [.064, -.14], [.045, -.155], [0, -.16]]),
      fabric(shirt))
    add(arm, lathe([[0, -.08], [.04, -.1], [.041, -.19], [.04, -.26], [.034, -.33], [0, -.345]], 40, 40), skin)
    const forearm = new T.Group()
    forearm.position.y = -.19
    arm.add(forearm)
    // Relaxed mitten hand: palm faces the leg, so it is flattened side to side, with the thumb
    // rooted inside the palm and pointing forward. Fingers curl slightly towards the body.
    const hand = add(forearm, lathe([[.033, -.125], [.037, -.148], [.043, -.172], [.044, -.198], [.039, -.222], [.024, -.238], [0, -.243]],
      40, 28), skin)
    hand.scale.set(.82, 1, 1.02)
    hand.rotation.z = -side * .12
    // Short thumb rooted deep inside the palm, so only a soft bump shows at the front.
    lock(forearm, [new T.Vector3(-side * .004, -.145, .006), new T.Vector3(-side * .008, -.162, .028),
      new T.Vector3(-side * .006, -.178, .036)], .02, .016, skin)
    buildWrist(forearm, look.wrist[side < 0 ? 0 : 1])
  }
  return root
}
