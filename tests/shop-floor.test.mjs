import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Frustum, Matrix4, OrthographicCamera, Scene, Vector3 } from 'three'
import { serviceQueueCapacity } from '../src/game/spa.ts'
import { perfumeMaxGuests } from '../src/game/perfume.ts'
import { shopActors } from '../src/town/shop-actors.ts'
import { perfumeShopActors } from '../src/town/shop-perfume-actors.ts'
import { shopFurniture } from '../src/town/shop-furniture.ts'
import { shopActorRig } from '../src/town/shop-actor-rig.ts'
import { Person } from '../src/world/people.ts'
import { shopFrameDue, shopShadowDue } from '../src/town/shop-frame.ts'
import { bindShopPinActivation } from '../src/town/shop-pin.ts'
import { createTap } from '../src/world/tap.ts'
import { distance, fitShopPrompt, shopLayout, shopTask } from '../src/town/shop-layout.ts'
import { frameIndoorView, indoorHeading } from '../src/world/indoor-view.ts'

const businesses = ['perfume', 'spa']

test('mixing and wrapping pins wait for the native tap click before opening a workbench', () => {
  for (const [station,pointerType] of [['bench','touch'],['wrap','pen']]) {
    const button = new EventTarget()
    const controller = new AbortController()
    const calls = []
    let guest = 1
    bindShopPinActivation(button,createTap(),controller.signal,() => true,() => guest,
      approach => calls.push({ station,approach }))
    function fire(type, props = {}) {
      const event = Object.assign(new Event(type),{
        pointerId:1, pointerType, isPrimary:true, button:0, clientX:100, clientY:100, detail:1,
        ...props,
      })
      button.dispatchEvent(event)
    }
    fire('pointerdown')
    fire('pointerup')
    assert.deepEqual(calls,[],'the workbench must stay closed before the compatibility click')
    fire('click')
    fire('click')
    assert.deepEqual(calls.splice(0),[{ station,approach:true }])

    fire('pointerdown')
    fire('pointermove',{ clientX:130 })
    fire('pointerup')
    fire('click')
    fire('pointerdown')
    fire('pointerup')
    guest++
    fire('click')
    assert.deepEqual(calls,[],'dragging and a changed guest both reject the tap')

    fire('pointerdown')
    fire('pointerup')
    fire('click',{ pointerType:undefined })
    fire('pointerdown',{ pointerType:'mouse' })
    fire('pointerup',{ pointerType:'mouse' })
    fire('click',{ pointerType:'mouse' })
    fire('click',{ pointerType:'', detail:0 })
    assert.deepEqual(calls,[{ station,approach:true },{ station,approach:false },{ station,approach:true }])
    controller.abort()
  }
})

test('WASD and a floor click reach the rear of every scent bar from its right aisle', () => {
  for (const count of [1,2,3,4]) {
    const layout = shopLayout('perfume',count)
    const camera = new OrthographicCamera()
    frameIndoorView(camera,1200/780,layout.frame)
    const north = indoorHeading(camera,0,1)
    const scene = new Scene()
    const rig = shopActorRig(scene,() => layout)
    for (const desk of layout.mixing) {
      const label = `${count} desks, ${desk.key}`
      const side = { x:desk.centre.x+1.4,z:.52 }
      const behindSide = { x:side.x,z:-1.42 }
      const atDesk = layout.stations[desk.key].stand
      assert.equal(layout.free(desk.centre),false,label)
      assert.equal(layout.free({ x:desk.centre.x+1,z:desk.centre.z }),false,label)
      const keyboard = rig.actor(new Person(scene,0,'player'),side,true)
      for (let frame=0;frame<42;frame++) {
        keyboard.step(1/60,2.9,false,false,north)
        assert.ok(layout.free(keyboard.pos),label)
      }
      assert.ok(keyboard.pos.z < -1.22,`W must reach the rear aisle: ${label}`)
      keyboard.dispose()

      assert.ok(layout.clear(side,behindSide),`visible side aisle must stay open: ${label}`)
      const mouse = rig.actor(new Person(scene,0,'player'),side,true)
      for (const target of [behindSide,atDesk]) {
        assert.deepEqual(mouse.go(target),target,label)
        for (let frame=0;frame<180 && !mouse.arrived;frame++) {
          mouse.step(1/60,2.9)
          assert.ok(layout.free(mouse.pos),label)
        }
        assert.ok(distance(mouse.pos,target) < .01,label)
      }
      mouse.dispose()
    }
    rig.dispose()
  }
})

