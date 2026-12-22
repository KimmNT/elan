import { canPaint, formula, hasRecipe, missingSupplies, recipes, stepsFor } from '../content/recipes.ts'
import { handle } from '../content/handles.ts'
import { drawSamples, shopPanel } from './shop.ts'
import type { Bill, Design, Guest, SalonGame } from '../game/api.ts'
import { bills } from '../game/studio.ts'
import { balance } from '../content/salon.ts'
import { shopImage } from '../world/index.ts'
import { pets, pots, type Pet, type Pot } from '../content/home.ts'
import { symbol, iconLabel, nailPicture as swatch } from './pictures.ts'
import { paint, setBrushHandle } from './manicure.ts'
import { dressOwner } from './wardrobe.ts'
import { languages, language, review, setLanguage, t, tn } from '../i18n/index.ts'

export const get = (id:string) => document.getElementById(id)!
export const dialog = document.querySelector('dialog')!
const work = get('work')
export const painting = () => !work.hidden
const line = (label:string, amount:string|number) => '<div class="line"><span>'+label+'</span><b>'+amount+'</b></div>'
const service = (type:string) => t(type==='gel' ? 'Gel manicure' : 'Classic polish')
const coins = (n:number) => t('{n} coins',{n})
// Actions are named in English: the name picks the icon, and the button shows its translation.
type Action = [string,()=>void,string?]

function panel(label:string, title:string, body:string, actions:Action[], style='') {
  dialog.className=style
  get('notice').hidden=true
  dialog.innerHTML = '<div class="label">'+label+'</div><h1 id="title">'+title+'</h1>'+body+'<div class="actions"></div>'
  const buttons = dialog.querySelector('.actions')!
  for (const [name,fn,kind] of actions) {
    const button = document.createElement('button')
    const day = name.match(/^Open day (\d+)$/)
    button.append(symbol(day?'Open day':name),day?t('Open day {n}',{n:day[1]}):t(name))
    button.className=kind??''
    button.onclick=fn
    buttons.append(button)
  }
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop=0
}

