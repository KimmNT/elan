import { asDesign, formula, hasRecipe, recipes, stock, stocked, supplies, stepsFor, type Move } from '../content/recipes.ts'
import { decorView, bindDecor, type DecorType } from './decor.ts'
import { handles } from '../content/handles.ts'
import { brushPicture } from './brushes.ts'
import { accounts, bindAccounts } from './accounts.ts'
import { bills, payroll } from '../game/studio.ts'
import { shop } from '../game/salon.ts'
import { recommendations } from '../content/salon.ts'
import type { Design, SalonGame } from '../game/api.ts'
import { shopImage } from '../world/index.ts'
import { iconLabel, toolPicture } from './pictures.ts'
import { drawTip, example } from './art.ts'
import { openFashion } from './wardrobe.ts'

type Tab='Polish colors'|'Nail art'|'Equipment'|'Brushes'|'Fashion'|'Décor'|'Salon Update'|'Bills'|'Storage'|'Recipes'
type ReturnFn=()=>void
type PracticeFn=(design:Design,back:ReturnFn)=>void
const dialog=document.querySelector('dialog')!
const tabs:Tab[]=['Polish colors','Nail art','Equipment','Brushes','Fashion','Salon Update','Décor','Storage','Recipes','Bills']
const sample=recommendations(['Cats'],'Christmas')[2]
const styles=[sample,...recipes.map(r=>asDesign(r))]
const samples:Record<string,Move>={
  white:'french', spark:'glitter',petals:'bath',silver:'chrome',glaze:'pearl',bloom:'float',
  clay:'clay',gem:'gem',bow:'bow',star:'star',matte:'matte',glass:'gloss',
  dot:'dot',light:'cure',liner:'swirl',sponge:'fade',buff:'soap',magnet:'stripe',pick:'gem'
}
const recipeOf=(d:Design)=>recipes.find(r=>'recipe-'+r.id===d.id)
const preview=(d:Design)=>'<canvas width="192" height="336" data-sample="'+d.id+'" aria-label="'+d.name+' sample"></canvas>'
export function drawSamples(){
  for(const canvas of dialog.querySelectorAll<HTMLCanvasElement>('[data-art]')){
    const move=samples[canvas.dataset.art!]
    const c=canvas.getContext('2d')!
    c.scale(.8,.8)
    drawTip(c,'#c18c94',[{move,points:example(move)}])
  }
  for(const canvas of dialog.querySelectorAll<HTMLCanvasElement>('[data-sample]')){
    const d=styles.find(d=>d.id===canvas.dataset.sample)!
    const c=canvas.getContext('2d')!
    c.scale(1.6,1.6)
    drawTip(c,d.color,stepsFor(d).map(move=>({move,points:example(move)})))
  }
}

