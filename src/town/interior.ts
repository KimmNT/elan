import * as T from 'three'
import { Person } from '../world/people.ts'
import { box, canvasMaterial, cylinder, flowers, manicure, oval, plant, wood } from '../world/props.ts'
import type { Look } from '../content/wardrobe.ts'
import { contactTexture } from './walkers.ts'
import type { Pet } from '../content/home.ts'
import { createFollowers } from '../world/follow.ts'
import { walkingPet } from '../world/pets.ts'
import type { Store } from '../ui/shop.ts'
import type { FoodPlace } from '../content/food.ts'
import type { Station } from '../content/gym.ts'
import { t } from '../i18n/index.ts'

/** A room the owner can walk into: the three stores, (Phase 4) the restaurant and the café, the owner's home and the gym. */
export type Room = Store | FoodPlace | 'home' | 'gym' | 'library' | 'cityhall'
/**
 * Where the owner can stand inside a room: by the counter, at the door back to the street, at Lily's café table, at
 * home by the bed, the sofa or the wardrobe, or in the gym at one of its three stations (the coach is at the counter).
 */
export type Spot = 'keeper' | 'door' | 'lily' | 'bed' | 'sofa' | 'wardrobe' | Station
type Point = { x: number; z: number }
type Block = { x0: number; x1: number; z0: number; z1: number }

// Every store is the same small room: walls behind and to the left, the door in the left wall near the front,
// the counter at the back right with the shopkeeper behind it. The camera looks in from the open front right.
const half = { x: 4, z: 3 }
const door: Point = { x: -3.45, z: 1.75 }
const talk: Point = { x: 2, z: -0.72 }
const keeperAt: Point = { x: 2, z: -2.35 }
// The counter's block runs back to the rear wall (z -3), so the owner can never walk round behind it to the keeper.
const counterBlock: Block = { x0: 0.55, x1: 3.45, z0: -3, z1: -1.2 }
const reach = 0.85
const speed = 2.7
const margin = 0.32

// `person` picks the host's townsfolk look (src/world/people.ts); Lily is look 0. Arthur (Décor) and Henry
// (restaurant) are men.
const theme: Record<Room, { wall: number; floor: number; trim: number; person: number; man?: boolean }> = {
  supply: { wall: 0xf1dfd6, floor: 0xc9a47e, trim: 0xb7787f, person: 1 },
  fashion: { wall: 0xe9e3ef, floor: 0xb89573, trim: 0x8a7aa0, person: 3 },
  decor: { wall: 0xe7e3cf, floor: 0xa98560, trim: 0x7b8a5e, person: 6, man: true },
  restaurant: { wall: 0xf0e2cc, floor: 0x9f7552, trim: 0x9c4d3c, person: 8, man: true },
  cafe: { wall: 0xe4ece2, floor: 0xc49a6c, trim: 0x5f8a73, person: 7 },
  // No host at home (`person` is unused there).
  home: { wall: 0xf3e6d8, floor: 0xb68a62, trim: 0xc07a62, person: 0 },
  // Coach Marcus at the gym's front desk.
  gym: { wall: 0xe3e7e6, floor: 0x8f857c, trim: 0x4f6d8a, person: 4, man: true },
  library: { wall: 0xf1e5d0, floor: 0xb58b64, trim: 0x8b6748, person: 5 },
  cityhall: { wall: 0xe8e9e3, floor: 0xa78260, trim: 0x4f6d8a, person: 6, man: true },
}
// The gym: the weight bench along the back wall on the left, the punching bag hanging to its right, and the jump-rope
// mat in the open floor at the front. Each station has a spot in front of it where the owner stands to train.
// The bench stands a little off the wall, so the bar across its head has room for both plates.
const benchBlock: Block = { x0: -3.5, x1: -1.9, z0: -2.75, z1: -2.1 }
const benchAt: Point = { x: -2.7, z: -1.5 }
const bagHang: Point = { x: -0.6, z: -2.3 }
const bagBlock: Block = { x0: -0.9, x1: -0.3, z0: -2.6, z1: -2.0 }
const bagAt: Point = { x: -0.6, z: -1.4 }
const ropeMat: Point = { x: 1.4, z: 1.2 }
const ropeAt: Point = { x: 1.4, z: 1.2 }
/** Each station and where the owner stands to use it, facing the bench or the bag, or out of the room on the mat. */
export const gymStations: Record<Station, { at: Point; yaw: number }> = {
  bench: { at: benchAt, yaw: Math.PI },
  bag: { at: bagAt, yaw: Math.PI },
  rope: { at: ropeAt, yaw: 0 },
}
// Home: the bed's head against the back wall on the right, the wardrobe on the back wall to the left, the sofa along
// the right wall at the front facing the room. Each has a spot in front of it where the owner stands to use it.
const bedBlock: Block = { x0: 1.35, x1: 3.45, z0: -3, z1: -0.85 }
const bedAt: Point = { x: 2.4, z: -0.3 }
const wardrobeBlock: Block = { x0: -2.65, x1: -1.15, z0: -3, z1: -2.35 }
const wardrobeAt: Point = { x: -1.9, z: -1.75 }
const sofaBlock: Block = { x0: 3.15, x1: 4, z0: 0.45, z1: 2.55 }
const sofaAt: Point = { x: 2.5, z: 1.5 }
const sofaSeat: Point = { x: 3.5, z: 1.5 }
// Lily's café table, her chair on its west side (she faces east, across the room), and where the owner stands to talk.
const lilyTable: Point = { x: -1.5, z: -0.4 }
const lilyAt: Point = { x: lilyTable.x - 0.62, z: lilyTable.z }
const lilyTalk: Point = { x: -1.7, z: 0.62 }

