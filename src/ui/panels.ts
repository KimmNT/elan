import { formula, hasRecipe, recipes, stepsFor } from '../content/recipes.ts'
import { drawSamples, shopPanel } from './shop.ts'
import type { Bill, Design, Guest, SalonGame } from '../game/api.ts'
import { balance } from '../content/salon.ts'
import { paint } from './manicure.ts'

export const get = (id:string) => document.getElementById(id)!
export const dialog = document.querySelector('dialog')!
const work = get('work')
export const painting = () => !work.hidden
const line = (label:string, amount:string|number) => '<div class="line"><span>'+label+'</span><b>'+amount+'</b></div>'
const swatch = (d:Design) => '<i class="swatch" style="--shade:'+d.color+'"></i>'
const service = (type:string) => type==='gel' ? 'Gel manicure' : 'Classic polish'
type Action = [string,()=>void,string?]

function panel(label:string, title:string, body:string, actions:Action[]) {
  dialog.classList.remove('catalog')
  get('notice').hidden=true
  dialog.innerHTML = '<div class="label">'+label+'</div><h1 id="title">'+title+'</h1>'+body+'<div class="actions"></div>'
  const buttons = dialog.querySelector('.actions')!
  for (const [name,fn,style] of actions) {
    const button = document.createElement('button')
    button.textContent=name
    button.className=style??''
    button.onclick=fn
    buttons.append(button)
  }
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop=0
}

