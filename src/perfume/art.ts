import * as THREE from 'three'

/** Store-specific fixtures. The shared floor owns lighting, actors and navigation. */
export function createPerfumeRoom(scene: THREE.Group) {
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
  for (const x of [-1.97,.17]) cylinder(x, 1.12, -.35, .055, .055, .04, '#cba66c', true)
  for (let i = 0; i < 5; i++) bottle(-1.55 + i * .29, 1.11, -.35, i + 1, 1.12)
  const wrapStart = scene.children.length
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
  for (const mesh of scene.children.slice(wrapStart)) {
    mesh.position.x += .65
    mesh.position.z -= 1.05
  }

  return () => {
    scene.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose() })
    materials.forEach(mat => mat.dispose())
  }
}