const movement: Record<string, [number, number]> = {
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
}

function shell(scene: T.Scene, store: Room, blocks: Block[]) {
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
  if (store === 'home') return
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
function decorate(scene: T.Scene, store: Room, blocks: Block[]) {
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
  } else if (store === 'decor') {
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
  } else if (store === 'home') {
    furnish(scene, blocks)
  } else if (store === 'gym') {
    equip(scene, blocks)
  } else if (store === 'library' || store === 'cityhall') {
    civicRoom(scene, store, blocks)
  } else {
    dining(scene, store, blocks)
  }
}

/** Furniture stays against the back and front edges, leaving the door-to-counter route open. */
function civicRoom(scene: T.Scene, kind: 'library' | 'cityhall', blocks: Block[]) {
  const books = [0x85544a, 0x607d75, 0xc39760, 0x536c85, 0xa86e6c, 0xd4bd91]
  const stack = (x: number, y: number, z: number) => {
    for (let i = 0; i < 3; i++)
      box(scene, x + i * 0.025, y + i * 0.075, z, 0.5 - i * 0.035, 0.065, 0.34, books[i * 2], 0.01)
  }
  if (kind === 'library') {
    // Two rows of books on a low-backed bookcase keep the librarian visible.
    box(scene, -2.25, 1.05, -2.72, 2.55, 2.1, 0.42, 0x79583e, 0.025)
    for (let row = 0; row < 3; row++) {
      const y = 0.3 + row * 0.62
      box(scene, -2.25, y, -2.48, 2.45, 0.06, 0.42, 0xc3a077)
      for (let i = 0; i < 13; i++)
        box(scene, -3.32 + i * 0.18, y + 0.22, -2.45, 0.15, 0.39 - (i % 3) * 0.04, 0.25, books[(i + row * 2) % books.length], 0.008)
    }
    blocks.push({ x0: -3.55, x1: -0.95, z0: -3, z1: -2.3 })
    // Reading desk along the open front edge.
    box(scene, 0.15, 0.72, 2.53, 1.9, 0.1, 0.72, 0xa97f59, 0.03)
    for (const x of [-0.62, 0.92]) for (const z of [2.3, 2.75])
      box(scene, x, 0.35, z, 0.09, 0.7, 0.09, 0x79583e)
    stack(-0.35, 0.81, 2.5)
    box(scene, 0.5, 0.79, 2.48, 0.54, 0.04, 0.36, 0xf4e8ce, 0.01)
    blocks.push({ x0: -0.85, x1: 1.15, z0: 2.1, z1: 3 })
    rug(scene, -1.45, 0.55, 1.05, 0.66, 0xd9c4a1, 0x98775a)
    stack(1.2, 1.08, -1.6)
    for (const x of [1.2, 2.8]) pendant(scene, x, -1.62, 0xc9a36d)
    pendant(scene, -1.3, 0.3, 0xe4c590)
  } else {
    // Blue wainscot and a pair of framed certificates suggest a civic office.
    box(scene, -1.75, 0.65, -2.91, 4.3, 1.3, 0.06, 0x718aa0)
    for (const x of [-2.8, -1.45, -0.1]) {
      box(scene, x, 0.65, -2.86, 1.12, 0.94, 0.035, 0x607b91, 0.01)
      picture(scene, x, 2.0, 0.75, 0.62, c => {
        c.fillStyle = '#f7f0df'; c.fillRect(0, 0, 256, 212)
        c.fillStyle = '#54738d'; c.fillRect(40, 37, 176, 12)
        for (let line = 0; line < 3; line++) c.fillRect(55, 80 + line * 25, 145, 5)
        c.beginPath(); c.arc(128, 174, 16, 0, Math.PI * 2); c.fill()
      })
    }
    for (let i = 0; i < 4; i++)
      box(scene, 1.18 + i * 0.05, 1.09 + i * 0.055, -1.6, 0.52, 0.05, 0.34, i % 2 ? 0xd8d0bc : 0x68849a, 0.01)
    box(scene, -2.2, 0.46, -2.58, 2.2, 0.92, 0.65, 0x79583e, 0.03)
    for (let i = 0; i < 4; i++) {
      box(scene, -3.0 + i * 0.53, 0.47, -2.23, 0.46, 0.7, 0.03, 0x916d4b, 0.01)
      oval(scene, -3.0 + i * 0.53, 0.55, -2.2, 0.025, 0.025, 0.025, 0xd4b576)
    }
    blocks.push({ x0: -3.35, x1: -1.05, z0: -3, z1: -2.2 })
    rug(scene, -0.5, 0.5, 1.2, 0.7, 0x738ba0, 0xd3c19d)
    for (const x of [1.2, 2.8]) pendant(scene, x, -1.62, 0x506e85)
  }
  plant(scene, 3.5, 0, 2.45, 0.85)
  blocks.push({ x0: 3.18, x1: 4, z0: 2.1, z1: 3 })
}

