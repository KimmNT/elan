import * as T from 'three'
import { bench, box, builtIns, canvasMaterial, counter, flowers, group, manicure, plant, wood } from './props.ts'
import { buildCare } from './care.ts'
import type { WorldState } from './index.ts'

export const width = 9.6
export const depth = 7.2
export const deskX = [-2.18, .49]
export const deskZ = -1.36
export const till = { x: 3.52, z: -1.53 }
export const door = { x: -4.04, z: 1.27 }
export const benchX = 4.01
export const benchZ = 1.82

function floorFinish() {
  return canvasMaterial(1024, 768, ctx => {
    let seed = 17481
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    ctx.fillStyle = '#9d9181'
    ctx.fillRect(0, 0, 1024, 768)
    for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) {
      const tone = Math.floor(random() * 25)
      ctx.fillStyle = `rgb(${180 + tone} ${163 + tone} ${145 + tone})`
      ctx.fillRect(i * 64 + 1, j * 64 + 1, 62, 62)
    }
    for (let i = 0; i < 22000; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(92,65,38,.13)' : 'rgba(255,249,233,.32)'
      const size = random() * 2.5
      ctx.fillRect(random() * 1024, random() * 768, size, size)
    }
  })
}
export function buildRoom(scene: T.Scene) {
  box(scene, 0, -.21, 0, width + .12, .42, depth + .12, 0x8d7b68, .07)
  const surface = new T.Mesh(new T.PlaneGeometry(width, depth), floorFinish())
  surface.rotation.x = -Math.PI / 2
  surface.position.y = .005
  surface.receiveShadow = true
  scene.add(surface)

  const wall = 0xa9a58b, trim = 0xc9ba9f, frame = 0x62594c
  box(scene, 0, 1.43, -3.65, 9.72, 2.86, .18, wall)
  box(scene, 0, .11, -3.54, 9.62, .22, .065, trim)
  box(scene, 0, 2.87, -3.64, 9.73, .11, .21, trim)
  box(scene, -4.81, 2.84, 0, .19, .13, 7.35, trim)
  box(scene, -4.8, .25, -1.68, .17, .5, 3.75, wall)
  box(scene, -4.8, .25, 2.87, .17, .5, 1.52, wall)
  const glass = new T.MeshStandardMaterial({
    color: 0xd0e5d8, transparent: true, opacity: .21, roughness: .37, depthWrite: false
  })
  for (const z of [-3.62, -2.15, -.69, .43, 2.09, 3.63]) box(scene, -4.8, 1.42, z, .105, 2.76, .085, frame)
  box(scene, -4.8, 1.64, -1.60, .036, 2.30, 4.02, glass).castShadow = false
  box(scene, -4.8, 1.64, 2.86, .036, 2.30, 1.47, glass).castShadow = false
  box(scene, -4.8, 2.32, 0, .085, .061, 7.19, frame)
  box(scene, -4.71, 1.17, 1.29, .064, 2.26, 1.61, glass).castShadow = false
  for (const z of [.5, 2.08]) box(scene, -4.71, 1.18, z, .076, 2.31, .05, frame)
  box(scene, -4.71, .055, 1.29, .08, .06, 1.60, frame)
  box(scene, -4.63, 1.12, .69, .065, .32, .065, 0xbb9b68)
  box(scene, -4.11, .024, 1.26, 1.17, .035, 1.53, 0x848571, .018)
  for (let i = 0; i < 10; i++) box(scene, -4.11, .044, .67 + i * .13, .98, .009, .015, 0x93947f, .003)

  plant(scene, -4.37, 0, 2.93, .88)
  plant(scene, 4.24, 0, 2.91, 1.04, 0xc0a27d)
  plant(scene, 4.12, 0, -.34, .65, 0xb3886f)
  builtIns(scene)
  const firstDesk = manicure(scene, deskX[0], deskZ)
  const secondDesk = manicure(scene, deskX[1], deskZ)
  bench(scene, 4.16, benchZ)
  counter(scene, till.x, till.z)
  const care = buildCare(scene)
  const decoration = group(scene, 0, 0, 0)
  const everyday = group(decoration, 0, 0, 0)
  plant(everyday, 0, 0, 0, .59, 0xe1c5a3)
  const seasonal = flowers(decoration, 0, 0, 0)
  const spots = {
    counter: { x: till.x + .54, y: 1.016, z: till.z + .25, scale: .82 },
    shelf: { x: .12, y: 2.085, z: -3.40, scale: .76 },
    desk: { x: deskX[0] - .78, y: .886, z: deskZ - .15, scale: .66 }
  }
  function setDecor(visible: boolean, spot: WorldState['decorSpot'], display: WorldState['display']) {
    const placement = spot ?? 'counter'
    const { x, y, z, scale } = spots[placement]
    decoration.visible = visible
    decoration.position.set(x, y, z)
    decoration.scale.setScalar(scale)
    firstDesk.planter.visible = !visible || placement !== 'desk'
    everyday.visible = display === null
    seasonal.model.visible = display !== null
    if (display !== null) seasonal.tint(display ?? 'Rainy season')
  }

  const frames = canvasMaterial(200, 256, ctx => {
    ctx.fillStyle = '#ddceae'
    ctx.fillRect(0, 0, 200, 256)
    ctx.strokeStyle = '#6b8059'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(92, 222)
    ctx.quadraticCurveTo(79, 110, 124, 34)
    ctx.stroke()
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#869267' : '#a1a67b'
      ctx.beginPath()
      const side = i % 2 ? 1 : -1
      ctx.ellipse(95 + side * 25, 57 + i * 21, 15, 28, side * .76, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  box(scene, -3.76, 1.92, -3.53, .61, .82, .066, wood)
  box(scene, -3.76, 1.92, -3.49, .53, .73, .02, frames, .004)

  return { secondDesk: secondDesk.table, setDecor, care, lamps: [firstDesk.setLamp, secondDesk.setLamp] }
}
