import type { Role, SalonGame, State } from '../game/api.ts'
import { payroll, supportPay } from '../game/studio.ts'
import { canManage, hirePrices, stationCount } from '../game/team.ts'
import { countdown } from '../game/pace.ts'
import { shiftPreference } from '../game/shift-preference.ts'
import { balance, services, shop } from '../content/salon.ts'
import { symbol } from './pictures.ts'
import { shopImage } from '../world/index.ts'
import { t } from '../i18n/index.ts'
import { firstStore, staffOutfit, type UniformPair } from '../content/uniform.ts'
import { bindUniformPicker, uniformPickerView, type PickerFocus } from './uniform-picker.ts'
import { changeUniform } from './uniform.ts'
import { pageCheck } from './page-check.ts'
import './uniform-picker.css'

type Section = 'Team' | 'Expansion' | 'Uniform'
const roles: Record<Role, [string, string, string]> = {
  junior: ['Junior technician', 'desk', ''],
  senior: ['Senior technician', 'stars', ''],
  greeter: ['Greeter', 'door', 'Welcomes arrivals and sends them to an open desk.'],
  cashier: ['Cashier', 'till', 'Collects payments in order at the register.'],
  cleaner: ['Cleaner', 'care', 'Sweeps footprints and waters the plants.']
}

function purchase(s:State, verb:string, price:number, action:string, level:number, blocked='') {
  const reason = s.level<level ? t('Level {n} required',{n:level}) : blocked ||
    (s.cash<price ? t('Need {n} more coins',{n:price-s.cash}) : '')
  return '<span class="hire-action"><button class="primary" '+action+(reason?' disabled':'')+'>'+
    t(verb)+' · '+price+'</button>'+(reason?'<small>'+reason+'</small>':'')+'</span>'
}

function staff(s:State,confirming:boolean) {
  const team=s.team
  const full=team.technicians.length>=stationCount(s)
  const roster=team.technicians.map((rank,i)=>{
    const job=s.guests.find(g=>g.location==='station' && g.technician===i)
    const status=job?t('Desk {desk} · {name} · {n}s',{desk:job.station!+1,name:job.name,n:countdown(s,job.remaining,shiftPreference.get())}):t('Available')
    const promote=rank==='junior'?purchase(s,'Promote',hirePrices.senior-hirePrices.junior,
      'data-promote="'+i+'"',4,job?t('Finish this set first'):''):''
    return '<article><div><b>'+t(rank==='junior'?'Tech {n} · Junior':'Tech {n} · Senior',{n:i+1})+'</b><small>'+status+'</small></div>'+promote+'</article>'
  }).join('')
  const cards=(Object.keys(roles) as Role[]).map(role=>{
    const [english,icon,task]=roles[role]
    const name=t(english)
    const tech=role==='junior'||role==='senior'
    const wage=tech ? t('{base} daily + {job} per set',{base:payroll[role].base,job:payroll[role].perJob}) : t('{n} daily',{n:supportPay})
    const speed=s.owned.includes('speed')?balance.speed:1
    const seconds=(service:keyof typeof services)=>{
      const work=Math.ceil(speed*services[service][role==='senior'?'seniorSeconds':'seconds'])
      return Math.ceil(work*shiftPreference.get()*60/s.duration)
    }
    const description=task ? t(task) : t('{quality}% technique · {classic}s classic, {gel}s gel',
      {quality:role==='senior'?balance.seniorQuality:balance.staffQuality,classic:seconds('classic'),gel:seconds('gel')})
    const action=!tech && team[role]?'<strong class="equipped">'+t('On staff')+'</strong>':
      purchase(s,'Hire',hirePrices[role],'data-hire="'+role+'" aria-label="'+t('Hire {name} for {n} coins',{name,n:hirePrices[role]})+'"',4,
        tech&&full?t(stationCount(s)===4?'All desks staffed':'Add a desk first'):'')
    return '<article>'+symbol(icon).outerHTML+'<div><b>'+name+'</b><small>'+description+'</small><small class="wage">'+wage+'</small></div>'+action+'</article>'
  })
  const missing=[!team.technicians.length && 'technician',!team.greeter && 'greeter',!team.cashier && 'cashier'].filter(Boolean) as string[]
  // Manager mode locks once on, so turning it on asks first, inside the panel.
  const control=team.manager?'<strong class="equipped">'+t('On for good')+'</strong>':
    confirming?'':'<button id="manager" '+(canManage(team)?'':'disabled')+'>'+t('Off · Turn on')+'</button>'
  const ask=confirming&&!team.manager?'<div class="manager-confirm" role="group" aria-labelledby="manager-ask">'+
    '<p id="manager-ask">'+t('Manager mode stays on for good. Your team will handle guest visits, and you can set up automatic restocking.')+'</p>'+
    '<button class="primary" id="manager-yes">'+t('Turn on for good')+'</button><button id="manager-no">'+t('Not yet')+'</button></div>':''
  return '<section class="manager"><div><b>'+t('Manager mode')+'</b><small>'+
    (team.manager?t('Your team runs the shift. Set automatic orders under Restock.'):
      missing.length?t('Still needed · {roles}',{roles:missing.map(role=>t(role)).join(', ')}):t('Your team can run the shift, even while you’re out.'))+
    '</small></div>'+control+'</section>'+ask+
    '<p class="rack-note">'+t('Staff handle their own tasks as soon as you hire them. Manager mode also lets technicians choose favorites and offer stocked alternatives.')+'</p>'+
    '<div class="team-grid"><section><h2>'+t('Technicians')+'</h2>'+roster+cards.slice(0,2).join('')+
    '</section><section><h2>'+t('Front of house')+'</h2>'+cards.slice(2).join('')+'</section></div>'+
    '<p class="rack-note">'+t('One technician per desk. Hiring adds a teammate. Promote an idle junior to senior for the price difference. Today’s bills include new hires and promotions.')+'</p>'
}