export function panels(game:SalonGame) {
  let reportedDay = 0
  function showClosingReportOnce() {
    if (game.state.phase !== 'closed') reportedDay = 0
    else if (game.state.day !== reportedDay) report()
  }
  const back = () => dialog.close()
  const resume = () => game.state.phase==='closed' ? report() : back()
  const dismiss:Action = ['Back to salon',back]
  const saved = (design:Design) => game.state.lookbook.some(d=>d.id===design.id)
  function manicure(g:Guest) {
    const order = g.order!
    back()
    get('leavePractice').hidden=true
    work.hidden=false
    get('client').innerHTML=swatch(order.design)+'<span><b>'+g.name+'</b> · '+order.design.name+'<small>'+service(order.service)+'</small></span>'
    paint(order.design,quality=>{
      const bill = game.finish(g.id,quality)
      if (!bill) return
      work.hidden=true
      const actions:Action[]=[]
      if (!saved(bill.design)) actions.push(['Save to lookbook',()=>{ game.saveDesign(g.id); back() }])
      actions.push(['Meet at register',back,'primary'])
      panel('Set complete · '+bill.quality+'% technique',bill.design.name,
        '<p>'+g.name+' is heading to the register. Walk over and click to collect '+bill.total+' coins.</p>'+
        (saved(bill.design)?'<small>Already in your lookbook.</small>':''),actions)
    })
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
    const actions:Action[]=[dismiss]
    if(direct)actions.push(['Offer a specialty',()=>offerStyle(g)])
    actions.push([saved(o.design)?'Reuse saved set':'Start painting',start,'primary'])
    panel(service(o.service)+' · '+g.name,direct?'“I’d love '+o.design.name+'.”':'“What would suit me?”',
      '<p>Likes '+g.favorites.join(' · ')+'</p><div class="choices">'+
      g.offers.map(({design:d,price,kind},i)=>
        '<button class="choice" aria-pressed="'+(i===index)+'">'+swatch(d)+'<span>'+d.name+
        '<small>'+(direct ? d.accent+' finish' : kind+' · '+d.tags.join(', '))+
        (saved(d)?' · Saved':'')+'</small></span><strong>'+price+' coins</strong></button>').join('')+
      '</div><small>'+o.base+' base'+(o.art?' + '+o.art+' art':'')+(o.seasonal?' + '+o.seasonal+' seasonal':'')+
      (o.bonus?' · +'+o.bonus+' room bonus':'')+' · Up to '+o.tip+' tip</small>'+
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
        '<p>“'+b.comment+'”</p>'+line('Technique',b.quality+'%')+line('Style match',b.fit+'%')+
        (level<game.state.level?'<p class="summary">Level '+game.state.level+' reached. Visit the salon menu to check your upgrades.</p>':''),
        [[game.state.phase==='closed'?'View closing report':'Continue',resume,'primary']])
    }
    panel('Checkout · '+b.name,b.design.name,line(service(b.service),b.base)+
      (b.art?line('Art',b.art):'')+(b.seasonal?line('Seasonal premium',b.seasonal):'')+
      (b.bonus?line('Trending Decoration',b.bonus):'')+line('Tip',b.tip)+
      '<div class="line price">Total<b>'+b.total+' coins</b></div>',[dismiss,['Collect payment',pay,'primary']])
  }

  function report() {
    const s=game.state
    if (s.phase!=='closed') return
    reportedDay=s.day
    const sum=(key:'total'|'tip'|'seasonal'|'bonus') => s.receipts.reduce((n,b)=>n+b[key],0)
    const next=balance.thresholds[s.level]
    const staff=s.receipts.filter(b=>b.staff).length
    const count=s.receipts.length
    const average=count ? (s.receipts.reduce((n,b)=>n+b.stars,0)/count).toFixed(1)+' / 5' : 'No reviews'
    const clean=s.cleanliness<80?'Bring cleanliness back to 80% to remove the booking penalty.':'No cleanliness penalty.'
    panel('Day '+s.day+' · Salon closed','Closing report',
      '<div class="totals"><span>Total income<b>'+sum('total')+' coins</b></span><span>Served<b>'+count+'</b></span><span>Avg. review<b>'+average+'</b></span></div>'+
      '<p>'+s.missed+' missed · '+staff+' served by staff</p>'+
      '<small>'+sum('tip')+' tips · '+sum('seasonal')+' seasonal · '+sum('bonus')+' room bonus</small>'+
      line('Spent',s.spent)+line('Net change',sum('total')-s.spent)+
      '<p>Level '+s.level+' · '+s.reputation+(next?' / '+next:'')+' reputation</p>'+
      (s.receipts.length?'<details><summary>Guest reviews</summary>'+s.receipts.map(b=>'<p>'+b.name+' '+ '★'.repeat(b.stars)+'<small>'+b.comment+'</small></p>').join('')+'</details>':'')+
      '<div class="summary">Tomorrow · '+s.forecast+' guests<small>Cleanliness '+s.cleanliness+'% · '+(s.display??'Everyday')+' display. '+clean+'</small></div>'+
      '<p>Stay to clean or decorate as long as you like. Open the next day when you’re ready.</p>',
      [['Stay in salon',back],['Decorate',upgrades],['Open day '+(s.day+1),()=>{if(game.nextDay()) back()},'primary']])
  }

  function practice(d:Design,returnToBook:()=>void){
    back()
    work.hidden=false
    const quit=get('leavePractice')
    quit.hidden=false
    quit.onclick=()=>{work.hidden=true;quit.hidden=true;returnToBook()}
    get('client').innerHTML=swatch(d)+'<span>'+d.name+'<small>Practice · sample supplies</small></span>'
    paint(d,quality=>{
      work.hidden=true
      quit.hidden=true
      panel('Practice · '+quality+'% technique',d.name,'<p>'+formula(d)+'</p><small>Practice leaves your supplies, coins and guest orders unchanged.</small>',
        [['Practice again',()=>practice(d,returnToBook)],['Recipe book',returnToBook,'primary']])
    })
  }
  function computer(){shopPanel(game,'Polish colors',back,practice)}
  function upgrades(){shopPanel(game,'Décor',game.state.phase==='closed'?report:menu,practice)}

  function lookbook() {
    panel('Saved sets','Lookbook','<p>Save a finished manicure to use again on matching orders. A hired technician can repeat saved requests.</p>'+
      game.state.lookbook.map(d=>'<div class="line"><div class="row">'+swatch(d)+d.name+'</div></div>').join(''),
      [['Back',menu,'primary']])
  }
  function menu() {
    const s=game.state
    const savedLocally=game.save()
    const close = ()=>panel('Day '+s.day,'Close early?',
      '<p>Stop arrivals and finish everyone you’ve welcomed. Guests still at the entrance will leave.</p>',
      [['Back',menu],['Stop arrivals',()=>{game.closeEarly();resume()},'primary']])
    const reset = ()=>panel('Local save','Start over?',
      '<p>This erases your progress in this browser and opens day one again.</p>',
      [['Keep playing',menu],['Erase and restart',()=>{game.reset();back()},'warning']])
    const buttons:Action[]=[['Salon upgrades',upgrades],['Storage',()=>shopPanel(game,'Storage',menu,practice)],
      ['Recipes',()=>shopPanel(game,'Recipes',menu,practice)],['Lookbook',lookbook]]
    if (s.phase==='open') buttons.push(['Close early',close])
    if (s.phase==='closed') buttons.push(['Day report',report])
    buttons.push(['Start over',reset],['Resume',back,'primary'])
    panel('Day '+s.day+' · Paused','élan',
      '<p>Level '+s.level+' · '+s.cash+' coins · '+s.reputation+' reputation</p>'+
      '<p>Move with WASD. Walk close to a guest, desk or register and click its label. Drag down each nail until the circle fills.</p>'+
      '<p>Hours · 09:00–17:00. Click the computer at the register to shop with salon coins. Practice a recipe for free or stock its supplies to offer it to guests.</p>'+
      '<small>'+(savedLocally?'Saved in this browser.':'Storage unavailable. Progress lasts for this tab only.')+'</small>',buttons)
    dialog.querySelector('.actions')!.insertAdjacentHTML('afterbegin','<a href="./index.html">Home</a>')
  }
  return {menu,consult,checkout,report,upgrades,computer,showClosingReportOnce}
}