test('shop movement draws on every 60 Hz tick for both keyboard and floor paths', () => {
  for (const input of ['keyboard','mouse']) {
    const layout = shopLayout('perfume',4)
    const game = { state:{ hunger:100,thirst:100,stamina:100 },walk() {},uniformFor() { return null } }
    const state = { orders:[], team:{ technicians:[] }, wrapQueue:[], till:[], receipts:[], dry:[], dirt:[] }
    Object.assign(game.state,{ phase:'open',elapsed:0,duration:240,perfume:state })
    const actors = perfumeShopActors(new Scene(),game,() => layout)
    const direction = input === 'keyboard' ? { x:1,z:0 } : undefined
    if (!direction) assert.ok(actors.owner.go({ x:4.5,z:3.6 }))
    let draws = 0
    for (let i = 1; i <= 30; i++) {
      actors.update(1/60,state,direction)
      if (shopFrameDue(false,false)) draws++
    }
    actors.dispose()
    assert.equal(draws,30,input)
  }
  assert.equal(shopFrameDue(false,false),true,'idle animation draws while active')
  assert.equal(shopFrameDue(true,false),false,'paused unchanged rooms do not draw')
  assert.equal(shopFrameDue(true,true),true,'a changed paused room draws')
})

test('walking frames refresh shadows at half rate and redraw them immediately on room changes', () => {
  let lastShadow = 0, passes = 0
  for (let frame = 1; frame <= 60; frame++) {
    const now = frame*1000/60
    if (shopShadowDue(now,lastShadow,false)) {
      lastShadow = now
      passes++
    }
  }
  assert.equal(passes,30)
  assert.equal(shopShadowDue(lastShadow+1,lastShadow,true),true)
})

test('a moving four-desk Perfume floor keeps fixture draw submissions within budget', () => {
  const scene = new Scene()
  const layout = shopLayout('perfume',4)
  const camera = new OrthographicCamera()
  frameIndoorView(camera,1200/780,layout.frame)
  const view = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const context = new Proxy({}, { get: () => () => ({ addColorStop() {} }) })
  const document = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  try {
    const room = shopFurniture(scene,'perfume')
    const centres = layout.mixing.map(desk => desk.centre)
    room.setDesks(centres.slice(0,1))
    room.setDesks(centres)
    room.style()
    const fixtures = new Set()
    scene.traverseVisible(object => { if (object.isMesh) fixtures.add(object) })
    room.setDesks(centres.slice(0,2))
    const reduced = new Set()
    scene.traverseVisible(object => { if (object.isMesh) reduced.add(object) })
    assert.ok(reduced.size < fixtures.size,'hidden desks and wings do not submit fixtures')
    room.setDesks(centres)
    const restored = new Set()
    scene.traverseVisible(object => { if (object.isMesh) restored.add(object) })
    assert.deepEqual(restored,fixtures,'reopening the wing reuses its batches')
    const state = {
      orders:layout.mixing.map((_,desk) => ({ id:desk+1,name:'Caleb',stage:'mixing',desk,technician:desk })),
      team:{ technicians:['junior','junior','junior','junior'], greeter:true, cashier:true, cleaner:true, manager:true },
      queue:[], wrapQueue:[], till:[], receipts:[], dry:[], dirt:[],
    }
    let walked = 0
    const game = { state:{ hunger:100,thirst:100,stamina:100 },walk(distance) { walked += distance },uniformFor() { return null } }
    Object.assign(game.state,{ phase:'open',elapsed:0,duration:240,perfume:state })
    const actors = perfumeShopActors(scene,game,() => layout)
    let peak = 0, casters = 0, total = 0
    for (let frame = 0; frame < 120; frame++) {
      actors.update(1/60,state,{ x:frame < 60 ? 1 : -1,z:0 })
      scene.updateMatrixWorld()
      let visible = 0, shadow = 0, submissions = 0
      scene.traverseVisible(object => {
        if (!object.isMesh || !object.material.visible) return
        if (!object.frustumCulled || view.intersectsObject(object)) {
          submissions++
          if (fixtures.has(object)) visible++
        }
        if (fixtures.has(object) && object.castShadow) shadow++
      })
      peak = Math.max(peak,visible)
      casters = Math.max(casters,shadow)
      total = Math.max(total,submissions)
    }
    actors.dispose()
    room.dispose()
    assert.ok(walked > 3,'the fixture drives the real walking path')
    // Fixtures used to submit 696 meshes and 678 potential casters at this camera angle.
    assert.ok(peak <= 430 && casters <= 410 && total <= 1200,
      `moving frame: ${peak} fixture draws, ${casters} fixture shadow casters, ${total} camera draws with people`)
  } finally {
    globalThis.document = document
  }
})

