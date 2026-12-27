import { defaultLook, fashionItem, wardrobeItems, type Look, type Slot } from '../content/wardrobe.ts'
import type { SalonGame } from '../game/api.ts'
import { createOwnerPreview } from '../world/index.ts'
import { symbol } from './pictures.ts'
import { cards, dropdown, toggle } from './controls/index.ts'
import './wardrobe.css'
import { language, t } from '../i18n/index.ts'

type Piece = typeof wardrobeItems[number]
type Zoom = 'full'|'face'|'side'|'wrist'
const labels:Record<Slot,string> = {
  skin:'Skin tone', eyes:'Eyes', hair:'Hairstyle', hairColor:'Hair color',
  head:'Hair accessory', wrist:'Wrist', top:'Top', bottoms:'Bottoms', shoes:'Shoes'
}
// Colourways put the colour first in English ("Sage hoodie") and after the garment in Vietnamese.
const named = (item:Piece) => item.colorway && language!=='en' ? t('{color} {garment}',{color:t(item.colorway[0]).toLocaleLowerCase(language),garment:t(item.colorway[1])}) : t(item.name)
const owned = (game:SalonGame,item:Piece) => !item.price || game.state.wardrobe.includes(item.id)
const wearing = (look:Look,item:Piece) => item.slot==='wrist' ? look.wrist.includes(item.id) : look[item.slot]===item.id
const tint = (item:Piece) => '#'+item.colors[0].toString(16).padStart(6,'0')
const zoomFor = (slot:Slot):Zoom => slot==='wrist'?'wrist':slot==='hair'?'side':['top','bottoms','shoes'].includes(slot)?'full':'face'

function tryOn(look:Look,item:Piece):Look {
  if(item.slot==='wrist'){
    const wrist=wearing(look,item)?look.wrist.filter(id=>id!==item.id):[...look.wrist,item.id].slice(-2)
    return {...look,wrist}
  }
  return {...look,[item.slot]:item.id}
}

// Changing options keeps a single canvas alive for the lifetime of the fitting.
function mirror(root:HTMLElement,look:Look,shop=false){
  root.innerHTML='<div class="mirror-arch"><canvas aria-label="'+t('Owner preview, drag to rotate')+'"></canvas></div>'+
    '<div class="mirror-views" role="group" aria-label="'+t('View owner')+'">'+
    (['full','face','side','wrist'] as const).map((mode,i)=>
      '<button data-zoom="'+mode+'" aria-pressed="'+(!i)+'">'+t(['Full look','Face','Side','Wrist'][i])+'</button>').join('')+'</div>'+
    (shop?'':'<div class="mirror-brand">élan</div><span class="mirror-hint">'+t('Drag to turn')+'</span>')
  const preview=createOwnerPreview(root.querySelector('canvas')!,look)
  const controls=root.querySelectorAll<HTMLButtonElement>('[data-zoom]')
  function zoom(mode:Zoom){
    preview.setZoom(mode)
    for(const button of controls)button.setAttribute('aria-pressed',String(button.dataset.zoom===mode))
  }
  for(const button of controls)button.onclick=()=>zoom(button.dataset.zoom as Zoom)
  return { zoom, update:(next:Look)=>preview.update(next), dispose:()=>preview.dispose() }
}

const pages = {
  Features:['skin','eyes','hair','hairColor'],
  Outfit:['top','bottoms','shoes'],
  Accessories:['head','wrist']
} satisfies Record<string,Slot[]>
type Page=keyof typeof pages