export function panels(game:SalonGame, canReport:()=>boolean, nextDay:()=>void, movement:(mouse?:boolean)=>boolean) {
  const back = () => dialog.close()
  const dismiss:Action = ['Back to salon',back]
  const saved = (design:Design) => game.state.lookbook.some(d=>d.id===design.id)
  // Pick up the chosen handle, and let owners with more than one switch between them at the table.
  function brushes() {
    const button = get('brushPick')
    const owned = ['monogram', ...game.state.handles]
    const label = () => { button.textContent = t('Brush · {name}',{name:t(handle(game.state.handle)!.name)}) }
    setBrushHandle(game.state.handle)
    button.hidden = owned.length < 2
    label()
    button.onclick = () => {
      const next = owned[(owned.indexOf(game.state.handle)+1) % owned.length]
      if (game.useHandle(next)) { setBrushHandle(next); label() }
    }
  }
  function manicure(g:Guest) {
    const order = g.order!
    back()
    brushes()
    get('leavePractice').hidden=true
    work.hidden=false
    const request=g.originalDesign ?? order.design
    get('client').innerHTML=swatch(request)+'<span><b>'+g.name+'</b> · '+tn(request.name)+'<small>'+service(order.service)+'</small></span>'
    paint(order.design,quality=>{
      const bill = game.finish(g.id,quality)
      if (!bill) return
      work.hidden=true
      const actions:Action[]=[]
      if (!saved(bill.design)) actions.push(['Save to lookbook',()=>{ game.saveDesign(g.id); back() }])
      actions.push([game.state.team.cashier?'Continue':'Meet at register',back,'primary'])
      panel(t('Set complete · {n}% technique',{n:bill.quality}),tn(bill.design.name),
        swatch(bill.design)+'<p>'+t(game.state.team.cashier
          ?'{name} is heading to the register. Your cashier will collect {total} coins.'
          :'{name} is heading to the register. Walk over and click to collect {total} coins.',{name:g.name,total:bill.total})+'</p>'+
        (saved(bill.design)?'<small>'+t('Already in your lookbook.')+'</small>':''),actions)
    },request,color=>game.setShade(g.id,color))
  }
  function consult(g:Guest,index=0) {
    if (g.order) return manicure(g)
    const o = g.offers[index]
    const direct = o.kind==='Direct'
    const start = () => {
      if (game.start(g.id,index,saved(o.design)?o.design.id:undefined)) {
        manicure(game.state.guests.find(guest=>guest.id===g.id)!)
      }
    }
    const s=game.state
    const ready=canPaint(o.design,s)
    const missing=missingSupplies(o.design,s)
    const trendy=(d:Design)=>d.event!==undefined&&d.event===s.trend
    const trending=' · '+t('Trending')
    // Declining is always free: the guest leaves politely and the desk opens for the next one.
    const actions:Action[]=[dismiss,['Decline',()=>{if(game.decline(g.id))back()}]]
    if(direct)actions.push(['Offer a specialty',()=>offerStyle(g)])
    if(!direct&&s.team.technicians.length>s.guests.filter(other=>other.staff&&other.location==='station').length){
      actions.push(['Assign technician',()=>{if(game.delegateAdvice(g.id,index))back()}])
    }
    if(ready)actions.push([saved(o.design)?'Reuse saved set':'Start painting',start,'primary'])
    else actions.push(['Buy supplies',()=>shopPanel(game,'Recipes',()=>{
      // Turning on Manager mode in the shop can hand this guest to a technician, so only resume a consultation still the owner's.
      const now=game.state.guests.find(guest=>guest.id===g.id)
      if(now&&!now.staff&&now.location==='station')consult(now,index)
      else back()
    },practice),'primary'])
    const extras=t('{base} base',{base:o.base})+(o.art?' + '+t('{n} art',{n:o.art}):'')+
      (o.seasonal?' + '+t(trendy(o.design)?'{n} trending':'{n} seasonal',{n:o.seasonal}):'')+
      (o.bonus?' · +'+t('{n} room bonus',{n:o.bonus}):'')+' · '+t('Up to {n} tip',{n:o.tip})
    panel(service(o.service)+' · '+g.name+(trendy(o.design)?trending:''),
      direct?t('“I’d love {name}.”',{name:tn(o.design.name)}):t('“What would suit me?”'),
      '<div class="guest"><img class="portrait" src="'+shopImage(g.name)+'" alt="'+g.name+'"><div><b>'+t('{name} likes',{name:g.name})+'</b><div class="tastes">'+
      g.favorites.map(taste=>'<span>'+iconLabel(taste)+'</span>').join('')+'</div></div></div><div class="choices">'+
      g.offers.map(({design:d,price,kind},i)=>
        '<button class="choice" aria-pressed="'+(i===index)+'">'+swatch(d)+'<span>'+tn(d.name)+
        '<small>'+(direct ? t('{accent} finish',{accent:t(d.accent)}) : t(kind)+' · '+d.tags.map(tag=>t(tag)).join(', '))+(trendy(d)?trending:'')+
        (saved(d)?' · '+t('Saved'):'')+'</small></span><strong>'+coins(price)+'</strong></button>').join('')+
      '</div><small>'+extras+'</small>'+
      (ready?'':'<p class="summary">'+t('You don’t have enough supplies for this set: {list}. Restock them, offer a stocked specialty, or decline. Declining costs nothing.',
        {list:missing.map(m=>t(m.name)+' · '+coins(m.price)).join(', ')})+'</p>')+
      (stepsFor(o.design).length?'<p class="summary">'+tn(formula(o.design))+'</p>':''),actions)
    dialog.querySelectorAll<HTMLButtonElement>('.choice').forEach((b,i)=>b.onclick=()=>consult(g,i))
  }

  function offerStyle(g:Guest){
    const available=recipes.filter(r=>hasRecipe(r.id,game.state))
    panel(t('{name} · Specialties',{name:g.name}),t('Try a different style?'),
      '<p>'+t('Pick a stocked set to replace this request. Confirm the updated price with {name} before painting.',{name:g.name})+'</p>'+
      '<div class="choices">'+available.map(r=>'<button class="choice" data-offer="'+r.id+'"><canvas width="192" height="336" data-sample="recipe-'+r.id+'"></canvas><span>'+tn(r.name)+'<small>'+
        t('+{art} art · {n} layers',{art:15,n:r.steps.length})+'</small></span></button>').join('')+'</div>',
      [['Keep request',()=>consult(g)]])
    drawSamples()
    for(const b of dialog.querySelectorAll<HTMLButtonElement>('[data-offer]')) b.onclick=()=>{
      if(game.chooseStyle(g.id,b.dataset.offer!))consult(g)
    }
  }

  function checkout(b:Bill) {
    const pay = ()=>{
      const level=game.state.level
      const receipt=game.checkout(b.guestId)
      if (!receipt) return
      panel(t('Paid · +{total} coins · +{reputation} reputation',{total:receipt.total,reputation:receipt.reputation}),b.name+'  '+ '★'.repeat(b.stars),
        '<div class="guest"><img class="portrait" src="'+shopImage(b.name)+'" alt="'+b.name+'"><p>“'+review(b.comment)+'”</p></div>'+line(t('Technique'),b.quality+'%')+line(t('Style match'),b.fit+'%')+
        (level<game.state.level?'<p class="summary">'+t('Level {n} reached. Visit the salon menu to check your upgrades.',{n:game.state.level})+'</p>':''),
        [['Continue',back,'primary']])
    }
    panel(t('Checkout · {name}',{name:b.name}),tn(b.design.name),swatch(b.design)+line(service(b.service),b.base)+
      (b.art?line(t('Art'),b.art):'')+(b.seasonal?line(t('Seasonal or trending premium'),b.seasonal):'')+
      (b.bonus?line(t('Trending Decoration'),b.bonus):'')+line(t('Tip'),b.tip)+
      '<div class="line price">'+t('Total')+'<b>'+coins(b.total)+'</b></div>',[dismiss,['Collect payment',pay,'primary']])
  }

  function report() {
    const s=game.state
    if (!canReport()) return
    const sum=(key:'total'|'tip'|'seasonal'|'bonus') => s.receipts.reduce((n,b)=>n+b[key],0)
    const next=balance.thresholds[s.level]
    const staff=s.receipts.filter(b=>b.staff).length
    const count=s.receipts.length
    const average=count ? (s.receipts.reduce((n,b)=>n+b.stars,0)/count).toFixed(1)+' / 5' : t('No reviews')
    const clean=t(s.cleanliness<80?'Bring cleanliness back to 80% to remove the booking penalty.':'No cleanliness penalty.')
    const due=bills(s)
    const finances=()=>shopPanel(game,'Bills',report,practice)
    const actions:Action[]=[['Stay in salon',back],['Decorate',upgrades]]
    if(due.shortfall)actions.push(['Bills & loan',finances,'primary'])
    else actions.push(['Bills',finances],['Open day '+(s.day+1),()=>{back();nextDay()},'primary'])
    panel(t('Day {n} · Salon closed',{n:s.day}),t('Closing report'),
      '<div class="totals"><span>'+symbol('cash').outerHTML+t('Total income')+'<b>'+coins(sum('total'))+'</b></span><span>'+symbol('door').outerHTML+t('Served')+'<b>'+count+'</b></span><span>'+symbol('stars').outerHTML+t('Avg. review')+'<b>'+average+'</b></span></div>'+
      '<p>'+t('{n} missed',{n:s.missed})+' · '+(s.declined?t('{n} declined',{n:s.declined})+' · ':'')+t('{n} served by staff',{n:staff})+'</p>'+
      '<small>'+t('{tips} tips · {seasonal} seasonal and trending · {bonus} room bonus',{tips:sum('tip'),seasonal:sum('seasonal'),bonus:sum('bonus')})+'</small>'+
      line(t('Purchases'),s.spent)+line(t('Bills due'),due.total)+line(t('Income after costs'),sum('total')-s.spent-due.total)+
      (s.studio.debt?line(t('Loan balance'),s.studio.debt):'')+
      '<p>'+t('Level {level} · {reputation} reputation',{level:s.level,reputation:s.reputation+(next?' / '+next:'')})+'</p>'+
      (s.substitutes.length?'<details><summary>'+t('{n} swapped for lack of stock',{n:s.substitutes.length})+'</summary>'+
        s.substitutes.map(x=>'<p>'+x.name+'<small>'+t('Wanted {wanted} · got {got}',{wanted:tn(x.wanted),got:tn(x.got)})+'</small></p>').join('')+'</details>':'')+
      (s.restock.orders?'<p>'+t(s.restock.orders===1?'Auto-restock: {n} order · {coins} coins, included in purchases':
        'Auto-restock: {n} orders · {coins} coins, included in purchases',{n:s.restock.orders,coins:s.restock.spent})+'</p>':'')+
      (s.receipts.length?'<details><summary>'+t('Guest reviews')+'</summary>'+s.receipts.map(b=>'<p>'+b.name+' '+ '★'.repeat(b.stars)+'<small>'+review(b.comment)+'</small></p>').join('')+'</details>':'')+
      '<div class="summary">'+t('Cleanliness {n}% · {display} display',{n:s.cleanliness,display:t(s.display??'Everyday')})+'<small>'+clean+'</small></div>'+
      '<p>'+(due.shortfall?t('Short by {n} coins. Check Bills for a loan before reopening.',{n:due.shortfall}):
        t('Opening tomorrow pays {due} coins and leaves {left}. You can stay to clean or decorate.',{due:due.total,left:s.cash-due.total}))+'</p>',actions,'receipt')
  }

  function practice(d:Design,returnToBook:()=>void){
    back()
    brushes()
    work.hidden=false
    const quit=get('leavePractice')
    quit.hidden=false
    quit.onclick=()=>{work.hidden=true;quit.hidden=true;returnToBook()}
    get('client').innerHTML=swatch(d)+'<span>'+tn(d.name)+'<small>'+t('Practice · sample supplies')+'</small></span>'
    paint(d,(quality,result)=>{
      work.hidden=true
      quit.hidden=true
      panel(t('Practice · {n}% technique',{n:quality}),tn(result.name),swatch(result)+'<p>'+tn(formula(result))+'</p><small>'+t('Practice leaves your supplies, coins and guest orders unchanged.')+'</small>',
        [['Practice again',()=>practice(d,returnToBook)],['Recipe book',returnToBook,'primary']])
    })
  }
  function computer(){shopPanel(game,'Polish colors',back,practice)}
  function upgrades(){shopPanel(game,'Décor',game.state.phase==='closed'?report:menu,practice)}

  function pet(id:Pet) {
    const loved = game.state.cuddled.includes(id)
    const actions: Action[] = [dismiss, ['Pets & names',()=>shopPanel(game,'Décor',back,practice,'Pet')]]
    if (!loved) actions.push(['Pet',()=>{game.care(id);back()},'primary'])
    panel(t(pets[id].kind),'', '<img class="companion" src="'+shopImage(id)+'" alt="'+t(pets[id].kind)+'">'+
      '<p>'+t(loved?'Happy and settled for today. ♥':'A little company would be lovely.')+'</p>',actions)
    get('title').textContent = game.state.petNames[id]!
  }

  function plant(id:Pot) {
    const thirsty = id==='plant' ? game.state.dry : !game.state.watered.includes(id)
    const actions: Action[] = [dismiss, ['Plant styles',()=>shopPanel(game,'Décor',back,practice,'Tree')]]
    if (thirsty) actions.push(['Water',()=>{game.care(id);back()},'primary'])
    const image = id==='arrangement' && game.state.display ? game.state.display === 'Rainy season' ? 'decor' : game.state.display : 'plant-'+game.state.plants
    panel(t('Salon garden'),t(pots[id]),'<img class="companion" src="'+shopImage(image)+'" alt="'+t(pots[id])+'">'+
      '<p>'+t(thirsty ? id==='plant'?'The leaves are wilting. Water to restore 25% cleanliness.':'Give this pot a drink.':'The soil is still damp.')+'</p>',actions)
  }

  function lookbook() {
    panel(t('Saved sets'),t('Lookbook'),'<p>'+t('Save a finished manicure to use again on matching orders. Your technician can serve direct requests even if the set isn’t saved.')+'</p>'+
      '<div class="samples">'+game.state.lookbook.map(d=>'<div>'+swatch(d)+tn(d.name)+'</div>').join('')+'</div>',
      [['Back',menu,'primary']])
  }
  function creator() {
    dressOwner(dialog,game,back)
  }
  // One place for player preferences. Sound is planned, so it shows as unavailable.
  function settings() {
    const mouse=movement()
    panel(t('Salon settings'),t('Settings'),
      '<h3 class="setting">'+t('Movement')+'</h3>'+
      '<p>'+t('Choose how to walk around the salon. Left-click a nearby guest or object to interact.')+'</p>'+
      '<div class="choices">'+
      ['WASD','Right-click to move'].map((title,i)=>
        '<button class="choice" aria-pressed="'+(mouse===!!i)+'"><span>'+t(title)+'<small>'+
        t(i?'Right-click the floor to walk there. Right-click another spot to change course.':'Hold a key to walk. Combine two directions to move diagonally.')+
        '</small></span></button>').join('')+'</div>'+
      '<h3 class="setting">'+t('Sound')+'</h3>'+
      '<label class="setting-row"><input type="checkbox" disabled> '+t('Music and sound effects')+' <small>'+t('Coming soon')+'</small></label>'+
      '<h3 class="setting">'+t('Language')+'</h3>'+
      '<label class="setting-row language"><select id="language" aria-label="'+t('Language')+'">'+
      languages.map(l=>'<option value="'+l.id+'"'+(l.id===language?' selected':'')+' lang="'+l.id+'">'+l.name+'</option>').join('')+
      '</select> <small>'+t('The salon reloads in the new language. Your progress is saved first.')+'</small></label>',
      [['Back',menu],['Resume',back,'primary']])
    dialog.querySelectorAll<HTMLButtonElement>('.choice').forEach((button,i)=>{
      button.onclick=()=>{
        movement(!!i)
        dialog.querySelectorAll('.choice').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      }
    })
    const picker=dialog.querySelector<HTMLSelectElement>('#language')!
    picker.onchange=()=>setLanguage(picker.value as typeof language,()=>game.save())
  }
  function menu() {
    if(!game.state.look)return creator()
    const s=game.state
    const savedLocally=game.save()
    const close = ()=>panel(t('Day {n}',{n:s.day}),t('Close early?'),
      '<p>'+t('Stop arrivals and finish everyone you’ve welcomed. Guests still at the entrance will leave.')+'</p>',
      [['Back',menu],['Stop arrivals',()=>{game.closeEarly();back()},'primary']])
    const reset = ()=>panel(t('Local save'),t('Start over?'),
      '<p>'+t('This permanently erases your salon and owner, including clothes, coins, loans and saved designs. You’ll create a new owner and start again on day one.')+'</p>',
      [['Keep playing',menu],['Erase salon and owner',()=>{game.reset();creator()},'warning']])
    const buttons:Action[]=[
      ['Salon Update',()=>shopPanel(game,'Salon Update',menu,practice)],
      ['Storage',()=>shopPanel(game,'Storage',menu,practice)],
      ['Décor',()=>shopPanel(game,'Décor',menu,practice)],
      ['Recipes',()=>shopPanel(game,'Recipes',menu,practice)],
      ['Lookbook',lookbook],['Bills',()=>shopPanel(game,'Bills',menu,practice)],
      ['Wardrobe',()=>dressOwner(dialog,game,menu)],['Settings',settings]]
    if (s.phase==='open') buttons.push(['Close early',close])
    if (canReport()) buttons.push(['Day report',report])
    buttons.push(['Start over',reset],['Resume',back,'primary'])
    panel(t('Day {n} · Paused',{n:s.day}),'élan',
      '<div class="profile"><span>'+t('Level {n}',{n:s.level})+'</span><span>'+symbol('cash').outerHTML+coins(s.cash)+'</span><span>'+symbol('stars').outerHTML+t('{n} reputation',{n:s.reputation})+'</span></div>'+
      '<details class="help"><summary>'+t('How to play')+'</summary><p>'+t('Choose WASD or right-click in Settings. Walk close to a guest, desk or register and click its label. Drag down each nail until the circle fills.')+'</p>'+
      '<p>'+t('Open 09:00–17:00. Shop at the computer and practice for free in Recipes. Check Bills before buying. Opening the next day pays all expenses.')+'</p></details>'+
      '<small>'+t(savedLocally?'Saved in this browser.':'Storage unavailable. Progress lasts for this tab only.')+'</small>',buttons,'pause')
    const actions=dialog.querySelector('.actions')!
    dialog.querySelector('.label')!.textContent=t('{owner} · Day {n} · Paused',{owner:s.ownerName,n:s.day})
    const tiles=document.createElement('div')
    tiles.className='destinations'
    for(const button of Array.from(actions.children).slice(0,8))tiles.append(button)
    dialog.querySelector('.help')!.before(tiles)
    actions.insertAdjacentHTML('afterbegin','<a href="./index.html">'+t('Home')+'</a>')
  }
  return {menu,creator,consult,checkout,report,upgrades,computer,pet,plant}
}
