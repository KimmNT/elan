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

export const get = (id:string) => document.getElementById(id)!
export const dialog = document.querySelector('dialog')!
const work = get('work')
export const painting = () => !work.hidden
const line = (label:string, amount:string|number) => '<div class="line"><span>'+label+'</span><b>'+amount+'</b></div>'
const service = (type:string) => type==='gel' ? 'Gel manicure' : 'Classic polish'
type Action = [string,()=>void,string?]

function panel(label:string, title:string, body:string, actions:Action[]) {
  dialog.className=title==='élan'?'pause':title==='Closing report'?'receipt':''
  get('notice').hidden=true
  dialog.innerHTML = '<div class="label">'+label+'</div><h1 id="title">'+title+'</h1>'+body+'<div class="actions"></div>'
  const buttons = dialog.querySelector('.actions')!
  for (const [name,fn,style] of actions) {
    const button = document.createElement('button')
    button.append(symbol(name.startsWith('Open day')?'Open day':name),name)
    button.className=style??''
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
    const label = () => { button.textContent = 'Brush · '+handle(game.state.handle)!.name }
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
    get('client').innerHTML=swatch(request)+'<span><b>'+g.name+'</b> · '+request.name+'<small>'+service(order.service)+'</small></span>'
    paint(order.design,quality=>{
      const bill = game.finish(g.id,quality)
      if (!bill) return
      work.hidden=true
      const actions:Action[]=[]
      if (!saved(bill.design)) actions.push(['Save to lookbook',()=>{ game.saveDesign(g.id); back() }])
      actions.push([game.state.team.cashier?'Continue':'Meet at register',back,'primary'])
      panel('Set complete · '+bill.quality+'% technique',bill.design.name,
        swatch(bill.design)+'<p>'+g.name+' is heading to the register. '+(game.state.team.cashier?'Your cashier will collect ':'Walk over and click to collect ')+bill.total+' coins.</p>'+
        (saved(bill.design)?'<small>Already in your lookbook.</small>':''),actions)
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
    const ready=canPaint(o.design,s.supplies)
    const missing=missingSupplies(o.design,s.supplies)
    const trendy=(d:Design)=>d.event!==undefined&&d.event===s.trend
    // Declining is always free: the guest leaves politely and the desk opens for the next one.
    const actions:Action[]=[dismiss,['Decline',()=>{if(game.decline(g.id))back()}]]
    if(direct)actions.push(['Offer a specialty',()=>offerStyle(g)])
    if(!direct&&s.team.technicians.length>s.guests.filter(other=>other.staff&&other.location==='station').length){
      actions.push(['Assign technician',()=>{if(game.delegateAdvice(g.id,index))back()}])
    }
    if(ready)actions.push([saved(o.design)?'Reuse saved set':'Start painting',start,'primary'])
    else actions.push(['Buy supplies',()=>shopPanel(game,'Recipes',()=>consult(g,index),practice),'primary'])
    panel(service(o.service)+' · '+g.name+(trendy(o.design)?' · Trending':''),direct?'“I’d love '+o.design.name+'.”':'“What would suit me?”',
      '<div class="guest"><img class="portrait" src="'+shopImage(g.name)+'" alt="'+g.name+'"><div><b>'+g.name+' likes</b><div class="tastes">'+
      g.favorites.map(taste=>'<span>'+iconLabel(taste)+'</span>').join('')+'</div></div></div><div class="choices">'+
      g.offers.map(({design:d,price,kind},i)=>
        '<button class="choice" aria-pressed="'+(i===index)+'">'+swatch(d)+'<span>'+d.name+
        '<small>'+(direct ? d.accent+' finish' : kind+' · '+d.tags.join(', '))+(trendy(d)?' · Trending':'')+
        (saved(d)?' · Saved':'')+'</small></span><strong>'+price+' coins</strong></button>').join('')+
      '</div><small>'+o.base+' base'+(o.art?' + '+o.art+' art':'')+
      (o.seasonal?' + '+o.seasonal+(trendy(o.design)?' trending':' seasonal'):'')+
      (o.bonus?' · +'+o.bonus+' room bonus':'')+' · Up to '+o.tip+' tip</small>'+
      (ready?'':'<p class="summary">You don’t have the supplies for this set yet: '+
        missing.map(m=>m.name+' · '+m.price+' coins').join(', ')+
        '. Buy them, offer a stocked specialty, or decline. Declining costs nothing.</p>')+
      (stepsFor(o.design).length?'<p class="summary">'+formula(o.design)+'</p>':''),actions)
    dialog.querySelectorAll<HTMLButtonElement>('.choice').forEach((b,i)=>b.onclick=()=>consult(g,i))
  }

  function offerStyle(g:Guest){
    const available=recipes.filter(r=>hasRecipe(r.id,game.state.supplies))
    panel(g.name+' · Specialties','Try a different style?',
      '<p>Pick a stocked set to replace this request. Confirm the updated price with '+g.name+' before painting.</p>'+
      '<div class="choices">'+available.map(r=>'<button class="choice" data-offer="'+r.id+'"><canvas width="192" height="336" data-sample="recipe-'+r.id+'"></canvas><span>'+r.name+'<small>+'+15+' art · '+r.steps.length+' layers</small></span></button>').join('')+'</div>',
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
      panel('Paid · +'+receipt.total+' coins · +'+receipt.reputation+' reputation',b.name+'  '+ '★'.repeat(b.stars),
        '<div class="guest"><img class="portrait" src="'+shopImage(b.name)+'" alt="'+b.name+'"><p>“'+b.comment+'”</p></div>'+line('Technique',b.quality+'%')+line('Style match',b.fit+'%')+
        (level<game.state.level?'<p class="summary">Level '+game.state.level+' reached. Visit the salon menu to check your upgrades.</p>':''),
        [['Continue',back,'primary']])
    }
    panel('Checkout · '+b.name,b.design.name,swatch(b.design)+line(service(b.service),b.base)+
      (b.art?line('Art',b.art):'')+(b.seasonal?line('Seasonal or trending premium',b.seasonal):'')+
      (b.bonus?line('Trending Decoration',b.bonus):'')+line('Tip',b.tip)+
      '<div class="line price">Total<b>'+b.total+' coins</b></div>',[dismiss,['Collect payment',pay,'primary']])
  }

  function report() {
    const s=game.state
    if (!canReport()) return
    const sum=(key:'total'|'tip'|'seasonal'|'bonus') => s.receipts.reduce((n,b)=>n+b[key],0)
    const next=balance.thresholds[s.level]
    const staff=s.receipts.filter(b=>b.staff).length
    const count=s.receipts.length
    const average=count ? (s.receipts.reduce((n,b)=>n+b.stars,0)/count).toFixed(1)+' / 5' : 'No reviews'
    const clean=s.cleanliness<80?'Bring cleanliness back to 80% to remove the booking penalty.':'No cleanliness penalty.'
    const due=bills(s)
    const finances=()=>shopPanel(game,'Bills',report,practice)
    const actions:Action[]=[['Stay in salon',back],['Decorate',upgrades]]
    if(due.shortfall)actions.push(['Bills & loan',finances,'primary'])
    else actions.push(['Bills',finances],['Open day '+(s.day+1),()=>{back();nextDay()},'primary'])
    panel('Day '+s.day+' · Salon closed','Closing report',
      '<div class="totals"><span>'+symbol('cash').outerHTML+'Total income<b>'+sum('total')+' coins</b></span><span>'+symbol('door').outerHTML+'Served<b>'+count+'</b></span><span>'+symbol('stars').outerHTML+'Avg. review<b>'+average+'</b></span></div>'+
      '<p>'+s.missed+' missed · '+(s.declined?s.declined+' declined · ':'')+staff+' served by staff</p>'+
      '<small>'+sum('tip')+' tips · '+sum('seasonal')+' seasonal and trending · '+sum('bonus')+' room bonus</small>'+
      line('Purchases',s.spent)+line('Bills due',due.total)+line('Income after costs',sum('total')-s.spent-due.total)+
      (s.studio.debt?line('Loan balance',s.studio.debt):'')+
      '<p>Level '+s.level+' · '+s.reputation+(next?' / '+next:'')+' reputation</p>'+
      (s.receipts.length?'<details><summary>Guest reviews</summary>'+s.receipts.map(b=>'<p>'+b.name+' '+ '★'.repeat(b.stars)+'<small>'+b.comment+'</small></p>').join('')+'</details>':'')+
      '<div class="summary">Cleanliness '+s.cleanliness+'% · '+(s.display??'Everyday')+' display<small>'+clean+'</small></div>'+
      '<p>'+(due.shortfall?'Short by '+due.shortfall+' coins. Check Bills for a loan before reopening.':
        'Opening tomorrow pays '+due.total+' coins and leaves '+(s.cash-due.total)+'. You can stay to clean or decorate.')+'</p>',actions)
  }

  function practice(d:Design,returnToBook:()=>void){
    back()
    brushes()
    work.hidden=false
    const quit=get('leavePractice')
    quit.hidden=false
    quit.onclick=()=>{work.hidden=true;quit.hidden=true;returnToBook()}
    get('client').innerHTML=swatch(d)+'<span>'+d.name+'<small>Practice · sample supplies</small></span>'
    paint(d,(quality,result)=>{
      work.hidden=true
      quit.hidden=true
      panel('Practice · '+quality+'% technique',result.name,swatch(result)+'<p>'+formula(result)+'</p><small>Practice leaves your supplies, coins and guest orders unchanged.</small>',
        [['Practice again',()=>practice(d,returnToBook)],['Recipe book',returnToBook,'primary']])
    })
  }
  function computer(){shopPanel(game,'Polish colors',back,practice)}
  function upgrades(){shopPanel(game,'Décor',game.state.phase==='closed'?report:menu,practice)}

  function pet(id:Pet) {
    const loved = game.state.cuddled.includes(id)
    const actions: Action[] = [dismiss, ['Pets & names',()=>shopPanel(game,'Décor',back,practice,'Pet')]]
    if (!loved) actions.push(['Pet',()=>{game.care(id);back()},'primary'])
    panel(pets[id].kind,'', '<img class="companion" src="'+shopImage(id)+'" alt="'+pets[id].kind+'">'+
      '<p>'+(loved?'Happy and settled for today. ♥':'A little company would be lovely.')+'</p>',actions)
    get('title').textContent = game.state.petNames[id]!
  }

  function plant(id:Pot) {
    const thirsty = id==='plant' ? game.state.dry : !game.state.watered.includes(id)
    const actions: Action[] = [dismiss, ['Plant styles',()=>shopPanel(game,'Décor',back,practice,'Tree')]]
    if (thirsty) actions.push(['Water',()=>{game.care(id);back()},'primary'])
    const image = id==='arrangement' && game.state.display ? game.state.display === 'Rainy season' ? 'decor' : game.state.display : 'plant-'+game.state.plants
    panel('Salon garden',pots[id],'<img class="companion" src="'+shopImage(image)+'" alt="'+pots[id]+'">'+
      '<p>'+(thirsty ? id==='plant'?'The leaves are wilting. Water to restore 25% cleanliness.':'Give this pot a drink.':'The soil is still damp.')+'</p>',actions)
  }

  function lookbook() {
    panel('Saved sets','Lookbook','<p>Save a finished manicure to use again on matching orders. Your technician can serve direct requests even if the set isn’t saved.</p>'+
      '<div class="samples">'+game.state.lookbook.map(d=>'<div>'+swatch(d)+d.name+'</div>').join('')+'</div>',
      [['Back',menu,'primary']])
  }
  function creator() {
    dressOwner(dialog,game,back)
  }
  // One place for player preferences. Sound and other languages are planned, so they show as unavailable.
  function settings() {
    const mouse=movement()
    panel('Salon settings','Settings',
      '<h3 class="setting">Movement</h3>'+
      '<p>Choose how to walk around the salon. Left-click a nearby guest or object to interact.</p>'+
      '<div class="choices">'+
      ['WASD','Right-click to move'].map((title,i)=>
        '<button class="choice" aria-pressed="'+(mouse===!!i)+'"><span>'+title+'<small>'+
        (i?'Right-click the floor to walk there. Right-click another spot to change course.':'Hold a key to walk. Combine two directions to move diagonally.')+
        '</small></span></button>').join('')+'</div>'+
      '<h3 class="setting">Sound</h3>'+
      '<label class="setting-row"><input type="checkbox" disabled> Music and sound effects <small>Coming soon</small></label>'+
      '<h3 class="setting">Language</h3>'+
      '<label class="setting-row"><select disabled><option>English</option></select> <small>More languages later</small></label>',
      [['Back',menu],['Resume',back,'primary']])
    dialog.querySelectorAll<HTMLButtonElement>('.choice').forEach((button,i)=>{
      button.onclick=()=>{
        movement(!!i)
        dialog.querySelectorAll('.choice').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      }
    })
  }
  function menu() {
    if(!game.state.look)return creator()
    const s=game.state
    const savedLocally=game.save()
    const close = ()=>panel('Day '+s.day,'Close early?',
      '<p>Stop arrivals and finish everyone you’ve welcomed. Guests still at the entrance will leave.</p>',
      [['Back',menu],['Stop arrivals',()=>{game.closeEarly();back()},'primary']])
    const reset = ()=>panel('Local save','Start over?',
      '<p>This permanently erases your salon and owner, including clothes, coins, loans and saved designs. You’ll create a new owner and start again on day one.</p>',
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
    panel('Day '+s.day+' · Paused','élan',
      '<div class="profile"><span>Level '+s.level+'</span><span>'+symbol('cash').outerHTML+s.cash+' coins</span><span>'+symbol('stars').outerHTML+s.reputation+' reputation</span></div>'+
      '<details class="help"><summary>How to play</summary><p>Choose WASD or right-click in Settings. Walk close to a guest, desk or register and click its label. Drag down each nail until the circle fills.</p>'+
      '<p>Open 09:00–17:00. Shop at the computer and practice for free in Recipes. Check Bills before buying. Opening the next day pays all expenses.</p></details>'+
      '<small>'+(savedLocally?'Saved in this browser.':'Storage unavailable. Progress lasts for this tab only.')+'</small>',buttons)
    const actions=dialog.querySelector('.actions')!
    dialog.querySelector('.label')!.textContent=s.ownerName+' · Day '+s.day+' · Paused'
    const tiles=document.createElement('div')
    tiles.className='destinations'
    for(const button of Array.from(actions.children).slice(0,8))tiles.append(button)
    dialog.querySelector('.help')!.before(tiles)
    actions.insertAdjacentHTML('afterbegin','<a href="./index.html">Home</a>')
  }
  return {menu,creator,consult,checkout,report,upgrades,computer,pet,plant}
}
