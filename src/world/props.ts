import type { Pet, PlantStyle } from '../content/home.ts'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Finish = number | T.Material
export const wood = 0xb4835c, sage = 0x78856d, rose = 0xbe827e
const ivory = 0xe6d5ba, iron = 0x4a4842, gold = 0xc6a368
const brass = new T.MeshStandardMaterial({ color: 0xba904d, roughness: .44, metalness: .42 })
const bulb = new T.MeshStandardMaterial({ color: 0xffefd1, emissive: 0xffbb66, emissiveIntensity: .42 })
const materials = new Map<number, T.MeshStandardMaterial>()
const shapes = new Map<string, T.BufferGeometry>()
export function finish(value: Finish) {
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
  const vessel = cylinder(model, 0, .22, 0, .25, .19, .44, pot)
  const rim = cylinder(model, 0, .42, 0, .255, .248, .055, pot)
  cylinder(model,0,.36,0,.244,.242,.023,0xe9c08a)
  cylinder(model,0,.047,0,.201,.196,.028,0x7c533b)
  cylinder(model, 0, .447, 0, .226, .226, .02, 0x544138)
  const soil = new T.Vector3(0, .45, 0)
  const leafColors = [0x637649, 0x88945a, 0x899c64, 0x516946]
  const dryColors = [0xaa843e, 0xc19a50, 0xb59150, 0x926538]
  const shoots: {
    stalk: ReturnType<typeof stem>; leaf: ReturnType<typeof oval>
    tip: T.Vector3; wilt: T.Vector3; angle: number; index: number
  }[] = []
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4
    const offset = .21 + (i % 4) * .081
    const tip = new T.Vector3(Math.cos(angle) * offset, .70 + (i % 5) * .14, Math.sin(angle) * offset)
    const stalk = stem(model, soil, tip, .013, 0x657449)
    const leaf = oval(model, tip.x, tip.y, tip.z, .11, .23, .035, leafColors[i % 4])
    leaf.rotation.set(.48, -angle, -.65)
    const wilt = new T.Vector3(Math.cos(angle) * (offset + .18), .62 + (i % 5) * .085, Math.sin(angle) * (offset + .18))
    shoots.push({ stalk, leaf, tip, wilt, angle, index: i % 4 })
  }
  return (dry: boolean, style: PlantStyle = 'sage') => {
    const pink = style === 'blush', blue = style === 'silver'
    vessel.material = rim.material = finish(pink ? 0xa75843 : blue ? 0x5a8593 : pot)
    const colors = pink ? [0x823f5d, 0xe99499, 0xa45565, 0xf6baba]
      : blue ? [0x538786, 0x86bdc4, 0x397378, 0xabc8d1] : leafColors
    for (const { stalk, leaf, tip, wilt, angle, index } of shoots) {
      const end = dry ? wilt : tip
      const direction = end.clone().sub(soil)
      stalk.position.copy(soil).lerp(end, .5)
      stalk.scale.y = direction.length() / tip.distanceTo(soil)
      stalk.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize())
      stalk.material = finish(dry ? 0x9b703e : 0x657449)
      leaf.position.copy(end)
      leaf.rotation.order='YXZ'
      leaf.rotation.set(dry ? 2.18 : .69+(index%3)*.36, Math.PI/2-angle, .13*index-.18)
      leaf.scale.set(pink ? .18 : blue ? .107 : .143, blue ? .33 : .252, .034)
      leaf.material = finish((dry ? dryColors : colors)[index])
    }
  }
}
function polish(parent: T.Object3D, x: number, y: number, z: number, color: number) {
  box(parent, x, y + .066, z, .095, .132, .089, color, .012)
  cylinder(parent, x, y+.191, z, .033,.033,.12, ivory)
  cylinder(parent, x, y+.143, z, .037,.037,.026, gold)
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
  cylinder(base,0,.046,0,.155,.155,.021,gold)
  oval(base,0,.585,-.07,.055,.055,.055,gold)
  cylinder(base,-.26,.55,-.24,.18,.185,.028,gold).rotation.z=.28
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
  box(table,0,.713,.415,1.78,.145,.035,0x9c6645,.015)
  for(const dx of [-.46,.46]) box(table,dx,.715,.446,.19,.029,.04,gold,.012)
  for(const side of [-1,1]) {
    box(table,-.16+side*.27,.979,.15,.02,.011,.216,0xf5d1b5)
    for(const dz of [-.31,.31]) cylinder(table,side*.91,.066,dz,.094,.091,.095,brass)
  }
  cylinder(table,-.56,.96,-.18,.077,.062,.155,ivory)
  for(let i=0;i<4;i++) {
    const stick=group(table,-.56,1.01,-.18)
    stick.rotation.z=(i-1.5)*.28
    cylinder(stick,0,.07,0,.011,.011,.17,i%2?iron:gold)
    oval(stick,0,.165,0,.021,.04,.021,0x745444)
  }
  box(table,.23,.913,.205,.23,.018,.039,ivory,.009).rotation.y=-.2
  const planter = group(table, -.79, .887, -.16)
  const setPlant = plant(planter, 0, 0, 0, .32, ivory)
  const setLamp = taskLamp(table, .85, .875, .18)
  seat(table, 0, -.81, sage)
  return { table, planter, setPlant, setLamp }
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
  for(let i=-4;i<=4;i++) oval(model,i*.24,.774,-.193,.022,.022,.016,0xe7b488)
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
  for (const y of [.112,.848]) box(model,0,y,.434,1.36,.023,.02,gold)
  box(model,-.21,1.027,.267,.46,.026,.14,0x403832)
  for(let i=0;i<3;i++) box(model,-.21,1.043,.222+i*.039,.39,.009,.023,0x827264,.002)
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
  return plant(model, .52, 1.017, -.22, .34)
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
  box(parent,-1.39,2.03,-3.36,2.66,.11,.43,wood)
  for(const x of [-2.48,-.23]) {
    box(parent,x,1.88,-3.49,.045,.27,.055,brass)
    box(parent,x,1.88,-3.35,.043,.32,.043,brass).rotation.x=.83
  }
  box(parent,-1.39,2.04,-3.137,2.61,.02,.02,gold)
  box(parent,-1.51,1.423,-3.38,2.42,.076,.37,wood)
  for(let i=0;i<9;i++) polish(parent,-1.72+i*.15,1.465,-3.34,[0xb14451,0x864749,0xd88085,0xe6c2a0,0xb57f96,0x8d739d,0x699895,0x4b6665,0x453643][i])
  for(let i=0;i<4;i++) {
    box(parent,-2.33,1.51+i*.094,-3.36,.52,.095,.28,i%2?0xebccac:rose,.043)
  }
  for (let i = 0; i < 10; i++) polish(parent, -2.54 + i * .162, 2.085, -3.34, [rose, 0xa16a70, 0xcda48b, 0x99696c, sage][i % 5])
  const towels=group(parent,0,0,0)
  for (let i = 0; i < 3; i++) box(towels, -.31, 2.122 + i * .074, -3.36, .36, .074, .22, i % 2 ? ivory : 0xc9ae9a)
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
  const shelfPot = plant(parent, -.65, 2.085, -3.45, .44, ivory)
  box(parent, 3.74, .47, -3.38, 1.22, .94, .62, 0x868771)
  box(parent, 3.74, .95, -3.38, 1.29, .085, .68, wood)
  for (const dx of [-.31, .31]) box(parent, 3.74 + dx, .46, -3.055, .58, .76, .045, sage)
  for (const dx of [-.08, .08]) box(parent, 3.74 + dx, .52, -3.02, .028, .14, .04, gold)
  const cabinetPot = plant(parent, 4.07, 1, -3.41, .56, ivory)
  box(parent, 3.49, 1.10, -3.4, .43, .20, .36, 0xc3a27e)
  box(parent, 3.49, 1.21, -3.4, .46, .045, .38, 0xb38e6b)
  return { shelfPot, cabinetPot, towels }
}
export function companion(parent: T.Object3D, id: Pet, x: number, z: number) {
  const base = group(parent, x, 0, z)
  const dog = id === 'dog', bunny = id === 'rabbit', tux = id === 'kitten'
  const fur = dog ? 0xb87c50 : bunny ? 0xe8dfd1 : tux ? 0x38383a : 0xd49454
  const dark = dog ? 0x693f28 : bunny ? 0xb59588 : tux ? 0x242425 : 0xa45934
  const cream = 0xffebd1
  if (tux || bunny) base.scale.setScalar(.85)
  oval(base, 0, .09, 0, .51, .11, .36, dog ? 0x72929b : bunny ? 0xbb8898 : 0x939074)
  // The animal lying on the cushion: hidden while it is up and following the owner round the salon.
  const animal = group(base, 0, 0, 0)
  const back=oval(animal,.08,.30,-.04,.30,.185,.22,fur)
  const eyes:T.Mesh[]=[],glints:T.Mesh[]=[]
  for (const side of [-1, 1]) oval(animal, -.18 + side * .09, .208, .19, .073, .05, .105, cream)
  const head = group(animal, -.16, .393, .082)
  oval(base,0,.059,0,.511,.068,.362,dog?0x476374:bunny?0x996677:0x68694c)
  oval(base,0,.08,0,.517,.027,.37,0xe9c697)
  if (id==='cat') for(let i=0;i<3;i++) {
    oval(animal,.12+i*.062,.475-i*.015,-.05,.021,.015,.093,dark)
  }
  if(dog) {
    cylinder(animal,-.14,.316,.056,.177,.186,.062,0xb34d3d)
    oval(animal,-.015,.277,.221,.036,.038,.019,gold)
  }
  oval(head, 0, 0, 0, .197, .17, .17, fur)
  if (tux) oval(head, 0, -.025, .132, .055, .104, .046, cream)
  if (id === 'cat') for (const dx of [-.064,0,.064]) {
    oval(head, dx, .132, .085, .014, .028, .051, dark).rotation.x = -.62
  }
  for (const side of [-1, 1]) {
    if (dog) {
      oval(head, side*.176, -.012, .006, .077, .176, .104, dark).rotation.z = side*.28
    } else if (bunny) {
      const ear = group(head, side*.084, .116, -.02)
      ear.rotation.z = -side * .32
      oval(ear, 0, .13, 0, .063, .18, .044, fur)
      oval(ear, 0, .135, .029, .036, .135, .018, 0xd59d9c)
    } else {
      const ear = mesh(head, shape('cat ear', () => new T.ConeGeometry(.09, .18, 8)), fur, side*.126,.134,0)
      ear.rotation.z = -side*.34
      oval(head,side*.127,.151,.045,.034,.045,.012,0xd98682).rotation.z=-side*.34
    }
    eyes.push(oval(head,side*.084,.023,.151,.021,.026,.017,0x281f1b))
    glints.push(oval(head,side*.084,.032,.166,.007,.008,.006,cream))
    oval(head,side*.036,-.05,.155,.063,.055,.051,cream)
  }
  oval(head,0,-.025,.202,dog?.038:.022,dog?.027:.016,.017,dog?0x33261f:0xb3615a)
  const tail = group(animal,.28,.29,-.08)
  if (bunny) oval(tail,.084,.06,0,.09,.09,.09,cream)
  else if (dog) oval(tail,.096,.096,0,.052,.17,.055,fur).rotation.z=-.7
  else oval(tail,-.09,-.034,.257,.215,.052,.061,dark)
  return Object.assign((petted: boolean, time=0) => {
    const breath=Math.sin(time*2.25)
    const blink=Math.max(0,1-Math.abs(time-.84)*6)
    back.scale.y=.185+breath*.009
    head.position.y=(petted ? .444 : .393)+breath*.009
    head.rotation.set((petted ? -.36 : -.18)+blink*.06, .25+breath*.085, petted ? -.26 : 0)
    tail.rotation.z=(petted ? .25 : 0)+Math.sin(time*(dog?11:4))*.23
    if(!dog && !bunny)tail.rotation.y=.22*breath
    for(const eye of eyes)eye.scale.y=.026-.022*blink
    for(const glint of glints)glint.visible=blink<.5
  }, { animal })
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
  const heads = [...blooms.flat(), ...centers].map(mesh => ({ mesh, y: mesh.position.y, scale: mesh.scale.clone() }))
  const faded = (hex: number) => new T.Color(hex).lerp(new T.Color(0x8a6a4b), .6).getHex()
  return {
    model,
    /** Colour the arrangement for a display; a dry one hangs its heads lower, smaller and faded towards brown. */
    tint(display: string, dry = false) {
      const palette = Object.hasOwn(arrangements, display)
        ? arrangements[display as keyof typeof arrangements] : arrangements['Rainy season']
      const colour = (hex: number) => finish(dry ? faded(hex) : hex)
      vase.material = rim.material = finish(palette.vase)
      blooms.forEach((petals, index) => {
        for (const petal of petals) petal.material = colour(palette.petals[index % 4])
      })
      for (const center of centers) center.material = colour(palette.center)
      for (const { mesh, y, scale } of heads) {
        mesh.position.y = dry ? y - .09 : y
        mesh.scale.copy(scale).multiplyScalar(dry ? .8 : 1)
      }
    }
  }
}
