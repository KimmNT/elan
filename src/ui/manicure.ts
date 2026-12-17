import type { Design } from '../game/api.ts'
import { recolor, stepsFor, supplies } from '../content/recipes.ts'
import { detailBench } from './detail.ts'
import { renderArt } from './art.ts'

type Point = { x: number; y: number }
type Stroke = Point[]
// Nail outlines in the native coordinates of the work surface. The thumb leans right.
const nails = [
  [597,556,40,'M578 552 Q581 513 601 518 Q623 518 615 558 Q611 598 591 595 Q572 594 578 552Z'],
  [699,644,48,'M675 640 Q677 594 702 598 Q729 598 721 648 Q719 693 694 691 Q670 691 675 640Z'],
  [810,672,51,'M785 666 Q785 623 811 623 Q837 623 836 666 Q836 722 810 720 Q783 722 785 666Z'],
  [933,651,49,'M909 648 Q907 604 932 604 Q957 602 958 646 Q960 698 935 698 Q909 699 909 648Z'],
  [1061,481,42,'M1041 482 Q1030 439 1055 437 Q1077 435 1081 477 Q1088 528 1077 526 Q1050 524 1041 482Z']
] as const

function distance(a: Point,b: Point) { return Math.hypot(b.x-a.x,b.y-a.y) }

function line(ctx: CanvasRenderingContext2D, points: Stroke, width: number) {
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (const p of points) ctx.lineTo(p.x,p.y)
  ctx.stroke()
}

// Rasterize a small patch only on release. Repainting covered pixels earns nothing extra.
function measure(i: number, strokes: Stroke[]) {
  if (!strokes.length) return { coverage: 0, score: 0 }
  const [x,y,w,d] = nails[i]
  const patch = document.createElement('canvas')
  patch.width = 144
  patch.height = 180
  const c = patch.getContext('2d', {willReadFrequently:true})!
  c.translate(72-x,90-y)
  const outline = new Path2D(d)
  c.fill(outline)
  const pixels = () => c.getImageData(0,0,144,180).data
  const mask = pixels()
  c.clearRect(x-72,y-90,144,180)
  let length = 0, down = 0, spill = 0
  for (const stroke of strokes) {
    line(c,stroke,w * .88)
    for (let k=1; k<stroke.length; k++) {
      const p = stroke[k], last = stroke[k-1]
      const travel = distance(last,p)
      length += travel
      down += Math.max(0,p.y-last.y)
      // Only count the part of a drag that crosses the edge, with some brush tolerance.
      const steps = Math.ceil(travel / 3)
      for (let j=1; j<=steps; j++) {
        const px = last.x + (p.x-last.x)*j/steps
        const py = last.y + (p.y-last.y)*j/steps
        c.lineWidth = 12
        if (!c.isPointInPath(outline,px-x+72,py-y+90) && !c.isPointInStroke(outline,px-x+72,py-y+90)) spill += travel / steps
      }
    }
  }
  const paint = pixels()
  let area = 0, covered = 0
  for (let p=3; p<mask.length; p+=4) {
    area += mask[p]
    covered += mask[p]*paint[p]/255
  }
  const coverage = covered / area
  const score = coverage ? coverage*70 + 20*Math.max(0,1-spill/55) + 10*down/Math.max(length,1) : 0
  return { coverage, score }
}

