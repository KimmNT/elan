import * as T from 'three'
import { fashionItem, type Look } from '../content/wardrobe.ts'
import { buildHead } from './owner-hair.ts'
import { wardrobeColor } from './owner-style.ts'
import {
  add, fabric, fineBall, gloss, hex, lathe, leather, limb, lock, metal, panel, pattern, shape, skinFinish,
  type Knot
} from './owner-shapes.ts'

/**
 * The owner as smooth surfaces. The rig matches what Person.pose animates: a body that bobs and
 * turns, a head, an optional hem, and two-bone legs and arms whose skin bends at knee and elbow.
 */
export interface OwnerRig {
  root: T.Group
  body: T.Group
  head: T.Group
  hem?: T.Group
  legs: T.Bone[]
  knees: T.Bone[]
  arms: T.Bone[]
  forearms: T.Bone[]
  eyes: T.Object3D[]
  /** The smile and a hidden frown; Person.mood swaps them. */
  mouth: { smile: T.Object3D; frown: T.Object3D }
  cloth: T.Skeleton[]
}

const HIP = .65, KNEE = -.29, SHOULDER = .981, ELBOW = -.175, HEM = .705
const APRON = 0x92997a, APRON_TRIM = 0xa1a787

// Shirt outline from the tucked waist up to the neck. Patterns map v along it, u around it.
const TORSO: Knot[] = [[0, .795], [.152, .795], [.152, .8], [.168, .88], [.186, .95], [.178, 1.0], [.13, 1.045], [.07, 1.07], [0, 1.08]]

function torsoFinish(look: Look) {
  const base = wardrobeColor(look.top, 0x514a46)
  const accent = wardrobeColor(look.top, 0xf0d8be, 1)
  switch (fashionItem(look.top)?.style ?? look.top) {
    case 'stripes':
      return fabric(base, pattern(`stripes:${base}:${accent}`, (c, s) => {
        c.fillStyle = hex(base)
        c.fillRect(0, 0, s, s)
        c.fillStyle = hex(accent)
        for (const v of [.2, .42, .64]) c.fillRect(0, s * (1 - v) - 12, s, 24)
      }), 'stripes')
    case 'knit':
      return fabric(base, pattern(`knit:${base}:${accent}`, (c, s) => {
        c.fillStyle = hex(base)
        c.fillRect(0, 0, s, s)
        c.fillStyle = hex(accent)
        c.globalAlpha = .55
        for (let x = 0; x < s; x += 10) c.fillRect(x, 0, 3, s)
        c.globalAlpha = 1
        c.fillRect(0, s * .9, s, s * .1)
      }), 'knit')
    case 'wrap':
      return fabric(base, pattern(`wrap:${base}:${accent}`, (c, s) => {
        c.fillStyle = hex(base)
        c.fillRect(0, 0, s, s)
        // The front panel crosses from the left shoulder to the right waist.
        c.strokeStyle = hex(accent)
        c.lineWidth = 7
        c.beginPath()
        c.moveTo(s * .43, s * .06)
        c.bezierCurveTo(s * .5, s * .3, s * .56, s * .55, s * .62, s * .8)
        c.stroke()
      }), 'wrap')
    case 'vest':
    case 'cardigan':
      return fabric(base, pattern(`cardigan:${base}:${accent}`, (c, s) => {
        c.fillStyle = hex(base)
        c.fillRect(0, 0, s, s)
        // The blouse shows between the open fronts.
        c.fillStyle = hex(accent)
        c.beginPath()
        c.moveTo(s * .44, 0)
        c.lineTo(s * .56, 0)
        c.lineTo(s * .52, s * .85)
        c.lineTo(s * .48, s * .85)
        c.fill()
      }), 'cardigan')
    default:
      return fabric(base)
  }
}

