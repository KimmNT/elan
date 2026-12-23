import * as T from 'three'
import { fashionItem, type Look } from '../content/wardrobe.ts'
import { wardrobeColor } from './owner-style.ts'
import {
  add, blob, fabric, fineBall, gloss, hairFinish, lock, metal, plain, shape, skinFinish, softSpot, type Knot
} from './owner-shapes.ts'

/** The owner's head: face, blinking eyes, every hairstyle and every head accessory. */

// Head ellipsoid and hair cap, so features and locks can sit on their surfaces.
const HEAD = { x: .205, y: .195, z: .185 }
const CAP = { x: .222, y: .218, z: .212, cy: .04, cz: -.042 }
export const HEAD_HEIGHT = 1.29

function face(x: number, y: number, lift = 0) {
  return HEAD.z * Math.sqrt(Math.max(0, 1 - (x / HEAD.x) ** 2 - (y / HEAD.y) ** 2)) + lift
}
function capNormal(x: number, y: number, z: number) {
  return new T.Vector3(x / CAP.x ** 2, (y - CAP.cy) / CAP.y ** 2, (z - CAP.cz) / CAP.z ** 2).normalize()
}
function facing(part: T.Object3D, normal: T.Vector3) {
  part.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
}

type Sculpt = 'smooth' | 'curls' | 'crop'
/** The cap, sculpted once per style: smooth, overlapping curls, or short tufts. The ears stay clear. */
function capShape(sculpt: Sculpt) {
  return shape(`cap:${sculpt}`, () => {
    const sphere = new T.SphereGeometry(1, 144, 96)
    if (sculpt === 'smooth') return sphere
    const curls = sculpt === 'curls'
    const bumps: T.Vector3[] = []
    const rows: [number, number, number][] = curls
      ? [[1.3, 0, 4], [.87, .31, 8], [.47, .84, 10], [.08, 1.65, 7], [-.33, 1.95, 6], [-.67, 2.16, 4]]
      : [[1.35, 0, 5], [1.05, .2, 9], [.75, .45, 13], [.45, .9, 13], [.15, 1.5, 9], [-.2, 1.9, 7]]
    for (const [latitude, start, count] of rows) {
      for (let i = 0; i < count; i++) {
        const a = start + (2 * Math.PI - 2 * start) * i / (start ? count - 1 : count)
        const b = latitude + .075 * Math.sin(2.3 * i + 9 * latitude)
        bumps.push(new T.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)))
      }
    }
    const reach = curls ? .21 : .1, height = curls ? .23 : .16
    const points = sphere.getAttribute('position')
    const v = new T.Vector3()
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i)
      let volume = 0
      for (const bump of bumps) {
        const d = v.distanceToSquared(bump)
        if (d > reach) continue
        // A rounded crest with a shallow valley between neighbouring locks.
        const lift = (reach - d) * (height + .035 * bump.x)
        const blend = Math.max(0, .009 - Math.abs(lift - volume))
        volume = Math.max(volume, lift) + blend * blend / .036
      }
      const aboveEar = T.MathUtils.smoothstep(v.y, -.02, .36)
      volume *= Math.max(aboveEar, T.MathUtils.smoothstep(-v.z, .08, .5))
      v.multiplyScalar(1 + volume / CAP.y)
      points.setXYZ(i, v.x, v.y, v.z)
    }
    sphere.computeVertexNormals()
    return sphere
  })
}

type Sheet = { knots: Knot[], open: number, waves: number, depth: number, drift: number, flip: number }

/**
 * Long hair as one smooth sheet spun around the back of the head, open at the face, the way the
 * skirt is built. Ripples deepen towards the ends, and rolled edges give the sheet thickness.
 */
