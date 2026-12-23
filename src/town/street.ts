import * as T from 'three'
import { streetTrees } from './paths.ts'

// The street runs west to east, one building every 6 units. The three shops for rent sit apart
// (−18, 6 and 30): in the story an old owner moves out and élan asks to take the lease.
// City Hall's tower stands at the east end: the view turns slightly west, so the west end sits highest on screen.
export const places = {
  home: { x: -37, y: 6.4, z: -1.8, name: 'Home (townhouse)' },
  decor: { x: -31, y: 6.1, z: -1.8, name: 'Décor' },
  library: { x: -24, y: 6.6, z: -1.8, name: 'Library' },
  rentWest: { x: -18, y: 5.75, z: -2, name: 'For rent' },
  restaurant: { x: -12, y: 6.2, z: -1.8, name: 'Restaurant' },
  cafe: { x: -6, y: 6.3, z: -1.8, name: 'Café' },
  salon: { x: 0, y: 6.95, z: -1.4, name: 'élan' },
  shop: { x: 6, y: 5.85, z: -2, name: 'For rent' },
  supply: { x: 12, y: 6, z: -1.8, name: 'Nail supply' },
  fashion: { x: 18, y: 6.5, z: -1.8, name: 'Fashion' },
  cityhall: { x: 24, y: 7.6, z: -1.8, name: 'City Hall' },
  rentEast: { x: 30, y: 5.75, z: -2, name: 'For rent' },
  park: { x: -4, y: 0.75, z: 9.05, name: 'Park' },
}
export type Place = keyof typeof places

