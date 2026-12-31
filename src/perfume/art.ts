import * as THREE from 'three'
import { canvasMaterial } from '../world/props.ts'
import { scentBarSize } from './fixtures.ts'

/** Store-specific fixtures. The shared floor owns lighting, actors and navigation. */
export function createPerfumeRoom(scene: THREE.Group) {
  let target: THREE.Object3D = scene
  const materials = new Map<string, THREE.MeshStandardMaterial>()
  const finish = (color: string, metal = false, glow = false) => {
    const key = `${color}:${metal}:${glow}`
    let mat = materials.get(key)
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, roughness: metal ? .36 : .76, metalness: metal ? .65 : .02,
        emissive: glow ? color : '#000000', emissiveIntensity: glow ? .18 : 0 })
      materials.set(key, mat)
    }
    return mat
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, metal = false, glow = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), finish(color, metal, glow))
    mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; target.add(mesh); return mesh
  }
  const cylinder = (x: number, y: number, z: number, top: number, bottom: number, h: number, color: string, metal = false) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 20), finish(color, metal))
    mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; target.add(mesh); return mesh
  }
  const oval = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), finish(color))
    mesh.position.set(x, y, z); mesh.scale.set(w, h, d); target.add(mesh); return mesh
  }
  // Two bespoke walnut cabinets with brass-edged, softly lit mauve niches.
  const bottleColors = ['#b26379', '#a97296', '#ce9d66', '#77968e', '#806b9d', '#d6a29b', '#b87b5c']
  const bottle = (x: number, y: number, z: number, i: number, size = 1) => {
    const h = (.22 + (i % 3) * .035) * size, w = (.12 + (i % 2) * .025) * size
    box(x, y + h / 2, z, w, h, .105 * size, bottleColors[i % bottleColors.length], false, true)
    box(x, y + h * .48, z + .055 * size, w * .68, h * .27, .008, '#f1dcc7')
    cylinder(x, y + h + .028 * size, z, .035 * size, .035 * size, .056 * size, '#c8a161', true)
  }
  for (const center of [-2.35, 2.35]) {
    box(center, 1.76, -2.67, 2.35, 2.48, .46, '#694943')
    box(center, 1.83, -2.42, 2.1, 2.18, .04, '#a8868c')
    for (const x of [center - 1.08, center + 1.08]) box(x, 1.79, -2.34, .045, 2.3, .055, '#c49b62', true)
    for (const y of [.83, 1.48, 2.13, 2.8]) {
      box(center, y, -2.25, 2.18, .075, .45, '#805b4d')
      box(center, y + .04, -2.025, 2.18, .025, .025, '#d1a66a', true)
      if (y > .83) box(center, y - .055, -2.18, 1.95, .018, .035, '#f7d4a2', false, true)
      if (y < 2.8) for (let i = 0; i < 6; i++) bottle(center - .88 + i * .35, y + .05, -2.2, i + Math.round(y * 10))
    }
    // Solid cabinet bases support the decorative flutes.
    box(center, .43, -2.66, 2.3, .76, .42, '#694943')
    for (let i = 0; i < 13; i++) box(center - .96 + i * .16, .46, -2.4, .035, .68, .035, '#946c59')
  }
  // Match the salon's framed serif wordmark, with a shop-specific subtitle.
  box(0, 2.54, -2.76, 1.9, .7, .09, '#78524d')
  const sign = canvasMaterial(512, 160, c => {
    c.fillStyle = '#f4e7d2'; c.fillRect(0,0,512,160)
    c.strokeStyle = '#b38f60'; c.lineWidth = 5; c.strokeRect(8,8,496,144)
    c.fillStyle = '#665745'; c.textAlign = 'center'; c.font = '78px Georgia'; c.fillText('élan',256,96)
    c.font = '22px Georgia'; c.fillText('P E R F U M E',256,128)
  })
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(1.78,.58), sign)
  signFace.position.set(0,2.54,-2.7); scene.add(signFace)
  // Freestanding scent bar and gift wrapping counter.
  const desk = new THREE.Group()
  scene.add(desk); target = desk
  box(-.9, .49, -.35, 2.3, .98, .95, '#6e4b42')
  for (let x = -1.95; x < .2; x += .11) cylinder(x, .49, .14, .026, .026, .91, '#8e6555')
  box(-.9, 1.02, -.35, 2.45, .12, scentBarSize.depth, '#dfc5ac')
  box(-.9, 1.09, -.35, 1.55, .035, .55, '#ae877a')
  for (const x of [-1.97,.17]) cylinder(x, 1.12, -.35, .055, .055, .04, '#cba66c', true)
  for (let i = 0; i < 6; i++) bottle(-1.625 + i * .29, 1.11, -.35, i, 1.12)
  const widthScale = scentBarSize.width/2.45
  for (const part of desk.children) {
    part.position.x = (part.position.x+.9)*widthScale
    part.position.z += .35
    part.scale.x *= widthScale
  }
  desk.position.set(-.9, 0, -.35)
  target = scene
  const deskCopies: THREE.Group[] = []
  function setDesks(positions: readonly { x: number; z: number }[]) {
    desk.visible = positions.length > 0
    if (positions[0]) desk.position.set(positions[0].x, 0, positions[0].z)
    while (deskCopies.length < Math.max(0, positions.length - 1)) {
      const copy = desk.clone()
      // Hang a botanical print over each added station without occupying the floor.
      target = copy
      box(0, 2.15, -2.5, .7, .9, .07, '#9b7656')
      box(0, 2.15, -2.45, .59, .79, .035, '#f3e7d3')
      box(0, 2.11, -2.42, .025, .46, .02, '#788962')
      for (let i = 0; i < 3; i++) {
        const leaf = oval((i % 2 ? 1 : -1) * .075, 2.01 + i * .13, -2.4, .065, .14, .018, '#8b9a75')
        leaf.rotation.z = (i % 2 ? -1 : 1) * .7
      }
      box(0, 2.67, -2.43, .36, .025, .06, '#c49b62', true)
      target = scene
      scene.add(copy); deskCopies.push(copy)
    }
    deskCopies.forEach((copy, i) => {
      const pos = positions[i + 1]; copy.visible = !!pos
      if (pos) copy.position.set(pos.x, 0, pos.z)
    })
  }
  const wrapper = new THREE.Group()
  wrapper.position.set(.65, 0, -1.05)
  scene.add(wrapper); target = wrapper
  box(2.55, .55, .25, 1.65, 1.1, 1.05, '#765047')
  for (let x = 1.82; x < 3.35; x += .12) cylinder(x, .53, .79, .028, .028, 1, '#926958')
  box(2.55, 1.13, .25, 1.78, .12, 1.18, '#d7b69d')
  box(2.15, 1.26, .22, .46, .18, .36, '#d7acac')
  box(2.15, 1.36, .22, .08, .025, .37, '#ead8bc')
  box(2.73, 1.23, .07, .48, .1, .38, '#eee2ce')
  box(3.03, 1.25, .42, .23, .16, .2, '#b78385')
  // A separate wrapping station with paper, ribbon spools and a gift bag.
  box(2.73, 1.295, .07, .07, .025, .39, '#c69c69', true)
  for (const [x,color] of [[2.9,'#cba587'],[3.13,'#b7878e']] as const) {
    cylinder(x, 1.24, -.14, .09, .09, .12, color)
    cylinder(x, 1.31, -.14, .045, .045, .025, '#dfc29a', true)
  }
  box(2.1, 1.31, -.04, .27, .3, .16, '#e7cbb7')
  box(2.1, 1.31, .048, .04, .3, .015, '#b99069', true)
  cylinder(3.08,1.33,.0,.09,.07,.3,'#e9d6c4')
  for (let i=0;i<3;i++) {
    const stem=box(3.08+(i-1)*.05,1.59,0,.012,.34,.012,'#798a6d'); stem.rotation.z=(i-1)*.25
    oval(3.08+(i-1)*.1,1.76,0,.07,.06,.06,'#d6a1a0')
  }
  target = scene

  const release = () => {
    const geometries = new Set<THREE.BufferGeometry>()
    scene.traverse(object => { if (object instanceof THREE.Mesh) geometries.add(object.geometry) })
    geometries.forEach(geometry => geometry.dispose())
    sign.map?.dispose(); sign.dispose()
    materials.forEach(mat => mat.dispose())
  }
  return Object.assign(release, { setDesks })
}
