import { symbol, nailPicture } from './ui/pictures.ts'
import { createElement, Moon, Droplets } from 'lucide'
import { floorSpots, isPet, isPot, potIds, petIds, pots, type Pet } from './content/home.ts'
import { Salon } from './game/salon.ts'
import { browserStore, sharedStore } from './storage/progress.ts'
import { playHere } from './ui/elsewhere.ts'
import { createPlayer } from './audio/player.ts'
import { salonEffects } from './audio/salon-effects.ts'
import { clockMinutes, clockText, warning } from './game/clock.ts'
import { shiftPreference } from './game/shift-preference.ts'
import { countdown } from './game/pace.ts'
import { commitSleep, cutoff, showRetry, type BedtimeCheck } from './ui/bedtime.ts'
import { nextArrival, stationCount } from './game/team.ts'
import { people, trending, trendPremium } from './content/salon.ts'
import { asDesign, recipes } from './content/recipes.ts'
import { unhappy, walkFactor } from './content/food.ts'
import { createBag } from './ui/bag.ts'
import type { CareTarget, Guest, SalonGame } from './game/api.ts'
import { createWorld, type WorldState } from './world/index.ts'
import { firstStore, staffOutfit } from './content/uniform.ts'
import { setPageCheck } from './ui/page-check.ts'
import { createClickGate, createTap, watchTap } from './world/tap.ts'
import { dialog, get, painting, panels } from './ui/panels.ts'
import { t, tn, translatePage } from './i18n/index.ts'

translatePage()

