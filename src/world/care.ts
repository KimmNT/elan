import * as T from 'three'
import { cat, plant } from './props.ts'

export const careTargets = {
  plant: { point: { x: -4.12, z: -2.72 }, height: 1.46, stand: { x: -3.87, z: -2.02 }, radius: 1.02, hitOffset: .38 },
  cat: { point: { x: 2.21, z: -2.91 }, height: .54, stand: { x: 2.18, z: -2.32 }, radius: .85, hitOffset: .19 },
  dirt0: { point: { x: -3.06, z: .83 }, height: .24, stand: { x: -3.06, z: .83 }, radius: .87, hitOffset: .20 },
  dirt1: { point: { x: -.32, z: 2.40 }, height: .24, stand: { x: -.32, z: 2.40 }, radius: .87, hitOffset: .20 },
  dirt2: { point: { x: 2.96, z: 1.65 }, height: .24, stand: { x: 2.96, z: 1.65 }, radius: .87, hitOffset: .20 }
} as const
export const dirtTargets = ['dirt0', 'dirt1', 'dirt2'] as const
export type CareTarget = keyof typeof careTargets

export function buildCare(scene: T.Scene) {
  const { plant: plantTarget, cat: catTarget } = careTargets
  const setDry = plant(scene, plantTarget.point.x, 0, plantTarget.point.z, 1.34, 0xad8e70)
  const setPetted = cat(scene, catTarget.point.x, catTarget.point.z)
  const { x, z } = catTarget.point
  const heartShape = new T.Shape()
  heartShape.moveTo(0, -.12)
  heartShape.bezierCurveTo(-.26, .025, -.12, .19, 0, .09)
  heartShape.bezierCurveTo(.12, .19, .26, .025, 0, -.12)
  const heartModel = new T.Mesh(new T.ShapeGeometry(heartShape),
    new T.MeshBasicMaterial({ color: 0xe78e9f, transparent: true, depthWrite: false }))
  heartModel.position.set(x, .63, z + .08)
  heartModel.visible = false
  scene.add(heartModel)

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  for (const [cx, cy, angle] of [[43, 82, -.16], [83, 47, .18]]) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle)
    ctx.fillStyle = 'rgba(103,67,41,.76)'
    ctx.beginPath()
    ctx.ellipse(0, -11, 11, 17, 0, 0, Math.PI * 2)
    ctx.ellipse(0, 14, 8, 9, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(217,186,156,.59)'
    ctx.lineWidth = 2
    for (let offset = -21; offset <= 0; offset += 7) {
      ctx.beginPath()
      ctx.moveTo(-8, offset)
      ctx.lineTo(0, offset + 3)
      ctx.lineTo(8, offset)
      ctx.stroke()
    }
    ctx.restore()
  }
  for (let i = 0; i < 23; i++) {
    const angle = i * 2.39996
    const radius = 26 + i * 1.32
    ctx.fillStyle = `rgba(120,76,43,${.18 + (i % 5) * .07})`
    ctx.beginPath()
    ctx.ellipse(64 + Math.cos(angle) * radius, 64 + Math.sin(angle) * radius, 2 + i % 3, 1 + i % 2, angle, 0, Math.PI * 2)
    ctx.fill()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mudMaterial = new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1 })
  const mudGeometry = new T.PlaneGeometry(.94, 1.08)
  const prints = dirtTargets.map((id, index) => {
    const point = careTargets[id].point
    const mud = new T.Mesh(mudGeometry, mudMaterial)
    mud.position.set(point.x, .014, point.z)
    mud.rotation.set(-Math.PI / 2, 0, [-.72, .25, .84][index])
    mud.visible = false
    mud.receiveShadow = true
    scene.add(mud)
    return mud
  })

  return {
    setDry,
    setPetted,
    setDirt(indices: number[]) {
      prints.forEach((print, i) => { print.visible = indices.includes(i) })
    },
    heart(camera: T.Camera, progress: number) {
      const visible = progress >= 0 && progress < 1
      const changed = heartModel.visible !== visible
      heartModel.visible = visible
      if (!visible) return changed
      heartModel.quaternion.copy(camera.quaternion)
      heartModel.position.y = .66 + progress * .57
      heartModel.scale.setScalar(.68 + Math.sin(Math.PI * progress) * .59)
      heartModel.material.opacity = Math.min(1, (1 - progress) * 3)
      return true
    },
    dispose() {
      heartModel.geometry.dispose()
      heartModel.material.dispose()
      mudGeometry.dispose()
      for (const print of prints) print.removeFromParent()
      mudMaterial.dispose()
      map.dispose()
    }
  }
}
