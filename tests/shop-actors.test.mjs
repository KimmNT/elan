import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene } from 'three'
import { perfumeShopActors } from '../src/town/shop-perfume-actors.ts'
import { shopActors } from '../src/town/shop-actors.ts'
import { shopLayout } from '../src/town/shop-layout.ts'

function fixture(id,phase='open') {
  const team={technicians:['junior','junior'],greeter:true,cashier:true,cleaner:true,manager:true}
  const shop={team,orders:[],wrapQueue:[],till:[],receipts:[],dry:[],dirt:[],guest:null}
  const game={state:{[id]:shop,phase,elapsed:0,duration:240,stoppedAt:1020,afterHours:110/3.5,morning:0,hunger:100,thirst:100,stamina:100},walk(){},uniformFor(){return null}}
  const layout=shopLayout(id,id==='perfume'?2:1), scene=new Scene()
  const actors=id==='perfume'?perfumeShopActors(scene,game,()=>layout):shopActors(scene,game,id,layout)
  const update=()=>id==='perfume'?actors.update(.1,shop):actors.update(.1)
  return {game,shop,actors,update,scene,layout}
}

test('staff leave after service and chores, are absent on closed re-entry, and return next morning',()=>{
  for (const id of ['perfume','spa']) {
    const {game,shop,actors,update,scene,layout}=fixture(id)
    update()
    assert.equal(actors.people().length,id==='perfume'?6:4)
    const workers=actors.people().slice(1)
    game.state.phase='closed'
    if(id==='perfume')shop.dirt=[0]
    update()
    if(id==='perfume'){
      assert.equal(actors.people().length,6)
      shop.dirt=[]
    }
    update()
    assert.ok(actors.people().length>1,'the staff walk away before disappearing')
    for(let i=0;i<100;i++)update()
    assert.ok(workers.every(root=>Math.hypot(root.position.x-layout.posts.exit.x,root.position.z-layout.posts.exit.z)<.18),'each worker reached the exit before disposal')
    assert.equal(actors.people().length,1,id)
    assert.equal(scene.children.filter(node=>node.material?.opacity===.21 && node.visible).length,0)
    assert.equal(update().moving,false)
    game.state.phase='morning'
    update()
    assert.equal(actors.people().length,1)
    game.state.phase='open'
    update()
    assert.equal(actors.people().length,id==='perfume'?6:4)
    actors.dispose()
    const reentered=fixture(id,'closed')
    reentered.update()
    assert.equal(reentered.actors.people().length,1,id)
    reentered.actors.dispose()
  }
})

test('unfinished shop visits keep staff working past 17:00',()=>{
  for(const id of ['perfume','spa']){
    const {game,shop,actors,update}=fixture(id)
    game.state.phase='closed'
    const guest={id:1,name:'Alice',stage:'checkout',deadline:null}
    if(id==='perfume'){shop.orders=[guest];shop.till=[1]}
    else shop.guest=guest
    update()
    assert.equal(actors.people().length,id==='perfume'?7:5)
    if(id==='perfume'){shop.orders=[];shop.till=[]}
    else shop.guest=null
    for(let i=0;i<150;i++)update()
    assert.equal(actors.people().length,1)
    actors.dispose()
  }
})

test('perfume cleaner displays the watering can and broom, then clears both',()=>{
  const {shop,actors,update,scene}=fixture('perfume')
  update()
  const original=new Set(scene.children)
  shop.dry=['plant']
  for(let i=0;i<25;i++)update()
  const tools=scene.children.filter(child=>!original.has(child))
  assert.equal(tools.length,2)
  assert.deepEqual(tools.map(tool=>tool.visible),[false,true])
  assert.equal(update().moving,true)
  shop.dry=[]
  shop.dirt=[0]
  for(let i=0;i<30;i++)update()
  assert.deepEqual(tools.map(tool=>tool.visible),[true,false])
  shop.dirt=[]
  update()
  assert.deepEqual(tools.map(tool=>tool.visible),[false,false])
  actors.dispose()
  assert.equal(scene.children.length,0)
})