function buildTorso(body: T.Group, look: Look, shoulders: number) {
  const torso = add(body, lathe(TORSO), torsoFinish(look))
  torso.scale.set(shoulders, 1, .7)
  const base = wardrobeColor(look.top, 0x514a46)
  const accent = wardrobeColor(look.top, 0xf0d8be, 1)
  const neck = (color: number, tube: number) => {
    const ring = add(body, shape(`neck:${tube}`, () => new T.TorusGeometry(.078, tube, 24, 72)), fabric(color), 0, 1.06, .006)
    ring.rotation.x = Math.PI / 2 - .12
    ring.scale.set(1.05 * Math.min(shoulders, 1.06), .82, 1)
  }
  const style = fashionItem(look.top)?.style ?? look.top
  if (look.top === 'stripes') neck(0xfbf1e1, .026)
  else if (look.top === 'knit') neck(accent, .02)
  else neck(base, .014)
  if (look.top === 'wrap') {
    const tie = new T.Group()
    tie.position.set(.07 * shoulders, .76, .095)
    body.add(tie)
    for (const side of [-1, 1]) add(tie, fineBall(), fabric(accent), side * .022, 0, 0).scale.set(.024, .016, .012)
    lock(tie, [new T.Vector3(0, 0, .004), new T.Vector3(.006, -.04, .008), new T.Vector3(.002, -.075, .004)], .009, .006, fabric(accent))
  }
  if (look.top === 'cardigan') {
    const button = metal(wardrobeColor('cardigan', 0xc9a35d, 2))
    for (const y of [.78, .84, .9, .96]) {
      const r = new T.SplineCurve(TORSO.map(([a, b]) => new T.Vector2(b, a))).getPoint((y - .7) / .38).y
      add(body, fineBall(), button, .03, y, r * .7 + .004).scale.set(.011, .011, .006)
    }
  }
  if (style === 'polo' || style === 'vest') {
    for (const side of [-1, 1]) {
      const collar = add(body, fineBall(), fabric(accent), side * .047, 1.035, .075)
      collar.scale.set(.045, .018, .025)
      collar.rotation.z = side * .55
    }
    for (const y of [.99, .955, .92]) add(body, fineBall(), metal(accent), 0, y, .128).scale.setScalar(.006)
  }
  if (style === 'hoodie') {
    const hood = add(body, shape('hoodie-hood', () => new T.TorusGeometry(.115, .034, 16, 64, Math.PI)), fabric(base), 0, 1.065, -.035)
    hood.rotation.set(-.45, 0, 0)
    for (const side of [-1, 1]) lock(body, [new T.Vector3(side*.04, 1.04, .095), new T.Vector3(side*.035, .94, .125)], .004, .004, fabric(accent))
    const pocket = add(body, fineBall(), fabric(accent), 0, .865, .112)
    pocket.scale.set(.065, .024, .008)
  }
  if (style === 'tunic') {
    const belt = add(body, shape('tunic-belt', () => new T.TorusGeometry(.157, .018, 12, 72)), fabric(accent), 0, .755, 0)
    belt.rotation.x = Math.PI / 2
    belt.scale.set(shoulders, .75, 1)
    add(body, fineBall(), metal(accent), .05, .755, .12).scale.set(.018, .018, .009)
  }
  return { base, accent, longSleeves: ['knit', 'cardigan', 'hoodie', 'tunic'].includes(style) }
}

function buildApron(body: T.Group, hem: T.Group, shoulders: number, hips: number, skirt: boolean, midi: boolean) {
  const cloth = fabric(APRON)
  const bib = add(body, panel([[.165, .79], [.18, .88], [.198, .95], [.19, .995]], 1.05), cloth)
  bib.scale.set(shoulders, 1, .72)
  const lower: Knot[] = skirt
    ? [[.29, -.215], [.266, -.12], [.222, -.02], [.18, .1]]
    : [[.2, -.18], [.192, -.08], [.178, .02], [.168, .1]]
  // Follow the longer, wider midi silhouette in the same space as the swinging hem.
  // A small radial clearance keeps the pleats beneath the apron as the rig moves.
  const apronOutline = midi ? lower.map(([r, y]) => [r + .025, y] as Knot) : lower
  const front = add(hem, panel(apronOutline, 2.1, 48), cloth)
  front.scale.set(hips * (midi ? 1.12 : 1), midi ? 1.42 : 1, skirt ? .82 * (midi ? 1.12 : 1) : .78)
  const pocket = add(hem, panel(apronOutline.map(([r, y]) => [r + .006, y] as Knot).slice(1, 3), .62, 20, 12), fabric(APRON_TRIM))
  pocket.scale.copy(front.scale)
  pocket.position.y = midi ? -.021 : -.015
  const waist = add(body, shape('apron-tie', () => new T.TorusGeometry(.162, .012, 12, 96)), cloth, 0, .79, 0)
  waist.rotation.x = Math.PI / 2
  waist.scale.set(hips * 1.02, .76, 1)
  for (const side of [-1, 1]) {
    lock(body, [new T.Vector3(side * .085 * shoulders, .99, .136), new T.Vector3(side * .1 * shoulders, 1.05, .05),
      new T.Vector3(side * .095 * shoulders, 1.04, -.08), new T.Vector3(side * .06, .9, -.132),
      new T.Vector3(side * .03, .8, -.12)], .012, .012, cloth)
    add(body, fineBall(), cloth, side * .035, .77, -.128).scale.set(.034, .02, .014)
  }
}

