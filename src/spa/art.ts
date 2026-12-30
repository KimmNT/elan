import * as THREE from 'three'
import { canvasMaterial } from '../world/props.ts'

/** Store-specific fixtures. The shared floor owns lighting, actors and navigation. */
export function createSpaRoom(scene: THREE.Group) {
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
  const sign = canvasMaterial(512, 160, c => {
    c.fillStyle = '#f4e7d2'; c.fillRect(0,0,512,160)
    c.strokeStyle = '#b38f60'; c.lineWidth = 5; c.strokeRect(8,8,496,144)
    c.fillStyle = '#665745'; c.textAlign = 'center'; c.font = '78px Georgia'; c.fillText('élan',256,96)
    c.font = '22px Georgia'; c.fillText('M A S S A G E  &  S P A',256,128)
  })
  box(scene, .35, 3.2, -2.86, 1.85, .44, .07, '#957152')
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(1.72,.34),sign)
  signFace.position.set(.35,3.2,-2.81); scene.add(signFace)
  // Bed, linen and rolled towels.
  for (const x of [-1.65, 1.05]) for (const z of [-.65, .65]) box(scene, x, .42, z, .16, .84, .16, '#765b49')
  box(scene, -.3, .87, 0, 3.3, .23, 1.7, '#a97f65')
  box(scene, -.3, 1.04, 0, 3.15, .18, 1.54, '#f2e7d8')
  box(scene, -.75, 1.16, 0, 1.7, .10, 1.48, '#c69b91')
  for (const z of [-.64, .64]) box(scene, -.75, 1.215, z, 1.55, .009, .016, '#e5cbc0')
  box(scene, 1.0, 1.18, 0, .55, .16, .95, '#fff6e8')
  for (const z of [-.31, .31]) cylinder(scene, -1.57, 1.23, z, .085, .4, '#eee2d2').rotation.z = Math.PI / 2
  // Counter, bottles, folded linens and a framed botanical print.
  box(scene, 2.9, .65, -2.15, 1.55, 1.3, .9, '#89957e')
  box(scene, 2.9, 1.34, -2.15, 1.68, .12, 1, '#b58f70')
  for (let i = 0; i < 3; i++) { cylinder(scene, 2.5 + i * .25, 1.51, -2.23, .08, .25, ['#e6d5b9', '#c99f89', '#e7e2d3'][i]); cylinder(scene, 2.5 + i * .25, 1.66, -2.23, .035, .06, '#ae9272') }
  box(scene, 3.32, 1.45, -2.14, .35, .12, .45, '#f5ebdd')
  box(scene, .4, 2.35, -2.87, 1.05, 1.05, .08, '#96785d')
  box(scene, .4, 2.35, -2.81, .91, .91, .05, '#f3eadb')
  for (let i = 0; i < 3; i++) { const leaf = ball(scene, .25 + i * .15, 2.2 + i * .14, -2.77, .09, .19, .025, '#879c7d'); leaf.rotation.z = (i - 1) * .6 }
  // Floating shelves and framed botanicals keep the rear wall composed above the treatment bed.
  for (const x of [-1.85, 2.05]) {
    box(scene, x, 1.87, -2.65, 1.35, .09, .45, '#94725a')
    box(scene, x, 1.94, -2.4, 1.29, .025, .025, '#d1b27d')
    for (const dx of [-.46,.46]) box(scene, x + dx, 1.73, -2.69, .045, .24, .26, '#aa8a69')
  }
  for (let i = 0; i < 3; i++) {
    box(scene, -2.27 + i*.27, 2.06, -2.58, .23, .19, .24, i === 1 ? '#d6b9a6' : '#f1e6d7')
    box(scene, -2.27 + i*.27, 2.17, -2.58, .24, .035, .25, '#e9d5c3')
  }
  for (let i = 0; i < 4; i++) {
    cylinder(scene, 1.65 + i*.24, 2.06, -2.6, .075, .24 + (i%2)*.07, ['#e5d5bb','#bba58c','#d9bdac','#e9dfd0'][i])
    cylinder(scene, 1.65 + i*.24, 2.21 + (i%2)*.035, -2.6, .037, .045, '#b49a77')
  }
  for (const x of [-.68,1.4]) {
    box(scene,x,2.53,-2.86,.54,.72,.07,'#a68767')
    box(scene,x,2.53,-2.81,.46,.64,.04,'#eee5d7')
    for (let i=0;i<3;i++) {
      const leaf=ball(scene,x+(i-1)*.07,2.43+i*.1,-2.78,.055,.13,.015,i%2?'#9eab8e':'#798f76')
      leaf.rotation.z=(i-1)*.55
    }
  }
  for (const [x,z] of [[-3.25,-2.15],[4.53,-.45]]) {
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

  return () => {
    scene.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose() })
    sign.map?.dispose(); sign.dispose()
    materials.forEach(mat => mat.dispose())
  }
}
