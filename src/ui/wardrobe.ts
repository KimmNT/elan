import { defaultLook, wardrobeItems, type Look, type Slot } from '../content/wardrobe.ts'
import type { SalonGame } from '../game/api.ts'
import { createOwnerPreview } from '../world/index.ts'
import { symbol } from './pictures.ts'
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
  function section(slot:Slot) {
    const choices=wardrobeItems.filter(i=>i.slot===slot && owned(game,i))
    const colors=slot==='skin'||slot==='eyes'||slot==='hairColor'
    const worn=colors?choices.find(i=>wearing(look,i)):undefined
    const name=worn?named(worn):''
    const none=slot==='head'||slot==='wrist'
    const empty=slot==='head'?!look.head:!look.wrist.length
    return '<fieldset data-slot="'+slot+'"><legend>'+t(labels[slot])+(colors?'<span>'+name+'</span>':slot==='wrist'?'<span>'+t('Choose up to two')+'</span>':'')+'</legend>'+
      '<div class="'+(colors?'tones':'options')+'">'+
      (none?'<button data-none="'+slot+'" aria-pressed="'+empty+'">'+t('None')+'</button>':'')+
      choices.map(item=>'<button data-wear="'+item.id+'" aria-pressed="'+wearing(look,item)+'" title="'+named(item)+
        '" aria-label="'+named(item)+'" style="--tone:'+tint(item)+'">'+
        (colors?'':named(item))+'</button>').join('')+'</div></fieldset>'
  }
  function render(){
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.page===page))
    area.innerHTML=(creator?'<fieldset><legend>'+t('Gender')+'</legend><div class="options gender">'+
      ['female','male'].map(g=>'<button data-gender="'+g+'" aria-pressed="'+(g===look.gender)+'">'+t(g==='female'?'Female':'Male')+'</button>').join('')+
      '</div></fieldset>':'')+pages[page].map(section).join('')+
      (page==='Outfit'?'<button class="apron" role="switch" aria-checked="'+look.apron+'"><span>'+t('Sage apron')+'</span><b>'+t(look.apron?'On':'Off')+'</b></button>':'')+
      (!creator&&page!=='Features'?'<small>'+t('Find more styles on the salon computer under Fashion.')+'</small>':'')
  }
  for(const b of buttons)b.onclick=()=>{
    page=b.dataset.page as Page
    preview.zoom(page==='Features'?'face':'full')
    render()
    area.scrollTop=0
  }
  area.onclick=e=>{
    const b=(e.target as HTMLElement).closest('button')
    if(!b)return
    const {gender,wear,none}=b.dataset
    if(gender){
      if(gender===look.gender)return
      const start=defaultLook(gender as Look['gender'])
      look={...look,gender:start.gender,head:start.head,hair:start.hair}
      preview.zoom('full')
    }else if(wear){
      const choice=wardrobeItems.find(i=>i.id===wear)!
      look=tryOn(look,choice)
      if(choice.slot!=='hairColor')preview.zoom(zoomFor(choice.slot))
    }else if(none)look={...look,[none]:none==='head'?null:[]}
    else look={...look,apron:!look.apron}
    const selector=gender?'[data-gender="'+gender+'"]':wear?'[data-wear="'+wear+'"]':none?'[data-none="'+none+'"]':'.apron'
    preview.update(look)
    render()
    area.querySelector<HTMLButtonElement>(selector)?.focus({preventScroll:true})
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

// The shop samples one piece at a time. Only the explicit wear action changes the salon owner.
export function openFashion(root:HTMLElement,game:SalonGame){
  const s=game.state
  const items=wardrobeItems.filter(i=>i.price>0)
  const slots=[...new Set(items.map(i=>i.slot))]
  let piece=items[0]
  root.innerHTML='<div class="mirror"></div><section class="rail"><div class="fashion-head">'+
    '<label for="fashionSlot">'+t('Try on')+'</label><select id="fashionSlot">'+slots.map(slot=>'<option value="'+slot+'">'+t(labels[slot])+'</option>').join('')+
    '</select></div><div class="garments"></div><div class="fashion-action"></div></section>'
  const preview=mirror(root.querySelector('.mirror')!,s.look!,true)
  const select=root.querySelector<HTMLSelectElement>('select')!
  const list=root.querySelector<HTMLElement>('.garments')!
  const action=root.querySelector<HTMLElement>('.fashion-action')!
  const wallet=document.querySelector<HTMLElement>('#wallet')!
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
      game.buyFashion(piece.id)
      wallet.firstChild!.textContent=t('{n} coins',{n:s.cash})
      render()
    }
  }
  select.onchange=()=>{piece=items.find(i=>i.slot===select.value)!;render();list.scrollTop=0}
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