function buildSkirt(hem: T.Group, look: Look, hips: number) {
  const midi = fashionItem(look.bottoms)?.style === 'midi'
  const color = wardrobeColor(look.bottoms, 0x935a61)
  const band = wardrobeColor(look.bottoms, 0x73414b, 1)
  const geometry = shape('skirt:pleats', () => {
    const made = lathe([[.265, .5 - HEM], [.245, .58 - HEM], [.212, .67 - HEM], [.176, .755 - HEM], [.153, .81 - HEM]], 112, 36).clone()
    const position = made.getAttribute('position')
    const v = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      const t = T.MathUtils.clamp((.81 - HEM - v.y) / .31, 0, 1)
      const pleat = Math.cos(Math.atan2(v.x, v.z) * 16)
      const k = 1 + .045 * t * pleat
      position.setXYZ(i, v.x * k, v.y + .006 * t * t * pleat, v.z * k)
    }
    made.computeVertexNormals()
    return made
  })
  const finish = fabric(color, pattern(`hem:${color}:${band}`, (c, s) => {
    c.fillStyle = hex(color)
    c.fillRect(0, 0, s, s)
    c.fillStyle = hex(band)
    c.fillRect(0, s - 10, s, 10)
  }), 'hem')
  const skirtMesh = add(hem, geometry, finish)
  skirtMesh.scale.set(hips * (midi ? 1.12 : 1), midi ? 1.42 : 1, .8 * (midi ? 1.12 : 1))
  const waist = add(hem, shape('skirt-band', () => new T.TorusGeometry(.153, .017, 16, 96)), fabric(band), 0, .805 - HEM, 0)
  waist.rotation.x = Math.PI / 2
  waist.scale.set(hips, .8, 1)
}

function buildShoe(knee: T.Bone, look: Look) {
  const main = wardrobeColor(look.shoes, 0xeadbc5)
  const trim = wardrobeColor(look.shoes, 0x6c5140, 1)
  const sole = (depth: number, color: number, y: number) => {
    const geometry = shape(`sole:${depth}`, () => {
      const footprint = new T.Shape()
      footprint.absellipse(0, 0, .072, .126, 0, Math.PI * 2, false, 0)
      const made = new T.ExtrudeGeometry(footprint, {
        depth, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 4, curveSegments: 48
      })
      made.rotateX(-Math.PI / 2)
      return made
    })
    add(knee, geometry, leather(color), 0, y, .035)
  }
  const style = fashionItem(look.shoes)?.style ?? look.shoes
  switch (style) {
    case 'chelsea':
    case 'hightop':
    case 'boots': {
      const upper = style === 'hightop' ? fabric(main) : leather(main)
      sole(.016, trim, -.358)
      add(knee, fineBall(), upper, 0, -.305, .045).scale.set(.072, .052, .118)
      add(knee, lathe([[.064, -.335], [.068, -.27], [.066, -.21], [.069, -.17]], 48, 20), upper)
      const cuff = add(knee, shape('boot-cuff', () => new T.TorusGeometry(.069, .011, 14, 56)), leather(trim), 0, -.17, 0)
      cuff.rotation.x = Math.PI / 2
      if (style === 'chelsea') add(knee, fineBall(), fabric(trim), .061, -.235, 0).scale.set(.01, .045, .045)
      if (style === 'hightop') for (const z of [.05, .08, .11]) lock(knee, [new T.Vector3(-.025, -.268, z), new T.Vector3(.025, -.268, z)], .005, .005, fabric(trim))
      add(knee, shape('heel', () => new T.CylinderGeometry(.05, .056, .045, 32)), leather(trim), 0, -.337, -.055)
      break
    }
    case 'sandal': {
      sole(.012, trim, -.358)
      add(knee, fineBall(), leather(trim), 0, -.337, .045).scale.set(.064, .02, .11)
      for (const z of [.035, .09]) lock(knee, [new T.Vector3(-.06, -.335, z), new T.Vector3(0, -.31, z), new T.Vector3(.06, -.335, z)], .012, .012, leather(main))
      break
    }
    case 'maryjane':
    case 'flats': {
      sole(.006, trim, -.358)
      add(knee, fineBall(), leather(main), 0, -.33, .05).scale.set(.066, .032, .114)
      if (style === 'maryjane') lock(knee, [new T.Vector3(-.06, -.32, .03), new T.Vector3(0, -.285, .03), new T.Vector3(.06, -.32, .03)], .008, .008, leather(trim))
      else add(knee, fineBall(), fabric(trim), 0, -.31, .12).scale.set(.024, .012, .01)
      break
    }
    case 'loafers': {
      sole(.012, 0x3a2a24, -.358)
      add(knee, fineBall(), leather(main), 0, -.318, .045).scale.set(.07, .046, .118)
      lock(knee, [new T.Vector3(-.03, -.285, .095), new T.Vector3(0, -.279, .1), new T.Vector3(.03, -.285, .095)],
        .006, .006, metal(trim))
      break
    }
    default: {
      sole(.016, wardrobeColor('cream', 0xfff2df, 1), -.358)
      add(knee, fineBall(), fabric(main), 0, -.315, .045).scale.set(.07, .05, .118)
      add(knee, fineBall(), fabric(0xfff2df), 0, -.326, .118).scale.set(.052, .03, .05)
      for (const z of [.06, .085, .11]) {
        lock(knee, [new T.Vector3(-.026, -.276 - z * .1, z), new T.Vector3(0, -.27 - z * .1, z + .006),
          new T.Vector3(.026, -.276 - z * .1, z)], .005, .005, fabric(0xfff7e8))
      }
    }
  }
}