export function dressOwner(dialog:HTMLDialogElement,game:SalonGame,back:()=>void){
  const creator=!game.state.look
  let look=game.state.look??defaultLook('female')
  let page:Page=creator?'Features':'Outfit'
  dialog.className='dressing'
  dialog.innerHTML='<section class="mirror"></section><section class="fitting">'+
    '<header><div class="label">'+(creator?t('Salon owner'):t('Gender fixed · {gender}',{gender:t(look.gender==='female'?'Female':'Male')}))+'</div>'+
    '<h1 id="title">'+t(creator?'Create your owner':'Wardrobe')+'</h1>'+
    (creator?'<p>'+t('Choose your gender once. Change your name and look anytime.')+'</p>':'')+
    '<label class="owner-field">'+t('Your name')+'<input id="ownerName" type="text" maxlength="24" autocomplete="off" required placeholder="'+t('Enter your name')+'"></label>'+
    (creator?'':'<div class="closet-tabs">'+Object.keys(pages).map(name=>'<button data-page="'+name+'">'+t(name)+'</button>').join('')+'</div>')+
    '</header><div class="fitting-scroll"></div>'+
    '<footer>'+(creator?'<a href="./index.html">'+t('Back to home')+'</a>':'<button id="discardLook">'+t('Cancel')+'</button>')+
    '<button id="wearLook" class="primary">'+t(creator?'Start my salon':'Save look')+symbol('Continue').outerHTML+'</button></footer></section>'
  dialog.scrollTop=0
  const nameField=dialog.querySelector<HTMLInputElement>('#ownerName')!
  nameField.value=game.state.ownerName
  nameField.oninput=()=>nameField.setCustomValidity('')
  if(!dialog.open)dialog.showModal()
  const preview=mirror(dialog.querySelector('.mirror')!,look)
  const area=dialog.querySelector<HTMLElement>('.fitting-scroll')!
  const buttons=dialog.querySelectorAll<HTMLButtonElement>('[data-page]')
  // Only page changes rebuild the controls. Keep focus, scroll and the mirror during edits.
  function genderChoices(){
    const group=cards({
      label:t('Gender'), value:look.gender,
      options:[{value:'female',label:t('Female')},{value:'male',label:t('Male')}],
      change(value){
        const start=defaultLook(value as Look['gender'])
        look={...look,gender:start.gender,head:start.head,hair:start.hair}
        const hair=area.querySelector<HTMLInputElement>('[data-slot="hair"] input[value="'+look.hair+'"]')
        if(hair)hair.checked=true
        preview.zoom('full')
        preview.update(look)
      }
    })
    for(const input of group.querySelectorAll('input'))input.dataset.gender=input.value
    return group
  }
  function section(slot:Slot) {
    const choices=wardrobeItems.filter(i=>i.slot===slot && owned(game,i))
    if(slot==='skin'||slot==='eyes'||slot==='hairColor'||slot==='wrist')return swatches(slot,choices)
    const options=choices.map(item=>({value:item.id,label:named(item)}))
    if(slot==='head')options.unshift({value:'',label:t('None')})
    const group=cards({
      label:t(labels[slot]), value:look[slot]??'', options,
      change(value){
        look={...look,[slot]:value||null}
        if(value)preview.zoom(zoomFor(slot))
        preview.update(look)
      }
    })
    group.dataset.slot=slot
    for(const input of group.querySelectorAll('input')){
      const item=fashionItem(input.value)
      if(!item){input.dataset.none=slot;continue}
      input.dataset.wear=item.id
      // A checked radio gets no change event when tapped again after turning the mirror.
      input.onclick=()=>{if(wearing(look,item))preview.zoom(zoomFor(slot))}
      const card=input.closest('label')!
      card.title=named(item)
      if(slot!=='hair')card.style.setProperty('--tone',tint(item))
    }
    return group
  }
  function swatches(slot:'skin'|'eyes'|'hairColor'|'wrist',choices:Piece[]){
    const wrist=slot==='wrist'
    const group=document.createElement('fieldset')
    group.dataset.slot=slot
    const legend=document.createElement('legend')
    const detail=document.createElement('span')
    legend.append(t(labels[slot]),detail)
    const row=document.createElement('div')
    row.className=wrist?'options':'tones'
    group.append(legend,row)
    const entries=wrist?[null,...choices]:choices
    const controls=entries.map(item=>{
      const button=document.createElement('button')
      button.type='button'
      if(item){
        button.dataset.wear=item.id
        button.title=named(item)
        button.setAttribute('aria-label',button.title)
        button.style.setProperty('--tone',tint(item))
        if(wrist)button.textContent=button.title
      }else{
        button.dataset.none=slot
        button.textContent=t('None')
      }
      button.onclick=()=>{
        look=item?tryOn(look,item):{...look,wrist:[]}
        if(item&&slot!=='hairColor')preview.zoom(zoomFor(slot))
        preview.update(look)
        sync()
      }
      row.append(button)
      return {item,button}
    })
    function sync(){
      if(wrist)detail.textContent=t('Choose up to two')
      for(const {item,button} of controls){
        const selected=item?wearing(look,item):!look.wrist.length
        button.setAttribute('aria-pressed',String(selected))
        if(selected&&!wrist)detail.textContent=button.title
      }
    }
    sync()
    return group
  }
  function render(){
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.page===page))
    area.replaceChildren()
    if(creator)area.append(genderChoices())
    area.append(...pages[page].map(section))
    if(page==='Outfit')area.append(toggle({
      label:t('Sage apron'),value:look.apron,
      change(apron){look={...look,apron};preview.update(look)}
    }))
    if(!creator&&page!=='Features'){
      const hint=document.createElement('small')
      hint.textContent=t('Find more styles on the salon computer under Fashion.')
      area.append(hint)
    }
  }
  for(const b of buttons)b.onclick=()=>{
    page=b.dataset.page as Page
    preview.zoom(page==='Features'?'face':'full')
    render()
    area.scrollTop=0
  }
  function leave(){
    dialog.oncancel=null
    preview.dispose()
    back()
  }
  dialog.oncancel=e=>{e.preventDefault();if(!creator)leave()}
  if(!creator)dialog.querySelector<HTMLButtonElement>('#discardLook')!.onclick=leave
  dialog.querySelector<HTMLButtonElement>('#wearLook')!.onclick=()=>{
    if(!nameField.reportValidity())return
    if(game.setLook(look,nameField.value))return leave()
    nameField.setCustomValidity(t('Enter a name without angle brackets, control characters or blank spaces alone.'))
    nameField.reportValidity()
  }
  render()
}

