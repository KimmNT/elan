import * as T from 'three'
import { box, counter, cylinder, flowers, group, oval, plant, taskLamp } from '../world/props.ts'
import { createPerfumeRoom } from '../perfume/art.ts'
import { createSpaRoom } from '../spa/art.ts'
import { lighting } from '../world/lighting.ts'
import { shopRoom } from '../world/shop-room.ts'
import type { ShopFinish } from '../game/spa.ts'
import type { RentalBusiness } from './layout.ts'

const roomArt: Record<RentalBusiness, (scene: T.Group) => () => void> = {
  spa: createSpaRoom,
  perfume: createPerfumeRoom,
}

export function shopFurniture(scene: T.Scene, service: RentalBusiness) {
  const perfume = service === 'perfume'
  const palette = {
    original: perfume ? [0xe7c6bd, 0x94566a, 0xf4e4df] : [0xced6be, 0x597367, 0xf2eadc],
    lagoon: [0xb8dbd6, 0x366465, 0xdcebe6],
    honey: [0xf3dbad, 0xa65238, 0xffebce],
  }
  const paint = () => new T.MeshStandardMaterial({ roughness: .85 })
  const wall = paint(), accent = paint(), boards = paint()
  const walnut = 0x6f4739, gold = 0xcda258, ivory = 0xffefd4
  const details = group(scene, 0, 0, 0)
  const release = roomArt[service](details)
  details.traverse(object => {
    if (object instanceof T.Mesh) object.castShadow = object.receiveShadow = true
  })
  const updateLight = lighting(scene, { sconces: false })
  updateLight(0)
  box(scene, 0, -.17, .6, 10.5, .29, 7.28, walnut)
  for (const [x, z, w, d] of [[0,-3,10.5,.16],[-5.2,.6,.16,7.2]]) {
    box(scene, x, 1.76, z, w, 3.52, d, wall)
    box(scene, x, .46, z, w+.1, .92, d+.1, accent)
    for (const y of [.1,.92,3.48]) box(scene, x, y, z, w+.15, .075, d+.15, y === .92 ? gold : walnut)
  }
  const releaseRoom = shopRoom(scene, wall, accent, boards)
  // Sunlit window on the west wall, brass mullions and a deep sill.
  box(scene,-5.095,2.15,1.22,.06,1.94,3.52,walnut)
  const glass = new T.MeshStandardMaterial({ color: 0xfff1d7, emissive: 0xffddb4, emissiveIntensity: .52 })
  for (const z of [.1,1.22,2.34]) {
    for (const y of [1.73,2.59]) box(scene,-5.04,y,z,.055,.8,1.05,glass)
    box(scene,-5.01,2.16,z,.04,.05,1.07,gold)
  }
  box(scene,-4.98,1.18,1.22,.36,.1,3.65,walnut)
  plant(scene,-4.55,0,2.62,1.12)
  if (perfume) plant(scene,4.55,0,-1.37,.94)
  for (const x of [-4.18,4.14]) {
    cylinder(scene,x,3.15,-2.24,.018,.018,.72,gold)
    cylinder(scene,x,2.79,-2.24,.19,.32,.32,ivory)
    oval(scene,x,2.64,-2.24,.16,.12,.16,glass)
    const lamp = new T.PointLight(0xffd69a, 2.2, 4)
    lamp.position.set(x,2.52,-2.24)
    scene.add(lamp)
  }
  // Woven runner, door threshold, reception desk and a dedicated till.
  // Subtle layered contact shadows stay visible without renderer shadow maps.
  const shadowGeometry = new T.CircleGeometry(1, 48)
  const shadows = [new T.MeshBasicMaterial({ color: 0x49352d, transparent: true, opacity: .075, depthWrite: false }),
    new T.MeshBasicMaterial({ color: 0x49352d, transparent: true, opacity: .06, depthWrite: false })]
  const contact = (x: number, z: number, w: number, d: number) => {
    shadows.forEach((mat, i) => {
      const mesh = new T.Mesh(shadowGeometry, mat)
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, .042 + i * .001, z)
      mesh.renderOrder = 3
      mesh.scale.set(w * (i ? .77 : 1), d * (i ? .77 : 1), 1); scene.add(mesh)
    })
  }
  contact(-4.2, -.16, 1.06, .66)
  contact(3.32, 2.2, 1.22, .69)
  if (perfume) { contact(-.9, -.35, 1.48, .7); contact(3.2, -.8, 1.1, .72) }
  else { contact(-.3, 0, 1.9, .98); contact(2.9, -2.15, 1.05, .64) }
  box(scene,0,.015,3.78,1.88,.03,.73,accent)
  for (const x of [-.82,.82]) box(scene,x,.035,3.78,.035,.016,.69,ivory)
  box(scene,0,.045,4.15,2.06,.07,.1,gold)
  const counterModel = group(scene, 0, 0, 0)
  counter(counterModel,-4.2,-.16)
  taskLamp(scene,-4.8,1.02,-.38)
  const till = group(scene,3.32,0,2.2)
  box(till,0,.51,0,1.86,1,.87,accent,.09)
  box(till,0,1.04,0,1.99,.1,.98,ivory)
  for (const y of [.12,.9]) box(till,0,y,.437,1.76,.028,.03,gold)
  box(till,.15,1.16,0,.74,.14,.51,walnut)
  box(till,.15,1.36,.16,.64,.3,.09,0x333f39)
  box(till,.15,1.36,.213,.54,.19,.02,0xa8c8ae)
  for (let i=0;i<3;i++) box(till,.15,1.24,-.16+i*.08,.48,.02,.04,ivory)
  flowers(till,-.58,1.1,.09)
  // The cabinet sits against the back wall, outside the walking lanes.
  const rack = group(scene,-4.22,0,-2.47)
  box(rack,0,.83,0,1.31,1.66,.5,walnut)
  for (const y of [.36,.84,1.32]) {
    box(rack,0,y,.26,1.19,.4,.06,accent)
    for (const dx of [-.37,0,.37]) {
      cylinder(rack,dx,y,.37,.105,.11,.25,ivory)
      cylinder(rack,dx,y+.14,.37,.105,.105,.04,gold)
    }
  }
  const parcel = group(scene,perfume ? 3.2 : 3.32,perfume ? 1.2 : 1.1,perfume ? -.51 : 2.2)
  box(parcel,0,.14,0,.39,.28,.34,accent)
  box(parcel,0,.15,0,.06,.31,.35,gold)
  parcel.visible = false
  return {
    updateLight,
    style(finish: ShopFinish = 'original', cabinet = false) {
      const [a,b,c] = palette[finish]
      wall.color.setHex(a)
      accent.color.setHex(b)
      boards.color.setHex(c)
      rack.visible = cabinet
    },
    parcel,
    dispose() {
      release()
      releaseRoom(); updateLight.dispose()
      for (const mat of [wall, accent, boards, glass]) mat.dispose()
      shadowGeometry.dispose(); shadows.forEach(mat => mat.dispose())
      counterModel.traverse(obj => {
        if (obj instanceof T.Mesh && obj.material instanceof T.MeshStandardMaterial && obj.material.map) {
          obj.material.map.dispose(); obj.material.dispose()
        }
      })
    },
  }
}
