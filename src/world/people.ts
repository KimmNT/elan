import * as T from 'three'
import { box, group, oval } from './props.ts'

const complexion = [0xd8a282, 0xb98062, 0xe5b69a, 0xc08d70, 0xdc9b77, 0xd0a189]
const hairColors = [0x372b27, 0x50392e, 0x252322, 0x69635e, 0x563329, 0x332a27]
const clothes = [0xb5787d, 0xba944f, 0x829779, 0x927890, 0x69869c, 0xc78b85]
const trousers = [0x687988, 0x72615f, 0x595e5f, 0x504963, 0x535e6a, 0x524e47]
const shoe = 0xeadbc5

export class Person {
  root: T.Group
  private body: T.Group
  private legs: T.Group[] = []
  private arms: T.Group[] = []
  private phase = 0
  private sit = 0

  constructor(parent: T.Object3D, person: number, role: 'player' | 'guest' | 'staff') {
    const index = Math.abs(person) % clothes.length
    const skin = complexion[index], hair = hairColors[index]
    const shirt = role === 'player' ? 0x514a46 : clothes[index]
    this.root = group(parent, 0, 0, 0)
    this.body = group(this.root, 0, 0, 0)
    const body = this.body
    oval(body, 0, .66, 0, .177, .155, .117, trousers[index])
    oval(body, 0, .87, 0, .193, .25, .124, shirt)
    oval(body, 0, 1.073, .007, .067, .10, .067, skin)
    const head = group(body, 0, 1.263, .016)
    oval(head, 0, .045, -.037, .190, .223, .165, hair)
    oval(head, 0, 0, .025, .157, .171, .136, skin)
    oval(head, -.166, -.023, .017, .027, .051, .029, skin)
    oval(head, .166, -.023, .017, .027, .051, .029, skin)
    const fringe = oval(head, -.045, .114, .087, .134, .066, .082, hair)
    fringe.rotation.z = .28
    oval(head, .108, .072, .077, .065, .093, .07, hair).rotation.z = .38
    if (index % 3 === 0 && role === 'guest') {
      oval(head, .016, -.15, -.113, .105, .176, .086, hair)
      oval(head, -.111, .135, .108, .035, .016, .025, 0xe6bd7c)
    } else if (index % 3 === 1 || role === 'staff') {
      oval(head, .032, .221, -.09, .098, .083, .095, hair)
    } else {
      for (const side of [-1, 1]) oval(head, .142 * side, -.061, -.005, .047, .126, .103, hair)
    }
    for (const side of [-1, 1]) {
      oval(head, side * .058, .002, .15, .011, .018, .009, 0x342826)
      oval(head, side * .087, -.042, .137, .022, .012, .01, 0xc98274)
    }
    oval(head, 0, -.036, .154, .019, .023, .019, skin)
    oval(head, 0, -.076, .145, .028, .006, .01, 0x8c5148)
    if (role !== 'guest') {
      const apron = role === 'player' ? 0x92997a : 0xba8b86
      box(body, 0, .87, .117, .22, .237, .034, apron, .017)
      box(body, 0, .665, .104, .351, .285, .056, apron, .022)
      box(body, 0, .65, .139, .15, .105, .024, role === 'player' ? 0xa1a787 : 0xbb9991)
      for (const side of [-1, 1]) box(body, .087 * side, 1.005, .084, .034, .14, .033, apron)
    }
    for (const side of [-1, 1]) {
      const leg = group(this.root, side * .088, .65, 0)
      oval(leg, 0, -.292, 0, .076, .312, .079, trousers[index])
      oval(leg, 0, -.588, .042, .089, .063, .138, shoe)
      this.legs.push(leg)
      const arm = group(body, side * .191, .981, .006)
      arm.rotation.z = .14 * side
      oval(arm, 0, -.08, 0, .066, .117, .063, shirt)
      oval(arm, 0, -.243, .015, .043, .145, .046, skin)
      oval(arm, 0, -.365, .02, .049, .069, .046, skin)
      this.arms.push(arm)
    }
  }

  pose(dt: number, walking: boolean, seated: boolean) {
    this.phase += dt * (walking ? 12 : 2.6)
    this.sit = T.MathUtils.damp(this.sit, Number(seated), 12, dt)
    this.body.position.y = -.25 * this.sit + Math.sin(this.phase * 2) * (walking ? .027 : .007)
    this.legs.forEach((leg, i) => {
      const swing = walking ? Math.sin(this.phase + i * Math.PI) * .53 : 0
      leg.rotation.x = T.MathUtils.lerp(swing, -.63, this.sit)
      leg.position.y = .65 - this.sit * .25
      this.arms[i].rotation.x = T.MathUtils.lerp(-swing * .74, -.80, this.sit)
    })
  }
}
