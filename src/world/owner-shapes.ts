import * as T from 'three'

/** Smooth building blocks for the owner: spun outlines, tapered tubes and limbs that bend at a joint. */

export type Knot = [number, number]
const white = new T.Color(0xffffff)

// Materials and shapes are shared between rebuilds, so changing an outfit does not grow memory.
const materials = new Map<string, T.Material>()
function material(key: string, create: () => T.Material) {
  let found = materials.get(key)
  if (!found) materials.set(key, found = create())
  return found
}
const shapes = new Map<string, T.BufferGeometry>()
export function shape<G extends T.BufferGeometry>(key: string, create: () => G): G {
  let found = shapes.get(key)
  if (!found) shapes.set(key, found = create())
  return found as G
}

export const fabric = (color: number, map?: T.Texture, key = '') => material(`fabric:${color}:${key}`, () => {
  const finish = new T.MeshPhysicalMaterial({
    color: map ? 0xffffff : color, roughness: .88, sheen: .6, sheenRoughness: .5,
    sheenColor: new T.Color(color).lerp(white, .18), side: T.DoubleSide
  })
  if (map) finish.map = map
  return finish
})
export const skinFinish = (color: number) => material(`skin:${color}`, () => new T.MeshPhysicalMaterial({
  color, roughness: .62, sheen: .3, sheenRoughness: .5, sheenColor: new T.Color(0xf0b09a)
}))
export const hairFinish = (color: number) => material(`hair:${color}`, () => new T.MeshPhysicalMaterial({
  color, roughness: .86, sheen: .16, sheenRoughness: .8, sheenColor: new T.Color(color).lerp(white, .1),
  side: T.DoubleSide
}))
export const leather = (color: number) => material(`leather:${color}`, () => new T.MeshPhysicalMaterial({
  color, roughness: .48, clearcoat: .45, clearcoatRoughness: .35
}))
export const metal = (color: number) => material(`metal:${color}`, () =>
  new T.MeshPhysicalMaterial({ color, metalness: .48, roughness: .68 }))
export const gloss = (color: number) => material(`gloss:${color}`, () =>
  new T.MeshPhysicalMaterial({ color, roughness: .2, clearcoat: 1 }))
export const plain = (color: number) => material(`plain:${color}`, () =>
  new T.MeshBasicMaterial({ color }))

export function add(parent: T.Object3D, geometry: T.BufferGeometry, finish: T.Material, x = 0, y = 0, z = 0) {
  const part = new T.Mesh(geometry, finish)
  part.position.set(x, y, z)
  part.castShadow = part.receiveShadow = true
  parent.add(part)
  return part
}

export const fineBall = () => shape('ball:fine', () => new T.SphereGeometry(1, 144, 96))
export function blob(parent: T.Object3D, finish: T.Material, x: number, y: number, z: number,
  w: number, h: number, d: number) {
  const part = add(parent, shape('ball', () => new T.SphereGeometry(1, 48, 32)), finish, x, y, z)
  part.scale.set(w, h, d)
  return part
}

function outline(knots: Knot[], steps: number) {
  // A spun outline faces outwards only when it runs upwards, so outlines drawn top-down are reversed.
  const upwards = knots[0][1] <= knots.at(-1)![1] ? knots : [...knots].reverse()
  return new T.SplineCurve(upwards.map(([r, y]) => new T.Vector2(r, y))).getSpacedPoints(steps)
    .map(p => new T.Vector2(Math.max(0, p.x), p.y))
}

/** A smooth outline through the knots, spun around the vertical axis. The seam faces backwards. */
export function lathe(knots: Knot[], segments = 56, steps = 44) {
  return shape(`lathe:${segments}:${steps}:${knots.join(';')}`, () => {
    const geometry = new T.LatheGeometry(outline(knots, steps), segments)
    geometry.rotateY(Math.PI)
    return geometry
  })
}

/** Part of a spun outline, centred on the front, for aprons, panels and collars. */
export function panel(knots: Knot[], width: number, segments = 40, steps = 32) {
  return shape(`panel:${width}:${segments}:${steps}:${knots.join(';')}`, () =>
    new T.LatheGeometry(outline(knots, steps), segments, -width / 2, width))
}

