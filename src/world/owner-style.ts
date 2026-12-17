import * as T from 'three'
import type { Object3D } from 'three'
import { wardrobeItems, type Look } from '../content/wardrobe.ts'
import { box, cylinder, finish, group, oval } from './props.ts'

export function wardrobeColor(id: string, fallback: number, index = 0) {
  const colors = wardrobeItems.find(item => item.id === id)?.colors
  return colors?.[index] ?? fallback
}

export function ownerHair(head: Object3D, look: Look, hair: number) {
  const cropped = look.hair === 'crop'
  oval(head, 0, .057, -.039, .197, cropped ? .187 : .211, .177, hair)
  if (cropped) {
    for (let i = -2; i <= 2; i++) {
      oval(head, i * .053, .154 - Math.abs(i) * .01, .102, .065, .058, .061, hair).rotation.z = .52
    }
  } else {
    oval(head, -.066, .119, .106, .14, .067, .083, hair).rotation.z = .39
    oval(head, .115, .087, .092, .067, .101, .074, hair).rotation.z = .44
  }
  switch (look.hair) {
    case 'bun':
      oval(head, .006, .221, -.098, .113, .095, .109, hair)
      break
    case 'bob':
      for (const side of [-1, 1]) {
        oval(head, .153 * side, -.063, -.016, .064, .139, .117, hair).rotation.z = side * .17
      }
      break
    case 'pony':
      oval(head, 0, .144, -.19, .053, .048, .041, 0xc98679)
      oval(head, .012, -.029, -.252, .083, .213, .087, hair).rotation.z = .23
      oval(head, .056, -.182, -.229, .061, .086, .064, hair).rotation.z = .45
      break
    case 'waves':
    case 'curls':
      for (const side of [-1, 1]) {
        const curl = look.hair === 'curls'
        for (let i = 0; i < (curl ? 3 : 5); i++) {
          const y = .168 - i * (curl ? .066 : .087)
          const x = side * (.155 + (i % 2) * .032)
          oval(head, x, y, -.075 - .015 * i, curl ? .086 : .076, curl ? .077 : .125,
            .092, hair).rotation.z = side * (i % 2 ? -.34 : .28)
        }
      }
      break
    case 'braid':
      for (let i = -5; i <= 5; i++) {
        const angle = i * .23
        oval(head, Math.sin(angle) * .182, .035 + Math.cos(angle) * .203, .044 + (i % 2) * .012,
          .054, .035, .035, hair).rotation.z = -angle + (i % 2 ? .52 : -.52)
      }
      oval(head, 0, .088, -.17, .106, .072, .057, hair)
      break
  }
  if (!look.head) return
  const color = wardrobeColor(look.head, 0xeaa998)
  const snug = cropped ? -.027 : 0
  if (look.head === 'band') {
    for (let i = -6; i <= 6; i++) {
      const angle = (i / 6) * 1.35
      oval(head, Math.sin(angle) * .193, .055 + Math.cos(angle) * (.195 + snug), -.006,
        .032, .024, .046, color).rotation.z = -angle
    }
    return
  }
  if (look.head === 'claw') {
    const clip = group(head, .115, .133 + snug, -.149)
    clip.rotation.z = -.38
    box(clip, 0, 0, 0, .074, .12, .076, color)
    for (const x of [-.037, .037]) for (const y of [-.032, .032]) {
      box(clip, x, y, .03, .042, .018, .08, color, .008)
    }
    return
  }
  const bowOnBun = look.head === 'bow' && look.hair === 'bun'
  const accessory = group(head, bowOnBun ? .015 : -.126, bowOnBun ? .226 : .158 + snug,
    bowOnBun ? .086 : .123 - snug)
  accessory.rotation.z = bowOnBun ? 0 : .30
  if (look.head === 'bow') {
    for (const side of [-1, 1]) {
      oval(accessory, side * .045, 0, 0, .044, .035, .033, color).rotation.z = side * .37
    }
    oval(accessory, 0, 0, .013, .021, .022, .032, 0xfce3b7)
  } else if (look.head === 'pearl') {
    box(accessory, 0, 0, 0, .105, .021, .018, 0xc49c58, .006)
    for (const x of [-.035, 0, .035]) oval(accessory, x, 0, .014, .016, .016, .016, color)
  } else if (look.head === 'flower') {
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * .4
      oval(accessory, Math.cos(angle) * .028, Math.sin(angle) * .028, 0, .023, .023, .014, color)
    }
    oval(accessory, 0, 0, .014, .018, .018, .012, 0xe6ba6c)
  }
}

export function ownerTop(body: Object3D, look: Look, shirt: number, width: number) {
  const top = group(body, 0, 0, 0)
  top.scale.x = width
  const accent = wardrobeColor(look.top, 0xf0d8be, 1)
  switch (look.top) {
    case 'knit':
      for (const x of [-.116, -.058, 0, .058, .116]) {
        const z = .107 + (.12 - Math.abs(x)) * .17
        box(top, x, .856, z, .013, .327, .018, accent, .006)
      }
      break
    case 'wrap':
      for (const side of [-1, 1]) {
        box(top, side * .046, .905, .116, .034, .266, .024, accent).rotation.z = side * -.6
      }
      oval(top, -.126, .747, .117, .048, .026, .027, accent)
      break
    case 'cardigan':
      box(top, 0, .862, .119, .082, .34, .025, accent, .009)
      for (const y of [.759, .827, .895, .962]) oval(top, 0, y, .14, .011, .011, .008, shirt)
      break
    default:
      break
  }
}

