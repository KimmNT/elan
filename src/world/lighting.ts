import * as T from 'three'
import { canvasMaterial, box, cylinder, group } from './props.ts'
import { flatPrint } from './textiles.ts'

function radial(center:string, rim:string) {
  return canvasMaterial(128,128,c=>{
    const fade=c.createRadialGradient(64,64,0,64,64,64)
    fade.addColorStop(0,center)
    fade.addColorStop(1,rim)
    c.fillStyle=fade
    c.fillRect(0,0,128,128)
  }).map!
}
function pool(map:T.Texture,opacity:number,light=false) {
  return new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false,
    blending:light?T.AdditiveBlending:T.NormalBlending})
}
const planeGeometry=new T.PlaneGeometry(1,1)
function plane(parent:T.Object3D,material:T.MeshBasicMaterial,x:number,y:number,z:number,w:number,h:number) {
  const mesh=new T.Mesh(planeGeometry,material)
  mesh.scale.set(w,h,1)
  mesh.position.set(x,y,z)
  mesh.renderOrder=2
  parent.add(mesh)
  return mesh
}
let contactMap:T.Texture
const shadowOpacity=new Map<number,T.MeshBasicMaterial>()
export function contact(parent:T.Object3D,x:number,z:number,w:number,d:number,opacity=.54) {
  contactMap??=radial('#321b18','#321b1800')
  if (!shadowOpacity.has(opacity)) shadowOpacity.set(opacity,pool(contactMap,opacity))
  const shadow=plane(parent,shadowOpacity.get(opacity)!,x,.011,z,w,d)
  shadow.rotation.x=-Math.PI/2
  shadow.renderOrder=3
  return shadow
}
export function lighting(scene:T.Scene, options?: { sconces?: boolean }) {
  const sky=new T.HemisphereLight(0xfff5e6,0xcaaba0,1.88)
  const sun=new T.DirectionalLight(0xffe5c1,2.32)
  sun.position.set(-6.5,9,4)
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.5,far:26})
  sun.shadow.bias=-.00032
  sun.shadow.normalBias=.019
  sun.shadow.radius=3
  const bounce=new T.DirectionalLight(0xffd7ab,.75)
  bounce.position.set(4,3,-4)
  scene.add(sky,sun,bounce)

  const backdrop=canvasMaterial(768,512,c=>{
    const bg=c.createRadialGradient(373,220,86,390,252,454)
    bg.addColorStop(0,'#827d62')
    bg.addColorStop(.68,'#434b40')
    bg.addColorStop(1,'#252e2c')
    c.fillStyle=bg
    c.fillRect(0,0,768,512)
    for(let i=1;i<90;i++){
      const x=(i*2617)%768,y=(i*i*863)%512
      c.fillStyle='#f0dba03d'
      c.beginPath()
      c.arc(x,y,i%3*.24+.38,0,Math.PI*2)
      c.fill()
    }
  })
  scene.background=backdrop.map
  const ground=plane(scene,pool(radial('#140e0ce8','#10080000'),.9),.2,-.58,.27,14.8,11.9)
  ground.rotation.x=-Math.PI/2
  ground.renderOrder=-1
  const glow=radial('#ffe599','#ff8a3800')
  const halo=pool(glow,.35,true)
  const brass=0xae7a42
  const bulb=new T.MeshStandardMaterial({color:0xffe7ad,emissive:0xffc063,emissiveIntensity:1.4})
  for(const x of options?.sconces === false ? [] : [.14,2.37]) {
    const lamp=group(scene,x,1.86,-3.49)
    box(lamp,0,0,0,.10,.43,.09,brass)
    box(lamp,0,-.14,.11,.05,.05,.22,brass)
    cylinder(lamp,0,-.07,.22,.056,.065,.16,brass)
    cylinder(lamp,0,.09,.22,.105,.17,.24,bulb)
    cylinder(lamp,0,.215,.22,.112,.112,.018,brass)
    plane(lamp,halo,0,.10,.02,1.54,1.84)
  }
  const windowLight=canvasMaterial(1024,768,c=>{
    c.transform(1,0,.42,1,0,0)
    const wash=c.createLinearGradient(-260,0,650,0)
    wash.addColorStop(0,'#fff9d2c4')
    wash.addColorStop(1,'#ffd9a300')
    c.fillStyle=wash
    c.filter='blur(6px)'
    for(let i=0;i<6;i++)for(const x of [-245,166,451]) c.fillRect(x,i*142-60,x<0?391:267,127)
  })
  windowLight.blending=T.AdditiveBlending
  windowLight.emissiveMap=windowLight.map
  windowLight.emissive.setHex(0xffe5be)
  const shafts=flatPrint(scene,windowLight,0,.010,0,9.55,7.15)
  shafts.renderOrder=2
  const dayColor=new T.Color(0xfff6e5),nightColor=new T.Color(0xb6c2f1)
  const morning=new T.Color(0xffedd1),evening=new T.Color(0xffa767)
  const warm=new T.PointLight(0xffc282,0,6,1.65)
  warm.position.set(.8,2.92,-1.8)
  scene.add(warm)
  const update = (progress:number) => {
    const late=T.MathUtils.smoothstep(progress,.53,1)
    const dusk=T.MathUtils.smoothstep(progress,.79,1)
    sky.color.copy(dayColor).lerp(nightColor,late)
    sky.intensity=1.94-.46*late
    sun.intensity=2.45-1.83*dusk
    sun.color.copy(morning).lerp(evening,late)
    sun.position.y=9.2-3.8*late
    bounce.intensity=.66+.36*dusk
    warm.intensity=.8+7.6*dusk
    halo.opacity=.52+.4*dusk
    windowLight.opacity=.19-.16*dusk
    scene.backgroundIntensity=1-.54*dusk
  }
  // Shared salon geometry and cached prop materials are deliberately not disposed here.
  return Object.assign(update, { dispose() {
    backdrop.map?.dispose(); backdrop.dispose()
    ground.material.map?.dispose(); ground.material.dispose()
    glow.dispose(); halo.dispose(); bulb.dispose()
    windowLight.map?.dispose(); windowLight.dispose(); shafts.geometry.dispose()
    sun.shadow.dispose()
  } })
}

/** Small desk lights without a second set of shadow maps. */
export function taskLight(table:T.Object3D) {
  const source=pool(radial('#ffdb90','#ffab4200'),.36,true)
  const base=plane(table,source,.29,.898,.004,1.47,.84)
  base.rotation.x=-Math.PI/2
  const lamp=plane(table,source,.52,1.396,-.09,.72,.63)
  lamp.rotation.x=-.47
  return (progress:number)=>{source.opacity=.31+.53*T.MathUtils.smoothstep(progress,.52,1)}
}
