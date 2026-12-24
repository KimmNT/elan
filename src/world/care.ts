import * as T from 'three'
import { petIds, type Pet } from '../content/home.ts'
import { companion, group, plant } from './props.ts'

const pot = (x: number, z: number, height: number, sx: number, sz: number) =>
  ({ point: { x, z }, height, stand: { x: sx, z: sz }, radius: 1.24, hitOffset: .27 })
const spot = (x: number, z: number) => ({ point: { x, z }, height: .24, stand: { x, z }, radius: .87, hitOffset: .20 })
export const careTargets = {
  window: pot(-4.37, 2.93, 1.17, -3.75, 2.80),
  benchPot: pot(4.24, 2.91, 1.35, 3.52, 2.90),
  tillPot: pot(4.12, -.34, .87, 3.63, -.21),
  shelfPot: pot(-.65, -3.45, 2.75, -.65, -2.91),
  cabinetPot: pot(4.07, -3.41, 1.78, 3.95, -2.71),
  counterPot: pot(4.04, -1.75, 1.53, 3.89, -2.31),
  deskPot: pot(-2.97, -1.52, 1.36, -2.97, -.64),
  secondPot: pot(-.30, -1.52, 1.36, -.30, -.64),
  thirdPot: pot(5.75, -1.52, 1.36, 5.75, -.64),
  fourthPot: pot(8.47, -1.52, 1.36, 8.47, -.64),
  arrangement: pot(4.06, -1.28, 1.64, 3.6, -.77),
  kitten: pot(1.13, -3.0, .64, 1.14, -2.40),
  rabbit: pot(-2.69, 3.06, .76, -2.69, 2.51),
  dog: pot(1.72, 3.01, .71, 1.72, 2.40),
  plant: { point: { x: -4.12, z: -2.72 }, height: 1.46, stand: { x: -3.87, z: -2.02 }, radius: 1.02, hitOffset: .38 },
  cat: { point: { x: 2.21, z: -2.91 }, height: .54, stand: { x: 2.18, z: -2.32 }, radius: .85, hitOffset: .19 },
  dirt0: spot(-3.06, .83),
  dirt1: spot(-.32, 2.40),
  dirt2: spot(2.96, 1.65),
  // By the first desk, in front of the second, beside the till, the middle of the floor, near the door.
  dirt3: spot(-1.6, .9),
  dirt4: spot(.6, .05),
  dirt5: spot(2.45, -.55),
  dirt6: spot(1.3, 2.05),
  dirt7: spot(-2.1, 2.45),
  // In the wing, once it is open: in front of the third desk and on the way to its bench.
  dirt8: spot(6.4, .1),
  dirt9: spot(8.6, 1.5)
} as const
/** The floor's dirty spots, in the order of `floorSpots` (content/home.ts). */
export const dirtTargets = ['dirt0', 'dirt1', 'dirt2', 'dirt3', 'dirt4', 'dirt5', 'dirt6', 'dirt7', 'dirt8', 'dirt9'] as const
export type CareTarget = keyof typeof careTargets

export function buildCare(scene: T.Scene) {
  const { plant: plantTarget } = careTargets
  const setDry = plant(scene, plantTarget.point.x, 0, plantTarget.point.z, 1.34, 0xad8e70)
  const animals = petIds.map(id => {
    const { x,z } = careTargets[id].point
    const bed = group(scene,x,0,z)
    const setPetted = companion(bed,id,0,0)
    return { id, bed, setPetted, loved:false, active:false }
  })
  const heartShape = new T.Shape()
  heartShape.moveTo(0, -.12)
  heartShape.bezierCurveTo(-.26, .025, -.12, .19, 0, .09)
  heartShape.bezierCurveTo(.12, .19, .26, .025, 0, -.12)
  const heartModel = new T.Mesh(new T.ShapeGeometry(heartShape),
    new T.MeshBasicMaterial({ color: 0xe78e9f, transparent: true, depthWrite: false }))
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
    mud.rotation.set(-Math.PI / 2, 0, [-.72, .25, .84, -.3, .6, -.95, .1, 1.1, -.5, .45][index])
    mud.visible = false
    mud.renderOrder = 4
    mud.receiveShadow = true
    scene.add(mud)
    return mud
  })

  return {
    setDry,
    setPets(pets: Pet[], cuddled: Pet[], latest?: Pet) {
      for (const pet of animals) {
        const {id,bed,setPetted}=pet
        bed.visible = pets.includes(id)
        pet.loved=cuddled.includes(id)
        setPetted(pet.loved)
        if (id === latest) heartModel.position.copy(bed.position)
      }
    },
    /** A pet lying on its bed, or up and following the owner (its cushion stays where it is). */
    setLying(id: Pet, lying: boolean) {
      const pet = animals.find(a => a.id === id)
      if (pet) pet.setPetted.animal.visible = lying
    },
    // Limit extra frames to an occasional glance, staggered across the pet beds.
    glance(elapsed:number) {
      let changing=false
      animals.forEach((pet,index)=>{
        if(!pet.bed.visible)return
        const time=(elapsed+index*.38)%9
        const active=time<Math.PI*2/2.25
        if(active || pet.active) {
          pet.setPetted(pet.loved,active?time:0)
          changing=true
        }
        pet.active=active
      })
      return changing
    },
    setDirt(indices: number[]) {
      prints.forEach((print, i) => { print.visible = indices.includes(i) })
    },
    heart(camera: T.Camera, progress: number) {
      const visible = progress >= 0 && progress < 1
      const changed = heartModel.visible !== visible
      heartModel.visible = visible
      if (!visible) return changed
      heartModel.quaternion.copy(camera.quaternion)
      heartModel.position.y = .77 + progress * .57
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