/** A tube that thins from root to tip, with rounded ends, for hair, straps, brows and the smile. */
export function lock(parent: T.Object3D, points: T.Vector3[], root: number, tip: number, finish: T.Material) {
  const key = `lock:${root}:${tip}:${points.map(p => p.toArray().map(n => n.toFixed(4)).join(',')).join(';')}`
  const geometry = shape(key, () => {
    const curve = new T.CatmullRomCurve3(points, false, 'centripetal')
    const rows = 48, sides = 14
    const tube = new T.TubeGeometry(curve, rows, 1, sides, false)
    const position = tube.getAttribute('position')
    const vertex = new T.Vector3()
    for (let i = 0; i <= rows; i++) {
      const t = i / rows
      const centre = curve.getPointAt(t)
      const ends = Math.sqrt(Math.min(1, (1 - t) * 14 + .08)) * Math.sqrt(Math.min(1, t * 10 + .12))
      const radius = T.MathUtils.lerp(root, tip, t ** 1.4) * ends
      for (let j = 0; j <= sides; j++) {
        const index = i * (sides + 1) + j
        vertex.fromBufferAttribute(position, index).sub(centre).multiplyScalar(radius).add(centre)
        position.setXYZ(index, vertex.x, vertex.y, vertex.z)
      }
    }
    return tube
  })
  return add(parent, geometry, finish)
}

/**
 * One continuous surface over two bones, such as thigh and shin or upper arm and forearm. Vertices
 * above `joint` follow the upper bone and those below follow the lower bone, blended over `blend`,
 * so the knee or elbow bends without a seam. Build the bones in their rest pose first.
 */
export function limb(upper: T.Bone, lower: T.Bone, knots: Knot[], joint: number, blend: number,
  finish: T.Material, flatten = 1) {
  const geometry = shape(`limb:${joint}:${blend}:${flatten}:${knots.join(';')}`, () => {
    const spun = new T.LatheGeometry(outline(knots, 60), 40)
    spun.rotateY(Math.PI)
    spun.scale(1, 1, flatten)
    const position = spun.getAttribute('position')
    const indices: number[] = [], weights: number[] = []
    for (let i = 0; i < position.count; i++) {
      const below = 1 - T.MathUtils.smoothstep(position.getY(i), joint - blend, joint + blend)
      indices.push(0, 1, 0, 0)
      weights.push(1 - below, below, 0, 0)
    }
    spun.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
    spun.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
    return spun
  })
  const parent = upper.parent!
  const mesh = new T.SkinnedMesh(geometry, finish)
  mesh.position.copy(upper.position)
  mesh.quaternion.copy(upper.quaternion)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  parent.add(mesh)
  parent.updateWorldMatrix(true, true)
  const skeleton = new T.Skeleton([upper, lower])
  mesh.bind(skeleton, mesh.matrixWorld)
  return skeleton
}

function canvasTexture(key: string, width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const texture = textures.get(key)
  if (texture) return texture
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const made = new T.CanvasTexture(canvas)
  made.colorSpace = T.SRGBColorSpace
  made.anisotropy = 4
  textures.set(key, made)
  return made
}
const textures = new Map<string, T.CanvasTexture>()
export const hex = (color: number) => '#' + color.toString(16).padStart(6, '0')

/**
 * Cloth pattern for a spun surface. `u` runs around the body with the front at 0.5, and `v` runs
 * up the outline from its first knot.
 */
export function pattern(key: string, draw: (c: CanvasRenderingContext2D, size: number) => void) {
  return canvasTexture(`pattern:${key}`, 256, 256, c => draw(c, 256))
}

// Fade to the same colour at zero alpha: fading to transparent black darkens the edge texels and leaves a ring.
export function softSpot(rgb: string, alpha: number) {
  return canvasTexture(`spot:${rgb}:${alpha}`, 64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, `rgba(${rgb},${alpha})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
}
