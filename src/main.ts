import { symbol } from './ui/pictures.ts'
import { createElement, Moon, Sunrise, Droplets } from 'lucide'
import { isPet, isPot, potIds, petIds, pots, type Pet } from './content/home.ts'
import { Salon } from './game/salon.ts'
import { nextArrival, stationCount } from './game/team.ts'
import { people, trending, trendPremium } from './content/salon.ts'
import { recipes } from './content/recipes.ts'
import type { CareTarget, Guest, SalonGame } from './game/api.ts'
import { createWorld, type WorldState } from './world/index.ts'
import { dialog, get, painting, panels } from './ui/panels.ts'

const game: SalonGame = new Salon()
// A browser control preference is independent of the salon and survives Start over.
const movementKey = 'elan.movement'
let rightClick = false
try { rightClick = localStorage.getItem(movementKey)==='mouse' } catch { /* Tab-only controls. */ }
function movement(mouse = rightClick) {
  if (rightClick!==mouse) {
    rightClick = mouse
    try { localStorage.setItem(movementKey,mouse?'mouse':'keys') } catch { /* Use this tab only. */ }
  }
  const key = mouse?'Right click':'WASD'
  text(get('movementKey'),key)
  get('world').setAttribute('aria-label','Salon floor. Move with '+key+' and left-click to interact.')
  return rightClick
}
const small = matchMedia('(max-width:650px),(max-height:420px)')
let messageTimer = 0
function notify(text:string) {
  const box = get('notice')
  box.hidden = false
  box.textContent = text
  clearTimeout(messageTimer)
  messageTimer = window.setTimeout(()=>box.hidden=true,2200)
}
const here = { entrance:'door',wait:'bench',station:'desk',till:'till' } as const
const careIds = [...potIds,...petIds,'dirt0','dirt1','dirt2'] as const
function isCare(id:string):id is CareTarget { return isPet(id) || isPot(id) || /^dirt[012]$/.test(id) }
function snapshot(): WorldState {
  const s=game.state
  let door = 0, bench = 0
  const state = {
    guests:s.guests.map(g=>({
      id:g.id, person:people.findIndex(p=>p.name===g.name), place:here[g.location],
      index:g.station??(g.location==='wait'?bench++:g.location==='entrance'?door++:s.till.indexOf(g.id))
    })),
    look:s.look,
    stationCount:stationCount(s), rightClick,
    technicians:s.team.technicians.map((rank,i)=>({
      senior:rank==='senior',
      desk:s.guests.find(g=>g.location==='station' && g.staff && g.technician===i)?.station??undefined
    })),
    greeter:s.team.greeter, cashier:s.team.cashier, cleaner:s.team.cleaner,
    dry:s.dry, pets:Object.keys(s.petNames) as Pet[], cuddled:[...s.cuddled], plants:s.plants, dirt:s.dirt,
    lamp:s.lampOn, decor:s.decorOn, display:s.display,
    wall:s.studio.wall, wallHex:s.studio.wallHex, floor:s.studio.floor
  }
  return state
}

function guests():Record<string,Guest|undefined> {
  const s=game.state
  return {
    door:s.guests.find(g=>g.location==='entrance'),
    desk0:s.guests.find(g=>g.station===0),
    desk1:s.guests.find(g=>g.station===1),
    desk2:s.guests.find(g=>g.station===2),
    desk3:s.guests.find(g=>g.station===3),
    till:s.guests.find(g=>g.id===s.till[0])
  }
}
function text(el:HTMLElement,value:string) {
  if (el.textContent!==value) el.textContent=value
}

