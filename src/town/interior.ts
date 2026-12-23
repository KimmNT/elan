import * as T from 'three'
import { Person } from '../world/people.ts'
import { box, canvasMaterial, cylinder, flowers, manicure, oval, plant, wood } from '../world/props.ts'
import type { Look } from '../content/wardrobe.ts'
import { contactTexture } from './walkers.ts'
import type { Store } from '../ui/shop.ts'

/** Where the owner can stand inside a store: by the shopkeeper's counter, or at the door back to the street. */
export type Spot = 'keeper' | 'door'
type Point = { x: number; z: number }
type Block = { x0: number; x1: number; z0: number; z1: number }

// Every store is the same small room: walls behind and to the left, the door in the left wall near the front,
// the counter at the back right with the shopkeeper behind it. The camera looks in from the open front right.
const half = { x: 4, z: 3 }
const door: Point = { x: -3.45, z: 1.75 }
const talk: Point = { x: 2, z: -0.72 }
const keeperAt: Point = { x: 2, z: -2.35 }
const counterBlock: Block = { x0: 0.55, x1: 3.45, z0: -2.05, z1: -1.2 }
const reach = 0.85
const speed = 2.7
const margin = 0.32

// `person` picks the shopkeeper's townsfolk look (src/world/people.ts).
const theme: Record<Store, { wall: number; floor: number; trim: number; person: number }> = {
  supply: { wall: 0xf1dfd6, floor: 0xc9a47e, trim: 0xb7787f, person: 1 },
  fashion: { wall: 0xe9e3ef, floor: 0xb89573, trim: 0x8a7aa0, person: 3 },
  decor: { wall: 0xe7e3cf, floor: 0xa98560, trim: 0x7b8a5e, person: 6 },
}

const movement: Record<string, [number, number]> = {
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
}

function shell(scene: T.Scene, store: Store, blocks: Block[]) {
  const { wall, floor, trim } = theme[store]
  box(scene, 0, -0.06, 0, half.x * 2, 0.12, half.z * 2, floor, 0.01)
  box(scene, 0, 1.6, -half.z - 0.08, half.x * 2 + 0.32, 3.2, 0.16, wall, 0.01)
  // The left wall has a doorway near the front.
  const gap = { z0: door.z - 0.75, z1: door.z + 0.75 }
  const back = gap.z0 + half.z
  box(scene, -half.x - 0.08, 1.6, -half.z + back / 2, 0.16, 3.2, back, wall, 0.01)
  const front = half.z - gap.z1
  if (front > 0) box(scene, -half.x - 0.08, 1.6, gap.z1 + front / 2, 0.16, 3.2, front, wall, 0.01)
  box(scene, -half.x - 0.08, 2.8, door.z, 0.16, 0.8, 1.5, wall, 0.01)
  box(scene, -half.x - 0.02, 2.36, door.z, 0.2, 0.1, 1.6, trim)
  for (const z of [gap.z0, gap.z1]) box(scene, -half.x - 0.02, 1.18, z, 0.2, 2.36, 0.1, trim)
  // A doormat shows the way out.
  box(scene, door.x + 0.15, 0.01, door.z, 0.7, 0.02, 1.1, 0x8c6a4e, 0.01)
  // Skirting along both walls.
  box(scene, 0, 0.08, -half.z + 0.01, half.x * 2, 0.16, 0.04, trim, 0.01)
  box(scene, -half.x + 0.01, 0.08, -half.z / 2 + gap.z0 / 2, 0.04, 0.16, gap.z0 + half.z, trim, 0.01)
  // The counter the shopkeeper stands behind.
  box(scene, 2, 0.5, -1.62, 2.8, 1, 0.7, wood, 0.06)
  box(scene, 2, 1.03, -1.62, 2.95, 0.07, 0.82, trim, 0.03)
  box(scene, 2.9, 1.15, -1.7, 0.36, 0.18, 0.28, 0x403832)
  blocks.push(counterBlock)
}

/** A lamp hanging over the counter on a cord from above the room. */
function pendant(scene: T.Scene, x: number, z: number, shade: number) {
  cylinder(scene, x, 3.05, z, 0.008, 0.008, 0.7, 0x3c3a38)
  cylinder(scene, x, 2.62, z, 0.06, 0.2, 0.2, shade)
  oval(scene, x, 2.52, z, 0.06, 0.03, 0.06, 0xfff1cc)
}
/** A flat oval rug. */
function rug(scene: T.Scene, x: number, z: number, w: number, d: number, colour: number, border: number) {
  cylinder(scene, x, 0.005, z, 1, 1, 0.01, border).scale.set(w, 1, d)
  cylinder(scene, x, 0.012, z, 1, 1, 0.01, colour).scale.set(w - 0.12, 1, d - 0.12)
}
/** A framed picture on the back wall, painted on a canvas. */
function picture(scene: T.Scene, x: number, y: number, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  box(scene, x, y, -half.z + 0.02, w + 0.12, h + 0.12, 0.04, 0x5a4636, 0.01)
  box(scene, x, y, -half.z + 0.05, w, h, 0.02, canvasMaterial(256, Math.round((256 * h) / w), paint), 0.003)
}
/** A small polish bottle: coloured body and dark cap. */
function bottle(parent: T.Object3D, x: number, y: number, z: number, colour: number) {
  cylinder(parent, x, y + 0.09, z, 0.045, 0.055, 0.18, colour)
  cylinder(parent, x, y + 0.22, z, 0.018, 0.018, 0.08, 0x2d2a28)
}