/** A dining chair facing `yaw` (the way someone sitting on it looks): seat, back and four legs. */
function chair(scene: T.Object3D, x: number, z: number, yaw: number, colour: number) {
  const seat = new T.Group()
  seat.position.set(x, 0, z)
  seat.rotation.y = yaw
  scene.add(seat)
  box(seat, 0, 0.46, 0, 0.42, 0.06, 0.42, colour, 0.02)
  box(seat, 0, 0.78, -0.19, 0.42, 0.6, 0.05, colour, 0.02)
  for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) cylinder(seat, dx, 0.22, dz, 0.02, 0.02, 0.44, 0x4a3b30)
}
/** A round table with a chair on each side named (west or east of it, or north and south), blocked as one piece. */
function table(scene: T.Scene, blocks: Block[], x: number, z: number, top: number, seat: number, sides: 'ew' | 'ns', radius = 0.42) {
  cylinder(scene, x, 0.72, z, radius, radius, 0.05, top)
  cylinder(scene, x, 0.36, z, 0.05, 0.05, 0.7, 0x4a3b30)
  cylinder(scene, x, 0.02, z, 0.22, 0.24, 0.04, 0x4a3b30)
  const out = radius + 0.2
  if (sides === 'ew') {
    chair(scene, x - out, z, Math.PI / 2, seat)
    chair(scene, x + out, z, -Math.PI / 2, seat)
    blocks.push({ x0: x - out - 0.25, x1: x + out + 0.25, z0: z - radius - 0.05, z1: z + radius + 0.05 })
  } else {
    chair(scene, x, z - out, 0, seat)
    chair(scene, x, z + out, Math.PI, seat)
    blocks.push({ x0: x - radius - 0.05, x1: x + radius + 0.05, z0: z - out - 0.25, z1: z + out + 0.25 })
  }
}

