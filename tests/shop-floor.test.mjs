import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OrthographicCamera, Scene, Vector3 } from 'three'
import { serviceQueueCapacity } from '../src/game/spa.ts'
import { shopActors } from '../src/town/shop-actors.ts'
import { distance, fitShopPrompt, shopLayout, shopTask } from '../src/town/shop-layout.ts'
import { frameIndoorView, indoorHeading } from '../src/world/indoor-view.ts'

const businesses = ['perfume', 'spa']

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
    const shop = { guest: first, queue: [second], receipts: [], team: { technicians: [] } }
    const game = { state: { [id]: shop, hunger: 100, thirst: 100, stamina: 100 }, walk() {} }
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