function buildWrist(forearm: T.Bone, id: string | undefined) {
  if (!id) return
  // Between the sleeve cuff and the hand, so long sleeves never cover it.
  const y = -.132
  const ring = (radius: number, tube: number, finish: T.Material, z = 0) => {
    const made = add(forearm, shape(`wrist:${radius}:${tube}`, () => new T.TorusGeometry(radius, tube, 14, 56)), finish, 0, y, z)
    made.rotation.x = Math.PI / 2
    return made
  }
  const style = fashionItem(id)?.style ?? id
  if (style === 'cuff' || style === 'cord') {
    ring(.042, style === 'cuff' ? .012 : .005, style === 'cuff' ? gloss(wardrobeColor(id, 0x79a49b)) : fabric(wardrobeColor(id, 0x79a49b)))
    add(forearm, fineBall(), metal(wardrobeColor(id, 0xe1bb76, 1)), 0, y, .045).scale.setScalar(style === 'cuff' ? .009 : .013)
  } else if (id === 'watch') {
    ring(.039, .009, leather(wardrobeColor('watch', 0x49372e)))
    const rim = add(forearm, shape('watch-rim', () => new T.CylinderGeometry(.022, .022, .01, 40)),
      metal(wardrobeColor('watch', 0xf9d18b, 1)), 0, y, .045)
    rim.rotation.x = Math.PI / 2
    const dial = add(forearm, shape('watch-dial', () => new T.CylinderGeometry(.018, .018, .004, 40)),
      gloss(wardrobeColor('watch', 0xfff1dc, 2)), 0, y, .051)
    dial.rotation.x = Math.PI / 2
  } else if (id === 'gold') {
    ring(.041, .008, metal(wardrobeColor('gold', 0xe3b251)), .004).rotation.x += .12
  } else {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6
      add(forearm, fineBall(), gloss(wardrobeColor('beads', 0x78bfb6, i % 2)),
        Math.cos(a) * .043, y, Math.sin(a) * .043).scale.setScalar(.0115)
    }
  }
}