// The town and other tabs write this save too. A write over a newer save is refused, and the page reloads (frame()).
const shared = sharedStore(browserStore())
const game: SalonGame = new Salon(shared)
// A browser control preference is independent of the salon and survives Start over (key shared with the town).
import { movementKey } from './ui/settings.ts'
// Only the wording follows the screen: any finger or pen tap walks (world/tap.ts).
const touch = matchMedia('(pointer: coarse)')
let rightClick = false
try { rightClick = localStorage.getItem(movementKey)==='mouse' } catch { /* Tab-only controls. */ }
function movement(mouse = rightClick) {
  if (rightClick!==mouse) {
    rightClick = mouse
    try { localStorage.setItem(movementKey,mouse?'mouse':'keys') } catch { /* Use this tab only. */ }
  }
  const key = t(mouse?'Right click':'WASD')
  // A touch screen always walks by tapping, whatever the setting (a hybrid laptop keeps it for its mouse).
  text(get('movementKey'),touch.matches?t('Tap floor'):key)
  text(get('actKey'),t(touch.matches?'Tap label':'Left click'))
  get('world').setAttribute('aria-label',touch.matches?t('Salon floor. Tap the floor to walk and tap a label to interact.')
    :t('Salon floor. Move with {key} and left-click to interact.',{key}))
  return rightClick
}
/** How to walk, in the words of a notice ("… to walk to the door."). */
const walkWords = () => t(touch.matches?'Tap the floor':rightClick?'Right-click the floor':'Use WASD')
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
const careIds = [...potIds,...petIds,...floorSpots(4).map(i=>`dirt${i}` as const)]
function isCare(id:string):id is CareTarget { return isPet(id) || isPot(id) || /^dirt\d$/.test(id) }
// Staff wear the pair the save holds for this store (after the Décor store's uniform). In dev, `elanUniform({uniform,apron})`
// tries a pair on the live staff, `elanUniform(null)` takes the uniform off, and `elanUniform()` goes back to the save.
let devUniform: unknown
if (import.meta.env.DEV) (window as unknown as { elanUniform: (pair: unknown) => void }).elanUniform = pair => { devUniform = pair }
function snapshot(): WorldState {
  const s=game.state
  let door = 0, bench = 0
  const state = {
    guests:s.guests.map(g=>({
      id:g.id, person:people.findIndex(p=>p.name===g.name), man:people.some(p=>p.name===g.name && p.man), place:here[g.location],
      index:g.station??(g.location==='wait'?bench++:g.location==='entrance'?door++:s.till.indexOf(g.id))
    })),
    look:s.look, staffOutfit:staffOutfit(devUniform===undefined?game.uniformFor(firstStore):devUniform),
    stationCount:stationCount(s), rightClick,
    technicians:s.team.technicians.map((rank,i)=>({
      senior:rank==='senior',
      desk:s.guests.find(g=>g.location==='station' && g.staff && g.technician===i)?.station??undefined
    })),
    greeter:s.team.greeter, cashier:s.team.cashier, cleaner:s.team.cleaner,
    dry:s.dry, pets:Object.keys(s.petNames) as Pet[], cuddled:[...s.cuddled], plants:s.plants, dirt:s.dirt,
    lamp:s.lampOn, decor:s.decorOn, display:s.display,
    wall:s.studio.wall, wallHex:s.studio.wallHex, floor:s.studio.floor,
    walk:walkFactor(s), unhappy:unhappy(s), closed:s.phase==='closed'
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

/** Set once the page is reloading for a newer save, or another page took the salon: it stops the shift and writes nothing more. */
let restored=false
const claim = playHere(()=>{
  restored=true
  shared?.close()
  sound.stop()
})
// The salon's music, its room sound and effects; silent while another page holds the salon.
const sound = createPlayer('salon', { owns: () => !restored && claim.stillHere(), musicBox: () => game.state.musicBox, season: () => game.state.season })
// Panels opened from the computer (the Team panel's uniform colours) write only while this page still plays the salon, over the latest save.
setPageCheck({ stillHere: () => !restored && claim.stillHere(), stale: () => !!shared?.stale })
function reload() {
  if (restored) return
  restored=true
  sound.stop()
  location.reload()
}

function open() {
  // A finger tap may walk or use a label only when a click could: no painting, card, bag or transition.
  const canTap = () => !!game.state.look && !dialog.open && !painting() && !bag.open && !busy() && !restored && !small.matches
  // One finger tap for the whole page: the floor and every label share it, so a second finger, blur or cancel anywhere
  // ends a press held on either.
  const tap = createTap()
  watchTap(window, tap)
  const world=createWorld(get('world') as HTMLCanvasElement,act,canTap,tap)
  // Coming back in after hours: tonight's report has been read already, unless the staff closed the salon while the
  // owner was out (Manager mode). The saved report says which, so the evening fade and report run only when unread.
  if (new URLSearchParams(location.search).has('from')) history.replaceState(null,'',location.pathname)
  const unread = () => !!game.state.report?.unread && game.state.report.day===game.state.day
  let reported = game.state.phase==='closed' && !unread(), changing = false, sweeping = false
  const ready = () => game.state.phase==='closed' && reported && !sweeping && !changing && !world.departing() && !restored
  const busy = () => changing || sweeping || (game.state.phase==='closed' && !reported)
  movement()
  const walkOut = () => {
    // The town page keeps the shift running while the owner is out, with or without staff; a guest left waiting
    // at the door (day one's first) stops waiting without limit.
    game.stepOut()
    game.save()
    sound.prepareTravel()
    location.assign('./town.html?from=salon')
  }
  const ui = panels(game,ready,walkOut,movement,sound.effect,sound.radio)
  const shift = document.querySelector('.shift')!
  const care = get('care'), trend = get('trend')
  const chores = get('chores'), details = get('trendDetails')
  function showDetails(panel?: HTMLElement) {
    chores.hidden = panel !== chores
    details.hidden = panel !== details
    care.setAttribute('aria-expanded', String(!chores.hidden))
    trend.setAttribute('aria-expanded', String(!details.hidden))
  }
  care.onclick = () => showDetails(chores.hidden ? chores : undefined)
  trend.onclick = () => showDetails(details.hidden ? details : undefined)
  trend.prepend(symbol('Trending'))
  const listen = salonEffects(game.state, sound.effect)
  // Phase 4: hunger, thirst and the bag sit beside the wallet. The bag leaves the clock running.
  const needsBar = document.createElement('div')
  document.querySelector('#floor .upper.right')!.prepend(needsBar)
  const bag = createBag({
    bar: needsBar,
    game: () => restored ? null : game,
    allowed: () => !busy() && !dialog.open && !painting() && !restored && !!game.state.look && !small.matches,
    release: () => world.release(),
  })
  /** The evening fade as élan closes, then tonight's report. */
  function transition() {
    if (changing) return
    // The evening fade takes over: the bag closes and cannot reopen until it ends.
    bag.close()
    changing = true
    get('notice').hidden = true
    showDetails()
    const overlay = get('turn')
    overlay.classList.remove('morning')
    const sub = document.createElement('small')
    sub.textContent = t('Salon closed')
    overlay.replaceChildren(createElement(Moon),t('Good evening'),sub)
    overlay.hidden=false
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches ? 160 : 1350
    const fade = overlay.animate([{opacity:0},{opacity:1,offset:.28},{opacity:1,offset:.72},{opacity:0}],duration)
    fade.onfinish=()=>{
      // Another page took the salon during the fade: this one stays stopped behind its notice.
      if (restored || bedtime) return
      overlay.hidden=true
      changing=false
      reported=true
      ui.report()
    }
  }

  /**
   * Midnight in the salon: everything closes, play freezes and the owner is sent to bed. The cutoff must be on disk
   * first (cutoff), and the day ends only if this page still owns it (commitSleep); then the owner wakes at home.
   */
  let bedtime = false
  const check: BedtimeCheck = { stillHere: claim.stillHere, day: game.state.day, stale: () => !!shared?.stale }
  function goToBed() {
    if (restored) return
    bedtime = changing = true
    bag.close()
    if (dialog.open) dialog.close()
    get('notice').hidden = true
    showDetails()
    check.day = game.state.day
    const gate = cutoff(game,check)
    if (gate==='lost') return
    if (gate==='stale') return reload()
    if (gate==='unsaved') return showRetry(goToBed)
    const overlay = get('turn')
    overlay.classList.remove('morning')
    const sub = document.createElement('small')
    sub.textContent = t('Midnight · élan is closed')
    overlay.replaceChildren(createElement(Moon),t('Time for bed'),sub)
    overlay.hidden=false
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches ? 160 : 1350
    overlay.animate([{opacity:0},{opacity:1,offset:.5},{opacity:1}],duration).onfinish=sleepNow
  }
  function sleepNow() {
    if (restored) return
    const result = commitSleep(game,check)
    if (result==='slept' && claim.stillHere()) {
      sound.prepareTravel()
      return location.assign('./town.html?from=salon&at=home&wake')
    }
    if (result==='unsaved') return showRetry(sleepNow)
    if (result==='stale' || result==='refused') return reload()
    // lost: another page took the salon and shows its notice; this one stays behind it.
  }

  const sun=symbol('day'),moon=symbol('sunset')
  get('day').before(sun,moon)
  for (const name of ['stars','cash','task']) get(name).before(symbol(name))
  get('menu').replaceChildren(symbol('menu'))
  get('settings').replaceChildren(symbol('Settings'))
  const pins:Record<string,HTMLButtonElement>={}
  // On a touch screen a label out of reach walks to its thing; one in reach is used, once. The browser's click that
  // follows a touch gesture on that label (used or not) is swallowed, so nothing happens twice. Keyboard and mouse
  // clicks always go through.
  const gate = createClickGate(700)
  function touchPin(id:string) {
    if (!canTap()) return
    if (world.target(id)?.near || !world.approach(id)) act(id)
  }
  for (const id of [...Object.keys(guests()),'computer',...careIds,'outside']) {
    const pin = document.createElement('button')
    pin.className='glass pin'
    if (isCare(id)) pin.classList.add('chore')
    pin.id=id
    const kind=isPet(id)?'pet':isPot(id)?'pot':isCare(id)?'sweep':id.startsWith('desk')?'desk':id
    pin.append(symbol(kind),document.createElement('span'))
    pin.onclick=e=>{
      if (gate.swallows(id,(e as PointerEvent).pointerType ?? '',performance.now())) return
      act(id)
    }
    pin.addEventListener('pointerdown',e=>{
      if (e.pointerType==='mouse') return
      if (canTap()) tap.down(e)
      else tap.cancel()
    })
    pin.addEventListener('pointermove',e=>tap.move(e))
    pin.addEventListener('pointerup',e=>{
      if (e.pointerType==='mouse') return
      gate.arm(id,performance.now())
      if (tap.up(e)) touchPin(id)
    })
    get('targets').append(pin)
    pins[id]=pin
  }
  function act(id:string) {
    if (dialog.open || painting() || busy()) return
    const move=walkWords()
    if(id==='outside'){
      if(!world.target(id)?.near)return notify(t('{move} to walk to the door.',{move}))
      return walkOut()
    }
    if(id==='computer'){
      if(!world.target(id)?.near)return notify(t('{move} to reach the computer at the register.',{move}))
      get('notice').hidden=true
      return ui.computer()
    }
    if (isCare(id)) {
      const subject=isPet(id)?game.state.petNames[id]!:t(isPot(id)?'the plant':'the footprints')
      if (!world.target(id)?.near) return notify(t('{move} to walk closer to {subject}.',{move,subject}))
      if (isPet(id)) return ui.pet(id)
      if (isPot(id)) return ui.plant(id)
      sweeping=true
      world.sweep(id,()=>{
        sweeping=false
        if (game.care(id)) notify(t('Floor swept · {n}% clean',{n:game.state.cleanliness}))
      })
      return
    }
    const g=guests()[id]
    if (!g) return
    if (id!=='door' && !world.arrived(g.id)) return notify(t('{name} is on the way.',{name:g.name}))
    const underway=game.state.guests.find(other=>other.order && other.location==='station' && !other.staff)
    if (id.startsWith('desk') && underway && underway.id!==g.id) return notify(t('Finish {name}’s set first.',{name:underway.name}))
    if (!world.target(id)?.near) return notify(t('{move} to walk closer to {subject}.',{move,subject:id==='till'?t('the register'):id==='door'?g.name:t('the desk')}))
    get('notice').hidden=true
    if (id==='door') game.greet(g.id)
    else if (id==='till' && g.bill) ui.checkout(g.bill)
    else if (g.staff) notify(t('Your technician is working on this set.'))
    else ui.consult(g)
  }
  get('menu').onclick=()=>{if (!busy()) ui.menu()}
  // The game's settings, apart from the salon menu: they hold for every page and store.
  get('settings').onclick=()=>{if (!busy()) ui.settings()}
  get('report').onclick=ui.report
  get('decorate').onclick=()=>{if (ready()) ui.upgrades()}
  get('skip').onclick=()=>{
    const s=game.state
    if (!busy() && !s.guests.length && s.phase==='open') game.tick(nextArrival(s)-s.elapsed+.001)
  }
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !e.repeat && !busy() && !dialog.open && !painting()) {
      e.preventDefault()
      ui.menu()
    }
    if (e.code==='KeyE' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !busy() && !dialog.open && !painting()
      && !(e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]'))
      && world.target('outside')?.near) act('outside')
  })
  let watered = game.state.watered.length
  // Start over removes the Music box, so automatic selection must return to piano.
  let boxHeard = game.state.musicBox
  // The 23:30 warning shows once a day. A save already past it at load (or at midnight) does not warn again.
  let warned = clockMinutes(game.state)>=warning ? game.state.day : 0
  let lastFrame=performance.now(), lastWorld=''
  function frame(now:number) {
    const dt=Math.max(0,Math.min(.2,(now-lastFrame)/1000))
    lastFrame=now
    const floor = get('floor')
    // The bag also makes the floor inert while it is open; keep that flag until it closes.
    const quiet = painting() || bag.open
    if (floor.inert !== quiet) floor.inert = quiet
    if (!game.state.look && !dialog.open && !small.matches) ui.creator()
    if (shared?.stale) reload()
    if (game.state.musicBox !== boxHeard) {
      boxHeard = game.state.musicBox
      sound.refresh()
    }
    const paused = !game.state.look || changing || dialog.open || painting() || small.matches || document.hidden || restored
    // A press held while a card, the bag or a transition comes and goes must not land when it lifts.
    if (tap.active && !canTap()) tap.cancel()
    const paid=game.state.receipts.length
    const length = shiftPreference.get()
    if (!paused && !sweeping) game.tick(dt, length)
    listen(game.state, !restored && !document.hidden && !bedtime && !game.bedtimeDue)
    if (game.state.receipts.length>paid) {
      const receipt=game.state.receipts.at(-1)!
      notify(t('{name} paid · +{total} coins · {stars}★',{name:receipt.name,total:receipt.total,stars:receipt.stars}))
    }
    const s=game.state
    if (s.phase!=='closed') reported=false
    const next=snapshot()
    const key=JSON.stringify(next)
    if (key!==lastWorld) {world.sync(next);lastWorld=key}
    bag.update()
    const minutes=clockMinutes(s)
    if (!painting()) world.update(dt,paused,minutes,s.phase==='closed')
    // Walking the salon floor costs Stamina (a page that lost the salon to another tab changes nothing).
    const walked=world.takeWalked()
    if (!restored) game.walk(walked)
    // Midnight: bed, unless a set is being painted (the clock holds until the paint screen closes).
    if (game.bedtimeDue && !bedtime && !painting() && !restored && game.state.look) goToBed()
    if (!bedtime && !paused && !sweeping && !world.departing() && s.phase==='closed' && !reported) transition()
    if (minutes>=warning && warned!==s.day && !bedtime) {
      warned=s.day
      notify(t('It’s getting late. Head home before midnight.'))
    }
    if (s.watered.length>watered) {
      const id = s.watered.at(-1)!
      const target=world.target(id)
      if (target) {
        const drop=createElement(Droplets)
        drop.setAttribute('class','water')
        drop.style.left=target.x+'px'
        drop.style.top=target.y+'px'
        document.body.append(drop)
        drop.animate([{opacity:1,transform:'translate(-50%,-130%)'},{opacity:0,transform:'translate(-50%,45%)'}],900).onfinish=()=>drop.remove()
        notify(t('{plant} watered',{plant:t(pots[id])}))
      }
    }
    watered=s.watered.length
    // The moon from 16:00 until 07:30, when the morning has brightened.
    const dusk=minutes>=16*60 || minutes<7.5*60
    if(sun.hasAttribute('hidden')!==dusk) sun.toggleAttribute('hidden',dusk)
    if(moon.hasAttribute('hidden')===dusk) moon.toggleAttribute('hidden',!dusk)
    text(get('clock'),clockText(minutes))
    text(get('day'),t('Day {n}',{n:s.day}))
    text(get('hours'),t(s.phase==='morning'?'Opens at 09:00':s.phase==='open'?'Open until 17:00':s.phase==='closing'?'Finishing visits':'After hours'))
    const score=s.cleanliness+'%'
    if (get('score').textContent!==score) {
      text(get('score'),score)
      care.classList.toggle('low',s.cleanliness<80)
      care.style.setProperty('--clean',score)
      care.title=t('Cleanliness')+' · '+score
      care.setAttribute('aria-label',care.title)
    }
    const checklist=[
      s.dry.length?t(s.dry.length===1?'Water {n} plant (+25 each)':'Water {n} plants (+25 each)',{n:s.dry.length}):t('Plants watered'),
      s.dirt.length?t(s.dirt.length===1?'Sweep {n} dirty spot (+15 each)':'Sweep {n} dirty spots (+15 each)',{n:s.dirt.length}):t('Floor clean'),
      t('Pets greeted · {n} / {total}',{n:s.cuddled.length,total:Object.keys(s.petNames).length}),
      t(s.cleanliness<80?'Below 80% · booking penalty':'Keep 80% for full bookings')
    ]
    text(chores,checklist.join('\n'))
    if (trend.dataset.trend!==s.trend) {
      const styles=(trending[s.trend]??[]).map(id=>recipes.find(r=>r.id===id)).filter(r=>r!==undefined)
      const names=styles.map(r=>tn(r.name))
      const bonus='+'+t('{n} coins',{n:trendPremium})
      text(get('trendName'),t(s.trend))
      text(get('trendStyles'),[...names,bonus].join('\n'))
      get('trendIcons').innerHTML=styles.map(r=>nailPicture(asDesign(r))).join('')
      trend.title=t('Trending')+' · '+t(s.trend)
      trend.setAttribute('aria-label',[trend.title,...names,bonus].join(', '))
      trend.dataset.trend=s.trend
    }
    text(get('cash'),t('{n} coins',{n:s.cash}))
    text(get('stars'),String(s.reputation))
    const actions=guests()
    const shiftPanel=shift.getBoundingClientRect()
    const labels: {pin:HTMLButtonElement;x:number;y:number;w:number;h:number}[]=[]
    for (const [id,pin] of Object.entries(pins)) {
      const g=actions[id]
      const target=world.target(id)
      const chore=isCare(id) && (target?.near || id.startsWith('dirt') || (isPot(id) && s.dry.includes(id)))
      const hide=busy() || !target || (!g && !chore && id!=='computer' && id!=='outside')
      if (pin.hidden!==hide) pin.hidden=hide
      if (pin.hidden || !target) continue
      const caption=pin.lastElementChild as HTMLElement
      if (id==='computer') text(caption,t('Computer'))
      else if (id==='outside') text(caption,target.near && !touch.matches?t('E · Walk outside'):t('Walk outside'))
      else if (isPet(id)) text(caption,s.petNames[id]!)
      else if (isPot(id)) text(caption,t(s.dry.includes(id)?'Water plant':pots[id]))
      else if (isCare(id)) text(caption,t('Sweep'))
      else if (g) {
        const name=g.name
        const label=id==='door'?t(s.team.greeter?'Greeter · {name}':'Welcome {name}',{name})+(g.patience<0?'':' · '+countdown(s,g.patience,length)+'s')
          :id==='till'?t(s.team.cashier?'Cashier · {name}':'Check out {name}',{name})
          :g.staff?t('Tech {n}',{n:(g.technician??0)+1})+' · '+countdown(s,g.remaining,length)+'s':t(g.order?'Resume with {name}':'Consult {name}',{name})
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
      // A label starting below the clock can otherwise stack back up behind the ring.
      const minBottom=x-w/2<shiftPanel.right+8 ? shiftPanel.bottom+8+h : 100
      let top=y
      for (let row=1;row<=labels.length*2 && labels.some(label =>
        Math.abs(x-label.x)<(w+label.w)/2+6 && top>label.y-label.h-8 && top-h<label.y+8);row++) {
        const delta=Math.ceil(row/2)*(h+10)
        top=row%2 && y-delta>=minBottom ? y-delta : y+delta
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
    const gap=countdown(s,nextArrival(s)-s.elapsed,length)
    get('skip').hidden=!!s.guests.length || s.phase!=='open'
    const last=s.arrived>=s.expected
    text(get('skip'),t(last?'Skip to close':'Skip wait'))
    get('report').hidden=get('decorate').hidden=!ready()
    get('skip').hidden ||= busy()
    let hint=''
    if (!changing) {
      if (sweeping) hint=t('Sweeping…')
      else if (s.phase==='morning') hint=t('élan opens at 09:00')
      else if (s.phase==='closed') hint=t(ready()?'After hours':'Saying goodbye…')
      else if (actions.till && !s.team.cashier) hint=t('Collect payment at the register')
      else if (guest) hint=t('Walk to {name}’s desk',{name:guest.name})
      else if (actions.door && !s.team.greeter) hint=t(touch.matches?'Tap to welcome {name}':'Click to welcome {name}',{name:actions.door.name})
      else if (actions.till) hint=t('Cashier at work')
      else if (actions.door) hint=t('Welcoming {name}',{name:actions.door.name})
      else if (s.guests.length) hint=t('Serving guests')
      else if (s.phase==='closing') hint=t('Finishing cleanup')
      else hint=t(last?'Closing in {n}s':'Next guest in {n}s',{n:gap})
    }
    if (wait) hint+=' · '+t('{name} waiting {n}s',{name:wait.name,n:countdown(s,wait.patience,length)})
    text(get('task'),s.team.manager && s.phase!=='closed' && hint?t('Manager')+' · '+hint:hint)
    requestAnimationFrame(frame)
  }
  get('loading').hidden=true
  get('floor').hidden=false
  // Back from the town can restore this page from the browser's cache, holding the save as it was before the owner
  // shopped there; another tab can save while this one waits. Either way, reload rather than go on from the old copy.
  window.addEventListener('pageshow',e=>{if(e.persisted)reload()})
  window.addEventListener('pagehide',()=>{if(!restored)game.save()})
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&shared?.stale)reload()
    else if(document.hidden&&!restored)game.save()
  })
  requestAnimationFrame(frame)
}

try {open()} catch(error) {
  console.error(error)
  get('loading').innerHTML=t('Couldn’t open the salon. Check that WebGL 2 is available and reload.')+' <a href="./index.html">'+t('Go home')+'</a>'
}
