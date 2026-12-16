import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Finish = number | T.Material
export const wood = 0xb4835c, sage = 0x78856d, rose = 0xbe827e
const ivory = 0xe6d5ba, iron = 0x4a4842, gold = 0xc6a368
const brass = new T.MeshStandardMaterial({ color: 0xba904d, roughness: .44, metalness: .42 })
const bulb = new T.MeshStandardMaterial({ color: 0xffefd1, emissive: 0xffbb66, emissiveIntensity: .42 })
const materials = new Map<number, T.MeshStandardMaterial>()
const shapes = new Map<string, T.BufferGeometry>()
function finish(value: Finish) {
  if (typeof value !== 'number') return value
  if (!materials.has(value)) materials.set(value, new T.MeshStandardMaterial({ color: value, roughness: .83 }))
  return materials.get(value)!
}
function shape(key: string, factory: () => T.BufferGeometry) {
  if (!shapes.has(key)) shapes.set(key, factory())
  return shapes.get(key)!
}
function mesh(parent: T.Object3D, geometry: T.BufferGeometry, value: Finish, x: number, y: number, z: number) {
  const part = new T.Mesh(geometry, finish(value))
  part.position.set(x, y, z)
  part.castShadow = part.receiveShadow = true
  parent.add(part)
  return part
}
export function box(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, value: Finish, r = .025) {
  const geometry = shape(`box:${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r))
  return mesh(parent, geometry, value, x, y, z)
}
export function oval(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, value: Finish) {
  const part = mesh(parent, shape('sphere', () => new T.SphereGeometry(1, 18, 12)), value, x, y, z)
  part.scale.set(w, h, d)
  return part
}
export function cylinder(parent: T.Object3D, x: number, y: number, z: number, top: number, bottom: number, h: number, value: Finish) {
  return mesh(parent, shape(`c:${top},${bottom},${h}`, () => new T.CylinderGeometry(top, bottom, h, 20)), value, x, y, z)
}
function stem(parent: T.Object3D, from: T.Vector3, to: T.Vector3, radius: number, value: Finish) {
  const delta = to.clone().sub(from)
  const mid = from.clone().lerp(to, .5)
  const pole = cylinder(parent, mid.x, mid.y, mid.z, radius, radius, delta.length(), value)
  pole.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
  return pole
}
export function group(parent: T.Object3D, x: number, y: number, z: number) {
  const object = new T.Group()
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
export function plant(parent: T.Object3D, x: number, y: number, z: number, size: number, pot = 0xb77f68) {
  const model = group(parent, x, y, z)
  model.scale.setScalar(size)
  cylinder(model, 0, .22, 0, .25, .19, .44, pot)
  cylinder(model, 0, .42, 0, .255, .248, .055, pot)
  cylinder(model, 0, .447, 0, .226, .226, .02, 0x544138)
  const soil = new T.Vector3(0, .45, 0)
  const leafColors = [0x637649, 0x88945a, 0x899c64, 0x516946]
  const dryColors = [0xaa843e, 0xc19a50, 0xb59150, 0x926538]
  const shoots: {
    stalk: ReturnType<typeof stem>; leaf: ReturnType<typeof oval>
    tip: T.Vector3; wilt: T.Vector3; angle: number; index: number
  }[] = []
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4
    const offset = .25 + (i % 3) * .08
    const tip = new T.Vector3(Math.cos(angle) * offset, .74 + (i % 5) * .14, Math.sin(angle) * offset)
    const stalk = stem(model, soil, tip, .013, 0x657449)
    const leaf = oval(model, tip.x, tip.y, tip.z, .11, .23, .035, leafColors[i % 4])
    leaf.rotation.set(.48, -angle, -.65)
    const wilt = new T.Vector3(Math.cos(angle) * (offset + .18), .62 + (i % 5) * .085, Math.sin(angle) * (offset + .18))
    shoots.push({ stalk, leaf, tip, wilt, angle, index: i % 4 })
  }
  return (dry: boolean) => {
    for (const { stalk, leaf, tip, wilt, angle, index } of shoots) {
      const end = dry ? wilt : tip
      const direction = end.clone().sub(soil)
      stalk.position.copy(soil).lerp(end, .5)
      stalk.scale.y = direction.length() / tip.distanceTo(soil)
      stalk.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize())
      stalk.material = finish(dry ? 0x9b703e : 0x657449)
      leaf.position.copy(end)
      leaf.rotation.set(.48, -angle, dry ? -1.97 : -.65)
      leaf.material = finish((dry ? dryColors : leafColors)[index])
    }
  }
}
function polish(parent: T.Object3D, x: number, y: number, z: number, color: number) {
  box(parent, x, y + .066, z, .095, .132, .089, color, .012)
  cylinder(parent, x, y + .18, z, .031, .031, .1, ivory)
}
export function taskLamp(parent: T.Object3D, x: number, y: number, z: number) {
  const base = group(parent, x, y, z)
  const coat = [
    cylinder(base, 0, .035, 0, .14, .15, .07, sage),
    stem(base, new T.Vector3(0, .055, 0), new T.Vector3(0, .585, -.07), .034, sage),
    stem(base, new T.Vector3(0, .585, -.07), new T.Vector3(-.25, .725, -.20), .035, sage),
    cylinder(base, -.29, .655, -.24, .09, .18, .20, sage)
  ]
  coat[3].rotation.z = .28
  oval(base, -.275, .55, -.24, .13, .024, .13, bulb)
  return (upgraded: boolean) => {
    for (const part of coat) part.material = upgraded ? brass : finish(sage)
  }
}
export function manicureTools(parent: T.Object3D) {
  box(parent, 0, .067, 0, 1.30, .134, .75, wood, .08)
  box(parent, 0, .14, 0, 1.15, .07, .62, ivory, .035)
  box(parent, -.36, .22, -.05, .28, .12, .43, rose, .05)
  for (const [i, color] of [rose, 0x9b78a5, sage].entries()) polish(parent, -.06 + i * .155, .17, -.12, color)
  const file = box(parent, .20, .186, .19, .60, .035, .08, 0xaf7865, .014)
  file.rotation.y = .14
  const handle = box(parent, .39, .192, .083, .27, .037, .047, gold, .018)
  handle.rotation.y = -.14
  box(parent, .19, .192, .055, .16, .025, .027, 0xa5a39b, .009).rotation.y = -.14
}
export function manicure(parent: T.Object3D, x: number, z: number) {
  const table = group(parent, x, 0, z)
  box(table, 0, .82, 0, 2.12, .13, .86, wood, .055)
  for (const dx of [-.91, .91]) for (const dz of [-.31, .31]) {
    box(table, dx, .4, dz, .12, .8, .12, wood)
  }
  box(table, 0, .68, .32, 1.9, .12, .09, 0x9f7454)
  box(table, -.16, .92, .15, .66, .11, .24, rose, .05)
  const colors = [0xc57278, 0xa877a5, 0x80a995, 0xe7aa83]
  colors.forEach((color, i) => polish(table, .29 + i * .13, .89, -.13, color))
  const planter = group(table, -.79, .887, -.16)
  plant(planter, 0, 0, 0, .32, ivory)
  const setLamp = taskLamp(table, .85, .875, .18)
  seat(table, 0, -.81, sage)
  return { table, planter, setLamp }
}
function seat(parent: T.Object3D, x: number, z: number, color: number) {
  box(parent, x, .44, z, .60, .13, .52, color, .064)
  box(parent, x, .71, z - .24, .58, .36, .1, color, .047)
  for (const dx of [-.21, .21]) for (const dz of [-.18, .18]) box(parent, x + dx, .205, z + dz, .06, .41, .06, iron)
}
export function bench(parent: T.Object3D, x: number, z: number) {
  const model = group(parent, x, 0, z)
  model.rotation.y = -Math.PI / 2
  box(model, 0, .3, 0, 2.52, .25, .62, wood)
  box(model, 0, .45, 0, 2.48, .16, .64, rose, .07)
  box(model, 0, .72, -.29, 2.51, .52, .19, 0xad7272, .07)
  for (const dx of [-1.08, 1.08]) box(model, dx, .13, 0, .12, .26, .5, wood)
  const pillow = box(model, -.97, .66, .03, .37, .34, .18, 0xdcc7a0, .085)
  pillow.rotation.z = .22
  box(model, 1.02, .66, .03, .36, .33, .18, 0xcfb3a0, .075)
}
export function counter(parent: T.Object3D, x: number, z: number) {
  const model = group(parent, x, 0, z)
  box(model, 0, .49, 0, 1.52, .96, .84, sage, .085)
  box(model, 0, .96, 0, 1.65, .11, .94, wood, .053)
  for (let i = -6; i <= 6; i++) box(model, i * .105, .47, .422, .026, .75, .026, 0x6d7962)
  box(model, -.21, 1.04, 0, .37, .06, .3, iron)
  box(model, -.21, 1.18, 0, .09, .22, .09, iron)
  const screen = box(model, -.21, 1.31, 0, .61, .37, .075, iron)
  screen.rotation.x = -.16
  const desktop=canvasMaterial(320,180,c=>{
    c.fillStyle='#606e5f'
    c.fillRect(0,0,320,180)
    c.fillStyle='#fff0d0'
    c.textAlign='center'
    c.font='italic 90px Georgia'
    c.fillText('élan',160,114)
  })
  desktop.emissiveMap=desktop.map
  desktop.emissive.setHex(0x998878)
  box(model,-.21,1.317,.04,.55,.31,.01,desktop,.002).rotation.x=-.16
  box(model, .34, 1.09, .14, .29, .14, .22, iron)
  box(model, .34, 1.173, .14, .17, .025, .13, ivory)
  plant(model, .52, 1.017, -.22, .34)
}
export function canvasMaterial(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, roughness: .89 })
}
export function builtIns(parent: T.Object3D) {
  box(parent, -1.12, 2.03, -3.48, 2.84, .11, .43, wood)
  for (let i = 0; i < 10; i++) polish(parent, -2.37 + i * .15, 2.085, -3.53, [rose, 0xa16a70, 0xcda48b, 0x99696c, sage][i % 5])
  for (let i = 0; i < 3; i++) box(parent, -.36, 2.122 + i * .074, -3.53, .47, .074, .22, i % 2 ? ivory : 0xc9ae9a)
  const sign = canvasMaterial(512, 256, ctx => {
    ctx.fillStyle = '#e9dbc0'
    ctx.fillRect(0, 0, 512, 256)
    ctx.strokeStyle = '#a79b7d'
    ctx.lineWidth = 3
    ctx.strokeRect(14, 14, 484, 228)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#535d49'
    ctx.font = '126px Georgia'
    ctx.fillText('élan', 256, 155)
    ctx.font = '23px Georgia'
    ctx.fillText('T I Ệ M   M Ó N G', 256, 205)
  })
  box(parent, 1.24, 2.1, -3.64, 1.53, .82, .07, wood)
  box(parent, 1.24, 1.88, -3.53, 1.72, .87, .065, wood)
  box(parent, 1.24, 1.88, -3.49, 1.66, .81, .02, sign, .005)
  plant(parent, -.65, 2.085, -3.45, .44, ivory)
  box(parent, 3.74, .47, -3.38, 1.22, .94, .62, 0x868771)
  box(parent, 3.74, .95, -3.38, 1.29, .085, .68, wood)
  for (const dx of [-.31, .31]) box(parent, 3.74 + dx, .46, -3.055, .58, .76, .045, sage)
  for (const dx of [-.08, .08]) box(parent, 3.74 + dx, .52, -3.02, .028, .14, .04, gold)
  plant(parent, 4.07, 1, -3.41, .56, ivory)
  box(parent, 3.49, 1.10, -3.4, .43, .20, .36, 0xc3a27e)
  box(parent, 3.49, 1.21, -3.4, .46, .045, .38, 0xb38e6b)
}
export function cat(parent: T.Object3D, x: number, z: number) {
  const base = group(parent, x, 0, z)
  oval(base, 0, .115, 0, .49, .13, .35, 0x939074)
  oval(base, .04, .29, -.01, .33, .16, .23, 0xc48a58)
  const head = group(base, -.20, .29, .08)
  oval(head, 0, 0, 0, .17, .125, .15, 0xd09c6c)
  oval(head, 0, -.035, .10, .108, .062, .075, ivory)
  const tail = oval(base, .11, .24, .18, .22, .058, .065, 0xa97148)
  for (const dx of [-.115, .115]) {
    const ear = mesh(head, shape('cat ear', () => new T.ConeGeometry(.066, .14, 8)), 0xc48a58, dx, .108, -.007)
    ear.rotation.z = dx * -3
    oval(head, dx * .65, .015, .132, .027, .01, .008, iron)
  }
  return (petted: boolean) => {
    head.position.y = petted ? .36 : .29
    head.rotation.set(petted ? -.23 : 0, petted ? .20 : 0, petted ? -.22 : 0)
    tail.rotation.z = petted ? .22 : 0
  }
}
const arrangements = {
  'Rainy season': { vase: 0x9eafac, petals: [0x95a5be, 0x8881ae, 0xc6cbe1, 0xc6abc8], center: 0xe5d7a7 },
  Christmas: { vase: 0xa06153, petals: [0xad334b, 0x8f3245, 0xf0dbbd, 0xb74f54], center: 0xe7ba6a },
  Halloween: { vase: 0x61556f, petals: [0xd28544, 0x794e7c, 0x983e64, 0xe9a456], center: 0xe4c48a }
}

export function flowers(parent: T.Object3D, x: number, y: number, z: number) {
  const model = group(parent, x, y, z)
  const vase = cylinder(model, 0, .13, 0, .127, .17, .26, arrangements['Rainy season'].vase)
  const rim = cylinder(model, 0, .256, 0, .139, .132, .045, arrangements['Rainy season'].vase)
  const blooms: ReturnType<typeof oval>[][] = []
  const centers: ReturnType<typeof oval>[] = []
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4
    const bloom = new T.Vector3(Math.cos(angle) * .25, .45 + i * .05, Math.sin(angle) * .20)
    stem(model, new T.Vector3(0, .22, 0), bloom, .012, sage)
    const petals: ReturnType<typeof oval>[] = []
    for (let p = 0; p < 5; p++) {
      const a = p * Math.PI * .4
      petals.push(oval(model, bloom.x + Math.cos(a) * .07, bloom.y + Math.sin(a) * .07,
        bloom.z, .061, .060, .044, arrangements['Rainy season'].petals[i % 4]))
    }
    blooms.push(petals)
    centers.push(oval(model, bloom.x, bloom.y, bloom.z + .032, .041, .041, .033, gold))
  }
  return {
    model,
    tint(display: string) {
      const palette = Object.hasOwn(arrangements, display)
        ? arrangements[display as keyof typeof arrangements] : arrangements['Rainy season']
      vase.material = rim.material = finish(palette.vase)
      blooms.forEach((petals, index) => {
        for (const petal of petals) petal.material = finish(palette.petals[index % 4])
      })
      for (const center of centers) center.material = finish(palette.center)
    }
  }
}
