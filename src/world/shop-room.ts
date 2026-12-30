import * as T from 'three'
import { box, group } from './props.ts'
import { alternateFloor, paintedWall, salonRug } from './textiles.ts'

/** Shared salon-inspired architectural finishes for walkable rental stores. */
export function shopRoom(scene: T.Scene, wall: T.MeshStandardMaterial, accent: T.MeshStandardMaterial, floor: T.MeshStandardMaterial) {
  const gold = 0xd0b78d, dark = 0x65503c
  const wallTexture = paintedWall()
  wall.map = wallTexture.map
  const tile = alternateFloor('checker', '#b9ab99')
  floor.map = tile.map
  // A single surface receives real shadows and keeps the themed floor tint.
  const surface = new T.Mesh(new T.PlaneGeometry(10.4, 7.18), floor)
  surface.rotation.x = -Math.PI / 2; surface.position.set(0, .004, .6); surface.receiveShadow = true; scene.add(surface)
  for (let x = -4.8; x <= 4.8; x += .8) box(scene, x, .47, -2.88, .7, .7, .055, accent, .015)
  for (const y of [.1,.92,3.42]) {
    box(scene,0,y,-2.86,10.4,.09,.13,dark)
    box(scene,0,y+.045,-2.78,10.4,.025,.025,gold)
  }
  for (const x of [-5.08,5.08]) box(scene,x,1.72,-2.87,.15,3.44,.2,dark)
  const rug = salonRug(scene, -.8, .012, 1.69)
  const clock = group(scene, 4.45, 3.04, -2.85)
  for (const [radius,z,color] of [[.34,0,0x765038],[.31,.025,0xd6ad6d],[.275,.045,0xf8e7bf]] as const) {
    const disc = new T.Mesh(new T.CircleGeometry(radius,48),new T.MeshStandardMaterial({color}))
    disc.position.z=z; clock.add(disc)
  }
  for (let i=0;i<12;i++) {
    const mark=box(clock,Math.sin(i*Math.PI/6)*.23,Math.cos(i*Math.PI/6)*.23,.055,.018,.035,.01,dark)
    mark.rotation.z=-i*Math.PI/6
  }
  box(clock,.025,.075,.065,.024,.15,.015,dark).rotation.z=-.3
  box(clock,-.065,.035,.07,.02,.19,.015,dark).rotation.z=1.15
  return () => {
    surface.geometry.dispose(); tile.map?.dispose(); tile.dispose()
    wallTexture.map?.dispose(); wallTexture.dispose(); wall.map = null; floor.map = null
    rug.geometry.dispose()
    const rugMaterial = rug.material as T.MeshStandardMaterial
    rugMaterial.map?.dispose(); rugMaterial.dispose()
    clock.traverse(o=>{ if (o instanceof T.Mesh && o.geometry instanceof T.CircleGeometry) { o.geometry.dispose(); (o.material as T.Material).dispose() } })
  }
}