test('each Perfume expansion adds a reachable mixing and greeting station with one wrapper', () => {
  for (const count of [1,2,3,4]) {
    const layout = shopLayout('perfume',count)
    assert.equal(layout.mixing.length,count)
    assert.equal(Object.keys(layout.stations).filter(key=>key === 'wrap').length,1)
    for (const line of [layout.wrapLine,layout.checkoutLine]) {
      assert.equal(line.length,perfumeMaxGuests)
      assert.ok(line.every(layout.free))
    }
    for (const { spot, greet, guest, centre, key, greeting } of layout.mixing) {
      assert.equal(layout.free(centre),false,'the desk blocks walking')
      assert.equal(layout.stations[key],spot)
      assert.equal(layout.stations[greeting],greet)
      for (const to of [spot.stand,greet.stand,guest]) {
        let previous = layout.posts.owner
        for (const step of layout.route(previous,to)) {
          assert.ok(layout.clear(previous,step),JSON.stringify({ count,previous,step }))
          previous = step
        }
        assert.ok(distance(previous,to)<.12,JSON.stringify({ count,to,previous }))
      }
    }
  }
})

test('every staffed desk has a clear handoff route to the shared wrapping and checkout stations', () => {
  const layout = shopLayout('perfume',4)
  const { wrap, till } = layout.stations
  function reaches(from,to) {
    let previous = from
    for (const step of layout.route(from,to)) {
      assert.ok(layout.clear(previous,step),JSON.stringify({ from,to,previous,step }))
      previous = step
    }
    assert.ok(distance(previous,to)<.12,JSON.stringify({ from,to,previous }))
  }
  for (const desk of layout.mixing) {
    reaches(desk.technician,wrap.stand)
    reaches(wrap.stand,desk.technician)
    reaches(desk.guest,layout.wrapLine[0])
  }
  reaches(layout.wrapLine[0],layout.checkoutLine[0])
  reaches(wrap.stand,till.stand)
  reaches(layout.checkoutLine[0],layout.posts.exit)
})