// Each store's decorations fit what it sells. Blocks keep the owner from walking through them.
function decorate(scene: T.Scene, store: Store, blocks: Block[]) {
  // An open rack against the back wall: a back panel, two sides and shelves of bottles facing the room.
  const shelf = (x: number, z: number, w: number, colours: number[], rows = 3) => {
    box(scene, x, 1.1, z - 0.15, w, 2.2, 0.06, wood, 0.01)
    for (const side of [-1, 1]) box(scene, x + side * (w / 2 - 0.03), 1.1, z, 0.06, 2.2, 0.36, wood, 0.01)
    box(scene, x, 2.18, z, w, 0.05, 0.36, wood, 0.01)
    for (let r = 0; r < rows; r++) {
      const y = 0.3 + r * 0.62
      box(scene, x, y - 0.03, z, w - 0.1, 0.04, 0.34, 0xe8d6bd, 0.01)
      colours.forEach((_, i) => {
        const along = x - w / 2 + 0.22 + (i * (w - 0.44)) / Math.max(1, colours.length - 1)
        // Each shelf starts the colours at a different place, so the rack reads as a full range.
        cylinder(scene, along, y + 0.1, z + 0.04, 0.055, 0.065, 0.2, colours[(i + r * 2) % colours.length])
        cylinder(scene, along, y + 0.25, z + 0.04, 0.022, 0.022, 0.1, 0x2d2a28)
      })
    }
    blocks.push({ x0: x - w / 2, x1: x + w / 2, z0: z - 0.3, z1: z + 0.3 })
  }
  if (store === 'supply') {
    const polish = [0xe96f91, 0xffab78, 0xab90dc, 0x69baa4, 0xc83650, 0x82bced, 0xf2d06b]
    shelf(-2.3, -2.7, 2.2, polish)
    // A low table of testers in the middle of the floor.
    box(scene, -1.6, 0.42, 0.2, 1.3, 0.08, 0.8, 0xe3c7b4, 0.03)
    for (const [dx, dz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) cylinder(scene, -1.6 + dx, 0.19, 0.2 + dz, 0.035, 0.035, 0.38, wood)
    polish.forEach((c, i) => {
      cylinder(scene, -2.1 + (i % 4) * 0.33, 0.55, -0.05 + Math.floor(i / 4) * 0.45, 0.05, 0.06, 0.18, c)
      cylinder(scene, -2.1 + (i % 4) * 0.33, 0.69, -0.05 + Math.floor(i / 4) * 0.45, 0.02, 0.02, 0.09, 0x2d2a28)
    })
    blocks.push({ x0: -2.3, x1: -0.9, z0: -0.25, z1: 0.65 })
    // Charm drawers: a low chest of small drawers with brass knobs.
    box(scene, -0.4, 0.45, -2.6, 1.3, 0.9, 0.6, 0xe3c7b4, 0.04)
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        box(scene, -0.85 + c * 0.3, 0.2 + r * 0.27, -2.29, 0.26, 0.22, 0.02, 0xd8b9a3, 0.01)
        oval(scene, -0.85 + c * 0.3, 0.2 + r * 0.27, -2.27, 0.025, 0.025, 0.025, 0xc6a368)
      }
    blocks.push({ x0: -1.1, x1: 0.3, z0: -2.95, z1: -2.25 })
    // A display hand on the counter shows off a set.
    const hand = new T.Group()
    hand.position.set(1.3, 1.07, -1.55)
    scene.add(hand)
    box(hand, 0, 0.03, 0, 0.32, 0.06, 0.2, 0xffffff, 0.02)
    oval(hand, 0, 0.18, 0, 0.11, 0.16, 0.05, 0xe5b69a)
    for (let i = 0; i < 4; i++) oval(hand, -0.075 + i * 0.05, 0.36, 0, 0.022, 0.07, 0.022, 0xe96f91)
    plant(scene, 3.55, 0, 1.9, 0.9)
    // Corner pots block out to the walls, so no strip too thin to route through is left behind them.
    blocks.push({ x0: 3.25, x1: half.x, z0: 1.6, z1: half.z })
    rug(scene, -1.6, 0.25, 1.35, 0.95, 0xf3c9cf, 0xd88b98)
    // A manicure station by the front, set up for trying shades: the salon's own table, lamp and chair.
    manicure(scene, 0.95, 2.25)
    blocks.push({ x0: -0.2, x1: 2.1, z0: 1.15, z1: half.z })
    // A polish wall on the left: four ledges of bottles in every shade.
    box(scene, -3.94, 1.45, -1.2, 0.06, 1.9, 2.0, 0xe8d6bd, 0.01)
    for (let r = 0; r < 4; r++) {
      box(scene, -3.82, 0.72 + r * 0.42, -1.2, 0.22, 0.04, 1.95, wood, 0.01)
      for (let i = 0; i < 8; i++) bottle(scene, -3.8, 0.74 + r * 0.42, -2.0 + i * 0.23, polish[(i + r * 3) % polish.length])
    }
    blocks.push({ x0: -half.x, x1: -3.6, z0: -2.3, z1: -0.1 })
    // A turning carousel of best sellers by the door.
    cylinder(scene, -1.9, 0.03, 2.45, 0.34, 0.38, 0.06, 0xd8b9a3)
    cylinder(scene, -1.9, 0.75, 2.45, 0.04, 0.04, 1.45, 0xc6a368)
    for (let t = 0; t < 3; t++) {
      const y = 0.45 + t * 0.42, r = 0.32 - t * 0.06
      cylinder(scene, -1.9, y, 2.45, r, r, 0.03, 0xf1dfd6)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + t
        bottle(scene, -1.9 + Math.cos(a) * (r - 0.07), y + 0.015, 2.45 + Math.sin(a) * (r - 0.07), polish[(i + t) % polish.length])
      }
    }
    oval(scene, -1.9, 1.55, 2.45, 0.1, 0.1, 0.1, 0xe96f91)
    blocks.push({ x0: -2.3, x1: -1.5, z0: 2.05, z1: half.z })
    // Jars of charms on a shelf above the drawers.
    box(scene, -0.4, 1.4, -2.85, 1.4, 0.05, 0.26, wood, 0.01)
    const glass = new T.MeshStandardMaterial({ color: 0xe4eef0, transparent: true, opacity: 0.45, roughness: 0.2 })
    for (let i = 0; i < 5; i++) {
      const x = -0.95 + i * 0.28
      cylinder(scene, x, 1.53, -2.85, 0.09, 0.09, 0.2, glass)
      for (let k = 0; k < 3; k++) oval(scene, x - 0.03 + k * 0.03, 1.47 + k * 0.03, -2.85, 0.03, 0.03, 0.03, polish[(i * 2 + k) % polish.length])
      cylinder(scene, x, 1.65, -2.85, 0.075, 0.075, 0.04, 0xc6a368)
    }
    // A painted sign of a polish bottle behind Margot, lamps over the counter and a tiered stand of new shades.
    picture(scene, 2, 2.15, 1.5, 0.8, c => {
      c.fillStyle = '#f6e3dc'
      c.fillRect(0, 0, 256, 137)
      c.fillStyle = '#e96f91'
      c.beginPath()
      c.roundRect(98, 52, 60, 70, 14)
      c.fill()
      c.fillStyle = '#2d2a28'
      c.fillRect(114, 18, 28, 36)
      for (const [x, colour] of [[40, '#ffab78'], [70, '#ab90dc'], [186, '#69baa4'], [216, '#82bced']] as const) {
        c.fillStyle = colour
        c.beginPath()
        c.arc(x, 88, 13, 0, Math.PI * 2)
        c.fill()
      }
    })
    for (const x of [1.15, 2, 2.85]) pendant(scene, x, -1.62, 0xb7787f)
    for (let t = 0; t < 2; t++) {
      box(scene, 2.45, 1.1 + t * 0.2, -1.62, 0.5 - t * 0.2, 0.04, 0.3, 0xf1dfd6, 0.01)
      for (let i = 0; i < 3 - t; i++) bottle(scene, 2.3 + t * 0.07 + i * 0.14, 1.12 + t * 0.2, -1.62, polish[(i + t * 3) % polish.length])
    }
  } else if (store === 'fashion') {
    // Two clothes rails with hanging garments.
    const rail = (x: number, z: number, colours: number[]) => {
      for (const dx of [-0.8, 0.8]) cylinder(scene, x + dx, 0.85, z, 0.03, 0.03, 1.7, 0x5d5650)
      const bar = cylinder(scene, x, 1.68, z, 0.025, 0.025, 1.6, 0x5d5650)
      bar.rotation.z = Math.PI / 2
      colours.forEach((c, i) => box(scene, x - 0.6 + i * 0.24, 1.2, z, 0.2, 0.85, 0.42, c, 0.06))
      blocks.push({ x0: x - 0.9, x1: x + 0.9, z0: z - 0.3, z1: z + 0.3 })
    }
    rail(-2.2, -2.5, [0xb5787d, 0xe9d8c4, 0x829779, 0x927890, 0x69869c, 0xc78b85])
    rail(-1.4, 0.2, [0xf2e3d0, 0x2f3a45, 0xba944f, 0x984454, 0x759d95, 0xe2b8a8])
    // Mannequins and a tall mirror.
    const mannequin = (x: number, z: number, colour: number) => {
      cylinder(scene, x, 0.03, z, 0.22, 0.24, 0.06, 0x3c3a38)
      cylinder(scene, x, 0.5, z, 0.03, 0.03, 0.95, 0x3c3a38)
      oval(scene, x, 1.25, z, 0.22, 0.38, 0.16, colour)
      oval(scene, x, 1.72, z, 0.08, 0.1, 0.08, 0xe8ddd1)
      blocks.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 })
    }
    mannequin(0.2, -2.4, 0xc78b85)
    mannequin(3.4, 1.4, 0x69869c)
    box(scene, -3.85, 1.15, -0.9, 0.08, 2.1, 0.9, 0xc6a368, 0.03)
    box(scene, -3.8, 1.15, -0.9, 0.04, 1.95, 0.75, 0xcfe0e6, 0.01)
    // A low shoe shelf.
    box(scene, 0.5, 0.3, 2.6, 1.6, 0.6, 0.45, wood, 0.03)
    for (let i = 0; i < 4; i++) box(scene, -0.05 + i * 0.37, 0.66, 2.6, 0.26, 0.1, 0.12, [0x2f2b28, 0xc83650, 0xe9d8c4, 0xba944f][i], 0.04)
    // More pairs on the floor in front of it.
    for (let i = 0; i < 4; i++)
      for (const dx of [-0.05, 0.05]) box(scene, 0.0 + i * 0.37 + dx, 0.04, 2.91, 0.08, 0.08, 0.15, [0x759d95, 0x2f2b28, 0xe2b8a8, 0x984454][i], 0.03)
    blocks.push({ x0: -0.35, x1: 1.35, z0: 2.3, z1: half.z })
    rug(scene, 0.9, 0.55, 1.4, 0.95, 0xb9a8cf, 0x7d6c95)
    cylinder(scene, 0.9, 0.018, 0.55, 1, 1, 0.01, 0xd6cbe3).scale.set(0.9, 1, 0.55)
    // A round display table of folded knits and a hat, at the front.
    cylinder(scene, 2.1, 0.72, 1.75, 0.6, 0.6, 0.06, wood)
    cylinder(scene, 2.1, 0.36, 1.75, 0.07, 0.07, 0.7, 0x5d5650)
    cylinder(scene, 2.1, 0.03, 1.75, 0.3, 0.32, 0.05, 0x5d5650)
    for (const [dx, dz, colours] of [[-0.25, -0.15, [0xe9d8c4, 0x829779, 0xc78b85]], [0.2, -0.2, [0x69869c, 0xf2e3d0]], [0.05, 0.25, [0x927890, 0xba944f, 0xe2b8a8]]] as const)
      colours.forEach((c, k) => box(scene, 2.1 + dx, 0.79 + k * 0.07, 1.75 + dz, 0.34, 0.07, 0.26, c, 0.03))
    cylinder(scene, 2.3, 0.78, 2.05, 0.2, 0.2, 0.02, 0xc6a368)
    cylinder(scene, 2.3, 0.86, 2.05, 0.11, 0.12, 0.14, 0xc6a368)
    cylinder(scene, 2.3, 0.82, 2.05, 0.122, 0.122, 0.04, 0x2f3a45)
    blocks.push({ x0: 1.45, x1: 2.75, z0: 1.1, z1: 2.4 })
    // A fitting room curtain on the left wall, and a pouf by the mirror.
    const curtain = cylinder(scene, -3.82, 2.3, -2.05, 0.02, 0.02, 1.1, 0xc6a368)
    curtain.rotation.x = Math.PI / 2
    for (let i = 0; i < 5; i++) box(scene, -3.82, 1.25, -2.5 + i * 0.22, 0.06, 2.05, 0.2, i % 2 ? 0x8a7aa0 : 0x9a8bb0, 0.03)
    cylinder(scene, -3.0, 0.22, -0.9, 0.3, 0.3, 0.44, 0xc78b85)
    oval(scene, -3.0, 0.44, -0.9, 0.3, 0.06, 0.3, 0xd49a95)
    blocks.push({ x0: -half.x, x1: -2.65, z0: -2.7, z1: -0.55 })
    // Behind Celeste: shelves of handbags and folded sweaters, lamps over the counter, and sketches on the wall.
    for (const y of [1.25, 1.85]) box(scene, 2, y, -2.85, 2.6, 0.05, 0.28, wood, 0.01)
    for (const [x, c] of [[0.95, 0xc83650], [1.55, 0xba944f], [2.45, 0x2f2b28], [3.05, 0xe9d8c4]] as const) {
      box(scene, x, 1.42, -2.85, 0.34, 0.28, 0.14, c, 0.05)
      const strap = cylinder(scene, x, 1.6, -2.85, 0.1, 0.1, 0.02, c)
      strap.rotation.x = Math.PI / 2
    }
    for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++)
      box(scene, 0.95 + i * 0.52, 1.92 + k * 0.07, -2.85, 0.38, 0.07, 0.24, [0xe9d8c4, 0x829779, 0x69869c, 0xb5787d, 0xf2e3d0][(i + k) % 5], 0.03)
    for (const x of [1.15, 2, 2.85]) pendant(scene, x, -1.62, 0xc6a368)
    const sketch = (dress: string) => (c: CanvasRenderingContext2D) => {
      c.fillStyle = '#f5efe6'
      c.fillRect(0, 0, 256, 341)
      c.fillStyle = '#e8ddd1'
      c.beginPath()
      c.arc(128, 70, 22, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = dress
      c.beginPath()
      c.moveTo(104, 100)
      c.lineTo(152, 100)
      c.lineTo(190, 290)
      c.lineTo(66, 290)
      c.closePath()
      c.fill()
    }
    picture(scene, -0.95, 2.1, 0.42, 0.56, sketch('#b5787d'))
    picture(scene, -0.35, 2.1, 0.42, 0.56, sketch('#69869c'))
    picture(scene, 0.25, 2.1, 0.42, 0.56, sketch('#ba944f'))
    plant(scene, 3.6, 0, -2.65, 0.85)
    flowers(scene, 1.15, 1.07, -1.55)
  } else {
    // Lamps, a rug stack, plants, framed prints and an armchair.
    const lamp = (x: number, z: number, shade: number) => {
      cylinder(scene, x, 0.02, z, 0.18, 0.2, 0.04, 0xba904d)
      cylinder(scene, x, 0.75, z, 0.025, 0.025, 1.45, 0xba904d)
      cylinder(scene, x, 1.55, z, 0.16, 0.3, 0.32, shade)
      blocks.push({ x0: x - 0.25, x1: x + 0.25, z0: z - 0.25, z1: z + 0.25 })
    }
    lamp(-3.5, -2.5, 0xf2e3c4)
    lamp(-0.2, -2.6, 0xe9b98a)
    lamp(3.55, 1.0, 0xd8e2c8)
    for (let i = 0; i < 4; i++) box(scene, -2.2, 0.07 + i * 0.13, -2.45, 1.4 - i * 0.08, 0.12, 0.9, [0xb46941, 0x759d95, 0xe2c99c, 0x984454][i], 0.05)
    blocks.push({ x0: -2.95, x1: -1.45, z0: -2.95, z1: -1.95 })
    plant(scene, -3.5, 0, 0.3, 1.2)
    plant(scene, 3.5, 0, 2.5, 1)
    blocks.push({ x0: 3.2, x1: half.x, z0: 2.2, z1: half.z })
    blocks.push({ x0: -3.85, x1: -3.15, z0: -0.05, z1: 0.65 })
    for (const [x, c] of [[-2.6, 0x6d8a9c], [-1.3, 0xc78b85], [-0.1, 0xba944f]] as const) {
      box(scene, x, 2.1, -half.z + 0.02, 0.8, 0.62, 0.04, 0x5a4636, 0.01)
      box(scene, x, 2.1, -half.z + 0.05, 0.66, 0.48, 0.02, c, 0.005)
    }
    // An armchair by the front.
    box(scene, 0.4, 0.3, 2.4, 1, 0.45, 0.9, 0x759d95, 0.1)
    box(scene, 0.4, 0.8, 2.78, 1, 0.75, 0.2, 0x759d95, 0.1)
    for (const dx of [-0.45, 0.45]) box(scene, 0.4 + dx, 0.6, 2.4, 0.16, 0.3, 0.9, 0x6a8d85, 0.06)
    // Cushions on the armchair.
    box(scene, 0.2, 0.72, 2.6, 0.34, 0.3, 0.12, 0xe2c99c, 0.06).rotation.z = 0.2
    box(scene, 0.6, 0.72, 2.6, 0.32, 0.28, 0.12, 0xb46941, 0.06).rotation.z = -0.15
    blocks.push({ x0: -0.15, x1: 0.95, z0: 1.9, z1: half.z })
    // A rug and a low coffee table in front of the armchair, with books, a bowl and a candle.
    rug(scene, 0.6, 1.6, 1.4, 0.9, 0xe2c99c, 0xb46941)
    box(scene, 0.4, 0.36, 1.4, 1.0, 0.06, 0.52, wood, 0.03)
    for (const [dx, dz] of [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]]) box(scene, 0.4 + dx, 0.17, 1.4 + dz, 0.05, 0.34, 0.05, 0x5a4636)
    for (let k = 0; k < 3; k++) box(scene, 0.15, 0.42 + k * 0.05, 1.42, 0.32 - k * 0.03, 0.05, 0.24, [0x759d95, 0xc78b85, 0xe9dcc4][k], 0.01)
    cylinder(scene, 0.62, 0.45, 1.38, 0.16, 0.09, 0.1, 0x6d8a9c)
    for (const [dx, c] of [[-0.04, 0xe2c99c], [0.05, 0xb46941]] as const) oval(scene, 0.62 + dx, 0.5, 1.38, 0.05, 0.05, 0.05, c)
    cylinder(scene, 0.8, 0.45, 1.55, 0.05, 0.05, 0.12, 0xf2ead8)
    blocks.push({ x0: -0.15, x1: 0.95, z0: 1.1, z1: 1.7 })
    // A side table with flowers beside the chair.
    cylinder(scene, 1.4, 0.55, 2.5, 0.25, 0.25, 0.04, wood)
    cylinder(scene, 1.4, 0.27, 2.5, 0.04, 0.04, 0.54, 0x5a4636)
    flowers(scene, 1.4, 0.57, 2.5)
    blocks.push({ x0: 1.1, x1: 1.7, z0: 2.2, z1: half.z })
    // A console on the left wall with vases and candlesticks, under a round mirror.
    box(scene, -3.75, 0.75, -1.2, 0.45, 0.06, 1.4, wood, 0.02)
    box(scene, -3.75, 0.37, -1.2, 0.4, 0.7, 1.3, 0x8d6a4c, 0.03)
    for (const dz of [-0.33, 0.33]) oval(scene, -3.53, 0.37, -1.2 + dz, 0.02, 0.02, 0.02, 0xc6a368)
    cylinder(scene, -3.75, 0.95, -1.65, 0.1, 0.07, 0.34, 0xc78b85)
    oval(scene, -3.75, 0.9, -1.25, 0.14, 0.14, 0.14, 0x759d95)
    for (const dz of [-0.75, -0.62]) cylinder(scene, -3.75, 0.88, dz, 0.025, 0.04, 0.2 + (dz + 0.75), 0xc6a368)
    cylinder(scene, -3.94, 1.75, -1.2, 0.42, 0.42, 0.04, 0xc6a368).rotation.z = Math.PI / 2
    cylinder(scene, -3.91, 1.75, -1.2, 0.36, 0.36, 0.02, 0xcfe0e6).rotation.z = Math.PI / 2
    blocks.push({ x0: -half.x, x1: -3.5, z0: -1.95, z1: -0.45 })
    // A basket of rolled throws beside the rug stack.
    cylinder(scene, -1.0, 0.22, -2.6, 0.24, 0.2, 0.44, 0xc9a56e)
    for (const [dx, c] of [[-0.08, 0xb46941], [0.07, 0x759d95], [0, 0xe2c99c]] as const) {
      const roll = cylinder(scene, -1.0 + dx, 0.5, -2.6, 0.07, 0.07, 0.35, c)
      roll.rotation.z = dx * 2
    }
    blocks.push({ x0: -1.3, x1: -0.7, z0: -2.9, z1: -2.3 })
    // A tall floor vase of pampas grass at the front, between the side table and the corner plant.
    const vase = { x: 2.35, z: 2.6 }
    cylinder(scene, vase.x, 0.35, vase.z, 0.16, 0.12, 0.7, 0xe9dcc4)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, lean = 0.18 + (i % 3) * 0.08
      const stem = cylinder(scene, vase.x + Math.cos(a) * lean * 0.6, 1.15, vase.z + Math.sin(a) * lean * 0.6, 0.008, 0.008, 0.9, 0xb99b6b)
      stem.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean)
      oval(scene, vase.x + Math.cos(a) * lean * 1.4, 1.6, vase.z + Math.sin(a) * lean * 1.4, 0.06, 0.16, 0.06, 0xead9b8)
    }
    // Reaches the corner plant's block, so no thin strip is left between them.
    blocks.push({ x0: 2.1, x1: 3.2, z0: 2.3, z1: half.z })
    // Behind Arthur: shelves of ceramics and books, a clock, and lamps over the counter.
    for (const y of [1.3, 1.9]) box(scene, 2, y, -2.85, 2.6, 0.05, 0.28, wood, 0.01)
    for (const [x, c, h] of [[0.9, 0xc78b85, 0.3], [1.3, 0x6d8a9c, 0.22], [2.7, 0xe9dcc4, 0.34], [3.1, 0x759d95, 0.24]] as const)
      cylinder(scene, x, 1.33 + h / 2, -2.85, 0.08, 0.1, h, c)
    for (let i = 0; i < 6; i++) box(scene, 1.7 + i * 0.09, 1.45, -2.85, 0.07, 0.26 + (i % 3) * 0.03, 0.2, [0xb46941, 0x6d8a9c, 0xe2c99c, 0x984454, 0x759d95, 0x5a4636][i], 0.01)
    for (const [x, c] of [[1.0, 0xe2c99c], [1.6, 0xb46941], [2.4, 0x6d8a9c], [3.0, 0xc78b85]] as const) oval(scene, x, 2.02, -2.85, 0.11, 0.09, 0.11, c)
    picture(scene, 2, 2.55, 0.5, 0.5, c => {
      c.fillStyle = '#f2ead8'
      c.beginPath()
      c.arc(128, 128, 120, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#5a4636'
      c.lineWidth = 10
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(128, 128)
      c.lineTo(128, 52)
      c.moveTo(128, 128)
      c.lineTo(180, 150)
      c.stroke()
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2
        c.fillRect(124 + Math.cos(a) * 100, 124 + Math.sin(a) * 100, 8, 8)
      }
    })
    for (const x of [1.15, 2, 2.85]) pendant(scene, x, -1.62, 0x7b8a5e)
    cylinder(scene, 1.0, 1.2, -1.55, 0.07, 0.09, 0.28, 0xe9dcc4)
    oval(scene, 1.0, 1.4, -1.55, 0.12, 0.06, 0.12, 0x759d95)
  }
}

