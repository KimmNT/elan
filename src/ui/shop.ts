import { asDesign, formula, hasRecipe, recipes, stock, stocked, supplies, stepsFor, type Move,
  caseSize, casePrice, fill, perSet, runningLow, storePrice, unitsLeft, usedUp } from '../content/recipes.ts'
import { decorView, bindDecor, type DecorType } from './decor.ts'
import type { PurchaseCheck } from './music-box.ts'
import { handles } from '../content/handles.ts'
import { brushPicture } from './brushes.ts'
import { accounts, bindAccounts } from './accounts.ts'
import { teamPanel } from './team.ts'
import { bindRestock, restockView } from './restock.ts'
import { bills } from '../game/studio.ts'
import { shop } from '../game/salon.ts'
import { recommendations } from '../content/salon.ts'
import type { Design, SalonGame } from '../game/api.ts'
import { createElement, CircleHelp } from 'lucide'
import { iconLabel, toolPicture } from './pictures.ts'
import { drawTip, example } from './art.ts'
import { openFashion } from './wardrobe.ts'
import { language, t, tn } from '../i18n/index.ts'
import { checkbox, dropdown, slider } from './controls/index.ts'
import { shopkeepers } from '../content/shopkeepers.ts'

type Tab='Polish colors'|'Nail art'|'Equipment'|'Brushes'|'Fashion'|'Décor'|'Salon Update'|'Bills'|'Storage'|'Restock'|'Recipes'
type ReturnFn=()=>void
type PracticeFn=(design:Design,back:ReturnFn)=>void
/** A store on the town street: it sells part of the computer's catalog and delivers to the salon. */
export type Store='supply'|'fashion'|'decor'
const dialog=document.querySelector('dialog')!
const tabs:Tab[]=['Polish colors','Nail art','Equipment','Brushes','Fashion','Salon Update','Décor','Storage','Restock','Recipes','Bills']
const stores:Record<Store,{title:string,tabs:Tab[]}>={
  supply:{title:'Nail supply',tabs:['Polish colors','Nail art','Equipment','Brushes']},
  fashion:{title:'Fashion',tabs:['Fashion']},
  decor:{title:'Décor',tabs:['Décor']},
}
const sample=recommendations(['Cats'],'Christmas')[2]
const styles=[sample,...recipes.map(r=>asDesign(r))]
const samples:Record<string,Move>={
  white:'french', spark:'glitter',petals:'bath',silver:'chrome',glaze:'pearl',bloom:'float',
  clay:'clay',gem:'gem',bow:'bow',star:'star',matte:'matte',glass:'gloss',
  dot:'dot',light:'cure',liner:'swirl',sponge:'fade',buff:'soap',magnet:'stripe',pick:'gem'
}
const recipeOf=(d:Design)=>recipes.find(r=>'recipe-'+r.id===d.id)
const preview=(d:Design)=>'<canvas width="192" height="336" data-sample="'+d.id+'" aria-label="'+t('{name} sample',{name:tn(d.name)})+'"></canvas>'
const coins=(n:number)=>t('{n} coins',{n})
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

