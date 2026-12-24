import * as T from 'three'
import { defaultLook, type Look } from '../content/wardrobe.ts'
import { Person } from '../world/people.ts'
import { finish, group, oval } from '../world/props.ts'
import { floorHeight, move, route, standing, walkable } from './paths.ts'
import { rows, type RowId } from './layout.ts'

type Point = { x: number; z: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

function animated(root: T.Object3D) {
  // The town's sun map is static; moving figures use their own contact shadows.
  root.traverse(node => { node.castShadow = false })
}

function makeCat(scene: T.Scene) {
  const root = group(scene, 0, 0, 0)
  const body = group(root, 0, 0, 0)
  const ginger = 0xd88e46, stripe = 0xa9542e, cream = 0xffe7c0
  oval(body, 0, .28, -.035, .14, .16, .25, ginger)
  oval(body, 0, .25, .11, .105, .11, .12, cream)
  for (const z of [-.17, -.08, .01]) {
    oval(body, 0, .424, z, .105, .015, .019, stripe)
  }
  const head = group(body, 0, .39, .19)
  oval(head, 0, 0, 0, .155, .143, .146, ginger)
  const earShape = new T.ConeGeometry(.072, .145, 8)
  for (const side of [-1, 1]) {
    const ear = new T.Mesh(earShape, finish(ginger))
    ear.position.set(side * .107, .12, -.007)
    ear.rotation.z = -side * .26
    head.add(ear)
    oval(head, side * .104, .136, .036, .027, .043, .012, 0xe5a190).rotation.z = -side * .26
    oval(head, side * .067, .016, .129, .018, .024, .015, 0x392b22)
    oval(head, side * .062, .024, .141, .006, .007, .005, 0xfff4dc)
    oval(head, side * .032, -.046, .131, .053, .043, .042, cream)
    oval(head, side * .049, .111, .08, .014, .039, .018, stripe).rotation.x = -.64
  }
  oval(head, 0, -.024, .169, .019, .013, .013, 0xa65a54)
  const legs: T.Group[] = []
  for (const z of [-.18, .105]) {
    for (const side of [-1, 1]) {
      const leg = group(body, side * .10, .23, z)
      oval(leg, 0, -.085, 0, .049, .11, .051, ginger)
      oval(leg, 0, -.193, .023, .054, .041, .073, cream)
      legs.push(leg)
    }
  }
  const tail = group(body, 0, .32, -.23)
  oval(tail, 0, .125, -.048, .046, .166, .05, ginger).rotation.x = -.32
  oval(tail, 0, .259, -.053, .044, .083, .045, stripe).rotation.x = .37
  animated(root)
  let phase = 0
  return {
    root,
    pose(dt: number, walking: boolean) {
      phase += dt * (walking ? 15 : 2.5)
      body.position.y = Math.sin(phase * 2) * (walking ? .022 : .004)
      head.rotation.x = Math.sin(phase) * .045
      tail.rotation.z = Math.sin(phase * .43) * .28
      legs.forEach((leg, i) => {
        leg.rotation.x = walking ? Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * .54 : 0
      })
    },
  }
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

export function createWalkers(scene: T.Scene, look: Look = defaultLook('female')) {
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
  const cat = makeCat(scene)
  for (const person of [owner, ...strollers.map(s => s.body), ...standers.map(s => s.body)]) animated(person.root)
  const texture = contactTexture()
  function contact(width: number, depth: number) {
    const shadow = new T.Mesh(new T.PlaneGeometry(width, depth), new T.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false,
    }))
    scene.add(shadow)
    return shadow
  }
  const ownerShadow = contact(.96, .86), catShadow = contact(.58, .68)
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

  const trail: Point[] = []
  let catPoint: Point = { x: 0, z: 0 }, trailLength = 0, sideStep = 0
  function clearSegment(a: Point, b: Point) {
    const steps = Math.max(1, Math.ceil(distance(a, b) / .07))
    for (let i = 0; i <= steps; i++) {
      if (!walkable({ x: T.MathUtils.lerp(a.x, b.x, i / steps), z: T.MathUtils.lerp(a.z, b.z, i / steps) })) return false
    }
    return true
  }
  function resetCat(p: Point, yaw: number) {
    catPoint = { ...p }
    sideStep = 0
    for (const angle of [yaw - Math.PI / 2, yaw + Math.PI / 2, yaw + Math.PI, yaw]) {
      const offset = { x: p.x + Math.sin(angle) * .9, z: p.z + Math.cos(angle) * .9 }
      if (clearSegment(p, offset)) { catPoint = offset; break }
    }
    trail.splice(0, trail.length, { ...p })
    trailLength = distance(catPoint, p)
    cat.root.rotation.y = yaw
  }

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

      if (teleport || !trail.length) resetCat(p, yaw)
      const last = trail[trail.length - 1]
      if (distance(last, p) > .025) {
        // A single frame of axis-sliding movement can round an obstacle. Fill
        // that rare gap with the same safe path planner used by the owner.
        const points = clearSegment(last, p) ? [{ ...p }] : route(last, p)
        let previous = last
        for (const point of points) {
          trailLength += distance(previous, point)
          trail.push(point)
          previous = point
        }
      }

      // Follow the owner's actual route in order, maintaining a short distance along it.
      // Cutting directly towards the owner would send the cat across the canal at turns.
      let budget = Math.min(dt * 4.6, Math.max(0, trailLength - .85))
      let moving = false
      while (budget > .001 && trail.length) {
        const next = trail[0], gap = distance(catPoint, next)
        if (gap < .001) { trail.shift(); continue }
        const step = Math.min(gap, budget)
        const point = { x: T.MathUtils.lerp(catPoint.x, next.x, step / gap), z: T.MathUtils.lerp(catPoint.z, next.z, step / gap) }
        if (!clearSegment(catPoint, point)) break
        const angle = Math.atan2(next.x - catPoint.x, next.z - catPoint.z)
        cat.root.rotation.y += Math.atan2(Math.sin(angle - cat.root.rotation.y), Math.cos(angle - cat.root.rotation.y)) * Math.min(1, dt * 14)
        catPoint = point
        budget -= step
        trailLength -= step
        moving = true
        if (step === gap) trail.shift()
      }
      // On a straight approach to the camera the owner hides the entire cat.
      // Leave a little space at their side, respecting the same rails and obstacles.
      const behind = p.z > catPoint.z && Math.abs(p.x - catPoint.x) < .42
      const offset = behind ? (catPoint.x > 4.2 ? -.55 : .55) : 0
      sideStep = T.MathUtils.damp(sideStep, offset, 8, dt)
      const visiblePoint = move(catPoint, sideStep, 0)
      cat.root.position.set(visiblePoint.x, floorHeight(visiblePoint), visiblePoint.z)
      groundPosition(catShadow, visiblePoint, .012)
      cat.pose(dt, moving)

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
