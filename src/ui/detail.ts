import { toolPicture } from './pictures.ts'
import type { Design } from '../game/api.ts'
import { formula, moves, stepsFor, type Move } from '../content/recipes.ts'
import { t, tn } from '../i18n/index.ts'
import { drawTip, nailPath, place, showGuide, strokeFits, taps, type Mark, type Point } from './art.ts'

const get=(id:string)=>document.getElementById(id)!

// Work on an enlarged nail. The same ordered marks drive the preview and the final hand.
export function detailBench(design:Design, repaint:()=>void) {
  const steps=stepsFor(design)
  const marks:Mark[]=[]
  const canvas=get('tip') as HTMLCanvasElement
  const c=canvas.getContext('2d')!
  const rack=get('toolRack')
  const undo=get('undo') as HTMLButtonElement
  const finish=get('finish') as HTMLButtonElement
  let active=false, selected:Move|undefined, drag:number|undefined, mistakes=0
  let points:Point[]=[]
  const current=()=>steps[marks.length]
  const note=(text:string)=>{get('instruction').textContent=text}
  const complete=()=>marks.length===steps.length
  const getPoint=(e:PointerEvent)=>{
    const r=canvas.getBoundingClientRect()
    return {x:(e.clientX-r.left)*120/r.width,y:(e.clientY-r.top)*210/r.height}
  }
  function draw() {
    c.setTransform(3,0,0,3,0,0)
    c.clearRect(0,0,120,210)
    const m=current()
    const pending=m && points.length ? [{move:m,points}] : []
    drawTip(c,design.color,[...marks,...pending])
    if(m && selected===m) showGuide(c,m,points)
  }
  function refresh(){
    const m=current()
    const ready=complete()
    get('layer').textContent=ready?t('Design complete'):t('Layer {n} of {total}',{n:marks.length+1,total:steps.length})
    note(t(ready?'Check the finished hand, then finish the set.':selected?moves[m][1]:'Choose the next tool. Open Recipe for a hint.'))
    get('applied').textContent=tn([design.shade,...marks.map(a=>moves[a.move][0])].join(' → '))
    rack.querySelectorAll<HTMLButtonElement>('button').forEach(b=>{
      b.disabled=ready
      b.setAttribute('aria-pressed',String(b.dataset.tool===selected))
    })
    canvas.style.cursor=selected?'crosshair':'default'
    get('guide').textContent=t(ready?'All layers complete':'Detail view · follow the guides')
    finish.disabled=!ready
    undo.disabled=!marks.length && !points.length
    draw()
    repaint()
  }
  function commit(){
    marks.push({move:current(),points})
    points=[]
    selected=undefined
    refresh()
  }
  function choose(m:Move){
    if (drag!==undefined || complete()) return
    if(m!==current()){
      // A misplaced layer has a small cost but never consumes stock or locks the order.
      mistakes=Math.min(mistakes+1,5)
      note(t('Wrong order. Check Recipe and try again. −{n} points so far.',{n:mistakes*2}))
      repaint()
      return
    }
    selected=m
    if(m==='cure')commit()
    else refresh()
  }
  function open(){
    active=true
    get('detail').hidden=false
    get('clean').hidden=true
    get('shades').hidden=true
    get('instructions').textContent=tn(formula(design))
    get('instructions').hidden=true
    get('hint').setAttribute('aria-expanded','false')
    get('hint').onclick=()=>{
      const info=get('instructions')
      info.hidden=!info.hidden
      get('hint').setAttribute('aria-expanded',String(!info.hidden))
    }
    rack.replaceChildren()
    const options=new Set<Move>([...steps,'cure','gloss','dot'])
    const choices=[...options].sort((a,b)=>t(moves[a][0]).localeCompare(t(moves[b][0])))
    for(const move of choices){
      const b=document.createElement('button')
      b.dataset.tool=move
      b.append(toolPicture(move),t(moves[move][0]))
      b.onclick=()=>choose(move)
      rack.append(b)
    }
    refresh()
  }
  canvas.onpointerdown=e=>{
    if(!selected || drag!==undefined || e.button!==0) return
    const pt=getPoint(e)
    if(!c.isPointInPath(nailPath,pt.x*3,pt.y*3)) return
    drag=e.pointerId
    canvas.setPointerCapture(e.pointerId)
    if(!taps(selected))points=[pt]
  }
  canvas.onpointermove=e=>{
    if(e.pointerId===drag && selected && !taps(selected)){
      points.push(getPoint(e))
      draw()
    }
  }
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag || !selected) return
    drag=undefined
    const pt=getPoint(e)
    if(taps(selected)){
      if(!c.isPointInPath(nailPath,pt.x*3,pt.y*3)|| !place(selected,points,pt)){
        note(t('Aim inside an empty guide or choose a clear spot.'))
        return
      }
      if(points.length===taps(selected))commit()
      else refresh()
    }else{
      points.push(pt)
      if(strokeFits(selected,points))commit()
      else {
        points=[]
        draw()
        note(t('Try again. {step}.',{step:t(moves[selected][1])}))
      }
    }
  }
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(e.pointerId!==drag)return
    drag=undefined
    if(selected && !taps(selected))points=[]
    refresh()
  }
  return {
    marks,open,complete,active:()=>active,penalty:()=>mistakes*2,
    undo(){
      if(drag!==undefined)return
      if(points.length)points.pop()
      else {marks.pop();selected=undefined}
      refresh()
    }
  }
}
