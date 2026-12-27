import { walls, floors, type FinishOption } from '../content/finishes.ts'
import { pets, petIds, styles, type PlantStyle, type Pet } from '../content/home.ts'
import { shop } from '../content/salon.ts'
import type { SalonGame } from '../game/api.ts'
import { petPrice } from '../game/studio.ts'
import { shopImage } from '../world/index.ts'
import { t } from '../i18n/index.ts'
import { musicBoxPrice } from '../content/sound.ts'
import { availableSeasons } from '../audio/seasonal.ts'
import { symbol } from './pictures.ts'
import { buyMusicBox, musicBoxOffered, type PurchaseCheck } from './music-box.ts'
import { buyUniform, uniformOffered } from './uniform.ts'
import { defaultUniform, staffOutfit, uniformPrice } from '../content/uniform.ts'
import type { StaffOutfit } from '../world/people.ts'

export type DecorType = 'Walls'|'Floor'|'Lamp'|'Display'|'Tree'|'Pet'
const image = (id:string,outfit?:StaffOutfit) => '<img alt="" src="'+shopImage(id,outfit)+'">'
const swatch = (item:FinishOption,hex:string) =>
  '<span class="finish '+(item===walls[0]?'botanical':item.id)+'" style="--tone:'+(item.id==='rgb'?hex:item.color)+'"></span>'
const active = () => '<span class="equipped">'+t('In use')+'</span>'
// What the last music box press said, shown on its card until the store closes (the frame is new on every visit).
let musicNote = ''
function musicBoxCard(game:SalonGame) {
  const s=game.state
  const action=s.musicBox?'<span class="equipped">'+t('Owned')+'</span>':
    availableSeasons.length?'<button data-musicbox class="primary" '+(s.cash<musicBoxPrice?'disabled':'')+'>'+t('Buy')+' · '+t('{n} coins',{n:musicBoxPrice})+'</button>':
    '<button disabled>'+t('Coming later')+'</button>'
  return '<article class="product music-box"><span class="music-box-icon">'+symbol('Music box').outerHTML+'</span><div><b>'+t('Music box')+'</b>'+
    '<small>'+t('Pick a music season in Settings or let it follow the town calendar.')+(availableSeasons.length?'':' '+t('Seasonal music is coming later.'))+'</small>'+
    action+'<small role="status">'+musicNote+'</small></div></article>'
}

// The staff uniform card: the staff picture in the default pair, then Owned once bought (colours are chosen per store).
let uniformNote = ''
function uniformCard(game:SalonGame) {
  const s=game.state
  const action=s.uniformUnlock?'<span class="equipped">'+t('Owned')+'</span>':
    '<button data-uniform class="primary" '+(s.cash<uniformPrice?'disabled':'')+'>'+t('Buy')+' · '+t('{n} coins',{n:uniformPrice})+'</button>'
  return '<article class="product uniform-card">'+image('tech',staffOutfit(defaultUniform))+'<div><b>'+t('Staff uniform')+'</b>'+
    '<small>'+t(s.uniformUnlock?'Your staff wear the uniform in every store.':'One uniform and apron colour for all the staff in each store. Buy it once and it works in every store.')+'</small>'+
    action+'<small role="status">'+uniformNote+'</small></div></article>'
}

