import * as T from 'three'
import { canvasMaterial } from './props.ts'

type Paint = CanvasRenderingContext2D

// Repeatable surfaces keep the wood and linen patterns stable across loads.
function noise(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
}
function flecks(c: Paint, count: number, scale: number) {
  const rand = noise(32)
  for (let i = 0; i < count; i++) {
    c.fillStyle = i % 2 ? '#65311721' : '#fff8e137'
    c.fillRect(rand()*c.canvas.width, rand()*c.canvas.height, scale*(.3+rand()), 1.3)
  }
}
function stitch(c: Paint, x: number, y: number, w: number, h: number, color: string, angle = 0) {
  c.beginPath()
  c.ellipse(x,y,w,h,angle,0,Math.PI*2)
  c.fillStyle = color
  c.fill()
}
function blossom(c: Paint, x: number, y: number, size: number, color: string) {
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  for (let i=0;i<6;i++) {
    c.rotate(Math.PI/3)
    stitch(c,0,-12,6,10,color)
  }
  stitch(c,0,0,6,6,'#d29656')
  stitch(c,0,0,3,3,'#ffedbc')
  c.restore()
}
function sprig(c: Paint, x: number, y: number, angle: number, size: number, color: string) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(size,size)
  c.fillStyle=color
  c.fillRect(-1.2,-46,2.4,48)
  for (const side of [-1,1]) {
    stitch(c,side*9,-14,6,13,color,side*.85)
    stitch(c,side*8,-31,5,11,color,side*.85)
  }
  stitch(c,0,-46,6,11,color)
  c.restore()
}
function timber(c:Paint,x:number,y:number,w:number,h:number,rand:()=>number) {
  c.save()
  c.translate(x,y)
  const tone = Math.floor(rand()*18)
  c.fillStyle = 'rgb('+(176+tone)+' '+(131+tone)+' '+(94+tone)+')'
  c.fillRect(0,0,w-1.6,h-1.6)
  c.fillStyle='#ffdfb573'
  c.fillRect(1,1,w-2,1.2)
  for(let i=0;i<h*.4;i++) {
    const left=rand()*w, top=rand()*h
    c.strokeStyle=i%2?'#ffe0b633':'#70422b29'
    c.lineWidth=rand()*1.8+.4
    c.beginPath()
    c.moveTo(left,top)
    c.quadraticCurveTo(left*.5,top+rand()*7-3,left*rand(),top)
    c.stroke()
  }
  c.restore()
}
export function walnut() {
  return canvasMaterial(512,128,c=>{
    const rand=noise(451)
    timber(c,0,0,515,131,rand)
    flecks(c,1200,4)
  })
}
export function floorFinish() {
  return canvasMaterial(1536,1152,c=>{
    const rand = noise(17481)
    c.fillStyle='#846047'
    c.fillRect(0,0,1536,1152)
    c.save()
    c.translate(768,576)
    c.rotate(-Math.PI/4)
    // Parquet blocks alternate grain direction.
    for(let j=-5;j<5;j++) for(let i=-5;i<5;i++) {
      c.save()
      c.translate(i*224+112,j*224+112)
      if((i+j)%2) c.rotate(Math.PI/2)
      for(let k=0;k<4;k++) timber(c,-112,-112+k*56,224,56,rand)
      c.restore()
    }
    c.restore()
    flecks(c,25000,2.7)
    const shade=c.createRadialGradient(734,496,120,734,496,924)
    shade.addColorStop(0,'#ffefc031')
    shade.addColorStop(.78,'#4a251517')
    shade.addColorStop(1,'#351a185e')
    c.fillStyle=shade
    c.fillRect(0,0,1536,1152)
    for(const [gap,width,color] of [[32,12,'#644433'],[44,3,'#e8bd84'],[53,3,'#604634']] as const) {
      c.strokeStyle=color
      c.lineWidth=width
      c.strokeRect(gap,gap,1536-gap*2,1152-gap*2)
    }
  })
}
export function wallpaper() {
  return canvasMaterial(1536,460,c=>{
    const wash=c.createLinearGradient(0,0,0,460)
    wash.addColorStop(0,'#666e5c')
    wash.addColorStop(.3,'#919a79')
    wash.addColorStop(1,'#6c7863')
    c.fillStyle=wash
    c.fillRect(0,0,1536,460)
    for(let j=0;j<7;j++) for(let i=0;i<19;i++) {
      const x=i*90+(j%2?45:0),y=j*62
      sprig(c,x,y,.38,.61,'#e4dcaa38')
      stitch(c,x+4,y+5,2,2,'#e4dcaa55')
    }
    flecks(c,40000,1.7)
  })
}

export function paintedWall() {
  return canvasMaterial(512, 160, c => {
    const wash = c.createLinearGradient(0, 0, 0, 160)
    wash.addColorStop(0, '#e3e3e3')
    wash.addColorStop(.34, '#ffffff')
    wash.addColorStop(1, '#eeeeee')
    c.fillStyle = wash
    c.fillRect(0, 0, 512, 160)
    c.fillStyle = '#00000009'
    for (let y = 0; y < 160; y += 3) c.fillRect(0, y, 512, 1)
    const random = noise(508)
    for (let i = 0; i < 5500; i++) {
      c.fillStyle = i % 2 ? '#ffffff18' : '#00000012'
      c.fillRect(random() * 512, random() * 160, random() * 2 + .7, 1)
    }
  })
}