export function paint(start: Design, done: (quality:number, result:Design)=>void,
  original = start, change?: (color:string)=>boolean) {
  // Only the local working copy changes. The confirmed request remains available for comparison.
  const design = { ...start }
  const get = (id:string) => document.getElementById(id)!
  const canvas = get('polish') as HTMLCanvasElement
  const ctx = canvas.getContext('2d')!
  const finish = get('finish') as HTMLButtonElement
  const undo = get('undo') as HTMLButtonElement
  const clean = get('clean') as HTMLButtonElement
  const strokes: Stroke[][] = nails.map(()=>[])
  let history: number[] = []
  const scores = nails.map((_,i)=>measure(i,[]))
  let current = 0, quality = 0
  const layers=stepsFor(design)
  const all=design.id.startsWith('recipe-')
  const detail=detailBench(design,()=>{
    draw()
    get('quality').textContent='5 / 5 nails · '+(quality-detail.penalty())+'%'
    finish.textContent='Finish set'
  })
  const shades=get('shades')
  get('repeat').textContent=all?'Applies to all five':'Applies to two accents'
  get('detail').hidden=true
  clean.hidden=false
  shades.hidden=false
  const title = document.createElement('b')
  const palette = document.createElement('div')
  palette.className = 'palette'
  const custom = document.createElement('input')
  custom.type = 'color'
  const label = document.createElement('label')
  label.append(custom,'Mix a color')
  const note = document.createElement('small')
  shades.replaceChildren(title,palette,label,note)
  function showShade() {
    title.textContent = design.shade
    custom.value = design.color
    for (const button of palette.querySelectorAll('button')) {
      button.setAttribute('aria-pressed',String(button.value === design.color))
    }
    note.textContent = (change ? 'Requested' : 'Original') + ' · ' + original.shade +
      (change && design.color !== original.color ? ' · A different shade can lower the tip and art fee.' : '')
  }
  function select(color:string) {
    if (drag || detail.active() || (change && !change(color))) return
    Object.assign(design,recolor(original,color))
    showShade()
    draw()
  }
  const colors = new Map([[original.color,original.shade]])
  for (const item of supplies) if (item.color) colors.set(item.color,item.name)
  for (const [color,name] of colors) {
    const button = document.createElement('button')
    button.style.setProperty('--shade',color)
    button.title = name
    button.value = color
    button.setAttribute('aria-label',name)
    button.onclick = () => select(color)
    palette.append(button)
  }
  custom.onchange = () => select(custom.value)
  showShade()
  let drag: {id:number; points:Stroke} | null = null
  const point = (e:PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return {x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height}
  }
  const nearest = (p:Point) => nails.findIndex(([x,y]) => Math.hypot((p.x-x)/50,(p.y-y)/79)<1)
  const ready = (i:number)=>scores[i].coverage>=.66

  function draw(cursor?:Point) {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    nails.forEach(([x,y,w,d],i)=>{
      const path = new Path2D(d)
      ctx.save()
      ctx.clip(path)
      const shine = ctx.createLinearGradient(x-w/2,y,x+w/2,y)
      shine.addColorStop(0,'#300f124d')
      shine.addColorStop(.33,'#ffffff00')
      shine.addColorStop(.54,'#fff9ea16')
      shine.addColorStop(.64,'#fff9ea68')
      shine.addColorStop(.71,'#fff9ea38')
      shine.addColorStop(.85,'#fffcf000')
      shine.addColorStop(1,'#42101038')
      const marks = i===current && drag ? [...strokes[i],drag.points] : strokes[i]
      ctx.strokeStyle = design.color
      for (const stroke of marks) line(ctx,stroke,w*.88)
      ctx.fillStyle = shine
      ctx.fill(path)
      if (detail.active() && (all || i===1 || i===3)) {
        ctx.save()
        ctx.translate(x,y)
        ctx.rotate([.14,.07,0,-.03,-.23][i])
        ctx.scale(w/116,(i===0?80:98)/208)
        ctx.translate(-60,-105)
        renderArt(ctx,detail.marks,design.color)
        ctx.restore()
      }
      ctx.restore()
      if (!ready(i) && !drag) {
        ctx.strokeStyle = '#fffae3b0'
        ctx.lineWidth = 2
        ctx.stroke(path)
      }
      const py = y+75
      ctx.beginPath()
      ctx.arc(x,py,14,0,2*Math.PI)
      ctx.fillStyle = ready(i) ? '#414d3d' : '#332b25b8'
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = '#ffebc1'
      ctx.beginPath()
      ctx.arc(x,py,14,-Math.PI/2,2*Math.PI*scores[i].coverage-Math.PI/2)
      ctx.stroke()
      ctx.textAlign='center'
      ctx.fillStyle='white'
      ctx.font='bold 18px sans-serif'
      ctx.fillText(ready(i)?'✓':'↓',x,py+6)
    })
    if (cursor && (drag || nearest(cursor)>=0)) {
      ctx.save()
      ctx.translate(cursor.x,cursor.y)
      ctx.rotate(-.2)
      const gradient = ctx.createLinearGradient(-18,0,18,0)
      gradient.addColorStop(0,'#211c1a')
      gradient.addColorStop(.6,'#72665d')
      gradient.addColorStop(1,'#302521')
      ctx.fillStyle=gradient
      ctx.shadowColor='#2917245a'
      ctx.shadowBlur=9
      ctx.shadowOffsetX=5
      ctx.fillRect(-6,18,12,67)
      ctx.beginPath()
      ctx.roundRect(-18,65,36,125,9)
      ctx.fill()
      ctx.shadowColor='transparent'
      const collar=ctx.createLinearGradient(-18,0,18,0)
      collar.addColorStop(0,'#986539')
      collar.addColorStop(.34,'#ffe8b0')
      collar.addColorStop(.65,'#c68f52')
      collar.addColorStop(1,'#774d30')
      ctx.fillStyle=collar
      ctx.fillRect(-18,78,36,8)
      ctx.fillRect(-18,89,36,2)
      ctx.textAlign='center'
      ctx.font='italic 24px Georgia'
      ctx.fillText('é',0,129)
      ctx.fillStyle=design.color
      ctx.fill(new Path2D('M-16 0 Q0 -6 16 0 L6 32 H-6Z'))
      for (let j=-14;j<16;j+=3) {
        ctx.strokeStyle='#33131955'
        line(ctx,[{x:j,y:2},{x:j*.35,y:31}],1)
      }
      ctx.restore()
    }
  }

  function refresh() {
    scores[current] = measure(current,strokes[current])
    const count = nails.filter((_,i)=>ready(i)).length
    quality = Math.round(scores.reduce((sum,n)=>sum+n.score,0)/5)
    finish.disabled = count!==5 || !!drag
    finish.textContent=layers.length?'Add details':'Finish set'
    clean.disabled = !strokes[current].length
    undo.disabled = !history.length
    get('quality').textContent = count+' / 5 nails'+(count?'  ·  '+quality+'%':'')
    get('guide').textContent = count===5 ? 'All five painted' : 'Drag down each nail ↓'
    draw()
  }

  canvas.onpointerdown = e=>{
    if (drag || e.button!==0 || detail.active()) return
    const p = point(e)
    const i = nearest(p)
    if (i<0) return
    current = i
    canvas.setPointerCapture(e.pointerId)
    drag = {id:e.pointerId,points:[p]}
    draw(p)
  }
  canvas.onpointermove = e=>{
    if(detail.active()){canvas.style.cursor='default';return}
    const p = point(e)
    if (drag && e.pointerId===drag.id) drag.points.push(p)
    canvas.style.cursor = drag || nearest(p)>=0 ? 'none':'default'
    draw(p)
  }
  canvas.onpointerleave = ()=>{if(!drag) draw()}
  canvas.onpointerup = e=>{
    if (!drag || drag.id!==e.pointerId) return
    drag.points.push(point(e))
    if (drag.points.some(p=>distance(p,drag!.points[0])>3)) {
      strokes[current].push(drag.points)
      history.push(current)
    }
    drag = null
    refresh()
    draw(point(e))
  }
  canvas.onpointercancel = canvas.onlostpointercapture = e=>{
    if (drag?.id===e.pointerId) { drag=null; refresh() }
  }
  undo.onclick = ()=>{
    if (detail.active()) return detail.undo()
    if (!history.length || drag) return
    current = history.pop()!
    strokes[current].pop()
    refresh()
  }
  clean.onclick = ()=>{
    if (drag) return
    strokes[current]=[]
    history=history.filter(i=>i!==current)
    refresh()
  }
  finish.onclick = ()=>{
    if (finish.disabled || drag) return
    if (!detail.complete()) return detail.open()
    finish.disabled=true
    done(Math.max(0,quality-detail.penalty()), design)
  }
  refresh()
}
