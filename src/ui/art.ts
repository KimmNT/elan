import type { Move } from '../content/recipes.ts'

export type Point={x:number;y:number}
export type Mark={move:Move;points:Point[]}
const p=(x:number,y:number)=>({x,y})
const centre=[p(60,105)]
export const guides:Partial<Record<Move,Point[]>>={
  dot:centre,heart:centre,aura:centre,star:centre,bow:centre,pad:[p(60,125)],
  toes:[p(34,94),p(60,78),p(86,94)],
  daisy:Array.from({length:5},(_,i)=>p(60+31*Math.sin(i*Math.PI*.4),105-31*Math.cos(i*Math.PI*.4))),
  check:[p(20,38),p(100,38),p(60,83),p(20,128),p(100,128),p(60,173)]
}
const scatter:Move[]=['bath','spots','float','leopard','gem','rain']
const shapes:Partial<Record<Move,Point[]>>={
  stripe:[p(20,52),p(100,158)],slash:[p(20,52),p(100,158)],
  french:[p(7,145),p(35,163),p(60,168),p(85,163),p(113,145)],
  micro:[p(21,166),p(35,186),p(60,197),p(85,186),p(99,166)],
  swirl:[p(30,25),p(72,68),p(38,145),p(90,180)],
  vein:[p(25,20),p(50,72),p(39,90),p(84,133),p(72,184)],
  line:[p(38,35),p(38,160)],metal:[p(28,24),p(70,73),p(45,121),p(80,180)],
  clay:[p(20,43),p(80,85),p(39,132),p(80,175)]
}
export const nailPath=new Path2D('M3 97 Q3 2 60 2 Q117 2 117 97 Q117 208 60 208 Q3 208 3 97Z')
export const taps=(m:Move)=>guides[m]?.length ?? (scatter.includes(m)?3:0)
const rub=(m:Move)=>['chrome','pearl','soap'].includes(m)
const up=(m:Move)=>m==='glitter'||m==='fade'
export function example(m:Move):Point[] {
  if (guides[m]) return guides[m]!
  if (scatter.includes(m)) return [p(40,60),p(80,105),p(43,150)]
  if (shapes[m]) return shapes[m]!
  if (rub(m)) return [p(20,60),p(95,88),p(20,117),p(95,150)]
  return up(m)?[p(60,178),p(60,42)]:[p(60,30),p(60,185)]
}

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export function place(m:Move,pts:Point[],at:Point) {
  const targets=guides[m]
  if (targets) {
    const hit=targets.find(t=>distance(t,at)<19 && !pts.some(v=>distance(t,v)<19))
    if (!hit) return false
    pts.push(m==='check'?hit:at)
  } else {
    if (pts.some(t=>distance(t,at)<26)) return false
    pts.push(at)
  }
  return true
}

export function strokeFits(m:Move,pts:Point[]) {
  if (pts.length<2) return false
  const a=pts[0],b=pts.at(-1)!
  if (rub(m)) {
    let left=0,right=0
    pts.slice(1).forEach((v,i)=>{const dx=v.x-pts[i].x;if(dx>0)right+=dx;else left-=dx})
    return left>42 && right>42
  }
  if (shapes[m]) {
    // Follow the landmarks in sequence. Sample long segments, even for fast pointer input.
    const path=shapes[m]!
    const tolerance=m==='micro'?15:24
    let n=0
    for(let i=1;i<pts.length;i++){
      const start=pts[i-1],end=pts[i],steps=Math.ceil(distance(start,end)/4)
      for(let j=0;j<=steps && n<path.length;j++){
        const f=j/Math.max(steps,1)
        if (distance(path[n],p(start.x+(end.x-start.x)*f,start.y+(end.y-start.y)*f))<tolerance)n++
      }
    }
    return n===path.length
  }
  return up(m)?a.y>137 && b.y<70:a.y<70 && b.y>137
}

type C=CanvasRenderingContext2D
function circle(c:C,x:number,y:number,r:number,color:string){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
}
function path(c:C,pts:Point[],color:string,width:number) {
  if(!pts.length)return
  c.beginPath()
  c.moveTo(pts[0].x,pts[0].y)
  for (const v of pts.slice(1)) c.lineTo(v.x,v.y)
  c.strokeStyle=color;c.lineWidth=width;c.lineCap=c.lineJoin='round';c.stroke()
}
function symbol(c:C,text:string,x:number,y:number,size:number,color:string) {
  c.fillStyle=color;c.font='bold '+size+'px Georgia, serif';c.textAlign='center';c.textBaseline='middle'
  c.fillText(text,x,y)
}

export function showGuide(c:C,m:Move,pts:Point[]){
  if(m==='cure')return
  c.save()
  if(guides[m]){
    for(const v of guides[m]!)if(!pts.some(q=>distance(q,v)<19)){
      circle(c,v.x,v.y,11,'#39262cbf')
      c.strokeStyle='white';c.lineWidth=2;c.stroke()
    }
  }else if(!taps(m)){
    const guide=example(m)
    c.setLineDash([4,4]);path(c,guide,'#48392e9e',3);path(c,guide,'#fff9e9',1.5)
    circle(c,guide[0].x,guide[0].y,5,'#fff9e9')
  }
  c.restore()
}