function curtain(head: T.Object3D, finish: T.Material, sheet: Sheet) {
  const profile = new T.SplineCurve(sheet.knots.map(([r, y]) => new T.Vector2(r, y))).getSpacedPoints(48)
  const top = profile[0].y, bottom = profile.at(-1)!.y
  const start = sheet.open, length = Math.PI * 2 - sheet.open * 2
  const point = (phi: number, j: number) => {
    const { x: r, y } = profile[j]
    const t = T.MathUtils.clamp((top - .1 - y) / (top - .1 - bottom), 0, 1)
    const sway = Math.sin((y - bottom) * 22) * sheet.drift * t
    const ripple = Math.cos((phi - start) / length * Math.PI * sheet.waves + sway)
    const ends = T.MathUtils.smoothstep(t, .75, 1)
    const radius = r + ripple * (.004 + sheet.depth * t) + Math.max(0, ripple) * sheet.flip * ends
    return new T.Vector3(Math.sin(phi) * radius, y + (.006 + sheet.flip * .5) * ends * ripple, Math.cos(phi) * radius - .03)
  }
  const columns = 200, last = profile.length - 1
  const geometry = shape(`curtain:${JSON.stringify(sheet)}`, () => {
    const positions: number[] = [], index: number[] = []
    for (let j = 0; j <= last; j++) {
      for (let i = 0; i <= columns; i++) positions.push(...point(start + (i / columns) * length, j).toArray())
    }
    for (let j = 0; j < last; j++) {
      for (let i = 0; i < columns; i++) {
        const a = j * (columns + 1) + i, b = a + columns + 1
        index.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
    const made = new T.BufferGeometry()
    made.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    made.setIndex(index)
    made.computeVertexNormals()
    return made
  })
  add(head, geometry, finish)
  const hem: T.Vector3[] = []
  for (let i = 0; i <= 120; i++) hem.push(point(start + (i / 120) * length, last))
  lock(head, hem, .016, .016, finish)
  for (const phi of [start, start + length]) {
    const edge: T.Vector3[] = []
    for (let j = 6; j <= last; j += 2) edge.push(point(phi, j))
    lock(head, edge, .022, .017, finish)
  }
}

function ponytail(head: T.Object3D, finish: T.Material) {
  const tie = add(head, shape('scrunchie', () => new T.TorusGeometry(.04, .02, 16, 48)), fabric(0xc98679), 0, .19, -.17)
  tie.rotation.x = .9
  const tail = (dx: number, dz: number, root: number, sway: number) => lock(head, [
    new T.Vector3(dx, .2, -.18 + dz), new T.Vector3(dx + .01, .16, -.27 + dz),
    new T.Vector3(dx - sway, .04, -.31 + dz), new T.Vector3(dx + sway, -.1, -.3 + dz),
    new T.Vector3(dx - sway * .5, -.22, -.27 + dz), new T.Vector3(dx + sway * .6, -.3, -.24 + dz)
  ], root, .016, finish)
  tail(0, 0, .085, .03)
  tail(.028, -.01, .06, -.025)
  tail(-.028, .005, .06, .02)
}

/** A high round bun with a soft twist where it meets the crown. */
function bun(head: T.Object3D, finish: T.Material) {
  add(head, fineBall(), finish, .006, .232, -.09).scale.set(.112, .096, .106)
  const twist = add(head, shape('bun-twist', () => new T.TorusGeometry(.078, .018, 16, 64)), finish, .006, .18, -.075)
  twist.rotation.x = Math.PI / 2 - .5
  lock(head, [new T.Vector3(-.06, .25, -.04), new T.Vector3(0, .28, -.06), new T.Vector3(.07, .245, -.11)], .022, .014, finish)
}

/** A braid that runs over the head like a headband, with a low knot at the back. */
function braid(head: T.Object3D, finish: T.Material) {
  const count = 15
  for (let i = 0; i < count; i++) {
    const a = -1.2 + 2.4 * i / (count - 1)
    const x = Math.sin(a) * .205, y = .045 + Math.cos(a) * .21, z = .05
    const leaf = add(head, fineBall(), finish, x + (i % 2 ? .008 : -.008) * Math.cos(a), y, z + (i % 2 ? .006 : 0))
    leaf.scale.set(.03, .046, .034)
    leaf.rotation.z = -a + (i % 2 ? .55 : -.55)
  }
  add(head, fineBall(), finish, 0, .05, -.205).scale.set(.085, .07, .07)
}

/** Two low pigtails tied behind the ears, each a pair of tapered locks under a scrunchie. */
function pigtails(head: T.Object3D, finish: T.Material) {
  for (const side of [-1, 1]) {
    const x = side * .17
    const tie = add(head, shape('pigtail-tie', () => new T.TorusGeometry(.03, .015, 16, 40)), fabric(0xc98679), x, -.02, -.13)
    tie.rotation.set(.35, side * .9, 0)
    for (const [dx, root, sway] of [[0, .06, .02], [side * .02, .045, -.018]] as const) {
      lock(head, [
        new T.Vector3(x + dx - side * .02, .03, -.1), new T.Vector3(x + dx, -.02, -.135),
        new T.Vector3(x + dx + side * .012 + sway, -.12, -.13), new T.Vector3(x + dx + side * .006 - sway, -.22, -.11),
        new T.Vector3(x + dx - side * .004, -.3, -.09)
      ], root, .014, finish)
    }
  }
}

/** Two round buns high on either side of the crown. */
function spaceBuns(head: T.Object3D, finish: T.Material) {
  for (const side of [-1, 1]) {
    add(head, fineBall(), finish, side * .125, .215, -.035).scale.set(.075, .07, .072)
    const twist = add(head, shape('space-twist', () => new T.TorusGeometry(.055, .013, 14, 48)), finish, side * .112, .18, -.03)
    twist.rotation.set(Math.PI / 2 - .3, 0, side * .5)
  }
}

/** A low knot at the nape, wrapped by a twist, with a few strands swept into it. */
function chignon(head: T.Object3D, finish: T.Material) {
  add(head, fineBall(), finish, 0, -.035, -.205).scale.set(.1, .078, .08)
  const twist = add(head, shape('chignon-twist', () => new T.TorusGeometry(.07, .016, 16, 56)), finish, 0, -.03, -.19)
  twist.rotation.x = .25
  for (const side of [-1, 1]) {
    lock(head, [new T.Vector3(side * .19, .04, -.02), new T.Vector3(side * .16, -.01, -.15), new T.Vector3(side * .06, -.04, -.21)], .02, .012, finish)
  }
}

/** A braid that falls from behind the right ear over the shoulder, ending in a soft tuft. */
function sideBraid(head: T.Object3D, finish: T.Material) {
  const path = new T.CatmullRomCurve3([
    new T.Vector3(.15, .02, -.13), new T.Vector3(.19, -.1, -.08), new T.Vector3(.2, -.24, 0), new T.Vector3(.18, -.38, .06)
  ])
  const count = 12
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const p = path.getPointAt(t)
    const size = .036 - .012 * t
    const leaf = add(head, fineBall(), finish, p.x + (i % 2 ? .01 : -.01), p.y, p.z)
    leaf.scale.set(size * .9, size * 1.4, size)
    leaf.rotation.z = i % 2 ? .5 : -.5
  }
  const end = path.getPointAt(1)
  lock(head, [end, end.clone().add(new T.Vector3(.005, -.05, .01)), end.clone().add(new T.Vector3(-.004, -.085, .016))], .022, .008, finish)
}

/** A small knot that gathers the top layer of long hair at the back of the crown. */
function halfUp(head: T.Object3D, finish: T.Material) {
  add(head, fineBall(), finish, 0, .14, -.21).scale.set(.062, .05, .05)
  for (const side of [-1, 1]) {
    lock(head, [new T.Vector3(side * .17, .13, -.06), new T.Vector3(side * .1, .15, -.18), new T.Vector3(side * .02, .14, -.21)], .02, .012, finish)
  }
}

/** Head pieces sit where the hairstyle leaves room: on a bun, at the temple, or at the back. */
function accessory(head: T.Object3D, look: Look, hair: T.Material) {
  if (!look.head) return
  const color = wardrobeColor(look.head, 0xeaa998)
  const trim = wardrobeColor(look.head, 0xfce3b7, 1)
  const temple = new T.Group()
  const at = (x: number, y: number, z: number) => {
    temple.position.set(x, y, z)
    facing(temple, capNormal(x, y, z))
    head.add(temple)
    return temple
  }
  switch (fashionItem(look.head)?.style ?? look.head) {
    case 'star': {
      const clip = at(.15, .15, .1)
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5
        const ray = add(clip, fineBall(), metal(color), Math.sin(a) * .022, Math.cos(a) * .022, 0)
        ray.scale.set(.011, .027, .008)
        ray.rotation.z = -a
      }
      add(clip, fineBall(), gloss(trim), 0, 0, .009).scale.setScalar(.012)
      break
    }
    case 'ribbon': {
      const band = add(head, shape('ribbon-headband', () => new T.TorusGeometry(.226, .02, 16, 96, Math.PI * .92)), fabric(color), 0, .04, .03)
      band.rotation.set(-.16, 0, Math.PI * .04)
      band.scale.set(1, 1, 1.4)
      const knot = at(.14, .20, .04)
      for (const side of [-1, 1]) {
        const loop = add(knot, fineBall(), fabric(color), side * .034, 0, .01)
        loop.scale.set(.035, .024, .012)
        loop.rotation.z = side * .4
      }
      add(knot, fineBall(), fabric(trim), 0, 0, .02).scale.setScalar(.012)
      break
    }
    case 'leaf': {
      const clip = at(.15, .15, .1)
      lock(clip, [new T.Vector3(-.05, -.025, 0), new T.Vector3(.05, .025, 0)], .006, .004, metal(trim))
      for (const side of [-1, 1]) for (const x of [-.025, 0, .025]) {
        const leaf = add(clip, fineBall(), metal(color), x, x * .45 + side * .015, .006)
        leaf.scale.set(.022, .011, .006)
        leaf.rotation.z = side * .65 + .4
      }
      break
    }
    case 'bow': {
      const knot = look.hair === 'bun' ? at(.006, .31, -.07) : at(-.14, .17, .1)
      for (const side of [-1, 1]) {
        const loop = add(knot, fineBall(), fabric(color), side * .042, 0, 0)
        loop.scale.set(.042, .03, .022)
        loop.rotation.z = side * .32
        lock(knot, [new T.Vector3(side * .01, -.01, 0), new T.Vector3(side * .03, -.045, -.004),
          new T.Vector3(side * .036, -.07, -.008)], .011, .007, fabric(color))
      }
      add(knot, fineBall(), fabric(trim), 0, 0, .008).scale.set(.018, .02, .02)
      break
    }
    case 'pearl': {
      const clip = at(-.15, .15, .1)
      clip.rotateZ(.35)
      lock(clip, [new T.Vector3(-.05, 0, 0), new T.Vector3(0, .004, .002), new T.Vector3(.05, 0, 0)], .007, .007, metal(trim))
      for (const x of [-.034, 0, .034]) add(clip, fineBall(), gloss(color), x, .002, .012).scale.setScalar(.015)
      break
    }
    case 'claw': {
      const clip = new T.Group()
      clip.position.set(.02, .1, -.235)
      clip.rotation.set(-.2, Math.PI, -.3)
      head.add(clip)
      const shell = gloss(color)
      add(clip, fineBall(), shell, 0, 0, .012).scale.set(.075, .03, .026)
      for (let i = -3; i <= 3; i++) {
        for (const side of [-1, 1]) {
          lock(clip, [new T.Vector3(i * .02, side * .015, .02), new T.Vector3(i * .021, side * .05, .002),
            new T.Vector3(i * .02, side * .056, -.022)], .008, .005, shell)
        }
      }
      add(clip, fineBall(), metal(trim), 0, 0, .036).scale.set(.012, .012, .006)
      break
    }
    case 'band': {
      const band = add(head, shape('headband', () => new T.TorusGeometry(.226, .013, 16, 96, Math.PI * .92)),
        fabric(color), 0, .04, .03)
      band.rotation.set(-.16, 0, Math.PI * .04)
      band.scale.set(1, 1, 1.4)
      break
    }
    case 'flower': {
      const pin = at(.145, .14, .125)
      blob(pin, hair, 0, 0, -.018, .024, .024, .025)
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * .4
        add(pin, fineBall(), fabric(color), Math.cos(a) * .026, Math.sin(a) * .026, 0).scale.set(.024, .024, .011)
      }
      add(pin, fineBall(), gloss(trim), 0, 0, .01).scale.set(.016, .016, .01)
      break
    }
  }
}

