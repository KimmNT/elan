import test from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { shopPhase, spaPhase } from '../src/game/spa.ts'
import { daySummary } from '../src/game/report.ts'
import { clockMinutes, opens, shiftEnd, midnight, morningSeconds } from '../src/game/clock.ts'
import { defaultLook } from '../src/content/wardrobe.ts'
import { packagingFor } from '../src/content/perfume.ts'
import { sharedStore } from '../src/storage/progress.ts'

const clock = () => Date.UTC(2026, 11, 30)
function setup() {
  let raw = JSON.stringify({version:1, cash:5000, reputation:20, owned:[], designs:[]})
  const disk = {fail:false, getItem:()=>raw, setItem:(_,v)=>{if(disk.fail) throw Error('quota'); raw=v}}
  const reload = () => new Salon(sharedStore(disk), clock)
  const game = reload()
  assert.ok(game.setLook(defaultLook('female')))
  for(const role of ['junior','greeter','cashier']) assert.ok(game.hire(role))
  assert.ok(game.setManager(true))
  // Open the first shop and qualify its manager before opening the other.
  for(const lesson of ['area','pressure','strokes']) assert.equal(game.studySpa(lesson,100),'passed')
  assert.equal(game.buySpaPermit(),'issued')
  assert.ok(game.openSpa('shop'))
  for(let i=0;i<4;i++) {
    if(i) game.tick(15)
    assert.ok(game.beginSpa())
    assert.ok(game.finishSpa(95))
    assert.ok(game.collectSpa())
  }
  for(const role of ['technician','greeter','cashier']) assert.ok(game.hireSpa(role))
  assert.ok(game.manageSpa())
  for(const lesson of ['notes','drops','packaging']) assert.equal(game.studyPerfume(lesson,100),'passed')
  assert.equal(game.buyPerfumePermit(),'issued')
  assert.ok(game.openPerfume('rentBack'))
  return {game,disk,reload}
}
function until(game, minute) {
  let iterations = 0
  while(clockMinutes(game.state)<minute-1e-6 && iterations++<3000) game.tick(.125)
  assert.ok(clockMinutes(game.state)>=minute-1e-6)
}

test('rental phases follow their own shops while nails closes early and a manual perfume order remains after 17:00',()=>{
  const {game,reload} = setup()
  const id=game.state.perfume.orders[0].id
  assert.ok(game.beginPerfume(id))
  assert.ok(game.closeEarly())
  assert.equal(shopPhase(game.state,'perfume'),'open')
  assert.equal(shopPhase(game.state,'spa'),'open')
  until(game,18*60+50)
  const room=reload()
  assert.equal(room.state.phase,'closed')
  assert.equal(shopPhase(room.state,'spa'),'closed')
  assert.equal(shopPhase(room.state,'perfume'),'closing')
  assert.equal(spaPhase(room.state),'closing')
  assert.equal(room.canSleep(),'open')
  for(const {ingredient,drops} of room.state.perfume.orders.find(o=>o.id===id).recipe) {
    for(let i=0;i<drops;i++) assert.ok(room.pickPerfumeDrop(id,ingredient))
    assert.ok(room.dispensePerfume(id))
  }
  assert.ok(room.queuePerfumeWrap(id))
  const {paper,decoration}=packagingFor(id)
  assert.ok(room.wrapPerfume(id,paper,decoration))
  assert.equal(shopPhase(room.state,'perfume'),'closing')
  assert.ok(room.collectPerfume(id))
  assert.equal(shopPhase(room.state,'perfume'),'closed')
  assert.equal(spaPhase(room.state),'closed')
  assert.equal(room.canSleep(),'ok')
  assert.equal(room.collectPerfume(id),false)
  assert.equal(reload().state.report.perfume.receipts.length,1)
})

test('the perfume cleaner keeps only that store closing until the last chore finishes, then staff can leave',()=>{
  const {game,reload}=setup()
  // A qualified perfume team without a cleaner leaves real wilted plants behind.
  game.state.perfume.reputation=8
  game.state.perfume.level=4
  until(game,18*60+50)
  assert.equal(shopPhase(game.state,'spa'),'closed')
  assert.equal(shopPhase(game.state,'perfume'),'closed')
  assert.ok(game.state.perfume.dry.length)
  assert.ok(game.hirePerfume('cleaner'))
  let room=reload()
  assert.equal(shopPhase(room.state,'perfume'),'closing')
  assert.equal(daySummary(room.state).closed,false)
  assert.equal(room.canSleep(),'open')
  const due=room.state.perfume.cleanAt
  assert.ok(due>clockMinutes(room.state))
  until(room,due)
  room=reload()
  assert.ok(room.state.perfume.watered.length)
  while(shopPhase(room.state,'perfume')==='closing') until(room,room.state.perfume.cleanAt)
  assert.equal(room.state.perfume.cleanliness,100)
  assert.equal(room.state.perfume.cleanAt,null)
  assert.equal(shopPhase(room.state,'spa'),'closed')
  assert.equal(room.canSleep(),'ok')
  assert.equal(daySummary(room.state).closed,true)
  assert.equal(room.sleep(),'slept')
  room=reload()
  assert.equal(shopPhase(room.state,'perfume'),'morning')
  assert.equal(shopPhase(room.state,'spa'),'morning')
  room.tick(morningSeconds)
  assert.equal(clockMinutes(room.state),opens)
  assert.equal(shopPhase(room.state,'spa'),'open')
  assert.equal(shopPhase(room.state,'perfume'),'open')
})