export function alternateFloor(id: string, color: string) {
  return canvasMaterial(1024, 768, c => {
    const random = noise(481)
    c.fillStyle = color
    c.fillRect(0, 0, 1024, 768)
    if (id === 'checker') {
      c.fillStyle = '#aa9c89'
      c.fillRect(0, 0, 1024, 768)
      for (let row = 0; row < 12; row++) for (let col = 0; col < 16; col++) {
        c.fillStyle = (row + col) % 2 ? color : '#e9dbc4'
        c.fillRect(col * 64 + 1, row * 64 + 1, 62, 62)
      }
    } else if (id === 'terrazzo') {
      const chips = ['#a67a70', '#c0a086', '#778575', '#eddec3', '#ac9a89']
      for (let i = 0; i < 3200; i++) {
        const x = random() * 1024, y = random() * 768
        const size = 1 + random() * 4.5
        c.fillStyle = chips[i % chips.length]
        c.beginPath()
        c.moveTo(x - size, y)
        c.lineTo(x + size * .2, y - size)
        c.lineTo(x + size, y - size * .13)
        c.lineTo(x + size * .46, y + size * .7)
        c.lineTo(x - size * .37, y + size * .54)
        c.fill()
      }
    } else {
      for (let row = 0; row * 40 < 768; row++) {
        for (let x = -(row % 3) * 101; x < 1024; x += 306) {
          timber(c, x, row * 40, 306, 40, random)
        }
      }
      c.fillStyle = '#4d3429a1'
      c.fillRect(0, 0, 1024, 768)
    }
    flecks(c, 7000, 2)
  })
}
function print(c:Paint) {
  c.translate(512,350)
  c.scale(1,.68)
  for(const [radius,color] of [[501,'#824e3e'],[494,'#e2b985'],[482,'#874c43'],[470,'#b46350'],
    [401,'#e4bf8a'],[393,'#596858'],[368,'#d7bb8f'],[360,'#efdbb6']] as const) {
    stitch(c,0,0,radius,radius,color)
  }
  for(let i=0;i<48;i++) {
    c.rotate(Math.PI/24)
    if(i%2) blossom(c,0,-436,1.21,'#f6ddad')
    else sprig(c,30,-436,-Math.PI/2,1.1,'#f2c99b')
    stitch(c,0,-380,4,4,'#f5d594')
    if(i%4===0) {
      for(const side of [-1,1]) sprig(c,side*14,-285,side*1.1,1.36,'#8e9a70')
      blossom(c,0,-299,1.33,'#c37862')
    }
    if(i%4===2) sprig(c,0,-260,0,1.33,'#c4a36b')
  }
  for(let i=0;i<12;i++) {
    c.rotate(Math.PI/6)
    stitch(c,0,-141,32,87,'#d9ba89')
    stitch(c,0,-133,25,75,'#b6b68a')
    stitch(c,0,-148,3,53,'#f4d8a5')
    c.rotate(Math.PI/12)
    blossom(c,0,-191,1.14,'#c98167')
    c.rotate(-Math.PI/12)
  }
  blossom(c,0,0,4.3,'#b56955')
  blossom(c,0,0,2.6,'#f7dfb1')
  c.resetTransform()
  c.globalCompositeOperation='source-atop'
  flecks(c,60000,4)
  c.fillStyle='#6e4b2915'
  for(let i=0;i<700;i+=4)c.fillRect(0,i,1024,2)
}
export function flatPrint(parent:T.Object3D, material:T.MeshStandardMaterial, x:number,y:number,z:number,w:number,d:number) {
  const face=new T.Mesh(new T.PlaneGeometry(w,d),material)
  material.transparent=true
  material.depthWrite=false
  face.rotation.x=-Math.PI/2
  face.position.set(x,y,z)
  face.receiveShadow=true
  parent.add(face)
  return face
}
export function salonRug(parent:T.Object3D, x=.37, y=.009, z=1.01) {
  const rug=flatPrint(parent,canvasMaterial(1024,700,print),x,y,z,4.14,2.87)
  rug.renderOrder=1
  return rug
}
export function rugs(scene:T.Scene) {
  salonRug(scene)
  const welcome=canvasMaterial(256,320,c=>{
    c.fillStyle='#566452'
    c.fillRect(0,0,256,320)
    c.strokeStyle='#e0c694'
    c.lineWidth=5
    c.strokeRect(10,10,236,300)
    c.lineWidth=2
    c.strokeRect(19,19,218,282)
    for (const side of [-1,1]) {
      sprig(c,128,160,side*.5,1.25,'#bbbf87')
      blossom(c,128,160+side*89,1.25,'#f5cf97')
    }
    c.translate(128,164)
    c.rotate(Math.PI/2)
    c.fillStyle='#fff0ce'
    c.font='italic 65px Georgia'
    c.textAlign='center'
    c.fillText('élan',0,20)
    c.resetTransform()
    flecks(c,4800,3)
  })
  flatPrint(scene,welcome,-4.11,.043,1.26,1.14,1.5)
}
