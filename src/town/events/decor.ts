import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Decor = {
  ball(x:number,y:number,z:number,r:number,color:string,ry?:number,rz?:number,rotationZ?:number): void
  box(x:number,y:number,z:number,w:number,h:number,depth:number,color:string,rotationZ?:number,rotationY?:number,rotationX?:number): void
  disk(x:number,y:number,z:number,topRadius:number,height:number,color:string,bottomRadius?:number): void
  shape(points:number[][],color:string,x:number,y:number,z:number,scale?:number,rotationZ?:number): void
  line(points:number[][],color:string,radius:number): void
  bulb(x:number,y:number,z:number,r?:number): void
  canopy(x: number, y: number, z: number, r: number, colors: string[]): void
  random(): number
}

/** Batch each row separately so its trim fades and culls with its buildings. Only the active look owns GPU buffers. */
export function buildDecor(draw: (d: Decor) => void) {
  const group = new T.Group()
  const paint = new T.MeshStandardMaterial({ roughness: .85 })
  const glow = new T.MeshBasicMaterial()
  const pieces = new Map<T.BufferGeometry, { transform: T.Matrix4; color: T.Color }[]>()
  const details: T.BufferGeometry[] = []
  const frame = new T.Object3D()
  const ball = new T.SphereGeometry(1, 8, 6), lamp = new T.SphereGeometry(1, 7, 5)
  const box = new T.BoxGeometry(), disk = new T.CylinderGeometry(1, 1, 1, 16)
  function stamp(g:T.BufferGeometry, c:string, x:number,y:number,z:number, w:number,h:number,d:number, rz=0,ry=0,rx=0) {
    frame.position.set(x,y,z)
    frame.scale.set(w,h,d)
    frame.rotation.set(rx,ry,rz)
    frame.updateMatrix()
    if (!pieces.has(g)) pieces.set(g, [])
    pieces.get(g)!.push({ transform: frame.matrix.clone(), color: new T.Color(c) })
  }
  // Fold ribbons, irregular silhouettes and tapered shapes into one draw call.
  function detail(geometry: T.BufferGeometry, hex: string) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    const c = new T.Color(hex)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b)
    g.setAttribute('color', colors)
    details.push(g)
  }
  let seed = 41
  draw({
    random: () => (seed = seed * 16807 % 2147483647) / 2147483647,
    ball(x,y,z,r,c,h=r,depth=r,rz=0) { stamp(ball,c,x,y,z,r,h,depth,rz) },
    bulb(x,y,z,r=.05) { stamp(lamp,'#fff3a6',x,y,z,r,r*1.1,r) },
    box(x,y,z,w,h,depth,c,rz,ry,rx) { stamp(box,c,x,y,z,w,h,depth,rz,ry,rx) },
    disk(x,y,z,r,h,c,b=r) {
      if (r === b) stamp(disk,c,x,y,z,r,h,r)
      else detail(new T.CylinderGeometry(r,b,h,14).translate(x,y,z), c)
    },
    canopy(x,y,z,r,colors) {
      for (let i=0; i<10; i++) {
        const g = new T.SphereGeometry(r,5,6,i*Math.PI/5,Math.PI/5,0,1.46)
        detail(g.scale(1,.63,1).rotateZ(.16).translate(x,y,z),colors[i%2])
      }
    },
    shape(points,c,x,y,z,s=1,rz=0) {
      const outline = new T.Shape(points.map(([u,v]) => new T.Vector2(u,v)))
      const g = new T.ExtrudeGeometry(outline,{depth:.028,bevelEnabled:false})
      detail(g.scale(s,s,s).rotateZ(rz).translate(x,y,z),c)
    },
    line(points,c,r) {
      const path = new T.CatmullRomCurve3(points.map(([u,v,w]) => new T.Vector3(u,v,w)))
      detail(new T.TubeGeometry(path, Math.max(2,points.length*2),r,5),c)
    },
  })
  for (const [shape, items] of pieces) {
    const mesh = new T.InstancedMesh(shape, shape === lamp ? glow : paint, items.length)
    items.forEach(({ transform, color }, i) => {
      mesh.setMatrixAt(i, transform)
      mesh.setColorAt(i, color)
    })
    mesh.receiveShadow = shape !== lamp
    group.add(mesh)
  }
  if (details.length) {
    const trim = new T.Mesh(mergeGeometries(details), new T.MeshStandardMaterial({ vertexColors:true, side:T.DoubleSide }))
    trim.receiveShadow = true
    group.add(trim)
  }
  return group
}

export function disposeDecor(group: T.Group) {
  group.removeFromParent()
  const materials = new Set<T.Material>()
  group.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    if (obj instanceof T.InstancedMesh) obj.dispose()
    obj.geometry.dispose()
    materials.add(obj.material)
  })
  for (const m of materials) {
    if (m instanceof T.MeshBasicMaterial) m.map?.dispose()
    m.dispose()
  }
}
