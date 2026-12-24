import * as T from 'three'
import type { Pet } from '../content/home.ts'
import { finish, group, oval } from './props.ts'

/** Each pet's colours: the same as its bed model in the salon (props.ts `companion`). */
const coats: Record<Pet, { fur: number; dark: number; cream: number; scale: number }> = {
  cat: { fur: 0xd88e46, dark: 0xa9542e, cream: 0xffe7c0, scale: 1 },
  kitten: { fur: 0x38383a, dark: 0x242425, cream: 0xfff1df, scale: 0.8 },
  dog: { fur: 0xb87c50, dark: 0x693f28, cream: 0xffe7c0, scale: 1.05 },
  rabbit: { fur: 0xe8dfd1, dark: 0xb59588, cream: 0xfff7ea, scale: 0.85 },
}

/**
 * A pet on its feet, walking after the owner (the street, the rooms and the salon floor). The ginger cat is the
 * street's original cat; the kitten, the puppy and the rabbit follow the same build. The rabbit hops.
 */
export function walkingPet(parent: T.Object3D, id: Pet) {
  const { fur, dark, cream, scale } = coats[id]
  const dog = id === 'dog', bunny = id === 'rabbit'
  const root = group(parent, 0, 0, 0)
  root.scale.setScalar(scale)
  const body = group(root, 0, 0, 0)
  oval(body, 0, 0.28, -0.035, 0.14, 0.16, dog ? 0.27 : 0.25, fur)
  oval(body, 0, 0.25, 0.11, 0.105, 0.11, 0.12, cream)
  if (id === 'cat') for (const z of [-0.17, -0.08, 0.01]) oval(body, 0, 0.424, z, 0.105, 0.015, 0.019, dark)
  if (dog) {
    // A red collar with a gold tag.
    oval(body, 0, 0.36, 0.17, 0.115, 0.03, 0.06, 0xb34d3d)
    oval(body, 0, 0.32, 0.225, 0.022, 0.024, 0.012, 0xd4a849)
  }
  const head = group(body, 0, 0.39, 0.19)
  oval(head, 0, 0, 0, 0.155, 0.143, 0.146, fur)
  if (id === 'kitten') oval(head, 0, -0.03, 0.105, 0.075, 0.08, 0.05, cream)
  const earShape = new T.ConeGeometry(0.072, 0.145, 8)
  for (const side of [-1, 1]) {
    if (dog) {
      // Floppy ears hanging at the sides of the head.
      oval(head, side * 0.14, -0.02, 0, 0.055, 0.13, 0.08, dark).rotation.z = side * 0.3
    } else if (bunny) {
      const ear = group(head, side * 0.065, 0.11, -0.02)
      ear.rotation.z = -side * 0.22
      oval(ear, 0, 0.13, 0, 0.05, 0.16, 0.035, fur)
      oval(ear, 0, 0.135, 0.022, 0.028, 0.12, 0.014, 0xd59d9c)
    } else {
      const ear = new T.Mesh(earShape, finish(fur))
      ear.position.set(side * 0.107, 0.12, -0.007)
      ear.rotation.z = -side * 0.26
      head.add(ear)
      oval(head, side * 0.104, 0.136, 0.036, 0.027, 0.043, 0.012, 0xe5a190).rotation.z = -side * 0.26
    }
    oval(head, side * 0.067, 0.016, 0.129, 0.018, 0.024, 0.015, 0x392b22)
    oval(head, side * 0.062, 0.024, 0.141, 0.006, 0.007, 0.005, 0xfff4dc)
    oval(head, side * 0.032, -0.046, dog ? 0.15 : 0.131, 0.053, 0.043, dog ? 0.06 : 0.042, cream)
    if (id === 'cat') oval(head, side * 0.049, 0.111, 0.08, 0.014, 0.039, 0.018, dark).rotation.x = -0.64
  }
  oval(head, 0, -0.024, dog ? 0.2 : 0.169, dog ? 0.03 : 0.019, dog ? 0.022 : 0.013, 0.013, dog ? 0x33261f : 0xa65a54)
  const legs: T.Group[] = []
  for (const z of [-0.18, 0.105]) {
    for (const side of [-1, 1]) {
      const leg = group(body, side * 0.1, 0.23, z)
      oval(leg, 0, -0.085, 0, 0.049, 0.11, 0.051, fur)
      oval(leg, 0, -0.193, 0.023, 0.054, 0.041, 0.073, cream)
      legs.push(leg)
    }
  }
  const tail = group(body, 0, 0.32, -0.23)
  if (bunny) oval(tail, 0, 0, -0.04, 0.075, 0.075, 0.075, cream)
  else if (dog) oval(tail, 0, 0.11, -0.03, 0.04, 0.13, 0.045, fur).rotation.x = -0.6
  else {
    oval(tail, 0, 0.125, -0.048, 0.046, 0.166, 0.05, fur).rotation.x = -0.32
    oval(tail, 0, 0.259, -0.053, 0.044, 0.083, 0.045, dark).rotation.x = 0.37
  }
  // The town's sun map is static: moving figures use contact shadows instead.
  root.traverse(node => { node.castShadow = false })
  let phase = 0
  return {
    root,
    pose(dt: number, walking: boolean) {
      phase += dt * (walking ? (bunny ? 11 : 15) : 2.5)
      if (bunny) {
        // Hops: the whole body lifts and all four feet swing together.
        body.position.y = walking ? Math.abs(Math.sin(phase)) * 0.07 : Math.sin(phase * 2) * 0.004
        legs.forEach((leg, i) => { leg.rotation.x = walking ? Math.sin(phase * 2) * (i < 2 ? 0.45 : -0.3) : 0 })
      } else {
        body.position.y = Math.sin(phase * 2) * (walking ? 0.022 : 0.004)
        legs.forEach((leg, i) => {
          leg.rotation.x = walking ? Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.54 : 0
        })
      }
      head.rotation.x = Math.sin(phase) * 0.045
      tail.rotation.z = Math.sin(phase * (dog ? 1.6 : 0.43)) * (dog ? 0.45 : 0.28)
    },
    dispose() {
      root.removeFromParent()
      earShape.dispose()
    },
  }
}
