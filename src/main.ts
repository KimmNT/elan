import { Salon } from './game/salon.ts'
import { people } from './content/salon.ts'
import type { Guest, SalonGame } from './game/api.ts'
import { createWorld, type WorldState } from './world/index.ts'
import { dialog, get, painting, panels } from './ui/panels.ts'

const game: SalonGame = new Salon()
const ui = panels(game)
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
function snapshot(): WorldState {
  const s=game.state
  let door = 0, bench = 0
  const state = {
    guests:s.guests.map(g=>({
      id:g.id, person:people.findIndex(p=>p.name===g.name), place:here[g.location],
      index:g.station??(g.location==='wait'?bench++:g.location==='entrance'?door++:s.till.indexOf(g.id))
    })),
    secondDesk:s.owned.includes('desk'), staff:s.owned.includes('tech'),
    technicianDesk:s.guests.find(g=>g.staff && g.location==='station')?.station??undefined,
    lamp:s.owned.includes('lamp'), decor:!!s.display
  }
  return state
}

function guests():Record<string,Guest|undefined> {
  const s=game.state
  return {
    door:s.guests.find(g=>g.location==='entrance'),
    desk0:s.guests.find(g=>g.station===0),
    desk1:s.guests.find(g=>g.station===1),
    till:s.guests.find(g=>g.id===s.till[0])
  }
}
function text(el:HTMLElement,value:string) {
  if (el.textContent!==value) el.textContent=value
}

function open() {
  const world=createWorld(get('world') as HTMLCanvasElement,act)
  const pins:Record<string,HTMLButtonElement>={}
  for (const id of Object.keys(guests())) {
    const pin = document.createElement('button')
    pin.className='glass pin'
    pin.id=id
    pin.onclick=()=>act(id)
    get('targets').append(pin)
    pins[id]=pin
  }
  function act(id:string) {
    if (dialog.open || painting()) return
    const g=guests()[id]
    if (!g) return
    if (id!=='door' && !world.arrived(g.id)) return notify(g.name+' is on the way.')
    const underway=game.state.guests.find(other=>other.order && other.location==='station' && !other.staff)
    if (id.startsWith('desk') && underway && underway.id!==g.id) return notify('Finish '+underway.name+'’s set first.')
    if (!world.target(id)?.near) return notify('Use WASD to walk closer to '+(id==='till'?'the register':id==='door'?g.name:'the desk')+'.')
    get('notice').hidden=true
    if (id==='door') game.greet(g.id)
    else if (id==='till' && g.bill) ui.checkout(g.bill)
    else if (g.staff) notify('Your technician is working on this set.')
    else ui.consult(g)
  }
  get('menu').onclick=ui.menu
  get('skip').onclick=()=>{
    const s=game.state
    if (!s.guests.length && s.phase==='open') game.tick(s.duration*s.arrived/s.expected-s.elapsed+.001)
  }
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !e.repeat && !dialog.open && !painting()) {
      e.preventDefault()
      ui.menu()
    }
  })
  dialog.oncancel=e=>{
    if (game.state.phase==='closed') {e.preventDefault();ui.report()}
  }
  let lastFrame=performance.now(), lastWorld=''
  function frame(now:number) {
    const dt=Math.max(0,Math.min(.2,(now-lastFrame)/1000))
    lastFrame=now
    const paused = dialog.open || painting() || small.matches || document.hidden
    if (!paused) game.tick(dt)
    const s=game.state
    if (!paused && s.phase==='closed') ui.report()
    const next=snapshot()
    const key=JSON.stringify(next)
    if (key!==lastWorld) {world.sync(next);lastWorld=key}
    if (!painting()) world.update(dt,paused)
    const minutes=540+Math.floor(s.elapsed/s.duration*480)
    const pad=(n:number)=>String(n).padStart(2,'0')
    text(get('clock'),pad(Math.floor(minutes/60))+':'+pad(minutes%60))
    text(get('day'),'Day '+s.day)
    text(get('cash'),s.cash+' coins')
    text(get('stars'),'★ '+s.reputation)
    const actions=guests()
    for (const [id,pin] of Object.entries(pins)) {
      const g=actions[id]
      const target=g && world.target(id)
      pin.hidden=!g || !target
      if (!g || !target) continue
      const label=id==='door'?'Welcome '+g.name+(g.patience<0?'':' · '+Math.ceil(g.patience)+'s')
        :id==='till'?'Check out '+g.name:g.staff?'Technician · '+Math.ceil(g.remaining)+'s':(g.order?'Resume with ':'Consult ')+g.name
      text(pin,label)
      pin.classList.toggle('near',target.near)
      pin.classList.toggle('travel',id!=='door' && !world.arrived(g.id))
      pin.style.left=Math.max(92,Math.min(innerWidth-92,target.x))+'px'
      pin.style.top=Math.max(115,Math.min(innerHeight-86,target.y))+'px'
    }
    const guest=[actions.desk0,actions.desk1].find(g=>g && !g.staff)
    const wait=s.guests.find(g=>g.location==='wait')
    const gap=Math.ceil(s.arrived*s.duration/s.expected-s.elapsed)
    get('skip').hidden=!!s.guests.length || s.phase!=='open'
    let hint=s.phase==='closed'?'Salon closed':actions.till?'Collect payment at the register':guest?'Walk to '+guest.name+'’s desk':actions.door?'Click to welcome '+actions.door.name
      :s.guests.length?'Technician at work':'Next guest in '+gap+'s'
    if (wait) hint+=' · '+wait.name+' waiting '+Math.ceil(wait.patience)+'s'
    text(get('task'),hint)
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