test('Perfume prompts identify each guest and protect the heads of the wrapping and checkout queues', () => {
  const scene = new Scene()
  const layout = shopLayout('perfume',4)
  const order = (id,name,stage,desk=null,technician=null,bill=null) => ({ id,name,stage,desk,technician,bill })
  const shop = {
    orders: [order(1,'Alice','mixing',0),order(2,'Chloe','mixing',3),order(3,'Ben','wrapping',null,1),
      order(4,'Eva','wrapping'),order(5,'Grace','checkout',null,null,{ total:14 }),order(6,'Daniel','checkout',null,null,{ total:54 })],
    team: { technicians:['junior','junior'], cashier:true, greeter:true, cleaner:true, manager:false },
    wrapQueue:[3,4], till:[5,6], queue:[], receipts:[], dry:['plant'], dirt:[0],
  }
  const game = { state:{ hunger:100,thirst:100,stamina:100 },walk() {},uniformFor() { return null } }
  Object.assign(game.state,{ phase:'open',elapsed:0,duration:240,perfume:shop })
  const actors = perfumeShopActors(scene,game,()=>layout)
  const frame = actors.update(.016,shop)
  assert.equal(frame.targets.get('bench').guestId,1)
  assert.equal(frame.targets.get('bench3').guestId,2)
  assert.equal(frame.targets.has('wrap'),false,'the owner cannot wrap past a technician at the head')
  assert.equal(frame.targets.get('till').guestId,5)
  assert.match(frame.targets.get('till').label,/14 coins/)
  assert.equal(frame.targets.get('plant').ready,true)
  assert.equal(frame.targets.get('dirt0').ready,true)
  shop.wrapQueue.shift()
  shop.orders.splice(2,1)
  const promoted = actors.update(.016,shop).targets.get('wrap')
  assert.equal(promoted.guestId,4)
  assert.equal(promoted.ready,false,'the next guest walks to the wrapper first')
  let settled
  for (let i=0;i<120;i++) settled = actors.update(1/60,shop)
  assert.equal(settled.targets.get('wrap').ready,true)
  actors.dispose()
  assert.equal(scene.children.length,0)
})

test('a tablet exit prompt stays by the mat and clears the owner, guest and bottom HUD', () => {
  const covered = [
    { left: 337, right: 378, top: 288, bottom: 375 },
    { left: 285, right: 327, top: 279, bottom: 371 },
    { left: 8, right: 302, top: 393, bottom: 442 },
    { left: 546, right: 732, top: 402, bottom: 442 },
  ]
  const prompt = fitShopPrompt({ x: 324, y: 422 },{ width: 136,height: 44 },{ width: 740,height: 450 },covered)
  assert.equal(prompt.overlap,0)
  assert.ok(prompt.box.top >= 375)
  assert.ok(prompt.drift < 56)
})

test('a service prompt moves off a person and another label, or stays anchored when clear', () => {
  const anchor = { x: 420,y: 290 }
  const size = { width: 134,height: 44 }
  const screen = { width: 740,height: 450 }
  const actor = { left: 388,right: 421,top: 245,bottom: 318 }
  const otherPrompt = { left: 415,right: 560,top: 218,bottom: 261 }
  assert.equal(fitShopPrompt(anchor,size,screen,[]).drift,0)
  assert.equal(fitShopPrompt(anchor,size,screen,[actor,otherPrompt]).overlap,0)
})

test('the manual visit offers the next useful station while Manager mode handles the service', () => {
  assert.equal(shopTask(false, undefined, 1, false), undefined)
  assert.equal(shopTask(false, 'waiting', 0, false), 'computer')
  assert.equal(shopTask(false, 'waiting', 1, false), 'guest')
  assert.equal(shopTask(false, 'treatment', 1, false), 'bench')
  assert.equal(shopTask(false, 'treatment', 1, true), 'wrap')
  assert.equal(shopTask(false, 'checkout', 1, true), 'till')
  assert.equal(shopTask(true, 'waiting', 0, false), undefined)
  assert.equal(shopTask(true, 'checkout', 1, false), undefined)
})