function expansion(s:State) {
  const upgrades=shop.filter(item=>['desk','wing','fourth','speed'].includes(item.id))
  return '<p class="rack-note">'+t('Each new desk makes room for another technician and attracts more guests from the next morning.')+'</p>'+
    '<div class="products">'+upgrades.map(({id,name,description,level,price})=>{
      const requires=id==='wing'&&!s.owned.includes('desk')?t('Add the second desk first'):
        id==='fourth'&&!s.owned.includes('wing')?t('Expand the salon first'):''
      const rent=id==='desk'?' '+t('Rent rises to 50 per day.'):id==='wing'?' '+t('Rent rises to 65 per day.'):''
      const action=s.owned.includes(id)?'<strong class="equipped">'+t('In use')+'</strong>':
        purchase(s,'Buy',price,'data-buy="'+id+'"',level,requires)
      return '<article class="product"><img alt="" src="'+shopImage(id==='speed'?'speed':'desk')+'">'+
        '<div><b>'+t(name)+'</b><small>'+t(description)+rent+'</small>'+action+'</div></article>'
    }).join('')+'</div>'
}

export function teamPanel(game:SalonGame) {
  let section:Section='Team', confirming=false
  // The Uniform section: the colours being tried (not saved until Save), the swatch to refocus after a redraw, the last result.
  let draft:UniformPair|null=null, pickerFocus:PickerFocus|undefined, uniformNote=''
  function uniformSection(){
    const current=game.uniformFor(firstStore)
    // Bought once at the Décor store; the colours are chosen here, in this store's own menu.
    if(!current)return '<p class="rack-note">'+t('Staff uniforms are sold at the Décor store in town. Buy one there, then choose your staff’s colours here.')+'</p>'
    const shown=draft??current
    const preview='<img alt="" src="'+shopImage('tech',staffOutfit(shown))+'">'
    return '<p class="rack-note">'+t('Everyone on staff wears these colours in this store, whatever their job. The picture shows the colours before you save them.')+'</p>'+
      uniformPickerView({draft:shown,current,preview})+'<p class="rack-note" role="status">'+uniformNote+'</p>'
  }
  function view(){
    const s=game.state
    const count=stationCount(s)
    return '<div class="team-nav">'+(['Team','Expansion','Uniform'] as const).map(tab=>
      '<button data-section="'+tab+'" aria-pressed="'+(section===tab)+'">'+t(tab)+'</button>').join('')+
      '<span>'+t(count===1?'{staffed} / {n} desk staffed':'{staffed} / {n} desks staffed',{staffed:s.team.technicians.length,n:count})+'</span></div>'+
      (section==='Team'?staff(s,confirming):section==='Expansion'?expansion(s):uniformSection())
  }
  function bind(root:HTMLElement,redraw:()=>void){
    if(section==='Uniform'){
      const current=game.uniformFor(firstStore)
      if(current){
        const focus=pickerFocus
        pickerFocus=undefined
        bindUniformPicker(root,draft??current,{
          draft(pair,at){draft=pair;pickerFocus=at;uniformNote='';redraw()},
          save(pair){
            // Same claim and freshness checks as the purchase: a page that lost the salon, or read an older save, writes nothing.
            const check=pageCheck()
            const result=check?changeUniform(game,check,firstStore,pair):'lost'
            // A lost claim shows the page's takeover notice; this panel stays as it was.
            if(result==='lost')return
            uniformNote=result==='unsaved'?t('Couldn’t save. Your colours are unchanged.'):
              result==='stale'?t('Your salon changed in another tab. Reload this page to keep working.'):
              result==='locked'?t('Buy the staff uniform at the Décor store first.'):
              result==='invalid'?t('Those colours do not go together. Pick again.'):
              t('Colours saved. Your staff wear them now.')
            // Only a write that held clears the draft, so "In use" appears after the save, never before.
            if(result==='set'||result==='same')draft=null
            redraw()
          }
        },focus)
      }
    }
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-section]'))button.onclick=()=>{
      section=button.dataset.section as Section
      // Colours tried but not saved are dropped on leaving the section.
      draft=null;uniformNote=''
      root.scrollTop=0
      redraw()
    }
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-hire]'))button.onclick=()=>{
      if(game.hire(button.dataset.hire as Role))redraw()
    }
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-promote]'))button.onclick=()=>{
      if(game.promote(Number(button.dataset.promote)))redraw()
    }
    // redraw() rebuilds the dialog, so look the button up again in the document afterwards.
    const find=(id:string)=>document.getElementById(id) as HTMLButtonElement|null
    const focusAfter=(id:string)=>{redraw();find(id)?.focus()}
    const toggle=find('manager')
    if(toggle)toggle.onclick=()=>{confirming=true;focusAfter('manager-no')}
    const yes=find('manager-yes'), no=find('manager-no')
    // The confirm buttons are gone after the redraw, so keyboard focus moves to the new Restock tab.
    if(yes)yes.onclick=()=>{confirming=false;game.setManager(true);redraw()
      document.querySelector<HTMLElement>('dialog[open] [data-tab="Restock"]')?.focus()}
    if(no)no.onclick=()=>{confirming=false;focusAfter('manager')}
  }
  return { view, bind }
}
