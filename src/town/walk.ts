import * as T from 'three'
import { move, route, floorHeight, type Point } from './paths.ts'
import { createWalkers } from './walkers.ts'
import { stops, type Place } from './layout.ts'
import type { Look } from '../content/wardrobe.ts'
const movement = {
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

export function createWalk(scene: T.Scene, onNear: (place: Place | null) => void, look?: Look) {
  const actors = createWalkers(scene, look)
  const keys = new Set<keyof typeof movement>()
  const destination = new T.Mesh(
    new T.RingGeometry(0.18, 0.25, 32),
    new T.MeshBasicMaterial({ color: 0xffe48a, side: T.DoubleSide }),
  )
  destination.rotation.x = -Math.PI / 2
  destination.visible = false
  scene.add(destination)

  let position: Point = { x: 0, z: 2.5 },
    path: Point[] = [],
    yaw = 0,
    nearby: Place | null = null,
    // Hungry, thirsty or tired, the owner walks slower (walkFactor: 0.8 per low need).
    pace = 1,
    // Metres walked since the page last asked (takeWalked).
    walked = 0

  const tapped = new Set<keyof typeof movement>()
  function stop() {
    tapped.clear()
    keys.clear()
    path = []
    destination.visible = false
  }
  function locate() {
    const next =
      (Object.keys(stops) as Place[]).find((key) => {
        const target = stops[key]
        return Math.hypot(target.x - position.x, target.z - position.z) < 1.56
      }) ?? null
    if (nearby !== next) {
      nearby = next
      onNear(next)
    }
  }
  function arrive(place?: Place) {
    stop()
    if (place) position = { ...stops[place] }
    yaw = 0
    actors.update(position, yaw, false, 0, true)
    locate()
  }
  arrive()

  function walkTo(point: Point) {
    stop()
    path = route(position, point)
    const end = path.at(-1)
    if (end) {
      destination.visible = true
      destination.position.set(end.x, floorHeight(end) + 0.035, end.z)
    }
  }

  function step(dt: number) {
    const before = position
    const speed = 3.65 * dt * pace
    if (keys.size || tapped.size) {
      let dx = 0,
        dz = 0
      for (const key of new Set([...keys, ...tapped])) {
        dx += movement[key][0]
        dz += movement[key][1]
      }
      tapped.clear()
      const scale = speed / (Math.hypot(dx, dz) || 1)
      position = move(position, dx * scale, dz * scale)
    } else if (path.length) {
      const target = path[0]
      const dx = target.x - position.x,
        dz = target.z - position.z,
        distance = Math.hypot(dx, dz)
      if (distance <= speed) {
        position = target
        path.shift()
        destination.visible = path.length > 0
      } else {
        position = { x: position.x + (dx * speed) / distance, z: position.z + (dz * speed) / distance }
      }
    }
    const dx = position.x - before.x,
      dz = position.z - before.z
    const moving = Math.hypot(dx, dz) > 0.0001
    if (moving) {
      // Real steps only (a blocked step moves nothing): the page charges them to Stamina (takeWalked).
      walked += Math.hypot(dx, dz)
      const delta = Math.atan2(dx, dz) - yaw
      yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 19)
      locate()
    }
    actors.update(position, yaw, moving, dt, false)
  }
  return {
    step,
    stop,
    dress: actors.dress,
    setPets: actors.setPets,
    /** Phase 4: walk speed and frown from the owner's hunger, thirst and Stamina. */
    needs(walk: number, unhappy: boolean) {
      pace = walk
      actors.mood(unhappy)
    },
    /** Metres the owner walked since the last call, then zero. */
    takeWalked() {
      const metres = walked
      walked = 0
      return metres
    },
    arrive,
    walkTo,
    approach(place: Place) {
      walkTo(stops[place])
    },
    get near() {
      return nearby
    },
    get position() {
      return position
    },
    key(code: string, down: boolean) {
      if (!Object.hasOwn(movement, code)) return false
      const key = code as keyof typeof movement
      if (down) {
        path = []
        destination.visible = false
        keys.add(key)
        tapped.add(key)
      } else keys.delete(key)
      return true
    },
  }
}
