import * as T from 'three'
import { defaultLook, type Look } from '../content/wardrobe.ts'
import { Person } from '../world/people.ts'
import type { Pet } from '../content/home.ts'
import { createFollowers } from '../world/follow.ts'
import { walkingPet } from '../world/pets.ts'
import { floorHeight, move, route, standing, walkable } from './paths.ts'
import { rows, type RowId } from './layout.ts'

type Point = { x: number; z: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

function animated(root: T.Object3D) {
  // The town's sun map is static; moving figures use their own contact shadows.
  root.traverse(node => { node.castShadow = false })
}

/** A soft round shadow for a figure's feet; the static sun map leaves moving figures out. Shared with store rooms. */
export function contactTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const fade = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
  fade.addColorStop(0, 'rgba(77,48,33,.32)')
  fade.addColorStop(.48, 'rgba(77,48,33,.21)')
  fade.addColorStop(1, 'rgba(77,48,33,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function groundPosition(mesh: T.Mesh, point: Point, lift: number) {
  mesh.position.set(point.x, floorHeight(point) + lift, point.z)
  // Follow the curved footbridge surface as well as the flat paving.
  const rise = floorHeight({ x: point.x, z: point.z + .10 }) - floorHeight({ x: point.x, z: point.z - .10 })
  mesh.rotation.set(-Math.PI / 2 + Math.atan2(-rise, .20), 0, 0)
}

export function createWalkers(scene: T.Scene, look: Look = defaultLook('female'), pets: Pet[] = ['cat']) {
  let owner = new Person(scene, 2, 'player', look),
    sad = false
  // Lily no longer stands outside the café: since Phase 4 she sits at her table inside it (src/town/interior.ts).
  // Neighbours who stroll back and forth along their own stretch of pavement, and pause for the owner.
  // Lanes that share a stretch keep at least 0.45 apart, so neighbours pass rather than walk through each other.
  // Three on the main street, two on the lane and two on the front row's pavement (z is in front of each row).
  const strollers = [
    { person: 4, from: -7.8, to: 7.8, z: 3.85, row: 'middle', phase: -1.4 },
    { person: 8, from: -15, to: 4, z: 3.35, row: 'middle', phase: 2.1, man: true },
    { person: 6, from: 2, to: 15, z: 2.85, row: 'middle', phase: 3.3 },
    { person: 2, from: -15, to: -2, z: 2.85, row: 'back', phase: 0.3, man: true },
    { person: 3, from: 0, to: 15, z: 3.4, row: 'back', phase: 1 },
    { person: 7, from: 12, to: 24, z: 3.85, row: 'front', phase: 4 },
    { person: 5, from: -24, to: -12, z: 3.85, row: 'front', phase: 5.2, man: true },
  ].map(({ row, ...lane }) => ({
    ...lane,
    z: rows[row as RowId].z + lane.z,
    body: new Person(scene, lane.person, 'guest', undefined, undefined, lane.man),
    pace: 2.5 / (lane.to - lane.from),
  }))
  // Neighbours who stand still outside the shops.
  const standers = standing.map(spot => ({ ...spot, body: new Person(scene, spot.person, 'guest', undefined, undefined, spot.man) }))
  for (const person of [owner, ...strollers.map(s => s.body), ...standers.map(s => s.body)]) animated(person.root)
  const texture = contactTexture()
  function contact(width: number, depth: number) {
    const shadow = new T.Mesh(new T.PlaneGeometry(width, depth), new T.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false,
    }))
    scene.add(shadow)
    return shadow
  }
  const ownerShadow = contact(.96, .86)
  const strollShadows = strollers.map(() => contact(.90, .82))
  for (const spot of standers) {
    spot.body.root.position.set(spot.x, floorHeight(spot), spot.z)
    spot.body.root.rotation.y = spot.yaw
    groundPosition(contact(.90, .82), spot, .015)
  }
  const marker = new T.Mesh(new T.RingGeometry(.32, .355, 48), new T.MeshBasicMaterial({
    color: 0xf2bc58, transparent: true, opacity: .9, depthWrite: false, side: T.DoubleSide,
  }))
  scene.add(marker)
  // A small, stationary arrow keeps the owner distinct from passing guests at map scale.
  const pointer = new T.Mesh(new T.ConeGeometry(.205, .32, 4), new T.MeshBasicMaterial({
    color: 0xffcb49, depthTest: false, transparent: true, depthWrite: false,
  }))
  pointer.rotation.z = Math.PI
  pointer.position.y = 2.03
  pointer.renderOrder = 10
  owner.root.add(pointer)

  function clearSegment(a: Point, b: Point) {
    const steps = Math.max(1, Math.ceil(distance(a, b) / .07))
    for (let i = 0; i <= steps; i++) {
      if (!walkable({ x: T.MathUtils.lerp(a.x, b.x, i / steps), z: T.MathUtils.lerp(a.z, b.z, i / steps) })) return false
    }
    return true
  }
  const ground = { clear: clearSegment, route }
  // The owner's pets, in the order they joined (Ginger first), each with its own contact shadow.
  let petModels: { id: Pet; model: ReturnType<typeof walkingPet>; shadow: T.Mesh }[] = []
  let pack = createFollowers(0)
  let sideSteps: number[] = []
  let unplaced = true
  function setPets(next: Pet[]) {
    for (const { model, shadow } of petModels) {
      model.dispose()
      shadow.removeFromParent()
      shadow.geometry.dispose()
      ;(shadow.material as T.Material).dispose()
    }
    petModels = next.map(id => ({ id, model: walkingPet(scene, id), shadow: contact(.58, .68) }))
    pack = createFollowers(next.length)
    sideSteps = next.map(() => 0)
    unplaced = true
  }
  setPets(pets)

  // A lane that crosses blocked ground is left out rather than walking through a prop.
  strollers.forEach((lane, i) => {
    const clear = clearSegment({ x: lane.from, z: lane.z }, { x: lane.to, z: lane.z })
    lane.body.root.visible = strollShadows[i].visible = clear
  })

  return {
    /** Rebuild the owner in a new look (clothes or hair changed in a store), keeping the arrow over their head. */
    dress(next: Look) {
      const old = owner
      owner = new Person(scene, 2, 'player', next)
      owner.mood(sad)
      animated(owner.root)
      owner.root.add(pointer)
      owner.root.position.copy(old.root.position)
      owner.root.rotation.copy(old.root.rotation)
      old.dispose()
    },
    /** The pets that follow the owner (a pet bought while out joins the line at once). */
    setPets(next: Pet[]) {
      if (next.join() !== petModels.map(m => m.id).join()) setPets(next)
    },
    /** Hungry or thirsty: the owner frowns, also after a change of look. */
    mood(unhappy: boolean) {
      sad = unhappy
      owner.mood(unhappy)
    },
    update(p: Point, yaw: number, walking: boolean, dt: number, teleport: boolean) {
      owner.root.position.set(p.x, floorHeight(p), p.z)
      owner.root.rotation.y = yaw
      owner.pose(dt, walking, false)
      groundPosition(ownerShadow, p, .015)
      groundPosition(marker, p, .025)

      // The pets follow the owner's actual route in order (follow.ts): cutting straight towards the owner would send
      // them across the canal at turns. A single frame of axis-sliding can round an obstacle; the owner's own path
      // planner fills that rare gap.
      if (teleport || unplaced) pack.reset(p, yaw, ground)
      unplaced = false
      pack.update(p, yaw, dt, ground)
      pack.pets.forEach((pet, i) => {
        const { model, shadow } = petModels[i]
        // On a straight approach to the camera the owner hides a pet just behind them: leave it a little space at
        // their side, respecting the same rails and obstacles.
        const behind = p.z > pet.point.z && Math.abs(p.x - pet.point.x) < .42
        const offset = behind ? (pet.point.x > 4.2 ? -.55 : .55) : 0
        sideSteps[i] = T.MathUtils.damp(sideSteps[i], offset, 8, dt)
        const visiblePoint = move(pet.point, sideSteps[i], 0)
        model.root.position.set(visiblePoint.x, floorHeight(visiblePoint), visiblePoint.z)
        model.root.rotation.y = pet.yaw
        groundPosition(shadow, visiblePoint, .012)
        model.pose(dt, pet.moving)
      })

      for (const spot of standers) spot.body.pose(dt, false, false)
      for (const [i, lane] of strollers.entries()) {
        if (!lane.body.root.visible) continue
        const along = (phase: number) => ({ x: T.MathUtils.lerp(lane.from, lane.to, (Math.sin(phase) + 1) / 2), z: lane.z })
        const next = along(lane.phase + dt * lane.pace)
        // Wait rather than walk into the owner; carry on once the owner steps aside.
        const here = { x: lane.body.root.position.x, z: lane.body.root.position.z }
        const stepping = distance(next, p) > .65 || distance(next, p) > distance(here, p)
        if (stepping) lane.phase += dt * lane.pace
        const point = along(lane.phase)
        lane.body.root.position.set(point.x, floorHeight(point), point.z)
        lane.body.root.rotation.y = Math.cos(lane.phase) > 0 ? Math.PI / 2 : -Math.PI / 2
        lane.body.pose(dt, stepping && Math.abs(Math.cos(lane.phase)) > .12, false)
        groundPosition(strollShadows[i], point, .015)
      }
    },
  }
}