// Phase 4: the restaurant (tables, a menu board, the pass to the kitchen) and the café (a pastry case, a coffee
// machine, small round tables, a chalkboard and Lily's table by the wall).
function dining(scene: T.Scene, store: FoodPlace, blocks: Block[]) {
  const plate = (parent: T.Object3D, x: number, y: number, z: number, food: number) => {
    cylinder(parent, x, y + 0.01, z, 0.13, 0.11, 0.02, 0xf7f1e6)
    oval(parent, x, y + 0.04, z, 0.08, 0.035, 0.08, food)
  }
  if (store === 'restaurant') {
    // Tables stand far enough from the walls, the corner plant and each other to leave paths at least one route-grid
    // cell wide (0.2), so the owner never squeezes into a strip the click router cannot follow.
    table(scene, blocks, -1.45, -1.6, 0xe9dcc4, 0x9c4d3c, 'ew')
    table(scene, blocks, -1.2, 0.85, 0xe9dcc4, 0x9c4d3c, 'ns')
    table(scene, blocks, 1.45, 1.95, 0xe9dcc4, 0x9c4d3c, 'ew')
    // Places laid on each table: plates of noodles, rice and a sandwich, a water carafe.
    plate(scene, -1.6, 0.745, -1.6, 0xe9b24d)
    plate(scene, -1.2, 0.745, 0.75, 0xf4efe2)
    plate(scene, 1.6, 0.745, 1.95, 0xd9a35f)
    const glass = new T.MeshStandardMaterial({ color: 0xdfeef2, transparent: true, opacity: 0.5, roughness: 0.15 })
    for (const [x, z] of [[-1.25, -1.5], [-1.05, 1.0], [1.3, 1.85]]) cylinder(scene, x, 0.86, z, 0.06, 0.07, 0.24, glass)
    // The pass to the kitchen behind the counter: a dark hatch with a ledge of plates waiting and a bell.
    box(scene, 2, 1.75, -half.z + 0.01, 2.1, 0.75, 0.04, 0x3a2f28, 0.01)
    box(scene, 2, 1.36, -half.z + 0.14, 2.3, 0.05, 0.3, 0x9c4d3c, 0.01)
    for (const [x, food] of [[1.25, 0xe9b24d], [1.75, 0xf4efe2], [2.25, 0x7aa35a]] as const) plate(scene, x, 1.385, -half.z + 0.14, food)
    cylinder(scene, 2.85, 1.42, -half.z + 0.14, 0.07, 0.09, 0.06, 0xc6a368)
    oval(scene, 2.85, 1.47, -half.z + 0.14, 0.02, 0.02, 0.02, 0xc6a368)
    // A warm glow from the kitchen beyond.
    box(scene, 2, 1.75, -half.z + 0.03, 1.9, 0.6, 0.01, new T.MeshBasicMaterial({ color: 0xf2b56b }), 0.003)
    // The menu board on the back wall: the three dishes with their prices.
    picture(scene, -1.2, 2.15, 1.8, 0.85, c => {
      c.fillStyle = '#3b322c'
      c.fillRect(0, 0, 256, 121)
      c.fillStyle = '#f3e3c3'
      c.font = '600 17px serif'
      c.textAlign = 'left'
      for (const [i, [dish, price]] of [['Noodle soup', '8'], ['Rice bowl', '7'], ['Sandwich', '5']].entries()) {
        c.fillText(t(dish), 26, 38 + i * 30)
        c.textAlign = 'right'
        c.fillText(price, 230, 38 + i * 30)
        c.textAlign = 'left'
      }
    })
    // A sideboard of folded napkins and a water jug on the left wall.
    box(scene, -3.78, 0.45, -0.6, 0.4, 0.9, 1.2, 0x8d6a4c, 0.03)
    box(scene, -3.78, 0.92, -0.6, 0.45, 0.05, 1.3, wood, 0.02)
    for (let i = 0; i < 4; i++) box(scene, -3.78, 0.98 + i * 0.04, -0.95, 0.24, 0.04, 0.24, i % 2 ? 0xe9dcc4 : 0x9c4d3c, 0.01)
    cylinder(scene, -3.78, 1.09, -0.3, 0.08, 0.1, 0.3, 0xe8ddd1)
    blocks.push({ x0: -half.x, x1: -3.5, z0: -1.3, z1: 0.1 })
    plant(scene, 3.55, 0, 0.9, 1)
    blocks.push({ x0: 3.25, x1: half.x, z0: 0.6, z1: 1.2 })
    plant(scene, -3.55, 0, -2.6, 1.1)
    blocks.push({ x0: -half.x, x1: -3.2, z0: -half.z, z1: -2.25 })
    for (const x of [1.15, 2, 2.85]) pendant(scene, x, -1.62, 0x9c4d3c)
    flowers(scene, 1.0, 1.07, -1.55)
  } else {
    // Lily's table, with her chair and one free across from it, and two more tables.
    table(scene, blocks, lilyTable.x, lilyTable.z, 0xf3ece0, 0x5f8a73, 'ew', 0.36)
    table(scene, blocks, 1.0, 2.0, 0xf3ece0, 0x5f8a73, 'ew', 0.36)
    table(scene, blocks, -2.6, -2.35, 0xf3ece0, 0x5f8a73, 'ew', 0.36)
    // Lily's cup of tea and a slice of cake.
    cylinder(scene, lilyTable.x - 0.12, 0.79, lilyTable.z + 0.08, 0.05, 0.04, 0.09, 0xf7f1e6)
    plate(scene, lilyTable.x + 0.1, 0.745, lilyTable.z - 0.08, 0xe9c9a6)
    cylinder(scene, 1.0, 0.79, 2.05, 0.05, 0.04, 0.09, 0xf7f1e6)
    // A glass pastry case on the counter: croissants and buns on two trays.
    const glass = new T.MeshStandardMaterial({ color: 0xe4eef0, transparent: true, opacity: 0.35, roughness: 0.1 })
    box(scene, 1.15, 1.25, -1.62, 1.0, 0.4, 0.6, glass, 0.02)
    for (const y of [1.1, 1.3]) {
      box(scene, 1.15, y, -1.62, 0.9, 0.02, 0.5, 0xd8c3a3, 0.005)
      for (let i = 0; i < 4; i++) oval(scene, 0.8 + i * 0.23, y + 0.05, -1.62 + (i % 2 ? 0.1 : -0.1), 0.08, 0.045, 0.05, y > 1.2 ? 0xd99a4e : 0xc9844a)
    }
    // Behind June: a back counter with the coffee machine, cups and jars of beans, under the chalkboard.
    box(scene, 2, 0.5, -2.82, 2.8, 1, 0.32, 0x5f8a73, 0.03)
    box(scene, 2, 1.02, -2.82, 2.9, 0.05, 0.36, wood, 0.01)
    box(scene, 2.75, 1.3, -2.82, 0.55, 0.5, 0.3, 0xb8bcbf, 0.04)
    box(scene, 2.75, 1.5, -2.72, 0.45, 0.06, 0.12, 0x403832, 0.02)
    for (const dx of [-0.12, 0.12]) cylinder(scene, 2.75 + dx, 1.08, -2.7, 0.04, 0.035, 0.07, 0xf7f1e6)
    for (let i = 0; i < 3; i++) {
      cylinder(scene, 1.0 + i * 0.3, 1.15, -2.85, 0.09, 0.09, 0.22, glass)
      cylinder(scene, 1.0 + i * 0.3, 1.1, -2.85, 0.08, 0.08, 0.12, 0x5a3a28)
    }
    picture(scene, 2, 2.15, 1.7, 0.8, c => {
      c.fillStyle = '#2f3532'
      c.fillRect(0, 0, 256, 120)
      c.fillStyle = '#eef0e6'
      c.font = '600 16px serif'
      c.textAlign = 'left'
      for (const [i, [drink, price]] of [['Iced tea', '3'], ['Coffee', '4'], ['Smoothie', '5'], ['Croissant', '3']].entries()) {
        c.fillText(t(drink), 26, 28 + i * 24)
        c.textAlign = 'right'
        c.fillText(price, 230, 28 + i * 24)
        c.textAlign = 'left'
      }
    })
    // A shelf of cups on the left wall, plants and lamps.
    box(scene, -3.9, 1.6, -1.2, 0.2, 0.05, 1.4, wood, 0.01)
    for (let i = 0; i < 5; i++) cylinder(scene, -3.88, 1.68, -1.75 + i * 0.27, 0.05, 0.04, 0.1, [0xf7f1e6, 0x5f8a73, 0xe9c9a6][i % 3])
    plant(scene, 3.55, 0, 2.5, 1)
    blocks.push({ x0: 3.2, x1: half.x, z0: 2.2, z1: half.z })
    plant(scene, -0.2, 0, -2.6, 0.9)
    blocks.push({ x0: -0.5, x1: 0.1, z0: -half.z, z1: -2.3 })
    rug(scene, lilyTable.x, lilyTable.z, 1.3, 0.8, 0xdfe7d6, 0x5f8a73)
    for (const x of [1.15, 2, 2.85]) pendant(scene, x, -1.62, 0x5f8a73)
    pendant(scene, lilyTable.x, lilyTable.z, 0xe9c9a6)
  }
}