export function shopPanel(game:SalonGame,initial:Tab,back:ReturnFn,practice:PracticeFn,focus?:DecorType,store?:Store,check?:PurchaseCheck) {
  let type=focus
  const s=game.state
  let tab=store?stores[store].tabs[0]:initial, category='All', scroll=0, helpOpen=false
  // Only the Nail supply store is cheaper than the computer: 15% off every bottle, pack, case, tool and handle.
  const atStore=store==='supply'
  const cost=(n:number)=>atStore?storePrice(n):n
  const maxPrice=Math.max(...supplies.filter(item=>item.kind==='Polish').map(item=>cost(item.price)))
  let sort='name', ceiling=maxPrice, ownedOnly=false
  const shelf=()=>dialog.querySelector<HTMLElement>('.shelf')!
  function on(selector:string,fn:(button:HTMLButtonElement)=>void){
    dialog.querySelectorAll<HTMLButtonElement>(selector).forEach(b=>b.onclick=()=>fn(b))
  }
  function redraw(){scroll=shelf().scrollTop;render()}
  const salon=teamPanel(game)
  function content(){
    switch(tab){
      case 'Fashion': return ''
      case 'Salon Update':return salon.view()
      case 'Décor':return decorView(game,type,store)
      case 'Bills':return accounts(s)
      case 'Recipes':return book()
      case 'Restock':return restockView(s,left)
      case 'Brushes':return brushes()
      default:return storage()
    }
  }
  function brushes(){
    return '<p class="rack-note">'+t('Decorate the handle of the brush you paint with. Switch between owned handles here or at the manicure table.')+'</p>'+
      '<div class="stock brushes">'+handles.map(h=>{
        const owned=!h.price||s.handles.includes(h.id)
        const name=t(h.name), price=cost(h.price)
        const reason=h.level>s.level?t('Unlocks at level {n}',{n:h.level}):price>s.cash?t('Need {n} more coins',{n:price-s.cash}):''
        const control=s.handle===h.id?'<span class="equipped">'+t('In use')+'</span>':
          owned?'<button data-handle-use="'+h.id+'">'+t('Use')+'</button>':
          '<button data-handle-buy="'+h.id+'" aria-label="'+t('Buy {name} for {n} coins',{name,n:price})+'" '+(reason?'disabled':'')+'>'+coins(price)+'</button>'+
          (reason?'<small>'+reason+'</small>':'')
        return '<article><canvas data-brush="'+h.id+'" width="48" height="159" aria-label="'+t('{name} handle',{name})+'"></canvas>'+
          '<div><small>'+t('Brush handle')+'</small><b>'+name+'</b><small>'+t(h.description)+'</small></div>'+control+'</article>'
      }).join('')+'</div>'
  }
  function price(id:string){
    const item=stock(id)
    return '<button data-supply="'+id+'" '+(s.cash<item.price?'disabled':'')+'>'+t('Buy {name} · {n}',{name:t(item.name),n:item.price})+'</button>'
  }
  /** Units left of a polish or art, as the count and the sets it covers. */
  function left(id:string){
    const n=unitsLeft(id,s), sets=Math.floor(n/perSet)
    const status=n<perSet?t('Out of stock'):runningLow(id,s)?t('Running low'):''
    return '<small class="units'+(status?' low':'')+'">'+t(sets===1?'{n} left ({sets} set)':'{n} left ({sets} sets)',{n,sets})+(status?' · '+status:'')+'</small>'
  }
  function restock(id:string){
    const item=stock(id), name=t(item.name), one=cost(item.price), whole=cost(casePrice(id))
    const unit=t(item.kind==='Polish'?'bottle of {n}':'pack of {n}',{n:fill(id)})
    return '<span class="restock"><button data-supply="'+id+'" aria-label="'+t('Buy a {unit} of {name} for {n} coins',{unit,name,n:one})+'" '+(s.cash<one?'disabled':'')+'>'+
      t('1 {unit}',{unit})+' · '+coins(one)+'</button>'+
      '<button data-supply-case="'+id+'" aria-label="'+t('Buy a case of {count} of {name} for {n} coins',{count:caseSize,name,n:whole})+'" '+(s.cash<whole?'disabled':'')+'>'+
      t('Case of {count}',{count:caseSize})+' · '+coins(whole)+'</button></span>'
  }
  /** A question button that explains bottles, packs and cases on the tabs that sell them. */
  function unitHelp(){
    const polish=tab==='Polish colors'
    if(!polish&&tab!=='Nail art')return ''
    const lines=polish
      ? [t('Bottle: 50 units of one polish. A specialty set uses 5, one per nail, so a bottle paints 10 sets.'),
         t('Case: 5 bottles, 250 units or 50 sets, for the price of 4 bottles.')]
      : [t('Pack: 25 units of one nail art. A specialty set uses 5, one per nail, so a pack decorates 5 sets.'),
         t('Case: 5 packs, 125 units or 25 sets, for the price of 4 packs.')]
    lines.push(t('Each set uses its units when the order is confirmed. Storage shows what’s left. Starter items never run out.'))
    const label=t(polish?'What are bottles and cases?':'What are packs and cases?')
    const icon=createElement(CircleHelp); icon.setAttribute('aria-hidden','true')
    return '<button type="button" class="unit-help" data-unit-help aria-expanded="'+helpOpen+'" aria-controls="unit-help" aria-label="'+label+'" title="'+label+'">'+icon.outerHTML+'</button>'+
      '<div class="unit-card" id="unit-help"'+(helpOpen?'':' hidden')+'>'+
      lines.map(line=>'<p>'+line.replace(/^([^:.]+:)/,'<b>$1</b>')+'</p>').join('')+'</div>'
  }
  // Keep the controls mounted while filtering, so a slider drag and keyboard focus survive.
  function polishFilters(root:HTMLElement, cue:()=>void) {
    const grid=root.querySelector<HTMLElement>('.stock')!
    const items=[...grid.querySelectorAll<HTMLElement>('article')].map(tile=>{
      const item=stock(tile.dataset.item!)
      return {tile,item,price:cost(item.price),name:t(item.name)}
    })
    const bar=document.createElement('div')
    bar.className='polish-filters'
    function update(){
      const visible=items.filter(({item,price})=>price<=ceiling &&
        (!ownedOnly || !item.price || s.supplies.includes(item.id)))
      visible.sort((a,b)=>(sort==='price'?a.price-b.price:0)||a.name.localeCompare(b.name,language))
      grid.replaceChildren(...visible.map(({tile})=>tile))
      cue()
    }
    bar.append(
      dropdown({label:t('Sort polish by'),value:sort,options:[
        {value:'name',label:t('Name')},{value:'price',label:t('Lowest price')}
      ],change:value=>{sort=value;update()}}),
      slider({label:t('Maximum price'),value:ceiling,min:0,max:maxPrice,format:coins,
        change:value=>{ceiling=value;update()}}),
      checkbox({label:t('Owned polish only'),value:ownedOnly,change:on=>{ownedOnly=on;update()}})
    )
    grid.before(bar)
    update()
  }
  function storage(){
    const known=(id:string)=>stock(id).price===0||s.supplies.includes(id)
    const list=supplies.filter(item=>tab==='Storage'?known(item.id) && (category==='All'||category===item.kind)
      :item.kind===(tab==='Polish colors'?'Polish':tab==='Nail art'?'Art':'Tools'))
    return '<div class="rack-head">'+unitHelp()+'<p class="rack-note">'+(atStore?t('15% less than the salon computer, cases included. Everything you buy is delivered to élan.')+' ':'')+
      t('Polish comes in bottles of 50 and art in packs of 25. A specialty set uses 5 of each, one per nail. Starter shades and materials never run out. Tools are bought once.')+'</p></div>'+
      '<div class="stock">'+list.map(item=>{
        const name=t(item.name)
        const icon=item.color?'<i class="bottle" style="--shade:'+item.color+'"></i>':item.kind==='Tools'?toolPicture(samples[item.id]).outerHTML:'<canvas width="96" height="168" data-art="'+item.id+'" aria-label="'+t('Example effect')+'"></canvas>'
        const control=!item.price?'<span class="equipped">'+t('Starter')+'</span>':
          usedUp(item.id)?restock(item.id):
          s.supplies.includes(item.id)?'<span class="equipped">'+t('Owned')+'</span>':
          '<button data-supply="'+item.id+'" aria-label="'+t('Buy {name} for {n} coins',{name,n:cost(item.price)})+'" '+(s.cash<cost(item.price)?'disabled':'')+'>'+coins(cost(item.price))+'</button>'
        return '<article data-item="'+item.id+'">'+icon+'<div><small>'+t(item.kind)+'</small><b>'+name+'</b>'+(usedUp(item.id)&&known(item.id)?left(item.id):'')+'</div>'+control+'</article>'
      }).join('')+'</div>'
  }
  function book(){
    const list=styles.filter(d=>category==='All'||recipeOf(d)?.group===category||(category==='Ready'&&(!recipeOf(d)||hasRecipe(recipeOf(d)!.id,s))))
    return '<p class="rack-note">'+t('Practice with samples for free. Stock the missing items to offer a specialty during a direct consultation.')+'</p>'+
      '<div class="book">'+list.map(d=>{
        const r=recipeOf(d)
        const needs=r?.needs??['ice','light','dot','white','glass']
        const missing=needs.filter(id=>!stocked(id,s))
        return '<article>'+preview(d)+'<div><b>'+tn(d.name)+'</b><small>'+tn(formula(d))+'</small>'+
          '<details><summary>'+(missing.length?t('{n} missing',{n:missing.length}):t('Kit ready'))+' · '+t('supplies')+'</summary><small>'+needs.map(id=>t(stock(id).name)).join(', ')+'</small></details>'+
          '<div class="purchases">'+missing.map(price).join('')+'</div></div><button class="primary" data-practice="'+d.id+'">'+t('Practice')+'</button></article>'
      }).join('')+'</div>'
  }
  function render(){
    const filters=tab==='Storage'?['All','Polish','Art','Tools']:tab==='Recipes'?['All','Ready',...new Set(recipes.map(r=>r.group))]:[]
    dialog.className=tab==='Fashion'?'catalog fashion':'catalog'
    // A store with one department shows no tab row; the store's name says what it sells.
    const shown=store?stores[store].tabs:tabs.filter(name=>name!=='Restock'||s.team.manager)
    dialog.innerHTML='<div class="shop-top"><div><span class="label">'+(store?t('Riverside · Delivered to élan'):t('élan · Level {n}',{n:s.level}))+'</span>'+
      '<h1 id="title">'+t(store?stores[store].title:'Salon computer')+'</h1></div><div id="wallet">'+coins(s.cash)+'<small>'+t('{n} due',{n:bills(s).total})+'</small></div>'+
      '<button id="shopBack">'+(store?iconLabel('Back to {name}',{name:shopkeepers[store].name}):iconLabel('Back'))+'</button></div>'+
      // Restock holds Manager mode's rules, so it appears only once Manager mode is on.
      '<div class="shop-tabs"'+(shown.length>1?'':' hidden')+'>'+shown.map(name=>'<button data-tab="'+name+'" aria-pressed="'+(name===tab)+'">'+iconLabel(name)+'</button>').join('')+
      '</div>'+
      '<div class="shelf" tabindex="0">'+content()+'</div>'+
      '<div id="moreItems" hidden>'+t('Scroll for more ↓')+'</div>'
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
      // On the salon computer Back first steps out of a décor category; in a store it always leaves the catalog,
      // where "‹ All décor" steps back instead.
      if(tab==='Décor'&&type&&!focus&&!store){type=undefined;scroll=0;render()}
      else back()
    })
    if(tab==='Décor')bindDecor(scroller,game,type,t=>{type=t;scroll=0;render()},redraw,check)
    if(tab==='Salon Update')salon.bind(scroller,redraw)
    if(tab==='Bills')bindAccounts(scroller,game,redraw)
    if(tab==='Restock')bindRestock(scroller,game,redraw)
    on('[data-tab]',b=>{
      if(tab===b.dataset.tab)return
      dispose?.()
      tab=b.dataset.tab as Tab;type=undefined;category='All';scroll=0;render()
    })
    if(filters.length){
      const filter=dropdown({label:t('Filter {tab}',{tab:t(tab)}),value:category,
        options:filters.map(value=>({value,label:t(value)})),
        change:value=>{
          category=value;scroll=0;render()
          dialog.querySelector<HTMLSelectElement>('#filter')?.focus()
        }})
      filter.querySelector('select')!.id='filter'
      scroller.prepend(filter)
      cue()
    }
    on('[data-buy]',b=>{game.buy(shop.find(i=>i.id===b.dataset.buy)!.id);redraw()})
    on('[data-supply]',b=>{game.buySupply(b.dataset.supply!,false,atStore);redraw()})
    on('[data-supply-case]',b=>{game.buySupply(b.dataset.supplyCase!,true,atStore);redraw()})
    // Bind purchases before filtering so a bottle revealed later can be bought.
    if(tab==='Polish colors')polishFilters(scroller,cue)
    on('[data-unit-help]',b=>{
      helpOpen=!helpOpen
      b.setAttribute('aria-expanded',String(helpOpen))
      dialog.querySelector<HTMLElement>('#unit-help')!.hidden=!helpOpen
    })
    on('[data-handle-buy]',b=>{game.buyHandle(b.dataset.handleBuy!,atStore);redraw()})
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