export function createInterior(store: Store, look: Look | undefined, onNear: (spot: Spot | null) => void) {
  const scene = new T.Scene()
  scene.background = new T.Color('#2d2621')
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60)
  camera.position.set(4.6, 10.8, 12.4)
  camera.lookAt(0, 0.6, 0)
  const sky = new T.HemisphereLight('#fff7ea', '#d8b89a', 1.6)
  const sun = new T.DirectionalLight('#fff0da', 1.6)
  sun.position.set(-3, 9, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 25 })
  sun.shadow.normalBias = 0.03
  const glow = new T.PointLight('#ffc27a', 0, 9, 1.4)
  glow.position.set(0, 2.6, 0)
  scene.add(sky, sun, glow)

  const blocks: Block[] = []
  shell(scene, store, blocks)
  decorate(scene, store, blocks)

  // The room's shadow map is drawn once (on entering, and when the light changes), as on the street, so the two
  // figures cast none into it and stand on soft contact shadows instead.
  const still = (person: Person) => {
    person.root.traverse(node => { node.castShadow = false })
    return person
  }
  const texture = contactTexture()
  const contact = (x: number, z: number) => {
    const disc = new T.Mesh(new T.PlaneGeometry(0.96, 0.86), new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }))
    disc.rotation.x = -Math.PI / 2
    disc.position.set(x, 0.015, z)
    scene.add(disc)
    return disc
  }
  let owner = still(new Person(scene, 2, 'player', look))
  const ownerShadow = contact(door.x, door.z)
  // Townsfolk looks (hair, skin, clothes) set the three shopkeepers apart; the salon's staff all share one uniform.
  const keeper = still(new Person(scene, theme[store].person, 'guest'))
  keeper.root.position.set(keeperAt.x, 0, keeperAt.z)
  contact(keeperAt.x, keeperAt.z)

  const keys = new Set<string>()
  let position: Point = { ...door },
    yaw = Math.PI / 2,
    path: Point[] = [],
    near: Spot | null = null

  function free(p: Point) {
    if (Math.abs(p.x) > half.x - margin || Math.abs(p.z) > half.z - margin) return false
    return !blocks.some(b => p.x > b.x0 - margin && p.x < b.x1 + margin && p.z > b.z0 - margin && p.z < b.z1 + margin)
  }
  function locate() {
    const next = Math.hypot(position.x - talk.x, position.z - talk.z) < reach ? 'keeper'
      : Math.hypot(position.x - door.x, position.z - door.z) < reach ? 'door' : null
    if (next !== near) {
      near = next
      onNear(near)
    }
  }
  function stop() {
    keys.clear()
    path = []
  }
  function clear(a: Point, b: Point) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.06))
    for (let i = 1; i <= steps; i++)
      if (!free({ x: T.MathUtils.lerp(a.x, b.x, i / steps), z: T.MathUtils.lerp(a.z, b.z, i / steps) })) return false
    return true
  }
  /**
   * A walking route around the furniture: a breadth-first search over a 0.2-unit grid of free floor, then cut to the
   * fewest straight legs. A target on blocked ground ends at the nearest free spot reached.
   */
  function route(from: Point, to: Point): Point[] {
    if (clear(from, to)) return [to]
    const size = 0.2,
      cols = Math.round((half.x * 2) / size),
      rows = Math.round((half.z * 2) / size)
    const centre = (i: number) => ({ x: -half.x + ((i % cols) + 0.5) * size, z: -half.z + (Math.floor(i / cols) + 0.5) * size })
    const cellOf = (p: Point) =>
      T.MathUtils.clamp(Math.floor((p.z + half.z) / size), 0, rows - 1) * cols +
      T.MathUtils.clamp(Math.floor((p.x + half.x) / size), 0, cols - 1)
    const goal = cellOf(to)
    // In a corner or against furniture the owner's own cell centre can be off the walkable floor; start instead from
    // the nearest free centre (diagonals included) the owner can step to in a straight line.
    const own = cellOf(from)
    const around: number[] = []
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const col = (own % cols) + dx, row = Math.floor(own / cols) + dz
        if (col >= 0 && col < cols && row >= 0 && row < rows) around.push(row * cols + col)
      }
    const distance = (i: number) => Math.hypot(centre(i).x - from.x, centre(i).z - from.z)
    const start = around.filter(i => free(centre(i)) && clear(from, centre(i))).sort((a, b) => distance(a) - distance(b))[0]
    // No grid cell in reach (a strip thinner than a cell): walk straight at the target, sliding along what is in the way.
    if (start === undefined) return [to]
    const previous = new Map<number, number>([[start, -1]])
    const queue = [start]
    let best = start, bestGap = Infinity
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]
      const c = centre(i), gap = Math.hypot(c.x - to.x, c.z - to.z)
      if (gap < bestGap) [best, bestGap] = [i, gap]
      if (i === goal) break
      const col = i % cols
      for (const next of [col > 0 ? i - 1 : -1, col < cols - 1 ? i + 1 : -1, i - cols, i + cols]) {
        if (next < 0 || next >= cols * rows || previous.has(next) || !free(centre(next))) continue
        previous.set(next, i)
        queue.push(next)
      }
    }
    const cells: Point[] = []
    for (let i = best; i !== -1 && i !== start; i = previous.get(i)!) cells.unshift(centre(i))
    if (start !== own) cells.unshift(centre(start))
    if (best === goal && free(to)) cells.push(to)
    // Keep only the corners: skip ahead to the furthest point still in a straight, clear line.
    const legs: Point[] = []
    let here = from
    while (cells.length) {
      let far = 0
      for (let k = cells.length - 1; k > 0; k--)
        if (clear(here, cells[k])) {
          far = k
          break
        }
      here = cells[far]
      legs.push(here)
      cells.splice(0, far + 1)
    }
    return legs
  }
  /** Advance one frame. `held` (talking or shopping) keeps the owner where they stand. */
  function step(dt: number, held = false) {
    if (held) stop()
    let dx = 0, dz = 0
    for (const code of keys) {
      dx += movement[code][0]
      dz += movement[code][1]
    }
    if (!dx && !dz && path.length) {
      dx = path[0].x - position.x
      dz = path[0].z - position.z
      if (Math.hypot(dx, dz) < 0.06) {
        path.shift()
        dx = dz = 0
      }
    }
    const length = Math.hypot(dx, dz)
    let moving = false
    if (length > 0.001) {
      const s = Math.min(speed * dt, path.length && !keys.size ? length : Infinity)
      // Slide along walls and furniture: try each axis on its own.
      const x = { x: position.x + (dx / length) * s, z: position.z }
      if (Math.abs(dx) > 0.001 && free(x)) {
        position = x
        moving = true
      }
      const z = { x: position.x, z: position.z + (dz / length) * s }
      if (Math.abs(dz) > 0.001 && free(z)) {
        position = z
        moving = true
      }
      if (!moving) path = []
      const turn = Math.atan2(dx, dz) - yaw
      yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 16)
      locate()
    }
    owner.root.position.set(position.x, 0, position.z)
    ownerShadow.position.set(position.x, 0.015, position.z)
    owner.root.rotation.y = yaw
    owner.pose(dt, moving, false)
    // The shopkeeper looks towards the owner once they come close.
    const facing = Math.hypot(position.x - keeperAt.x, position.z - keeperAt.z) < 3.2
      ? Math.atan2(position.x - keeperAt.x, position.z - keeperAt.z) : 0
    const turn = facing - keeper.root.rotation.y
    keeper.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 4)
    keeper.pose(dt, false, false)
  }

  const ray = new T.Raycaster()
  const floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const hitKeeper = new T.Box3(new T.Vector3(keeperAt.x - 0.45, 0, keeperAt.z - 0.45), new T.Vector3(keeperAt.x + 0.45, 1.9, keeperAt.z + 0.45))
  const counterBox = new T.Box3(new T.Vector3(counterBlock.x0, 0, counterBlock.z0), new T.Vector3(counterBlock.x1, 1.1, counterBlock.z1))
  const doorBox = new T.Box3(new T.Vector3(-half.x - 0.3, 0, door.z - 0.75), new T.Vector3(-half.x + 0.3, 2.4, door.z + 0.75))

  return {
    scene,
    camera,
    get near() {
      return near
    },
    /** Rebuild the owner in a new look (clothes or hair bought and worn here). */
    dress(next: Look) {
      owner.dispose()
      owner = still(new Person(scene, 2, 'player', next))
    },
    /** Stand the owner just inside the door, facing in. */
    enter() {
      stop()
      position = { x: door.x + 0.15, z: door.z }
      yaw = Math.PI / 2
      near = null
      locate()
    },
    stop,
    step,
    key(code: string, down: boolean) {
      if (!(code in movement)) return false
      if (down) {
        path = []
        keys.add(code)
      } else keys.delete(code)
      return true
    },
    /** Fit the room to the canvas, leaving the bottom of the screen for the talk box. */
    resize(width: number, height: number) {
      const aspect = width / height
      const span = Math.max(4.4, 6.2 / aspect)
      camera.left = -span * aspect
      camera.right = span * aspect
      camera.top = span * 0.82
      camera.bottom = -span * 1.18
      camera.updateProjectionMatrix()
    },
    /**
     * A click or tap at normalised device coordinates. A click on the shopkeeper or the counter walks to it (and says
     * so when already there); one on the doorway walks out; anywhere else on the floor walks there.
     */
    click(x: number, y: number): Spot | null {
      ray.setFromCamera(new T.Vector2(x, y), camera)
      if (ray.ray.intersectsBox(hitKeeper) || ray.ray.intersectsBox(counterBox)) {
        if (near === 'keeper') return 'keeper'
        path = route(position, talk)
        return null
      }
      if (ray.ray.intersectsBox(doorBox)) {
        if (near === 'door') return 'door'
        path = route(position, door)
        return null
      }
      const p = ray.ray.intersectPlane(floor, new T.Vector3())
      if (p)
        path = route(position, {
          x: T.MathUtils.clamp(p.x, -half.x + margin, half.x - margin),
          z: T.MathUtils.clamp(p.z, -half.z + margin, half.z - margin),
        })
      return null
    },
    /** Whether the pointer is over something to act on, for the cursor. */
    hover(x: number, y: number) {
      ray.setFromCamera(new T.Vector2(x, y), camera)
      return ray.ray.intersectsBox(hitKeeper) || ray.ray.intersectsBox(counterBox) || ray.ray.intersectsBox(doorBox)
    },
    lighting(night: boolean) {
      sky.intensity = night ? 0.9 : 1.6
      sun.intensity = night ? 0.35 : 1.6
      glow.intensity = night ? 7 : 0
    },
  }
}

export type Interior = ReturnType<typeof createInterior>