/** The owner's townhouse room: a bed with a bedside lamp, a wardrobe, a sofa by a floor lamp, a rug and pictures. */
function furnish(scene: T.Scene, blocks: Block[]) {
  const linen = 0xf6efe6, quilt = 0xd9907c, frame = 0x7a5a44
  // The bed: a frame and headboard against the back wall, a mattress, a folded-back quilt and two pillows.
  const { x0, x1, z0, z1 } = bedBlock, bx = (x0 + x1) / 2, bw = x1 - x0, bd = z1 - z0
  box(scene, bx, 0.2, (z0 + z1) / 2, bw, 0.4, bd, frame, 0.04)
  box(scene, bx, 0.75, z0 + 0.06, bw + 0.08, 1.5, 0.12, frame, 0.04)
  box(scene, bx, 0.48, (z0 + z1) / 2 + 0.02, bw - 0.1, 0.16, bd - 0.12, linen, 0.05)
  box(scene, bx, 0.58, z1 - 0.62, bw - 0.06, 0.06, 1.1, quilt, 0.03)
  box(scene, bx, 0.6, z1 - 1.2, bw - 0.06, 0.1, 0.2, 0xe7b1a2, 0.04)
  for (const dx of [-0.48, 0.48]) box(scene, bx + dx, 0.64, z0 + 0.38, 0.78, 0.14, 0.4, linen, 0.06)
  blocks.push(bedBlock)
  // A bedside table and its lamp, left of the bed.
  box(scene, 0.95, 0.3, -2.7, 0.5, 0.6, 0.45, frame, 0.03)
  cylinder(scene, 0.95, 0.75, -2.72, 0.04, 0.06, 0.3, 0x3c3a38)
  cylinder(scene, 0.95, 0.98, -2.72, 0.1, 0.17, 0.2, 0xf3d9a8)
  blocks.push({ x0: 0.7, x1: 1.35, z0: -3, z1: -2.45 })
  // The wardrobe: a tall cabinet with two doors, handles and a cornice.
  const { x0: w0, x1: w1, z0: wz0, z1: wz1 } = wardrobeBlock, wx = (w0 + w1) / 2, ww = w1 - w0
  box(scene, wx, 1.05, (wz0 + wz1) / 2, ww, 2.1, wz1 - wz0, 0x9a7458, 0.04)
  box(scene, wx, 2.13, (wz0 + wz1) / 2, ww + 0.1, 0.08, wz1 - wz0 + 0.08, frame, 0.02)
  box(scene, wx, 1.1, wz1 + 0.005, 0.02, 1.85, 0.01, 0x5a4232, 0.003)
  for (const dx of [-0.1, 0.1]) cylinder(scene, wx + dx, 1.15, wz1 + 0.03, 0.02, 0.02, 0.16, 0xd8b26a)
  blocks.push(wardrobeBlock)
  // A full-length mirror beside it.
  box(scene, -0.7, 1.0, -half.z + 0.04, 0.5, 1.5, 0.04, frame, 0.01)
  box(scene, -0.7, 1.0, -half.z + 0.065, 0.42, 1.4, 0.01, new T.MeshStandardMaterial({ color: 0xd9e6ec, roughness: 0.1, metalness: 0.3 }), 0.003)
  // The sofa: a base, a back against the right wall, two arms and three cushions, facing the room.
  const { x0: s0, x1: s1, z0: sz0, z1: sz1 } = sofaBlock, sz = (sz0 + sz1) / 2, sd = sz1 - sz0
  const cover = 0x7f9c8e
  box(scene, (s0 + s1) / 2, 0.22, sz, s1 - s0, 0.44, sd, cover, 0.06)
  box(scene, s1 - 0.15, 0.62, sz, 0.3, 0.8, sd, cover, 0.06)
  for (const z of [sz0 + 0.1, sz1 - 0.1]) box(scene, (s0 + s1) / 2, 0.55, z, s1 - s0, 0.5, 0.2, cover, 0.06)
  for (let i = 0; i < 3; i++) box(scene, s0 + 0.36, 0.5, sz0 + 0.45 + i * 0.6, 0.6, 0.12, 0.55, 0x93b0a2, 0.05)
  box(scene, s1 - 0.36, 0.78, sz - 0.4, 0.14, 0.34, 0.36, 0xe3b28f, 0.05)
  blocks.push(sofaBlock)
  // A floor lamp at the sofa's far end (in the front corner it stood between the camera and the seated owner).
  cylinder(scene, 3.65, 0.02, 0.12, 0.16, 0.18, 0.04, 0x3c3a38)
  cylinder(scene, 3.65, 0.8, 0.12, 0.02, 0.02, 1.6, 0x3c3a38)
  cylinder(scene, 3.65, 1.66, 0.12, 0.14, 0.24, 0.28, 0xf3d9a8)
  blocks.push({ x0: 3.4, x1: half.x, z0: -0.15, z1: 0.45 })
  rug(scene, 0.4, 0.75, 2.6, 1.6, 0xe9d2b8, 0xc07a62)
  // Pictures above the bed and the sofa's corner, and a plant by the door.
  picture(scene, 2.4, 2.25, 1.1, 0.6, c => {
    c.fillStyle = '#f3e6d8'
    c.fillRect(0, 0, 256, 140)
    c.fillStyle = '#d9907c'
    c.beginPath()
    c.arc(128, 80, 38, Math.PI, 0)
    c.fill()
    c.fillStyle = '#7f9c8e'
    c.fillRect(0, 96, 256, 44)
  })
  plant(scene, -3.55, 0, -2.6, 1)
  blocks.push({ x0: -half.x, x1: -3.2, z0: -half.z, z1: -2.25 })
  pendant(scene, 0.4, 0.4, 0xf3d9a8)
}

