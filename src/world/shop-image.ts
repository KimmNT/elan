import * as T from 'three'
import { Person, type StaffOutfit } from './people.ts'
import { people } from '../content/salon.ts'
import { petIds, styles, type PlantStyle } from '../content/home.ts'
import { companion, flowers, manicure, manicureTools, plant, taskLamp } from './props.ts'

const subjects: Record<string, (model: T.Group, outfit?: StaffOutfit) => void> = {
  ...Object.fromEntries(people.map((p,i) => [p.name, (model: T.Group) => {
    const person = new Person(model, i, 'guest', undefined, undefined, p.man)
    person.root.rotation.y = .30
  }])),
  ...Object.fromEntries(petIds.map(id => [id, (model: T.Group) => companion(model,id,0,0)(true)])),
  ...Object.fromEntries(Object.keys(styles).map(id => ['plant-'+id, (model: T.Group) => plant(model,0,0,0,1)(false,id as PlantStyle)])),
  lamp: model => taskLamp(model, 0, 0, 0)(true),
  sage: model => taskLamp(model, 0, 0, 0)(false),
  decor: model => { flowers(model, 0, 0, 0).tint('Rainy season') },
  Christmas: model => { flowers(model, 0, 0, 0).tint('Christmas') },
  Halloween: model => { flowers(model, 0, 0, 0).tint('Halloween') },
  everyday: model => { plant(model, 0, 0, 0, .86, 0xe1c5a3) },
  desk: model => { manicure(model, 0, 0) },
  tech: (model, outfit) => {
    const person = new Person(model, 5, 'staff')
    person.dress(outfit)
    person.root.rotation.y = -.14
  },
  speed: manicureTools
}
const cache = new Map<string, string>()
let sharedRenderer: T.WebGLRenderer | undefined
const cream = new T.Color(0xf2e5d4)
const aspect = 4 / 3

function rendererForBatch() {
  if (sharedRenderer) return sharedRenderer
  const renderer = new T.WebGLRenderer({ alpha: false, antialias: true })
  renderer.setSize(400, 300)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.1
  sharedRenderer = renderer
  // Several cards are normally generated in the same UI render.
  queueMicrotask(() => {
    renderer.dispose()
    renderer.forceContextLoss()
    sharedRenderer = undefined
  })
  return renderer
}

function framedCamera(model: T.Group, id: string) {
  const bounds = new T.Box3().setFromObject(model, true)
  const center = bounds.getCenter(new T.Vector3())
  const portrait=people.some(p=>p.name===id)
  if(portrait)center.set(0,1.22,0)
  const angle = portrait ? new T.Vector3(1.32,.8,6) : id === 'tech' ? new T.Vector3(1.3, 1.4, 7) : new T.Vector3(3.1, 2.8, 6)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 30)
  camera.position.copy(center).add(angle)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  if(portrait){
    camera.left=-.60
    camera.right=.60
    camera.bottom=-.45
    camera.top=.45
    camera.updateProjectionMatrix()
    return camera
  }
  const screenBounds = new T.Box2()
  model.traverse(object => {
    if (!(object instanceof T.Mesh)) return
    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox()
    const { min, max } = object.geometry.boundingBox!
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
      const point = new T.Vector3(x, y, z).applyMatrix4(object.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      screenBounds.expandByPoint(new T.Vector2(point.x, point.y))
    }
  })
  const size = screenBounds.getSize(new T.Vector2())
  const midpoint = screenBounds.getCenter(new T.Vector2())
  const half = Math.max(size.y, size.x / aspect) * .62
  camera.left = midpoint.x - half * aspect
  camera.right = midpoint.x + half * aspect
  camera.bottom = midpoint.y - half
  camera.top = midpoint.y + half
  camera.updateProjectionMatrix()
  return camera
}

/** Only the staff picture depends on an outfit; its cache entry is per pair, every other picture keeps its plain id. */
export function imageKey(id: string, outfit?: StaffOutfit) {
  return id === 'tech' && outfit ? `tech:${outfit.clothes.toString(16)}:${outfit.apron.toString(16)}` : id
}
const staffKeep = 4

/** On-demand 4:3 WebP of the same model used in the salon. */
export function shopImage(id: string, outfit?: StaffOutfit): string {
  const key = imageKey(id, outfit)
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  if (!Object.hasOwn(subjects, id) || typeof document === 'undefined') return ''

  try {
    const renderer = rendererForBatch()
    const scene = new T.Scene()
    scene.background = cream
    const model = new T.Group()
    subjects[id](model, outfit)
    scene.add(model, new T.HemisphereLight(0xfff4df, 0xb5a8a6, 2.2))
    const light = new T.DirectionalLight(0xffe3bd, 2.8)
    light.position.set(-3, 5, 4)
    light.castShadow = true
    light.shadow.mapSize.set(512, 512)
    Object.assign(light.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .1, far: 12 })
    light.shadow.normalBias = .014
    scene.add(light)
    const ground = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShadowMaterial({ opacity: .18, color: 0x68544b }))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -.003
    ground.receiveShadow = true
    scene.add(ground)
    try {
      renderer.render(scene, framedCamera(model, id))
      const image = renderer.domElement.toDataURL('image/webp', .92)
      cache.set(key, image)
      // Only the newest few staff pairs stay cached; the picker may try many, and nothing else is evicted.
      const staffKeys = [...cache.keys()].filter(k => k.startsWith('tech:'))
      for (const old of staffKeys.slice(0, Math.max(0, staffKeys.length - staffKeep))) cache.delete(old)
      return image
    } finally {
      light.shadow.dispose()
      ground.geometry.dispose()
      ground.material.dispose()
    }
  } catch {
    return ''
  }
}