// Keep identical trees, rooftops and flower placements when comparing both treatments.
export function makeStreet(scene: T.Scene) {
  let seed = 34
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pick = (colors: string[]) => colors[Math.floor(random() * colors.length)]
  const cream = '#fff0cf',
    gold = '#df9957',
    tea = '#445f50',
    wood = '#854635'
  const green = ['#587846', '#88a94e', '#b6c964', '#749843']
  const pink = ['#ec6781', '#ffada0', '#ffd4b7', '#c94168']
  const tile = ['#c55639', '#de6f46', '#ba5035', '#e98453']
  const lamp = new T.MeshBasicMaterial({ color: '#ffdf86' })
  const silk = new T.MeshStandardMaterial({ color: '#eb563b' })
  const amber = new T.MeshStandardMaterial({ color: '#ff9933' })
  const glass = new T.MeshStandardMaterial({ roughness: 0.4 })
  const paint = new T.MeshStandardMaterial()
  const cube = new T.BoxGeometry()
  const sphere = new T.SphereGeometry(0.5, 10, 7)
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  const pot = new T.CylinderGeometry(0.5, 0.35, 1, 10)
  const cone = new T.CylinderGeometry(0.07, 0.5, 1, 16)
  let groupScenery = false
  const frame = new T.Object3D()
  const batches = new Map<string, { shape: T.BufferGeometry; material: T.Material; items: [T.Matrix4, string][] }>()
  function part(
    shape: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    rz = 0,
  ) {
    const material = c === 'light' ? lamp : c === 'glass' ? glass : c === 'silk' ? silk : c === 'amber' ? amber : paint
    // Cull distant blocks together instead of drawing the entire town on every step.
    const district = groupScenery ? Math.floor((x + 10) / 20) + ',' + Math.floor((z + 5) / 15) : ''
    const key = shape.uuid + material.uuid + district
    if (!batches.has(key)) batches.set(key, { shape, material, items: [] })
    frame.position.set(x, y, z)
    frame.rotation.set(rx, 0, rz)
    frame.scale.set(w, h, d)
    frame.updateMatrix()
    batches.get(key)!.items.push([frame.matrix.clone(), material === paint ? c : '#ffffff'])
  }
  function flush(group: T.Group | T.Scene) {
    for (const { shape, material, items } of batches.values()) {
      const mesh = new T.InstancedMesh(shape, material, items.length)
      mesh.castShadow = mesh.receiveShadow = material === paint
      items.forEach(([transform, c], i) => {
        mesh.setMatrixAt(i, transform)
        mesh.setColorAt(i, new T.Color(c))
      })
      group.add(mesh)
    }
    batches.clear()
  }
  const box = part.bind(null, cube),
    ball = part.bind(null, sphere),
    pole = part.bind(null, cylinder)
  const signs: T.MeshBasicMaterial[] = []
  function sign(label: string, x: number, y: number, z: number, w: number, h: number, color: string, ink: string) {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = Math.round((768 * h) / w)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 768, canvas.height)
    ctx.strokeStyle = ctx.fillStyle = ink
    ctx.lineWidth = 5
    ctx.strokeRect(10, 10, 748, canvas.height - 20)
    ctx.font = '600 ' + canvas.height * 0.78 + 'px Fraunces, Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 384, canvas.height * 0.51, 695)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const material = new T.MeshBasicMaterial({ map })
    signs.push(material)
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), material)
    panel.position.set(x, y, z)
    return panel
  }

  function flowers(x: number, y: number, z: number, w: number) {
    for (let i = 0; i < Math.ceil(w * 6); i++) {
      const xx = x - w / 2 + random() * w
      ball(pick(green), xx, y, z, 0.36, 0.29, 0.34)
      ball(pick(pink), xx, y + 0.1, z + 0.09, 0.19, 0.18, 0.2)
    }
  }
  function planter(x: number, z: number, base = 0) {
    part(pot, '#c46943', x, base + 0.27, z, 0.65, 0.54, 0.65)
    pole('#f39865', x, base + 0.49, z, 0.69, 0.11, 0.69)
    for (let i = -2; i <= 2; i++) ball(pick(green), x + i * 0.14, base + 0.8, z, 0.25, 0.95, 0.31, 0, -i * 0.53)
    flowers(x, base + 0.65, z + 0.21, 0.5)
  }
  function tree(x: number, z: number, h: number, blossom = false) {
    pole('#80523e', x, h * 0.32 - 0.1, z, h * 0.094, h * 0.65 + 0.2, h * 0.094)
    for (const dir of [-1, 1]) box(wood, x + dir * 0.102 * h, h * 0.47, z, h * 0.052, h * 0.4, h * 0.05, 0, -dir * 0.64)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        r = i < 8 ? h * 0.22 : h * 0.08
      const s = (0.33 + random() * 0.23) * h
      ball(
        pick(blossom ? pink : green),
        x + Math.cos(a) * r,
        h * (0.65 + i * 0.024),
        z + Math.sin(a) * r,
        s,
        s * 0.95,
        s,
      )
    }
  }
  function roof(x: number, y: number, z: number, w: number, d: number, rise: number, colors: string[]) {
    const angle = Math.atan2(rise, d / 2),
      slope = Math.hypot(rise, d / 2)
    for (const dir of [-1, 1]) {
      box(wood, x, y + rise / 2, z + (dir * d) / 4, w, 0.22, slope, angle * dir)
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6
        box(
          colors[i % colors.length],
          x,
          y + rise * t + 0.12,
          z + ((dir * d) / 2) * (1 - t),
          w,
          0.16,
          slope / 6 + 0.03,
          angle * dir + 0.055 * dir,
        )
      }
      for (let i = 0; i <= Math.round(w * 4); i++)
        pole(
          pick(colors),
          x + w * (i / Math.round(w * 4) - 0.5),
          y + rise / 2 + 0.22,
          z + (dir * d) / 4,
          0.14,
          slope + 0.05,
          0.14,
          Math.PI / 2 + angle * dir,
        )
    }
    box(colors[0], x, y + rise + 0.24, z, w + 0.22, 0.29, 0.32)
    for (let i = 0; i < 12; i++) box('#f5d2a0', x, y + (rise * i) / 12, z, w - 0.65, 0.15, d * (1 - i / 12))
  }
  function windowPane(x: number, y: number, z: number, w: number, h: number, trim: string) {
    box(cream, x, y, z, w + 0.19, h + 0.22, 0.19)
    box(trim, x, y, z + 0.09, w + 0.06, h + 0.1, 0.13)
    box('glass', x, y, z + 0.17, w - 0.1, h - 0.12, 0.05)
    box(trim, x, y, z + 0.21, 0.065, h, 0.065)
    box(trim, x, y + h * 0.18, z + 0.21, w, 0.055, 0.065)
    box(cream, x, y - h / 2 - 0.1, z, w + 0.34, 0.13, 0.49)
  }
  function awning(x: number, y: number, z: number, w: number, accent: string) {
    const n = Math.round(w * 3) | 1
    for (let i = 0; i < n; i++) {
      const xx = x - w / 2 + (w * (i + 0.5)) / n,
        c = i % 2 ? cream : accent
      box(c, xx, y, z + 0.47, w / n, 0.13, 1.12, 0.34)
      box(c, xx, y - 0.26, z + 1, w / n, 0.22, 0.09)
      ball(c, xx, y - 0.36, z + 1, w / n, 0.24, 0.1)
    }
  }
  function house(x: number, front: number, h: number, wall: string, trim: string, colors: string[]) {
    const z = front
    box(wall, x, h / 2, z - 2, 5.15, h, 4)
    for (const dir of [-1, 1]) {
      const xx = x + dir * 2.39
      box(cream, xx, h / 2, z, 0.29, h, 0.27)
      box(trim, xx, 0.34, z, 0.4, 0.68, 0.36)
      windowPane(x + dir * 1.54, 1.44, z, 1.28, 1.64, trim)
      for (let i = 0; i < 5; i++) {
        const a = x + dir * 1.54 + (i - 2) * 0.18
        pole(pick(pink), a, 0.87, z + 0.24, 0.13, 0.23, 0.13)
        pole(wood, a, 1.03, z + 0.24, 0.09, 0.13, 0.09)
      }
      if (h > 4) {
        windowPane(x + dir * 1.27, h - 1.03, z, 1.02, 1.25, trim)
        for (const side of [-1, 1]) {
          const shutter = x + dir * 1.27 + side * 0.82
          box(trim, shutter, h - 1.03, z + 0.09, 0.39, 1.41, 0.13)
          for (let i = 0; i < 7; i++) box(trim, shutter, h - 1.54 + i * 0.17, z + 0.18, 0.36, 0.08, 0.1, 0.4)
        }
      }
    }
    box(trim, x, 1.25, z + 0.08, 1.25, 2.5, 0.27)
    windowPane(x, 1.49, z + 0.23, 0.92, 1.43, trim)
    ball(gold, x + 0.42, 0.98, z + 0.47, 0.16, 0.16, 0.15)
    box('#d19566', x, 0.09, z + 0.42, 1.77, 0.18, 0.91)
    box(cream, x, h - 0.08, z - 2, 5.38, 0.26, 4.24)
    box(cream, x, 2.97, z + 0.23, 5.33, 0.17, 0.9)
    roof(x, h, z - 2, 5.77, 5, 1.13, colors)
  }
  house(-6, -0.6, 4.95, '#ffcf83', '#965039', tile)
  awning(-6, 2.6, -0.55, 4.69, '#da6147')
  scene.add(sign('Café', -6, 3.31, -0.06, 1.96, 0.64, wood, cream))
  for (const dx of [-1.3, 1.3]) flowers(-6 + dx * 1.32, 3.26, -0.15, 1.02)

  house(0, 0.25, 5.21, '#ffdfb4', tea, ['#477465', '#598374', '#4d7063'])
  awning(0, 2.62, 0.33, 4.85, '#78a082')
  box(tea, 0, 3.47, 0.63, 2.38, 1.02, 0.19)
  scene.add(sign('élan', 0, 3.47, 0.74, 2.26, 0.92, tea, '#ffefbe'))
  for (const dir of [-1, 1]) {
    planter(dir * 2.18, 1.01)
    box(tea, dir * 1.78, 3.19, 0.62, 1.24, 0.31, 0.48)
    flowers(dir * 1.8, 3.44, 0.66, 1.27)
    for (let j = 0; j < 8; j++) flowers(dir * (2.34 + random() * 0.14), 5 - j * 0.23, 0.47, 0.44 - j * 0.04)
  }
  house(6, -0.6, 4.52, '#f0aea1', '#86545b', tile)
  const empty = new T.Group(),
    spa = new T.Group()
  flush(scene)
  for (let i = 0; i < 13; i++) box(i % 2 ? '#98706a' : '#b9897b', 6, 0.39 + 0.16 * i, -0.12, 4.51, 0.167, 0.13)
  empty.add(sign('♡', 6, 1.56, -0.03, 1.05, 0.88, cream, wood))
  flush(empty)
  awning(6, 2.6, -0.53, 4.61, '#b07796')
  spa.add(sign('Spa', 6, 3.21, 0.03, 1.82, 0.68, '#8b4c67', cream))
  for (const x of [4.08, 7.92]) planter(x, 0.39)
  flush(spa)
  spa.visible = false
  scene.add(empty, spa)

  // The rest of the street, in the café's style: a house, a striped awning and a painted sign.
  function storefront(x: number, h: number, wall: string, trim: string, colors: string[], stripe: string, label: string) {
    house(x, -0.6, h, wall, trim, colors)
    awning(x, 2.6, -0.55, 4.69, stripe)
    scene.add(sign(label, x, 3.31, -0.06, 2.3, 0.64, trim, cream))
  }
  // An empty shop: shutters down and a sign in the door, waiting for its old owner to let it go.
  function forRent(x: number, wall: string, trim: string, shutter: string[]) {
    house(x, -0.6, 4.4, wall, trim, tile)
    for (let i = 0; i < 13; i++) box(shutter[i % 2], x, 0.39 + 0.16 * i, -0.12, 4.51, 0.167, 0.13)
    scene.add(sign('For rent', x, 1.56, -0.03, 1.9, 0.62, cream, trim))
  }
  function chairs(x: number, z: number, color: string) {
    for (const dir of [-1, 1]) {
      const xx = x + dir * 0.74
      pole(color, xx, 0.51, z + 0.09, 0.54, 0.15, 0.54)
      pole(wood, xx, 0.25, z + 0.09, 0.16, 0.5, 0.16)
      box(color, xx + dir * 0.22, 0.76, z + 0.09, 0.1, 0.5, 0.44)
    }
  }

  // City Hall, between Fashion and the east shop for rent: the widest front, with columns, steps and a clock tower.
  {
    const x = 24, z = -0.6, h = 5.6, w = 6, stone = '#efe3c8', blue = '#4e6680'
    box(stone, x, h / 2, z - 2.2, w, h, 4.4)
    box(cream, x, h - 0.08, z - 2.2, w + 0.3, 0.3, 4.7)
    for (const row of [1.5, 3.2]) for (const dx of [-2.3, -1.15, 1.15, 2.3]) windowPane(x + dx, row, z, 0.74, 1.26, blue)
    box(blue, x, 1.25, z + 0.08, 1.3, 2.5, 0.27)
    windowPane(x, 1.49, z + 0.23, 0.9, 1.4, blue)
    windowPane(x, 3.2, z, 0.9, 1.26, blue)
    for (let i = 0; i < 3; i++) box('#e3d3b4', x, 0.08 + i * 0.16, z + 0.95 - i * 0.25, w - 0.4 - i * 0.5, 0.16, 0.6)
    for (const dx of [-2.7, -1.72, -0.6, 0.6, 1.72, 2.7]) pole(cream, x + dx, 2.2, z + 0.55, 0.3, 4.1, 0.3)
    box(stone, x, 4.45, z + 0.55, w + 0.2, 0.62, 0.75)
    scene.add(sign('City Hall', x, 4.45, z + 0.94, 2.5, 0.56, blue, cream))
    roof(x, h, z - 2.2, w + 0.6, 5.3, 1, ['#55708c', '#61809e', '#4a6380'])
    // A short tower, so its spire stays on screen at the street's east end.
    box(stone, x, h + 1.05, z - 1.7, 1.7, 2.1, 1.7)
    pole(cream, x, h + 1.3, z - 0.83, 1.05, 0.1, 1.05, Math.PI / 2)
    box(blue, x, h + 1.42, z - 0.76, 0.06, 0.32, 0.03)
    box(blue, x + 0.1, h + 1.3, z - 0.76, 0.24, 0.06, 0.03)
    part(cone, blue, x, h + 2.5, z - 1.7, 2.2, 0.8, 2.2)
    for (const dir of [-1, 1]) flowers(x + dir * 2.4, 0.2, z + 1.4, 1.4)
  }

  // Library: slate roof, a column either side of the door and two stone steps.
  house(-24, -0.6, 5.2, '#dccdb4', '#5a6b80', ['#5d6d80', '#6f7f93', '#526175'])
  for (let i = 0; i < 2; i++) box('#cdbb9d', -24, 0.08 + i * 0.16, 0.35 - i * 0.25, 2.6 - i * 0.5, 0.16, 0.55)
  for (const dir of [-1, 1]) pole(cream, -24 + dir * 0.95, 1.4, -0.1, 0.26, 2.8, 0.26)
  scene.add(sign('Library', -24, 3.31, -0.06, 2.3, 0.6, '#5a6b80', cream))

  forRent(-18, '#ead2b6', '#7d5b45', ['#a1806c', '#bf9c84'])

  // Restaurant: red awning and two dinner tables with candles out front.
  storefront(-12, 4.8, '#f4b89a', '#7b3328', ['#a8473a', '#bd5a48', '#963d31'], '#b8443a', 'Restaurant')
  for (const x of [-13.4, -10.6]) {
    pole(wood, x, 0.46, 1.5, 0.1, 0.92, 0.1)
    pole(cream, x, 0.92, 1.5, 1.1, 0.12, 1.1)
    pole('#c8463a', x, 0.99, 1.5, 0.46, 0.03, 0.46)
    ball('light', x, 1.09, 1.5, 0.1, 0.16, 0.1)
    chairs(x, 1.41, '#7b3328')
  }

  // Nail supply: pink front and polish racks either side of the door.
  storefront(12, 4.6, '#f6cfdc', '#8e4a68', ['#b8668b', '#cc7ea0', '#a85a7e'], '#d9789b', 'Nail supply')
  for (const dir of [-1, 1]) {
    const x = 12 + dir * 1.55
    box(wood, x, 0.45, 0.15, 1.1, 0.9, 0.34)
    for (let i = 0; i < 5; i++) {
      const xx = x + (i - 2) * 0.2
      pole(pick(['#d83f5f', '#f19fb3', '#9c6bc4', '#e8b04a', '#4e9a8c']), xx, 1, 0.15, 0.12, 0.2, 0.12)
      pole('#3b2a26', xx, 1.15, 0.15, 0.06, 0.1, 0.06)
    }
  }

  // Fashion: navy and cream, with two dressed mannequins on the pavement.
  storefront(18, 5.1, '#d3e6df', '#2f4a5e', ['#3e5f75', '#4f7088', '#36566b'], '#2f4a5e', 'Fashion')
  for (const [x, dress] of [[16.15, '#d9536f'], [19.85, '#e3b341']] as const) {
    pole(wood, x, 0.03, 0.4, 0.4, 0.06, 0.4)
    pole(wood, x, 0.36, 0.4, 0.06, 0.66, 0.06)
    ball(dress, x, 0.95, 0.4, 0.44, 0.74, 0.32)
    ball('#ead7c4', x, 1.44, 0.4, 0.18, 0.21, 0.18)
  }

  // Décor, at the west end: olive front, gold awning, planters and a lamp by the door.
  storefront(-31, 4.7, '#e9e0bd', '#5f6e39', ['#738546', '#8a9c58', '#677a3e'], '#c9a043', 'Décor')
  for (const x of [-32.9, -29.1]) planter(x, 0.39)
  pole(tea, -29.95, 0.75, 0.15, 0.06, 1.5, 0.06)
  part(cone, '#f0c27a', -29.95, 1.55, 0.15, 0.6, 0.36, 0.6)

  // The owner's townhouse at the west end: a tall cream house with a blue door, window boxes and a "Home" sign.
  house(-37, -0.6, 5.0, '#f4e3cc', '#46637a', ['#7b8fa3', '#8a9db0', '#6d8196'])
  scene.add(sign('Home', -37, 3.31, -0.06, 1.9, 0.6, '#46637a', cream))
  for (const x of [-38.9, -35.1]) planter(x, 0.39)

  forRent(30, '#cfdbe6', '#56687c', ['#8a98aa', '#a7b4c4'])
  flush(scene)

  groupScenery = true
  // Neighbouring blocks and gardens frame the street, even on tall screens.
  box('#83a36a', 0, -0.68, -15, 96, 1.2, 40)
  for (let i = -8; i <= 8; i++) {
    for (let j = 0; j < 3; j++) {
      // The street's own buildings fill the front row out to x = ±34.
      if (j === 0 && Math.abs(i) <= 6) continue
      const x = i * 6 + (j % 2) * 2,
        z = -3 - 8 * j,
        h = 2.2 + random() * 3
      box(pick(['#eeb882', '#ffd49f', '#eb9278']), x, h / 2, z, 5, h, 4)
      roof(x, h, z, 5.58, 4.8, 1.15, i % 3 ? tile : ['#537977', '#79998c'])
      for (let a = -1; a <= 1; a++) windowPane(x + a * 1.52, h - 1.14, z + 2, 1, 1.26, tea)
      tree(x + 2.8, z + 2.5, 2.4 + random() * 2)
    }
    tree(i * 6, -6, 4 + random() * 2, i % 4 === 1)
    tree(i * 6 + 3, -7, 4 + random() * 2)
  }
  box('#d2a581', 0, -0.35, 1.72, 96, 0.63, 5.9)
  for (let i = -40; i <= 40; i++) {
    for (let j = 0; j < 5; j++)
      box(
        pick(['#e8c39c', '#f0cda8', '#edc49c', '#e5bf98']),
        i + (j % 2) * 0.5,
        -0.055,
        j * 0.68 - 0.41,
        0.986,
        0.11,
        0.668,
      )
    box('#ffdaac', i, -0.04, 2.84, 0.988, 0.14, 0.35)
    box('#ffdaac', i, -0.46, 4.62, 0.98, 1, 0.36)
  }
  // Canal and a low footbridge to the flower garden.
  box('#45a9a1', 0, -0.77, 6, 96, 0.15, 6)
  for (let i = 0; i < 500; i++)
    box(
      pick(['#82cec2', '#5ab9b2', '#a9dec6']),
      random() * 80 - 40,
      -0.683,
      4.8 + random() * 3.9,
      0.12 + random() * 0.76,
      0.01,
      0.045,
    )
  box('#91b469', 0, -0.62, 38.5, 96, 1.23, 60)
  for (let i = -40; i <= 40; i++) {
    box('#d6b68c', i, -0.41, 8.63, 0.98, 0.85, 0.43)
    if (i % 2 === 0) {
      if (i !== 4) flowers(i, 0.2, 8.99, 1.8)
      // Beyond the park, trees stand back past z 18.5, below the walking view of the pavement, and flowers
      // fill the bank: closer, their crowns would cover the pavement.
      if (Math.abs(i) > 9) {
        tree(i + Math.sign(i) * (1.8 + random()), 18.5 + random() * 3, 3 + random() * 2, i % 6 === 0)
        if (i % 4 === 0) flowers(i + 1, 0.2, 12.5 + random() * 2.5, 1.4)
      }
    }
  }
  box('#e9c89a', 0, 0, 10.57, 96, 0.03, 1.87)
  for (let i = 0; i < 21; i++) {
    const z = 4.54 + i * 0.21,
      y = Math.sin((i * Math.PI) / 20) * 0.48
    box(i % 2 ? '#b46941' : '#c57a4e', 4, y, z, 2.49, 0.16, 0.203)
    for (const dir of [-1, 1]) {
      if (i % 4 === 0) pole('#9a402b', 4 + dir * 1.13, y + 0.42, z, 0.18, 1.08, 0.18)
      box('#c64a32', 4 + dir * 1.13, y + 0.86, z, 0.15, 0.15, 0.27, -0.35 * Math.cos((i * Math.PI) / 20))
    }
  }
  for (const x of [-7, -2, 1, 8])
    for (let i = 0; i < 8; i++) {
      const xx = x + random(),
        z = 7.7 + random() * 0.8
      pole(pick(green), xx, -0.66, z, 0.41, 0.06, 0.41)
      if (i % 4 === 0) ball('#ff94ad', xx, -0.58, z, 0.22, 0.18, 0.22)
    }
  for (const x of [-4, 9]) {
    for (let i = 0; i < 4; i++) box('#b16948', x, 0.49, 9.44 + 0.15 * i, 2.3, 0.11, 0.14)
    for (const dir of [-1, 1]) box(tea, x + dir * 0.89, 0.49, 9.46, 0.11, 1, 0.13)
    box(wood, x, 0.91, 9.43, 2.31, 0.36, 0.1)
  }
  tree(-7.93, 9.37, 2.55, true)
  tree(9.08, 9.17, 2.58)
  // Keep tall trees beyond the fountains, outside the walking camera's sightline.
  tree(-10.65, 13.48, 2.3)
  tree(-5.1, 17.1, 1.4, true)
  tree(6.37, 17.2, 1.35)
  // The park extends towards the viewer on portrait screens.
  for (let i = 0; i < 78; i++) {
    const z = 11 + i * 0.62,
      x = 2.87 + Math.cos((z - 11) * 0.32) * 2
    pole('#e9c89a', x, 0.003, z, 2.68, 0.04, 1.77)
    if (i % 4 === 1) flowers(x - 1.4, 0.21, z, 0.89)
    if (i % 5 === 0 && z > 24) {
      const h = 3 + random() * 1.7
      tree(x - 4, z, h, i % 15 === 0)
      tree(x + 4.3, z, h * 0.84, i % 10 === 0)
      for (const side of [-10, 12]) tree(x + side + random() * 2, z + 3, h, i % 20 === 0)
    }
  }
  // Lawns beyond the park, below the far ends of the street, which tall screens show on their own.
  for (let x = -40; x <= 40; x += 3.4) {
    if (Math.abs(x) < 12) continue
    tree(x + random() * 1.6, 22 + random() * 7, 2.6 + random() * 1.8, random() < 0.3)
    if (random() < 0.5) flowers(x + 1.7, 0.21, 24 + random() * 6, 1.2)
  }
  for (let i = 0; i < 100; i++) {
    const x = random() * 24 - 12,
      z = 11.7 + random() * 23
    pole(pick(['#a8c869', '#779e58']), x, 0.003, z, random() + 0.2, 0.018, 0.34)
  }
  for (const x of [-4.1, 6.9]) {
    pole('#e7cda5', x, 0.02, 14.51, 5.12, 0.1, 4.86)
    pole('#f9deb2', x, 0.23, 14.51, 4.21, 0.46, 4.03)
    pole('#61bbbb', x, 0.47, 14.51, 3.84, 0.03, 3.7)
    pole('#d29566', x, 0.94, 14.51, 0.35, 1.02, 0.35)
    part(pot, cream, x, 1.32, 14.51, 1.6, 0.36, 1.58)
    ball('#a7e2db', x, 1.57, 14.51, 1.27, 0.35, 1.26)
    ball('#fce2a1', x, 1.86, 14.51, 0.56, 0.56, 0.56)
    for (let j = 0; j < 12; j++) flowers(x + 2.56 * Math.cos(j * 0.53), 0.23, 14.51 + 2.54 * Math.sin(j * 0.53), 0.84)
  }
  // One tree in each gap between storefronts.
  for (const x of streetTrees) {
    tree(x, 0.45, 2.87, x === 3.18 || x === -9 || x === 21)
    flowers(x, 0.2, 1, 1.18)
  }
  for (let i = 0; i < 200; i++) {
    const x = (i % 2 ? 3.2 : -9.9) + (random() - 0.5) * 4
    ball(pick(pink), x, 0.027, 0.6 + random() * 2.87, 0.078, 0.02, 0.13)
  }

  // Terrace, hanging silk lanterns, street lights and a moored bicycle.
  for (const x of [-7.53, -5]) {
    pole(wood, x, 0.46, 1.55, 0.1, 0.92, 0.1)
    pole('#b5663c', x, 0.92, 1.55, 1.08, 0.12, 1.08)
    pole(cream, x + 0.18, 1.08, 1.62, 0.18, 0.23, 0.18)
    for (const dir of [-1, 1]) {
      const xx = x + dir * 0.74
      pole(tea, xx, 0.51, 1.64, 0.54, 0.15, 0.54)
      pole(wood, xx, 0.25, 1.64, 0.16, 0.5, 0.16)
      box(tea, xx + dir * 0.22, 0.76, 1.64, 0.1, 0.5, 0.44)
    }
  }
  pole(wood, -7.54, 1.29, 1.55, 0.069, 2.6, 0.069)
  part(cone, '#ed7049', -7.54, 2.21, 1.55, 2.38, 0.64, 2.38)
  part(cone, cream, -7.54, 2.11, 1.55, 1.98, 0.25, 1.98)
  flush(scene)
  groupScenery = false
  // Hang lanterns over the water, leaving a gap across the bridge.
  const glow = new T.Group()
  const halo = document.createElement('canvas')
  halo.width = halo.height = 64
  const ctx = halo.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#ffdc78bb')
  gradient.addColorStop(0.4, '#ff9f413f')
  gradient.addColorStop(1, '#ff9f4100')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const lightHaze = new T.SpriteMaterial({
    map: new T.CanvasTexture(halo),
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  scene.add(glow)
  const posts = [-33, -27, -21, -15, -9, -3, 3, 5, 11, 17, 23, 29, 35]
  const bank = 8.53
  for (const x of posts) {
    pole(tea, x, 1, bank, 0.12, 2, 0.12)
    pole(tea, x, 0.25, bank, 0.26, 0.5, 0.26)
    ball('light', x, 2.12, bank, 0.42, 0.53, 0.42)
    part(cone, tea, x, 2.42, bank, 0.62, 0.26, 0.62)
    if (x === 3 || x === posts.at(-1)) continue
    for (let j = 0; j < 24; j++) {
      const xx = x + (j + 0.5) / 4,
        y = 1.92 - 0.44 * Math.sin(((j + 0.5) * Math.PI) / 24)
      box(wood, xx, y, bank, 0.28, 0.034, 0.034, 0, -0.34 * Math.cos(((j + 0.5) * Math.PI) / 24))
      if (j % 4 === 2) {
        const c = pick(['silk', 'amber', 'silk', 'light'])
        const flare = new T.Sprite(lightHaze)
        flare.position.set(xx, y - 0.09, bank + 0.24)
        flare.scale.setScalar(1.55)
        glow.add(flare)
        ball(c, xx, y - 0.27, bank, 0.37, 0.5, 0.37)
        pole(wood, xx, y - 0.04, bank, 0.17, 0.08, 0.17)
        pole(gold, xx, y - 0.58, bank, 0.07, 0.23, 0.07)
      }
    }
  }
  const wheel = new T.TorusGeometry(0.34, 0.044, 6, 20)
  for (const x of [5.46, 6.69]) {
    part(wheel, '#443732', x, 0.39, 1.71, 1, 1, 1)
    box(tea, x - 0.1, 0.65, 1.71, 0.085, 0.81, 0.073, 0, 0.31)
  }
  box(tea, 5.95, 0.62, 1.71, 1.22, 0.082, 0.081, 0, 0.38)
  box(tea, 5.95, 0.88, 1.71, 1.18, 0.076, 0.081)
  box(wood, 5.23, 1.07, 1.71, 0.38, 0.13, 0.18)
  part(pot, '#ca8651', 6.79, 0.98, 1.71, 0.57, 0.38, 0.51)
  flowers(6.79, 1.21, 1.71, 0.42)
  flush(scene)
  const reflections = new T.Group()
  for (let i = -26; i <= 26; i++) {
    const x = i * 1.5
    if (x === 3 || x === 4.5) continue
    for (let j = 0; j < 7; j++) {
      const c = i % 4 === 2 ? '#f3bc65' : '#fa7553'
      box(c, x + random() * 0.32, -0.669, 4.92 + j * 0.24, random() * 0.48 + 0.08, 0.011, 0.09)
    }
  }
  flush(reflections)
  scene.add(reflections)
  const boat = new T.Group()
  ball('#814935', 0, 0, 0, 3.1, 0.51, 1.07)
  ball('#d98850', 0, 0.11, 0, 3.22, 0.32, 1.09)
  for (const dir of [-1, 1]) box(wood, dir * 0.74, 0.28, 0, 0.28, 0.1, 0.82)
  for (let i = 0; i < 4; i++) flowers((i - 1.5) * 0.48, 0.34, random() * 0.3 - 0.15, 0.54)
  flush(boat)
  scene.add(boat)

  /** 0 is day, 1 is night; between, lanterns, windows and signs warm up together. */
  function lighting(dusk: number) {
    // The lantern glow and its reflections in the river come on halfway through the fade.
    reflections.visible = glow.visible = dusk >= 0.5
    const mix = (day: string, dark: string, target: T.Color) => target.lerpColors(new T.Color(day), new T.Color(dark), dusk)
    mix('#000000', '#ff6321', silk.emissive)
    mix('#000000', '#ffaa21', amber.emissive)
    mix('#557979', '#ffc779', glass.color)
    mix('#1b302e', '#ff9842', glass.emissive)
    signs.forEach((m) => mix('#ffffff', '#ffdba5', m.color))
  }
  return {
    boat,
    lighting,
    previewSpa(open: boolean) {
      empty.visible = !open
      spa.visible = open
    },
  }
}