export function decorView(game:SalonGame, type?:DecorType, store?:string) {
  const s=game.state, room=s.studio
  const bouquet=(season:string|null)=>season===null?'everyday':season==='Rainy season'?'decor':season
  const button=(attr:string,label:string,price=0,locked=false)=>
    '<button '+attr+' class="'+(price?'primary':'')+'" '+(locked||price>s.cash?'disabled':'')+'>'+
    t(label)+(price?' · '+t('{n} coins',{n:price}):'')+'</button>'
  const card=(preview:string,title:string,note:string,action:string)=>
    '<article class="product">'+preview+'<div><b>'+t(title)+'</b><small>'+t(note)+'</small>'+action+'</div></article>'
  const group=(name:DecorType,preview:string,note:string)=>
    card(preview,name==='Pet'?'Pet type':name,note,button('data-type="'+name+'" aria-label="'+t('{name} type',{name:t(name==='Pet'?'Pet type':name)})+'"',name==='Pet'?'Pet type & names ›':'Choose type ›'))
  if(!type){
    const wall=walls.find(i=>i.id===room.wall)!, floor=floors.find(i=>i.id===room.floor)!
    return '<p class="rack-note">'+t('Switch owned styles for free')+' · '+
      t(s.trend)+' · '+t(s.trend==='Opening Day'&&!s.lampOn&&!s.decorOn?'20% room bonus':'No room bonus')+'</p>'+
      '<div class="products decor-list">'+
      group('Walls',swatch(wall,room.wallHex),wall.id==='rgb'?room.wallHex:wall.name)+
      group('Floor',swatch(floor,room.wallHex),floor.name)+
      group('Lamp',image(s.lampOn?'lamp':'sage'),s.lampOn?'Brass':'Sage')+
      group('Display',image(s.decorOn?bouquet(s.display):'everyday'),s.decorOn?(s.display??'Everyday'):'Original counter')+
      group('Tree',image('plant-'+s.plants),styles[s.plants])+
      group('Pet',image('cat'),t('{n} of 4 at home',{n:Object.keys(s.petNames).length}))+
      (musicBoxOffered(store)?musicBoxCard(game):'')+(uniformOffered(store)?uniformCard(game):'')+'</div>'
  }
  function finishes(kind:'wall'|'floor'){
    const list=kind==='wall'?walls:floors
    return list.map(item=>{
      const held=!item.price||room.finishes.includes(item.id)
      const price=held?0:item.price
      const rgb=item.id==='rgb'
      const action=room[kind]===item.id&&!rgb?active():button('data-finish="'+item.id+'" data-kind="'+kind+'"',
        held?(rgb?'Apply color':'Use style'):(rgb?'Unlock RGB':'Buy & use'),price)
      const picker='<div class="mix-wall"><input id="paintPick" type="color" aria-label="'+t('Wall color')+'" value="'+room.wallHex+'">'+
        '<label>HEX <input id="paintHex" aria-label="'+t('Wall HEX')+'" maxlength="7" title="'+t('Enter six hexadecimal digits, for example #A86B82')+'" spellcheck="false" value="'+room.wallHex+'" required pattern="#?[a-fA-F0-9]{6}"></label></div>'
      return card(swatch(item,room.wallHex),rgb?'RGB · custom paint':item.name,item.description,(rgb?picker:'')+action)
    }).join('')
  }
  function furniture(id:'lamp'|'decor'){
    const item=shop.find(i=>i.id===id)!
    const lamp=id==='lamp', inUse=lamp?s.lampOn:s.decorOn
    const owned=s.owned.includes(id), locked=s.level<item.level
    const starter=card(image(lamp?'sage':'everyday'),lamp?'Sage lamp':'Original counter','Opening Day',
      inUse?button('data-style="off"','Use original'):active())
    const action=owned?(inUse&&(lamp||s.display===s.season)?active():button('data-style="on"','Use style')):
      button('data-buy="'+id+'"',locked?t('Level {n}',{n:item.level}):'Buy & use',item.price,locked)
    return starter+card(image(lamp?'lamp':bouquet(s.season)),lamp?'Brass lamp':t('{season} flowers',{season:t(s.season)}),
      lamp?'Warm brass at every desk.':'Keep the counter in season for one more booking.',action)+
      (!lamp&&owned?card(image('everyday'),'Everyday plant','Included with the flower collection.',
        s.decorOn&&!s.display?active():button('data-style="everyday"','Use style')):'')
  }
  function plants(){
    return (Object.keys(styles) as PlantStyle[]).map(id=>{
      const item=shop.find(i=>i.id===id)
      return card(image('plant-'+id),styles[id],item?.description??'The original greenery throughout the salon.',
        id===s.plants?active():!item||s.owned.includes(item.id)?button('data-plant="'+id+'"','Use everywhere'):
        button('data-buy="'+id+'"','Buy & use',item.price))
    }).join('')
  }
  function family(){
    return petIds.map(id=>card(image(id),pets[id].kind,
      s.petNames[id]?(s.cuddled.includes(id)?'Happy today ♥':'At home in the salon'):'Looking for a home',
      s.petNames[id]?'<form data-pet="'+id+'"><input aria-label="'+t('{kind} name',{kind:t(pets[id].kind)})+'" maxlength="18" required><button>'+t('Save name')+'</button></form>':
      button('data-adopt="'+id+'"','Adopt',petPrice[id]))).join('')
  }
  const items={Walls:()=>finishes('wall'),Floor:()=>finishes('floor'),Lamp:()=>furniture('lamp'),
    Display:()=>furniture('decor'),Tree:plants,Pet:family}
  return '<div class="decor-path"><button data-types>'+t('‹ All décor')+'</button><b>'+t('{name} · Type',{name:t(type==='Pet'?'Pet type':type)})+'</b></div>'+
    '<div class="products '+(type==='Pet'?'family':'')+'">'+items[type]()+'</div>'
}