/** The gym's three stations, a mirror and posters, and the coach's desk (the shell's counter). */
function equip(scene: T.Scene, blocks: Block[]) {
  const steel = 0x8d949a, dark = 0x34383c, pad = 0x2f4e6a, plate = 0x2b2b2e
  // A bar lying along x: a thin steel cylinder turned on its side, with a weight plate at each end.
  const bar = (x: number, y: number, z: number, length: number) => {
    cylinder(scene, x, y, z, 0.025, 0.025, length, steel).rotation.z = Math.PI / 2
    for (const side of [-1, 1]) cylinder(scene, x + side * (length / 2 - 0.12), y, z, 0.2, 0.2, 0.07, plate).rotation.z = Math.PI / 2
  }
  // The weight bench: a padded bench along the back wall, uprights at its head and the bar resting on them.
  const { x0, x1, z0, z1 } = benchBlock, bx = (x0 + x1) / 2, bz = (z0 + z1) / 2
  for (const x of [x0 + 0.25, x1 - 0.25]) box(scene, x, 0.2, bz, 0.08, 0.4, 0.3, dark)
  box(scene, bx, 0.45, bz, x1 - x0 - 0.2, 0.12, 0.34, pad, 0.05)
  for (const z of [z0 + 0.06, z1 - 0.06]) box(scene, x0 + 0.3, 0.6, z, 0.06, 1.2, 0.06, dark)
  // The bar crosses the bench's head (along z on the uprights), so it is drawn here turned the other way.
  cylinder(scene, x0 + 0.3, 1.2, bz, 0.025, 0.025, 1.1, steel).rotation.x = Math.PI / 2
  for (const side of [-1, 1]) cylinder(scene, x0 + 0.3, 1.2, bz + side * 0.42, 0.18, 0.18, 0.07, plate).rotation.x = Math.PI / 2
  blocks.push(benchBlock)
  // A rack of dumbbells beside the bench.
  box(scene, -1.45, 0.3, -2.75, 0.5, 0.6, 0.36, dark)
  for (let i = 0; i < 3; i++) bar(-1.45, 0.66 - i * 0.2, -2.75, 0.42)
  blocks.push({ x0: -1.75, x1: -1.15, z0: -3, z1: -2.5 })
  // The punching bag on a chain from a ceiling mount.
  box(scene, bagHang.x, 3.12, bagHang.z, 0.4, 0.08, 0.4, dark)
  cylinder(scene, bagHang.x, 2.55, bagHang.z, 0.012, 0.012, 1.1, steel)
  cylinder(scene, bagHang.x, 1.35, bagHang.z, 0.24, 0.24, 1.0, 0xa5352f)
  cylinder(scene, bagHang.x, 1.87, bagHang.z, 0.25, 0.25, 0.06, dark)
  cylinder(scene, bagHang.x, 0.83, bagHang.z, 0.25, 0.25, 0.06, dark)
  blocks.push(bagBlock)
  // The jump-rope mat on the open floor, with the rope lying on it.
  box(scene, ropeMat.x, 0.012, ropeMat.z, 1.5, 0.024, 1.1, 0x5f7f96, 0.01)
  const rope = new T.Mesh(new T.TorusGeometry(0.4, 0.014, 6, 28, Math.PI * 1.6), new T.MeshStandardMaterial({ color: 0xe07a3f }))
  rope.rotation.x = -Math.PI / 2
  rope.position.set(ropeMat.x + 0.45, 0.04, ropeMat.z + 0.25)
  scene.add(rope)
  for (const a of [0, Math.PI * 1.6]) cylinder(scene, ropeMat.x + 0.45 + Math.cos(a) * 0.4, 0.05, ropeMat.z + 0.25 - Math.sin(a) * 0.4, 0.03, 0.03, 0.1, dark)
  // A wide mirror on the back wall behind the bag, a poster over the bench and a towel on the desk.
  box(scene, -0.2, 1.7, -half.z + 0.03, 2.2, 1.3, 0.03, 0xb9cdd6, 0.01)
  box(scene, -0.2, 1.7, -half.z + 0.015, 2.32, 1.42, 0.02, steel, 0.01)
  picture(scene, -2.7, 2.15, 0.9, 0.7, c => {
    c.fillStyle = '#4f6d8a'
    c.fillRect(0, 0, 256, 200)
    c.fillStyle = '#f6efe6'
    c.fillRect(48, 92, 160, 16)
    for (const x of [40, 64, 192, 216]) c.fillRect(x - 8, 60, 16, 80)
  })
  box(scene, 1.3, 1.1, -1.55, 0.5, 0.06, 0.32, 0xf4f1ea)
  for (const x of [1.15, 2.85]) pendant(scene, x, -1.62, 0x4f6d8a)
  plant(scene, 3.55, 0, 2.4, 0.85)
  blocks.push({ x0: 3.25, x1: 3.85, z0: 2.1, z1: 2.7 }) // the pot is solid
}