export function buildOwner(parent: T.Object3D, look: Look): OwnerRig {
  const root = new T.Group()
  parent.add(root)
  const body = new T.Group()
  root.add(body)
  const shoulders = look.gender === 'male' ? 1.13 : 1
  const hips = look.gender === 'male' ? .96 : 1
  const skinColor = wardrobeColor(look.skin, 0xe5b69a)
  const skin = skinFinish(skinColor)
  const bottomStyle = fashionItem(look.bottoms)?.style ?? look.bottoms
  const skirt = bottomStyle === 'skirt' || bottomStyle === 'midi'
  const pants = wardrobeColor(look.bottoms, 0x595e5f)
  const pantsTrim = wardrobeColor(look.bottoms, 0x87a6bd, 1)

  const top = buildTorso(body, look, shoulders)
  add(body, lathe([[.05, 1.0], [.052, 1.08], [.048, 1.15], [.06, 1.2]], 40, 12), skin)
  const { head, eyes, mouth } = buildHead(body, look, skinColor)

  // The hem swings when walking and drapes over the lap when seated: the skirt, or the apron front.
  const hem = new T.Group()
  hem.position.y = HEM
  body.add(hem)
  if (skirt) buildSkirt(hem, look, hips)
  else {
    // Shallow enough that the legs' tops round out the front, so the seat never reads as a pouch.
    const seat = add(body, lathe([[0, .64], [.13, .645], [.16, .69], [.164, .74], [.152, .8], [0, .8]], 48, 24), fabric(pants))
    seat.scale.set(hips, 1, .6)
    const band = add(body, shape('trouser-band', () => new T.TorusGeometry(.153, .012, 12, 96)), fabric(look.bottoms === 'wide' ? pantsTrim : pants), 0, .795, 0)
    band.rotation.x = Math.PI / 2
    band.scale.set(hips, .72, 1)
  }
  if (look.apron) buildApron(body, hem, shoulders, hips, skirt, bottomStyle === 'midi')

  const rig: OwnerRig = { root, body, head, hem: skirt || look.apron ? hem : undefined, legs: [], knees: [], arms: [], forearms: [], eyes, mouth, cloth: [] }
  for (const side of [-1, 1]) {
    const leg = new T.Bone()
    leg.position.set(side * .088 * hips, HIP, 0)
    root.add(leg)
    const knee = new T.Bone()
    knee.position.y = KNEE
    leg.add(knee)
    rig.cloth.push(limb(leg, knee, [[0, .05], [.066, .03], [.071, -.08], [.062, -.2], [.055, -.29], [.056, -.36],
      [.046, -.48], [.04, -.57], [0, -.59]], KNEE, .05, skin))
    if (!skirt) {
      const wide = bottomStyle === 'wide' || bottomStyle === 'palazzo'
      const shorts = bottomStyle === 'shorts'
      const cuff = wide ? .1 : .064
      const trouserShape: Knot[] = shorts
        ? [[0, .11], [.086, .09], [.09, -.05], [.09, -.19], [.085, -.21], [0, -.215]]
        : [[0, .11], [.086, .09], [.09, -.05], [.081, -.2], [.074, -.29],
          [wide ? .09 : .071, -.4], [cuff, -.52], [cuff, -.545], [0, -.552]]
      rig.cloth.push(limb(leg, knee, trouserShape, KNEE, .05, fabric(pants)))
      if (bottomStyle === 'jogger') {
        const cuffRing = add(knee, shape('jogger-cuff', () => new T.TorusGeometry(.063, .013, 12, 48)), fabric(pantsTrim), 0, -.235, 0)
        cuffRing.rotation.x = Math.PI / 2
      }
      if (look.bottoms === 'denim') {
        const roll = add(knee, shape('denim-cuff', () => new T.TorusGeometry(.066, .012, 12, 48)), fabric(pantsTrim), 0, -.235, 0)
        roll.rotation.x = Math.PI / 2
      }
    }
    buildShoe(knee, look)
    rig.legs.push(leg)
    rig.knees.push(knee)

    // A fixed shoulder angle keeps the hands clear of the hips and skirt; pose turns the arm inside it.
    const shoulder = new T.Group()
    shoulder.position.set(side * .191 * shoulders, SHOULDER, .006)
    shoulder.rotation.z = side * .12
    body.add(shoulder)
    const arm = new T.Bone()
    shoulder.add(arm)
    const elbow = new T.Bone()
    elbow.position.y = ELBOW
    arm.add(elbow)
    rig.cloth.push(limb(arm, elbow, [[0, -.06], [.04, -.085], [.041, -.175], [.039, -.25], [.034, -.315], [0, -.33]],
      ELBOW, .035, skin))
    if (top.longSleeves) {
      rig.cloth.push(limb(arm, elbow, [[0, .045], [.058, .025], [.064, -.06], [.055, -.175], [.049, -.25], [.047, -.29], [0, -.296]],
        ELBOW, .035, fabric(top.base)))
      const cuff = add(elbow, shape('sleeve-cuff', () => new T.TorusGeometry(.046, .01, 12, 48)),
        fabric(look.top === 'knit' ? top.accent : top.base), 0, -.115, 0)
      cuff.rotation.x = Math.PI / 2
    } else {
      add(arm, lathe([[0, .035], [.052, .02], [.074, -.03], [.077, -.09], [.064, -.14], [.045, -.155], [0, -.16]]),
        fabric(top.base))
    }
    // Relaxed mitten hand: palm towards the leg, a short thumb rooted inside it, fingers curled in.
    const hand = add(elbow, lathe([[.033, -.125], [.037, -.148], [.043, -.172], [.044, -.198], [.039, -.222], [.024, -.238], [0, -.243]], 40, 28), skin)
    hand.scale.set(.82, 1, 1.02)
    hand.rotation.z = -side * .12
    lock(elbow, [new T.Vector3(-side * .004, -.145, .006), new T.Vector3(-side * .008, -.162, .028),
      new T.Vector3(-side * .006, -.178, .036)], .02, .016, skin)
    buildWrist(elbow, look.wrist[side < 0 ? 0 : 1])
    rig.arms.push(arm)
    rig.forearms.push(elbow)
  }
  return rig
}
