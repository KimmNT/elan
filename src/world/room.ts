import { rugs, walnut } from './textiles.ts'
import { contact, taskLight } from './lighting.ts'
import * as T from 'three'
import { bench, box, builtIns, canvasMaterial, counter, flowers, group, manicure, plant, wood } from './props.ts'
import { buildCare } from './care.ts'
import { roomFinishes } from './finishes.ts'
import type { WorldState } from './index.ts'
import type { PlantStyle, Pot } from '../content/home.ts'

export const width = 9.6
export const depth = 7.2
export const wingWidth = 6.4
export const deskX = [-2.18, .49, 6.54, 9.26]
export const deskZ = -1.36
export const till = { x: 3.52, z: -1.53 }
export const door = { x: -4.04, z: 1.27 }
export const benchX = 4.01
export const benchZ = 1.82
export const wingBenchX = 10.57

export function buildRoom(scene: T.Scene) {
  const timber=walnut()
  const finishes = roomFinishes()
  box(scene,0,-.23,0,width+.16,.4,depth+.16,0x583d31,.09)
  box(scene,0,-.3,0,width+.2,.045,depth+.2,0xc1995a)
  box(scene,0,-.07,0,width+.2,.135,depth+.2,timber,.04)
  rugs(scene)
  contact(scene,3.52,-1.53,2.9,1.69)
  contact(scene,4.14,1.63,1.24,4.2)
  contact(scene,-4.12,-2.72,1.34,1.42)
  contact(scene,3.72,-3.28,2,1.3)
  for(const [x,z] of [[-4.37,2.93],[4.24,2.91],[4.12,-.34]])contact(scene,x,z,.78,.82)
  const surface = new T.Mesh(new T.PlaneGeometry(width, depth), finishes.originalFloor)
  surface.rotation.x = -Math.PI / 2
  surface.position.y = .005
  surface.receiveShadow = true
  scene.add(surface)

  const wall=finishes.panel, trim=0xd0b78d, frame=0x65503c
  box(scene,0,1.43,-3.65,9.72,2.86,.18,wall)
  const wallFace = box(scene,0,1.43,-3.555,9.64,2.83,.015,finishes.botanical,.001)
  box(scene,0,.48,-3.53,9.65,.96,.06,wall)
  for(let i=-6;i<=6;i++) box(scene,i*.744,.48,-3.482,.68,.78,.05,finishes.inset)
  for (const y of [.09,.92,2.78]) {
    box(scene,0,y,-3.47,9.7,.105,.145,timber)
    box(scene,0,y+.042,-3.394,9.7,.026,.025,trim)
  }
  for(const x of [-4.77,4.77]) box(scene,x,1.43,-3.56,.16,2.85,.24,frame)
  box(scene,0,2.87,-3.62,9.87,.13,.29,frame)
  box(scene,-4.8,2.86,0,.26,.16,7.43,frame)
  for(const [z,d] of [[-1.59,4.1],[2.87,1.52]]) {
    box(scene,-4.8,.25,z,.17,.5,d,wall)
    box(scene,-4.74,.51,z,.29,.1,d,timber)
    box(scene,-4.74,2.65,z,.18,.24,d,0xd8c396)
  }
  // Linen valance gathered against the end of the window.
  for (let i=0;i<7;i++) {
    const z=-3.36+i*.098
    const pleat=box(scene,-4.66+(i%2)*.046,1.66,z, .09,2.16,.15,i%2?0xc2a883:0xe1c89f,.044)
    pleat.rotation.x=i*.024
  }
  const glass = new T.MeshStandardMaterial({
    color: 0xb2d2ce, transparent: true, opacity: .32, roughness: .37, depthWrite: false
  })
  for (const z of [-3.62, -2.15, -.69, .43, 2.09, 3.63]) box(scene, -4.8, 1.42, z, .105, 2.76, .085, frame)
  box(scene, -4.8, 1.64, -1.60, .036, 2.30, 4.02, glass).castShadow = false
  box(scene, -4.8, 1.64, 2.86, .036, 2.30, 1.47, glass).castShadow = false
  box(scene, -4.8, 2.32, 0, .085, .061, 7.19, frame)
  box(scene, -4.71, 1.17, 1.29, .064, 2.26, 1.61, glass).castShadow = false
  for (const z of [.5, 2.08]) box(scene, -4.71, 1.18, z, .076, 2.31, .05, frame)
  box(scene, -4.71, .055, 1.29, .08, .06, 1.60, frame)
  box(scene, -4.63, 1.12, .69, .065, .32, .065, 0xbb9b68)
  box(scene,-4.11,.024,1.26,1.17,.035,1.53,0x584531,.018)


  const { shelfPot, cabinetPot } = builtIns(scene)
  // Each pot's look, by its care id: green, or wilted while it waits for water.
  const plants: Partial<Record<Pot, (dry: boolean, style?: PlantStyle) => void>> = {
    window: plant(scene, -4.37, 0, 2.93, .88),
    benchPot: plant(scene, 4.24, 0, 2.91, 1.04, 0xc0a27d),
    tillPot: plant(scene, 4.12, 0, -.34, .65, 0xb3886f),
    shelfPot, cabinetPot
  }
  // The extension shares an open interior edge with the original salon.
  const wing = group(scene, 0, 0, 0)
  const wingCenter = width/2 + wingWidth/2
  box(wing,wingCenter,-.23,0,wingWidth,.4,depth+.16,0x583d31,.09)
  box(wing,wingCenter,-.3,0,wingWidth,.045,depth+.2,0xc1995a)
  box(wing,wingCenter,-.07,0,wingWidth,.135,depth+.16,timber,.04)
  const wingSurface = new T.Mesh(new T.PlaneGeometry(wingWidth, depth), finishes.originalFloor)
  wingSurface.rotation.x = -Math.PI/2
  wingSurface.position.set(wingCenter,.005,0)
  wingSurface.receiveShadow = true
  wing.add(wingSurface)
  box(wing,wingCenter,1.43,-3.65,wingWidth,2.86,.18,wall)
  const wingWall = box(wing,wingCenter,1.43,-3.555,wingWidth,2.83,.015,finishes.botanical,.001)
  box(wing,wingCenter,.48,-3.53,wingWidth,.96,.06,wall)
  for (let x=5.17;x<11;x+=.744) box(wing,x,.48,-3.482,.68,.78,.05,finishes.inset)
  for (const y of [.09,.92,2.78]) {
    box(wing,wingCenter,y,-3.47,wingWidth,.105,.145,timber)
    box(wing,wingCenter,y+.042,-3.394,wingWidth,.026,.025,trim)
  }
  box(wing,width/2+wingWidth-.08,1.43,-3.56,.16,2.85,.24,frame)
  box(wing,wingCenter,2.87,-3.62,wingWidth,.13,.29,frame)
  const firstDesk = manicure(scene, deskX[0], deskZ)
  const secondDesk = manicure(scene, deskX[1], deskZ)
  const thirdDesk = manicure(wing, deskX[2], deskZ)
  const fourthDesk = manicure(wing, deskX[3], deskZ)
  const desks = [firstDesk,secondDesk,thirdDesk,fourthDesk]
  for(const desk of desks) {
    contact(desk.table,0,0,3.25,1.63)
    contact(desk.table,0,-.81,1.22,1.28)
  }
  bench(scene, 4.16, benchZ)
  bench(wing,wingBenchX,benchZ)
  contact(wing,wingBenchX,benchZ,1.24,2.8)
  Object.assign(plants, {
    deskPot: firstDesk.setPlant, secondPot: secondDesk.setPlant, thirdPot: thirdDesk.setPlant,
    fourthPot: fourthDesk.setPlant, counterPot: counter(scene, till.x, till.z)
  })
  const care = buildCare(scene)
  const decoration = group(scene, till.x + .54, 1.016, till.z + .25)
  decoration.scale.setScalar(.82)
  const everyday = group(decoration, 0, 0, 0)
  const everydayPlant = plant(everyday, 0, 0, 0, .59, 0xe1c5a3)
  const seasonal = flowers(decoration, 0, 0, 0)
  // The display is one plant whichever look is out: the everyday plant and the seasonal flowers wilt together.
  let shown: WorldState['display'] = null
  let displayDry = false
  plants.arrangement = (dry, style) => {
    everydayPlant(dry, style)
    displayDry = dry
    if (shown !== null) seasonal.tint(shown ?? 'Rainy season', dry)
  }
  function setDecor(visible: boolean, display: WorldState['display']) {
    decoration.visible = visible
    everyday.visible = display === null
    seasonal.model.visible = display !== null
    shown = display
    if (display !== null) seasonal.tint(display ?? 'Rainy season', displayDry)
  }

  const frames = canvasMaterial(200, 256, ctx => {
    ctx.fillStyle = '#ddceae'
    ctx.fillRect(0, 0, 200, 256)
    ctx.strokeStyle = '#6b8059'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(92, 222)
    ctx.quadraticCurveTo(79, 110, 124, 34)
    ctx.stroke()
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#869267' : '#a1a67b'
      ctx.beginPath()
      const side = i % 2 ? 1 : -1
      ctx.ellipse(95 + side * 25, 57 + i * 21, 15, 28, side * .76, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  box(scene, -3.76, 1.92, -3.53, .61, .82, .066, wood)
  box(scene, -3.76, 1.92, -3.49, .53, .73, .02, frames, .004)

  for (const x of [6.54, 9.26]) {
    box(wing,x,1.95,-3.53,.61,.82,.066,wood)
    box(wing,x,1.95,-3.49,.53,.73,.02,frames,.004)
  }
  const lights=desks.map(desk=>taskLight(desk.table))
  const clock = group(scene,3.75,2.1,-3.43)
  const dial=canvasMaterial(256,256,c=>{
    c.fillStyle='#f8e7bf'
    c.fillRect(0,0,256,256)
    c.translate(128,128)
    c.fillStyle='#584434'
    for(let i=0;i<12;i++) {c.fillRect(-4,-116,8,i%3?11:20);c.rotate(Math.PI/6)}
  })
  for(const [r,z,material] of [[.36,0,0x765038],[.335,.03,0xd6ad6d],[.309,.054,dial]] as const) {
    const disc=new T.Mesh(new T.CircleGeometry(r,48),typeof material==='number'?new T.MeshStandardMaterial({color:material}):material)
    disc.position.z=z
    clock.add(disc)
  }
  const hour=group(clock,0,0,.075),minute=group(clock,0,0,.083)
  box(hour,0,.076,0,.032,.18,.02,frame)
  box(minute,0,.115,0,.021,.26,.02,frame)
  /** Set the wall clock's hands to a clock minute since midnight. */
  function setClock(minutes:number){
    const time=minutes/60
    hour.rotation.z=-time*Math.PI/6
    minute.rotation.z=-time*Math.PI*2
  }
  function setPlants(style: WorldState['plants'], dry: Pot[]) {
    care.setDry(dry.includes('plant'), style)
    for (const [id, apply] of Object.entries(plants)) apply!(dry.includes(id as Pot), style)
  }
  function setFinishes(wall?: string, wallHex?: string, floor?: string) {
    wallFace.material = finishes.wall(wall, wallHex)
    wingWall.material = wallFace.material
    surface.material = finishes.floor(floor)
    wingSurface.material = surface.material
  }
  function disposeFinishes() {
    finishes.dispose()
    surface.geometry.dispose()
    wingSurface.geometry.dispose()
  }
  return {
    lights, setClock, setPlants, setDecor, setFinishes, disposeFinishes,
    setStations(count:number) {
      wing.visible = count >= 3
      desks.forEach((desk,index)=>{desk.table.visible = index < count})
    },
    care, lamps: desks.map(desk=>desk.setLamp)
  }
}