// Fashion samples one piece at a time. Only the wardrobe at home changes the saved outfit.
export function openFashion(root:HTMLElement,game:SalonGame){
  const s=game.state
  const items=wardrobeItems.filter(i=>i.price>0)
  const slots=[...new Set(items.map(i=>i.slot))]
  let piece=items[0]
  root.innerHTML='<div class="mirror"></div><section class="rail"><div class="fashion-head"></div>'+
    '<div class="garments"></div><div class="fashion-action"></div></section>'
  const preview=mirror(root.querySelector('.mirror')!,s.look!,true)
  const list=root.querySelector<HTMLElement>('.garments')!
  const action=root.querySelector<HTMLElement>('.fashion-action')!
  const wallet=document.querySelector<HTMLElement>('#wallet')!
  const picker=dropdown({
    label:t('Try on'), value:piece.slot,
    options:slots.map(slot=>({value:slot,label:t(labels[slot])})),
    change(value){
      piece=items.find(i=>i.slot===value)!
      render()
      list.scrollTop=0
    }
  })
  picker.querySelector('select')!.id='fashionSlot'
  root.querySelector('.fashion-head')!.append(picker)
  function render(){
    const held=owned(game,piece), locked=piece.level>s.level
    const worn=wearing(s.look!,piece)
    const sample=worn?s.look!:tryOn(s.look!,piece)
    // Show the garment underneath, without changing the saved apron setting.
    const lifted=sample.apron && (piece.slot==='top'||piece.slot==='bottoms')
    preview.update(lifted?{...sample,apron:false}:sample)
    preview.zoom(zoomFor(piece.slot))
    list.innerHTML=items.filter(i=>i.slot===piece.slot).map(i=>
      '<button data-try="'+i.id+'" aria-pressed="'+(piece.id===i.id)+'"><i style="--tone:'+tint(i)+'"></i>'+named(i)+
      '<small>'+(wearing(s.look!,i)?t('Wearing'):owned(game,i)?t('Owned'):(s.level<i.level?t('Level {n}',{n:i.level})+' · ':'')+t('{n} coins',{n:i.price}))+'</small></button>').join('')
    const reason=held?'':locked?t('Unlocks at level {n}',{n:piece.level}):s.cash<piece.price?t('Need {n} more coins',{n:piece.price-s.cash}):''
    // Outfits change only at the wardrobe at home: a store sells pieces, it does not dress the owner.
    const note=lifted?t('Apron hidden for preview.'):held&&!worn?t('Change into it at the wardrobe at home.'):''
    action.innerHTML='<small role="status">'+[note,reason].filter(Boolean).join(' ')+'</small>'+
      '<button class="primary" id="fashionBuy" '+(reason||held?'disabled':'')+'>'+
      (worn?t('Wearing'):held?t('Owned'):t('Buy {name} · {n} coins',{name:named(piece),n:piece.price}))+'</button>'
    action.querySelector('button')!.onclick=()=>{
      if(held)return
      const focused=action.contains(document.activeElement)
      game.buyFashion(piece.id)
      wallet.firstChild!.textContent=t('{n} coins',{n:s.cash})
      render()
      if(focused)list.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
    }
  }
  list.onclick=e=>{
    const target=(e.target as HTMLElement).closest('button')
    if(!target)return
    piece=items.find(i=>i.id===target.dataset.try)!
    render()
    list.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  render()
  return preview.dispose
}
