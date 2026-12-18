import type { Role, SalonGame, State } from '../game/api.ts'
import { payroll, supportPay } from '../game/studio.ts'
import { canManage, hirePrices, stationCount } from '../game/team.ts'
import { balance, services, shop } from '../content/salon.ts'
import { symbol } from './pictures.ts'
import { shopImage } from '../world/index.ts'

type Section = 'Team' | 'Expansion'
const roles: Record<Role, [string, string, string]> = {
  junior: ['Junior technician', 'desk', ''],
  senior: ['Senior technician', 'stars', ''],
  greeter: ['Greeter', 'door', 'Welcomes arrivals and sends them to an open desk.'],
  cashier: ['Cashier', 'till', 'Collects payments in order at the register.'],
  cleaner: ['Cleaner', 'care', 'Sweeps footprints and waters the tall plant.']
}

function purchase(s:State, verb:string, price:number, action:string, level:number, blocked='') {
  const reason = s.level<level ? 'Level '+level+' required' : blocked ||
    (s.cash<price ? 'Need '+(price-s.cash)+' more coins' : '')
  return '<span class="hire-action"><button class="primary" '+action+(reason?' disabled':'')+'>'+
    verb+' · '+price+'</button>'+(reason?'<small>'+reason+'</small>':'')+'</span>'
}

function staff(s:State) {
  const team=s.team
  const full=team.technicians.length>=stationCount(s)
  const roster=team.technicians.map((rank,i)=>{
    const job=s.guests.find(g=>g.location==='station' && g.technician===i)
    const status=job?'Desk '+(job.station!+1)+' · '+job.name+' · '+Math.ceil(job.remaining)+'s':'Available'
    const promote=rank==='junior'?purchase(s,'Promote',hirePrices.senior-hirePrices.junior,
      'data-promote="'+i+'"',4,job?'Finish this set first':''):''
    return '<article><div><b>Tech '+(i+1)+' · '+(rank==='junior'?'Junior':'Senior')+'</b><small>'+status+'</small></div>'+promote+'</article>'
  }).join('')
  const cards=(Object.keys(roles) as Role[]).map(role=>{
    const [name,icon,task]=roles[role]
    const tech=role==='junior'||role==='senior'
    const wage=tech ? payroll[role].base+' daily + '+payroll[role].perJob+' per set' : supportPay+' daily'
    const speed=s.owned.includes('speed')?balance.speed:1
    const seconds=(service:keyof typeof services)=>Math.ceil(speed*services[service][role==='senior'?'seniorSeconds':'seconds'])
    const description=task || (role==='senior'?balance.seniorQuality:balance.staffQuality)+
      '% technique · '+seconds('classic')+'s classic, '+seconds('gel')+'s gel'
    const action=!tech && team[role]?'<strong class="equipped">On staff</strong>':
      purchase(s,'Hire',hirePrices[role],'data-hire="'+role+'" aria-label="Hire '+name+' for '+hirePrices[role]+' coins"',4,
        tech&&full?(stationCount(s)===4?'All desks staffed':'Add a desk first'):'')
    return '<article>'+symbol(icon).outerHTML+'<div><b>'+name+'</b><small>'+description+'</small><small class="wage">'+wage+'</small></div>'+action+'</article>'
  })
  const missing=[!team.technicians.length && 'technician',!team.greeter && 'greeter',!team.cashier && 'cashier'].filter(Boolean)
  return '<section class="manager"><div><b>Manager mode</b><small>'+
    (missing.length?'Still needed · '+missing.join(', '):'Your team can run the shift. You still open the next day.')+
    '</small></div><button id="manager" aria-pressed="'+team.manager+'" '+(canManage(team)?'':'disabled')+'>'+
    (team.manager?'On · Turn off':'Off · Turn on')+'</button></section>'+
    '<p class="rack-note">Staff handle their own tasks as soon as you hire them. Manager mode also lets technicians choose favorites and offer stocked alternatives.</p>'+
    '<div class="team-grid"><section><h2>Technicians</h2>'+roster+cards.slice(0,2).join('')+
    '</section><section><h2>Front of house</h2>'+cards.slice(2).join('')+'</section></div>'+
    '<p class="rack-note">One technician per desk. Hiring adds a teammate. Promote an idle junior to senior for the price difference. Today’s bills include new hires and promotions.</p>'
}

function expansion(s:State) {
  const upgrades=shop.filter(item=>['desk','wing','fourth','speed'].includes(item.id))
  return '<p class="rack-note">Each new desk makes room for another technician and attracts more guests from the next morning.</p>'+
    '<div class="products">'+upgrades.map(({id,name,description,level,price})=>{
      const requires=id==='wing'&&!s.owned.includes('desk')?'Add the second desk first':
        id==='fourth'&&!s.owned.includes('wing')?'Expand the salon first':''
      const rent=id==='desk'?' Rent rises to 50 per day.':id==='wing'?' Rent rises to 65 per day.':''
      const action=s.owned.includes(id)?'<strong class="equipped">In use</strong>':
        purchase(s,'Buy',price,'data-buy="'+id+'"',level,requires)
      return '<article class="product"><img alt="" src="'+shopImage(id==='speed'?'speed':'desk')+'">'+
        '<div><b>'+name+'</b><small>'+description+rent+'</small>'+action+'</div></article>'
    }).join('')+'</div>'
}

export function teamPanel(game:SalonGame) {
  let section:Section='Team'
  function view(){
    const s=game.state
    const count=stationCount(s)
    return '<div class="team-nav">'+(['Team','Expansion'] as const).map(tab=>
      '<button data-section="'+tab+'" aria-pressed="'+(section===tab)+'">'+tab+'</button>').join('')+
      '<span>'+s.team.technicians.length+' / '+count+(count===1?' desk':' desks')+' staffed</span></div>'+
      (section==='Team'?staff(s):expansion(s))
  }
  function bind(root:HTMLElement,redraw:()=>void){
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-section]'))button.onclick=()=>{
      section=button.dataset.section as Section
      root.scrollTop=0
      redraw()
    }
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-hire]'))button.onclick=()=>{
      if(game.hire(button.dataset.hire as Role))redraw()
    }
    for(const button of root.querySelectorAll<HTMLButtonElement>('[data-promote]'))button.onclick=()=>{
      if(game.promote(Number(button.dataset.promote)))redraw()
    }
    const toggle=root.querySelector<HTMLButtonElement>('#manager')
    if(toggle)toggle.onclick=()=>{if(game.setManager(!game.state.team.manager))redraw()}
  }
  return { view, bind }
}
