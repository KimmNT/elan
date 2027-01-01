import * as T from 'three'
import type { Person } from '../world/people.ts'
import type { Point } from './paths.ts'
import { careTools } from '../world/care-tools.ts'
import { distance, point, type shopLayout } from './shop-layout.ts'

export function shopActorRig(scene: T.Scene, layout: () => ReturnType<typeof shopLayout>) {
  const shadow = new T.CircleGeometry(.36, 28)
  const shade = new T.MeshBasicMaterial({ color: 0x39241b, transparent: true, opacity: .21, depthWrite: false })
  const ring = new T.RingGeometry(.32,.37,48)
  const amber = new T.MeshBasicMaterial({ color: 0xf2bc58, transparent: true, opacity: .9, depthWrite: false })
  const arrowShape = new T.ConeGeometry(.16,.26,4)
  const arrowGold = new T.MeshBasicMaterial({ color: 0xffcb49, depthTest: false, depthWrite: false })
  let elapsed = 0
  function actor(model: Person, start: Point, player = false) {
    const mark = player ? new T.Mesh(ring, amber) : new T.Mesh(shadow, shade)
    mark.rotation.x = -Math.PI / 2
    scene.add(mark)
    const root = model.root
    if (!player) root.traverse(object => {
      if (object instanceof T.Mesh) object.castShadow = true
    })
    const marker = player ? new T.Mesh(arrowShape,arrowGold) : undefined
    if (marker) {
      marker.rotation.z = Math.PI
      marker.position.y = 1.94
      marker.renderOrder = 10
      root.add(marker)
    }
    root.position.set(start.x,0,start.z)
    const pos = point(start.x, start.z)
    let path: Point[] = []
    let target = start
    let lastLayout = layout()
    let yaw = 0
    let bed = 0
    let tools: ReturnType<typeof careTools> | undefined
    let choreTime=0
    function go(to: Point, face = 0) {
      yaw = face
      const room = layout()
      if (to.x === target.x && to.z === target.z && room === lastLayout) return path.at(-1)
      target = to
      lastLayout = room
      path = room.route(pos, to)
      return path.at(-1)
    }
    function stop() {
      path = []
      target = { ...pos }
      yaw = root.rotation.y
    }
    function clearChore() {
      tools?.hide()
      choreTime=0
    }
    function chore(kind:'sweep'|'water',target:Point,dt:number) {
      tools??=careTools(scene)
      choreTime+=dt
      const swing=Math.sin(choreTime*Math.PI*3)
      yaw=Math.atan2(target.x-pos.x,target.z-pos.z)
      const offset=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))
      root.rotation.y+=offset*(1-Math.exp(-14*dt))
      model.pose(0,false,false,swing)
      tools.show(root,target,kind==='water',swing)
    }
    function step(dt: number, speed: number, serving = false, lying = false, direction?: Point, sweep?: number) {
      const before = { ...pos }
      let stride = speed * dt
      if (direction) {
        const { x, z } = direction
        const scale = stride / Math.hypot(x,z)
        if (layout().free(point(pos.x+x*scale,pos.z))) pos.x += x*scale
        if (layout().free(point(pos.x,pos.z+z*scale))) pos.z += z*scale
        yaw = Math.atan2(x,z)
      }
      const onBed = lying && !!layout().details.bed && !path.length
      bed = T.MathUtils.clamp(bed + (onBed ? 1 : -1) * dt * 4, 0, 1)
      while (!direction && bed === 0 && stride > 0 && path.length) {
        const next = path[0]
        const gap = distance(pos,next)
        if (gap <= stride) {
          pos.x = next.x
          pos.z = next.z
          stride -= gap
          path.shift()
        } else {
          pos.x += (next.x-pos.x)*stride/gap
          pos.z += (next.z-pos.z)*stride/gap
          stride = 0
        }
      }
      const moved = distance(before,pos)
      const walking = moved > .001
      const facing = walking ? Math.atan2(pos.x-before.x,pos.z-before.z) : yaw
      mark.visible = bed < .5
      mark.position.set(pos.x,.052,pos.z)
      const lift = bed * bed * (3 - 2 * bed)
      const [bedX, bedY, bedZ] = layout().details.bed ?? [0, 0, 0]
      root.position.set(T.MathUtils.lerp(pos.x,bedX,lift),bedY*lift,T.MathUtils.lerp(pos.z,bedZ,lift))
      const yawOffset = Math.atan2(Math.sin(facing - root.rotation.y), Math.cos(facing - root.rotation.y))
      // Turn along the shortest arc as people reach a counter or face one another.
      root.rotation.set(0,bed === 1 ? 0 : (root.rotation.y + yawOffset * (1 - Math.exp(-14 * dt)))*(1-lift),-Math.PI/2*lift)
      if (marker) marker.position.y = 1.94 + Math.sin(elapsed * 4) * .037
      model.pose(dt, walking, false, sweep, serving && !path.length && !walking && !bed)
      return moved
    }
    return { model, pos, go, stop, step, chore, clearChore, get arrived() { return path.length === 0 }, get settled() { return bed === 1 },
      get remainingWalk() {
        let previous = pos, length = 0
        for (const next of path) { length += distance(previous,next); previous = next }
        return length
      },
      dispose() { tools?.dispose(); mark.removeFromParent(); model.dispose() } }
  }
  return { actor, tick(dt: number) { elapsed += dt }, dispose() {
    for (const asset of [shadow,shade,ring,amber,arrowShape,arrowGold]) asset.dispose()
  } }
}

export type ShopPerson = ReturnType<ReturnType<typeof shopActorRig>['actor']>