export function buildHead(body: T.Object3D, look: Look, skinColor: number) {
  const head = new T.Group()
  head.position.set(0, HEAD_HEIGHT, .012)
  body.add(head)
  const skin = skinFinish(skinColor)
  // A fine head surface, so the hairline where the cap crosses it is a smooth curve.
  add(head, fineBall(), skin).scale.set(HEAD.x, HEAD.y, HEAD.z)

  const hairColor = wardrobeColor(look.hairColor, 0x382c30)
  const hair = hairFinish(hairColor)
  const iris = gloss(wardrobeColor(look.eyes, 0x3a2525))
  const blush = new T.MeshBasicMaterial({ map: softSpot('236,128,116', .62), transparent: true, depthWrite: false })
  const eyes: T.Object3D[] = []
  const coverEars = ['waves', 'bob', 'long', 'lob', 'halfup'].includes(look.hair)

  for (const side of [-1, 1]) {
    const ex = side * .07, ey = -.008
    // The eye group's y scale is what Person.pose animates for blinking (0.028 open).
    const eye = new T.Group()
    eye.position.set(ex, ey, face(ex, ey, -.006))
    eye.scale.y = .028
    head.add(eye)
    add(eye, fineBall(), iris).scale.set(.025, 1.25, .014)
    eyes.push(eye)
    eyes.push(add(head, fineBall(), plain(0xfff7e8), ex - side * .004 - .004, ey + .012, face(ex, ey + .012, .006)))
    eyes.at(-1)!.scale.set(.0075, .0085, .004)
    const bx = side * .072
    lock(head, [-.028, 0, .026].map(dx => new T.Vector3(bx + side * dx, .058 + (dx === 0 ? .008 : 0),
      face(bx + side * dx, .06, .004))), .0075, .004, hair)
    const cx = side * .112, cy = -.052, cz = face(cx, cy, .003)
    const cheek = add(head, shape('cheek', () => new T.CircleGeometry(.034, 32)), blush, cx, cy, cz)
    cheek.castShadow = cheek.receiveShadow = false
    facing(cheek, new T.Vector3(cx / HEAD.x ** 2, cy / HEAD.y ** 2, cz / HEAD.z ** 2).normalize())
    if (!coverEars) {
      blob(head, skin, side * .198, -.025, .02, .028, .044, .026)
      add(head, fineBall(), metal(0xe0b35c), side * .206, -.075, .036).scale.setScalar(.016)
    }
  }
  blob(head, skin, 0, -.03, face(0, -.03, -.004), .016, .014, .012)
  const lips = new T.MeshStandardMaterial({ color: 0x9a4b45, roughness: .6 })
  const smile = lock(head, [-.022, 0, .022].map(dx => new T.Vector3(dx, -.072 - (dx === 0 ? .009 : 0), face(dx, -.075, .001))),
    .0055, .0045, lips)
  // The same mouth turned down, shown instead of the smile while the owner is hungry or thirsty.
  const frown = lock(head, [-.02, 0, .02].map(dx => new T.Vector3(dx, -.079 + (dx === 0 ? .006 : 0), face(dx, -.077, .001))),
    .0055, .0045, lips)
  frown.visible = false

  const sculpt: Sculpt = look.hair === 'curls' ? 'curls' : look.hair === 'crop' ? 'crop' : 'smooth'
  const cap = add(head, capShape(sculpt), hair, 0, CAP.cy, CAP.cz)
  cap.scale.set(CAP.x, CAP.y, CAP.z).multiplyScalar(sculpt === 'crop' || look.hair === 'pixie' ? .97 : 1)
  if (look.hair !== 'braid' && look.hair !== 'crop') {
    // Broad, flattened sections sweep across the forehead with their roots buried in the cap.
    blob(head, hair, -.025, .138, .115, .151, .049, .036).rotation.z = .24
    blob(head, hair, .107, .142, .103, .075, .044, .033).rotation.z = -.43
  }
  switch (look.hair) {
    case 'waves':
      curtain(head, hair, {
        knots: [[.15, .19], [.214, .09], [.236, -.04], [.242, -.16], [.236, -.27], [.222, -.36], [.214, -.4]],
        open: .84, waves: 9, depth: .05, drift: 1.5, flip: .022
      })
      break
    case 'bob':
      curtain(head, hair, {
        knots: [[.15, .19], [.216, .09], [.238, -.02], [.236, -.1], [.214, -.155], [.19, -.165]],
        open: .92, waves: 15, depth: .008, drift: .2, flip: 0
      })
      break
    case 'long':
      curtain(head, hair, {
        knots: [[.15, .19], [.212, .09], [.226, -.04], [.228, -.18], [.224, -.32], [.218, -.44]],
        open: .86, waves: 3, depth: .006, drift: 0, flip: 0
      })
      break
    case 'lob':
      curtain(head, hair, {
        knots: [[.15, .19], [.215, .09], [.236, -.03], [.24, -.13], [.232, -.22], [.222, -.26]],
        open: .9, waves: 8, depth: .03, drift: .9, flip: .012
      })
      break
    case 'halfup':
      curtain(head, hair, {
        knots: [[.15, .19], [.214, .09], [.236, -.04], [.242, -.16], [.236, -.27], [.226, -.34]],
        open: .84, waves: 9, depth: .045, drift: 1.4, flip: .018
      })
      halfUp(head, hair)
      break
    case 'pixie': {
      // A side-swept fringe that tapers past the temple.
      lock(head, [new T.Vector3(-.12, .15, .13), new T.Vector3(-.02, .16, .16), new T.Vector3(.1, .12, .14), new T.Vector3(.17, .06, .1)], .03, .012, hair)
      break
    }
    case 'pony': ponytail(head, hair); break
    case 'bun': bun(head, hair); break
    case 'braid': braid(head, hair); break
    case 'pigtails': pigtails(head, hair); break
    case 'spacebuns': spaceBuns(head, hair); break
    case 'chignon': chignon(head, hair); break
    case 'sidebraid': sideBraid(head, hair); break
  }
  accessory(head, look, hair)
  return { head, eyes, mouth: { smile, frown } }
}