test('the combined report reconciles earnings, costs and multiple loans, and settlement retries once across stores',()=>{
  const {game,reload,disk}=setup()
  const s=game.state
  const id=s.perfume.orders[0].id
  assert.ok(game.beginPerfume(id))
  for(const {ingredient,drops} of s.perfume.orders[0].recipe) {
    for(let i=0;i<drops;i++) assert.ok(game.pickPerfumeDrop(id,ingredient))
    assert.ok(game.dispensePerfume(id))
  }
  assert.ok(game.queuePerfumeWrap(id))
  const {paper,decoration}=packagingFor(id)
  assert.ok(game.wrapPerfume(id,paper,decoration))
  assert.ok(game.closeEarly())
  until(game,18*60+50)
  assert.equal(daySummary(s).perfume.earned,0)
  s.cash=0
  s.studio.debt=25000 // forces two loan advances when the combined bills are due
  assert.ok(game.save())
  assert.equal(game.borrow(),false)
  assert.equal(game.sleep(),'refused')
  assert.equal(daySummary(s).automaticLoan,0)
  assert.ok(game.collectPerfume(id))
  const quote=daySummary(s)
  assert.equal(quote.closed,true)
  assert.equal(quote.spa.earned,30*s.spa.receipts.length)
  assert.equal(quote.perfume.earned,54)
  assert.equal(quote.spent,s.spent+s.spa.spent+s.perfume.spent)
  assert.equal(quote.earned,s.receipts.reduce((sum,b)=>sum+b.total,0)+quote.spa.earned+quote.perfume.earned)
  assert.equal(quote.opening+quote.earned-quote.spent+s.studio.borrowed-s.studio.repaid,s.cash)
  assert.equal(quote.due.total,quote.due.nailsTotal+quote.due.spa.total+quote.due.perfume.total)
  assert.equal(quote.due.interest,500)
  assert.equal(quote.automaticLoan,1000)
  const bytes=disk.getItem()
  disk.fail=true
  assert.equal(game.sleep(),'unsaved')
  assert.equal(disk.getItem(),bytes)
  assert.equal(game.state.day,1)
  disk.fail=false
  assert.equal(game.sleep(),'slept')
  const morning=reload()
  const {report}=morning.state
  assert.equal(report.day,1)
  assert.equal(report.billsPaid,quote.due.total)
  assert.equal(report.spa.billsPaid,quote.due.spa.total)
  assert.equal(report.perfume.billsPaid,quote.due.perfume.total)
  assert.equal(report.loan,1000)
  assert.equal(report.debt,26000)
  assert.deepEqual(report.spa.receipts,quote.spa.receipts)
  assert.deepEqual(report.perfume.receipts,quote.perfume.receipts)
  assert.equal(morning.state.cash,quote.afterBills)
  assert.equal(morning.state.spa.receipts.length+morning.state.perfume.receipts.length,0)
  assert.equal(morning.sleep(),'refused')
})

test('midnight carries unfinished perfume work into the missed count and collects existing bills once',()=>{
  const {game,reload,disk}=setup()
  const s=game.state
  s.perfume.reputation=20
  s.perfume.level=6
  assert.ok(game.buyPerfumeDesk())
  const first=s.perfume.orders[0].id
  assert.ok(game.beginPerfume(first))
  for(const {ingredient,drops} of s.perfume.orders[0].recipe) {
    for(let i=0;i<drops;i++) assert.ok(game.pickPerfumeDrop(first,ingredient))
    assert.ok(game.dispensePerfume(first))
  }
  assert.ok(game.queuePerfumeWrap(first))
  const {paper,decoration}=packagingFor(first)
  assert.ok(game.wrapPerfume(first,paper,decoration))
  until(game,clockMinutes(s)+62)
  const second=s.perfume.orders.find(o=>o.stage==='waiting').id
  assert.ok(game.beginPerfume(second))
  assert.ok(game.pickPerfumeDrop(second,'pear'))
  until(game,midnight)
  const room=reload()
  assert.equal(shopPhase(room.state,'perfume'),'closing')
  assert.equal(room.bedtimeDue,true)
  const cash=room.state.cash, stock=room.state.perfume.units.pear, arrived=room.state.perfume.arrived
  const bytes=disk.getItem()
  disk.fail=true
  assert.equal(room.sleep(),'unsaved')
  assert.equal(disk.getItem(),bytes)
  disk.fail=false
  assert.equal(room.sleep(),'slept')
  const morning=reload()
  assert.equal(morning.state.report.perfume.earned,54)
  assert.equal(morning.state.report.perfume.missed,arrived-1)
  assert.deepEqual(morning.state.report.perfume.receipts.map(b=>b.guestId),[first])
  assert.equal(morning.state.perfume.units.pear,stock)
  assert.equal(morning.state.cash,cash+54+morning.state.report.loan-morning.state.report.billsPaid)
  assert.equal(morning.collectPerfume(first),false)
  assert.equal(shopPhase(morning.state,'perfume'),'morning')
})

test('a saved cleaner with remaining mess and no scheduled deadline resumes work after hours',()=>{
  const {game,reload}=setup()
  game.state.perfume.reputation=8
  game.state.perfume.level=4
  until(game,18*60+50)
  assert.ok(game.hirePerfume('cleaner'))
  assert.ok(game.state.perfume.dry.length)
  game.state.perfume.cleanAt=null // accepted older save with an unscheduled chore
  assert.ok(game.save())
  const room=reload()
  assert.equal(shopPhase(room.state,'perfume'),'closing')
  room.tick(30)
  assert.equal(room.state.perfume.cleanliness,100)
  assert.equal(shopPhase(room.state,'perfume'),'closed')
  assert.equal(room.canSleep(),'ok')
})
