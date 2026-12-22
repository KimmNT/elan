import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Salon } from '../src/game/salon.ts'
import { bills } from '../src/game/studio.ts'
import { walls, floors } from '../src/content/finishes.ts'
import { defaultLook } from '../src/content/wardrobe.ts'

function save(cash=30,reputation=0,owned=[]) {
  let value=JSON.stringify({version:1,cash,reputation,owned,designs:[]})
  return { getItem:()=>value, setItem:(_,next)=>{ value=next } }
}

test('a short closing needs explicit financing, one opening debit, and no same-night interest',()=>{
  const store=save()
  const game=new Salon(store)
  assert.equal(game.borrow(),false)
  game.closeEarly()
  assert.equal(bills(game.state).shortfall,2)
  assert.equal(game.nextDay(),false)
  assert.equal(game.state.cash,30)
  assert.equal(game.state.day,1)
  assert.ok(game.borrow())
  assert.equal(game.borrow(),false)
  assert.equal(game.state.cash,530)
  assert.equal(game.state.spent,0)
  assert.equal(bills(game.state).interest,0)
  const loaded=new Salon(store)
  assert.equal(loaded.state.studio.debt,500)
  assert.equal(bills(loaded.state).total,32)
  assert.ok(loaded.nextDay())
  assert.equal(loaded.nextDay(),false)
  assert.equal(loaded.state.cash,498)
  assert.equal(bills(loaded.state).interest,10)
  assert.equal(new Salon(store).state.cash,498)
})

test('repaying earlier debt reduces interest, reserves bills, and survives another shortfall',()=>{
  const store=save()
  const game=new Salon(store)
  game.closeEarly()
  game.borrow()
  game.nextDay()
  for(const amount of [-1,0,0.5,NaN,Infinity,498,501])assert.equal(game.repay(amount),false)
  assert.equal(game.state.cash,498)
  assert.ok(game.repay(99))
  assert.equal(bills(game.state).interest,9)
  assert.ok(game.repay(1))
  assert.equal(bills(game.state).interest,8)
  assert.ok(game.applyFinish('wall','rgb','#AfB701'))
  assert.ok(game.applyFinish('floor','walnut'))
  assert.ok(game.applyFinish('wall','blue'))
  game.closeEarly()
  assert.ok(game.borrow())
  const loaded=new Salon(store)
  assert.equal(loaded.state.studio.debt,900)
  assert.equal(bills(loaded.state).interest,8)
  assert.ok(loaded.nextDay())
  assert.equal(bills(loaded.state).interest,18)
  assert.equal(loaded.state.studio.repaid,0)
  assert.equal(loaded.state.studio.borrowed,0)
})

test('a paid shift can retire the loan in full with no future interest',()=>{
  const game=new Salon(save())
  assert.ok(game.setLook(defaultLook('female')))
  game.closeEarly()
  game.borrow()
  game.nextDay()
  for (let i=0;i<4;i++) {
    if (i) game.tick(game.state.duration / game.state.expected)
    const g=game.state.guests.find(x=>x.location==='entrance')
    assert.ok(game.greet(g.id))
    if (i===1) assert.ok(game.chooseStyle(g.id,'minimal'))
    assert.ok(game.start(g.id,g.offers.length-1))
    assert.ok(game.finish(g.id,100))
    assert.ok(game.checkout(g.id))
  }
  assert.ok(game.repay(500))
  assert.equal(game.state.studio.debt,0)
  assert.equal(game.repay(1),false)
  game.closeEarly()
  assert.ok(game.nextDay())
  assert.equal(bills(game.state).interest,0)
})

test('rent tiers, gel usage, both wages and a second station change the exact settlement',()=>{
  for(const senior of [false,true]) {
    const game=new Salon(save(1000,12))
    assert.ok(game.setLook(defaultLook('female')))
    const s=game.state
    assert.equal(bills(s).rent,35)
    assert.ok(game.buy(senior?'senior':'tech'))
    assert.ok(game.buy('desk'))
    assert.equal(bills(s).wages,senior?16:10)
    assert.ok(game.greet(1))
    game.tick(17) // long enough for a junior's gel set
    assert.equal(bills(s).water,2)
    assert.ok(game.checkout(1))
    game.closeEarly()
    const {water,electricity,rent,wages,total}=bills(s)
    assert.deepEqual([water,electricity,rent,wages],[3,6,50,senior?19:12])
    const before=s.cash
    assert.ok(game.nextDay())
    assert.equal(s.cash,before-total)
    assert.equal(s.receipts.length,0)
  }
})

test('wall and floor choices debit once, persist and reject invalid colors and floor mixing',()=>{
  const store=save(1500)
  const game=new Salon(store)
  const s=game.state
  assert.equal(new Salon(null).applyFinish('wall','rgb'),false)
  for(const args of [['floor','rgb'],['floor','walnut','#ab1234'],['wall','rgb','#abc'],['wall','blue','#111111'],['wall','terrazzo'],['other','original']]){
    assert.equal(game.applyFinish(...args),false)
  }
  assert.equal(s.cash,1500)
  for(const [kind,list] of [['wall',walls],['floor',floors]]){
    for(const item of list){
      const before=s.cash
      assert.ok(game.applyFinish(kind,item.id))
      assert.ok(game.applyFinish(kind,'original'))
      assert.ok(game.applyFinish(kind,item.id))
      assert.equal(s.cash,before-item.price)
    }
  }
  assert.ok(game.applyFinish('wall','rgb','#ab12FE'))
  assert.equal(s.cash,1500-s.spent)
  const again=new Salon(store)
  assert.equal(again.state.studio.wallHex,'#ab12fe')
  assert.equal(again.state.studio.floor,'walnut')
  assert.equal(again.state.studio.finishes.length,7)
  assert.ok(again.applyFinish('wall','rgb','#000000'))
  assert.equal(again.state.cash,s.cash)
})