export function bindDecor(root:HTMLElement, game:SalonGame, type:DecorType|undefined, choose:(type?:DecorType)=>void, redraw:()=>void, check?:PurchaseCheck){
  function on(selector:string,fn:(b:HTMLButtonElement)=>void){
    root.querySelectorAll<HTMLButtonElement>(selector).forEach(b=>b.onclick=()=>fn(b))
  }
  // Only the Décor store draws this button, and only with the town's claim and freshness checks to hand.
  on('[data-musicbox]',b=>{
    if(!check||!availableSeasons.length)return
    b.disabled=true // a double press reaches the game once; the redraw shows Owned
    const result=buyMusicBox(game,check)
    musicNote=result==='bought'?t('Music box bought. Choose your music season in Settings.'):
      result==='stale'?t('Your salon changed in another tab. Leave the store and come back to buy.'):
      result==='unsaved'?t('Couldn’t save. Your coins are unchanged.'):''
    // A lost claim shows the town's takeover notice; the catalog stays as it was.
    if(result!=='lost')redraw()
  })
  on('[data-uniform]',b=>{
    if(!check)return
    b.disabled=true
    const result=buyUniform(game,check)
    uniformNote=result==='bought'?t('Staff uniform bought. Your staff wear it now.'):
      result==='stale'?t('Your salon changed in another tab. Leave the store and come back to buy.'):
      result==='unsaved'?t('Couldn’t save. Your coins are unchanged.'):''
    if(result!=='lost')redraw()
  })
  on('[data-type]',b=>choose(b.dataset.type as DecorType))
  on('[data-types]',()=>choose())
  on('[data-adopt]',b=>{game.adopt(b.dataset.adopt as Pet);redraw()})
  on('[data-plant]',b=>{game.setPlants(b.dataset.plant as PlantStyle);redraw()})
  on('[data-style]',b=>{
    const value=b.dataset.style
    if(type==='Lamp') game.equip('lamp',value==='on')
    else if(value==='off') game.equip('decor',false)
    else if(value==='on') game.setDisplay(true)
    else {
      game.equip('decor',true)
      game.setDisplay(false)
    }
    redraw()
  })
  const hex=root.querySelector<HTMLInputElement>('#paintHex')
  const picker=root.querySelector<HTMLInputElement>('#paintPick')
  if(hex&&picker){
    const preview=()=>{
      if(!hex.validity.valid)return
      picker.value='#'+hex.value.replace('#','')
      root.querySelector<HTMLElement>('.finish.rgb')!.style.setProperty('--tone',picker.value)
    }
    hex.oninput=preview
    picker.oninput=()=>{hex.value=picker.value;preview()}
  }
  on('[data-finish]',b=>{
    const id=b.dataset.finish!
    if(id==='rgb'&&!hex?.reportValidity())return
    game.applyFinish(b.dataset.kind as 'wall'|'floor',id,id==='rgb'?picker?.value:undefined)
    redraw()
  })
  for (const form of root.querySelectorAll<HTMLFormElement>('form[data-pet]')) {
    const pet = form.dataset.pet as Pet
    const input = form.querySelector('input')!
    input.value = game.state.petNames[pet]!
    const save = form.querySelector('button')!
    input.oninput = () => { input.setCustomValidity(''); save.textContent=t('Save name') }
    form.onsubmit = e => {
      e.preventDefault()
      if (game.namePet(pet,input.value)) {
        input.value = game.state.petNames[pet]!
        save.textContent=t('Saved ✓')
      } else {
        input.setCustomValidity(t('Choose a name without angle brackets or blank spaces alone.'))
        input.reportValidity()
      }
    }
  }
}