function open() {
  const world=createWorld(get('world') as HTMLCanvasElement,act)
  let reported = false, changing = false, sweeping = false
  const ready = () => game.state.phase==='closed' && reported && !sweeping && !changing && !world.departing()
  const busy = () => changing || sweeping || (game.state.phase==='closed' && !reported)
  movement()
  const ui = panels(game,ready,()=>transition(true),movement)
  function transition(morning:boolean) {
    if (changing) return
    changing = true
    get('notice').hidden = get('chores').hidden = true
    get('care').setAttribute('aria-expanded','false')
    const overlay = get('turn')
    overlay.classList.toggle('morning',morning)
    const sub = document.createElement('small')
    sub.textContent = morning ? '09:00 · Salon open' : 'Salon closed'
    overlay.replaceChildren(createElement(morning ? Sunrise : Moon),
      morning ? 'Day '+(game.state.day+1) : 'Good evening',sub)
    overlay.hidden=false
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches ? 160 : 1350
    const fade = overlay.animate([{opacity:0},{opacity:1,offset:.28},{opacity:1,offset:.72},{opacity:0}],duration)
    const start = () => { if (morning && game.state.phase==='closed') game.nextDay() }
    const midpoint = window.setTimeout(start,duration/2)
    fade.onfinish=()=>{
      clearTimeout(midpoint)
      start()
      overlay.hidden=true
      changing=false
      reported=!morning
      if (!morning) ui.report()
    }
  }

  const sun=symbol('day'),moon=symbol('sunset')
  get('day').before(sun,moon)
  for (const name of ['stars','cash','task']) get(name).before(symbol(name))
  get('menu').replaceChildren(symbol('menu'))
  get('care').firstElementChild!.prepend(symbol('care'))
  const pins:Record<string,HTMLButtonElement>={}
  for (const id of [...Object.keys(guests()),'computer',...careIds]) {
    const pin = document.createElement('button')
    pin.className='glass pin'
    if (isCare(id)) pin.classList.add('chore')
    pin.id=id
    const kind=isPet(id)?'pet':isPot(id)?'pot':isCare(id)?'sweep':id.startsWith('desk')?'desk':id
    pin.append(symbol(kind),document.createElement('span'))
    pin.onclick=()=>act(id)
    get('targets').append(pin)
    pins[id]=pin
  }
  function act(id:string) {
    if (dialog.open || painting() || busy()) return
    const move=rightClick?'Right-click the floor':'Use WASD'
    if(id==='computer'){
      if(!world.target(id)?.near)return notify(move+' to reach the computer at the register.')
      get('notice').hidden=true
      return ui.computer()
    }
    if (isCare(id)) {
      const subject=isPet(id)?game.state.petNames[id]:isPot(id)?'the plant':'the footprints'
      if (!world.target(id)?.near) return notify(move+' to walk closer to '+subject+'.')
      if (isPet(id)) return ui.pet(id)
      if (isPot(id)) return ui.plant(id)
      sweeping=true
      world.sweep(id,()=>{
        sweeping=false
        if (game.care(id)) notify('Floor swept · '+game.state.cleanliness+'% clean')
      })
      return
    }
    const g=guests()[id]
    if (!g) return
    if (id!=='door' && !world.arrived(g.id)) return notify(g.name+' is on the way.')
    const underway=game.state.guests.find(other=>other.order && other.location==='station' && !other.staff)
    if (id.startsWith('desk') && underway && underway.id!==g.id) return notify('Finish '+underway.name+'’s set first.')
    if (!world.target(id)?.near) return notify(move+' to walk closer to '+(id==='till'?'the register':id==='door'?g.name:'the desk')+'.')
    get('notice').hidden=true
    if (id==='door') game.greet(g.id)
    else if (id==='till' && g.bill) ui.checkout(g.bill)
    else if (g.staff) notify('Your technician is working on this set.')
    else ui.consult(g)
  }
  get('menu').onclick=()=>{if (!busy()) ui.menu()}
  get('report').onclick=ui.report
  get('decorate').onclick=()=>{if (ready()) ui.upgrades()}
  get('care').onclick=()=>{
    const chores=get('chores')
    chores.hidden=!chores.hidden
    get('care').setAttribute('aria-expanded',String(!chores.hidden))
  }
  get('skip').onclick=()=>{
    const s=game.state
    if (!busy() && !s.guests.length && s.phase==='open') game.tick(nextArrival(s)-s.elapsed+.001)
  }
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !e.repeat && !busy() && !dialog.open && !painting()) {
      e.preventDefault()
      ui.menu()
    }
  })
  let watered = game.state.watered.length, dry = game.state.dry
  let lastFrame=performance.now(), lastWorld=''
  function frame(now:number) {
    const dt=Math.max(0,Math.min(.2,(now-lastFrame)/1000))
    lastFrame=now
    const floor = get('floor')
    if (floor.inert !== painting()) floor.inert = painting()
    if (!game.state.look && !dialog.open && !small.matches) ui.creator()
    const paused = !game.state.look || changing || dialog.open || painting() || small.matches || document.hidden
    const paid=game.state.receipts.length
    if (!paused && !sweeping) game.tick(dt)
    if (game.state.receipts.length>paid) {
      const receipt=game.state.receipts.at(-1)!
      notify(receipt.name+' paid · +'+receipt.total+' coins · '+receipt.stars+'★')
    }
    const s=game.state
    if (s.phase!=='closed') reported=false
    const next=snapshot()
    const key=JSON.stringify(next)
    if (key!==lastWorld) {world.sync(next);lastWorld=key}
    if (!painting()) world.update(dt,paused,s.elapsed/s.duration,s.phase==='closed')
    if (!paused && !sweeping && !world.departing() && s.phase==='closed' && !reported) transition(false)
    if (s.watered.length>watered || (dry && !s.dry)) {
      const id = dry && !s.dry ? 'plant' : s.watered.at(-1)!
      const target=world.target(id)
      if (target) {
        const drop=createElement(Droplets)
        drop.setAttribute('class','water')
        drop.style.left=target.x+'px'
        drop.style.top=target.y+'px'
        document.body.append(drop)
        drop.animate([{opacity:1,transform:'translate(-50%,-130%)'},{opacity:0,transform:'translate(-50%,45%)'}],900).onfinish=()=>drop.remove()
        notify(pots[id]+' watered')
      }
    }
    watered=s.watered.length
    dry=s.dry
    const minutes=540+Math.floor(s.elapsed/s.duration*480)
    const dusk=s.phase==='closed' || minutes>=16*60
    if(sun.hasAttribute('hidden')!==dusk) sun.toggleAttribute('hidden',dusk)
    if(moon.hasAttribute('hidden')===dusk) moon.toggleAttribute('hidden',!dusk)
    const pad=(n:number)=>String(n).padStart(2,'0')
    text(get('clock'),pad(Math.floor(minutes/60))+':'+pad(minutes%60))
    text(get('day'),'Day '+s.day)
    text(get('hours'),s.phase==='open'?'Open until 17:00':s.phase==='closing'?'Finishing visits':'After hours')
    text(get('score'),s.cleanliness+'%')
    get('care').classList.toggle('low',s.cleanliness<80)
    get('meter').style.width=s.cleanliness+'%'
    const checklist=[
      s.dry?'Water the tall plant (+25)':'Plant watered',
      s.dirt.length?'Sweep '+s.dirt.length+' dirty '+(s.dirt.length===1?'spot':'spots')+' (+15 each)':'Floor clean',
      'Pets greeted · '+s.cuddled.length+' / '+Object.keys(s.petNames).length,
      s.cleanliness<80?'Below 80% · booking penalty':'Keep 80% for full bookings'
    ]
    text(get('chores'),checklist.join('\n'))
    text(get('trendName'),s.trend)
    text(get('trendStyles'),(trending[s.trend]??[]).map(id=>recipes.find(r=>r.id===id)?.name??id).join(' · ')+' · +'+trendPremium+' coins')
    text(get('cash'),s.cash+' coins')
    text(get('stars'),String(s.reputation))
    const actions=guests()
    const shiftPanel=get('trend').getBoundingClientRect()
    const labels: {pin:HTMLButtonElement;x:number;y:number;w:number;h:number}[]=[]
    for (const [id,pin] of Object.entries(pins)) {
      const g=actions[id]
      const target=world.target(id)
      const chore=isCare(id) && (target?.near || id.startsWith('dirt') || (id==='plant' && s.dry))
      const hide=busy() || !target || (!g && !chore && id!=='computer')
      if (pin.hidden!==hide) pin.hidden=hide
      if (pin.hidden || !target) continue
      const caption=pin.lastElementChild as HTMLElement
      if (id==='computer') text(caption,'Computer')
      else if (isPet(id)) text(caption,s.petNames[id]!)
      else if (isPot(id)) text(caption,id==='plant' && s.dry?'Water plant':pots[id])
      else if (isCare(id)) text(caption,'Sweep')
      else if (g) {
        const label=id==='door'?(s.team.greeter?'Greeter · ':'Welcome ')+g.name+(g.patience<0?'':' · '+Math.ceil(g.patience)+'s')
          :id==='till'?(s.team.cashier?'Cashier · ':'Check out ')+g.name:g.staff?'Tech '+((g.technician??0)+1)+' · '+Math.ceil(g.remaining)+'s':(g.order?'Resume with ':'Consult ')+g.name
        text(caption,label)
      }
      pin.classList.toggle('near',target.near)
      pin.classList.toggle('travel',!!g && id!=='door' && !world.arrived(g.id))
      const w=pin.offsetWidth, h=pin.offsetHeight
      const offset=id==='computer'?-Math.max(20,innerHeight*.035):id==='till'?Math.max(32,innerHeight*.065):0
      const y=Math.max(115, Math.min(innerHeight-86,target.y+offset))
      // In a crowded corner keep the service label in place and stack nearby care prompts.
      const leftEdge=y-h<shiftPanel.bottom+8 ? shiftPanel.right+10 : 12
      const x=Math.max(leftEdge+w/2, Math.min(innerWidth-12-w/2,target.x))
      let top=y
      for (let row=1;row<=labels.length*2 && labels.some(label =>
        Math.abs(x-label.x)<(w+label.w)/2+6 && top>label.y-label.h-8 && top-h<label.y+8);row++) {
        const delta=Math.ceil(row/2)*(h+10)
        top=row%2 && y-delta>=100 ? y-delta : y+delta
      }
      labels.push({pin,x,y:top,w,h})
    }
    for (const {pin,x,y} of labels) {
      pin.style.left=x+'px'
      pin.style.top=y+'px'
    }
    const guest=s.guests.find(g=>g.location==='station' && g.order && !g.staff)
      ??s.guests.find(g=>g.location==='station' && !g.staff && !s.team.manager)
    const wait=s.guests.find(g=>g.location==='wait')
    const gap=Math.ceil(nextArrival(s)-s.elapsed)
    get('skip').hidden=!!s.guests.length || s.phase!=='open'
    const last=s.arrived>=s.expected
    text(get('skip'),last?'Skip to close':'Skip wait')
    get('report').hidden=get('decorate').hidden=!ready()
    get('skip').hidden ||= busy()
    let hint=''
    if (!changing) {
      if (sweeping) hint='Sweeping…'
      else if (s.phase==='closed') hint=ready()?'After hours':'Saying goodbye…'
      else if (actions.till && !s.team.cashier) hint='Collect payment at the register'
      else if (guest) hint='Walk to '+guest.name+'’s desk'
      else if (actions.door && !s.team.greeter) hint='Click to welcome '+actions.door.name
      else if (actions.till) hint='Cashier at work'
      else if (actions.door) hint='Welcoming '+actions.door.name
      else if (s.guests.length) hint='Serving guests'
      else if (s.phase==='closing') hint='Finishing cleanup'
      else hint=(last?'Closing in ':'Next guest in ')+gap+'s'
    }
    if (wait) hint+=' · '+wait.name+' waiting '+Math.ceil(wait.patience)+'s'
    text(get('task'),s.team.manager && s.phase!=='closed' && hint?'Manager · '+hint:hint)
    requestAnimationFrame(frame)
  }
  get('loading').hidden=true
  get('floor').hidden=false
  window.addEventListener('pagehide',()=>game.save())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)game.save()})
  requestAnimationFrame(frame)
}

try {open()} catch(error) {
  console.error(error)
  get('loading').innerHTML='Couldn’t open the salon. Check that WebGL 2 is available and reload. <a href="./index.html">Go home</a>'
}