// All designs are painted in the same local coordinates for the rack, detail view and final hand.
export function renderArt(c:C,marks:Mark[],base:string) {
  const white='#fff7e4', ink='#37242c'
  c.save()
  for (const {move:m,points:pts} of marks) {
    const first=pts[0],last=pts.at(-1)
    if (m==='cure'||!first||!last) continue
    c.save()
    switch (m) {
      case 'stripe':{
        const angle=Math.atan2(last.y-first.y,last.x-first.x)
        const dx=Math.sin(angle)*49,dy=-Math.cos(angle)*49
        const g=c.createLinearGradient(60-dx,105-dy,60+dx,105+dy)
        const stripe = base === '#28574f' ? ['#132728','#346954','#c7ffd8','#518771','#0a312f']
          : ['#0c021880',base,'#fffcef',base,'#0c021880']
        stripe.forEach((v,i)=>g.addColorStop(i/4,v))
        c.fillStyle=g;c.fillRect(0,0,120,210)
        break
      }
      case 'french':case 'micro':
        path(c,pts,white,m==='micro'?5:12)
        if(m==='french'){
          c.lineTo(124,220);c.lineTo(-4,220);c.closePath();c.fillStyle=white;c.fill()
        }
        break
      case 'line':case 'swirl':case 'vein':case 'slash':case 'metal':case 'clay':
        if(m==='metal'||m==='clay'){
          path(c,pts,'#382a3866',30);path(c,pts,m==='metal'?'#9a9aaa':'#f9d8db',24)
          c.translate(-4,-2);path(c,pts,'#fffef4',6)
        }else path(c,pts,m==='slash'||m==='vein'?ink:white,m==='swirl'?11:m==='slash'?17:4)
        break
      case 'pearl':case 'chrome':case 'gloss':case 'soap':case 'jelly':case 'fade':case 'bloom':{
        const g=m==='fade'?c.createLinearGradient(0,15,0,185):c.createLinearGradient(0,0,120,0)
        const colors=m==='chrome'?['#49465b','#fff','#74758b','#343340','#eeeffa','#66667d']
          :m==='pearl'?['#bc9ef859','#fff9ebcf','#c4ffff85','#e7a4df5e']
          :m==='fade'?['#fff5ed00','#ffeadd77','#fff8ed']
          :m==='jelly'?[base+'66',base+'33',base+'66']
          :m==='soap'?['#fff4e969','#fffef499','#fcf4ff55']
          :['#ffffff00','#fffffc88','#ffffff00','#ffffff12','#ffffff00']
        colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
        c.fillStyle=g;c.fillRect(0,0,120,210)
        if(m==='chrome'&&marks.some(a=>a.move==='metal')){
          const raised=marks.find(a=>a.move==='metal')!.points
          path(c,raised,'#4a4558',24);path(c,raised,'#b0b0c5',19);c.translate(-4,0);path(c,raised,white,5)
        }
        break
      }
      case 'matte': c.fillStyle='#98838452';c.fillRect(0,0,120,210);break
      case 'glitter':
        for(let j=0;j<80;j++) circle(c,(j*79)%123,207-(j*j*7%163),1+j%3,j%2?white:'#e4c386')
        break
      default:
        for(const {x,y} of pts) {
          switch(m) {
            case 'pad':case 'toes':case 'dot':case 'daisy':
              circle(c,x,y,m==='pad'?20:m==='daisy'?13:10,white)
              if(m==='daisy')circle(c,60,105,12,'#edbc5a')
              break
            case 'bath':symbol(c,'✿',x,y,34,'#b87595');break
            case 'star':symbol(c,'★',x,y,60,'#fce694');break
            case 'heart':symbol(c,'♥',x,y,65,'#ffedf3');break
            case 'rain':circle(c,x,y,12,'#badcee');circle(c,x-3,y-4,4,white);break
            case 'check':c.fillStyle=white;c.fillRect(x-20,y-23,40,46);break
            case 'aura':case 'float':{
              const r=m==='aura'?70:33,g=c.createRadialGradient(x,y,2,x,y,r)
              g.addColorStop(0,m==='aura'?'#ff709e':'#932655');g.addColorStop(1,'#b44a7300')
              c.fillStyle=g;c.fillRect(0,0,120,210);break
            }
            case 'spots':circle(c,x,y,20,'#612811be');circle(c,x+5,y+4,13,'#381c13');break
            case 'leopard':
              circle(c,x,y,14,'#75331c88');c.beginPath();c.arc(x,y,15,.1,4.9)
              c.strokeStyle=ink;c.lineWidth=6;c.stroke();break
            case 'bow':
              for(const side of [-1,1]){
                path(c,[p(x,y),p(x+side*21,y+27)],'#f6c2ce',9)
                c.beginPath();c.ellipse(x+side*18,y-5,17,13,side*-.3,0,Math.PI*2)
                c.fillStyle='#fff4ed';c.fill();c.strokeStyle='#bf788c';c.lineWidth=2;c.stroke()
              }
              circle(c,x,y,8,'#cc7994');break
            case 'gem':
              circle(c,x,y,14,'#9e7b4e');circle(c,x,y,11,'#dbf4ff');symbol(c,'✦',x,y,22,'#8a8db7');break
          }
        }
    }
    c.restore()
  }
  c.restore()
}
export function drawTip(c:C,base:string,marks:Mark[]) {
  c.save()
  c.clip(nailPath)
  c.fillStyle=base;c.fillRect(0,0,120,210)
  const g=c.createLinearGradient(0,0,120,0)
  g.addColorStop(0,'#39222555');g.addColorStop(.3,'#ffffff39');g.addColorStop(.7,'#ffffff00');g.addColorStop(1,'#2a132637')
  c.fillStyle=g;c.fillRect(0,0,120,210)
  renderArt(c,marks,base)
  c.restore()
}
