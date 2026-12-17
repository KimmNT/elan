import { asDesign, formula, hasRecipe, recipes, stock, stocked, supplies, stepsFor, type Move } from '../content/recipes.ts'
import { pets, petIds, styles as plantStyles, type PlantStyle, type Pet } from '../content/home.ts'
import { shop } from '../game/salon.ts'
import { recommendations } from '../content/salon.ts'
import type { Design, SalonGame, State } from '../game/api.ts'
import { shopImage } from '../world/index.ts'
import { iconLabel, toolPicture } from './pictures.ts'
import { drawTip, example } from './art.ts'

type Tab='Polish colors'|'Nail art'|'Equipment'|'Décor'|'Plants'|'Pets'|'Storage'|'Recipes'
type ReturnFn=()=>void
type PracticeFn=(design:Design,back:ReturnFn)=>void
const dialog=document.querySelector('dialog')!
const tabs:Tab[]=['Polish colors','Nail art','Equipment','Décor','Plants','Pets','Storage','Recipes']
const spots:State['decorSpot'][]=['counter','shelf','desk']
const sample=recommendations(['Cats'],'Christmas')[2]
const styles=[sample,...recipes.map(asDesign)]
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

export function shopPanel(game:SalonGame,initial:Tab,back:ReturnFn,practice:PracticeFn) {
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
  function family() {
    const names = s.petNames
    return '<p class="rack-note">Give each pet a name and a place in your salon. Walk up to a pet for a daily heart.</p>' +
      '<div class="products family">' + petIds.map(id => product(id, pets[id].kind,
        names[id] ? (s.cuddled.includes(id) ? 'Happy today ♥' : 'At home in the salon') : 'Looking for a home',
        names[id] ? '<form data-pet="'+id+'"><input aria-label="'+pets[id].kind+' name" maxlength="18" required><button>Save name</button></form>' :
          '<button class="primary" data-adopt="'+id+'">Adopt for free</button>')).join('') + '</div>'
  }
  function plants() {
    return '<p class="rack-note">One purchase changes every plant, including desk and shelf pots. Switch owned styles for free. Seasonal flowers keep their blooms.</p>' +
      '<div class="products">' + (Object.keys(plantStyles) as PlantStyle[]).map(id => {
        const item = shop.find(i => i.id === id)
        const action = id === s.plants ? '<small class="equipped">In use</small>'
          : !item || s.owned.includes(item.id) ? '<button data-plant="'+id+'">Use everywhere</button>'
          : '<button class="primary" data-buy="'+id+'" '+(s.cash < item.price ? 'disabled' : '')+'>Buy · '+item.price+' coins</button>'
        return product('plant-'+id, plantStyles[id], item?.description ?? 'The original mix of leafy green plants.',action)
      }).join('') + '</div>'
  }
  function salon(){
    const cards=shop.filter(item=>!Object.hasOwn(plantStyles,item.id) && (item.id==='decor'||item.id==='lamp')===(tab==='Décor')).map(item=>{
      const id=item.id
      const equipped=id==='lamp'?s.lampOn:s.decorOn
      const owned=s.owned.includes(id)
      const locked=item.level>s.level
      const missing=Math.max(0,item.price-s.cash)
      const reason=[locked?'Unlocks at level '+item.level:'',missing?'Need '+missing+' more coins':''].filter(Boolean).join(' · ')
      let action='<button class="primary" data-buy="'+id+'" '+(reason?'disabled':'')+'>Buy · '+item.price+' coins</button>'+
        (reason?'<small>'+reason+'</small>':'')
      if(owned) action=id==='lamp'||id==='decor' ?
        '<button data-equip="'+id+'">'+(equipped?(id==='lamp'?'Switch to sage':'Store arrangement'):(id==='lamp'?'Use brass':'Place arrangement'))+'</button>' :
        '<small class="equipped">In use</small>'
      const title=id==='desk'?'Second station':id==='decor'?'After the Rain':item.name
      const display=s.decorOn?s.display:s.season
      const image=id!=='decor'?id:display===null?'everyday':display==='Christmas'||display==='Halloween'?display:'decor'
      const description=id==='decor'?'Move a plant or seasonal bouquet between three spots.':id==='desk'?'Fit a second desk inside the salon.':item.description
      return product(image,title,description,action)
    })
    if(tab==='Equipment') return '<div class="products">'+cards.join('')+'</div>'
    const switcher=(key:string,values:readonly string[],active:string)=>
      '<div class="switcher">'+values.map(v=>'<button data-'+key+'="'+v+'" aria-pressed="'+(active===v)+'">'+v+'</button>').join('')+'</div>'
    const position=s.decorOn?
      '<div class="placement"><div>Placement'+switcher('spot',spots,s.decorSpot)+'</div><div>Display'+switcher('season',['Everyday',s.season],s.display??'Everyday')+'</div></div>':''
    return '<p class="rack-note">Trending · '+s.trend+' &nbsp; / &nbsp; '+(s.trend==='Opening Day' && !s.lampOn && !s.decorOn?'20% room bonus active':'No room bonus')+'</p>'+
      '<div class="current"><img src="'+shopImage(s.lampOn?'lamp':'sage')+'" alt=""><div><small>In the salon</small>'+
      (s.lampOn?'Brass':'Sage')+' lamp · '+(s.decorOn?(s.display??'Everyday')+' on the '+s.decorSpot:'Original furnishings')+'</div></div>'+
      position+'<div class="products">'+cards.join('')+'</div>'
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
    dialog.className='catalog'
    dialog.innerHTML='<div class="shop-top"><div><span class="label">élan · Level '+s.level+'</span><h1 id="title">Salon computer</h1></div><b id="wallet">'+s.cash+' coins</b><button id="shopBack">'+iconLabel('Back')+'</button></div>'+
      '<div class="shop-tabs">'+tabs.map(t=>'<button data-tab="'+t+'" aria-pressed="'+(t===tab)+'">'+iconLabel(t)+'</button>').join('')+
      (filters.length?'<select id="filter" aria-label="Filter '+tab+'">'+filters.map(v=>'<option '+(category===v?'selected':'')+'>'+v+'</option>').join('')+'</select>':'')+'</div>'+
      '<div class="shelf" tabindex="0">'+(tab==='Pets'?family():tab==='Plants'?plants():tab==='Décor'?salon():tab==='Recipes'?book():storage()+(tab==='Equipment'?salon():''))+'</div>'+
      '<div id="moreItems" hidden>Scroll for more ↓</div>'
    if(!dialog.open)dialog.showModal()
    shelf().scrollTop=scroll
    const scroller=shelf()
    const cue=()=>{document.getElementById('moreItems')!.hidden=scroller.scrollHeight-scroller.scrollTop<=scroller.clientHeight+1}
    scroller.onscroll=cue
    cue()
    drawSamples()
    on('#shopBack',back)
    on('[data-adopt]',b=>{game.adopt(b.dataset.adopt as Pet);redraw()})
    on('[data-plant]',b=>{game.setPlants(b.dataset.plant as PlantStyle);redraw()})
    for (const form of dialog.querySelectorAll<HTMLFormElement>('form[data-pet]')) {
      const pet = form.dataset.pet as Pet
      const input = form.querySelector('input')!
      input.value = s.petNames[pet]!
      const button = form.querySelector('button')!
      input.oninput = () => { input.setCustomValidity(''); button.textContent='Save name' }
      form.onsubmit = e => {
        e.preventDefault()
        if (game.namePet(pet,input.value)) {
          input.value = s.petNames[pet]!
          button.textContent='Saved ✓'
        } else {
          input.setCustomValidity('Choose a name without angle brackets or blank spaces alone.')
          input.reportValidity()
        }
      }
    }
    on('[data-tab]',b=>{tab=b.dataset.tab as Tab;category='All';scroll=0;render()})
    const filter=dialog.querySelector<HTMLSelectElement>('#filter')
    if(filter)filter.onchange=()=>{category=filter.value;scroll=0;render()}
    on('[data-buy]',b=>{game.buy(shop.find(i=>i.id===b.dataset.buy)!.id);redraw()})
    on('[data-equip]',b=>{
      const item=b.dataset.equip as 'lamp'|'decor'
      game.equip(item,item==='lamp'?!s.lampOn:!s.decorOn)
      scroll=0;render()
    })
    on('[data-spot]',b=>{game.placeDecor(b.dataset.spot as State['decorSpot']);redraw()})
    on('[data-season]',b=>{game.setDisplay(b.dataset.season===s.season);redraw()})
    on('[data-supply]',b=>{game.buySupply(b.dataset.supply!);redraw()})
    on('[data-practice]',b=>{
      scroll=shelf().scrollTop
      practice(styles.find(d=>d.id===b.dataset.practice)!,render)
    })
  }
  render()
}
