import * as THREE from 'three'
import type { Look } from '../content/wardrobe.ts'
import { Person } from '../world/people.ts'

type Stage = 'idle' | 'waiting' | 'service' | 'checkout'

/** A self-contained boutique; the caller supplies the renderer. */
export function createPerfumeRoom(look?: Look) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#e9ddd3')
  const camera = new THREE.OrthographicCamera(-5, 5, 4, -4, .1, 80)
  camera.position.set(7, 9, 11); camera.lookAt(0, 1, 0)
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
    mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh
  }
  const cylinder = (x: number, y: number, z: number, top: number, bottom: number, h: number, color: string, metal = false) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 20), finish(color, metal))
    mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh
  }
  const oval = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), finish(color))
    mesh.position.set(x, y, z); mesh.scale.set(w, h, d); scene.add(mesh); return mesh
  }
  scene.add(new THREE.HemisphereLight('#fff3e2', '#a18b83', 2.1))
  const daylight = new THREE.DirectionalLight('#ffe5cc', 2.2); daylight.position.set(-5, 8, 5); scene.add(daylight)
  for (const x of [-2.4, 2.3]) { const light = new THREE.PointLight('#ffd5a5', 2.3, 5); light.position.set(x, 2.8, -2.2); scene.add(light) }
  // Cutaway room, warm herringbone-inspired boards and a layered oval rug.
  box(0, -.12, 0, 8, .24, 6, '#b59279')
  for (let x = -3.8; x < 4; x += .52) box(x, .005, 0, .012, .01, 6, '#9f7c68')
  box(0, 1.75, -3, 8, 3.5, .16, '#cbb4b7')
  box(-4, 1.75, 0, .16, 3.5, 6, '#dbccc2')
  box(0, .43, -2.89, 8, .86, .08, '#6b4c46')
  box(-3.9, .43, 0, .08, .86, 6, '#6b4c46')
  box(0, .88, -2.84, 8, .055, .08, '#c3a16a', true)
  const rug = (radiusX: number, radiusZ: number, y: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 64), finish(color))
    mesh.rotation.x = -Math.PI / 2; mesh.scale.set(radiusX, radiusZ, 1); mesh.position.set(-.6, y, .9); scene.add(mesh)
  }
  rug(2.1, 1.2, .02, '#9b7279'); rug(1.98, 1.08, .025, '#e5d2c2'); rug(1.84, .96, .03, '#b68e91')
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
      if (y < 2.8) for (let i = 0; i < 6; i++) bottle(center - .88 + i * .35, y + .05, -2.2, i + Math.round(y * 10))
    }
    // Slim flutes in the cabinet base.
    for (let i = 0; i < 13; i++) box(center - .96 + i * .16, .46, -2.4, .035, .68, .035, '#946c59')
  }
  // Vintage sign: brass stroke lettering avoids a canvas or external texture.
  box(0, 2.54, -2.76, 1.9, .7, .09, '#78524d')
  box(0, 2.54, -2.70, 1.78, .58, .035, '#e9d8c3')
  const letters: Record<string, number[][]> = {
    P:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[0,.5,1,.5]], E:[[0,0,0,1],[0,1,1,1],[0,.5,.8,.5],[0,0,1,0]],
    R:[[0,0,0,1],[0,1,1,1],[1,1,1,.55],[0,.55,1,.55],[.45,.55,1,0]], F:[[0,0,0,1],[0,1,1,1],[0,.5,.8,.5]],
    U:[[0,1,0,0],[0,0,1,0],[1,0,1,1]], M:[[0,0,0,1],[0,1,.5,.45],[.5,.45,1,1],[1,1,1,0]]
  }
  const word = 'PERFUME'
  for (let i = 0; i < word.length; i++) for (const [x1,y1,x2,y2] of letters[word[i]]) {
    const dx = (x2-x1)*.14, dy = (y2-y1)*.23
    const stroke = box(-.75+i*.22+(x1+x2)*.07, 2.42+(y1+y2)*.115, -2.67, .018, Math.hypot(dx,dy), .018, '#a67c46', true)
    stroke.rotation.z = -Math.atan2(dx,dy)
  }
  // Freestanding scent bar and gift wrapping counter.
  box(-.9, .49, -.35, 2.3, .98, .95, '#6e4b42')
  for (let x = -1.95; x < .2; x += .11) cylinder(x, .49, .14, .026, .026, .91, '#8e6555')
  box(-.9, 1.02, -.35, 2.45, .12, 1.08, '#dfc5ac')
  box(-.9, 1.09, -.35, 1.55, .035, .55, '#ae877a')
  for (let i = 0; i < 5; i++) bottle(-1.55 + i * .29, 1.11, -.35, i + 1, 1.12)
  box(2.55, .55, .25, 1.65, 1.1, 1.05, '#765047')
  for (let x = 1.82; x < 3.35; x += .12) cylinder(x, .53, .79, .028, .028, 1, '#926958')
  box(2.55, 1.13, .25, 1.78, .12, 1.18, '#d7b69d')
  box(2.15, 1.26, .22, .46, .18, .36, '#d7acac')
  box(2.15, 1.36, .22, .08, .025, .37, '#ead8bc')
  box(2.73, 1.23, .07, .48, .1, .38, '#eee2ce')
  box(3.03, 1.25, .42, .23, .16, .2, '#b78385')
  // Planters and flower branches frame the cabinetry.
  for (const [x,z] of [[-3.4,1.5],[3.4,-1.1]]) {
    cylinder(x,.24,z,.23,.18,.48,'#b88673')
    for (let i=0; i<7; i++) {
      const a=i*Math.PI*2/7
      const leaf=oval(x+Math.cos(a)*.22,.75+(i%3)*.11,z+Math.sin(a)*.22,.13,.31,.065,i%2?'#8c9b7d':'#697f68')
      leaf.rotation.set(Math.sin(a)*.5,0,-Math.cos(a)*.5)
    }
  }
  cylinder(3.08,1.33,.0,.09,.07,.3,'#e9d6c4')
  for (let i=0;i<3;i++) {
    const stem=box(3.08+(i-1)*.05,1.59,0,.012,.34,.012,'#798a6d'); stem.rotation.z=(i-1)*.25
    oval(3.08+(i-1)*.1,1.76,0,.07,.06,.06,'#d6a1a0')
  }
  const owner = new Person(scene, 2, 'player', look)
  const attendant = new Person(scene, 4, 'staff', undefined, 0xb9949c)
  attendant.dress({ clothes: 0xe8ded4, apron: 0xa5808b })
  let guest: Person | undefined, guestName: string | undefined
  let disposed = false
  function resize(width: number, height: number) {
    if (!(width > 0 && height > 0)) return
    const aspect = width / height, halfHeight = Math.max(4.5, 5.8 / aspect)
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect
    camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix()
  }
  function setStage(stage: Stage, staffed: boolean, name?: string) {
    if (disposed) return
    attendant.root.visible = staffed
    attendant.root.position.set(-.9, 0, -1.25); attendant.root.rotation.y = 0
    owner.root.position.set(staffed ? -2.8 : -.9, 0, staffed ? 1.1 : -1.25)
    owner.root.rotation.y = staffed ? .7 : 0
    owner.pose(0, false, false, undefined, !staffed && stage === 'service')
    attendant.pose(0, false, false, undefined, stage === 'service')
    if (guestName !== name) {
      guest?.dispose(); guestName = name
      guest = name ? new Person(scene, name.charCodeAt(0) - 65, 'guest', undefined, undefined,
        ['Ben', 'Daniel', 'Finn', 'Hugo'].includes(name)) : undefined
    }
    if (!guest) return
    guest.root.visible = stage !== 'idle'
    guest.root.position.set(stage === 'checkout' ? 2.2 : stage === 'waiting' ? -2 : -.8, 0,
      stage === 'checkout' ? 1.35 : stage === 'waiting' ? 1.65 : .65)
    guest.root.rotation.y = Math.PI
  }
  function dispose() {
    if (disposed) return
    disposed = true
    guest?.dispose(); owner.dispose(); attendant.dispose()
    scene.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose() })
    materials.forEach(mat => mat.dispose())
  }
  resize(16, 9); setStage('idle', false)
  return { scene, camera, resize, setStage, dispose }
}