let stripedTorso: T.SphereGeometry | undefined

/** Assign stripes to the body surface so the edges never intersect another mesh. */
export function stripeShirt(torso: T.Mesh, shirt: number) {
  if (!stripedTorso) {
    const slices = 24, rows = 36
    stripedTorso = new T.SphereGeometry(1, slices, rows)
    let offset = 0
    for (let row = 0; row < rows; row++) {
      const count = slices * (row === 0 || row === rows - 1 ? 3 : 6)
      const stripe = row >= 8 && row <= 28 && row % 6 >= 2 && row % 6 <= 3
      const materialIndex = stripe ? 1 : 0
      const previous = stripedTorso.groups.at(-1)
      if (previous?.materialIndex === materialIndex) previous.count += count
      else stripedTorso.addGroup(offset, count, materialIndex)
      offset += count
    }
  }
  torso.geometry = stripedTorso
  torso.material = [finish(shirt), finish(wardrobeColor('stripes', 0x415871, 1))]
}

export function ownerShoe(knee: Object3D, look: Look) {
  const color = wardrobeColor(look.shoes, 0xeadbc5)
  const sole = wardrobeColor(look.shoes, 0x6c5140, 1)
  if (look.shoes === 'cream') {
    oval(knee, 0, -.298, .042, .089, .063, .138, color)
    for (const z of [.064, .085, .106]) box(knee, 0, -.249, z, .068, .009, .012, 0xf7ead0, .003)
    return
  }
  const boots = look.shoes === 'boots'
  box(knee, 0, -.337, .045, .161, .042, .245, sole, .025)
  oval(knee, 0, -.302, .055, .084, boots ? .066 : .047, .129, color)
  if (boots) {
    cylinder(knee, 0, -.247, .007, .076, .079, .127, color)
    box(knee, .059, -.238, .053, .012, .062, .016, sole, .005)
  } else {
    box(knee, 0, -.267, .059, .147, .021, .033, sole, .007)
    if (look.shoes === 'loafers') box(knee, 0, -.253, .066, .054, .014, .026, 0xcb9b58, .005)
  }
}

const trousers = new Map<string, T.LatheGeometry>()

/** A single cloth surface bends between the hip and knee, with the hem tucked into the shoe. */
export function ownerTrouserLeg(root: T.Group, thigh: T.Bone, knee: T.Bone, look: Look, color: number) {
  const boot = look.shoes === 'boots'
  const wide = look.bottoms === 'wide'
  const key = look.bottoms + (boot ? ':boot' : '')
  let geometry = trousers.get(key)
  if (!geometry) {
    const hem = boot ? -.52 : -.555
    const cuff = boot ? .064 : wide ? .10 : .063
    const rings = [
      [0, hem], [cuff * .80, hem], [cuff, hem + .013], [cuff, hem + .038],
      [wide ? .092 : .073, -.407], [wide ? .086 : .076, -.29],
      [.087, -.168], [.092, -.048], [.088, .033], [.080, .098], [0, .098]
    ]
    geometry = new T.LatheGeometry(rings.map(([r, y]) => new T.Vector2(r, y)), 24)
    geometry.scale(1, 1, 1.12)
    const position = geometry.getAttribute('position')
    const indices = [], weights = []
    for (let i = 0; i < position.count; i++) {
      const shin = 1 - T.MathUtils.smoothstep(position.getY(i), -.36, -.215)
      indices.push(0, 1, 0, 0)
      weights.push(1 - shin, shin, 0, 0)
    }
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
    geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
    trousers.set(key, geometry)
  }
  const cloth = new T.SkinnedMesh(geometry, finish(color))
  cloth.position.copy(thigh.position)
  cloth.castShadow = cloth.receiveShadow = true
  cloth.frustumCulled = false
  root.add(cloth)
  root.updateWorldMatrix(true, true)
  const skeleton = new T.Skeleton([thigh, knee])
  cloth.bind(skeleton, cloth.matrixWorld)
  return skeleton
}

export function ownerWrist(elbow: Object3D, id: string) {
  const color = wardrobeColor(id, id === 'gold' ? 0xcd9d5a : 0x8a6056)
  const y = -.146
  if (id === 'beads') {
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5
      oval(elbow, Math.cos(angle) * .045, y, .016 + Math.sin(angle) * .045,
        .013, .013, .013, i % 2 ? color : wardrobeColor(id, color, 1))
    }
  } else {
    cylinder(elbow, 0, y, .016, .0485, .047, id === 'watch' ? .034 : .018, color)
    if (id === 'watch') {
      oval(elbow, 0, y, .062, .029, .03, .012, 0xc59b62)
      oval(elbow, 0, y, .072, .021, .022, .008, 0xf6e5be)
      box(elbow, .002, y + .004, .080, .006, .023, .005, 0x685145, .002).rotation.z = -.45
    }
  }
}
