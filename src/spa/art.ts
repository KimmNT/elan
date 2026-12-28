import * as THREE from 'three'
import type { Look } from '../content/wardrobe.ts'
import { Person } from '../world/people.ts'

type Stage = 'idle' | 'waiting' | 'service' | 'checkout'

/** Self-contained spa vignette. The caller owns rendering and the canvas. */
export function createSpaRoom(look?: Look) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#e8ddca')
  const camera = new THREE.OrthographicCamera(-5, 5, 4, -4, .1, 80)
  camera.position.set(7, 9, 11)
  camera.lookAt(0, 1, 0)
  const materials = new Map<string, THREE.MeshStandardMaterial>()
  const material = (color: string) => {
    let result = materials.get(color)
    if (!result) { result = new THREE.MeshStandardMaterial({ color, roughness: .88 }); materials.set(color, result) }
    return result
  }
  const box = (parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color))
    mesh.position.set(x, y, z); parent.add(mesh); return mesh
  }
  const ball = (parent: THREE.Object3D, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), material(color))
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); parent.add(mesh); return mesh
  }
  const cylinder = (parent: THREE.Object3D, x: number, y: number, z: number, radius: number, height: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * .85, radius, height, 16), material(color))
    mesh.position.set(x, y, z); parent.add(mesh); return mesh
  }
  scene.add(new THREE.HemisphereLight('#fff5e5', '#a28c77', 2.1))
  const sun = new THREE.DirectionalLight('#ffe6bd', 2.1); sun.position.set(-4, 8, 5); scene.add(sun)
  const lamp = new THREE.PointLight('#ffd59e', 2.5, 5); lamp.position.set(-2.8, 2.7, -2.25); scene.add(lamp)
  box(scene, 0, -.12, 0, 8, .24, 6, '#b99371')
  for (let x = -3.8; x < 4; x += .55) box(scene, x, .008, 0, .015, .012, 6, '#a78062')
  const disc = (x: number, z: number, rx: number, rz: number, color: string, y = .02) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48), material(color))
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.scale.set(rx, rz, 1); scene.add(mesh)
  }
  disc(-.25, 1.25, 2.25, 1.1, '#b6937d')
  disc(-.25, 1.25, 2.08, .95, '#e7d9c0', .025)
  disc(-.25, 1.25, 1.95, .84, '#ccaba0', .03)
  // Soft contact shapes remain visible without requiring renderer shadow settings.
  disc(-.3, 0, 1.9, .9, '#9c8069', .035)
  disc(2.85, -2.1, .95, .65, '#a4876e', .025)
  box(scene, 0, 1.7, -3, 8, 3.4, .18, '#d9d3bf')
  box(scene, -4, 1.7, 0, .18, 3.4, 6, '#c7cbb5')
  box(scene, 0, .42, -2.88, 8, .84, .08, '#88967d')
  box(scene, -3.88, .42, 0, .08, .84, 6, '#88967d')
  box(scene, 0, .86, -2.86, 8, .08, .12, '#f1e5cb')
  // Bed, linen and rolled towels.
  for (const x of [-1.65, 1.05]) for (const z of [-.65, .65]) box(scene, x, .42, z, .16, .84, .16, '#765b49')
  box(scene, -.3, .87, 0, 3.3, .23, 1.7, '#a97f65')
  box(scene, -.3, 1.04, 0, 3.15, .18, 1.54, '#f2e7d8')
  box(scene, -.75, 1.16, 0, 1.7, .10, 1.48, '#c69b91')
  box(scene, 1.0, 1.18, 0, .55, .16, .95, '#fff6e8')
  // Person owns its rig; its shared meshes and materials belong to the world.
  let guest: Person | undefined
  let guestName: string | undefined
  const owner = new Person(scene, 2, 'player', look)
  const attendant = new Person(scene, 4, 'staff', undefined, 0x9aab92)
  attendant.dress({ clothes: 0xe7e2d3, apron: 0x93a38c })
  owner.root.position.set(-2.6, 0, 1.45); owner.root.rotation.y = .7
  attendant.root.position.set(-.2, 0, 1.25); attendant.root.rotation.y = Math.PI
  // Counter, bottles, folded linens and a framed botanical print.
  box(scene, 2.9, .65, -2.15, 1.55, 1.3, .9, '#89957e')
  box(scene, 2.9, 1.34, -2.15, 1.68, .12, 1, '#b58f70')
  for (let i = 0; i < 3; i++) { cylinder(scene, 2.5 + i * .25, 1.51, -2.23, .08, .25, ['#e6d5b9', '#c99f89', '#e7e2d3'][i]); cylinder(scene, 2.5 + i * .25, 1.66, -2.23, .035, .06, '#ae9272') }
  box(scene, 3.32, 1.45, -2.14, .35, .12, .45, '#f5ebdd')
  box(scene, .4, 2.35, -2.87, 1.05, 1.05, .08, '#96785d')
  box(scene, .4, 2.35, -2.81, .91, .91, .05, '#f3eadb')
  for (let i = 0; i < 3; i++) { const leaf = ball(scene, .25 + i * .15, 2.2 + i * .14, -2.77, .09, .19, .025, '#879c7d'); leaf.rotation.z = (i - 1) * .6 }
  for (const [x,z] of [[-3.25,-2.15],[3.35,1.9]]) {
    cylinder(scene,x,.25,z,.3,.5,'#b98267')
    for (let i=0;i<6;i++) { const angle=i*Math.PI/3; const leaf=ball(scene,x+Math.cos(angle)*.23,.78+(i%2)*.16,z+Math.sin(angle)*.23,.16,.38,.11,'#758e6b'); leaf.rotation.z=Math.cos(angle)*.55; leaf.rotation.x=Math.sin(angle)*.55 }
  }
  cylinder(scene,-2.9,2.65,-2.72,.22,.12,'#e8c992')
  // A small branch and flowers soften the counter.
  cylinder(scene, 3.35, 1.55, -2.45, .09, .27, '#d9c5aa')
  for (let i = 0; i < 3; i++) {
    const stem = box(scene, 3.35 + (i-1)*.06, 1.78, -2.45, .018, .34, .018, '#77886d')
    stem.rotation.z = (i-1)*.28
    ball(scene, 3.35 + (i-1)*.11, 1.94, -2.45, .085, .07, .075, '#e1b5aa')
  }
  let disposed = false
  function resize(width: number, height: number) {
    if (!(width > 0 && height > 0)) return
    const aspect = width / height, halfHeight = Math.max(4.5, 5.8 / aspect)
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect
    camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix()
  }
  function setStage(stage: Stage, staffed: boolean, name?: string) {
    attendant.root.visible = staffed
    owner.root.position.set(staffed ? -2.6 : -.2, 0, staffed ? 1.45 : 1.25)
    owner.root.rotation.y = staffed ? .7 : stage === 'service' ? Math.PI : 1.8
    owner.pose(0, false, false, undefined, !staffed && stage === 'service')
    attendant.pose(0, false, false, undefined, stage === 'service')
    if (guestName !== name) {
      if (guest) {
        scene.remove(guest.root)
        guest.dispose()
      }
      guestName = name
      guest = name ? new Person(scene, name.charCodeAt(0) - 65, 'guest', undefined, undefined,
        ['Ben', 'Daniel', 'Finn', 'Hugo'].includes(name)) : undefined
    }
    if (!guest) return
    guest.root.rotation.set(0, 0, 0)
    if (stage === 'service') {
      guest.root.position.set(-1.1, 1.4, 0); guest.root.rotation.z = -Math.PI / 2
    } else if (stage === 'checkout') {
      guest.root.position.set(2.4, 0, -.95); guest.root.rotation.y = Math.PI
    } else {
      guest.root.position.set(1.65, 0, .9); guest.root.rotation.y = -.7
    }
  }
  function dispose() {
    if (disposed) return
    disposed = true
    if (guest) {
      scene.remove(guest.root)
      guest.dispose()
    }
    scene.remove(owner.root, attendant.root)
    owner.dispose(); attendant.dispose()
    scene.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose() })
    materials.forEach(value => value.dispose())
  }
  resize(16, 9); setStage('idle', false)
  return { scene, camera, resize, setStage, dispose }
}