test('both rooms have routes to their interaction and waiting positions', () => {
  for (const id of businesses) {
    const layout = shopLayout(id)
    assert.equal(!!layout.stations.wrap,id === 'perfume')
    assert.equal(layout.free({ x: -1, z: 0 }), false)
    assert.equal(layout.free({ x: 0, z: 4 }), false)
    assert.ok(layout.posts.queue.length >= serviceQueueCapacity)
    const actorPosts = Object.values(layout.posts).filter(post => 'x' in post)
    const stands = [...Object.values(layout.stations).map(spot => spot.stand), ...actorPosts,
      ...layout.posts.queue.slice(0,serviceQueueCapacity)]
    for (const from of stands) for (const to of stands) {
      assert.ok(layout.free(to),id)
      let here = from
      for (const step of layout.route(from,to)) {
        assert.ok(layout.clear(here,step),JSON.stringify({ id, from, to, here, step }))
        here = step
      }
      assert.ok(distance(here,to) < .15,JSON.stringify({ id, from, to, here }))
    }
  }
})

test('the shared fixed camera frames storefronts and keeps WASD relative to the screen', () => {
  const camera = new OrthographicCamera()
  for (const [width,height] of [[1440,900],[740,450],[650,720]]) {
    frameIndoorView(camera,width/height,shopLayout('perfume').frame)
    for (const corner of [[-5.25,3.52,-3.08],[5.25,3.52,-3.08],[-5.25,-.32,4.24],[5.25,-.32,4.24]]) {
      const projected = new Vector3(...corner).project(camera)
      assert.ok(Math.abs(projected.x) <= .98 && Math.abs(projected.y) <= .96,`${width} × ${height}, ${corner}`)
    }
    const origin = new Vector3().project(camera)
    const right = indoorHeading(camera,1,0).project(camera)
    const up = indoorHeading(camera,0,1).project(camera)
    assert.ok(right.x > origin.x && Math.abs(right.y-origin.y) < 1e-10)
    assert.ok(up.y > origin.y && Math.abs(up.x-origin.x) < 1e-10)
  }
})

test('a waiting guest keeps their actor and walks to the next station after promotion', () => {
  for (const id of businesses) {
    const scene = new Scene()
    const layout = shopLayout(id)
    const first = { id: 1, name: 'Alice', stage: 'checkout', deadline: null }
    const second = { id: 2, name: 'Chloe' }
    const shop = { guest: first, orders: [], dry: [], dirt: [], queue: [second], receipts: [], team: { technicians: [] } }
    const game = { state: { [id]: shop, phase:'open', elapsed:0, duration:240, hunger: 100, thirst: 100, stamina: 100 }, walk() {} }
    const actors = shopActors(scene,game,id,layout)
    assert.ok(actors.update(1/60).ready)
    const mark = scene.children.find(node => node.material?.opacity === .21 && distance(node.position,layout.posts.queue[0]) < .01)
    assert.ok(mark,id)
    const before = mark.position.clone()
    shop.receipts.push({ guestId: first.id })
    shop.queue = []
    shop.guest = { ...second, stage: 'waiting', deadline: null }
    assert.equal(actors.update(1/60).ready,false)
    assert.ok(scene.children.includes(mark))
    assert.ok(distance(before,mark.position) > 0 && distance(before,mark.position) < .1)
    for (let i = 0; i < 240; i++) actors.update(1/60)
    assert.ok(actors.update(1/60).ready)
    assert.ok(distance(mark.position,layout.posts.welcome) < .01)
    assert.equal(scene.children.filter(node => node.material?.opacity === .21).length,1)
    actors.dispose()
    assert.equal(scene.children.length,0)
  }
})

test('owner care waits for the visible action, pauses, and commits exactly once', async () => {
  const { shopCareAction } = await import('../src/town/shop-frame.ts')
  const action = shopCareAction()
  let commits = 0
  assert.equal(action.start(() => commits++),true)
  assert.equal(action.start(() => commits++),false)
  action.step(1,true)
  assert.equal(action.time,0)
  action.step(1,false)
  assert.equal(commits,0)
  action.step(.34,false)
  assert.equal(commits,1)
  action.step(1,false)
  assert.equal(commits,1)
  assert.equal(action.active,false)
  assert.equal(action.start(() => commits++),true)
  action.cancel()
  action.step(2,false)
  assert.equal(commits,1)
})