export function createInterior(store: Room, look: Look | undefined, onNear: (spot: Spot | null) => void) {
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
  let owner = still(new Person(scene, 2, 'player', look)),
    pace = 1,
    sad = false,
    // Metres walked since the page last asked (takeWalked).
    walked = 0
  const ownerShadow = contact(door.x, door.z)
  // Townsfolk looks (hair, skin, clothes) set the three shopkeepers apart; the salon's staff all share one uniform.
  // Home has no host.
  const home = store === 'home'
  const keeper = home ? null : still(new Person(scene, theme[store].person, 'guest', undefined, undefined, theme[store].man))
  if (keeper) {
    keeper.root.position.set(keeperAt.x, 0, keeperAt.z)
    contact(keeperAt.x, keeperAt.z)
  }
  // Lily sits at her café table, unless she is at the salon as a guest right now (`guest` hides her).
  const lily = store === 'cafe' ? still(new Person(scene, 0, 'guest')) : null
  let lilyHere = !!lily
  const lilyShadow = lily ? contact(lilyAt.x, lilyAt.z) : null
  if (lily) {
    lily.root.position.set(lilyAt.x, 0, lilyAt.z)
    lily.root.rotation.y = Math.PI / 2
  }

  const keys = new Set<string>()
  let position: Point = { ...door },
    yaw = Math.PI / 2,
    path: Point[] = [],
    near: Spot | null = null,
    // On the sofa (home): the owner sits until they walk off again.
    seated = false

  function free(p: Point) {
    if (Math.abs(p.x) > half.x - margin || Math.abs(p.z) > half.z - margin) return false
    return !blocks.some(b => p.x > b.x0 - margin && p.x < b.x1 + margin && p.z > b.z0 - margin && p.z < b.z1 + margin)
  }
  // Each spot and where the owner stands to use it, nearest first when two overlap.
  const gym = store === 'gym'
  const spots = (): [Spot, Point][] => home
    ? [['bed', bedAt], ['wardrobe', wardrobeAt], ['sofa', sofaAt], ['door', door]]
    : gym
      ? [['keeper', talk], ['bench', benchAt], ['bag', bagAt], ['rope', ropeAt], ['door', door]]
      : [['keeper', talk], ['door', door], ...(lilyHere ? [['lily', lilyTalk] as [Spot, Point]] : [])]
  function locate() {
    const here = seated ? sofaAt : position
    const next = spots().find(([, p]) => Math.hypot(here.x - p.x, here.z - p.z) < reach)?.[0] ?? null
    if (next !== near) {
      near = next
      onNear(near)
    }
  }
  function stand() {
    if (!seated) return
    seated = false
    position = { ...sofaAt }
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
  // The owner's pets follow them round the room in a line (follow.ts), on the same free floor as the owner.
  const ground = { clear, route: (a: Point, b: Point) => route(a, b) }
  let petModels: { id: Pet; model: ReturnType<typeof walkingPet>; shadow: T.Mesh }[] = []
  let pack = createFollowers(0)
  function setPets(next: Pet[]) {
    if (next.join() === petModels.map(m => m.id).join()) return
    for (const { model, shadow } of petModels) {
      model.dispose()
      shadow.removeFromParent()
      shadow.geometry.dispose()
      ;(shadow.material as T.Material).dispose()
    }
    petModels = next.map(id => {
      const shadow = contact(position.x, position.z)
      shadow.scale.set(0.6, 0.8, 1)
      return { id, model: walkingPet(scene, id), shadow }
    })
    pack = createFollowers(next.length)
    pack.reset(position, yaw, ground)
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
    // Walking off the sofa stands the owner up in front of it first.
    if (seated && (keys.size || path.length)) stand()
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
      const s = Math.min(speed * pace * dt, path.length && !keys.size ? length : Infinity)
      const from = position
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
      // Only the distance really moved counts toward Stamina (takeWalked).
      walked += Math.hypot(position.x - from.x, position.z - from.z)
      const turn = Math.atan2(dx, dz) - yaw
      yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 16)
      locate()
    }
    const at = seated ? sofaSeat : position
    owner.root.position.set(at.x, 0, at.z)
    ownerShadow.position.set(at.x, 0.015, at.z)
    owner.root.rotation.y = seated ? -Math.PI / 2 : yaw
    owner.pose(dt, moving, seated)
    pack.update(position, yaw, dt, ground)
    pack.pets.forEach((pet, i) => {
      const { model, shadow } = petModels[i]
      model.root.position.set(pet.point.x, 0, pet.point.z)
      model.root.rotation.y = pet.yaw
      shadow.position.set(pet.point.x, 0.014, pet.point.z)
      model.pose(dt, pet.moving)
    })
    if (keeper) {
      // The shopkeeper looks towards the owner once they come close.
      const facing = Math.hypot(position.x - keeperAt.x, position.z - keeperAt.z) < 3.2
        ? Math.atan2(position.x - keeperAt.x, position.z - keeperAt.z) : 0
      const turn = facing - keeper.root.rotation.y
      keeper.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 4)
      keeper.pose(dt, false, false)
    }
    if (lily && lilyHere) lily.pose(dt, false, true)
  }

  const ray = new T.Raycaster()
  const floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const hitKeeper = new T.Box3(new T.Vector3(keeperAt.x - 0.45, 0, keeperAt.z - 0.45), new T.Vector3(keeperAt.x + 0.45, 1.9, keeperAt.z + 0.45))
  const counterBox = new T.Box3(new T.Vector3(counterBlock.x0, 0, counterBlock.z0), new T.Vector3(counterBlock.x1, 1.1, counterBlock.z1))
  const doorBox = new T.Box3(new T.Vector3(-half.x - 0.3, 0, door.z - 0.75), new T.Vector3(-half.x + 0.3, 2.4, door.z + 0.75))
  const lilyBox = new T.Box3(new T.Vector3(lilyAt.x - 0.4, 0, lilyAt.z - 0.4), new T.Vector3(lilyTable.x + 0.4, 1.5, lilyAt.z + 0.4))
  const onLily = () => !!lily && lilyHere && ray.ray.intersectsBox(lilyBox)
  const blockBox = (b: Block, top: number) => new T.Box3(new T.Vector3(b.x0, 0, b.z0), new T.Vector3(b.x1, top, b.z1))
  // What a click can land on, the spot it leads to and where the owner walks to use it.
  const targets: [() => boolean, Spot, Point][] = home
    ? [
        [() => ray.ray.intersectsBox(blockBox(bedBlock, 1.5)), 'bed', bedAt],
        [() => ray.ray.intersectsBox(blockBox(wardrobeBlock, 2.2)), 'wardrobe', wardrobeAt],
        [() => ray.ray.intersectsBox(blockBox(sofaBlock, 1.05)), 'sofa', sofaAt],
        [() => ray.ray.intersectsBox(doorBox), 'door', door],
      ]
    : [
        [() => ray.ray.intersectsBox(hitKeeper) || ray.ray.intersectsBox(counterBox), 'keeper', talk],
        [() => ray.ray.intersectsBox(doorBox), 'door', door],
        [onLily, 'lily', lilyTalk],
        ...(gym
          ? ([
              [() => ray.ray.intersectsBox(blockBox(benchBlock, 1.4)), 'bench', benchAt],
              [() => ray.ray.intersectsBox(new T.Box3(new T.Vector3(bagBlock.x0, 0.8, bagBlock.z0), new T.Vector3(bagBlock.x1, 1.9, bagBlock.z1))), 'bag', bagAt],
              [() => ray.ray.intersectsBox(new T.Box3(new T.Vector3(ropeMat.x - 0.75, 0, ropeMat.z - 0.55), new T.Vector3(ropeMat.x + 0.75, 0.05, ropeMat.z + 0.55))), 'rope', ropeAt],
            ] as [() => boolean, Spot, Point][])
          : []),
      ]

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
      owner.mood(sad)
    },
    /** Phase 4: walk speed and frown from the owner's hunger, thirst and Stamina. */
    needs(walk: number, unhappy: boolean) {
      pace = walk
      sad = unhappy
      owner.mood(unhappy)
    },
    /** Metres the owner walked since the last call, then zero. */
    takeWalked() {
      const metres = walked
      walked = 0
      return metres
    },
    /** Stand the owner just inside the door, facing in, or (waking at home) beside the bed, facing the room. */
    enter(at: 'door' | 'bed' = 'door') {
      stop()
      seated = false
      position = at === 'bed' && home ? { ...bedAt } : { x: door.x + 0.15, z: door.z }
      yaw = at === 'bed' && home ? 0 : Math.PI / 2
      near = null
      locate()
      // The pets come in with the owner (or wake beside the bed).
      pack.reset(position, yaw, ground)
    },
    setPets,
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
      const target = targets.find(([hit]) => hit())
      if (target) {
        if (near === target[1]) return target[1]
        stand()
        path = route(position, target[2])
        return null
      }
      stand()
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
      return targets.some(([hit]) => hit())
    },
    /** Home: sit on the sofa (no effect until Stamina); walking off stands the owner up. */
    sit() {
      if (!home || near !== 'sofa') return false
      stop()
      seated = true
      return true
    },
    /** Gym only: a game starts at the station the owner stands by. Stop, and stand at it facing the equipment. */
    train(station: Station) {
      if (!gym || near !== station) return false
      stop()
      position = { ...gymStations[station].at }
      yaw = gymStations[station].yaw
      return true
    },
    /** Café only: whether Lily is at her table (not one of the salon's current guests). Hides her and her spot. */
    guest(present: boolean) {
      if (!lily || present === lilyHere) return false
      lilyHere = present
      lily.root.visible = present
      lilyShadow!.visible = present
      locate()
      return true
    },
    /** 0 is day, 1 is night (true and false still work); between is the evening fade, on the salon's clock. */
    lighting(value: boolean | number) {
      const dusk = Math.min(1, Math.max(0, Number(value)))
      sky.intensity = 1.6 + (0.9 - 1.6) * dusk
      sun.intensity = 1.6 + (0.35 - 1.6) * dusk
      glow.intensity = 7 * dusk
    },
  }
}

export type Interior = ReturnType<typeof createInterior>