export function shopPanel(game:SalonGame,initial:Tab,back:ReturnFn,practice:PracticeFn,focus?:DecorType) {
  let type=focus
  const s=game.state
  let tab=initial, category='All', scroll=0
  const shelf=()=>dialog.querySelector<HTMLElement>('.shelf')!
  function on(selector:string,fn:(button:HTMLButtonElement)=>void){
    dialog.querySelectorAll<HTMLButtonElement>(selector).forEach(b=>b.onclick=()=>fn(b))
  }
  function redraw(){scroll=shelf().scrollTop;render()}
  function product(id:string,title:string,description:string,controls:string){
    const image=shopImage(id)
    return '<article class="product">'+(image?'<img alt="'+title+'" src="'+image+'">':'')+
      '<div><b>'+title+'</b><small>'+description+'</small>'+controls+'</div></article>'
  }
  function salon(){
    const senior=s.owned.includes('senior')
    const hired=s.owned.includes('tech')
    const busy=s.guests.some(g=>g.location==='station'&&g.staff)
    const juniorPrice=shop.find(i=>i.id==='tech')!.price
    const cards=shop.filter(i=>['tech','senior','desk','speed'].includes(i.id)).map(item=>{
      const id=item.id
      const promotion=id==='senior'&&hired&&!senior
      const price=item.price-(promotion?juniorPrice:0)
      const reason=item.level>s.level?'Unlocks at level '+item.level:
        promotion&&busy?'Wait until this appointment ends':price>s.cash?'Need '+(price-s.cash)+' more coins':''
      const wage=id==='tech'?payroll.junior:id==='senior'?payroll.senior:null
      const note=wage?' Daily pay · '+wage.base+' + '+wage.perJob+' per set.':''
      const action=s.owned.includes(id)?'<span class="equipped">'+(id==='tech'&&senior?'Upgraded':'In use')+'</span>':
        '<button class="primary" data-buy="'+id+'" '+(reason?'disabled':'')+'>'+
        (promotion?'Promote':wage?'Hire':'Buy')+' · '+price+' coins</button>'+(reason?'<small>'+reason+'</small>':'')
      return product(id==='senior'?'tech':id,id==='desk'?'Second station':item.name,
        item.description+note+(id==='desk'?' Rent becomes 120 per day.':''),action)
    })
    return '<p class="rack-note">One technician handles direct requests in turn. For advice, choose a set and assign it to an idle technician. Hiring or promotion changes today’s wages.</p>'+
      '<div class="products">'+cards.join('')+'</div>'
  }
  function content(){
    switch(tab){
      case 'Fashion': return ''
      case 'Salon Update':return salon()
      case 'Décor':return decorView(game,type)
      case 'Bills':return accounts(s)
      case 'Recipes':return book()
      case 'Brushes':return brushes()
      default:return storage()
    }
  }
  function brushes(){
    return '<p class="rack-note">Decorate the handle of the brush you paint with. Switch between owned handles here or at the manicure table.</p>'+
      '<div class="stock brushes">'+handles.map(h=>{
        const owned=!h.price||s.handles.includes(h.id)
        const reason=h.level>s.level?'Unlocks at level '+h.level:h.price>s.cash?'Need '+(h.price-s.cash)+' more coins':''
        const control=s.handle===h.id?'<span class="equipped">In use</span>':
          owned?'<button data-handle-use="'+h.id+'">Use</button>':
          '<button data-handle-buy="'+h.id+'" aria-label="Buy '+h.name+' for '+h.price+' coins" '+(reason?'disabled':'')+'>'+h.price+' coins</button>'+
          (reason?'<small>'+reason+'</small>':'')
        return '<article><canvas data-brush="'+h.id+'" width="48" height="159" aria-label="'+h.name+' handle"></canvas>'+
          '<div><small>Brush handle</small><b>'+h.name+'</b><small>'+h.description+'</small></div>'+control+'</article>'
      }).join('')+'</div>'
  }
  function price(id:string){
    const item=stock(id)
    return '<button data-supply="'+id+'" '+(s.cash<item.price?'disabled':'')+'>Buy '+item.name+' · '+item.price+'</button>'
  }
  function storage(){
    const list=supplies.filter(item=>tab==='Storage'?stocked(item.id,s.supplies) && (category==='All'||category===item.kind)
      :item.kind===(tab==='Polish colors'?'Polish':tab==='Nail art'?'Art':'Tools'))
    return '<p class="rack-note">Buy once and reuse on any set. Basic walk-in shades and event materials come with the salon.</p>'+
      '<div class="stock">'+list.map(item=>{
        const held=stocked(item.id,s.supplies)
        const icon=item.color?'<i class="bottle" style="--shade:'+item.color+'"></i>':item.kind==='Tools'?toolPicture(samples[item.id]).outerHTML:'<canvas width="96" height="168" data-art="'+item.id+'" aria-label="Example effect"></canvas>'
        return '<article>'+icon+'<div><small>'+item.kind+'</small><b>'+item.name+'</b></div>'+
          (held?'<span class="equipped">'+(item.price?'Owned':'Starter')+'</span>':
            '<button data-supply="'+item.id+'" aria-label="Buy '+item.name+' for '+item.price+' coins" '+(s.cash<item.price?'disabled':'')+'>'+item.price+' coins</button>')+'</article>'
      }).join('')+'</div>'
  }
  function book(){
    const list=styles.filter(d=>category==='All'||recipeOf(d)?.group===category||(category==='Ready'&&(!recipeOf(d)||hasRecipe(recipeOf(d)!.id,s.supplies))))
    return '<p class="rack-note">Practice with samples for free. Stock the missing items to offer a specialty during a direct consultation.</p>'+
      '<div class="book">'+list.map(d=>{
        const r=recipeOf(d)
        const needs=r?.needs??['ice','light','dot','white','glass']
        const missing=needs.filter(id=>!stocked(id,s.supplies))
        return '<article>'+preview(d)+'<div><b>'+d.name+'</b><small>'+formula(d)+'</small>'+
          '<details><summary>'+(missing.length?missing.length+' missing':'Kit ready')+' · supplies</summary><small>'+needs.map(id=>stock(id).name).join(', ')+'</small></details>'+
          '<div class="purchases">'+missing.map(price).join('')+'</div></div><button class="primary" data-practice="'+d.id+'">Practice</button></article>'
      }).join('')+'</div>'
  }
  function render(){
    const filters=tab==='Storage'?['All','Polish','Art','Tools']:tab==='Recipes'?['All','Ready',...new Set(recipes.map(r=>r.group))]:[]
    dialog.className=tab==='Fashion'?'catalog fashion':'catalog'
    dialog.innerHTML='<div class="shop-top"><div><span class="label">élan · Level '+s.level+'</span><h1 id="title">Salon computer</h1></div><div id="wallet">'+s.cash+' coins<small>'+bills(s).total+' due</small></div><button id="shopBack">'+iconLabel('Back')+'</button></div>'+
      '<div class="shop-tabs">'+tabs.map(t=>'<button data-tab="'+t+'" aria-pressed="'+(t===tab)+'">'+iconLabel(t)+'</button>').join('')+
      (filters.length?'<select id="filter" aria-label="Filter '+tab+'">'+filters.map(v=>'<option '+(category===v?'selected':'')+'>'+v+'</option>').join('')+'</select>':'')+'</div>'+
      '<div class="shelf" tabindex="0">'+content()+'</div>'+
      '<div id="moreItems" hidden>Scroll for more ↓</div>'
    if(!dialog.open)dialog.showModal()
    shelf().scrollTop=scroll
    const scroller=shelf()
    const dispose=tab==='Fashion'?openFashion(scroller,game):undefined
    dialog.oncancel=()=>{dispose?.();dialog.oncancel=null}
    const prompt=dialog.querySelector<HTMLElement>('#moreItems')!
    const cue=()=>{prompt.hidden=scroller.scrollHeight-scroller.scrollTop<=scroller.clientHeight+1}
    scroller.onscroll=cue
    cue()
    for(const img of scroller.querySelectorAll('img'))img.addEventListener('load',cue,{once:true})
    drawSamples()
    on('#shopBack',()=>{
      dispose?.()
      dialog.oncancel=null
      if(tab==='Décor'&&type&&!focus){type=undefined;scroll=0;render()}
      else back()
    })
    if(tab==='Décor')bindDecor(scroller,game,type,t=>{type=t;scroll=0;render()},redraw)
    if(tab==='Bills')bindAccounts(scroller,game,redraw)
    on('[data-tab]',b=>{
      if(tab===b.dataset.tab)return
      dispose?.()
      tab=b.dataset.tab as Tab;type=undefined;category='All';scroll=0;render()
    })
    const filter=dialog.querySelector<HTMLSelectElement>('#filter')
    if(filter)filter.onchange=()=>{category=filter.value;scroll=0;render()}
    on('[data-buy]',b=>{game.buy(shop.find(i=>i.id===b.dataset.buy)!.id);redraw()})
    on('[data-supply]',b=>{game.buySupply(b.dataset.supply!);redraw()})
    on('[data-handle-buy]',b=>{game.buyHandle(b.dataset.handleBuy!);redraw()})
    on('[data-handle-use]',b=>{game.useHandle(b.dataset.handleUse!);redraw()})
    for(const c of scroller.querySelectorAll<HTMLCanvasElement>('[data-brush]')){
      const picture=brushPicture(c.dataset.brush!,'#e96f91',48)
      picture.setAttribute('role','img')
      picture.setAttribute('aria-label',c.getAttribute('aria-label')!)
      c.replaceWith(picture)
    }
    on('[data-practice]',b=>{
      scroll=shelf().scrollTop
      practice(styles.find(d=>d.id===b.dataset.practice)!,render)
    })
  }
  render()
}
